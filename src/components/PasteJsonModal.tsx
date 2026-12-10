import { useState } from 'react';
import { ClipboardPaste, X } from 'lucide-react';

interface PasteJsonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportText: (jsonText: string) => void;
}

export function PasteJsonModal({
  isOpen,
  onClose,
  onImportText,
}: PasteJsonModalProps) {
  const [text, setText] = useState('');

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!text.trim()) return;
    onImportText(text);
    setText('');
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>
            <ClipboardPaste size={16} /> JSONテキストを貼り付けて読み込み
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

        <div className="modal-body">
          <p className="field-hint">
            コピーした DialogueContainer の JSON テキストを下に貼り付けて「読み込む」を押してください。現在開いているコンテナに上書きされます。
          </p>
          <textarea
            className="paste-textarea"
            rows={10}
            value={text}
            placeholder='{ "startNodeID": "node_1", "allNodes": [ ... ] }'
            onChange={(e) => setText(e.target.value)}
          />
          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              キャンセル
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleSubmit}
              disabled={!text.trim()}
            >
              読み込む
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
