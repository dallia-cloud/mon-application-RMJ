const crypto = require('node:crypto');

function secret(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Configuration Vercel manquante : ${name}`);
  return value;
}

function sign(value) {
  return crypto.createHmac('sha256', secret('SESSION_SECRET')).update(value).digest('base64url');
}

function issueSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function hasSession(req) {
  const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(v => v.trim().split(/=(.*)/s).slice(0, 2)).filter(v => v.length === 2));
  const token = cookies.rmj_admin;
  if (!token) return false;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;
  const expected = sign(payload);
  const a = Buffer.from(signature); const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}

function cookie(value, maxAge) {
  return `rmj_admin=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  return !origin || origin === `https://${req.headers.host}` || (process.env.VERCEL_ENV !== 'production' && origin === `http://${req.headers.host}`);
}

function reply(res, status, data) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(data);
}

async function github(path, options = {}) {
  const owner = secret('GITHUB_OWNER'); const repo = secret('GITHUB_REPO');
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${path}`;
  const response = await fetch(url, { ...options, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${secret('GITHUB_TOKEN')}`, 'X-GitHub-Api-Version': '2022-11-28', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}

async function branchState() {
  const branch = process.env.GITHUB_BRANCH || 'main';
  const ref = await github(`git/ref/heads/${encodeURIComponent(branch)}`);
  const commit = await github(`git/commits/${ref.object.sha}`);
  const tree = await github(`git/trees/${commit.tree.sha}?recursive=1`);
  const entry = tree.tree.find(item => item.path === 'content/photos.json');
  const items = entry ? JSON.parse(Buffer.from((await github(`git/blobs/${entry.sha}`)).content, 'base64').toString()) : [];
  return { branch, ref, commit, tree, items };
}

async function publish(files, items) {
  const state = await branchState();
  const blobs = await Promise.all(files.map(async file => github('git/blobs', { method: 'POST', body: JSON.stringify({ content: file.content, encoding: 'base64' }) })));
  const additions = files.map((file, i) => ({ path: file.path, mode: '100644', type: 'blob', sha: blobs[i].sha }));
  const manifest = await github('git/blobs', { method: 'POST', body: JSON.stringify({ content: JSON.stringify(items, null, 2) + '\n', encoding: 'utf-8' }) });
  additions.push({ path: 'content/photos.json', mode: '100644', type: 'blob', sha: manifest.sha });
  const tree = await github('git/trees', { method: 'POST', body: JSON.stringify({ base_tree: state.commit.tree.sha, tree: additions }) });
  const commit = await github('git/commits', { method: 'POST', body: JSON.stringify({ message: 'Publier des photos depuis l’administration RMJ', tree: tree.sha, parents: [state.ref.object.sha] }) });
  await github(`git/refs/heads/${encodeURIComponent(state.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
  return items;
}

module.exports = { secret, issueSession, hasSession, cookie, sameOrigin, reply, github, branchState, publish };
