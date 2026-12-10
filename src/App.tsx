import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Connection,
  type Edge,
  type Node,
  type OnNodesChange,
  type OnEdgesChange,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Plus,
  Download,
  Upload,
  Copy,
  Check,
  RotateCcw,
  SlidersHorizontal,
  Moon,
  Sun,
  FolderOpen,
  ClipboardPaste,
  CloudUpload,
  CloudDownload,
  CheckCircle2,
  Clock,
} from 'lucide-react';

import {
  createEmptyNode,
  createInitialContainer,
  generateUniqueNodeId,
  type DialogueContainer,
  type DialogueNode,
} from './types/dialogue';
import {
  createLibraryEntry,
  downloadContainerJson,
  getContainerSendStatus,
  loadLibraryFromLocalStorage,
  parseDialogueContainerJson,
  saveLibraryToLocalStorage,
  serializeDialogueContainer,
  type ContainerLibrary,
  type GitHubSyncInfo,
} from './utils/jsonIO';
import {
  DialogueNodeCard,
  type DialogueFlowNodeData,
} from './components/DialogueNodeCard';
import { NodeInspector } from './components/NodeInspector';
import { ContainerManagerModal } from './components/ContainerManagerModal';
import { PasteJsonModal } from './components/PasteJsonModal';
import {
  GitHubSyncModal,
  type GitHubModalTab,
} from './components/GitHubSyncModal';
import './App.css';

const nodeTypes = {
  dialogueNode: DialogueNodeCard,
};

export function App() {
  const [library, setLibrary] = useState<ContainerLibrary>(() =>
    loadLibraryFromLocalStorage()
  );

  const activeEntry =
    library.items.find((item) => item.id === library.activeId) ??
    library.items[0];
  const container = activeEntry.container;

  const setContainer = useCallback(
    (
      updater:
        | DialogueContainer
        | ((prev: DialogueContainer) => DialogueContainer)
    ) => {
      setLibrary((prevLib) => {
        const currentEntry =
          prevLib.items.find((i) => i.id === prevLib.activeId) ??
          prevLib.items[0];
        const nextContainer =
          typeof updater === 'function'
            ? updater(currentEntry.container)
            : updater;
        return {
          ...prevLib,
          items: prevLib.items.map((item) =>
            item.id === currentEntry.id
              ? {
                  ...item,
                  updatedAt: new Date().toISOString(),
                  container: nextContainer,
                }
              : item
          ),
        };
      });
    },
    []
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () => container.startNodeID || container.allNodes[0]?.nodeID || null
  );
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [githubModalTab, setGithubModalTab] = useState<GitHubModalTab>('send');
  const [githubTargetEntryId, setGithubTargetEntryId] = useState<string | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('dialogue_editor_theme') === 'dark';
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem('dialogue_editor_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    saveLibraryToLocalStorage(library);
  }, [library]);

  const flowNodes: Node<DialogueFlowNodeData>[] = useMemo(() => {
    return container.allNodes.map((dn) => ({
      id: dn.nodeID,
      type: 'dialogueNode',
      position: dn.graphPosition,
      selected: dn.nodeID === selectedNodeId,
      data: {
        dialogueNode: dn,
        isStart: dn.nodeID === container.startNodeID,
      },
    }));
  }, [container.allNodes, container.startNodeID, selectedNodeId]);

  const flowEdges: Edge[] = useMemo(() => {
    const edges: Edge[] = [];
    const nodeIds = new Set(container.allNodes.map((n) => n.nodeID));

    for (const dn of container.allNodes) {
      if (dn.choices.length === 0) {
        if (dn.nextNodeID && nodeIds.has(dn.nextNodeID)) {
          edges.push({
            id: `${dn.nodeID}__next__${dn.nextNodeID}`,
            source: dn.nodeID,
            sourceHandle: 'next',
            target: dn.nextNodeID,
            markerEnd: { type: MarkerType.ArrowClosed },
          });
        }
      } else {
        dn.choices.forEach((choice, idx) => {
          if (choice.targetNodeID && nodeIds.has(choice.targetNodeID)) {
            edges.push({
              id: `${dn.nodeID}__choice-${idx}__${choice.targetNodeID}`,
              source: dn.nodeID,
              sourceHandle: `choice-${idx}`,
              target: choice.targetNodeID,
              label: choice.choiceText || `Choice ${idx + 1}`,
              markerEnd: { type: MarkerType.ArrowClosed },
            });
          }
        });
      }
    }
    return edges;
  }, [container.allNodes]);

  const onNodesChange: OnNodesChange<Node<DialogueFlowNodeData>> = useCallback((changes) => {
    const changeList = Array.from(changes);
    setContainer((prev) => {
      let changed = false;
      const nextNodes = prev.allNodes.map((dn) => {
        const posChange = changeList.find(
          (c) => c.type === 'position' && c.id === dn.nodeID && c.position
        );
        if (posChange && posChange.type === 'position' && posChange.position) {
          changed = true;
          return {
            ...dn,
            graphPosition: {
              x: Math.round(posChange.position.x),
              y: Math.round(posChange.position.y),
            },
          };
        }
        return dn;
      });
      return changed ? { ...prev, allNodes: nextNodes } : prev;
    });

    for (const c of changes) {
      if (c.type === 'select' && c.selected) {
        setSelectedNodeId(c.id);
      }
    }
  }, []);

  const onEdgesChange: OnEdgesChange<Edge> = useCallback((changes) => {
    const removals = Array.from(changes).filter((c) => c.type === 'remove');
    if (removals.length === 0) return;

    setContainer((prev) => {
      const nextNodes = prev.allNodes.map((dn) => ({
        ...dn,
        choices: dn.choices.map((ch) => ({ ...ch })),
      }));

      for (const rem of removals) {
        const [sourceId, handleId] = rem.id.split('__');
        const src = nextNodes.find((n) => n.nodeID === sourceId);
        if (!src) continue;
        if (handleId === 'next') {
          src.nextNodeID = '';
        } else if (handleId?.startsWith('choice-')) {
          const idx = Number(handleId.replace('choice-', ''));
          if (!Number.isNaN(idx) && src.choices[idx]) {
            src.choices[idx].targetNodeID = '';
          }
        }
      }

      return { ...prev, allNodes: nextNodes };
    });
  }, []);

  const onConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) return;
    setContainer((prev) => {
      const nextNodes = prev.allNodes.map((dn) => {
        if (dn.nodeID !== connection.source) return dn;
        if (connection.sourceHandle === 'next' || !connection.sourceHandle) {
          return { ...dn, nextNodeID: connection.target! };
        }
        if (connection.sourceHandle.startsWith('choice-')) {
          const idx = Number(connection.sourceHandle.replace('choice-', ''));
          const nextChoices = dn.choices.map((c, i) =>
            i === idx ? { ...c, targetNodeID: connection.target! } : c
          );
          return { ...dn, choices: nextChoices };
        }
        return dn;
      });
      return { ...prev, allNodes: nextNodes };
    });
  }, []);

  const handleAddNode = () => {
    setContainer((prev) => {
      const newId = generateUniqueNodeId(prev.allNodes);
      const offset = (prev.allNodes.length % 5) * 40;
      const newNode = createEmptyNode(newId, {
        x: 160 + offset,
        y: 160 + offset,
      });
      setSelectedNodeId(newId);
      setMobileInspectorOpen(true);
      return {
        ...prev,
        startNodeID: prev.startNodeID || newId,
        allNodes: [...prev.allNodes, newNode],
      };
    });
  };

  const handleUpdateNode = (updated: DialogueNode) => {
    setContainer((prev) => ({
      ...prev,
      allNodes: prev.allNodes.map((n) =>
        n.nodeID === updated.nodeID ? updated : n
      ),
    }));
  };

  const handleRenameNodeId = (oldId: string, newId: string) => {
    const trimmed = newId.trim();
    if (!trimmed || trimmed === oldId) return;
    setContainer((prev) => {
      if (prev.allNodes.some((n) => n.nodeID === trimmed)) {
        return prev;
      }
      const nextNodes = prev.allNodes.map((n) => ({
        ...n,
        nodeID: n.nodeID === oldId ? trimmed : n.nodeID,
        nextNodeID: n.nextNodeID === oldId ? trimmed : n.nextNodeID,
        choices: n.choices.map((c) => ({
          ...c,
          targetNodeID: c.targetNodeID === oldId ? trimmed : c.targetNodeID,
        })),
      }));
      return {
        startNodeID: prev.startNodeID === oldId ? trimmed : prev.startNodeID,
        allNodes: nextNodes,
      };
    });
    if (selectedNodeId === oldId) {
      setSelectedNodeId(trimmed);
    }
  };

  const handleDeleteNode = (nodeId: string) => {
    setContainer((prev) => {
      const remaining = prev.allNodes
        .filter((n) => n.nodeID !== nodeId)
        .map((n) => ({
          ...n,
          nextNodeID: n.nextNodeID === nodeId ? '' : n.nextNodeID,
          choices: n.choices.map((c) => ({
            ...c,
            targetNodeID: c.targetNodeID === nodeId ? '' : c.targetNodeID,
          })),
        }));
      const nextStart =
        prev.startNodeID === nodeId
          ? remaining[0]?.nodeID ?? ''
          : prev.startNodeID;
      return {
        startNodeID: nextStart,
        allNodes: remaining,
      };
    });
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
      setMobileInspectorOpen(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseDialogueContainerJson(text);
      setContainer(parsed);
      setSelectedNodeId(
        parsed.startNodeID || parsed.allNodes[0]?.nodeID || null
      );
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to parse JSON file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(
        serializeDialogueContainer(container)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('Clipboard copy failed.');
    }
  };

  const handleImportText = (text: string) => {
    try {
      const parsed = parseDialogueContainerJson(text);
      setContainer(parsed);
      setSelectedNodeId(
        parsed.startNodeID || parsed.allNodes[0]?.nodeID || null
      );
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'JSONの読み込みに失敗しました。'
      );
    }
  };

  const handleSelectContainer = (id: string) => {
    const target = library.items.find((i) => i.id === id);
    if (!target) return;
    setLibrary((prev) => ({ ...prev, activeId: id }));
    setSelectedNodeId(
      target.container.startNodeID ||
        target.container.allNodes[0]?.nodeID ||
        null
    );
    setMobileInspectorOpen(false);
  };

  const handleCreateContainer = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const fresh = createInitialContainer();
    const entry = createLibraryEntry(trimmed, fresh);
    setLibrary((prev) => ({
      activeId: entry.id,
      items: [entry, ...prev.items],
    }));
    setSelectedNodeId(fresh.startNodeID);
    setManagerOpen(false);
  };

  const handleRenameContainer = (id: string, newName: string) => {
    setLibrary((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === id ? { ...i, name: newName } : i)),
    }));
  };

  const handleDuplicateContainer = (id: string) => {
    const src = library.items.find((i) => i.id === id);
    if (!src) return;
    const cloned = JSON.parse(JSON.stringify(src.container)) as DialogueContainer;
    const dupName = src.name.trim() ? `${src.name.trim()} (コピー)` : '';
    const entry = createLibraryEntry(dupName, cloned);
    setLibrary((prev) => ({
      activeId: entry.id,
      items: [entry, ...prev.items],
    }));
    setSelectedNodeId(cloned.startNodeID);
  };

  const handleDeleteContainer = (id: string) => {
    setLibrary((prev) => {
      const remaining = prev.items.filter((i) => i.id !== id);
      if (remaining.length === 0) return prev;
      const nextActive =
        prev.activeId === id ? remaining[0].id : prev.activeId;
      return { activeId: nextActive, items: remaining };
    });
  };

  const handleRecordGitHubSync = useCallback(
    (entryId: string, syncInfo: GitHubSyncInfo) => {
      setLibrary((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === entryId ? { ...item, githubSync: syncInfo } : item
        ),
      }));
    },
    []
  );

  const handleImportFromGitHubAsNew = useCallback(
    (name: string, imported: DialogueContainer, syncInfo: GitHubSyncInfo) => {
      const entry = {
        ...createLibraryEntry(name, imported),
        githubSync: syncInfo,
      };
      setLibrary((prev) => ({
        activeId: entry.id,
        items: [entry, ...prev.items],
      }));
      setSelectedNodeId(
        imported.startNodeID || imported.allNodes[0]?.nodeID || null
      );
      setMobileInspectorOpen(false);
      setErrorMsg(null);
    },
    []
  );

  const handleImportFromGitHubOverwrite = useCallback(
    (imported: DialogueContainer, syncInfo: GitHubSyncInfo) => {
      setLibrary((prev) => {
        const currentEntry =
          prev.items.find((i) => i.id === prev.activeId) ?? prev.items[0];
        return {
          ...prev,
          items: prev.items.map((item) =>
            item.id === currentEntry.id
              ? {
                  ...item,
                  updatedAt: new Date().toISOString(),
                  container: imported,
                  githubSync: syncInfo,
                }
              : item
          ),
        };
      });
      setSelectedNodeId(
        imported.startNodeID || imported.allNodes[0]?.nodeID || null
      );
      setMobileInspectorOpen(false);
      setErrorMsg(null);
    },
    []
  );

  const openGitHubModal = (tab: GitHubModalTab, entryId?: string) => {
    setGithubModalTab(tab);
    setGithubTargetEntryId(entryId ?? activeEntry.id);
    setGithubModalOpen(true);
  };

  const handleReset = () => {
    if (!window.confirm('現在の会話データをリセットして、初期状態に戻しますか？')) return;
    const fresh = createInitialContainer();
    setContainer(fresh);
    setSelectedNodeId(fresh.startNodeID);
  };

  const selectedNode =
    container.allNodes.find((n) => n.nodeID === selectedNodeId) ?? null;
  const allNodeIds = container.allNodes.map((n) => n.nodeID);
  const activeSendStatus = getContainerSendStatus(activeEntry);

  return (
    <div className="app-shell" data-theme={darkMode ? 'dark' : 'light'}>
      <header className="top-toolbar">
        <div className="toolbar-left">
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setManagerOpen(true)}
            title="保存済みの会話コンテナを切り替え・整理・送信状況を確認"
          >
            <FolderOpen size={15} /> <span>一覧 ({library.items.length})</span>
          </button>
          <input
            type="text"
            className={`toolbar-name-input ${!activeEntry.name.trim() ? 'is-empty' : ''}`}
            value={activeEntry.name}
            onChange={(e) => handleRenameContainer(activeEntry.id, e.target.value)}
            placeholder="なんのコンテナか入力..."
            aria-label="コンテナ名"
            title="この会話コンテナの名前（なんの会話か入力してください）"
          />
          <button
            type="button"
            className={`toolbar-sync-pill sync-${activeSendStatus}`}
            onClick={() => openGitHubModal('send', activeEntry.id)}
            title="現在のコンテナのGitHub送信状況（クリックで送信モーダルを開く）"
          >
            {activeSendStatus === 'synced' && (
              <>
                <CheckCircle2 size={12} /> <span>GitHub送信済</span>
              </>
            )}
            {activeSendStatus === 'modified' && (
              <>
                <Clock size={12} /> <span>未送信の変更</span>
              </>
            )}
            {activeSendStatus === 'unsent' && <span>未送信</span>}
          </button>
          <span className="node-count">{container.allNodes.length} 件の会話</span>
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={handleAddNode}
          >
            <Plus size={16} /> <span>会話ノードを追加</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => openGitHubModal('send', activeEntry.id)}
            title="コンテナデータをGitHubへ送信"
          >
            <CloudUpload size={16} /> <span>GitHub送信</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => openGitHubModal('receive')}
            title="GitHubからJSONを受信してプレビュー"
          >
            <CloudDownload size={16} /> <span>GitHub受信</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            title="既存のJSONファイルを読み込む"
          >
            <Upload size={16} /> <span>読み込む</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setPasteOpen(true)}
            title="JSONテキストを貼り付けて読み込む"
          >
            <ClipboardPaste size={16} /> <span>貼り付け</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              downloadContainerJson(
                container,
                `${activeEntry.name.trim() || 'dialogue_container'}.json`
              )
            }
            title="JSONファイルとして保存"
          >
            <Download size={16} /> <span>書き出す</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleCopyJson}
            title="JSONをクリップボードにコピー"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span>{copied ? 'コピーしました' : 'コピー'}</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setDarkMode((prev) => !prev)}
            title={darkMode ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleReset}
            title="リセット"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="error-banner">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)}>
            閉じる
          </button>
        </div>
      )}

      <main className="editor-workspace">
        <div className="graph-area">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => {
              setSelectedNodeId(node.id);
              setMobileInspectorOpen(true);
            }}
            fitView
            deleteKeyCode={['Backspace', 'Delete']}
          >
            <Background gap={18} size={1} />
            <Controls />
            <MiniMap className="desktop-only" />
          </ReactFlow>

          {selectedNode && !mobileInspectorOpen && (
            <button
              type="button"
              className="mobile-inspector-fab mobile-only"
              onClick={() => setMobileInspectorOpen(true)}
            >
              <SlidersHorizontal size={16} /> {selectedNode.nodeID} を編集
            </button>
          )}
        </div>

        <aside
          className={`inspector-sidebar ${
            mobileInspectorOpen ? 'mobile-open' : ''
          }`}
        >
          <NodeInspector
            node={selectedNode}
            allNodeIds={allNodeIds}
            isStartNode={selectedNode?.nodeID === container.startNodeID}
            onChange={handleUpdateNode}
            onRenameId={handleRenameNodeId}
            onSetStart={(id) =>
              setContainer((prev) => ({ ...prev, startNodeID: id }))
            }
            onDelete={handleDeleteNode}
            onCloseMobile={() => setMobileInspectorOpen(false)}
          />
        </aside>
      </main>

      <ContainerManagerModal
        isOpen={managerOpen}
        items={library.items}
        activeId={library.activeId}
        onClose={() => setManagerOpen(false)}
        onSelect={handleSelectContainer}
        onCreate={handleCreateContainer}
        onRename={handleRenameContainer}
        onDuplicate={handleDuplicateContainer}
        onDelete={handleDeleteContainer}
        onSendToGitHub={(id) => {
          setManagerOpen(false);
          openGitHubModal('send', id);
        }}
      />

      <PasteJsonModal
        isOpen={pasteOpen}
        onClose={() => setPasteOpen(false)}
        onImportText={handleImportText}
      />

      <GitHubSyncModal
        isOpen={githubModalOpen}
        initialTab={githubModalTab}
        initialTargetEntryId={githubTargetEntryId}
        items={library.items}
        activeId={library.activeId}
        onClose={() => setGithubModalOpen(false)}
        onRecordGitHubSync={handleRecordGitHubSync}
        onImportAsNew={handleImportFromGitHubAsNew}
        onImportOverwrite={handleImportFromGitHubOverwrite}
      />
    </div>
  );
}

export default App;
