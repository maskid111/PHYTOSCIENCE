/**
 * The admin panel's backend, run by Vercel.
 *
 *   /api/login, /api/logout, /api/session    email and password sign-in
 *   /api/v3/*, /api/graphql                  the panel's GitHub requests, passed on with the key
 *
 * Settings on Vercel: ADMIN_EMAIL, ADMIN_PASSWORD, GITHUB_TOKEN. The browser never receives the
 * GitHub key. Changing the password or the key signs everyone out.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const REPO = 'maskid111/PHYTOSCIENCE';
export const MIN_PASSWORD = 12;
const DAYS = 7;
const COOKIE = '__Host-admin';
const TRIES = 5;
const LOCK_MS = 15 * 60_000;
/** Wrong passwords per visitor. Kept by each running copy of this function, so it slows guessing rather than ending it. */
const failures = new Map();

const env = () => ({
  email: (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase(),
  password: (process.env.ADMIN_PASSWORD ?? '').trim(),
  token: (process.env.GITHUB_TOKEN ?? '').trim(),
});
const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

const sign = (text) => {
  const { email, password, token } = env();
  return createHmac('sha256', `${email}\n${password}\n${token}`).update(text).digest('base64url');
};
const cookie = (value, seconds) => `${COOKIE}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;

const signedIn = (request) => {
  const { email, password, token } = env();
  if (!email || password.length < MIN_PASSWORD || !token) return false;
  const value = (request.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  const [until, signature = ''] = value.split('.');
  return Number(until) > Date.now() && same(signature, sign(until));
};

const github = (path, init = {}) =>
  fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { 'user-agent': 'phytoscience-admin', authorization: `Bearer ${env().token}`, ...init.headers },
  });

const login = async (request) => {
  const { email, password, token } = env();
  const missing = [!email && 'ADMIN_EMAIL', !password && 'ADMIN_PASSWORD', !token && 'GITHUB_TOKEN'].filter(Boolean);
  if (missing.length) return json(503, { error: `The admin login is not set up yet. Add ${missing.join(', ')} on Vercel, then redeploy.` });
  if (password.length < MIN_PASSWORD) return json(503, { error: `ADMIN_PASSWORD on Vercel is too short. Use at least ${MIN_PASSWORD} characters, then redeploy.` });

  const visitor = request.headers.get('x-real-ip') ?? 'unknown';
  const past = failures.get(visitor);
  if (past && past.until < Date.now()) failures.delete(visitor);
  else if (past?.count >= TRIES) return json(429, { error: 'Too many wrong tries. Wait 15 minutes, then try again.' });

  const body = await request.json().catch(() => null);
  const emailOk = same(String(body?.email ?? '').trim().toLowerCase(), email);
  const passwordOk = same(String(body?.password ?? '').trim(), password);
  if (!emailOk || !passwordOk) {
    failures.set(visitor, { count: (failures.get(visitor)?.count ?? 0) + 1, until: Date.now() + LOCK_MS });
    await new Promise((done) => setTimeout(done, 800));
    return json(401, { error: 'That email or password is not right.' });
  }
  failures.delete(visitor);

  const check = await github(`/repos/${REPO}`).catch(() => null);
  if (!check || check.status >= 500) return json(502, { error: 'GitHub is not answering. Try again in a few minutes.' });
  if (!check.ok) return json(503, { error: 'Your login is right, but the GitHub key on Vercel has expired or is wrong. Make a new one, update GITHUB_TOKEN, then redeploy.' });

  const until = String(Date.now() + DAYS * 86_400_000);
  return json(200, { ok: true }, { 'set-cookie': cookie(`${until}.${sign(until)}`, DAYS * 86_400) });
};

/** Passes one of the panel's requests to GitHub. Only this repository and the key's own profile are reachable. */
const forward = async (request, path, search) => {
  if (!signedIn(request)) return json(401, { message: 'Sign in again.' });
  const repo = `/repos/${REPO}`.toLowerCase();
  const wanted = path.toLowerCase();
  const allowed = path === '/graphql' || path === '/user' || wanted === repo || wanted.startsWith(`${repo}/`);
  if (!allowed || /(^|\/)\.\.?(\/|$)|%2e|\\/i.test(path)) return json(404, { message: 'Not available here.' });
  const headers = {};
  for (const name of ['accept', 'content-type', 'x-github-api-version']) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }
  const answer = await github(path + search, {
    method: request.method,
    headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
  }).catch(() => null);
  if (!answer) return json(502, { message: 'GitHub is not answering.' });
  const back = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
  for (const name of ['content-type', 'link', 'retry-after', 'x-ratelimit-remaining', 'x-ratelimit-reset']) {
    const value = answer.headers.get(name);
    if (value) back[name] = value;
  }
  return new Response(answer.body, { status: answer.status, headers: back });
};

export const handle = async (request) => {
  const url = new URL(request.url);
  // vercel.json sends every /api/ address here, with the original one in "route".
  const route = url.searchParams.get('route') ?? url.pathname.replace(/^\/api\//, '');
  url.searchParams.delete('route');

  // Another website must never be able to use a signed-in visitor's session.
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return json(403, { error: 'Open the admin page and try again.' });

  if (route === 'graphql' && request.method === 'POST') return forward(request, '/graphql', '');
  if (route.startsWith('v3/')) return forward(request, `/${route.slice(3)}`, url.search);
  if (route === 'session') return json(200, { signedIn: signedIn(request) });
  if (route === 'login' && request.method === 'POST') return login(request);
  if (route === 'logout' && request.method === 'POST') return json(200, { ok: true }, { 'set-cookie': cookie('', 0) });
  return json(404, { error: 'Not found' });
};

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
