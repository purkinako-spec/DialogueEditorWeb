import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  Eye,
  FileJson,
  FolderGit2,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Settings2,
  X,
} from 'lucide-react';
import type { DialogueContainer, DialogueNode } from '../types/dialogue';
import {
  computeContainerHash,
  getContainerSendStatus,
  isSafeGitHubUrl,
  parseDialogueContainerJson,
  serializeDialogueContainer,
  type GitHubSyncInfo,
  type SavedContainerEntry,
} from '../utils/jsonIO';
import {
  fetchGitHubConfigStatus,
  fetchGitHubFile,
  getStoredGitHubToken,
  setStoredGitHubToken,
  fetchRepoBranches,
  fetchRepoJsonTree,
  fetchUserRepos,
  parseGitHubInput,
  pushContainerToGitHub,
  type GitHubConfigStatus,
  type GitHubRepoSummary,
  type GitHubTreeFile,
} from '../lib/githubApi';

export type GitHubModalTab = 'send' | 'receive';

interface GitHubSyncModalProps {
  isOpen: boolean;
  initialTab: GitHubModalTab;
  initialTargetEntryId?: string | null;
  items: SavedContainerEntry[];
  activeId: string;
  onClose: () => void;
  onRecordGitHubSync: (entryId: string, syncInfo: GitHubSyncInfo) => void;
  onImportAsNew: (
    name: string,
    container: DialogueContainer,
    syncInfo: GitHubSyncInfo,
  ) => void;
  onImportOverwrite: (
    container: DialogueContainer,
    syncInfo: GitHubSyncInfo,
  ) => void;
}

function sanitizeFileBaseName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_');
  return cleaned || 'dialogue_container';
}

function ensureJsonExtension(name: string): string {
  const cleaned = name.trim().replace(/^\/+/, '');
  if (!cleaned) return '';
  return cleaned.toLowerCase().endsWith('.json') ? cleaned : `${cleaned}.json`;
}

export function GitHubSyncModal({
  isOpen,
  initialTab,
  initialTargetEntryId,
  items,
  activeId,
  onClose,
  onRecordGitHubSync,
  onImportAsNew,
  onImportOverwrite,
}: GitHubSyncModalProps) {
  const [tab, setTab] = useState<GitHubModalTab>(initialTab);

  // Server token / config status
  const [tokenInput, setTokenInput] = useState(() => getStoredGitHubToken());
  const [configStatus, setConfigStatus] = useState<GitHubConfigStatus>({
    pushEnabled: false,
    defaultRepo: '',
    defaultBranch: 'main',
    defaultFolder: 'dialogueContainers',
  });
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);

  // Send state
  const [sendEntryId, setSendEntryId] = useState<string>(
    initialTargetEntryId || activeId,
  );
  const [sendRepoSlug, setSendRepoSlug] = useState('');
  const [sendBranches, setSendBranches] = useState<string[]>(['main']);
  const [sendBranch, setSendBranch] = useState('main');
  const [sendFileName, setSendFileName] = useState('');
  const [sendPath, setSendPath] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [showSendAdvanced, setShowSendAdvanced] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState<{
    message: string;
    htmlUrl?: string;
    commitUrl?: string;
  } | null>(null);

  // Receive & Preview state
  const [receiveInput, setReceiveInput] = useState('');
  const [receiveBranches, setReceiveBranches] = useState<string[]>(['main']);
  const [receiveBranch, setReceiveBranch] = useState('main');
  const [receivePath, setReceivePath] = useState('');
  const [showReceiveAdvanced, setShowReceiveAdvanced] = useState(false);
  const [includeAllFolders, setIncludeAllFolders] = useState(false);
  const [treeFiles, setTreeFiles] = useState<GitHubTreeFile[]>([]);
  const [treeLoadedOnce, setTreeLoadedOnce] = useState(false);
  const [loadingTree, setLoadingTree] = useState(false);
  const [fetchingFile, setFetchingFile] = useState(false);
  const [receiveError, setReceiveError] = useState<string | null>(null);

  const [fetchedMeta, setFetchedMeta] = useState<{
    owner: string;
    repo: string;
    branch: string;
    path: string;
    htmlUrl: string;
    size: number;
    rawContent: string;
  } | null>(null);
  const [previewContainer, setPreviewContainer] =
    useState<DialogueContainer | null>(null);
  const [previewParseError, setPreviewParseError] = useState<string | null>(
    null,
  );
  const [previewSubTab, setPreviewSubTab] = useState<
    'dialogue' | 'nodes' | 'raw'
  >('dialogue');
  const [simNodeId, setSimNodeId] = useState<string>('');
  const [simHistory, setSimHistory] = useState<string[]>([]);

  const selectedSendEntry = useMemo(
    () => items.find((i) => i.id === sendEntryId) ?? items[0],
    [items, sendEntryId],
  );

  const defaultFolder = configStatus.defaultFolder || 'dialogueContainers';

  const resetPreviewSimulation = useCallback(
    (container: DialogueContainer) => {
      const firstId =
        container.startNodeID &&
        container.allNodes.some((n) => n.nodeID === container.startNodeID)
          ? container.startNodeID
          : container.allNodes[0]?.nodeID || '';
      setSimNodeId(firstId);
      setSimHistory(firstId ? [firstId] : []);
    },
    [],
  );

  const handleFetchAndPreview = useCallback(
    async (
      overrideOwner?: string,
      overrideRepo?: string,
      overrideBranch?: string,
      overridePath?: string,
    ) => {
      const parsed =
        overrideOwner && overrideRepo
          ? {
              owner: overrideOwner,
              repo: overrideRepo,
              branch: overrideBranch,
              path: overridePath,
            }
          : parseGitHubInput(receiveInput);

      if (!parsed) {
        setReceiveError(
          '「owner/repo」または GitHub のファイル URL を入力してください。',
        );
        return;
      }

      const branchToUse =
        (overrideBranch ?? parsed.branch ?? receiveBranch).trim() || 'main';
      const pathToUse = (overridePath ?? parsed.path ?? receivePath).trim();
      if (!pathToUse) {
        setReceiveError('読み込む JSON ファイルのパスを指定してください。');
        return;
      }

      if (parsed.branch && parsed.branch !== receiveBranch) {
        setReceiveBranch(parsed.branch);
      }
      if (pathToUse !== receivePath) {
        setReceivePath(pathToUse);
      }

      setFetchingFile(true);
      setReceiveError(null);
      try {
        const file = await fetchGitHubFile(
          parsed.owner,
          parsed.repo,
          branchToUse,
          pathToUse,
        );
        setFetchedMeta({
          owner: parsed.owner,
          repo: parsed.repo,
          branch: branchToUse,
          path: file.path,
          htmlUrl: file.htmlUrl,
          size: file.size,
          rawContent: file.content,
        });

        try {
          const container = parseDialogueContainerJson(file.content);
          setPreviewContainer(container);
          setPreviewParseError(null);
          setPreviewSubTab('dialogue');
          resetPreviewSimulation(container);
        } catch (parseErr) {
          setPreviewContainer(null);
          setPreviewParseError(
            parseErr instanceof Error
              ? parseErr.message
              : 'DialogueContainer として解析できませんでした。',
          );
          setPreviewSubTab('raw');
        }
      } catch (err) {
        setReceiveError(
          err instanceof Error ? err.message : 'GitHubからの受信に失敗しました。',
        );
      } finally {
        setFetchingFile(false);
      }
    },
    [receiveBranch, receiveInput, receivePath, resetPreviewSimulation],
  );

  const loadReceiveTree = useCallback(
    async (
      inputOverride?: string,
      branchOverride?: string,
      folderOverride?: string,
    ) => {
      const targetStr = (inputOverride ?? receiveInput).trim();
      const parsed = parseGitHubInput(targetStr);
      if (!parsed) {
        setReceiveError(
          '「owner/repo」または GitHub URL を入力してください。',
        );
        return;
      }

      setLoadingTree(true);
      setReceiveError(null);
      try {
        const branchInfo = await fetchRepoBranches(parsed.owner, parsed.repo);
        setReceiveBranches(branchInfo.branches);
        const branchToUse =
          branchOverride ||
          parsed.branch ||
          branchInfo.defaultBranch ||
          receiveBranch;
        setReceiveBranch(branchToUse);

        if (parsed.path && parsed.path.toLowerCase().endsWith('.json')) {
          setReceivePath(parsed.path);
          await handleFetchAndPreview(
            parsed.owner,
            parsed.repo,
            branchToUse,
            parsed.path,
          );
        }

        const folderToUse =
          folderOverride !== undefined
            ? folderOverride
            : includeAllFolders
              ? ''
              : defaultFolder;
        const tree = await fetchRepoJsonTree(
          parsed.owner,
          parsed.repo,
          branchToUse,
          folderToUse,
        );
        setTreeFiles(tree.files);
        setTreeLoadedOnce(true);
      } catch (err) {
        setReceiveError(
          err instanceof Error
            ? err.message
            : 'リポジトリのファイル一覧取得に失敗しました。',
        );
      } finally {
        setLoadingTree(false);
      }
    },
    [
      defaultFolder,
      handleFetchAndPreview,
      includeAllFolders,
      receiveBranch,
      receiveInput,
    ],
  );

  const loadConfigAndRepos = useCallback(async () => {
    try {
      const status = await fetchGitHubConfigStatus();
      setConfigStatus(status);
      const resolvedBranch = status.defaultBranch || 'main';
      setSendBranch((prev) => prev || resolvedBranch);
      setReceiveBranch((prev) => prev || resolvedBranch);

      let resolvedRepo = status.defaultRepo || '';
      if (status.pushEnabled) {
        setLoadingRepos(true);
        try {
          const list = await fetchUserRepos();
          setRepos(list);
          if (!resolvedRepo && list.length > 0) {
            resolvedRepo = list[0].fullName;
          }
        } catch {
          // Ignore repo list error
        } finally {
          setLoadingRepos(false);
        }
      } else {
        setRepos([]);
      }

      if (resolvedRepo) {
        setSendRepoSlug((prev) => prev || resolvedRepo);
        setReceiveInput((prev) => prev || resolvedRepo);
      }
      return { resolvedRepo, resolvedBranch, defaultFolder: status.defaultFolder || 'dialogueContainers' };
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    const entryId = initialTargetEntryId || activeId;
    setSendEntryId(entryId);
    setSendError(null);
    setSendSuccess(null);
    setReceiveError(null);
    setTreeLoadedOnce(false);

    loadConfigAndRepos().then((info) => {
      if (
        info &&
        initialTab === 'receive' &&
        info.resolvedRepo
      ) {
        loadReceiveTree(info.resolvedRepo, info.resolvedBranch, info.defaultFolder);
      }
    });
  }, [
    isOpen,
    initialTab,
    initialTargetEntryId,
    activeId,
    loadConfigAndRepos,
  ]);

  // Auto-load dedicated folder files when user switches to Receive tab
  useEffect(() => {
    if (!isOpen || tab !== 'receive' || treeLoadedOnce) return;
    const repoToLoad = receiveInput || configStatus.defaultRepo || repos[0]?.fullName;
    if (repoToLoad) {
      loadReceiveTree(repoToLoad, receiveBranch, includeAllFolders ? '' : defaultFolder);
    }
  }, [
    isOpen,
    tab,
    treeLoadedOnce,
    receiveInput,
    configStatus.defaultRepo,
    repos,
    receiveBranch,
    includeAllFolders,
    defaultFolder,
    loadReceiveTree,
  ]);

  useEffect(() => {
    if (!selectedSendEntry) return;
    const sync = selectedSendEntry.githubSync;
    const trimmedName = selectedSendEntry.name.trim();
    if (sync) {
      setSendRepoSlug(`${sync.owner}/${sync.repo}`);
      setSendBranch(sync.branch);
      setSendPath(sync.path);
      const fileOnly =
        sync.path.split('/').pop() ||
        (trimmedName ? `${sanitizeFileBaseName(trimmedName)}.json` : '');
      setSendFileName(fileOnly);
    } else if (trimmedName) {
      const fileOnly = `${sanitizeFileBaseName(trimmedName)}.json`;
      setSendFileName(fileOnly);
      setSendPath(`${defaultFolder}/${fileOnly}`);
    } else {
      setSendFileName('');
      setSendPath('');
    }
    setCommitMessage(
      trimmedName ? `Update dialogue: ${trimmedName}` : 'Update dialogue container',
    );
  }, [selectedSendEntry, defaultFolder]);

  const handleSimpleFileNameChange = (value: string) => {
    setSendFileName(value);
    const cleanName = ensureJsonExtension(value.replace(/\//g, '_'));
    setSendPath(cleanName ? `${defaultFolder}/${cleanName}` : '');
  };

  const handleLoadSendBranches = async (slugOverride?: string) => {
    const parsed = parseGitHubInput(slugOverride ?? sendRepoSlug);
    if (!parsed) return;
    try {
      const res = await fetchRepoBranches(parsed.owner, parsed.repo);
      setSendBranches(res.branches);
      if (!res.branches.includes(sendBranch)) {
        setSendBranch(res.defaultBranch);
      }
    } catch {
      // Keep current branch input editable
    }
  };

  const handleSendSubmit = async () => {
    if (!selectedSendEntry) return;
    const parsed = parseGitHubInput(sendRepoSlug);
    if (!parsed) {
      setSendError('リポジトリが未設定です。詳細設定で「owner/repo」を指定してください。');
      return;
    }

    const effectivePath = showSendAdvanced
      ? ensureJsonExtension(sendPath)
      : (() => {
          const cleanName = ensureJsonExtension(sendFileName.replace(/\//g, '_'));
          return cleanName ? `${defaultFolder}/${cleanName}` : '';
        })();

    if (!effectivePath) {
      setSendError('保存するファイル名を入力してください。');
      return;
    }

    setSending(true);
    setSendError(null);
    setSendSuccess(null);

    try {
      const jsonContent = serializeDialogueContainer(
        selectedSendEntry.container,
      );
      const result = await pushContainerToGitHub({
        owner: parsed.owner,
        repo: parsed.repo,
        branch: sendBranch.trim() || 'main',
        path: effectivePath,
        commitMessage:
          commitMessage.trim() || `Update dialogue: ${selectedSendEntry.name}`,
        content: jsonContent,
      });

      const syncInfo: GitHubSyncInfo = {
        owner: result.owner,
        repo: result.repo,
        branch: result.branch,
        path: result.path,
        lastSentAt: result.pushedAt,
        lastSentHash: computeContainerHash(selectedSendEntry.container),
        htmlUrl: result.htmlUrl,
        commitUrl: result.commitUrl,
      };
      onRecordGitHubSync(selectedSendEntry.id, syncInfo);
      setSendSuccess({
        message: `${result.path} を ${result.owner}/${result.repo} (${result.branch}) に送信しました。`,
        htmlUrl: result.htmlUrl,
        commitUrl: result.commitUrl,
      });
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'GitHubへの送信に失敗しました。',
      );
    } finally {
      setSending(false);
    }
  };

  const currentSimNode: DialogueNode | null = useMemo(() => {
    if (!previewContainer || !simNodeId) return null;
    return (
      previewContainer.allNodes.find((n) => n.nodeID === simNodeId) ?? null
    );
  }, [previewContainer, simNodeId]);

  const handleAdvanceSimulation = (targetNodeId: string) => {
    if (!targetNodeId) return;
    setSimNodeId(targetNodeId);
    setSimHistory((prev) => [...prev, targetNodeId]);
  };

  const handleStepBackSimulation = () => {
    if (simHistory.length <= 1) return;
    const nextHistory = simHistory.slice(0, -1);
    setSimHistory(nextHistory);
    setSimNodeId(nextHistory[nextHistory.length - 1]);
  };

  const buildReceivedSyncInfo = (): GitHubSyncInfo | null => {
    if (!fetchedMeta || !previewContainer) return null;
    return {
      owner: fetchedMeta.owner,
      repo: fetchedMeta.repo,
      branch: fetchedMeta.branch,
      path: fetchedMeta.path,
      lastSentAt: new Date().toISOString(),
      lastSentHash: computeContainerHash(previewContainer),
      htmlUrl: fetchedMeta.htmlUrl,
    };
  };

  const handleImportPreviewAsNew = () => {
    if (!previewContainer || !fetchedMeta) return;
    const syncInfo = buildReceivedSyncInfo();
    if (!syncInfo) return;
    const fileName =
      fetchedMeta.path.split('/').pop()?.replace(/\.json$/i, '') ||
      'GitHub会話';
    onImportAsNew(fileName, previewContainer, syncInfo);
    onClose();
  };

  const handleImportPreviewOverwrite = () => {
    if (!previewContainer || !fetchedMeta) return;
    const syncInfo = buildReceivedSyncInfo();
    if (!syncInfo) return;
    onImportOverwrite(previewContainer, syncInfo);
    onClose();
  };

  if (!isOpen) return null;

  const selectedSendStatus = selectedSendEntry
    ? getContainerSendStatus(selectedSendEntry)
    : 'unsent';

  const effectiveSendPath = showSendAdvanced
    ? ensureJsonExtension(sendPath)
    : (() => {
        const cleanName = ensureJsonExtension(sendFileName.replace(/\//g, '_'));
        return cleanName ? `${defaultFolder}/${cleanName}` : '';
      })();

  const displaySendPath =
    effectiveSendPath || `${defaultFolder}/（ファイル名を入力）`;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <FolderGit2 size={16} /> GitHub 送受信・プレビュー
          </h3>
          <div className="modal-header-actions">
            <span
              className={`sync-badge ${
                configStatus.pushEnabled ? 'sync-synced' : 'sync-modified'
              }`}
            >
              {configStatus.pushEnabled ? (
                <>
                  <CheckCircle2 size={12} /> 送信可能（ログイン不要）
                </>
              ) : (
                <>
                  <Clock size={12} /> 公開受信のみ（送信未設定）
                </>
              )}
            </span>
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

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab ${tab === 'send' ? 'active' : ''}`}
            onClick={() => setTab('send')}
          >
            <CloudUpload size={15} /> GitHubへ送信
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'receive' ? 'active' : ''}`}
            onClick={() => setTab('receive')}
          >
            <CloudDownload size={15} /> GitHubから受信・プレビュー
          </button>
        </div>

        <div className="modal-body">
          {tab === 'send' && (
            <div className="github-section">
              {!configStatus.pushEnabled && (
                <div className="inline-alert inline-alert-warn" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertCircle size={15} />
                    <strong>GitHub トークン（PAT）を入力してください:</strong>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="password"
                      value={tokenInput}
                      placeholder="ghp_... または github_pat_..."
                      onChange={(e) => setTokenInput(e.target.value)}
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => {
                        setStoredGitHubToken(tokenInput);
                        setConfigStatus((prev) => ({
                          ...prev,
                          pushEnabled: Boolean(tokenInput.trim()),
                        }));
                      }}
                    >
                      保存
                    </button>
                  </div>
                </div>
              )}

              <div className="target-summary-bar">
                <div>
                  <span className="target-summary-label">送信先:</span>{' '}
                  <code>
                    {sendRepoSlug || '（未選択）'} ({sendBranch}) /{' '}
                    {displaySendPath}
                  </code>
                </div>
              </div>

              <label className="field-group">
                <span>送信するコンテナデータ</span>
                <div className="select-with-badge">
                  <select
                    value={selectedSendEntry?.id || ''}
                    onChange={(e) => setSendEntryId(e.target.value)}
                  >
                    {items.map((item) => {
                      const st = getContainerSendStatus(item);
                      const label =
                        st === 'synced'
                          ? '送信済み'
                          : st === 'modified'
                            ? '変更あり'
                            : '未送信';
                      return (
                        <option key={item.id} value={item.id}>
                          {item.name.trim() || '（名前未入力）'}（
                          {item.container.allNodes.length}ノード / {label}）
                        </option>
                      );
                    })}
                  </select>
                  <span className={`sync-badge sync-${selectedSendStatus}`}>
                    {selectedSendStatus === 'synced' && (
                      <>
                        <CheckCircle2 size={12} /> 送信済み
                      </>
                    )}
                    {selectedSendStatus === 'modified' && (
                      <>
                        <Clock size={12} /> 送信後に変更あり
                      </>
                    )}
                    {selectedSendStatus === 'unsent' && '未送信'}
                  </span>
                </div>
              </label>

              {!showSendAdvanced && (
                <label className="field-group">
                  <span>
                    ファイル名（なんのコンテナか入力 → <code>{defaultFolder}/</code>{' '}
                    に保存されます）
                  </span>
                  <input
                    type="text"
                    value={sendFileName}
                    placeholder="例: 第1章_導入会話.json（拡張子 .json は自動補完）"
                    onChange={(e) => handleSimpleFileNameChange(e.target.value)}
                  />
                </label>
              )}

              <button
                type="button"
                className="advanced-toggle-btn"
                onClick={() => setShowSendAdvanced((prev) => !prev)}
              >
                {showSendAdvanced ? (
                  <ChevronDown size={14} />
                ) : (
                  <ChevronRight size={14} />
                )}
                <Settings2 size={13} />
                <span>
                  詳細設定（リポジトリ・ブランチ・フォルダ・コミット名を変更）
                </span>
              </button>

              {showSendAdvanced && (
                <div className="advanced-box">
                  {repos.length > 0 && (
                    <label className="field-group">
                      <span>送信可能なリポジトリから選択</span>
                      <select
                        value={
                          repos.some((r) => r.fullName === sendRepoSlug)
                            ? sendRepoSlug
                            : ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          setSendRepoSlug(val);
                          const found = repos.find((r) => r.fullName === val);
                          if (found) {
                            setSendBranch(found.defaultBranch);
                          }
                          handleLoadSendBranches(val);
                        }}
                      >
                        <option value="">
                          {loadingRepos
                            ? '読み込み中...'
                            : '（リポジトリを選択してください）'}
                        </option>
                        {repos.map((r) => (
                          <option key={r.fullName} value={r.fullName}>
                            {r.fullName}
                            {r.private ? ' [Private]' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="two-col-grid">
                    <label className="field-group">
                      <span>リポジトリ (owner/repo)</span>
                      <div className="inline-input-row">
                        <input
                          type="text"
                          value={sendRepoSlug}
                          placeholder="例: purkinako-spec/DialogueEditorWeb"
                          onChange={(e) => setSendRepoSlug(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => handleLoadSendBranches()}
                          title="ブランチ一覧を取得"
                          disabled={!sendRepoSlug.trim()}
                        >
                          <RefreshCw size={13} />
                        </button>
                      </div>
                    </label>

                    <label className="field-group">
                      <span>ブランチ</span>
                      <input
                        type="text"
                        list="github-send-branches"
                        value={sendBranch}
                        placeholder="main"
                        onChange={(e) => setSendBranch(e.target.value)}
                      />
                      <datalist id="github-send-branches">
                        {sendBranches.map((b) => (
                          <option key={b} value={b} />
                        ))}
                      </datalist>
                    </label>
                  </div>

                  <label className="field-group">
                    <span>保存先ファイルパス (.json)</span>
                    <input
                      type="text"
                      value={sendPath}
                      placeholder="例: dialogueContainers/chapter1.json"
                      onChange={(e) => setSendPath(e.target.value)}
                    />
                  </label>

                  <label className="field-group">
                    <span>コミットメッセージ</span>
                    <input
                      type="text"
                      value={commitMessage}
                      placeholder="Update dialogue container"
                      onChange={(e) => setCommitMessage(e.target.value)}
                    />
                  </label>
                </div>
              )}

              {sendError && (
                <div className="inline-alert inline-alert-error" role="alert">
                  <AlertCircle size={15} />
                  <span>{sendError}</span>
                </div>
              )}

              {sendSuccess && (
                <div className="inline-alert inline-alert-success">
                  <CheckCircle2 size={15} />
                  <div className="success-links">
                    <span>{sendSuccess.message}</span>
                    {isSafeGitHubUrl(sendSuccess.htmlUrl) && (
                      <a
                        href={sendSuccess.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        ファイルを見る <ExternalLink size={12} />
                      </a>
                    )}
                    {isSafeGitHubUrl(sendSuccess.commitUrl) && (
                      <a
                        href={sendSuccess.commitUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        コミットを見る <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={onClose}
                >
                  閉じる
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={
                    !configStatus.pushEnabled ||
                    sending ||
                    !selectedSendEntry ||
                    !effectiveSendPath
                  }
                  onClick={handleSendSubmit}
                >
                  <Send size={14} />
                  {sending ? '送信中...' : 'GitHubへ送信する'}
                </button>
              </div>
            </div>
          )}

          {tab === 'receive' && (
            <div className="github-section">
              <div className="target-summary-bar">
                <div>
                  <span className="target-summary-label">参照先:</span>{' '}
                  <code>
                    {receiveInput || '（未設定）'} ({receiveBranch}) /{' '}
                    {includeAllFolders ? 'すべてのフォルダ' : `${defaultFolder}/`}
                  </code>
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => loadReceiveTree()}
                  disabled={loadingTree || !receiveInput.trim()}
                >
                  <RefreshCw size={13} />
                  {loadingTree ? '更新中...' : '再読み込み'}
                </button>
              </div>

              <div className="tree-file-picker">
                <div className="tree-file-header">
                  {includeAllFolders
                    ? `リポジトリ内の JSON ファイル（${treeFiles.length}件）`
                    : `専用フォルダ（${defaultFolder}/）の会話データ（${treeFiles.length}件）`}
                </div>
                {treeFiles.length === 0 ? (
                  <div className="empty-folder-note">
                    {loadingTree
                      ? '読み込み中...'
                      : includeAllFolders
                        ? 'JSON ファイルが見つかりませんでした。'
                        : `専用フォルダ（${defaultFolder}/）にはまだ会話データがありません。「GitHubへ送信」からデータを送るとここに表示されます。`}
                  </div>
                ) : (
                  <div className="tree-file-list">
                    {treeFiles.map((f) => {
                      const displayLabel =
                        !includeAllFolders &&
                        f.path.startsWith(`${defaultFolder}/`)
                          ? f.path.slice(defaultFolder.length + 1)
                          : f.path;
                      return (
                        <button
                          key={f.path}
                          type="button"
                          className={`tree-file-item ${
                            receivePath === f.path ? 'active' : ''
                          }`}
                          onClick={() => {
                            setReceivePath(f.path);
                            const parsed = parseGitHubInput(receiveInput);
                            if (parsed) {
                              handleFetchAndPreview(
                                parsed.owner,
                                parsed.repo,
                                receiveBranch,
                                f.path,
                              );
                            }
                          }}
                        >
                          <FileJson size={13} />
                          <span className="tree-file-path">{displayLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="advanced-toggle-btn"
                onClick={() => setShowReceiveAdvanced((prev) => !prev)}
              >
                {showReceiveAdvanced ? (
                  <ChevronDown size={14} />
                ) : (
                  <ChevronRight size={14} />
                )}
                <Settings2 size={13} />
                <span>
                  詳細設定（別リポジトリ・GitHub URL・全フォルダ・直接パス指定）
                </span>
              </button>

              {showReceiveAdvanced && (
                <div className="advanced-box">
                  {repos.length > 0 && (
                    <label className="field-group">
                      <span>設定済みリポジトリから選択</span>
                      <select
                        value={
                          repos.some((r) => r.fullName === receiveInput)
                            ? receiveInput
                            : ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          setReceiveInput(val);
                          loadReceiveTree(val);
                        }}
                      >
                        <option value="">（リポジトリを選択）</option>
                        {repos.map((r) => (
                          <option key={r.fullName} value={r.fullName}>
                            {r.fullName}
                            {r.private ? ' [Private]' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="two-col-grid">
                    <label className="field-group">
                      <span>リポジトリ (owner/repo) または GitHub URL</span>
                      <div className="inline-input-row">
                        <input
                          type="text"
                          value={receiveInput}
                          placeholder="owner/repo または https://github.com/.../file.json"
                          onChange={(e) => setReceiveInput(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => loadReceiveTree()}
                          disabled={loadingTree || !receiveInput.trim()}
                        >
                          <RefreshCw size={13} />
                          一覧取得
                        </button>
                      </div>
                    </label>

                    <label className="field-group">
                      <span>ブランチ</span>
                      <input
                        type="text"
                        list="github-receive-branches"
                        value={receiveBranch}
                        placeholder="main"
                        onChange={(e) => setReceiveBranch(e.target.value)}
                      />
                      <datalist id="github-receive-branches">
                        {receiveBranches.map((b) => (
                          <option key={b} value={b} />
                        ))}
                      </datalist>
                    </label>
                  </div>

                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={includeAllFolders}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIncludeAllFolders(checked);
                        if (receiveInput.trim()) {
                          loadReceiveTree(
                            receiveInput,
                            receiveBranch,
                            checked ? '' : defaultFolder,
                          );
                        }
                      }}
                    />
                    <span>
                      専用フォルダ（<code>{defaultFolder}/</code>）以外の全フォルダの JSON も表示する
                    </span>
                  </label>

                  <label className="field-group">
                    <span>ファイルパスを直接指定して受信</span>
                    <div className="inline-input-row">
                      <input
                        type="text"
                        value={receivePath}
                        placeholder="例: dialogueContainers/chapter1.json"
                        onChange={(e) => setReceivePath(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        disabled={
                          fetchingFile ||
                          !receiveInput.trim() ||
                          !receivePath.trim()
                        }
                        onClick={() => handleFetchAndPreview()}
                      >
                        <Eye size={14} />
                        {fetchingFile ? '受信中...' : '受信してプレビュー'}
                      </button>
                    </div>
                  </label>
                </div>
              )}

              {receiveError && (
                <div className="inline-alert inline-alert-error" role="alert">
                  <AlertCircle size={15} />
                  <span>{receiveError}</span>
                </div>
              )}

              {fetchedMeta && (
                <div className="preview-panel">
                  <div className="preview-header">
                    <div className="preview-meta">
                      <strong>
                        {fetchedMeta.owner}/{fetchedMeta.repo} (
                        {fetchedMeta.branch})
                      </strong>
                      <code>{fetchedMeta.path}</code>
                      {previewContainer && (
                        <span className="preview-stats">
                          ノード数: {previewContainer.allNodes.length} ・ 開始:{' '}
                          {previewContainer.startNodeID || '(未設定)'}
                        </span>
                      )}
                    </div>
                    {isSafeGitHubUrl(fetchedMeta.htmlUrl) && (
                      <a
                        href={fetchedMeta.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="preview-ext-link"
                      >
                        GitHubで開く <ExternalLink size={12} />
                      </a>
                    )}
                  </div>

                  {previewParseError && (
                    <div className="inline-alert inline-alert-error">
                      <AlertCircle size={15} />
                      <span>{previewParseError}</span>
                    </div>
                  )}

                  <div className="preview-subtabs">
                    {previewContainer && (
                      <>
                        <button
                          type="button"
                          className={`preview-subtab ${
                            previewSubTab === 'dialogue' ? 'active' : ''
                          }`}
                          onClick={() => setPreviewSubTab('dialogue')}
                        >
                          <Play size={13} /> 会話プレビュー
                        </button>
                        <button
                          type="button"
                          className={`preview-subtab ${
                            previewSubTab === 'nodes' ? 'active' : ''
                          }`}
                          onClick={() => setPreviewSubTab('nodes')}
                        >
                          ノード一覧 ({previewContainer.allNodes.length})
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className={`preview-subtab ${
                        previewSubTab === 'raw' ? 'active' : ''
                      }`}
                      onClick={() => setPreviewSubTab('raw')}
                    >
                      Raw JSON
                    </button>
                  </div>

                  {previewSubTab === 'dialogue' && previewContainer && (
                    <div className="dialogue-sim-box">
                      <div className="sim-toolbar">
                        <div className="sim-breadcrumb">
                          履歴: {simHistory.join(' → ') || 'なし'}
                        </div>
                        <div className="sim-controls">
                          <select
                            value={simNodeId}
                            onChange={(e) => {
                              setSimNodeId(e.target.value);
                              setSimHistory((prev) => [
                                ...prev,
                                e.target.value,
                              ]);
                            }}
                          >
                            {previewContainer.allNodes.map((n) => (
                              <option key={n.nodeID} value={n.nodeID}>
                                {n.nodeID}
                                {n.speakerName ? ` (${n.speakerName})` : ''}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            disabled={simHistory.length <= 1}
                            onClick={handleStepBackSimulation}
                          >
                            戻る
                          </button>
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() =>
                              resetPreviewSimulation(previewContainer)
                            }
                            title="開始ノードからやり直す"
                          >
                            <RotateCcw size={13} /> 最初から
                          </button>
                        </div>
                      </div>

                      {currentSimNode ? (
                        <div className="sim-stage">
                          <div className="sim-node-meta">
                            <code>{currentSimNode.nodeID}</code>
                            {currentSimNode.nodeID ===
                              previewContainer.startNodeID && (
                              <span className="start-badge">開始</span>
                            )}
                          </div>
                          {currentSimNode.speakerName && (
                            <div className="sim-speaker">
                              {currentSimNode.speakerName}
                            </div>
                          )}
                          <div className="sim-text">
                            {currentSimNode.dialogueText || '（セリフ未入力）'}
                          </div>

                          {currentSimNode.choices.length > 0 ? (
                            <div className="sim-choices">
                              {currentSimNode.choices.map((ch, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  className="sim-choice-btn"
                                  disabled={!ch.targetNodeID}
                                  onClick={() =>
                                    handleAdvanceSimulation(ch.targetNodeID)
                                  }
                                >
                                  <span>
                                    {ch.choiceText || `選択肢 ${idx + 1}`}
                                    {ch.conditionKey && (
                                      <small className="sim-cond">
                                        {' '}
                                        [{ch.conditionKey}]
                                      </small>
                                    )}
                                  </span>
                                  <span className="sim-target">
                                    {ch.targetNodeID
                                      ? `→ ${ch.targetNodeID}`
                                      : '（未接続）'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : currentSimNode.nextNodeID ? (
                            <button
                              type="button"
                              className="btn-primary btn-sm sim-next-btn"
                              onClick={() =>
                                handleAdvanceSimulation(
                                  currentSimNode.nextNodeID,
                                )
                              }
                            >
                              次へ ({currentSimNode.nextNodeID}){' '}
                              <ArrowRight size={14} />
                            </button>
                          ) : (
                            <div className="sim-end">会話の終端です。</div>
                          )}
                        </div>
                      ) : (
                        <div className="sim-end">
                          ノードが見つかりません（ID: {simNodeId}）。
                        </div>
                      )}
                    </div>
                  )}

                  {previewSubTab === 'nodes' && previewContainer && (
                    <div className="preview-nodes-list">
                      {previewContainer.allNodes.map((n) => (
                        <div key={n.nodeID} className="preview-node-row">
                          <div className="preview-node-top">
                            <code>{n.nodeID}</code>
                            {n.nodeID === previewContainer.startNodeID && (
                              <span className="start-badge">開始</span>
                            )}
                            {n.speakerName && (
                              <strong>{n.speakerName}</strong>
                            )}
                          </div>
                          <div className="preview-node-text">
                            {n.dialogueText || '（セリフ未入力）'}
                          </div>
                          <div className="preview-node-links">
                            {n.choices.length > 0
                              ? `選択肢 ${n.choices.length}件 → ${n.choices
                                  .map((c) => c.targetNodeID || '未設定')
                                  .join(', ')}`
                              : `次の会話 → ${n.nextNodeID || '終了'}`}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {previewSubTab === 'raw' && (
                    <pre className="preview-raw-json">
                      <code>{fetchedMeta.rawContent}</code>
                    </pre>
                  )}

                  {previewContainer && (
                    <div className="modal-footer preview-import-actions">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleImportPreviewOverwrite}
                      >
                        編集中コンテナに上書き
                      </button>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={handleImportPreviewAsNew}
                      >
                        新しいコンテナとして一覧に追加
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
