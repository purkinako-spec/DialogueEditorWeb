export type ConditionOperator =
  | 'GreaterOrEqual'
  | 'LessOrEqual'
  | 'Equal'
  | 'Greater'
  | 'Less'
  | 'NotEqual';

export type BranchType =
  | 'DefaultChoiceHandler'
  | 'AutoBranchHandler'
  | 'KeyNavBranchHandler'
  | 'PrefabUIBranchHandler'
  | 'RandomChoiceHandler'
  | 'DefaultChoice'
  | 'AutoBranch'
  | 'SpecialUI'
  | 'CustomUI';

export interface Vector2 {
  x: number;
  y: number;
}

export interface ChoiceData {
  choiceText: string;
  targetNodeID: string;
  branchType: BranchType | string;
  conditionKey: string;
  conditionOperator: ConditionOperator;
  conditionValue: number;
}

export interface DialogueNode {
  graphPosition: Vector2;
  nextNodeID: string;
  nodeID: string;
  speakerName: string;
  dialogueText: string;
  choices: ChoiceData[];
}

export interface DialogueContainer {
  startNodeID: string;
  allNodes: DialogueNode[];
}

export const CONDITION_OPERATORS: { value: ConditionOperator; label: string }[] = [
  { value: 'GreaterOrEqual', label: '>=' },
  { value: 'LessOrEqual', label: '<=' },
  { value: 'Equal', label: '==' },
  { value: 'Greater', label: '>' },
  { value: 'Less', label: '<' },
  { value: 'NotEqual', label: '!=' },
];

export const BRANCH_TYPES: BranchType[] = [
  'DefaultChoiceHandler',
  'AutoBranchHandler',
  'KeyNavBranchHandler',
  'PrefabUIBranchHandler',
  'RandomChoiceHandler',
];

export const BRANCH_TYPE_META: Record<
  string,
  { label: string; description: string }
> = {
  DefaultChoiceHandler: {
    label: '通常の選択肢 (DefaultChoiceHandler)',
    description: '標準UIに選択肢ボタンを表示します（フラグ条件対応）。',
  },
  AutoBranchHandler: {
    label: '自動分岐 (AutoBranchHandler)',
    description: '入力を待たずに指定した分岐先へ自動で進みます（優先度高）。',
  },
  KeyNavBranchHandler: {
    label: 'キー・十字キー操作UI (KeyNavBranchHandler)',
    description: '上下キーやゲームパッドでカーソル移動して選ぶUIを表示します（フラグ条件対応）。',
  },
  PrefabUIBranchHandler: {
    label: '独自プレハブUI (PrefabUIBranchHandler)',
    description: 'Unity側で用意した独自デザインの選択肢UIプレハブを表示します（フラグ条件対応）。',
  },
  RandomChoiceHandler: {
    label: 'ランダム自動分岐 (RandomChoiceHandler)',
    description: '設定された選択肢の中からランダムで1つを自動選択して進みます。',
  },
  DefaultChoice: {
    label: '通常の選択肢・旧表記 (DefaultChoice)',
    description: 'DefaultChoiceHandler と互換動作する旧表記です。',
  },
  AutoBranch: {
    label: '自動分岐・旧表記 (AutoBranch)',
    description: 'AutoBranchHandler と互換動作する旧表記です。',
  },
  SpecialUI: {
    label: '特殊UI・旧表記 (SpecialUI)',
    description: '旧表記の分岐タイプです。',
  },
  CustomUI: {
    label: 'カスタムUI・旧表記 (CustomUI)',
    description: '旧表記の分岐タイプです。',
  },
};

export function createEmptyChoice(): ChoiceData {
  return {
    choiceText: 'New Choice',
    targetNodeID: '',
    branchType: 'DefaultChoiceHandler',
    conditionKey: '',
    conditionOperator: 'GreaterOrEqual',
    conditionValue: 0,
  };
}

export function createEmptyNode(
  nodeID: string,
  position: Vector2 = { x: 100, y: 100 }
): DialogueNode {
  return {
    graphPosition: position,
    nextNodeID: '',
    nodeID,
    speakerName: '',
    dialogueText: '',
    choices: [],
  };
}

export function createInitialContainer(): DialogueContainer {
  const startId = 'node_1';
  return {
    startNodeID: startId,
    allNodes: [
      {
        graphPosition: { x: 120, y: 120 },
        nextNodeID: '',
        nodeID: startId,
        speakerName: 'Narrator',
        dialogueText: 'Hello! Edit this dialogue node or add new ones.',
        choices: [],
      },
    ],
  };
}

export function generateUniqueNodeId(existingNodes: DialogueNode[]): string {
  const ids = new Set(existingNodes.map((n) => n.nodeID));
  let idx = existingNodes.length + 1;
  while (ids.has(`node_${idx}`)) {
    idx++;
  }
  return `node_${idx}`;
}
