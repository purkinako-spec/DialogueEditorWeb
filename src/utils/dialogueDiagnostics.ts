import { DIALOGUE_COMMANDS } from '../data/dialogueCommands';
import type { DialogueContainer, DialogueNode } from '../types/dialogue';

export const KNOWN_COMMAND_NAMES = new Set(
  DIALOGUE_COMMANDS.map((cmd) => cmd.commandName.toLowerCase()),
);

export interface BrokenTargetEntry {
  node: DialogueNode;
  reasons: string[];
}

export interface DialogueFlowDiagnostics {
  missingStartNode: boolean;
  reachableIds: Set<string>;
  unreachableNodes: DialogueNode[];
  brokenTargetNodes: BrokenTargetEntry[];
  endNodes: DialogueNode[];
  issueCount: number;
}

export interface CustomMemoOccurrence {
  nodeID: string;
  speakerName: string;
  excerpt: string;
}

export interface CustomMemoSummary {
  tag: string;
  count: number;
  occurrences: CustomMemoOccurrence[];
}

export function analyzeDialogueContainer(
  container: DialogueContainer,
): DialogueFlowDiagnostics {
  const nodeMap = new Map(container.allNodes.map((n) => [n.nodeID, n]));
  const reachableIds = new Set<string>();
  const startExists = Boolean(
    container.startNodeID && nodeMap.has(container.startNodeID),
  );

  if (startExists) {
    const queue: string[] = [container.startNodeID];
    reachableIds.add(container.startNodeID);
    let head = 0;
    while (head < queue.length) {
      const currentId = queue[head++];
      const node = nodeMap.get(currentId);
      if (!node) continue;
      if (node.choices.length === 0) {
        if (
          node.nextNodeID &&
          nodeMap.has(node.nextNodeID) &&
          !reachableIds.has(node.nextNodeID)
        ) {
          reachableIds.add(node.nextNodeID);
          queue.push(node.nextNodeID);
        }
      } else {
        for (const ch of node.choices) {
          if (
            ch.targetNodeID &&
            nodeMap.has(ch.targetNodeID) &&
            !reachableIds.has(ch.targetNodeID)
          ) {
            reachableIds.add(ch.targetNodeID);
            queue.push(ch.targetNodeID);
          }
        }
      }
    }
  }

  const unreachableNodes = startExists
    ? container.allNodes.filter((n) => !reachableIds.has(n.nodeID))
    : [...container.allNodes];

  const brokenTargetNodes: BrokenTargetEntry[] = [];
  const endNodes: DialogueNode[] = [];

  for (const node of container.allNodes) {
    const reasons: string[] = [];
    if (node.choices.length === 0) {
      if (!node.nextNodeID) {
        endNodes.push(node);
      } else if (!nodeMap.has(node.nextNodeID)) {
        reasons.push(
          `「次の会話」に指定された「${node.nextNodeID}」が存在しません`,
        );
      }
    } else {
      node.choices.forEach((choice, idx) => {
        const label = choice.choiceText.trim() || `選択肢 #${idx + 1}`;
        if (!choice.targetNodeID) {
          reasons.push(`「${label}」の分岐先が未設定です`);
        } else if (!nodeMap.has(choice.targetNodeID)) {
          reasons.push(
            `「${label}」の分岐先「${choice.targetNodeID}」が存在しません`,
          );
        }
      });
    }

    if (reasons.length > 0) {
      brokenTargetNodes.push({ node, reasons });
    }
  }

  const missingStartNode = container.allNodes.length > 0 && !startExists;
  const issueCount =
    (missingStartNode ? 1 : 0) +
    unreachableNodes.length +
    brokenTargetNodes.length;

  return {
    missingStartNode,
    reachableIds,
    unreachableNodes,
    brokenTargetNodes,
    endNodes,
    issueCount,
  };
}

function stripNoParseBlocks(text: string): string {
  return text.replace(/<noparse>[\s\S]*?<\/noparse>/gi, '');
}

function buildExcerpt(text: string, matchIndex: number, matchLen: number): string {
  const start = Math.max(0, matchIndex - 18);
  const end = Math.min(text.length, matchIndex + matchLen + 22);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end).replace(/\s+/g, ' ')}${suffix}`;
}

export function extractCustomMemos(
  container: DialogueContainer,
): CustomMemoSummary[] {
  const openMemoTags = new Set<string>();
  const rawFindings: Array<{
    rawInner: string;
    isClosing: boolean;
    node: DialogueNode;
    excerpt: string;
  }> = [];

  for (const node of container.allNodes) {
    const cleanText = stripNoParseBlocks(node.dialogueText);
    const regex = /\[([^[\]\n]+)\]/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(cleanText)) !== null) {
      const rawInner = match[1].trim();
      if (!rawInner) continue;
      const isClosing = rawInner.startsWith('/');
      const body = isClosing ? rawInner.slice(1).trim() : rawInner;
      if (!body) continue;

      const cmdBase = body.split(/[:\s]/)[0].trim().toLowerCase();
      if (KNOWN_COMMAND_NAMES.has(cmdBase)) {
        continue;
      }

      if (!isClosing) {
        openMemoTags.add(body);
      }
      rawFindings.push({
        rawInner,
        isClosing,
        node,
        excerpt: buildExcerpt(cleanText, match.index, match[0].length),
      });
    }
  }

  const byTag = new Map<string, CustomMemoSummary>();

  for (const item of rawFindings) {
    if (item.isClosing && openMemoTags.has(item.rawInner.slice(1).trim())) {
      continue;
    }
    const tag = `[${item.rawInner}]`;
    let entry = byTag.get(tag);
    if (!entry) {
      entry = { tag, count: 0, occurrences: [] };
      byTag.set(tag, entry);
    }
    entry.count += 1;
    entry.occurrences.push({
      nodeID: item.node.nodeID,
      speakerName: item.node.speakerName,
      excerpt: item.excerpt,
    });
  }

  return Array.from(byTag.values()).sort((a, b) => b.count - a.count);
}

export function formatMemosChecklist(
  memos: CustomMemoSummary[],
  containerName: string,
): string {
  const title = containerName.trim() || '会話データ';
  const lines: string[] = [`# ${title} - 未実装の演出メモ一覧 (${memos.length}種)`];
  for (const memo of memos) {
    lines.push(`\n- ${memo.tag} (${memo.count}箇所)`);
    for (const occ of memo.occurrences) {
      const speaker = occ.speakerName ? ` [${occ.speakerName}]` : '';
      lines.push(`  - ${occ.nodeID}${speaker}: ${occ.excerpt}`);
    }
  }
  return lines.join('\n');
}
