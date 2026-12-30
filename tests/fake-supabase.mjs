/** A small stand-in for the shop's Supabase project, so tests never touch the real one. Node: node tests/fake-supabase.mjs [port] */
import http from 'node:http';
export const LOGIN = { email: 'owner@example.com', password: 'a-long-test-password' };
export function fakeSupabase(port, { admin = true, ready = true } = {}) {
  const db = { rows: new Map(), files: new Map(), ready, admin };
  const user = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: LOGIN.email };
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })}.${part({ x: 1 })}`;
  const server = http.createServer(async (q, r) => {
    const chunks = []; for await (const c of q) chunks.push(c);
    const raw = Buffer.concat(chunks);
    const url = new URL(q.url, 'http://x');
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const send = (status, body, type = 'application/json') => { r.writeHead(status, { ...cors, 'content-type': type }); r.end(body === undefined ? '' : type === 'application/json' ? JSON.stringify(body) : body); };
    if (q.method === 'OPTIONS') return send(204);
    const mine = q.headers.authorization === `Bearer ${token}`;
    const editor = mine && db.admin;
    const denied = () => send(403, { code: '42501', message: 'new row violates row-level security policy' });
    const p = url.pathname;
    if (p === '/auth/v1/token') {
      const b = JSON.parse(raw);
      if (b.refresh_token !== 'r' && !(b.email === LOGIN.email && b.password === LOGIN.password)) return send(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      return send(200, { access_token: token, token_type: 'bearer', expires_in: 3600, refresh_token: 'r', user });
    }
    if (p.startsWith('/auth/v1/')) return send(200, p.endsWith('logout') ? undefined : user);
    if (p === '/rest/v1/rpc/is_admin') return db.ready ? send(200, editor) : send(404, { code: 'PGRST202', message: 'not found' });
    if (p === '/rest/v1/entries') {
      if (!db.ready) return send(404, { code: 'PGRST205', message: 'no table' });
      const match = ([k, v]) => ![...url.searchParams].some(([c, f]) => f.startsWith('eq.') && String(v[c]) !== f.slice(3));
      if (q.method === 'GET') return send(200, [...db.rows].filter(match).map(([, v]) => v).filter((v) => editor || v.visible || ['products', 'levels'].includes(v.collection)).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)));
      if (!editor) return denied();
      if (q.method === 'DELETE') { for (const e of [...db.rows].filter(match)) db.rows.delete(e[0]); return send(204); }
      if (q.method === 'PATCH') { for (const [, v] of [...db.rows].filter(match)) Object.assign(v, JSON.parse(raw)); return send(204); }
      const rows = [JSON.parse(raw)].flat();
      const merge = (q.headers.prefer ?? '').includes('merge-duplicates');
      if (!merge && rows.some((x) => db.rows.has(`${x.collection}/${x.id}`))) return send(409, { code: '23505', message: 'duplicate key value' });
      for (const x of rows) db.rows.set(`${x.collection}/${x.id}`, { position: 0, visible: true, data: {}, ...db.rows.get(`${x.collection}/${x.id}`), ...x });
      return send(201);
    }
    const file = p.match(/^\/storage\/v1\/object\/(?:public\/)?pictures\/(.+)$/);
    if (file && q.method === 'GET') { const f = db.files.get(file[1]); return f ? send(200, f.body, f.type) : send(404, { message: 'none' }); }
    if (file) {
      if (!editor) return denied();
      // Browsers send the file inside a form. Keep the part between the headers and the closing line.
      const type = q.headers['content-type'] ?? '';
      let body = raw, kind = type;
      if (type.startsWith('multipart')) { const edge = '--' + type.split('boundary=')[1]; const at = raw.lastIndexOf('Content-Type: image/'); const from = raw.indexOf('\r\n\r\n', at) + 4; kind = raw.subarray(at + 14, from - 4).toString().split('\r')[0]; body = raw.subarray(from, raw.indexOf('\r\n' + edge, from)); }
      db.files.set(file[1], { body, type: kind });
      return send(200, { Key: `pictures/${file[1]}`, Id: 'x' });
    }
    if (p.startsWith('/storage/v1/object/pictures') && q.method === 'DELETE') { for (const f of JSON.parse(raw).prefixes) db.files.delete(f); return send(200, []); }
    send(404, { message: `fake: ${q.method} ${p}` });
  }).listen(port);
  return { db, server };
}
if (process.argv[1]?.endsWith('fake-supabase.mjs')) fakeSupabase(Number(process.argv[2] ?? 4599), { ready: false });
