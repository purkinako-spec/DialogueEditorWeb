import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Flag,
  GitBranch,
  LocateFixed,
  Play,
  StickyNote,
  X,
} from 'lucide-react';
import {
  formatMemosChecklist,
  type CustomMemoSummary,
  type DialogueFlowDiagnostics,
} from '../utils/dialogueDiagnostics';

export type DiagnosticsTab = 'health' | 'memos';

interface DialogueDiagnosticsModalProps {
  isOpen: boolean;
  initialTab?: DiagnosticsTab;
  containerName: string;
  diagnostics: DialogueFlowDiagnostics;
  memos: CustomMemoSummary[];
  onClose: () => void;
  onJumpToNode: (nodeId: string) => void;
  onSetStartNode: (nodeId: string) => void;
}

export function DialogueDiagnosticsModal({
  isOpen,
  initialTab = 'health',
  containerName,
  diagnostics,
  memos,
  onClose,
  onJumpToNode,
  onSetStartNode,
}: DialogueDiagnosticsModalProps) {
  const [tab, setTab] = useState<DiagnosticsTab>(initialTab);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setCopied(false);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const totalMemoOccurrences = memos.reduce((sum, m) => sum + m.count, 0);

  const handleCopyMemos = async () => {
    try {
      const text = formatMemosChecklist(memos, containerName);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard might be blocked in non-HTTPS contexts
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <GitBranch size={16} /> 会話チェック・演出メモ一覧
          </h3>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="閉じる"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'health'}
            className={`modal-tab ${tab === 'health' ? 'active' : ''}`}
            onClick={() => setTab('health')}
          >
            <AlertTriangle size={14} /> フロー診断 ({diagnostics.issueCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'memos'}
            className={`modal-tab ${tab === 'memos' ? 'active' : ''}`}
            onClick={() => setTab('memos')}
          >
            <StickyNote size={14} /> 演出メモ一覧 ({memos.length})
          </button>
        </div>

        <div className="modal-body help-body">
          {tab === 'health' ? (
            <div className="help-section">
              {diagnostics.issueCount === 0 ? (
                <div className="inline-alert inline-alert-success">
                  <CheckCircle2 size={16} />
                  <span>
                    開始地点からすべての会話ノードに到達でき、未接続の選択肢やリンク切れも見つかりませんでした。
                  </span>
                </div>
              ) : (
                <div className="inline-alert inline-alert-warn">
                  <AlertTriangle size={16} />
                  <span>
                    開始地点から辿れない孤立ノード、または接続が切れている箇所が{' '}
                    <strong>{diagnostics.issueCount} 件</strong> あります。
                  </span>
                </div>
              )}

              {diagnostics.missingStartNode && (
                <div className="help-card help-card-warn">
                  <h4>開始地点（startNodeID）が未設定または不明です</h4>
                  <p className="field-hint">
                    右側の編集パネルまたはノード右クリックメニューから「開始地点にする」を1つ設定してください。
                  </p>
                </div>
              )}

              <div className="help-card">
                <h4>
                  <AlertTriangle size={14} /> 開始地点から到達できない孤立ノード (
                  {diagnostics.unreachableNodes.length}件)
                </h4>
                {diagnostics.unreachableNodes.length === 0 ? (
                  <p className="field-hint">孤立しているノードはありません。</p>
                ) : (
                  <div className="diag-list">
                    {diagnostics.unreachableNodes.map((node) => (
                      <div key={node.nodeID} className="diag-item">
                        <div className="diag-item-main">
                          <div className="diag-item-title">
                            <code>{node.nodeID}</code>
                            {node.speakerName && (
                              <span className="diag-speaker">{node.speakerName}</span>
                            )}
                          </div>
                          <div className="diag-item-sub">
                            {node.dialogueText.trim() || '（セリフ未入力）'}
                          </div>
                        </div>
                        <div className="diag-item-actions">
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() => onSetStartNode(node.nodeID)}
                            title="このノードを開始地点にする"
                          >
                            <Play size={12} /> 開始にする
                          </button>
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            onClick={() => {
                              onJumpToNode(node.nodeID);
                              onClose();
                            }}
                          >
                            <LocateFixed size={12} /> 移動
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="help-card">
                <h4>
                  <AlertTriangle size={14} /> 未接続・リンク切れノード (
                  {diagnostics.brokenTargetNodes.length}件)
                </h4>
                {diagnostics.brokenTargetNodes.length === 0 ? (
                  <p className="field-hint">
                    未設定の選択肢や存在しないノードへの参照はありません。
                  </p>
                ) : (
                  <div className="diag-list">
                    {diagnostics.brokenTargetNodes.map(({ node, reasons }) => (
                      <div key={node.nodeID} className="diag-item">
                        <div className="diag-item-main">
                          <div className="diag-item-title">
                            <code>{node.nodeID}</code>
                            {node.speakerName && (
                              <span className="diag-speaker">{node.speakerName}</span>
                            )}
                          </div>
                          <ul className="diag-reason-list">
                            {reasons.map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="diag-item-actions">
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            onClick={() => {
                              onJumpToNode(node.nodeID);
                              onClose();
                            }}
                          >
                            <LocateFixed size={12} /> 移動
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="help-card">
                <h4>
                  <Flag size={14} /> 会話の終了地点 ({diagnostics.endNodes.length}件)
                </h4>
                {diagnostics.endNodes.length === 0 ? (
                  <p className="field-hint">
                    終端ノード（次の会話が空のノード）がありません。ループしている可能性があります。
                  </p>
                ) : (
                  <div className="diag-list">
                    {diagnostics.endNodes.map((node) => (
                      <div key={node.nodeID} className="diag-item">
                        <div className="diag-item-main">
                          <div className="diag-item-title">
                            <code>{node.nodeID}</code>
                            {node.speakerName && (
                              <span className="diag-speaker">{node.speakerName}</span>
                            )}
                          </div>
                          <div className="diag-item-sub">
                            {node.dialogueText.trim() || '（セリフ未入力）'}
                          </div>
                        </div>
                        <div className="diag-item-actions">
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() => {
                              onJumpToNode(node.nodeID);
                              onClose();
                            }}
                          >
                            <LocateFixed size={12} /> 移動
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="help-section">
              <div className="data-summary-row">
                <span>
                  Unityの既存19コマンドに当てはまらない自由記述の{' '}
                  <code>[演出メモ]</code> を抽出しました（計 {totalMemoOccurrences}{' '}
                  箇所）。
                </span>
                {memos.length > 0 && (
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={handleCopyMemos}
                  >
                    {copied ? (
                      <>
                        <Check size={13} /> コピーしました
                      </>
                    ) : (
                      <>
                        <ClipboardCopy size={13} /> 一覧をコピー
                      </>
                    )}
                  </button>
                )}
              </div>

              {memos.length === 0 ? (
                <div className="empty-folder-note">
                  自由記述の <code>[演出メモ]</code> は見つかりませんでした。セリフ内に{' '}
                  <code>[笑顔]</code> や <code>[ここでSE]</code> のように書いた箇所があるとここに一覧表示されます。
                </div>
              ) : (
                memos.map((memo) => (
                  <div key={memo.tag} className="help-card">
                    <div className="cmd-card-header">
                      <div className="cmd-card-title">
                        <code className="cmd-tag-badge">{memo.tag}</code>
                        <span className="diag-memo-count">{memo.count}箇所で使用</span>
                      </div>
                    </div>
                    <div className="diag-list diag-list-spaced">
                      {memo.occurrences.map((occ, idx) => (
                        <div key={`${occ.nodeID}-${idx}`} className="diag-item">
                          <div className="diag-item-main">
                            <div className="diag-item-title">
                              <code>{occ.nodeID}</code>
                              {occ.speakerName && (
                                <span className="diag-speaker">
                                  {occ.speakerName}
                                </span>
                              )}
                            </div>
                            <div className="diag-item-sub">{occ.excerpt}</div>
                          </div>
                          <div className="diag-item-actions">
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => {
                                onJumpToNode(occ.nodeID);
                                onClose();
                              }}
                            >
                              <LocateFixed size={12} /> 移動
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="modal-footer help-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
