export type ConditionOperator =
  | 'GreaterOrEqual'
  | 'LessOrEqual'
  | 'Equal'
  | 'Greater'
  | 'Less'
  | 'NotEqual';

export type BranchType =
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
  'DefaultChoice',
  'AutoBranch',
  'SpecialUI',
  'CustomUI',
];

export function createEmptyChoice(): ChoiceData {
  return {
    choiceText: 'New Choice',
    targetNodeID: '',
    branchType: 'DefaultChoice',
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
