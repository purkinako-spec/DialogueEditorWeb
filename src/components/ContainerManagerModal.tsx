import { useState } from 'react';
import { Plus, Copy, Trash2, Edit2, Check, X, FolderOpen } from 'lucide-react';
import type { SavedContainerEntry } from '../utils/jsonIO';

interface ContainerManagerModalProps {
  isOpen: boolean;
  items: SavedContainerEntry[];
  activeId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, newName: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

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
}: ContainerManagerModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  if (!isOpen) return null;

  const startRename = (entry: SavedContainerEntry) => {
    setEditingId(entry.id);
    setDraftName(entry.name);
  };

  const commitRename = (id: string) => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRename(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>
            <FolderOpen size={16} /> 会話コンテナ一覧（{items.length}件）
          </h3>
          <div className="modal-header-actions">
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={onCreate}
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

        <div className="modal-body container-list">
          {items.map((item) => {
            const isActive = item.id === activeId;
            const isEditing = editingId === item.id;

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
                        {item.name}
                        {isActive && (
                          <span className="active-badge">編集中</span>
                        )}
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
                    </>
                  )}
                </div>

                {!isEditing && (
                  <div className="container-item-actions">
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
                              `「${item.name}」を削除しますか？`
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
          })}
        </div>
      </div>
    </div>
  );
}
