import { useEffect, useState } from 'react';
import { Play, RotateCcw, ArrowRight, X } from 'lucide-react';
import type { DialogueContainer } from '../types/dialogue';

interface PreviewModalProps {
  isOpen: boolean;
  name: string;
  container: DialogueContainer;
  onClose: () => void;
}

export function PreviewModal({
  isOpen,
  name,
  container,
  onClose,
}: PreviewModalProps) {
  const [currentNodeId, setCurrentNodeId] = useState<string>(
    container.startNodeID || container.allNodes[0]?.nodeID || ''
  );

  useEffect(() => {
    if (isOpen) {
      setCurrentNodeId(
        container.startNodeID || container.allNodes[0]?.nodeID || ''
      );
    }
  }, [isOpen, container]);

  if (!isOpen) return null;

  const currentNode = container.allNodes.find(
    (n) => n.nodeID === currentNodeId
  );

  const handleRestart = () => {
    setCurrentNodeId(
      container.startNodeID || container.allNodes[0]?.nodeID || ''
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card preview-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <Play size={16} /> プレビュー: {name}
          </h3>
          <div className="modal-header-actions">
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleRestart}
              title="最初からやり直す"
            >
              <RotateCcw size={14} /> 最初から
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              aria-label="閉じる"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body preview-body">
          {!currentNode ? (
            <div className="preview-end-box">
              <p>会話が終了しました。</p>
              <button
                type="button"
                className="btn-primary"
                onClick={handleRestart}
              >
                <RotateCcw size={14} /> 最初から再生
              </button>
            </div>
          ) : (
            <div className="preview-stage">
              <div className="preview-dialogue-box">
                <div className="preview-speaker">
                  {currentNode.speakerName || '（話者なし）'}
                </div>
                <div className="preview-text">
                  {currentNode.dialogueText || '（セリフ未入力）'}
                </div>
                <div className="preview-node-id">ID: {currentNode.nodeID}</div>
              </div>

              {currentNode.choices.length > 0 ? (
                <div className="preview-choices">
                  {currentNode.choices.map((choice, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="preview-choice-btn"
                      onClick={() => setCurrentNodeId(choice.targetNodeID)}
                    >
                      <span>{choice.choiceText || `選択肢 ${idx + 1}`}</span>
                      {choice.conditionKey && (
                        <small className="preview-cond-tag">
                          条件: {choice.conditionKey}
                        </small>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="preview-next-row">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setCurrentNodeId(currentNode.nextNodeID)}
                  >
                    {currentNode.nextNodeID ? (
                      <>
                        次へ <ArrowRight size={15} />
                      </>
                    ) : (
                      '会話を終了する'
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
