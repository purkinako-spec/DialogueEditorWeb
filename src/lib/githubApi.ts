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

async function readJsonResponse<T>(resp: Response): Promise<T> {
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data;
}

export async function fetchGitHubConfigStatus(): Promise<GitHubConfigStatus> {
  const resp = await fetch('/api/github/status');
  return readJsonResponse<GitHubConfigStatus>(resp);
}

export async function fetchUserRepos(): Promise<GitHubRepoSummary[]> {
  const resp = await fetch('/api/github/repos');
  const data = await readJsonResponse<{ repos: GitHubRepoSummary[] }>(resp);
  return data.repos;
}

export async function fetchRepoBranches(
  owner: string,
  repo: string,
): Promise<{ defaultBranch: string; branches: string[] }> {
  const params = new URLSearchParams({ owner, repo });
  const resp = await fetch(`/api/github/branches?${params.toString()}`);
  return readJsonResponse<{ defaultBranch: string; branches: string[] }>(resp);
}

export async function fetchRepoJsonTree(
  owner: string,
  repo: string,
  branch: string,
  folder?: string,
): Promise<{ files: GitHubTreeFile[]; folder: string; truncated: boolean }> {
  const params = new URLSearchParams({ owner, repo, branch });
  if (folder && folder.trim()) {
    params.set('folder', folder.trim());
  }
  const resp = await fetch(`/api/github/tree?${params.toString()}`);
  return readJsonResponse<{ files: GitHubTreeFile[]; folder: string; truncated: boolean }>(resp);
}

export async function fetchGitHubFile(
  owner: string,
  repo: string,
  branch: string,
  filePath: string,
): Promise<GitHubFetchedFile> {
  const params = new URLSearchParams({ owner, repo, branch, path: filePath });
  const resp = await fetch(`/api/github/file?${params.toString()}`);
  return readJsonResponse<GitHubFetchedFile>(resp);
}

export async function pushContainerToGitHub(
  payload: GitHubPushRequest,
): Promise<GitHubPushResult> {
  const resp = await fetch('/api/github/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return readJsonResponse<GitHubPushResult>(resp);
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
