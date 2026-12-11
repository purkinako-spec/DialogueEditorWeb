import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  useReactFlow,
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
  Maximize2,
  Trash2,
  Undo2,
  Redo2,
  Search,
  AlertTriangle,
  StickyNote,
  Copy,
  ArrowRight,
  X,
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
  analyzeDialogueContainer,
  extractCustomMemos,
} from './utils/dialogueDiagnostics';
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
import {
  DialogueDiagnosticsModal,
  type DiagnosticsTab,
} from './components/DialogueDiagnosticsModal';
import './App.css';

const nodeTypes = {
  dialogueNode: DialogueNodeCard,
};

function toFinitePosition(
  pos: { x: number; y: number } | undefined,
  fallback = { x: 120, y: 120 },
): { x: number; y: number } {
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    return fallback;
  }
  return { x: pos.x, y: pos.y };
}

function buildFlowNodes(
  container: DialogueContainer,
  selectedNodeId: string | null,
  reachableIds?: Set<string>,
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
    const safePos = toFinitePosition(dn.graphPosition);
    const missingTarget =
      (dn.choices.length === 0 &&
        Boolean(dn.nextNodeID) &&
        !nodeIds.has(dn.nextNodeID)) ||
      dn.choices.some((c) => !c.targetNodeID || !nodeIds.has(c.targetNodeID));
    const isUnreachable = Boolean(
      reachableIds && container.startNodeID && !reachableIds.has(dn.nodeID),
    );

    if (
      existing &&
      (existing.dragging ||
        (existing.data.dialogueNode === dn &&
          existing.data.isStart === isStart &&
          Boolean(existing.data.missingTarget) === missingTarget &&
          Boolean(existing.data.isUnreachable) === isUnreachable &&
          Boolean(existing.selected) === isSelected &&
          existing.position.x === safePos.x &&
          existing.position.y === safePos.y))
    ) {
      return existing;
    }

    return {
      ...existing,
      id: dn.nodeID,
      type: 'dialogueNode',
      position: existing?.dragging ? existing.position : safePos,
      selected: isSelected,
      data: {
        dialogueNode: dn,
        isStart,
        missingTarget,
        isUnreachable,
      },
    };
  });
}

function DialogueEditorApp() {
  const { fitView, screenToFlowPosition, setCenter, getZoom } = useReactFlow<
    Node<DialogueFlowNodeData>,
    Edge
  >();

  const [library, setLibrary] = useState<ContainerLibrary>(() =>
    loadLibraryFromLocalStorage(),
  );

  const activeEntry =
    library.items.find((item) => item.id === library.activeId) ??
    library.items[0];
  const container = activeEntry.container;
  const containerRef = useRef<DialogueContainer>(container);
  containerRef.current = container;

  const [undoStack, setUndoStack] = useState<DialogueContainer[]>([]);
  const [redoStack, setRedoStack] = useState<DialogueContainer[]>([]);
  const lastCoalesceRef = useRef<{ key: string; at: number } | null>(null);
  const dragStartContainerRef = useRef<DialogueContainer | null>(null);

  const diagnostics = useMemo(
    () => analyzeDialogueContainer(container),
    [container],
  );
  const customMemos = useMemo(
    () => extractCustomMemos(container),
    [container],
  );

  const resetHistory = useCallback(() => {
    setUndoStack([]);
    setRedoStack([]);
    lastCoalesceRef.current = null;
  }, []);

  const setContainer = useCallback(
    (
      updater:
        | DialogueContainer
        | ((prev: DialogueContainer) => DialogueContainer),
      options?: { coalesceKey?: string; recordHistory?: boolean },
    ) => {
      const prevContainer = containerRef.current;
      const nextContainer =
        typeof updater === 'function' ? updater(prevContainer) : updater;
      if (nextContainer === prevContainer) return;

      const recordHistory = options?.recordHistory ?? true;
      if (recordHistory) {
        const coalesceKey = options?.coalesceKey;
        const lastCoalesce = lastCoalesceRef.current;
        const now = Date.now();
        const shouldCoalesce =
          Boolean(coalesceKey) &&
          lastCoalesce !== null &&
          lastCoalesce.key === coalesceKey &&
          now - lastCoalesce.at < 700;

        if (!shouldCoalesce) {
          setUndoStack((stack) => [...stack.slice(-49), prevContainer]);
        }
        lastCoalesceRef.current = coalesceKey
          ? { key: coalesceKey, at: now }
          : null;
        setRedoStack([]);
      }

      containerRef.current = nextContainer;
      setLibrary((prevLib) => {
        const currentEntry =
          prevLib.items.find((i) => i.id === prevLib.activeId) ??
          prevLib.items[0];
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
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectingHint, setConnectingHint] = useState(false);
  const [nodes, setNodes, handleFlowNodesChange] = useNodesState<
    Node<DialogueFlowNodeData>
  >(buildFlowNodes(container, selectedNodeId, diagnostics.reachableIds));
  const isDraggingRef = useRef(false);
  const lastDragEndAtRef = useRef(0);
  const lastConnectEndAtRef = useRef(0);
  const graphAreaRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [diagnosticsTab, setDiagnosticsTab] =
    useState<DiagnosticsTab>('health');
  const [nodeSearchOpen, setNodeSearchOpen] = useState(false);
  const [nodeSearchQuery, setNodeSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<
    | {
        kind: 'pane';
        x: number;
        y: number;
        flowPos: { x: number; y: number };
      }
    | { kind: 'node'; x: number; y: number; nodeId: string }
    | { kind: 'edge'; x: number; y: number; edgeId: string }
    | null
  >(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('dialogue_editor_theme') === 'dark';
  });

  const scheduleFitView = useCallback(() => {
    window.setTimeout(() => {
      fitView({ padding: 0.22, duration: 220, maxZoom: 1.2 });
    }, 50);
  }, [fitView]);

  useEffect(() => {
    localStorage.setItem('dialogue_editor_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    saveLibraryToLocalStorage(library);
  }, [library]);

  useEffect(() => {
    const resetTransientTouchState = () => {
      isDraggingRef.current = false;
      setConnectingHint(false);
    };
    window.addEventListener('touchcancel', resetTransientTouchState);
    window.addEventListener('pointercancel', resetTransientTouchState);
    window.addEventListener('blur', resetTransientTouchState);
    return () => {
      window.removeEventListener('touchcancel', resetTransientTouchState);
      window.removeEventListener('pointercancel', resetTransientTouchState);
      window.removeEventListener('blur', resetTransientTouchState);
    };
  }, []);

  useEffect(() => {
    if (!contextMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        contextMenuRef.current &&
        e.target instanceof globalThis.Node &&
        contextMenuRef.current.contains(e.target)
      ) {
        return;
      }
      setContextMenu(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu]);

  useEffect(() => {
    if (isDraggingRef.current) return;
    setNodes((prev) => {
      const next = buildFlowNodes(
        container,
        selectedNodeId,
        diagnostics.reachableIds,
        prev,
      );
      if (
        next.length === prev.length &&
        next.every((n, idx) => n === prev[idx])
      ) {
        return prev;
      }
      return next;
    });
  }, [container, selectedNodeId, diagnostics.reachableIds, setNodes]);

  useEffect(() => {
    scheduleFitView();
  }, [activeEntry.id, scheduleFitView]);

  const handleUndo = useCallback(() => {
    setUndoStack((prevStack) => {
      if (prevStack.length === 0) return prevStack;
      const target = prevStack[prevStack.length - 1];
      const current = containerRef.current;
      setRedoStack((r) => [...r.slice(-49), current]);
      setContainer(target, { recordHistory: false });
      setSelectedNodeId((cur) =>
        cur && target.allNodes.some((n) => n.nodeID === cur)
          ? cur
          : target.startNodeID || target.allNodes[0]?.nodeID || null,
      );
      lastCoalesceRef.current = null;
      return prevStack.slice(0, -1);
    });
  }, [setContainer]);

  const handleRedo = useCallback(() => {
    setRedoStack((prevStack) => {
      if (prevStack.length === 0) return prevStack;
      const target = prevStack[prevStack.length - 1];
      const current = containerRef.current;
      setUndoStack((u) => [...u.slice(-49), current]);
      setContainer(target, { recordHistory: false });
      setSelectedNodeId((cur) =>
        cur && target.allNodes.some((n) => n.nodeID === cur)
          ? cur
          : target.startNodeID || target.allNodes[0]?.nodeID || null,
      );
      lastCoalesceRef.current = null;
      return prevStack.slice(0, -1);
    });
  }, [setContainer]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        localDataOpen ||
        githubModalOpen ||
        previewOpen ||
        helpOpen ||
        diagnosticsOpen
      ) {
        return;
      }
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT' ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
        } else if (key === 'y' && !e.shiftKey) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    localDataOpen,
    githubModalOpen,
    previewOpen,
    helpOpen,
    diagnosticsOpen,
    handleUndo,
    handleRedo,
  ]);

  useEffect(() => {
    if (nodeSearchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [nodeSearchOpen]);

  const flowEdges: Edge[] = useMemo(() => {
    const edges: Edge[] = [];
    const nodeIds = new Set(container.allNodes.map((n) => n.nodeID));

    for (const dn of container.allNodes) {
      if (dn.choices.length === 0) {
        if (dn.nextNodeID && nodeIds.has(dn.nextNodeID)) {
          const edgeId = `${dn.nodeID}__next__${dn.nextNodeID}`;
          edges.push({
            id: edgeId,
            source: dn.nodeID,
            sourceHandle: 'next',
            target: dn.nextNodeID,
            selected: edgeId === selectedEdgeId,
            markerEnd: { type: MarkerType.ArrowClosed },
          });
        }
      } else {
        dn.choices.forEach((choice, idx) => {
          if (choice.targetNodeID && nodeIds.has(choice.targetNodeID)) {
            const edgeId = `${dn.nodeID}__choice-${idx}__${choice.targetNodeID}`;
            edges.push({
              id: edgeId,
              source: dn.nodeID,
              sourceHandle: `choice-${idx}`,
              target: choice.targetNodeID,
              label: choice.choiceText || `Choice ${idx + 1}`,
              selected: edgeId === selectedEdgeId,
              markerEnd: { type: MarkerType.ArrowClosed },
            });
          }
        });
      }
    }
    return edges;
  }, [container.allNodes, selectedEdgeId]);

  const onNodesChange: OnNodesChange<Node<DialogueFlowNodeData>> = useCallback(
    (changes) => {
      handleFlowNodesChange(changes);

      const changeList = Array.from(changes);
      const hasDragStart = changeList.some(
        (c) => c.type === 'position' && c.dragging === true,
      );
      if (hasDragStart) {
        isDraggingRef.current = true;
      }

      const hasDragEnd = changeList.some(
        (c) => c.type === 'position' && c.dragging === false,
      );
      if (hasDragEnd) {
        isDraggingRef.current = false;
      }

      for (const c of changes) {
        if (c.type === 'select' && c.selected) {
          setSelectedNodeId(c.id);
          setSelectedEdgeId(null);
        }
      }

      if (!isDraggingRef.current && Date.now() - lastDragEndAtRef.current > 120) {
        const committedPositions = new Map<string, { x: number; y: number }>();
        for (const c of changes) {
          if (
            c.type === 'position' &&
            c.dragging === false &&
            c.position &&
            Number.isFinite(c.position.x) &&
            Number.isFinite(c.position.y)
          ) {
            committedPositions.set(c.id, {
              x: Math.round(c.position.x),
              y: Math.round(c.position.y),
            });
          }
        }
        if (committedPositions.size > 0) {
          setContainer(
            (prev) => ({
              ...prev,
              allNodes: prev.allNodes.map((dn) => {
                const pos = committedPositions.get(dn.nodeID);
                return pos ? { ...dn, graphPosition: pos } : dn;
              }),
            }),
            { recordHistory: false },
          );
        }
      }
    },
    [handleFlowNodesChange, setContainer],
  );

  const onNodeDragStart: OnNodeDrag<Node<DialogueFlowNodeData>> = useCallback(
    () => {
      isDraggingRef.current = true;
      dragStartContainerRef.current = containerRef.current;
      setSelectedEdgeId(null);
    },
    [],
  );

  const onNodeDragStop: OnNodeDrag<Node<DialogueFlowNodeData>> = useCallback(
    (_event, node, draggedNodes) => {
      isDraggingRef.current = false;
      lastDragEndAtRef.current = Date.now();
      const moved =
        draggedNodes && draggedNodes.length > 0 ? draggedNodes : [node];
      const movedPositions = new Map<string, { x: number; y: number }>();
      for (const n of moved) {
        if (
          n?.position &&
          Number.isFinite(n.position.x) &&
          Number.isFinite(n.position.y)
        ) {
          movedPositions.set(n.id, {
            x: Math.round(n.position.x),
            y: Math.round(n.position.y),
          });
        }
      }

      if (movedPositions.size === 0) {
        dragStartContainerRef.current = null;
        return;
      }

      const preDrag = dragStartContainerRef.current;
      dragStartContainerRef.current = null;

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
        if (!changed) return prev;
        if (preDrag) {
          // Ensure pre-drag snapshot is what gets pushed even if intermediate tweaks occurred
          return { ...prev, allNodes: nextNodes };
        }
        return { ...prev, allNodes: nextNodes };
      });
    },
    [setContainer],
  );

  const deleteEdgeById = useCallback(
    (edgeId: string) => {
      const [sourceId, handleId] = edgeId.split('__');
      setContainer((prev) => {
        const nextNodes = prev.allNodes.map((dn) => {
          if (dn.nodeID !== sourceId) return dn;
          if (handleId === 'next') {
            return { ...dn, nextNodeID: '' };
          }
          if (handleId?.startsWith('choice-')) {
            const idx = Number(handleId.replace('choice-', ''));
            if (!Number.isNaN(idx) && dn.choices[idx]) {
              return {
                ...dn,
                choices: dn.choices.map((ch, i) =>
                  i === idx ? { ...ch, targetNodeID: '' } : ch,
                ),
              };
            }
          }
          return dn;
        });
        return { ...prev, allNodes: nextNodes };
      });
      setSelectedEdgeId((prev) => (prev === edgeId ? null : prev));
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
      setSelectedEdgeId(null);
    },
    [setContainer],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setConnectingHint(false);
      lastConnectEndAtRef.current = Date.now();
      if (!connection.source || !connection.target) return;
      if (connection.source === connection.target) return;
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

  const addNodeAtPosition = useCallback(
    (explicitPos?: { x: number; y: number }) => {
      let targetPosition = explicitPos ?? { x: 160, y: 160 };
      if (!explicitPos) {
        const rect = graphAreaRef.current?.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
          const flowCenter = screenToFlowPosition({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          });
          if (Number.isFinite(flowCenter.x) && Number.isFinite(flowCenter.y)) {
            const stagger = ((container.allNodes.length % 4) - 1.5) * 24;
            targetPosition = {
              x: Math.round(flowCenter.x - 110 + stagger),
              y: Math.round(flowCenter.y - 60 + stagger),
            };
          }
        }
      }

      setContainer((prev) => {
        const newId = generateUniqueNodeId(prev.allNodes);
        const newNode = createEmptyNode(newId, targetPosition);
        setSelectedNodeId(newId);
        setSelectedEdgeId(null);
        if (window.innerWidth > 768) {
          setMobileInspectorOpen(true);
        }
        return {
          ...prev,
          startNodeID: prev.startNodeID || newId,
          allNodes: [...prev.allNodes, newNode],
        };
      });
    },
    [container.allNodes.length, screenToFlowPosition, setContainer],
  );

  const handleAddNode = () => {
    addNodeAtPosition();
  };

  const clampMenuPosition = useCallback((clientX: number, clientY: number) => {
    const rect = graphAreaRef.current?.getBoundingClientRect();
    if (!rect) return { x: 16, y: 16 };
    const rawX = clientX - rect.left;
    const rawY = clientY - rect.top;
    return {
      x: Math.max(8, Math.min(rawX, Math.max(8, rect.width - 216))),
      y: Math.max(8, Math.min(rawY, Math.max(8, rect.height - 150))),
    };
  }, []);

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
    scheduleFitView();
  };

  const handleJumpToNode = useCallback(
    (nodeId: string) => {
      const target = containerRef.current.allNodes.find(
        (n) => n.nodeID === nodeId,
      );
      if (!target) return;
      setSelectedNodeId(nodeId);
      setSelectedEdgeId(null);
      setCenter(target.graphPosition.x + 125, target.graphPosition.y + 70, {
        zoom: Math.max(getZoom(), 0.85),
        duration: 240,
      });
    },
    [getZoom, setCenter],
  );

  const handleAddNextNode = useCallback(
    (sourceNodeId: string, choiceIndex?: number) => {
      const prev = containerRef.current;
      const src = prev.allNodes.find((n) => n.nodeID === sourceNodeId);
      if (!src) return;

      let targetPos = {
        x: src.graphPosition.x + 330,
        y: src.graphPosition.y + (choiceIndex !== undefined ? choiceIndex * 165 : 0),
      };
      while (
        prev.allNodes.some(
          (n) =>
            Math.abs(n.graphPosition.x - targetPos.x) < 120 &&
            Math.abs(n.graphPosition.y - targetPos.y) < 90,
        )
      ) {
        targetPos = { x: targetPos.x, y: targetPos.y + 150 };
      }

      const newId = generateUniqueNodeId(prev.allNodes);
      const newNode = createEmptyNode(newId, targetPos);

      const updatedNodes = prev.allNodes.map((dn) => {
        if (dn.nodeID !== sourceNodeId) return dn;
        if (choiceIndex !== undefined && dn.choices[choiceIndex]) {
          return {
            ...dn,
            choices: dn.choices.map((c, idx) =>
              idx === choiceIndex ? { ...c, targetNodeID: newId } : c,
            ),
          };
        }
        return { ...dn, nextNodeID: newId };
      });

      setContainer({
        ...prev,
        startNodeID: prev.startNodeID || newId,
        allNodes: [...updatedNodes, newNode],
      });
      setSelectedNodeId(newId);
      setSelectedEdgeId(null);
      setCenter(targetPos.x + 125, targetPos.y + 70, {
        zoom: Math.max(getZoom(), 0.85),
        duration: 240,
      });
    },
    [getZoom, setCenter, setContainer],
  );

  const handleDuplicateNode = useCallback(
    (sourceNodeId: string) => {
      const prev = containerRef.current;
      const src = prev.allNodes.find((n) => n.nodeID === sourceNodeId);
      if (!src) return;

      const newId = generateUniqueNodeId(prev.allNodes);
      const targetPos = {
        x: src.graphPosition.x + 42,
        y: src.graphPosition.y + 84,
      };
      const clonedNode: DialogueNode = {
        ...src,
        nodeID: newId,
        graphPosition: targetPos,
        nextNodeID: '',
        choices: src.choices.map((c) => ({ ...c, targetNodeID: '' })),
      };

      setContainer({
        ...prev,
        allNodes: [...prev.allNodes, clonedNode],
      });
      setSelectedNodeId(newId);
      setSelectedEdgeId(null);
      setCenter(targetPos.x + 125, targetPos.y + 70, {
        zoom: Math.max(getZoom(), 0.85),
        duration: 240,
      });
    },
    [getZoom, setCenter, setContainer],
  );

  const handleUpdateNode = (updated: DialogueNode) => {
    const prevNode = containerRef.current.allNodes.find(
      (n) => n.nodeID === updated.nodeID,
    );
    const isStructuralEdit =
      !prevNode ||
      prevNode.choices.length !== updated.choices.length ||
      prevNode.nextNodeID !== updated.nextNodeID ||
      prevNode.choices.some(
        (c, i) =>
          c.targetNodeID !== updated.choices[i]?.targetNodeID ||
          c.branchType !== updated.choices[i]?.branchType,
      );

    setContainer(
      (prev) => ({
        ...prev,
        allNodes: prev.allNodes.map((n) =>
          n.nodeID === updated.nodeID ? updated : n,
        ),
      }),
      isStructuralEdit ? undefined : { coalesceKey: updated.nodeID },
    );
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
    setSelectedEdgeId(null);
    setErrorMsg(null);
    scheduleFitView();
  };

  const handleImportAsNew = (name: string, parsed: DialogueContainer) => {
    const entry = createLibraryEntry(name, parsed);
    setLibrary((prev) => ({
      activeId: entry.id,
      items: [entry, ...prev.items],
    }));
    resetHistory();
    setSelectedNodeId(
      parsed.startNodeID || parsed.allNodes[0]?.nodeID || null,
    );
    setSelectedEdgeId(null);
    setMobileInspectorOpen(false);
    setErrorMsg(null);
  };

  const handleResetContainer = () => {
    const fresh = createInitialContainer();
    setContainer(fresh);
    setSelectedNodeId(fresh.startNodeID);
    setSelectedEdgeId(null);
    scheduleFitView();
  };

  const handleSelectContainer = (id: string) => {
    const target = library.items.find((i) => i.id === id);
    if (!target) return;
    setLibrary((prev) => ({ ...prev, activeId: id }));
    resetHistory();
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
    resetHistory();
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
    resetHistory();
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
    resetHistory();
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
      setSelectedEdgeId(null);
      setMobileInspectorOpen(false);
      setErrorMsg(null);
      scheduleFitView();
    },
    [scheduleFitView],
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

  const searchMatchedNodes = useMemo(() => {
    const q = nodeSearchQuery.trim().toLowerCase();
    if (!q) return container.allNodes;
    return container.allNodes.filter((n) => {
      const haystack = [
        n.nodeID,
        n.speakerName,
        n.dialogueText,
        ...n.choices.map((c) => c.choiceText),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [container.allNodes, nodeSearchQuery]);

  const contextMenuNode =
    contextMenu?.kind === 'node'
      ? container.allNodes.find((n) => n.nodeID === contextMenu.nodeId)
      : null;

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
          <label
            className={`toolbar-name-field ${!activeEntry.name.trim() ? 'is-empty' : ''}`}
            title="この会話コンテナの名前（なんの会話か入力してください）"
          >
            <span className="toolbar-name-label">会話名</span>
            <input
              type="text"
              className="toolbar-name-input"
              value={activeEntry.name}
              onChange={(e) =>
                handleRenameContainer(activeEntry.id, e.target.value)
              }
              placeholder="名前を入力してください..."
              aria-label="会話名（コンテナ名）"
            />
          </label>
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
          <span className="node-count toolbar-quiet">
            {container.allNodes.length} 件の会話
          </span>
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
            className="btn-secondary btn-quiet"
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
        <div className="graph-area" ref={graphAreaRef}>
          <ReactFlow
            nodes={nodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onNodeDragStart={onNodeDragStart}
            onNodeDragStop={onNodeDragStop}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectStart={() => setConnectingHint(true)}
            onConnectEnd={() => {
              setConnectingHint(false);
              lastConnectEndAtRef.current = Date.now();
            }}
            onClickConnectStart={() => setConnectingHint(true)}
            onClickConnectEnd={() => {
              setConnectingHint(false);
              lastConnectEndAtRef.current = Date.now();
            }}
            isValidConnection={(conn) => conn.source !== conn.target}
            nodeDragThreshold={2}
            connectionDragThreshold={0}
            connectionRadius={42}
            minZoom={0.2}
            maxZoom={2.5}
            onNodeClick={(_, node) => {
              const now = Date.now();
              if (
                now - lastDragEndAtRef.current < 400 ||
                now - lastConnectEndAtRef.current < 400
              ) {
                return;
              }
              setSelectedEdgeId(null);
              const isMobile = window.innerWidth <= 768;
              if (isMobile) {
                if (selectedNodeId === node.id) {
                  setMobileInspectorOpen(true);
                } else {
                  setSelectedNodeId(node.id);
                }
              } else {
                setSelectedNodeId(node.id);
              }
            }}
            onEdgeClick={(_, edge) => {
              setSelectedEdgeId(edge.id);
            }}
            onPaneClick={() => {
              setSelectedEdgeId(null);
              setConnectingHint(false);
              setContextMenu(null);
            }}
            onMoveStart={() => setContextMenu(null)}
            onPaneContextMenu={(event) => {
              event.preventDefault();
              const pos = clampMenuPosition(event.clientX, event.clientY);
              const flowPos = screenToFlowPosition({
                x: event.clientX,
                y: event.clientY,
              });
              setContextMenu({
                kind: 'pane',
                x: pos.x,
                y: pos.y,
                flowPos: {
                  x: Math.round(flowPos.x - 110),
                  y: Math.round(flowPos.y - 45),
                },
              });
            }}
            onNodeContextMenu={(event, node) => {
              event.preventDefault();
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
              const pos = clampMenuPosition(event.clientX, event.clientY);
              setContextMenu({
                kind: 'node',
                x: pos.x,
                y: pos.y,
                nodeId: node.id,
              });
            }}
            onEdgeContextMenu={(event, edge) => {
              event.preventDefault();
              setSelectedEdgeId(edge.id);
              const pos = clampMenuPosition(event.clientX, event.clientY);
              setContextMenu({
                kind: 'edge',
                x: pos.x,
                y: pos.y,
                edgeId: edge.id,
              });
            }}
            forceColorMode={darkMode ? 'dark' : 'light'}
            fitView
            fitViewOptions={{ padding: 0.22, maxZoom: 1.2 }}
            deleteKeyCode={['Backspace', 'Delete']}
          >
            <Background gap={18} size={1} />
            <Panel position="top-left">
              <div className="graph-panel-col">
                <div className="graph-panel-row">
                  <button
                    type="button"
                    className="btn-secondary btn-sm graph-panel-btn btn-quiet"
                    disabled={undoStack.length === 0}
                    title="直前の操作を取り消す (Ctrl+Z)"
                    onClick={handleUndo}
                  >
                    <Undo2 size={14} /> 戻す
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-sm graph-panel-btn btn-quiet"
                    disabled={redoStack.length === 0}
                    title="取り消した操作をやり直す (Ctrl+Y)"
                    onClick={handleRedo}
                  >
                    <Redo2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-sm graph-panel-btn btn-quiet"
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
                  <button
                    type="button"
                    className="btn-secondary btn-sm graph-panel-btn btn-quiet"
                    disabled={container.allNodes.length === 0}
                    title="すべてのノードが画面に収まるように表示"
                    onClick={() =>
                      fitView({ padding: 0.22, duration: 220, maxZoom: 1.2 })
                    }
                  >
                    <Maximize2 size={14} /> 全体表示
                  </button>
                  <button
                    type="button"
                    className={`btn-secondary btn-sm graph-panel-btn ${
                      nodeSearchOpen ? 'is-active' : 'btn-quiet'
                    }`}
                    disabled={container.allNodes.length === 0}
                    title="ノードID・話者名・セリフから検索して移動"
                    onClick={() => setNodeSearchOpen((prev) => !prev)}
                  >
                    <Search size={14} /> 検索
                  </button>
                  <button
                    type="button"
                    className={`btn-secondary btn-sm graph-panel-btn ${
                      diagnostics.issueCount > 0 ? 'graph-btn-warn' : 'btn-quiet'
                    }`}
                    disabled={container.allNodes.length === 0}
                    title="孤立ノード・未接続のチェック"
                    onClick={() => {
                      setDiagnosticsTab('health');
                      setDiagnosticsOpen(true);
                    }}
                  >
                    {diagnostics.issueCount > 0 ? (
                      <AlertTriangle size={14} />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}{' '}
                    診断
                    {diagnostics.issueCount > 0 && (
                      <span className="graph-badge-count">
                        {diagnostics.issueCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-sm graph-panel-btn btn-quiet"
                    disabled={container.allNodes.length === 0}
                    title="自由記述の [演出メモ] を会話全体から抽出"
                    onClick={() => {
                      setDiagnosticsTab('memos');
                      setDiagnosticsOpen(true);
                    }}
                  >
                    <StickyNote size={14} /> メモ
                    {customMemos.length > 0 && (
                      <span className="graph-badge-count graph-badge-muted">
                        {customMemos.length}
                      </span>
                    )}
                  </button>
                </div>

                {nodeSearchOpen && (
                  <div className="graph-search-popover">
                    <div className="graph-search-input-row">
                      <Search size={13} className="graph-search-icon" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        className="cmd-search-input graph-search-input"
                        value={nodeSearchQuery}
                        placeholder="ID・話者・セリフで検索..."
                        onChange={(e) => setNodeSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setNodeSearchOpen(false);
                          } else if (
                            e.key === 'Enter' &&
                            searchMatchedNodes.length > 0
                          ) {
                            handleJumpToNode(searchMatchedNodes[0].nodeID);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => setNodeSearchOpen(false)}
                        aria-label="検索を閉じる"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="graph-search-results">
                      {searchMatchedNodes.length === 0 ? (
                        <div className="graph-search-empty">
                          一致するノードがありません
                        </div>
                      ) : (
                        searchMatchedNodes.map((n) => {
                          const isStart = n.nodeID === container.startNodeID;
                          const isIso = Boolean(
                            container.startNodeID &&
                              !diagnostics.reachableIds.has(n.nodeID),
                          );
                          return (
                            <button
                              key={n.nodeID}
                              type="button"
                              className={`graph-search-item ${
                                n.nodeID === selectedNodeId ? 'active' : ''
                              }`}
                              onClick={() => {
                                handleJumpToNode(n.nodeID);
                                setNodeSearchOpen(false);
                              }}
                            >
                              <div className="graph-search-item-head">
                                <code>{n.nodeID}</code>
                                {n.speakerName && (
                                  <span className="graph-search-speaker">
                                    {n.speakerName}
                                  </span>
                                )}
                                {isStart && (
                                  <span className="start-badge">開始</span>
                                )}
                                {isIso && (
                                  <span className="node-warn-badge node-warn-isolated">
                                    孤立
                                  </span>
                                )}
                              </div>
                              <div className="graph-search-item-text">
                                {n.dialogueText.trim() || '（セリフ未入力）'}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Panel>
            {connectingHint && (
              <Panel position="top-center">
                <div className="graph-connect-hint">
                  つなぎたい先の丸（またはノード端）までドラッグかタップしてください
                </div>
              </Panel>
            )}
            {selectedEdgeId &&
              flowEdges.some((edge) => edge.id === selectedEdgeId) && (
                <Panel position="bottom-center">
                  <button
                    type="button"
                    className="btn-danger btn-sm graph-panel-btn"
                    onClick={() => deleteEdgeById(selectedEdgeId)}
                  >
                    <Trash2 size={14} /> 選択中の線を削除
                  </button>
                </Panel>
              )}
            <Controls />
            <MiniMap
              className="desktop-only"
              pannable
              zoomable
              ariaLabel="全体マップ（ドラッグやクリックで画面移動）"
              onClick={(_event, position) => {
                setCenter(position.x, position.y, {
                  zoom: getZoom(),
                  duration: 200,
                });
              }}
            />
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

          {contextMenu && (
            <div
              ref={contextMenuRef}
              className="graph-context-menu"
              style={{ left: contextMenu.x, top: contextMenu.y }}
              role="menu"
            >
              {contextMenu.kind === 'pane' && (
                <>
                  <button
                    type="button"
                    className="context-menu-item context-menu-item-primary"
                    role="menuitem"
                    onClick={() => {
                      addNodeAtPosition(contextMenu.flowPos);
                      setContextMenu(null);
                    }}
                  >
                    <Plus size={14} /> ここに会話ノードを追加
                  </button>
                  <button
                    type="button"
                    className="context-menu-item"
                    role="menuitem"
                    disabled={container.allNodes.length === 0}
                    onClick={() => {
                      fitView({ padding: 0.22, duration: 220, maxZoom: 1.2 });
                      setContextMenu(null);
                    }}
                  >
                    <Maximize2 size={14} /> 全体表示
                  </button>
                  <button
                    type="button"
                    className="context-menu-item"
                    role="menuitem"
                    disabled={container.allNodes.length <= 1}
                    onClick={() => {
                      handleAutoLayout();
                      setContextMenu(null);
                    }}
                  >
                    <LayoutGrid size={14} /> 自動整列
                  </button>
                </>
              )}

              {contextMenu.kind === 'node' && (
                <>
                  <button
                    type="button"
                    className="context-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setSelectedNodeId(contextMenu.nodeId);
                      setMobileInspectorOpen(true);
                      setContextMenu(null);
                    }}
                  >
                    <SlidersHorizontal size={14} /> この会話を編集
                  </button>
                  {contextMenuNode && contextMenuNode.choices.length === 0 && (
                    <button
                      type="button"
                      className="context-menu-item context-menu-item-primary"
                      role="menuitem"
                      onClick={() => {
                        handleAddNextNode(contextMenu.nodeId);
                        setContextMenu(null);
                      }}
                    >
                      <ArrowRight size={14} /> 次の会話ノードを追加
                    </button>
                  )}
                  <button
                    type="button"
                    className="context-menu-item"
                    role="menuitem"
                    onClick={() => {
                      handleDuplicateNode(contextMenu.nodeId);
                      setContextMenu(null);
                    }}
                  >
                    <Copy size={14} /> このノードを複製
                  </button>
                  {contextMenu.nodeId !== container.startNodeID && (
                    <button
                      type="button"
                      className="context-menu-item"
                      role="menuitem"
                      onClick={() => {
                        setContainer((prev) => ({
                          ...prev,
                          startNodeID: contextMenu.nodeId,
                        }));
                        setContextMenu(null);
                      }}
                    >
                      <Play size={14} /> 開始地点にする
                    </button>
                  )}
                  <button
                    type="button"
                    className="context-menu-item context-menu-item-danger"
                    role="menuitem"
                    onClick={() => {
                      handleDeleteNode(contextMenu.nodeId);
                      setContextMenu(null);
                    }}
                  >
                    <Trash2 size={14} /> このノードを削除
                  </button>
                </>
              )}

              {contextMenu.kind === 'edge' && (
                <button
                  type="button"
                  className="context-menu-item context-menu-item-danger"
                  role="menuitem"
                  onClick={() => {
                    deleteEdgeById(contextMenu.edgeId);
                    setContextMenu(null);
                  }}
                >
                  <Trash2 size={14} /> この接続線を削除
                </button>
              )}
            </div>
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
            onAddNextNode={handleAddNextNode}
            onDuplicateNode={handleDuplicateNode}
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

      <DialogueDiagnosticsModal
        isOpen={diagnosticsOpen}
        initialTab={diagnosticsTab}
        containerName={activeEntry.name}
        diagnostics={diagnostics}
        memos={customMemos}
        onClose={() => setDiagnosticsOpen(false)}
        onJumpToNode={handleJumpToNode}
        onSetStartNode={(id) =>
          setContainer((prev) => ({ ...prev, startNodeID: id }))
        }
      />
    </div>
  );
}

export function App() {
  return (
    <ReactFlowProvider>
      <DialogueEditorApp />
    </ReactFlowProvider>
  );
}

export default App;
