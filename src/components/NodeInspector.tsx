import { useEffect, useId, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Play,
  X,
  AlertCircle,
  Sparkles,
  Type,
  Copy,
  ArrowRight,
} from 'lucide-react';
import {
  BRANCH_TYPES,
  BRANCH_TYPE_META,
  CONDITION_OPERATORS,
  createEmptyChoice,
  type ChoiceData,
  type ConditionOperator,
  type DialogueNode,
} from '../types/dialogue';
import type { DialogueCommandWrapPair } from '../data/dialogueCommands';
import { CommandPickerModal, type PickerMode } from './CommandPickerModal';

interface NodeInspectorProps {
  node: DialogueNode | null;
  allNodeIds: string[];
  isStartNode: boolean;
  onChange: (updated: DialogueNode) => void;
  onRenameId: (oldId: string, newId: string) => void;
  onSetStart: (nodeId: string) => void;
  onAddNextNode: (sourceNodeId: string, choiceIndex?: number) => void;
  onDuplicateNode: (sourceNodeId: string) => void;
  onDelete: (nodeId: string) => void;
  onCloseMobile?: () => void;
}

export function NodeInspector({
  node,
  allNodeIds,
  isStartNode,
  onChange,
  onRenameId,
  onSetStart,
  onAddNextNode,
  onDuplicateNode,
  onDelete,
  onCloseMobile,
}: NodeInspectorProps) {
  const [idDraft, setIdDraft] = useState(node?.nodeID ?? '');
  const [idError, setIdError] = useState<string | null>(null);
  const [commandModalOpen, setCommandModalOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<PickerMode>('command');
  const [selectedTextForModal, setSelectedTextForModal] = useState('');
  const dialogueTextareaRef = useRef<HTMLTextAreaElement>(null);
  const selectionRangeRef = useRef<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });
  const dialogueTextareaId = useId();

  useEffect(() => {
    setIdDraft(node?.nodeID ?? '');
    setIdError(null);
    const len = node?.dialogueText.length ?? 0;
    selectionRangeRef.current = { start: len, end: len };
  }, [node?.nodeID]);

  if (!node) {
    return (
      <div className="inspector-empty">
        <p>左のグラフから会話ノードをクリックすると、ここで内容を編集できます。</p>
      </div>
    );
  }

  const handleIdInputChange = (raw: string) => {
    setIdDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setIdError('ノードIDを空にすることはできません。');
      return;
    }
    if (trimmed !== node.nodeID && allNodeIds.includes(trimmed)) {
      setIdError(`「${trimmed}」はすでに別のノードで使用されているため変更できません。`);
      return;
    }
    setIdError(null);
    if (trimmed !== node.nodeID) {
      onRenameId(node.nodeID, trimmed);
    }
  };

  const handleIdBlur = () => {
    const trimmed = idDraft.trim();
    if (!trimmed || (trimmed !== node.nodeID && allNodeIds.includes(trimmed))) {
      setIdDraft(node.nodeID);
      setIdError(null);
    }
  };

  const updateField = <K extends keyof DialogueNode>(
    key: K,
    value: DialogueNode[K]
  ) => {
    onChange({ ...node, [key]: value });
  };

  const updateChoice = (index: number, patch: Partial<ChoiceData>) => {
    const nextChoices = node.choices.map((c, i) =>
      i === index ? { ...c, ...patch } : c
    );
    updateField('choices', nextChoices);
  };

  const addChoice = () => {
    updateField('choices', [...node.choices, createEmptyChoice()]);
  };

  const removeChoice = (index: number) => {
    updateField(
      'choices',
      node.choices.filter((_, i) => i !== index)
    );
  };

  const syncTextareaSelection = () => {
    const el = dialogueTextareaRef.current;
    if (!el) return;
    selectionRangeRef.current = {
      start: el.selectionStart ?? node.dialogueText.length,
      end: el.selectionEnd ?? node.dialogueText.length,
    };
  };

  const handleOpenPickerModal = (mode: PickerMode) => {
    const el = dialogueTextareaRef.current;
    const text = node.dialogueText;
    let start = text.length;
    let end = text.length;
    if (el) {
      start = el.selectionStart ?? selectionRangeRef.current.start;
      end = el.selectionEnd ?? selectionRangeRef.current.end;
    } else {
      start = Math.min(selectionRangeRef.current.start, text.length);
      end = Math.min(selectionRangeRef.current.end, text.length);
    }
    selectionRangeRef.current = { start, end };
    setSelectedTextForModal(text.slice(start, end));
    setPickerMode(mode);
    setCommandModalOpen(true);
  };

  const applyDialogueInsertion = (
    snippet: string,
    wrapPair?: DialogueCommandWrapPair,
  ) => {
    const text = node.dialogueText;
    const rawStart = Math.min(selectionRangeRef.current.start, text.length);
    const rawEnd = Math.min(selectionRangeRef.current.end, text.length);
    const start = Math.min(rawStart, rawEnd);
    const end = Math.max(rawStart, rawEnd);

    const before = text.slice(0, start);
    const selected = text.slice(start, end);
    const after = text.slice(end);

    let nextText = '';
    let nextSelStart = 0;
    let nextSelEnd = 0;

    if (wrapPair) {
      const inner = selected || wrapPair.placeholder;
      nextText = `${before}${wrapPair.open}${inner}${wrapPair.close}${after}`;
      nextSelStart = before.length + wrapPair.open.length;
      nextSelEnd = nextSelStart + inner.length;
    } else {
      nextText = `${before}${snippet}${after}`;
      nextSelStart = before.length + snippet.length;
      nextSelEnd = nextSelStart;
    }

    updateField('dialogueText', nextText);
    selectionRangeRef.current = { start: nextSelStart, end: nextSelEnd };
    setCommandModalOpen(false);

    requestAnimationFrame(() => {
      const el = dialogueTextareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextSelStart, nextSelEnd);
      }
    });
  };

  const otherNodeIds = allNodeIds.filter((id) => id !== node.nodeID);

  return (
    <div className="inspector-panel">
      <div className="inspector-header">
        <h3>会話の編集</h3>
        <div className="inspector-header-actions">
          {!isStartNode && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => onSetStart(node.nodeID)}
              title="この会話を開始地点にする"
            >
              <Play size={14} /> 開始地点にする
            </button>
          )}
          <button
            type="button"
            className="btn-icon"
            onClick={() => onDuplicateNode(node.nodeID)}
            title="この会話ノードを複製"
            aria-label="この会話ノードを複製"
          >
            <Copy size={15} />
          </button>
          <button
            type="button"
            className="btn-icon-danger"
            onClick={() => onDelete(node.nodeID)}
            title="この会話ノードを削除"
            aria-label="この会話ノードを削除"
          >
            <Trash2 size={15} />
          </button>
          {onCloseMobile && (
            <button
              type="button"
              className="btn-icon mobile-only"
              onClick={onCloseMobile}
              aria-label="編集パネルを閉じる"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      <div className="inspector-body">
        <label className="field-group field-group-primary">
          <span>話者名（キャラクター名）</span>
          <input
            type="text"
            value={node.speakerName}
            placeholder="例: 主人公、ナレーター"
            onChange={(e) => updateField('speakerName', e.target.value)}
          />
        </label>

        <div className="field-group field-group-primary">
          <div className="field-label-row">
            <label htmlFor={dialogueTextareaId}>セリフ・本文</label>
            <div className="field-label-actions">
              <button
                type="button"
                className="btn-secondary btn-sm cmd-insert-trigger"
                onClick={() => handleOpenPickerModal('command')}
              >
                <Sparkles size={13} /> コマンド挿入
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm cmd-insert-trigger"
                onClick={() => handleOpenPickerModal('richtext')}
              >
                <Type size={13} /> リッチテキスト
              </button>
            </div>
          </div>
          <textarea
            ref={dialogueTextareaRef}
            id={dialogueTextareaId}
            rows={4}
            value={node.dialogueText}
            placeholder="ここにセリフを入力してください..."
            onChange={(e) => {
              updateField('dialogueText', e.target.value);
              syncTextareaSelection();
            }}
            onClick={syncTextareaSelection}
            onKeyUp={syncTextareaSelection}
            onSelect={syncTextareaSelection}
          />
          <span className="field-hint">
            「コマンド挿入」から演出タグ、「リッチテキスト」から文字色・太字などの装飾タグを入力できます。わからない場合は{' '}
            <code>[笑顔]</code> や <code>[ここで効果音]</code> のように{' '}
            <code>[演出の説明]</code> だけ書いても問題ありません（継続する演出の終わりは{' '}
            <code>[/演出の説明]</code>）。
          </span>
        </div>

        {node.choices.length === 0 ? (
          <label className="field-group field-group-primary">
            <span>次の会話（選択肢がない場合）</span>
            <select
              value={node.nextNodeID}
              onChange={(e) => updateField('nextNodeID', e.target.value)}
            >
              <option value="">（なし / 会話終了）</option>
              {otherNodeIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
            {otherNodeIds.length === 0 && (
              <span className="field-hint">
                ※他のノードがないため接続先を選べません。下のボタンから次の会話を作成できます。
              </span>
            )}
            <button
              type="button"
              className="btn-secondary btn-sm inspector-quick-next-btn"
              onClick={() => onAddNextNode(node.nodeID)}
            >
              <ArrowRight size={13} /> この会話の次にノードを追加
            </button>
          </label>
        ) : (
          <div className="field-hint">
            ※選択肢を追加中のため、「次の会話」は下の各選択肢の分岐先で設定します。
          </div>
        )}

        <div className="choices-section">
          <div className="choices-header">
            <span>選択肢 ({node.choices.length}件)</span>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={addChoice}
            >
              <Plus size={14} /> 選択肢を追加
            </button>
          </div>

          {node.choices.map((choice, idx) => {
            const isDefaultBranch =
              choice.branchType === 'DefaultChoiceHandler' ||
              choice.branchType === 'DefaultChoice';
            const hasCustomCondition =
              !isDefaultBranch ||
              Boolean(choice.conditionKey.trim()) ||
              choice.conditionValue !== 0;
            const isKnownModernBranch = BRANCH_TYPES.includes(
              choice.branchType as (typeof BRANCH_TYPES)[number],
            );
            const selectedBranchMeta = BRANCH_TYPE_META[choice.branchType];

            return (
              <div key={idx} className="choice-card">
                <div className="choice-card-header">
                  <span>選択肢 #{idx + 1}</span>
                  <button
                    type="button"
                    className="btn-icon-danger"
                    onClick={() => removeChoice(idx)}
                    title="この選択肢を削除"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <label className="field-group field-group-primary">
                  <span>選択肢テキスト</span>
                  <input
                    type="text"
                    value={choice.choiceText}
                    placeholder="例: はい / いいえ"
                    onChange={(e) =>
                      updateChoice(idx, { choiceText: e.target.value })
                    }
                  />
                </label>

                <label className="field-group field-group-primary">
                  <span>分岐先の会話</span>
                  <select
                    value={choice.targetNodeID}
                    onChange={(e) =>
                      updateChoice(idx, { targetNodeID: e.target.value })
                    }
                  >
                    <option value="">（未設定）</option>
                    {allNodeIds
                      .filter((id) => id !== node.nodeID)
                      .map((id) => (
                        <option key={id} value={id}>
                          {id}
                        </option>
                      ))}
                  </select>
                  {!choice.targetNodeID && (
                    <button
                      type="button"
                      className="btn-secondary btn-sm inspector-quick-next-btn"
                      onClick={() => onAddNextNode(node.nodeID, idx)}
                    >
                      <Plus size={13} /> 新しい分岐先ノードを作って接続
                    </button>
                  )}
                </label>

                <details
                  className="optional-details"
                  open={hasCustomCondition || undefined}
                >
                  <summary>分岐タイプ・条件（通常は変更不要）</summary>
                  <div className="optional-details-body">
                    <label className="field-group">
                      <span>分岐タイプ</span>
                      <select
                        value={choice.branchType}
                        onChange={(e) =>
                          updateChoice(idx, { branchType: e.target.value })
                        }
                      >
                        {BRANCH_TYPES.map((bt) => (
                          <option key={bt} value={bt}>
                            {BRANCH_TYPE_META[bt]?.label ?? bt}
                          </option>
                        ))}
                        {!isKnownModernBranch && choice.branchType && (
                          <option value={choice.branchType}>
                            {selectedBranchMeta?.label ?? choice.branchType}
                          </option>
                        )}
                      </select>
                      {selectedBranchMeta?.description && (
                        <span className="field-hint">
                          {selectedBranchMeta.description}
                        </span>
                      )}
                    </label>

                    <div className="condition-row">
                      <label className="field-group">
                        <span>条件キー / 条件の説明</span>
                        <input
                          type="text"
                          value={choice.conditionKey}
                          placeholder="例: 好感度"
                          onChange={(e) =>
                            updateChoice(idx, { conditionKey: e.target.value })
                          }
                        />
                      </label>

                      <label className="field-group cond-op">
                        <span>比較</span>
                        <select
                          value={choice.conditionOperator}
                          onChange={(e) =>
                            updateChoice(idx, {
                              conditionOperator: e.target
                                .value as ConditionOperator,
                            })
                          }
                        >
                          {CONDITION_OPERATORS.map((op) => (
                            <option key={op.value} value={op.value}>
                              {op.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="field-group cond-val">
                        <span>基準値</span>
                        <input
                          type="number"
                          value={choice.conditionValue}
                          onChange={(e) =>
                            updateChoice(idx, {
                              conditionValue: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </label>
                    </div>
                  </div>
                </details>
              </div>
            );
          })}
        </div>

        <details
          className="optional-details"
          open={Boolean(idError) || undefined}
        >
          <summary>
            詳細設定（ノードID: <code>{node.nodeID}</code>・通常は変更不要）
          </summary>
          <div className="optional-details-body">
            <label className="field-group">
              <span>ノードID（識別用の名前）</span>
              <input
                type="text"
                value={idDraft}
                onChange={(e) => handleIdInputChange(e.target.value)}
                onBlur={handleIdBlur}
              />
              {idError && (
                <span className="field-error" role="alert">
                  <AlertCircle size={12} /> {idError}
                </span>
              )}
            </label>
          </div>
        </details>
      </div>

      <CommandPickerModal
        isOpen={commandModalOpen}
        initialMode={pickerMode}
        selectedText={selectedTextForModal}
        onClose={() => setCommandModalOpen(false)}
        onInsertSnippet={applyDialogueInsertion}
      />
    </div>
  );
}
