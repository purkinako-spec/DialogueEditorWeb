import { useEffect, useState } from 'react';
import { Plus, Trash2, Play, X, AlertCircle } from 'lucide-react';
import {
  BRANCH_TYPES,
  CONDITION_OPERATORS,
  createEmptyChoice,
  type ChoiceData,
  type ConditionOperator,
  type DialogueNode,
} from '../types/dialogue';

interface NodeInspectorProps {
  node: DialogueNode | null;
  allNodeIds: string[];
  isStartNode: boolean;
  onChange: (updated: DialogueNode) => void;
  onRenameId: (oldId: string, newId: string) => void;
  onSetStart: (nodeId: string) => void;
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
  onDelete,
  onCloseMobile,
}: NodeInspectorProps) {
  const [idDraft, setIdDraft] = useState(node?.nodeID ?? '');
  const [idError, setIdError] = useState<string | null>(null);

  useEffect(() => {
    setIdDraft(node?.nodeID ?? '');
    setIdError(null);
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

  const branchTypeLabels: Record<string, string> = {
    DefaultChoice: '通常の選択肢 (DefaultChoice)',
    AutoBranch: '自動分岐 (AutoBranch)',
    SpecialUI: '特殊UI (SpecialUI)',
    CustomUI: 'カスタムUI (CustomUI)',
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
            className="btn-danger btn-sm"
            onClick={() => onDelete(node.nodeID)}
            title="この会話ノードを削除"
          >
            <Trash2 size={14} />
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

        <label className="field-group">
          <span>話者名（キャラクター名）</span>
          <input
            type="text"
            value={node.speakerName}
            placeholder="例: 主人公、ナレーター"
            onChange={(e) => updateField('speakerName', e.target.value)}
          />
        </label>

        <label className="field-group">
          <span>セリフ・本文</span>
          <textarea
            rows={4}
            value={node.dialogueText}
            placeholder="ここにセリフを入力してください..."
            onChange={(e) => updateField('dialogueText', e.target.value)}
          />
          <span className="field-hint">
            演出メモは <code>[演出の説明]</code>、継続する演出の終わりは{' '}
            <code>[/演出の説明]</code> や <code>[/これここまで]</code> のように書けます。
          </span>
        </label>

        {node.choices.length === 0 ? (
          <label className="field-group">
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
                ※他のノードがないため接続先を選べません。「会話ノードを追加」からノードを増やしてください。
              </span>
            )}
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

          {node.choices.map((choice, idx) => (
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

              <label className="field-group">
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

              <label className="field-group">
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
              </label>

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
                      {branchTypeLabels[bt] ?? bt}
                    </option>
                  ))}
                </select>
              </label>

              <div className="condition-row">
                <label className="field-group">
                  <span>条件キー / 条件の説明</span>
                  <input
                    type="text"
                    value={choice.conditionKey}
                    placeholder="例: 好感度 / 「〇〇をクリア済み」など条件の説明でもOK"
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
                        conditionOperator: e.target.value as ConditionOperator,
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
          ))}
        </div>
      </div>
    </div>
  );
}
