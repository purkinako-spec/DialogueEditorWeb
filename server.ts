import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const GITHUB_API_BASE = 'https://api.github.com';
const VALID_SEGMENT_RE = /^[A-Za-z0-9_.-]+$/;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

function getConfiguredGitHubToken(): string | null {
  const raw = process.env['GITHUB_TOKEN'];
  return raw && raw.trim() ? raw.trim() : null;
}

function isSameOriginMutation(req: express.Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = req.headers['x-forwarded-host'];
    const hostHeader = Array.isArray(forwardedHost)
      ? forwardedHost[0]
      : forwardedHost || req.headers.host;
    return Boolean(hostHeader && originHost === hostHeader);
  } catch {
    return false;
  }
}

function isValidRepoSegment(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 100 &&
    value !== '.' &&
    value !== '..' &&
    VALID_SEGMENT_RE.test(value)
  );
}

function hasControlChars(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function isValidBranchName(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= 255 &&
    !value.includes('..') &&
    !value.includes('\\') &&
    !hasControlChars(value)
  );
}

function normalizeGitHubFilePath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.length > 500 || trimmed.includes('\\')) return null;
  const segments = trimmed.split('/');
  if (
    segments.some(
      (seg) => !seg || seg === '.' || seg === '..' || hasControlChars(seg),
    )
  ) {
    return null;
  }
  return segments.join('/');
}

function encodeGitHubPath(filePath: string): string {
  return filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function buildGitHubHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'DialogueEditorWeb',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function parseGitHubError(resp: Response): Promise<string> {
  try {
    const body = (await resp.json()) as { message?: string };
    if (body?.message) return body.message;
  } catch {
    // Ignore non-JSON error body
  }
  return `GitHub API error (${resp.status})`;
}

function isRepoAllowedForPush(owner: string, repo: string): boolean {
  const allowedRaw = process.env['GITHUB_ALLOWED_REPOS']?.trim();
  if (!allowedRaw) return true;
  const target = `${owner}/${repo}`.toLowerCase();
  const allowedList = allowedRaw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return allowedList.includes(target);
}

// 1. GitHub integration status (no secrets exposed)
app.get('/api/github/status', (_req, res) => {
  const rawFolder = (process.env['GITHUB_DEFAULT_FOLDER'] || 'dialogueContainers').trim();
  const defaultFolder = normalizeGitHubFilePath(rawFolder) || 'dialogueContainers';
  res.json({
    pushEnabled: Boolean(getConfiguredGitHubToken()),
    defaultRepo: (process.env['GITHUB_DEFAULT_REPO'] || '').trim(),
    defaultBranch:
      (process.env['GITHUB_DEFAULT_BRANCH'] || 'main').trim() || 'main',
    defaultFolder,
  });
});

// 2. List repositories accessible to the configured server token
app.get('/api/github/repos', async (_req, res) => {
  const token = getConfiguredGitHubToken();
  if (!token) {
    res.json({ repos: [] });
    return;
  }

  try {
    const resp = await fetch(
      `${GITHUB_API_BASE}/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member`,
      { headers: buildGitHubHeaders(token) },
    );

    const repos: Array<{
      fullName: string;
      owner: string;
      name: string;
      private: boolean;
      defaultBranch: string;
      htmlUrl: string;
      updatedAt: string;
    }> = [];

    if (resp.ok) {
      const rawRepos = (await resp.json()) as Array<{
        full_name: string;
        name: string;
        private: boolean;
        default_branch: string;
        html_url: string;
        updated_at: string;
        owner: { login: string };
      }>;

      for (const r of rawRepos) {
        repos.push({
          fullName: r.full_name,
          owner: r.owner.login,
          name: r.name,
          private: r.private,
          defaultBranch: r.default_branch || 'main',
          htmlUrl: r.html_url,
          updatedAt: r.updated_at,
        });
      }
    }

    const defaultRepoSlug = (process.env['GITHUB_DEFAULT_REPO'] || '').trim();
    if (
      defaultRepoSlug &&
      !repos.some(
        (r) => r.fullName.toLowerCase() === defaultRepoSlug.toLowerCase(),
      )
    ) {
      const [defOwner, defRepo] = defaultRepoSlug.split('/');
      if (isValidRepoSegment(defOwner) && isValidRepoSegment(defRepo)) {
        const singleResp = await fetch(
          `${GITHUB_API_BASE}/repos/${defOwner}/${defRepo}`,
          { headers: buildGitHubHeaders(token) },
        );
        if (singleResp.ok) {
          const r = (await singleResp.json()) as {
            full_name: string;
            name: string;
            private: boolean;
            default_branch: string;
            html_url: string;
            updated_at: string;
            owner: { login: string };
          };
          repos.unshift({
            fullName: r.full_name,
            owner: r.owner.login,
            name: r.name,
            private: r.private,
            defaultBranch: r.default_branch || 'main',
            htmlUrl: r.html_url,
            updatedAt: r.updated_at,
          });
        }
      }
    }

    res.json({ repos });
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'リポジトリ一覧の取得に失敗しました。',
    });
  }
});

// 3. List branches of a repository
app.get('/api/github/branches', async (req, res) => {
  const owner = req.query['owner'];
  const repo = req.query['repo'];
  if (!isValidRepoSegment(owner) || !isValidRepoSegment(repo)) {
    res.status(400).json({ error: 'owner と repo の形式が正しくありません。' });
    return;
  }

  const token = getConfiguredGitHubToken();

  try {
    const [repoResp, branchesResp] = await Promise.all([
      fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}`, {
        headers: buildGitHubHeaders(token),
      }),
      fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/branches?per_page=100`, {
        headers: buildGitHubHeaders(token),
      }),
    ]);

    if (!repoResp.ok) {
      res.status(repoResp.status).json({ error: await parseGitHubError(repoResp) });
      return;
    }

    const repoData = (await repoResp.json()) as { default_branch?: string };
    let branches: string[] = [];
    if (branchesResp.ok) {
      const branchList = (await branchesResp.json()) as Array<{ name: string }>;
      branches = branchList.map((b) => b.name);
    }

    const defaultBranch = repoData.default_branch || branches[0] || 'main';
    if (!branches.includes(defaultBranch)) {
      branches = [defaultBranch, ...branches];
    }

    res.json({ defaultBranch, branches });
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'ブランチ一覧の取得に失敗しました。',
    });
  }
});

// 4. List JSON files in repository tree (optionally filtered to a folder)
app.get('/api/github/tree', async (req, res) => {
  const owner = req.query['owner'];
  const repo = req.query['repo'];
  const branch = req.query['branch'];
  const rawFolder = typeof req.query['folder'] === 'string' ? req.query['folder'].trim() : '';
  const normalizedFolder = rawFolder ? normalizeGitHubFilePath(rawFolder) : '';

  if (
    !isValidRepoSegment(owner) ||
    !isValidRepoSegment(repo) ||
    !isValidBranchName(branch) ||
    (rawFolder && !normalizedFolder)
  ) {
    res
      .status(400)
      .json({ error: 'owner / repo / branch / folder の指定が正しくありません。' });
    return;
  }

  const token = getConfiguredGitHubToken();

  try {
    const resp = await fetch(
      `${GITHUB_API_BASE}/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers: buildGitHubHeaders(token) },
    );
    if (!resp.ok) {
      res.status(resp.status).json({ error: await parseGitHubError(resp) });
      return;
    }

    const data = (await resp.json()) as {
      tree?: Array<{ path: string; type: string; size?: number; sha: string }>;
      truncated?: boolean;
    };

    const folderPrefix = normalizedFolder ? `${normalizedFolder}/` : '';

    const files = (data.tree || [])
      .filter(
        (item) =>
          item.type === 'blob' &&
          item.path.toLowerCase().endsWith('.json') &&
          !item.path.includes('node_modules/') &&
          (!folderPrefix || item.path.startsWith(folderPrefix)),
      )
      .slice(0, 500)
      .map((item) => ({
        path: item.path,
        size: item.size ?? 0,
        sha: item.sha,
      }));

    res.json({ files, folder: normalizedFolder || '', truncated: Boolean(data.truncated) });
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'ファイル一覧の取得に失敗しました。',
    });
  }
});

// 5. Fetch a single JSON file from GitHub
app.get('/api/github/file', async (req, res) => {
  const owner = req.query['owner'];
  const repo = req.query['repo'];
  const branch = req.query['branch'];
  const normalizedPath = normalizeGitHubFilePath(req.query['path']);

  if (
    !isValidRepoSegment(owner) ||
    !isValidRepoSegment(repo) ||
    !isValidBranchName(branch) ||
    !normalizedPath
  ) {
    res.status(400).json({
      error: 'リポジトリ・ブランチ・ファイルパスの形式が正しくありません。',
    });
    return;
  }

  const token = getConfiguredGitHubToken();

  try {
    const encodedPath = encodeGitHubPath(normalizedPath);
    const resp = await fetch(
      `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
      { headers: buildGitHubHeaders(token) },
    );

    if (!resp.ok) {
      res.status(resp.status).json({ error: await parseGitHubError(resp) });
      return;
    }

    const data = (await resp.json()) as {
      type?: string;
      content?: string;
      encoding?: string;
      sha?: string;
      html_url?: string;
      path?: string;
      size?: number;
    };

    if (data.type !== 'file') {
      res.status(400).json({ error: '指定されたパスはファイルではありません。' });
      return;
    }

    let textContent = '';
    if (data.encoding === 'base64' && typeof data.content === 'string') {
      textContent = Buffer.from(
        data.content.replace(/\n/g, ''),
        'base64',
      ).toString('utf8');
    } else if (data.sha) {
      const blobResp = await fetch(
        `${GITHUB_API_BASE}/repos/${owner}/${repo}/git/blobs/${encodeURIComponent(data.sha)}`,
        { headers: buildGitHubHeaders(token) },
      );
      if (!blobResp.ok) {
        res
          .status(blobResp.status)
          .json({ error: await parseGitHubError(blobResp) });
        return;
      }
      const blobData = (await blobResp.json()) as {
        content?: string;
        encoding?: string;
      };
      textContent =
        blobData.encoding === 'base64' && blobData.content
          ? Buffer.from(
              blobData.content.replace(/\n/g, ''),
              'base64',
            ).toString('utf8')
          : blobData.content || '';
    }

    res.json({
      content: textContent,
      sha: data.sha || '',
      htmlUrl: data.html_url || '',
      path: data.path || normalizedPath,
      size: data.size ?? Buffer.byteLength(textContent, 'utf8'),
    });
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error ? err.message : 'ファイルの受信に失敗しました。',
    });
  }
});

// 6. Push/commit container JSON to GitHub (login-free via server-side GITHUB_TOKEN)
app.post('/api/github/push', async (req, res) => {
  if (!isSameOriginMutation(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const token = getConfiguredGitHubToken();
  if (!token) {
    res.status(400).json({
      error:
        'Settings > Secrets に GITHUB_TOKEN が設定されていません。設定するとログイン不要で送信できます。',
    });
    return;
  }

  const body = (req.body || {}) as {
    owner?: unknown;
    repo?: unknown;
    branch?: unknown;
    path?: unknown;
    commitMessage?: unknown;
    content?: unknown;
  };

  const owner = body.owner;
  const repo = body.repo;
  const branch = body.branch;
  const normalizedPath = normalizeGitHubFilePath(body.path);
  const commitMessage =
    typeof body.commitMessage === 'string' && body.commitMessage.trim()
      ? body.commitMessage.trim().slice(0, 500)
      : 'Update dialogue container';
  const content = body.content;

  if (
    !isValidRepoSegment(owner) ||
    !isValidRepoSegment(repo) ||
    !isValidBranchName(branch) ||
    !normalizedPath ||
    !normalizedPath.toLowerCase().endsWith('.json')
  ) {
    res.status(400).json({
      error: 'リポジトリ・ブランチ・.jsonファイルパスの入力を確認してください。',
    });
    return;
  }

  if (!isRepoAllowedForPush(owner, repo)) {
    res.status(403).json({
      error: 'このリポジトリへの書き込みは許可されていません。',
    });
    return;
  }

  if (typeof content !== 'string' || !content.trim()) {
    res.status(400).json({ error: '送信するJSONデータが空です。' });
    return;
  }

  try {
    const parsed = JSON.parse(content) as { allNodes?: unknown };
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.allNodes)
    ) {
      res
        .status(400)
        .json({ error: '有効なDialogueContainer JSONではありません。' });
      return;
    }
  } catch {
    res.status(400).json({ error: 'JSONの構文が正しくありません。' });
    return;
  }

  try {
    const encodedPath = encodeGitHubPath(normalizedPath);
    const contentsUrl = `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/${encodedPath}`;

    let existingSha: string | undefined;
    const headResp = await fetch(
      `${contentsUrl}?ref=${encodeURIComponent(branch)}`,
      {
        headers: buildGitHubHeaders(token),
      },
    );
    if (headResp.ok) {
      const existingData = (await headResp.json()) as {
        type?: string;
        sha?: string;
      };
      if (existingData.type && existingData.type !== 'file') {
        res
          .status(400)
          .json({ error: '送信先パスに同名のディレクトリが存在します。' });
        return;
      }
      existingSha = existingData.sha;
    } else if (headResp.status !== 404) {
      res.status(headResp.status).json({ error: await parseGitHubError(headResp) });
      return;
    }

    const putPayload: Record<string, unknown> = {
      message: commitMessage,
      content: Buffer.from(content, 'utf8').toString('base64'),
      branch,
    };
    if (existingSha) {
      putPayload['sha'] = existingSha;
    }

    const putResp = await fetch(contentsUrl, {
      method: 'PUT',
      headers: {
        ...buildGitHubHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(putPayload),
    });

    if (!putResp.ok) {
      res.status(putResp.status).json({ error: await parseGitHubError(putResp) });
      return;
    }

    const result = (await putResp.json()) as {
      content?: { sha?: string; html_url?: string; path?: string };
      commit?: { html_url?: string };
    };

    res.json({
      owner,
      repo,
      branch,
      path: result.content?.path || normalizedPath,
      sha: result.content?.sha || '',
      htmlUrl: result.content?.html_url || '',
      commitUrl: result.commit?.html_url || '',
      pushedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error ? err.message : 'GitHubへの送信に失敗しました。',
    });
  }
});

async function startServer() {
  const envPort = process.env['PORT'];
  const nginxPort = process.env['NGINX_PORT'];
  const resolvedEnvPort =
    envPort && (!nginxPort || envPort !== nginxPort) ? envPort : undefined;
  const port = Number(process.env['DEFAULT_APP_PORT'] || resolvedEnvPort || 3000);

  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env['DISABLE_HMR'] === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });

  server.on('error', (err) => {
    console.error('Server failed to start:', err);
    process.exit(1);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
