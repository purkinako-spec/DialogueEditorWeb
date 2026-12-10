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
  FileJson,
  FolderGit2,
  KeyRound,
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
  fetchRepoBranches,
  fetchRepoJsonTree,
  fetchUserRepos,
  getStoredGitHubToken,
  parseGitHubInput,
  pushContainerToGitHub,
  setStoredGitHubToken,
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
  onImportUpdateEntry: (
    targetId: string,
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
  onImportUpdateEntry,
}: GitHubSyncModalProps) {
  const [tab, setTab] = useState<GitHubModalTab>(initialTab);

  // Unified shared connection settings (shared across Send & Receive)
  const [tokenInput, setTokenInput] = useState(() => getStoredGitHubToken());
  const [configStatus, setConfigStatus] = useState<GitHubConfigStatus>({
    pushEnabled: Boolean(getStoredGitHubToken()),
    defaultRepo: 'purkinako-spec/DialogueEditorWeb',
    defaultBranch: 'main',
    defaultFolder: 'dialogueContainers',
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoSlug, setRepoSlug] = useState('purkinako-spec/DialogueEditorWeb');
  const [branches, setBranches] = useState<string[]>(['main']);
  const [branch, setBranch] = useState('main');
  const [includeAllFolders, setIncludeAllFolders] = useState(false);

  // Send state
  const [sendEntryId, setSendEntryId] = useState<string>(
    initialTargetEntryId || activeId,
  );
  const [sendFileName, setSendFileName] = useState('');
  const [sendCustomPath, setSendCustomPath] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [showSendOptions, setShowSendOptions] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState<{
    message: string;
    htmlUrl?: string;
    commitUrl?: string;
  } | null>(null);

  // Receive state
  const [directInput, setDirectInput] = useState('');
  const [showDirectInput, setShowDirectInput] = useState(false);
  const [selectedReceivePath, setSelectedReceivePath] = useState('');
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
    rawContent: string;
  } | null>(null);
  const [previewContainer, setPreviewContainer] =
    useState<DialogueContainer | null>(null);
  const [previewParseError, setPreviewParseError] = useState<string | null>(
    null,
  );
  const [previewSubTab, setPreviewSubTab] = useState<'dialogue' | 'raw'>(
    'dialogue',
  );
  const [confirmingOverwrite, setConfirmingOverwrite] = useState(false);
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

  const handleLoadBranches = useCallback(
    async (slugOverride?: string) => {
      const parsed = parseGitHubInput(slugOverride ?? repoSlug);
      if (!parsed) return;
      try {
        const res = await fetchRepoBranches(parsed.owner, parsed.repo);
        setBranches(res.branches);
        if (!res.branches.includes(branch)) {
          setBranch(res.defaultBranch);
        }
      } catch {
        // Keep current branch editable
      }
    },
    [branch, repoSlug],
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
          : parseGitHubInput(directInput || `${repoSlug}/${selectedReceivePath}`);

      if (!parsed) {
        setReceiveError(
          'リポジトリ（owner/repo）または GitHub ファイル URL を指定してください。',
        );
        return;
      }

      const branchToUse =
        (overrideBranch ?? parsed.branch ?? branch).trim() || 'main';
      const pathToUse = (
        overridePath ??
        parsed.path ??
        selectedReceivePath
      ).trim();

      if (!pathToUse) {
        setReceiveError('読み込む JSON ファイルのパスを指定してください。');
        return;
      }

      setSelectedReceivePath(pathToUse);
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
          rawContent: file.content,
        });

        try {
          const container = parseDialogueContainerJson(file.content);
          setPreviewContainer(container);
          setPreviewParseError(null);
          setPreviewSubTab('dialogue');
          setConfirmingOverwrite(false);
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
          err instanceof Error
            ? err.message
            : 'GitHubからの受信に失敗しました。',
        );
      } finally {
        setFetchingFile(false);
      }
    },
    [branch, directInput, repoSlug, resetPreviewSimulation, selectedReceivePath],
  );

  const loadReceiveTree = useCallback(
    async (
      slugOverride?: string,
      branchOverride?: string,
      allFoldersOverride?: boolean,
    ) => {
      const parsed = parseGitHubInput(slugOverride ?? repoSlug);
      if (!parsed) {
        setReceiveError('設定から有効な「owner/repo」を指定してください。');
        return;
      }

      setLoadingTree(true);
      setReceiveError(null);
      try {
        const branchInfo = await fetchRepoBranches(parsed.owner, parsed.repo);
        setBranches(branchInfo.branches);
        const branchToUse =
          branchOverride || parsed.branch || branchInfo.defaultBranch || branch;
        setBranch(branchToUse);

        const useAll = allFoldersOverride ?? includeAllFolders;
        const tree = await fetchRepoJsonTree(
          parsed.owner,
          parsed.repo,
          branchToUse,
          useAll ? '' : defaultFolder,
        );
        setTreeFiles(tree.files);
        setTreeLoadedOnce(true);
      } catch (err) {
        setReceiveError(
          err instanceof Error
            ? err.message
            : 'ファイル一覧の取得に失敗しました。',
        );
      } finally {
        setLoadingTree(false);
      }
    },
    [branch, defaultFolder, includeAllFolders, repoSlug],
  );

  const loadConfigAndRepos = useCallback(async () => {
    try {
      const status = await fetchGitHubConfigStatus();
      setConfigStatus(status);
      const resolvedBranch = status.defaultBranch || 'main';
      setBranch((prev) => prev || resolvedBranch);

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
          // Ignore repo list fetch errors
        } finally {
          setLoadingRepos(false);
        }
      } else {
        setRepos([]);
      }

      if (resolvedRepo) {
        setRepoSlug((prev) => prev || resolvedRepo);
      }

      return {
        resolvedRepo,
        resolvedBranch,
      };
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
    setSettingsOpen(false);

    loadConfigAndRepos().then((info) => {
      if (info && initialTab === 'receive' && info.resolvedRepo) {
        loadReceiveTree(info.resolvedRepo, info.resolvedBranch);
      }
    });
  }, [isOpen, initialTab, initialTargetEntryId, activeId, loadConfigAndRepos]);

  useEffect(() => {
    if (!isOpen || tab !== 'receive' || treeLoadedOnce) return;
    if (repoSlug.trim()) {
      loadReceiveTree(repoSlug, branch);
    }
  }, [isOpen, tab, treeLoadedOnce, repoSlug, branch, loadReceiveTree]);

  useEffect(() => {
    if (!selectedSendEntry) return;
    const sync = selectedSendEntry.githubSync;
    const trimmedName = selectedSendEntry.name.trim();
    if (sync) {
      setRepoSlug(`${sync.owner}/${sync.repo}`);
      setBranch(sync.branch);
      setSendCustomPath(sync.path);
      const fileOnly =
        sync.path.split('/').pop() ||
        (trimmedName ? `${sanitizeFileBaseName(trimmedName)}.json` : '');
      setSendFileName(fileOnly);
    } else if (trimmedName) {
      const fileOnly = `${sanitizeFileBaseName(trimmedName)}.json`;
      setSendFileName(fileOnly);
      setSendCustomPath(`${defaultFolder}/${fileOnly}`);
    } else {
      setSendFileName('');
      setSendCustomPath('');
    }
    setCommitMessage(
      trimmedName
        ? `Update dialogue: ${trimmedName}`
        : 'Update dialogue container',
    );
  }, [selectedSendEntry, defaultFolder]);

  const handleSaveToken = () => {
    setStoredGitHubToken(tokenInput);
    const hasToken = Boolean(tokenInput.trim());
    setConfigStatus((prev) => ({ ...prev, pushEnabled: hasToken }));
    if (hasToken) {
      loadConfigAndRepos();
    } else {
      setRepos([]);
    }
  };

  const handleSimpleFileNameChange = (value: string) => {
    setSendFileName(value);
    const cleanName = ensureJsonExtension(value.replace(/\//g, '_'));
    setSendCustomPath(cleanName ? `${defaultFolder}/${cleanName}` : '');
  };

  const handleSendSubmit = async () => {
    if (!selectedSendEntry) return;
    const parsed = parseGitHubInput(repoSlug);
    if (!parsed) {
      setSendError('「設定」から有効なリポジトリ（owner/repo）を指定してください。');
      setSettingsOpen(true);
      return;
    }

    const effectivePath = showSendOptions
      ? ensureJsonExtension(sendCustomPath)
      : (() => {
          const cleanName = ensureJsonExtension(
            sendFileName.replace(/\//g, '_'),
          );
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
        branch: branch.trim() || 'main',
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
        message: `${result.path} を送信しました。`,
        htmlUrl: result.htmlUrl,
        commitUrl: result.commitUrl,
      });
      setTreeLoadedOnce(false);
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

  const matchedLocalEntry = useMemo(() => {
    if (!fetchedMeta) return null;
    const ownerLower = fetchedMeta.owner.toLowerCase();
    const repoLower = fetchedMeta.repo.toLowerCase();
    return (
      items.find(
        (item) =>
          item.githubSync &&
          item.githubSync.owner.toLowerCase() === ownerLower &&
          item.githubSync.repo.toLowerCase() === repoLower &&
          item.githubSync.branch === fetchedMeta.branch &&
          item.githubSync.path === fetchedMeta.path,
      ) ??
      items.find(
        (item) =>
          item.githubSync &&
          item.githubSync.owner.toLowerCase() === ownerLower &&
          item.githubSync.repo.toLowerCase() === repoLower &&
          item.githubSync.path === fetchedMeta.path,
      ) ??
      null
    );
  }, [fetchedMeta, items]);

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

  const handleImportPreviewUpdateMatched = () => {
    if (!previewContainer || !fetchedMeta || !matchedLocalEntry) return;
    const syncInfo = buildReceivedSyncInfo();
    if (!syncInfo) return;
    onImportUpdateEntry(matchedLocalEntry.id, previewContainer, syncInfo);
    onClose();
  };

  const handleDirectFetch = () => {
    const parsed = parseGitHubInput(directInput);
    if (!parsed) {
      setReceiveError('有効な GitHub URL または owner/repo/path を入力してください。');
      return;
    }
    if (parsed.owner && parsed.repo) {
      setRepoSlug(`${parsed.owner}/${parsed.repo}`);
    }
    if (parsed.branch) {
      setBranch(parsed.branch);
    }
    handleFetchAndPreview(
      parsed.owner,
      parsed.repo,
      parsed.branch || branch,
      parsed.path || selectedReceivePath,
    );
  };

  if (!isOpen) return null;

  const matchedDisplayName =
    matchedLocalEntry?.name.trim() ||
    fetchedMeta?.path.split('/').pop()?.replace(/\.json$/i, '') ||
    'ローカルデータ';
  const matchedHasLocalChanges = matchedLocalEntry
    ? getContainerSendStatus(matchedLocalEntry) === 'modified'
    : false;

  const selectedSendStatus = selectedSendEntry
    ? getContainerSendStatus(selectedSendEntry)
    : 'unsent';

  const effectiveSendPath = showSendOptions
    ? ensureJsonExtension(sendCustomPath)
    : (() => {
        const cleanName = ensureJsonExtension(sendFileName.replace(/\//g, '_'));
        return cleanName ? `${defaultFolder}/${cleanName}` : '';
      })();

  const sendDisabledReason = !configStatus.pushEnabled
    ? '送信できません：上部の「接続設定」から GitHub トークン (PAT) を設定してください。'
    : !parseGitHubInput(repoSlug)
      ? '送信できません：上部の「接続設定」で有効なリポジトリ（owner/repo）を指定してください。'
      : !selectedSendEntry
        ? '送信できません：送信対象の会話データがありません。'
        : !effectiveSendPath
          ? '送信できません：保存ファイル名を入力してください。'
          : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <FolderGit2 size={16} /> GitHub 連携
          </h3>
          <div className="modal-header-actions">
            <span
              className={`sync-badge ${
                configStatus.pushEnabled ? 'sync-synced' : 'sync-modified'
              }`}
            >
              {configStatus.pushEnabled ? (
                <>
                  <CheckCircle2 size={12} /> 送信可
                </>
              ) : (
                <>
                  <Clock size={12} /> トークン未設定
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

        {/* Shared Connection Bar (Unified across Send & Receive) */}
        <div className="gh-connection-bar">
          <div className="gh-connection-summary">
            <span className="target-summary-label">接続先:</span>
            <code>
              {repoSlug || '未設定'} ({branch || 'main'}) /{' '}
              {includeAllFolders ? '全フォルダ' : `${defaultFolder}/`}
            </code>
          </div>
          <button
            type="button"
            className={`btn-secondary btn-sm ${settingsOpen ? 'is-active' : ''}`}
            onClick={() => setSettingsOpen((prev) => !prev)}
          >
            <Settings2 size={13} /> 接続設定
          </button>
        </div>

        {settingsOpen && (
          <div className="gh-settings-drawer">
            <div className="field-group">
              <span>
                <KeyRound size={12} style={{ verticalAlign: '-2px' }} /> GitHub
                トークン (PAT / 送信・非公開リポジトリ用)
              </span>
              <div className="inline-input-row">
                <input
                  type="password"
                  value={tokenInput}
                  placeholder="ghp_... または github_pat_..."
                  onChange={(e) => setTokenInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={handleSaveToken}
                >
                  保存
                </button>
              </div>
            </div>

            {repos.length > 0 && (
              <label className="field-group">
                <span>リポジトリを選択</span>
                <select
                  value={
                    repos.some((r) => r.fullName === repoSlug) ? repoSlug : ''
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    setRepoSlug(val);
                    const found = repos.find((r) => r.fullName === val);
                    if (found) setBranch(found.defaultBranch);
                    handleLoadBranches(val);
                    setTreeLoadedOnce(false);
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
                    value={repoSlug}
                    placeholder="purkinako-spec/DialogueEditorWeb"
                    onChange={(e) => {
                      setRepoSlug(e.target.value);
                      setTreeLoadedOnce(false);
                    }}
                  />
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => {
                      handleLoadBranches();
                      if (tab === 'receive') loadReceiveTree();
                    }}
                    disabled={!repoSlug.trim()}
                    title="ブランチ・一覧を更新"
                  >
                    <RefreshCw size={13} />
                  </button>
                </div>
              </label>

              <label className="field-group">
                <span>ブランチ</span>
                <input
                  type="text"
                  list="github-shared-branches"
                  value={branch}
                  placeholder="main"
                  onChange={(e) => {
                    setBranch(e.target.value);
                    setTreeLoadedOnce(false);
                  }}
                />
                <datalist id="github-shared-branches">
                  {branches.map((b) => (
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
                  if (repoSlug.trim() && tab === 'receive') {
                    loadReceiveTree(repoSlug, branch, checked);
                  } else {
                    setTreeLoadedOnce(false);
                  }
                }}
              />
              <span>
                受信時に <code>{defaultFolder}/</code> 以外のフォルダも表示する
              </span>
            </label>
          </div>
        )}

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab ${tab === 'send' ? 'active' : ''}`}
            onClick={() => setTab('send')}
          >
            <CloudUpload size={15} /> 送信 (Push)
          </button>
          <button
            type="button"
            className={`modal-tab ${tab === 'receive' ? 'active' : ''}`}
            onClick={() => setTab('receive')}
          >
            <CloudDownload size={15} /> 受信・プレビュー (Pull)
          </button>
        </div>

        <div className="modal-body">
          {tab === 'send' && (
            <div className="github-section">
              {!configStatus.pushEnabled && (
                <div className="inline-alert inline-alert-warn">
                  <AlertCircle size={15} />
                  <div className="gh-token-prompt">
                    <span>送信には GitHub トークン (PAT) が必要です。</span>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => setSettingsOpen(true)}
                    >
                      接続設定を開く
                    </button>
                  </div>
                </div>
              )}

              <label className="field-group">
                <span>送信するコンテナ</span>
                <div className="select-with-badge">
                  <select
                    value={selectedSendEntry?.id || ''}
                    onChange={(e) => setSendEntryId(e.target.value)}
                  >
                    {items.map((item) => {
                      const st = getContainerSendStatus(item);
                      const label =
                        st === 'synced'
                          ? '送信済'
                          : st === 'modified'
                            ? '変更あり'
                            : '未送信';
                      return (
                        <option key={item.id} value={item.id}>
                          {item.name.trim() || '（名前未入力）'}（
                          {item.container.allNodes.length}ノード・{label}）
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
                        <Clock size={12} /> 変更あり
                      </>
                    )}
                    {selectedSendStatus === 'unsent' && '未送信'}
                  </span>
                </div>
              </label>

              {!showSendOptions && (
                <label className="field-group">
                  <span>保存ファイル名</span>
                  <input
                    type="text"
                    value={sendFileName}
                    placeholder="例: 第1章_導入会話.json"
                    onChange={(e) => handleSimpleFileNameChange(e.target.value)}
                  />
                  <span className="field-hint">
                    保存先:{' '}
                    <code>
                      {effectiveSendPath || `${defaultFolder}/（ファイル名）`}
                    </code>
                  </span>
                </label>
              )}

              <button
                type="button"
                className="advanced-toggle-btn"
                onClick={() => setShowSendOptions((prev) => !prev)}
              >
                {showSendOptions ? (
                  <ChevronDown size={14} />
                ) : (
                  <ChevronRight size={14} />
                )}
                <span>保存パス・コミットメッセージを直接指定</span>
              </button>

              {showSendOptions && (
                <div className="advanced-box">
                  <label className="field-group">
                    <span>保存先パス (.json)</span>
                    <input
                      type="text"
                      value={sendCustomPath}
                      placeholder="例: dialogueContainers/chapter1.json"
                      onChange={(e) => setSendCustomPath(e.target.value)}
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

              {sendDisabledReason && !sending && (
                <div className="inline-alert inline-alert-info">
                  <AlertCircle size={15} />
                  <span>{sendDisabledReason}</span>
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
                  disabled={Boolean(sendDisabledReason) || sending}
                  title={sendDisabledReason || undefined}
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
              <div className="tree-file-picker">
                <div className="tree-file-header gh-tree-header">
                  <span>
                    {includeAllFolders
                      ? `JSONファイル（${treeFiles.length}件）`
                      : `${defaultFolder}/ の会話データ（${treeFiles.length}件）`}
                  </span>
                  <div className="gh-tree-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => setShowDirectInput((prev) => !prev)}
                    >
                      URL/パス指定
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => loadReceiveTree()}
                      disabled={loadingTree || !repoSlug.trim()}
                      title={
                        !repoSlug.trim()
                          ? 'リポジトリ（owner/repo）が未設定のため更新できません'
                          : 'ファイル一覧を再読み込み'
                      }
                    >
                      <RefreshCw size={12} />
                      {loadingTree ? '更新中...' : '更新'}
                    </button>
                  </div>
                </div>

                {showDirectInput && (
                  <div className="gh-direct-bar">
                    <input
                      type="text"
                      value={directInput}
                      placeholder="GitHubのファイルURL または パス (例: https://github.com/.../file.json)"
                      onChange={(e) => setDirectInput(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      disabled={fetchingFile || !directInput.trim()}
                      title={
                        !directInput.trim()
                          ? 'GitHubファイルURLまたはパスを入力してください'
                          : undefined
                      }
                      onClick={handleDirectFetch}
                    >
                      {fetchingFile ? '受信中...' : '開く'}
                    </button>
                  </div>
                )}

                {treeFiles.length === 0 ? (
                  <div className="empty-folder-note">
                    {loadingTree
                      ? '読み込み中...'
                      : 'JSON ファイルが見つかりません。接続設定やフォルダを確認してください。'}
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
                            selectedReceivePath === f.path ? 'active' : ''
                          }`}
                          onClick={() => {
                            const parsed = parseGitHubInput(repoSlug);
                            if (parsed) {
                              handleFetchAndPreview(
                                parsed.owner,
                                parsed.repo,
                                branch,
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
                      <code>{fetchedMeta.path}</code>
                      {previewContainer && (
                        <span className="preview-stats">
                          {previewContainer.allNodes.length}ノード ・ 開始:{' '}
                          {previewContainer.startNodeID || '未設定'}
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
                      <button
                        type="button"
                        className={`preview-subtab ${
                          previewSubTab === 'dialogue' ? 'active' : ''
                        }`}
                        onClick={() => setPreviewSubTab('dialogue')}
                      >
                        <Play size={13} /> 会話プレビュー
                      </button>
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
                        <select
                          value={simNodeId}
                          onChange={(e) => {
                            setSimNodeId(e.target.value);
                            setSimHistory((prev) => [...prev, e.target.value]);
                          }}
                        >
                          {previewContainer.allNodes.map((n) => (
                            <option key={n.nodeID} value={n.nodeID}>
                              {n.nodeID}
                              {n.speakerName ? ` (${n.speakerName})` : ''}
                            </option>
                          ))}
                        </select>
                        <div className="sim-controls">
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
                                  title={
                                    !ch.targetNodeID
                                      ? '分岐先ノードが未設定のため進めません'
                                      : undefined
                                  }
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

                  {previewSubTab === 'raw' && (
                    <pre className="preview-raw-json">
                      <code>{fetchedMeta.rawContent}</code>
                    </pre>
                  )}

                  {previewContainer && (
                    <div className="preview-import-box">
                      {matchedLocalEntry ? (
                        <>
                          <div className="preview-import-hint">
                            同じパスのローカルデータ「{matchedDisplayName}」が見つかりました
                            <span>
                              パス <code>{fetchedMeta.path}</code> と一致するデータ（
                              {matchedLocalEntry.container.allNodes.length}
                              ノード）を最新の内容に更新できます。
                              {matchedHasLocalChanges && (
                                <strong style={{ color: 'var(--danger)' }}>
                                  {' '}
                                  ※ローカルに未送信の変更があります。
                                </strong>
                              )}
                            </span>
                          </div>
                          <div className="modal-footer preview-import-actions">
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={handleImportPreviewAsNew}
                            >
                              別データとして新規追加
                            </button>
                            {matchedHasLocalChanges && !confirmingOverwrite ? (
                              <button
                                type="button"
                                className="btn-primary"
                                onClick={() => setConfirmingOverwrite(true)}
                              >
                                「{matchedDisplayName}」を最新に更新
                              </button>
                            ) : matchedHasLocalChanges && confirmingOverwrite ? (
                              <div className="data-confirm-actions">
                                <button
                                  type="button"
                                  className="btn-secondary btn-sm"
                                  onClick={() => setConfirmingOverwrite(false)}
                                >
                                  キャンセル
                                </button>
                                <button
                                  type="button"
                                  className="btn-danger"
                                  onClick={handleImportPreviewUpdateMatched}
                                >
                                  未送信の変更を上書きして更新
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn-primary"
                                onClick={handleImportPreviewUpdateMatched}
                              >
                                「{matchedDisplayName}」を最新に更新
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="preview-import-hint">
                            ローカルへの取り込み
                            <span>
                              このパス（<code>{fetchedMeta.path}</code>
                              ）のデータはまだローカルにないため、新しく追加されます。
                            </span>
                          </div>
                          <div className="modal-footer preview-import-actions">
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={handleImportPreviewAsNew}
                            >
                              ローカルに新規追加
                            </button>
                          </div>
                        </>
                      )}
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
