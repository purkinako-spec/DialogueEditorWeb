import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  CloudUpload,
  Copy,
  Database,
  Download,
  Edit2,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DialogueContainer } from '../types/dialogue';
import {
  downloadContainerJson,
  getContainerSendStatus,
  isSafeGitHubUrl,
  parseDialogueContainerJson,
  serializeDialogueContainer,
  type SavedContainerEntry,
} from '../utils/jsonIO';

export type LocalDataTab = 'list' | 'io';
type StatusFilter = 'all' | 'sent' | 'unsent';
type ImportMode = 'new' | 'overwrite';

interface LocalDataModalProps {
  isOpen: boolean;
  initialTab?: LocalDataTab;
  items: SavedContainerEntry[];
  activeId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, newName: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onSendToGitHub: (id: string) => void;
  onImportOverwrite: (parsed: DialogueContainer) => void;
  onImportAsNew: (name: string, parsed: DialogueContainer) => void;
  onResetActive: () => void;
}

export function LocalDataModal({
  isOpen,
  initialTab = 'list',
  items,
  activeId,
  onClose,
  onSelect,
  onCreate,
  onRename,
  onDuplicate,
  onDelete,
  onSendToGitHub,
  onImportOverwrite,
  onImportAsNew,
  onResetActive,
}: LocalDataModalProps) {
  const [tab, setTab] = useState<LocalDataTab>(initialTab);

  // List tab state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [creatingNew, setCreatingNew] = useState(false);
  const [newContainerName, setNewContainerName] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');

  // IO tab state
  const [importMode, setImportMode] = useState<ImportMode>('new');
  const [pasteText, setPasteText] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setErrorMsg(null);
    setConfirmingReset(false);
    setCopied(false);
    setEditingId(null);
    setCreatingNew(false);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const activeEntry = items.find((i) => i.id === activeId) ?? items[0];
  const activeName = activeEntry?.name.trim() || '名前未入力のコンテナ';
  const jsonString = activeEntry
    ? serializeDialogueContainer(activeEntry.container)
    : '';

  const startRename = (entry: SavedContainerEntry) => {
    setEditingId(entry.id);
    setDraftName(entry.name);
  };

  const commitRename = (id: string) => {
    onRename(id, draftName.trim());
    setEditingId(null);
  };

  const handleConfirmCreate = () => {
    const trimmed = newContainerName.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    setNewContainerName('');
    setCreatingNew(false);
  };

  const syncedCount = items.filter(
    (i) => getContainerSendStatus(i) === 'synced',
  ).length;
  const modifiedCount = items.filter(
    (i) => getContainerSendStatus(i) === 'modified',
  ).length;
  const unsentCount = items.length - syncedCount - modifiedCount;

  const filteredItems = items.filter((item) => {
    const status = getContainerSendStatus(item);
    if (filter === 'sent') return status === 'synced';
    if (filter === 'unsent') return status !== 'synced';
    return true;
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setErrorMsg(null);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('クリップボードへのコピーに失敗しました。');
    }
  };

  const applyImportedContainer = (
    parsed: DialogueContainer,
    suggestedName: string,
    mode: ImportMode,
  ) => {
    if (mode === 'overwrite') {
      onImportOverwrite(parsed);
    } else {
      onImportAsNew(suggestedName, parsed);
    }
    setErrorMsg(null);
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseDialogueContainerJson(text);
      const baseName = file.name.replace(/\.json$/i, '') || '読み込んだ会話';
      applyImportedContainer(parsed, baseName, importMode);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'JSONファイルの読み込みに失敗しました。',
      );
    } finally {
      e.target.value = '';
    }
  };

  const handlePasteImport = (mode: ImportMode) => {
    if (!pasteText.trim()) return;
    try {
      const parsed = parseDialogueContainerJson(pasteText);
      const suggestedName = parsed.startNodeID
        ? `貼付データ (${parsed.startNodeID})`
        : '貼付データ';
      setPasteText('');
      applyImportedContainer(parsed, suggestedName, mode);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'JSONテキストの形式が正しくありません。',
      );
    }
  };

  const handleConfirmReset = () => {
    onResetActive();
    setConfirmingReset(false);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <HardDrive size={16} /> ローカルデータ管理（{items.length}件）
          </h3>
          <div className="modal-header-actions">
            {tab === 'list' && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => {
                  setCreatingNew(true);
                  setNewContainerName('');
                }}
              >
                <Plus size={14} /> 新規作成
              </button>
            )}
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

        <div className="local-scope-banner">
          <HardDrive size={13} />
          <span>
            このブラウザ内（ローカル）に保存されているデータです。GitHubに送信すると外部リポジトリにも保存できます。
          </span>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab ${tab === 'list' ? 'active' : ''}`}
            onClick={() => {
              setTab('list');
              setErrorMsg(null);
            }}
          >
            <FolderOpen size={14} /> 保存一覧（{items.length}）
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'io' ? 'active' : ''}`}
            onClick={() => {
              setTab('io');
              setErrorMsg(null);
            }}
          >
            <Database size={14} /> 書き出し・読み込み・リセット
          </button>
        </div>

        {tab === 'list' && (
          <>
            <div className="container-status-bar">
              <div className="container-status-summary">
                <span className="sync-badge sync-synced">
                  <CheckCircle2 size={12} /> 送信済 {syncedCount}件
                </span>
                {modifiedCount > 0 && (
                  <span className="sync-badge sync-modified">
                    <Clock size={12} /> 変更あり {modifiedCount}件
                  </span>
                )}
                <span className="sync-badge sync-unsent">
                  未送信 {unsentCount}件
                </span>
              </div>
              <div className="container-filter-group">
                <button
                  type="button"
                  className={`filter-chip ${filter === 'all' ? 'active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  すべて
                </button>
                <button
                  type="button"
                  className={`filter-chip ${filter === 'sent' ? 'active' : ''}`}
                  onClick={() => setFilter('sent')}
                >
                  送信済
                </button>
                <button
                  type="button"
                  className={`filter-chip ${filter === 'unsent' ? 'active' : ''}`}
                  onClick={() => setFilter('unsent')}
                >
                  未送信・変更あり
                </button>
              </div>
            </div>

            <div className="modal-body container-list">
              {creatingNew && (
                <div className="create-container-box">
                  <label className="field-group">
                    <span>新しい会話データの名前</span>
                    <div className="inline-input-row">
                      <input
                        type="text"
                        value={newContainerName}
                        autoFocus
                        placeholder="例: 第1章 村人との会話 / ショップ案内"
                        onChange={(e) => setNewContainerName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleConfirmCreate();
                          if (e.key === 'Escape') {
                            setCreatingNew(false);
                            setNewContainerName('');
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        disabled={!newContainerName.trim()}
                        onClick={handleConfirmCreate}
                      >
                        作成
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => {
                          setCreatingNew(false);
                          setNewContainerName('');
                        }}
                      >
                        キャンセル
                      </button>
                    </div>
                    {!newContainerName.trim() && (
                      <span className="field-hint">
                        ※名前を入力すると作成できます。
                      </span>
                    )}
                  </label>
                </div>
              )}

              {filteredItems.length === 0 ? (
                <div className="inspector-empty">
                  該当するローカルデータはありません。
                </div>
              ) : (
                filteredItems.map((item) => {
                  const isActive = item.id === activeId;
                  const isEditing = editingId === item.id;
                  const sendStatus = getContainerSendStatus(item);
                  const displayName = item.name.trim();

                  return (
                    <div
                      key={item.id}
                      className={`container-item ${isActive ? 'active' : ''}`}
                    >
                      <div
                        className="container-item-main"
                        onClick={() => {
                          if (!isEditing) {
                            onSelect(item.id);
                            onClose();
                          }
                        }}
                      >
                        {isEditing ? (
                          <div
                            className="rename-row"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              value={draftName}
                              autoFocus
                              placeholder="コンテナ名を入力..."
                              onChange={(e) => setDraftName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename(item.id);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                            />
                            <button
                              type="button"
                              className="btn-primary btn-sm"
                              onClick={() => commitRename(item.id)}
                            >
                              <Check size={14} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="container-item-title">
                              {displayName ? (
                                <span>{displayName}</span>
                              ) : (
                                <span className="placeholder-text">
                                  （名前未入力）
                                </span>
                              )}
                              {isActive && (
                                <span className="active-badge">編集中</span>
                              )}
                              <span className={`sync-badge sync-${sendStatus}`}>
                                {sendStatus === 'synced' && (
                                  <>
                                    <CheckCircle2 size={11} /> GitHub送信済
                                  </>
                                )}
                                {sendStatus === 'modified' && (
                                  <>
                                    <Clock size={11} /> 未送信の変更
                                  </>
                                )}
                                {sendStatus === 'unsent' && '未送信'}
                              </span>
                            </div>
                            <div className="container-item-meta">
                              {item.container.allNodes.length}ノード ・ 更新:{' '}
                              {new Date(item.updatedAt).toLocaleString('ja-JP', {
                                month: 'numeric',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                            {item.githubSync && (
                              <div
                                className="container-item-github"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span>
                                  GitHub: {item.githubSync.owner}/
                                  {item.githubSync.repo} ({item.githubSync.branch}
                                  ) / {item.githubSync.path}
                                </span>
                                {isSafeGitHubUrl(item.githubSync.htmlUrl) && (
                                  <a
                                    href={item.githubSync.htmlUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="github-inline-link"
                                    title="GitHubでファイルを開く"
                                  >
                                    <ExternalLink size={12} />
                                  </a>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {!isEditing && (
                        <div className="container-item-actions">
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() => onSendToGitHub(item.id)}
                            title="このデータをGitHubへ送信"
                          >
                            <CloudUpload size={13} />{' '}
                            {sendStatus === 'unsent' ? '送信' : '再送信'}
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => startRename(item)}
                            title="名前を変更"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => onDuplicate(item.id)}
                            title="複製"
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon-danger"
                            disabled={items.length <= 1}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `ローカルの「${displayName || '名前未入力のコンテナ'}」を削除しますか？`,
                                )
                              ) {
                                onDelete(item.id);
                              }
                            }}
                            title={
                              items.length <= 1
                                ? '最後の1件は削除できません（初期化したい場合は「書き出し・読み込み・リセット」タブのリセットをご利用ください）'
                                : '削除'
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              {items.length <= 1 && (
                <div className="field-hint">
                  ※ローカルデータは最低1件必要なため、最後の1件は削除できません。内容を初期化したい場合は「書き出し・読み込み・リセット」タブのリセットをご利用ください。
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'io' && activeEntry && (
          <div className="modal-body">
            <div className="data-summary-row">
              <span className="data-summary-name">
                現在編集中: <strong>{activeName}</strong>
              </span>
              <span className="data-summary-count">
                {activeEntry.container.allNodes.length} ノード
              </span>
            </div>

            {errorMsg && (
              <div className="inline-alert inline-alert-error" role="alert">
                <AlertCircle size={15} />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="data-section">
              <div className="data-action-grid">
                <button
                  type="button"
                  className="data-action-card"
                  onClick={() =>
                    downloadContainerJson(
                      activeEntry.container,
                      `${activeEntry.name.trim() || 'dialogue_container'}.json`,
                    )
                  }
                >
                  <Download size={18} />
                  <div>
                    <div className="data-action-title">JSONファイルに書き出す</div>
                    <div className="data-action-desc">
                      {activeEntry.name.trim() || 'dialogue_container'}.json
                      として保存します
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  className="data-action-card"
                  onClick={handleCopy}
                >
                  {copied ? <Check size={18} /> : <Copy size={18} />}
                  <div>
                    <div className="data-action-title">
                      {copied ? 'コピーしました' : 'JSONをコピー'}
                    </div>
                    <div className="data-action-desc">
                      クリップボードにJSONテキストをコピーします
                    </div>
                  </div>
                </button>
              </div>

              <details className="data-json-details">
                <summary>現在のJSONを確認する</summary>
                <pre className="preview-raw-json">
                  <code>{jsonString}</code>
                </pre>
              </details>

              <div className="data-import-box">
                <div className="data-import-label">
                  <Upload size={14} /> JSONを取り込む（ファイル / 貼り付け）
                </div>

                <div className="import-mode-selector">
                  <label className="import-mode-option">
                    <input
                      type="radio"
                      name="localImportMode"
                      checked={importMode === 'new'}
                      onChange={() => setImportMode('new')}
                    />
                    <span>
                      <strong>新しいデータとして一覧に追加</strong>（おすすめ・現在の編集は残ります）
                    </span>
                  </label>
                  <label className="import-mode-option">
                    <input
                      type="radio"
                      name="localImportMode"
                      checked={importMode === 'overwrite'}
                      onChange={() => setImportMode('overwrite')}
                    />
                    <span>
                      <strong>編集中の「{activeName}」を上書き</strong>（元の内容は置き換わります）
                    </span>
                  </label>
                </div>

                <div className="import-file-row">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={15} /> JSONファイルを選択して取り込む
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                </div>

                <div className="data-import-sublabel">
                  <ClipboardPaste size={13} /> または JSON テキストを貼り付け
                </div>
                <textarea
                  className="paste-textarea"
                  rows={6}
                  value={pasteText}
                  placeholder='{ "startNodeID": "node_1", "allNodes": [ ... ] }'
                  onChange={(e) => setPasteText(e.target.value)}
                />
                {!pasteText.trim() && (
                  <span className="field-hint">
                    ※上の欄に JSON テキストを貼り付けると取り込めます。
                  </span>
                )}
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={!pasteText.trim()}
                    title={
                      !pasteText.trim()
                        ? 'JSONテキストを入力すると上書きできます'
                        : undefined
                    }
                    onClick={() => handlePasteImport('overwrite')}
                  >
                    編集中の「{activeName}」に上書き
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={!pasteText.trim()}
                    title={
                      !pasteText.trim()
                        ? 'JSONテキストを入力すると追加できます'
                        : undefined
                    }
                    onClick={() => handlePasteImport('new')}
                  >
                    新規データとして追加
                  </button>
                </div>
              </div>

              <div className="data-danger-zone">
                <div className="data-danger-info">
                  <strong>「{activeName}」の初期化</strong>
                  <span>現在編集中の会話データを初期状態に戻します。</span>
                </div>
                {!confirmingReset ? (
                  <button
                    type="button"
                    className="btn-danger btn-sm"
                    onClick={() => setConfirmingReset(true)}
                  >
                    <RotateCcw size={14} /> リセット
                  </button>
                ) : (
                  <div className="data-confirm-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => setConfirmingReset(false)}
                    >
                      キャンセル
                    </button>
                    <button
                      type="button"
                      className="btn-danger btn-sm"
                      onClick={handleConfirmReset}
                    >
                      本当にリセットする
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
