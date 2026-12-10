import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type OnNodeDrag,
  type OnNodesChange,
  type OnEdgesChange,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Plus,
  SlidersHorizontal,
  Moon,
  Sun,
  HardDrive,
  CloudUpload,
  CloudDownload,
  CheckCircle2,
  Clock,
  Play,
  HelpCircle,
  LayoutGrid,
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
  getContainerSendStatus,
  loadLibraryFromLocalStorage,
  saveLibraryToLocalStorage,
  type ContainerLibrary,
  type GitHubSyncInfo,
} from './utils/jsonIO';
import {
  DialogueNodeCard,
  type DialogueFlowNodeData,
} from './components/DialogueNodeCard';
import { NodeInspector } from './components/NodeInspector';
import {
  LocalDataModal,
  type LocalDataTab,
} from './components/LocalDataModal';
import {
  GitHubSyncModal,
  type GitHubModalTab,
} from './components/GitHubSyncModal';
import { PreviewModal } from './components/PreviewModal';
import { HelpModal } from './components/HelpModal';
import './App.css';

const nodeTypes = {
  dialogueNode: DialogueNodeCard,
};

function buildFlowNodes(
  container: DialogueContainer,
  selectedNodeId: string | null,
  prevNodes?: Node<DialogueFlowNodeData>[],
): Node<DialogueFlowNodeData>[] {
  const prevById = prevNodes
    ? new Map(prevNodes.map((n) => [n.id, n]))
    : null;
  const nodeIds = new Set(container.allNodes.map((n) => n.nodeID));

  return container.allNodes.map((dn) => {
    const existing = prevById?.get(dn.nodeID);
    const isStart = dn.nodeID === container.startNodeID;
    const isSelected = dn.nodeID === selectedNodeId;
    const missingTarget =
      (dn.choices.length === 0 &&
        Boolean(dn.nextNodeID) &&
        !nodeIds.has(dn.nextNodeID)) ||
      dn.choices.some((c) => !c.targetNodeID || !nodeIds.has(c.targetNodeID));

    if (
      existing &&
      existing.data.dialogueNode === dn &&
      existing.data.isStart === isStart &&
      Boolean(existing.data.missingTarget) === missingTarget &&
      Boolean(existing.selected) === isSelected &&
      (existing.dragging ||
        (existing.position.x === dn.graphPosition.x &&
          existing.position.y === dn.graphPosition.y))
    ) {
      return existing;
    }

    return {
      ...existing,
      id: dn.nodeID,
      type: 'dialogueNode',
      position: existing?.dragging ? existing.position : dn.graphPosition,
      selected: isSelected,
      data: {
        dialogueNode: dn,
        isStart,
        missingTarget,
      },
    };
  });
}

export function App() {
  const [library, setLibrary] = useState<ContainerLibrary>(() =>
    loadLibraryFromLocalStorage(),
  );

  const activeEntry =
    library.items.find((item) => item.id === library.activeId) ??
    library.items[0];
  const container = activeEntry.container;

  const setContainer = useCallback(
    (
      updater:
        | DialogueContainer
        | ((prev: DialogueContainer) => DialogueContainer),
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
              : item,
          ),
        };
      });
    },
    [],
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () => container.startNodeID || container.allNodes[0]?.nodeID || null,
  );
  const [nodes, setNodes, handleFlowNodesChange] = useNodesState<
    Node<DialogueFlowNodeData>
  >(buildFlowNodes(container, selectedNodeId));
  const isDraggingRef = useRef(false);

  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [localDataOpen, setLocalDataOpen] = useState(false);
  const [localDataTab, setLocalDataTab] = useState<LocalDataTab>('list');
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [githubModalTab, setGithubModalTab] = useState<GitHubModalTab>('send');
  const [githubTargetEntryId, setGithubTargetEntryId] = useState<string | null>(
    null,
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('dialogue_editor_theme') === 'dark';
  });

  useEffect(() => {
    localStorage.setItem('dialogue_editor_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    saveLibraryToLocalStorage(library);
  }, [library]);

  useEffect(() => {
    if (isDraggingRef.current) return;
    setNodes((prev) => buildFlowNodes(container, selectedNodeId, prev));
  }, [container, selectedNodeId]);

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

  const onNodesChange: OnNodesChange<Node<DialogueFlowNodeData>> = useCallback(
    (changes) => {
      handleFlowNodesChange(changes);

      for (const c of changes) {
        if (c.type === 'select' && c.selected) {
          setSelectedNodeId(c.id);
        }
      }

      if (!isDraggingRef.current) {
        const committedPositions = new Map<string, { x: number; y: number }>();
        for (const c of changes) {
          if (c.type === 'position' && c.dragging === false && c.position) {
            committedPositions.set(c.id, {
              x: Math.round(c.position.x),
              y: Math.round(c.position.y),
            });
          }
        }
        if (committedPositions.size > 0) {
          setContainer((prev) => ({
            ...prev,
            allNodes: prev.allNodes.map((dn) => {
              const pos = committedPositions.get(dn.nodeID);
              return pos ? { ...dn, graphPosition: pos } : dn;
            }),
          }));
        }
      }
    },
    [handleFlowNodesChange, setContainer],
  );

  const onNodeDragStart: OnNodeDrag<Node<DialogueFlowNodeData>> = useCallback(
    () => {
      isDraggingRef.current = true;
    },
    [],
  );

  const onNodeDragStop: OnNodeDrag<Node<DialogueFlowNodeData>> = useCallback(
    (_event, node, draggedNodes) => {
      isDraggingRef.current = false;
      const moved =
        draggedNodes && draggedNodes.length > 0 ? draggedNodes : [node];
      const movedPositions = new Map(
        moved.map((n) => [
          n.id,
          { x: Math.round(n.position.x), y: Math.round(n.position.y) },
        ]),
      );

      setContainer((prev) => {
        let changed = false;
        const nextNodes = prev.allNodes.map((dn) => {
          const nextPos = movedPositions.get(dn.nodeID);
          if (
            nextPos &&
            (nextPos.x !== dn.graphPosition.x ||
              nextPos.y !== dn.graphPosition.y)
          ) {
            changed = true;
            return { ...dn, graphPosition: nextPos };
          }
          return dn;
        });
        return changed ? { ...prev, allNodes: nextNodes } : prev;
      });
    },
    [setContainer],
  );

  const onEdgesChange: OnEdgesChange<Edge> = useCallback(
    (changes) => {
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
    },
    [setContainer],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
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
              i === idx ? { ...c, targetNodeID: connection.target! } : c,
            );
            return { ...dn, choices: nextChoices };
          }
          return dn;
        });
        return { ...prev, allNodes: nextNodes };
      });
    },
    [setContainer],
  );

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

  const handleAutoLayout = () => {
    setContainer((prev) => {
      if (prev.allNodes.length <= 1) return prev;
      const nodeMap = new Map(prev.allNodes.map((n) => [n.nodeID, n]));
      const levelById = new Map<string, number>();
      const queue: Array<{ id: string; level: number }> = [];

      const startId =
        prev.startNodeID && nodeMap.has(prev.startNodeID)
          ? prev.startNodeID
          : prev.allNodes[0]?.nodeID;

      const enqueue = (id: string, level: number) => {
        if (!nodeMap.has(id) || levelById.has(id)) return;
        levelById.set(id, level);
        queue.push({ id, level });
      };

      if (startId) enqueue(startId, 0);

      let head = 0;
      const drainQueue = () => {
        while (head < queue.length) {
          const current = queue[head++];
          const node = nodeMap.get(current.id);
          if (!node) continue;
          if (node.choices.length === 0) {
            if (node.nextNodeID) enqueue(node.nextNodeID, current.level + 1);
          } else {
            for (const ch of node.choices) {
              if (ch.targetNodeID) enqueue(ch.targetNodeID, current.level + 1);
            }
          }
        }
      };

      drainQueue();

      for (const dn of prev.allNodes) {
        if (!levelById.has(dn.nodeID)) {
          const maxExistingLevel =
            levelById.size > 0 ? Math.max(...levelById.values()) + 1 : 0;
          enqueue(dn.nodeID, maxExistingLevel);
          drainQueue();
        }
      }

      const rowCountByLevel = new Map<number, number>();
      const nextNodes = prev.allNodes.map((dn) => {
        const col = levelById.get(dn.nodeID) ?? 0;
        const row = rowCountByLevel.get(col) ?? 0;
        rowCountByLevel.set(col, row + 1);
        return {
          ...dn,
          graphPosition: {
            x: 80 + col * 320,
            y: 80 + row * 210,
          },
        };
      });

      return { ...prev, allNodes: nextNodes };
    });
  };

  const handleUpdateNode = (updated: DialogueNode) => {
    setContainer((prev) => ({
      ...prev,
      allNodes: prev.allNodes.map((n) =>
        n.nodeID === updated.nodeID ? updated : n,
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
          ? (remaining[0]?.nodeID ?? '')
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

  const handleImportOverwrite = (parsed: DialogueContainer) => {
    setContainer(parsed);
    setSelectedNodeId(
      parsed.startNodeID || parsed.allNodes[0]?.nodeID || null,
    );
    setErrorMsg(null);
  };

  const handleImportAsNew = (name: string, parsed: DialogueContainer) => {
    const entry = createLibraryEntry(name, parsed);
    setLibrary((prev) => ({
      activeId: entry.id,
      items: [entry, ...prev.items],
    }));
    setSelectedNodeId(
      parsed.startNodeID || parsed.allNodes[0]?.nodeID || null,
    );
    setMobileInspectorOpen(false);
    setErrorMsg(null);
  };

  const handleResetContainer = () => {
    const fresh = createInitialContainer();
    setContainer(fresh);
    setSelectedNodeId(fresh.startNodeID);
  };

  const handleSelectContainer = (id: string) => {
    const target = library.items.find((i) => i.id === id);
    if (!target) return;
    setLibrary((prev) => ({ ...prev, activeId: id }));
    setSelectedNodeId(
      target.container.startNodeID ||
        target.container.allNodes[0]?.nodeID ||
        null,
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
    setLocalDataOpen(false);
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
    const cloned = JSON.parse(
      JSON.stringify(src.container),
    ) as DialogueContainer;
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
          item.id === entryId ? { ...item, githubSync: syncInfo } : item,
        ),
      }));
    },
    [],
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
        imported.startNodeID || imported.allNodes[0]?.nodeID || null,
      );
      setMobileInspectorOpen(false);
      setErrorMsg(null);
    },
    [],
  );

  const handleImportFromGitHubUpdateEntry = useCallback(
    (
      targetId: string,
      imported: DialogueContainer,
      syncInfo: GitHubSyncInfo,
    ) => {
      const fallbackName =
        syncInfo.path.split('/').pop()?.replace(/\.json$/i, '') || 'GitHub会話';
      setLibrary((prev) => ({
        ...prev,
        activeId: targetId,
        items: prev.items.map((item) =>
          item.id === targetId
            ? {
                ...item,
                name: item.name.trim() ? item.name : fallbackName,
                updatedAt: new Date().toISOString(),
                container: imported,
                githubSync: syncInfo,
              }
            : item,
        ),
      }));
      setSelectedNodeId(
        imported.startNodeID || imported.allNodes[0]?.nodeID || null,
      );
      setMobileInspectorOpen(false);
      setErrorMsg(null);
    },
    [],
  );

  const openGitHubModal = (tab: GitHubModalTab, entryId?: string) => {
    setGithubModalTab(tab);
    setGithubTargetEntryId(entryId ?? activeEntry.id);
    setGithubModalOpen(true);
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
            onClick={() => {
              setLocalDataTab('list');
              setLocalDataOpen(true);
            }}
            title="このブラウザに保存されたローカルデータの切り替え・JSON入出力・リセット"
          >
            <HardDrive size={15} />{' '}
            <span>ローカルデータ ({library.items.length})</span>
          </button>
          <input
            type="text"
            className={`toolbar-name-input ${!activeEntry.name.trim() ? 'is-empty' : ''}`}
            value={activeEntry.name}
            onChange={(e) =>
              handleRenameContainer(activeEntry.id, e.target.value)
            }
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
            disabled={container.allNodes.length === 0}
            title={
              container.allNodes.length === 0
                ? 'ノードが0件のため再生できません'
                : '現在の会話を開始地点からテスト再生'
            }
            onClick={() => setPreviewOpen(true)}
          >
            <Play size={16} /> <span>テスト再生</span>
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
            onClick={() => setHelpOpen(true)}
            title="使い方ヘルプを開く"
          >
            <HelpCircle size={16} /> <span>ヘルプ</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setDarkMode((prev) => !prev)}
            title={
              darkMode ? 'ライトモードに切り替え' : 'ダークモードに切り替え'
            }
            aria-label={
              darkMode ? 'ライトモードに切り替え' : 'ダークモードに切り替え'
            }
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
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
            nodes={nodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onNodeDragStart={onNodeDragStart}
            onNodeDragStop={onNodeDragStop}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => {
              setSelectedNodeId(node.id);
              setMobileInspectorOpen(true);
            }}
            forceColorMode={darkMode ? 'dark' : 'light'}
            fitView
            deleteKeyCode={['Backspace', 'Delete']}
          >
            <Background gap={18} size={1} />
            <Panel position="top-left">
              <button
                type="button"
                className="btn-secondary btn-sm graph-panel-btn"
                disabled={container.allNodes.length <= 1}
                title={
                  container.allNodes.length <= 1
                    ? '2件以上のノードがあると自動整列できます'
                    : '開始ノードから順に整列'
                }
                onClick={handleAutoLayout}
              >
                <LayoutGrid size={14} /> 自動整列
              </button>
            </Panel>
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

      <LocalDataModal
        isOpen={localDataOpen}
        initialTab={localDataTab}
        items={library.items}
        activeId={library.activeId}
        onClose={() => setLocalDataOpen(false)}
        onSelect={handleSelectContainer}
        onCreate={handleCreateContainer}
        onRename={handleRenameContainer}
        onDuplicate={handleDuplicateContainer}
        onDelete={handleDeleteContainer}
        onSendToGitHub={(id) => {
          setLocalDataOpen(false);
          openGitHubModal('send', id);
        }}
        onImportOverwrite={handleImportOverwrite}
        onImportAsNew={handleImportAsNew}
        onResetActive={handleResetContainer}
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
        onImportUpdateEntry={handleImportFromGitHubUpdateEntry}
      />

      <PreviewModal
        isOpen={previewOpen}
        name={activeEntry.name}
        container={container}
        onClose={() => setPreviewOpen(false)}
      />

      <HelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

export default App;
