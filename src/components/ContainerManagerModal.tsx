import { useState } from 'react';
import {
  Plus,
  Copy,
  Trash2,
  Edit2,
  Check,
  X,
  FolderOpen,
  CheckCircle2,
  Clock,
  CloudUpload,
  ExternalLink,
} from 'lucide-react';
import {
  getContainerSendStatus,
  isSafeGitHubUrl,
  type SavedContainerEntry,
} from '../utils/jsonIO';

interface ContainerManagerModalProps {
  isOpen: boolean;
  items: SavedContainerEntry[];
  activeId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, newName: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onSendToGitHub: (id: string) => void;
}

type StatusFilter = 'all' | 'sent' | 'unsent';

export function ContainerManagerModal({
  isOpen,
  items,
  activeId,
  onClose,
  onSelect,
  onCreate,
  onRename,
  onDuplicate,
  onDelete,
  onSendToGitHub,
}: ContainerManagerModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [creatingNew, setCreatingNew] = useState(false);
  const [newContainerName, setNewContainerName] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');

  if (!isOpen) return null;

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

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <FolderOpen size={16} /> 会話コンテナ一覧（{items.length}件）
          </h3>
          <div className="modal-header-actions">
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

        <div className="container-status-bar">
          <div className="container-status-summary">
            <span className="sync-badge sync-synced">
              <CheckCircle2 size={12} /> 送信済み {syncedCount}件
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
              送信済み
            </button>
            <button
              type="button"
              className={`filter-chip ${filter === 'unsent' ? 'active' : ''}`}
              onClick={() => setFilter('unsent')}
            >
              未送信・要再送
            </button>
          </div>
        </div>

        <div className="modal-body container-list">
          {creatingNew && (
            <div className="create-container-box">
              <label className="field-group">
                <span>新しいコンテナの名前（なんの会話か入力してください）</span>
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
              </label>
            </div>
          )}

          {filteredItems.length === 0 ? (
            <div className="inspector-empty">
              該当する会話コンテナはありません。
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
                          placeholder="なんのコンテナか入力..."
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
                              （名前未入力 — なんのコンテナか入力してください）
                            </span>
                          )}
                          {isActive && (
                            <span className="active-badge">編集中</span>
                          )}
                          <span className={`sync-badge sync-${sendStatus}`}>
                            {sendStatus === 'synced' && (
                              <>
                                <CheckCircle2 size={11} /> GitHub送信済み
                              </>
                            )}
                            {sendStatus === 'modified' && (
                              <>
                                <Clock size={11} /> 送信後に変更あり
                              </>
                            )}
                            {sendStatus === 'unsent' && '未送信'}
                          </span>
                        </div>
                        <div className="container-item-meta">
                          ノード数: {item.container.allNodes.length} ・ 更新:{' '}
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
                              送信先: {item.githubSync.owner}/
                              {item.githubSync.repo} ({item.githubSync.branch}) /{' '}
                              {item.githubSync.path} ・ 送信:{' '}
                              {new Date(
                                item.githubSync.lastSentAt,
                              ).toLocaleString('ja-JP', {
                                month: 'numeric',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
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
                        title="このコンテナをGitHubへ送信"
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
                      {items.length > 1 && (
                        <button
                          type="button"
                          className="btn-icon-danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                `「${displayName || '名前未入力のコンテナ'}」を削除しますか？`,
                              )
                            ) {
                              onDelete(item.id);
                            }
                          }}
                          title="削除"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
