import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Play } from 'lucide-react';
import type { DialogueNode } from '../types/dialogue';

export interface DialogueFlowNodeData extends Record<string, unknown> {
  dialogueNode: DialogueNode;
  isStart: boolean;
}

export function DialogueNodeCard({ data, selected }: NodeProps) {
  const { dialogueNode, isStart } = data as DialogueFlowNodeData;
  const hasChoices = dialogueNode.choices.length > 0;

  return (
    <div
      className={`dialogue-node-card ${selected ? 'selected' : ''} ${
        isStart ? 'is-start' : ''
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="node-handle target-handle"
      />

      <div className="node-header">
        <span className="node-id">{dialogueNode.nodeID}</span>
        {isStart && (
          <span className="start-badge" title="会話の開始地点">
            <Play size={10} fill="currentColor" /> 開始
          </span>
        )}
      </div>

      {dialogueNode.speakerName && (
        <div className="node-speaker">{dialogueNode.speakerName}</div>
      )}

      <div className="node-text">
        {dialogueNode.dialogueText || (
          <span className="placeholder-text">（セリフ未入力）</span>
        )}
      </div>

      {!hasChoices ? (
        <div className="node-footer-single">
          <span className="handle-label">次の会話</span>
          <Handle
            type="source"
            position={Position.Right}
            id="next"
            className="node-handle source-handle"
          />
        </div>
      ) : (
        <div className="node-choices">
          {dialogueNode.choices.map((choice, idx) => (
            <div key={idx} className="node-choice-row">
              <span className="choice-label" title={choice.choiceText}>
                {choice.choiceText || `選択肢 ${idx + 1}`}
              </span>
              <Handle
                type="source"
                position={Position.Right}
                id={`choice-${idx}`}
                className="node-handle source-handle"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
