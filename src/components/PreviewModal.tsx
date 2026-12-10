import { useEffect, useState } from 'react';
import { Play, RotateCcw, ArrowRight, X, ArrowLeft } from 'lucide-react';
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
  const initialId =
    container.startNodeID &&
    container.allNodes.some((n) => n.nodeID === container.startNodeID)
      ? container.startNodeID
      : container.allNodes[0]?.nodeID || '';

  const [history, setHistory] = useState<string[]>(initialId ? [initialId] : []);

  useEffect(() => {
    if (isOpen) {
      setHistory(initialId ? [initialId] : []);
    }
  }, [isOpen, initialId]);

  if (!isOpen) return null;

  const currentNodeId = history[history.length - 1] ?? '';
  const currentNode = container.allNodes.find(
    (n) => n.nodeID === currentNodeId,
  );

  const handleAdvance = (targetId: string) => {
    if (!targetId) return;
    setHistory((prev) => [...prev, targetId]);
  };

  const handleBack = () => {
    if (history.length <= 1) return;
    setHistory((prev) => prev.slice(0, -1));
  };

  const handleRestart = () => {
    setHistory(initialId ? [initialId] : []);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-medium"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <Play size={16} /> テスト再生: {name.trim() || '（名前未入力）'}
          </h3>
          <div className="modal-header-actions">
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={history.length <= 1}
              title={
                history.length <= 1
                  ? '開始地点のためこれ以上戻れません'
                  : '1つ前の会話に戻る'
              }
              onClick={handleBack}
            >
              <ArrowLeft size={14} /> 戻る
            </button>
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

        <div className="modal-body">
          {container.allNodes.length === 0 ? (
            <div className="empty-folder-note">
              会話ノードがまだありません。「会話ノードを追加」からノードを作成してください。
            </div>
          ) : !currentNode ? (
            <div className="sim-stage">
              <div className="sim-end">
                {currentNodeId
                  ? `接続先のノード（ID: ${currentNodeId}）が見つかりませんでした。削除されたかIDが変更された可能性があります。`
                  : '会話が終了しました。'}
              </div>
              <button
                type="button"
                className="btn-primary btn-sm sim-next-btn"
                onClick={handleRestart}
              >
                <RotateCcw size={14} /> 最初から再生
              </button>
            </div>
          ) : (
            <div className="sim-stage">
              <div className="sim-node-meta">
                <code>{currentNode.nodeID}</code>
                {currentNode.nodeID === container.startNodeID && (
                  <span className="start-badge">開始</span>
                )}
              </div>
              {currentNode.speakerName && (
                <div className="sim-speaker">{currentNode.speakerName}</div>
              )}
              <div className="sim-text">
                {currentNode.dialogueText || '（セリフ未入力）'}
              </div>

              {currentNode.choices.length > 0 ? (
                <div className="sim-choices">
                  {currentNode.choices.map((choice, idx) => {
                    const targetExists = Boolean(
                      choice.targetNodeID &&
                      container.allNodes.some(
                        (n) => n.nodeID === choice.targetNodeID,
                      ),
                    );
                    const disabledReason = !choice.targetNodeID
                      ? '分岐先ノードが未設定のため進めません'
                      : !targetExists
                        ? `分岐先「${choice.targetNodeID}」が存在しないため進めません`
                        : undefined;
                    return (
                      <button
                        key={idx}
                        type="button"
                        className="sim-choice-btn"
                        disabled={!targetExists}
                        title={disabledReason}
                        onClick={() => handleAdvance(choice.targetNodeID)}
                      >
                        <span>
                          {choice.choiceText || `選択肢 ${idx + 1}`}
                          {choice.conditionKey && (
                            <small className="sim-cond">
                              {' '}
                              [{choice.conditionKey}]
                            </small>
                          )}
                        </span>
                        <span className="sim-target">
                          {targetExists
                            ? `→ ${choice.targetNodeID}`
                            : choice.targetNodeID
                              ? `⚠ ${choice.targetNodeID} 不明`
                              : '（未接続）'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : currentNode.nextNodeID ? (
                <button
                  type="button"
                  className="btn-primary btn-sm sim-next-btn"
                  onClick={() => handleAdvance(currentNode.nextNodeID)}
                >
                  次へ ({currentNode.nextNodeID}) <ArrowRight size={14} />
                </button>
              ) : (
                <div className="sim-end">会話の終端です。</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
