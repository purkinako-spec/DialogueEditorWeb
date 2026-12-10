export interface GitHubConfigStatus {
  pushEnabled: boolean;
  defaultRepo: string;
  defaultBranch: string;
  defaultFolder: string;
}

export interface GitHubRepoSummary {
  fullName: string;
  owner: string;
  name: string;
  private: boolean;
  defaultBranch: string;
  htmlUrl: string;
  updatedAt: string;
}

export interface GitHubTreeFile {
  path: string;
  size: number;
  sha: string;
}

export interface GitHubFetchedFile {
  content: string;
  sha: string;
  htmlUrl: string;
  path: string;
  size: number;
}

export interface GitHubPushRequest {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  commitMessage: string;
  content: string;
}

export interface GitHubPushResult {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  sha: string;
  htmlUrl: string;
  commitUrl: string;
  pushedAt: string;
}

const GITHUB_TOKEN_STORAGE_KEY = 'dialogue_editor_github_token';

export function getStoredGitHubToken(): string {
  try {
    return localStorage.getItem(GITHUB_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredGitHubToken(token: string): void {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(GITHUB_TOKEN_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(GITHUB_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function buildGitHubHeaders(requireToken = false): Record<string, string> {
  const token = getStoredGitHubToken();
  if (requireToken && !token) {
    throw new Error('GitHub トークンが設定されていません。');
  }
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeBase64Utf8(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function readGitHubJson<T>(resp: Response): Promise<T> {
  const data = (await resp.json().catch(() => ({}))) as T & {
    message?: string;
    error?: string;
  };
  if (!resp.ok) {
    const rawDetail = data.message || data.error || '';
    if (resp.status === 401) {
      throw new Error(
        '認証に失敗しました（401）: GitHub トークン (PAT) が無効、または期限切れです。「接続設定」からトークンを確認してください。',
      );
    }
    if (resp.status === 403) {
      throw new Error(
        `アクセスが拒否されました（403）: トークンにリポジトリへの書き込み権限（Contents: Read & Write）がないか、APIの回数制限に達しています。${rawDetail ? `（${rawDetail}）` : ''}`,
      );
    }
    if (resp.status === 404) {
      throw new Error(
        '対象が見つかりませんでした（404）: リポジトリ名・ブランチ名・ファイルパスが間違っているか、非公開リポジトリのためトークン設定が必要です。',
      );
    }
    if (resp.status === 409) {
      throw new Error(
        '競合が発生しました（409）: GitHub側でファイルが更新された可能性があります。受信や再送信をもう一度お試しください。',
      );
    }
    if (resp.status === 422) {
      throw new Error(
        `入力内容またはブランチに問題があります（422）: ブランチ名やファイルパスが正しいか確認してください。${rawDetail ? `（${rawDetail}）` : ''}`,
      );
    }
    throw new Error(
      rawDetail || `GitHub API エラー (${resp.status})`,
    );
  }
  return data;
}

export async function fetchGitHubConfigStatus(): Promise<GitHubConfigStatus> {
  const hasToken = Boolean(getStoredGitHubToken());
  return {
    pushEnabled: hasToken,
    defaultRepo: 'purkinako-spec/DialogueEditorWeb',
    defaultBranch: 'main',
    defaultFolder: 'dialogueContainers',
  };
}

export async function fetchUserRepos(): Promise<GitHubRepoSummary[]> {
  const resp = await fetch(
    'https://api.github.com/user/repos?sort=updated&per_page=100',
    { headers: buildGitHubHeaders(true) }
  );
  const raw = await readGitHubJson<
    Array<{
      full_name: string;
      owner: { login: string };
      name: string;
      private: boolean;
      default_branch: string;
      html_url: string;
      updated_at: string;
    }>
  >(resp);

  return raw.map((r) => ({
    fullName: r.full_name,
    owner: r.owner.login,
    name: r.name,
    private: r.private,
    defaultBranch: r.default_branch,
    htmlUrl: r.html_url,
    updatedAt: r.updated_at,
  }));
}

export async function fetchRepoBranches(
  owner: string,
  repo: string
): Promise<{ defaultBranch: string; branches: string[] }> {
  const headers = buildGitHubHeaders(false);
  const [repoResp, branchesResp] = await Promise.all([
    fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers }),
    fetch(
      `https://api.github.com/repos/${owner}/${repo}/branches?per_page=100`,
      { headers }
    ),
  ]);
  const repoData = await readGitHubJson<{ default_branch: string }>(repoResp);
  const branchesData = await readGitHubJson<Array<{ name: string }>>(
    branchesResp
  );
  return {
    defaultBranch: repoData.default_branch || 'main',
    branches: branchesData.map((b) => b.name),
  };
}

export async function fetchRepoJsonTree(
  owner: string,
  repo: string,
  branch: string,
  folder?: string
): Promise<{ files: GitHubTreeFile[]; folder: string; truncated: boolean }> {
  const resp = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers: buildGitHubHeaders(false) }
  );
  const data = await readGitHubJson<{
    tree: Array<{ path: string; type: string; size?: number; sha: string }>;
    truncated?: boolean;
  }>(resp);

  const normalizedFolder = folder?.trim().replace(/^\/+|\/+$/g, '') || '';
  const files: GitHubTreeFile[] = (data.tree || [])
    .filter((item) => {
      if (item.type !== 'blob') return false;
      if (!item.path.toLowerCase().endsWith('.json')) return false;
      if (normalizedFolder) {
        return item.path.startsWith(`${normalizedFolder}/`);
      }
      return true;
    })
    .map((item) => ({
      path: item.path,
      size: item.size ?? 0,
      sha: item.sha,
    }));

  return {
    files,
    folder: normalizedFolder,
    truncated: Boolean(data.truncated),
  };
}

export async function fetchGitHubFile(
  owner: string,
  repo: string,
  branch: string,
  filePath: string
): Promise<GitHubFetchedFile> {
  const cleanPath = filePath.replace(/^\/+/, '');
  const resp = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${cleanPath
      .split('/')
      .map(encodeURIComponent)
      .join('/')}?ref=${encodeURIComponent(branch)}`,
    { headers: buildGitHubHeaders(false) }
  );
  const data = await readGitHubJson<{
    content: string;
    sha: string;
    html_url: string;
    path: string;
    size: number;
  }>(resp);

  return {
    content: decodeBase64Utf8(data.content || ''),
    sha: data.sha,
    htmlUrl: data.html_url,
    path: data.path,
    size: data.size,
  };
}

export async function pushContainerToGitHub(
  payload: GitHubPushRequest
): Promise<GitHubPushResult> {
  const headers = {
    ...buildGitHubHeaders(true),
    'Content-Type': 'application/json',
  };
  const cleanPath = payload.path.replace(/^\/+/, '');
  const encodedPath = cleanPath.split('/').map(encodeURIComponent).join('/');
  const apiUrl = `https://api.github.com/repos/${payload.owner}/${payload.repo}/contents/${encodedPath}`;

  let existingSha: string | undefined;
  const checkResp = await fetch(
    `${apiUrl}?ref=${encodeURIComponent(payload.branch)}`,
    { headers: buildGitHubHeaders(true) }
  );
  if (checkResp.ok) {
    const existing = (await checkResp.json()) as { sha?: string };
    existingSha = existing.sha;
  }

  const putResp = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: payload.commitMessage || `Update ${cleanPath}`,
      content: encodeBase64Utf8(payload.content),
      branch: payload.branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  const result = await readGitHubJson<{
    content: { sha: string; html_url: string; path: string };
    commit: { html_url: string };
  }>(putResp);

  return {
    owner: payload.owner,
    repo: payload.repo,
    branch: payload.branch,
    path: result.content.path,
    sha: result.content.sha,
    htmlUrl: result.content.html_url,
    commitUrl: result.commit.html_url,
    pushedAt: new Date().toISOString(),
  };
}

export interface ParsedGitHubLocation {
  owner: string;
  repo: string;
  branch?: string;
  path?: string;
}

export function parseGitHubInput(raw: string): ParsedGitHubLocation | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (!trimmed.includes('://')) {
    const clean = trimmed.replace(/^\/+|\/+$/g, '').replace(/\.git$/, '');
    const parts = clean.split('/');
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return {
        owner: parts[0],
        repo: parts[1],
        path: parts.length > 2 ? parts.slice(2).join('/') : undefined,
      };
    }
    return null;
  }

  try {
    const url = new URL(trimmed);
    if (
      url.hostname !== 'github.com' &&
      url.hostname !== 'raw.githubusercontent.com'
    ) {
      return null;
    }
    const segs = url.pathname.replace(/^\/+|\/+$/g, '').split('/');
    if (segs.length < 2) return null;
    const owner = segs[0];
    const repo = segs[1].replace(/\.git$/, '');

    if (url.hostname === 'raw.githubusercontent.com' && segs.length >= 4) {
      return {
        owner,
        repo,
        branch: segs[2],
        path: segs.slice(3).join('/'),
      };
    }

    if ((segs[2] === 'blob' || segs[2] === 'tree') && segs.length >= 4) {
      return {
        owner,
        repo,
        branch: segs[3],
        path: segs.length > 4 ? segs.slice(4).join('/') : undefined,
      };
    }

    return { owner, repo };
  } catch {
    return null;
  }
}
