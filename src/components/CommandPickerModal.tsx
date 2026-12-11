import { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import {
  COMMAND_CATEGORIES,
  DIALOGUE_COMMANDS,
  type CommandCategoryId,
  type DialogueCommandDef,
  type DialogueCommandExample,
  type DialogueCommandWrapPair,
} from '../data/dialogueCommands';
import {
  RICH_TEXT_CATEGORIES,
  RICH_TEXT_TAGS,
  type RichTextCategoryId,
  type RichTextTagDef,
} from '../data/richTextTags';

export type PickerMode = 'command' | 'richtext';

interface CommandPickerModalProps {
  isOpen: boolean;
  initialMode?: PickerMode;
  selectedText: string;
  onClose: () => void;
  onInsertSnippet: (
    snippet: string,
    wrapPair?: DialogueCommandWrapPair,
  ) => void;
}

type CommandCategoryFilter = 'all' | CommandCategoryId;
type RichTextCategoryFilter = 'all' | RichTextCategoryId;

export function CommandPickerModal({
  isOpen,
  initialMode = 'command',
  selectedText,
  onClose,
  onInsertSnippet,
}: CommandPickerModalProps) {
  const [mode, setMode] = useState<PickerMode>(initialMode);
  const [query, setQuery] = useState('');
  const [cmdCategoryFilter, setCmdCategoryFilter] =
    useState<CommandCategoryFilter>('all');
  const [rtCategoryFilter, setRtCategoryFilter] =
    useState<RichTextCategoryFilter>('all');

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setQuery('');
    setCmdCategoryFilter('all');
    setRtCategoryFilter('all');
  }, [isOpen, initialMode]);

  const handleSwitchMode = (nextMode: PickerMode) => {
    setMode(nextMode);
    setQuery('');
  };

  const trimmedQuery = query.trim().toLowerCase();

  const queryMatchedCommands = useMemo(() => {
    const matches = (cmd: DialogueCommandDef) => {
      if (!trimmedQuery) return true;
      const haystack = [
        cmd.commandName,
        cmd.title,
        cmd.summary,
        cmd.syntax,
        ...cmd.keywords,
        ...cmd.params.map((p) => `${p.name} ${p.detail}`),
        ...cmd.examples.map((ex) => `${ex.label} ${ex.code}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmedQuery);
    };
    return DIALOGUE_COMMANDS.filter(matches);
  }, [trimmedQuery]);

  const visibleCommandGroups = useMemo(() => {
    return COMMAND_CATEGORIES.filter(
      (cat) => cmdCategoryFilter === 'all' || cat.id === cmdCategoryFilter,
    )
      .map((cat) => ({
        category: cat,
        commands: queryMatchedCommands.filter((cmd) => cmd.category === cat.id),
      }))
      .filter((group) => group.commands.length > 0);
  }, [cmdCategoryFilter, queryMatchedCommands]);

  const queryMatchedRichTags = useMemo(() => {
    const matches = (tag: RichTextTagDef) => {
      if (!trimmedQuery) return true;
      const haystack = [
        tag.tagName,
        tag.title,
        tag.summary,
        tag.syntax,
        ...tag.keywords,
        ...(tag.quickColors?.map((c) => `${c.label} ${c.value}`) ?? []),
        ...tag.params.map((p) => `${p.name} ${p.detail}`),
        ...tag.examples.map((ex) => `${ex.label} ${ex.code}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmedQuery);
    };
    return RICH_TEXT_TAGS.filter(matches);
  }, [trimmedQuery]);

  const visibleRichTextGroups = useMemo(() => {
    return RICH_TEXT_CATEGORIES.filter(
      (cat) => rtCategoryFilter === 'all' || cat.id === rtCategoryFilter,
    )
      .map((cat) => ({
        category: cat,
        tags: queryMatchedRichTags.filter((tag) => tag.category === cat.id),
      }))
      .filter((group) => group.tags.length > 0);
  }, [rtCategoryFilter, queryMatchedRichTags]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            {mode === 'command' ? (
              <>
                <Sparkles size={16} /> 演出・コマンド一覧から挿入
              </>
            ) : (
              <>
                <Type size={16} /> リッチテキスト（TMPro）一覧から挿入
              </>
            )}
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

        <div className="modal-tabs" role="tablist" aria-label="挿入モード切替">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'command'}
            className={`modal-tab ${mode === 'command' ? 'active' : ''}`}
            onClick={() => handleSwitchMode('command')}
          >
            <Sparkles size={14} /> 演出コマンド ({DIALOGUE_COMMANDS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'richtext'}
            className={`modal-tab ${mode === 'richtext' ? 'active' : ''}`}
            onClick={() => handleSwitchMode('richtext')}
          >
            <Type size={14} /> リッチテキスト ({RICH_TEXT_TAGS.length})
          </button>
        </div>

        <div className="cmd-picker-controls">
          <div className="cmd-search-box">
            <Search size={14} className="cmd-search-icon" />
            <input
              type="text"
              className="cmd-search-input"
              value={query}
              placeholder={
                mode === 'command'
                  ? 'コマンド名・用途・例文で絞り込み（例: 立ち絵、揺れ、se、フラグ）'
                  : 'タグ名・効果・例文で絞り込み（例: 赤、太字、サイズ、中央、改行、アイコン）'
              }
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="btn-icon cmd-search-clear"
                onClick={() => setQuery('')}
                aria-label="検索をクリア"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {mode === 'command' ? (
            <div
              className="cmd-filter-chips"
              role="tablist"
              aria-label="コマンドの種類"
            >
              <button
                type="button"
                className={`filter-chip ${cmdCategoryFilter === 'all' ? 'active' : ''}`}
                onClick={() => setCmdCategoryFilter('all')}
              >
                すべて ({queryMatchedCommands.length})
              </button>
              {COMMAND_CATEGORIES.map((cat) => {
                const count = queryMatchedCommands.filter(
                  (c) => c.category === cat.id,
                ).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`filter-chip ${
                      cmdCategoryFilter === cat.id ? 'active' : ''
                    }`}
                    onClick={() => setCmdCategoryFilter(cat.id)}
                  >
                    {cat.shortLabel} ({count})
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className="cmd-filter-chips"
              role="tablist"
              aria-label="リッチテキストの種類"
            >
              <button
                type="button"
                className={`filter-chip ${rtCategoryFilter === 'all' ? 'active' : ''}`}
                onClick={() => setRtCategoryFilter('all')}
              >
                すべて ({queryMatchedRichTags.length})
              </button>
              {RICH_TEXT_CATEGORIES.map((cat) => {
                const count = queryMatchedRichTags.filter(
                  (t) => t.category === cat.id,
                ).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`filter-chip ${
                      rtCategoryFilter === cat.id ? 'active' : ''
                    }`}
                    onClick={() => setRtCategoryFilter(cat.id)}
                  >
                    {cat.shortLabel} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {selectedText && (
            <div className="cmd-selection-hint">
              {mode === 'command' ? (
                <>
                  選択中の文字「<code>{selectedText}</code>」を範囲コマンド（
                  <code>textanim</code> / <code>scramble</code>）で囲んで挿入できます。
                </>
              ) : (
                <>
                  選択中の文字「<code>{selectedText}</code>」をリッチテキストタグで囲んで挿入できます。
                </>
              )}
            </div>
          )}

          {mode === 'command' ? (
            <div className="field-hint">
              ※ どのコマンドを使うか迷う場合や書き方がわからない場合は、セリフ欄に{' '}
              <code>[笑顔]</code> や <code>[ここで効果音]</code> のように{' '}
              <code>[演出の説明]</code> だけ書いておくだけでも問題ありません。
            </div>
          ) : (
            <div className="field-hint">
              ※ Unity の TextMeshPro 標準タグです。装飾したい部分を{' '}
              <code>&lt;タグ&gt;...&lt;/タグ&gt;</code> で囲んで使います（わからない場合は{' '}
              <code>[赤文字で強調]</code> のように演出メモで書いても問題ありません）。
            </div>
          )}
        </div>

        <div className="modal-body cmd-picker-body">
          {mode === 'command' ? (
            visibleCommandGroups.length === 0 ? (
              <div className="empty-folder-note">
                条件に一致するコマンドが見つかりませんでした。検索語や種類フィルターを変更してください。
              </div>
            ) : (
              visibleCommandGroups.map(({ category, commands }) => (
                <section key={category.id} className="cmd-group">
                  <div className="cmd-group-header">
                    <h4>{category.label}</h4>
                    <span>{category.description}</span>
                  </div>

                  <div className="cmd-card-list">
                    {commands.map((cmd) => (
                      <div key={cmd.id} className="cmd-card">
                        <div className="cmd-card-header">
                          <div className="cmd-card-title">
                            <code className="cmd-tag-badge">[{cmd.commandName}]</code>
                            <span className="cmd-title-text">{cmd.title}</span>
                          </div>
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            onClick={() =>
                              onInsertSnippet(cmd.insertText, cmd.wrapPair)
                            }
                          >
                            <Plus size={13} />
                            {selectedText && cmd.wrapPair ? '囲んで挿入' : '挿入'}
                          </button>
                        </div>

                        <p className="cmd-card-summary">{cmd.summary}</p>

                        <div className="cmd-syntax-row">
                          <span className="cmd-row-label">書式</span>
                          <code>{cmd.syntax}</code>
                        </div>

                        <div className="cmd-examples-box">
                          <div className="cmd-row-label">例文</div>
                          {cmd.examples.map((ex: DialogueCommandExample, idx) => (
                            <div key={idx} className="cmd-example-row">
                              <div className="cmd-example-main">
                                <span className="cmd-example-label">{ex.label}</span>
                                <code className="cmd-example-code">{ex.code}</code>
                              </div>
                              <button
                                type="button"
                                className="btn-secondary btn-sm btn-quiet"
                                onClick={() =>
                                  onInsertSnippet(ex.insertCode, ex.wrapPair)
                                }
                                title={`${ex.insertCode} をセリフ欄に挿入`}
                              >
                                {selectedText && ex.wrapPair
                                  ? '囲んで挿入'
                                  : 'コマンドを挿入'}
                              </button>
                            </div>
                          ))}
                        </div>

                        {cmd.params.length > 0 && (
                          <details className="optional-details cmd-params-details">
                            <summary>
                              <ChevronRight size={12} className="cmd-details-arrow" />
                              パラメータ一覧（{cmd.params.length}件）
                            </summary>
                            <div className="optional-details-body cmd-params-list">
                              {cmd.params.map((p) => (
                                <div key={p.name} className="cmd-param-item">
                                  <code>{p.name}</code>
                                  <span>
                                    {p.detail}
                                    {p.defaultValue !== undefined && (
                                      <em className="cmd-param-default">
                                        （既定: {p.defaultValue}）
                                      </em>
                                    )}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              ))
            )
          ) : visibleRichTextGroups.length === 0 ? (
            <div className="empty-folder-note">
              条件に一致するリッチテキストタグが見つかりませんでした。検索語や種類フィルターを変更してください。
            </div>
          ) : (
            visibleRichTextGroups.map(({ category, tags }) => (
              <section key={category.id} className="cmd-group">
                <div className="cmd-group-header">
                  <h4>{category.label}</h4>
                  <span>{category.description}</span>
                </div>

                <div className="cmd-card-list">
                  {tags.map((tag) => (
                    <div key={tag.id} className="cmd-card">
                      <div className="cmd-card-header">
                        <div className="cmd-card-title">
                          <code className="cmd-tag-badge">
                            &lt;{tag.tagName}&gt;
                          </code>
                          <span className="cmd-title-text">{tag.title}</span>
                        </div>
                        <button
                          type="button"
                          className="btn-primary btn-sm"
                          onClick={() =>
                            onInsertSnippet(tag.insertText, tag.wrapPair)
                          }
                        >
                          <Plus size={13} />
                          {selectedText && tag.wrapPair ? '囲んで挿入' : '挿入'}
                        </button>
                      </div>

                      <p className="cmd-card-summary">{tag.summary}</p>

                      {tag.quickColors && tag.quickColors.length > 0 && (
                        <div className="cmd-quick-colors">
                          <span className="cmd-row-label">色プリセット</span>
                          {tag.quickColors.map((preset) => {
                            const openTag = `<${tag.tagName}=${preset.value}>`;
                            const closeTag = `</${tag.tagName}>`;
                            const snippet = `${openTag}ここに文字${closeTag}`;
                            return (
                              <button
                                key={preset.value}
                                type="button"
                                className="cmd-color-chip"
                                onClick={() =>
                                  onInsertSnippet(snippet, {
                                    open: openTag,
                                    close: closeTag,
                                    placeholder: 'ここに文字',
                                  })
                                }
                                title={`${openTag}...${closeTag} を挿入`}
                              >
                                <span
                                  className="cmd-color-dot"
                                  style={{ backgroundColor: preset.swatch }}
                                />
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="cmd-syntax-row">
                        <span className="cmd-row-label">書式</span>
                        <code>{tag.syntax}</code>
                      </div>

                      <div className="cmd-examples-box">
                        <div className="cmd-row-label">例文</div>
                        {tag.examples.map((ex: DialogueCommandExample, idx) => (
                          <div key={idx} className="cmd-example-row">
                            <div className="cmd-example-main">
                              <span className="cmd-example-label">{ex.label}</span>
                              <code className="cmd-example-code">{ex.code}</code>
                            </div>
                            <button
                              type="button"
                              className="btn-secondary btn-sm btn-quiet"
                              onClick={() =>
                                onInsertSnippet(ex.insertCode, ex.wrapPair)
                              }
                              title={`${ex.insertCode} をセリフ欄に挿入`}
                            >
                              {selectedText && ex.wrapPair
                                ? '囲んで挿入'
                                : 'タグを挿入'}
                            </button>
                          </div>
                        ))}
                      </div>

                      {tag.params.length > 0 && (
                        <details className="optional-details cmd-params-details">
                          <summary>
                            <ChevronRight size={12} className="cmd-details-arrow" />
                            パラメータ一覧（{tag.params.length}件）
                          </summary>
                          <div className="optional-details-body cmd-params-list">
                            {tag.params.map((p) => (
                              <div key={p.name} className="cmd-param-item">
                                <code>{p.name}</code>
                                <span>
                                  {p.detail}
                                  {p.defaultValue !== undefined && (
                                    <em className="cmd-param-default">
                                      （既定: {p.defaultValue}）
                                    </em>
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        <div className="modal-footer help-footer cmd-picker-footer">
          <span className="field-hint">
            {mode === 'command' ? (
              <>
                色付け・太字などは上部の <strong>「リッチテキスト」</strong>{' '}
                タブから挿入できます。
              </>
            ) : (
              <>
                演出コマンド（<code>[...]</code>）は上部の{' '}
                <strong>「演出コマンド」</strong> タブから挿入できます。
              </>
            )}
          </span>
          <button type="button" className="btn-secondary" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
