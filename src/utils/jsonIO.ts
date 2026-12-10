import {
  type ConditionOperator,
  type DialogueContainer,
  type DialogueNode,
  createInitialContainer,
} from '../types/dialogue';

const LEGACY_STORAGE_KEY = 'dialogue_container_editor_v1';
const LIBRARY_STORAGE_KEY = 'dialogue_container_library_v1';

export interface GitHubSyncInfo {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  lastSentAt: string;
  lastSentHash: string;
  htmlUrl?: string;
  commitUrl?: string;
}

export interface SavedContainerEntry {
  id: string;
  name: string;
  updatedAt: string;
  container: DialogueContainer;
  githubSync?: GitHubSyncInfo;
}

export type ContainerSendStatus = 'synced' | 'modified' | 'unsent';

export interface ContainerLibrary {
  activeId: string;
  items: SavedContainerEntry[];
}

const OPERATOR_INDEX_MAP: ConditionOperator[] = [
  'GreaterOrEqual',
  'LessOrEqual',
  'Equal',
  'Greater',
  'Less',
  'NotEqual',
];

function normalizeOperator(op: unknown): ConditionOperator {
  if (typeof op === 'number' && op >= 0 && op < OPERATOR_INDEX_MAP.length) {
    return OPERATOR_INDEX_MAP[op];
  }
  if (typeof op === 'string' && OPERATOR_INDEX_MAP.includes(op as ConditionOperator)) {
    return op as ConditionOperator;
  }
  return 'GreaterOrEqual';
}

export function parseDialogueContainerJson(raw: string): DialogueContainer {
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSONの形式が正しくありません（オブジェクトが必要です）。');
  }

  const rawNodes = Array.isArray(parsed.allNodes) ? parsed.allNodes : [];
  const allNodes: DialogueNode[] = rawNodes.map((n: Record<string, unknown>, idx: number) => {
    const pos = (n.graphPosition as Record<string, unknown>) || {};
    const rawChoices = Array.isArray(n.choices) ? n.choices : [];
    return {
      nodeID: typeof n.nodeID === 'string' && n.nodeID.trim() ? n.nodeID : `node_${idx + 1}`,
      speakerName: typeof n.speakerName === 'string' ? n.speakerName : '',
      dialogueText: typeof n.dialogueText === 'string' ? n.dialogueText : '',
      nextNodeID: typeof n.nextNodeID === 'string' ? n.nextNodeID : '',
      graphPosition: {
        x: typeof pos.x === 'number' ? pos.x : 100 + (idx % 4) * 280,
        y: typeof pos.y === 'number' ? pos.y : 100 + Math.floor(idx / 4) * 200,
      },
      choices: rawChoices.map((c: Record<string, unknown>) => ({
        choiceText: typeof c.choiceText === 'string' ? c.choiceText : '',
        targetNodeID: typeof c.targetNodeID === 'string' ? c.targetNodeID : '',
        branchType: typeof c.branchType === 'string' ? c.branchType : 'DefaultChoice',
        conditionKey: typeof c.conditionKey === 'string' ? c.conditionKey : '',
        conditionOperator: normalizeOperator(c.conditionOperator),
        conditionValue: typeof c.conditionValue === 'number' ? c.conditionValue : 0,
      })),
    };
  });

  return {
    startNodeID:
      typeof parsed.startNodeID === 'string'
        ? parsed.startNodeID
        : allNodes[0]?.nodeID ?? '',
    allNodes,
  };
}

export function serializeDialogueContainer(container: DialogueContainer): string {
  return JSON.stringify(container, null, 2);
}

export function downloadContainerJson(
  container: DialogueContainer,
  filename = 'dialogue_container.json'
): void {
  const json = serializeDialogueContainer(container);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function createLibraryEntry(
  name: string,
  container: DialogueContainer
): SavedContainerEntry {
  return {
    id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    updatedAt: new Date().toISOString(),
    container,
  };
}

export function loadLibraryFromLocalStorage(): ContainerLibrary {
  try {
    const rawLib = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (rawLib) {
      const parsed = JSON.parse(rawLib) as ContainerLibrary;
      if (Array.isArray(parsed.items) && parsed.items.length > 0) {
        return {
          activeId: parsed.activeId || parsed.items[0].id,
          items: parsed.items,
        };
      }
    }

    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    const initialContainer = legacy
      ? parseDialogueContainerJson(legacy)
      : createInitialContainer();
    const first = createLibraryEntry('', initialContainer);
    return { activeId: first.id, items: [first] };
  } catch {
    const first = createLibraryEntry('', createInitialContainer());
    return { activeId: first.id, items: [first] };
  }
}

export function saveLibraryToLocalStorage(library: ContainerLibrary): void {
  try {
    localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(library));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeContainerHash(container: DialogueContainer): string {
  const str = serializeDialogueContainer(container);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${(hash >>> 0).toString(16)}_${str.length}`;
}

export function getContainerSendStatus(entry: SavedContainerEntry): ContainerSendStatus {
  if (!entry.githubSync) return 'unsent';
  const currentHash = computeContainerHash(entry.container);
  return currentHash === entry.githubSync.lastSentHash ? 'synced' : 'modified';
}

export function isSafeGitHubUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'github.com' || parsed.hostname.endsWith('.github.com'))
    );
  } catch {
    return false;
  }
}

