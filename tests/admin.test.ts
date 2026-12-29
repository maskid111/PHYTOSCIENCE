import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
// @ts-ignore plain JavaScript, run by Vercel
import { handle, REPO } from '../api/admin.js';

const realFetch = globalThis.fetch;
const sent: { url: string; auth: string }[] = [];
const setUp = (over: Record<string, string> = {}) => {
  Object.assign(process.env, { ADMIN_EMAIL: 'Owner@example.com', ADMIN_PASSWORD: 'a-long-test-password', GITHUB_TOKEN: 'test-key', ...over });
  sent.length = 0;
  globalThis.fetch = (async (url: string, init: any) => { sent.push({ url, auth: init.headers.authorization }); return new Response('{}', { status: 200 }); }) as any;
};
afterEach(() => { globalThis.fetch = realFetch; });
let n = 0;
const call = (route: string, init: any = {}, ip = `visitor-${n++}`) =>
  handle(new Request(`https://shop.test/api/admin?route=${route}`, { ...init, headers: { 'x-real-ip': ip, ...init.headers } })) as Promise<Response>;
const login = (email: string, password: string, ip?: string) => call('login', { method: 'POST', body: JSON.stringify({ email, password }) }, ip);
const cookieOf = (r: Response) => r.headers.get('set-cookie')!.split(';')[0];

test('the right email and password open the panel, and the key stays on the server', async () => {
  setUp();
  const r = await login('owner@example.com ', 'a-long-test-password');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie')!, /HttpOnly; Secure; SameSite=Strict/);
  assert.ok(!(await r.text() + r.headers.get('set-cookie')).includes('test-key'));
  const cookie = cookieOf(r);
  assert.equal((await (await call('session', { headers: { cookie } })).json()).signedIn, true);
  assert.equal((await call(`v3/repos/${REPO}/git/trees/x&recursive=1`, { headers: { cookie } })).status, 200);
  assert.deepEqual(sent.at(-1), { url: `https://api.github.com/repos/${REPO}/git/trees/x?recursive=1`, auth: 'Bearer test-key' });
  process.env.ADMIN_PASSWORD = 'another-long-password';
  assert.equal((await call('v3/user', { headers: { cookie } })).status, 401, 'a new password signs everyone out');
});

test('nobody gets in without the login', async () => {
  setUp();
  const cookie = `__Host-admin=${Date.now() + 1e9}.forged`;
  for (const headers of [{}, { cookie }, { authorization: 'token held-by-the-server' }]) {
    assert.equal((await call('v3/user', { headers })).status, 401);
    assert.equal((await call('graphql', { method: 'POST', body: '{}', headers })).status, 401);
  }
  assert.equal(sent.length, 0);
  for (let i = 0; i < 5; i++) assert.equal((await login('owner@example.com', 'wrong', 'guesser')).status, 401);
  assert.equal((await login('owner@example.com', 'a-long-test-password', 'guesser')).status, 429);
});

test('a signed-in session reaches only this repository, and only from this site', async () => {
  setUp();
  const cookie = cookieOf(await login('owner@example.com', 'a-long-test-password'));
  sent.length = 0;
  for (const path of ['v3/user/repos', 'v3/repos/someone/else', `v3/repos/${REPO}/../../someone/else`, `v3/repos/${REPO}/%252e%252e/x`, `v3/repos/${REPO}-2`])
    assert.equal((await call(path, { headers: { cookie } })).status, 404, path);
  assert.equal((await call('v3/user', { headers: { cookie, 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal(sent.length, 0);
});

test('missing settings are explained', async () => {
  setUp({ GITHUB_TOKEN: '' });
  assert.match((await (await login('a', 'b')).json()).error, /Add GITHUB_TOKEN on Vercel/);
  setUp({ ADMIN_PASSWORD: 'short' });
  assert.match((await (await login('a', 'b')).json()).error, /too short/);
});

test('the panel and its backend use the same repository', () => {
  assert.ok(readFileSync('src/admin/config.ts', 'utf8').includes(`repo: '${REPO}'`));
});
