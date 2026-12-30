// 노아 서버 : 회원가입과 로그인, 캐릭터 저장, 열 명까지 들어가는 실시간 방
// 비밀번호 그 자체는 서버에 오지 않는다. 폰이 여러 번 갈아 만든 열쇠만 받고, 그것도 소금을 쳐서 다시 갈아 보관한다
import { grantSave, grantRoute, grantReceive, grantBox } from './grant.js'
import { DurableObject } from 'cloudflare:workers'

const CAP = 10, DAY = 864e5, KEEP = 60 * DAY, COOKIE = '__Host-noah'
const ID = /^[a-z0-9_]{4,16}$/, KEY = /^[A-Za-z0-9+/]{43}=$/, CODE = /^[A-HJ-NP-Z2-9]{5}$/, NICK = /^[가-힣A-Za-z0-9]{2,8}$/
const OWNER_ONLY = ['전설', '악마', '운영자', '관리자', '노아', 'gm', 'admin'] // 서버 주인만 쓸 수 있는 닉네임
const enc = new TextEncoder()
const hex = b => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join('')
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)))
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
const same = (a, b) => { const x = enc.encode(a), y = enc.encode(b); return x.length === y.length && crypto.subtle.timingSafeEqual(x, y) }
const json = (o, status = 200, head = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...head } })
const cookie = (v, age) => ({ 'set-cookie': COOKIE + '=' + v + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + age })
const near = { locationHint: 'apac' }
const VER = 96 // 화면(online.js)의 VER 와 같아야 한다. 다르면 새로 고치라고 알려 준다
// 핫타임 : 이 닉네임만 모든 플레이어에게 보낼 수 있다. 닉네임은 겹칠 수 없고 서버가 확인한다
const HOT_BY = ['전설', '악마']
// 아이디 netzose 의 모든 캐릭터도 핫타임을 보낸다. 지급 권한과 같은 기준이라, 나중에 같은 아이디로 가입해도 얻지 못한다
const hotOK = (who, root) => HOT_BY.includes(who.nick) || !!root && root.id === 'netzose' && root.at < Date.UTC(2026, 11, 28)
function cleanHot(g) {
  if (!g || typeof g !== 'object') return null
  const o = { a: {}, h: [30, 60].includes(g.h) ? g.h : 0, o: 0, m: String(g.m || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, ' ').trim().slice(0, 40) }
  for (const k of Object.keys(g.a && typeof g.a === 'object' ? g.a : {}).slice(0, 24)) if (/^[a-z]{2,6}$/.test(k) && Number.isInteger(g.a[k]) && g.a[k] > 0) o.a[k] = Math.min(999999999, g.a[k])
  if (Number.isSafeInteger(g.o) && g.o > Date.now() && g.o < Date.now() + 2 * DAY) o.o = g.o
  return Object.keys(o.a).length || o.h ? o : null
}

// 거친 말은 가린다. 사이에 점이나 숫자를 끼워도 찾는다
const BAD = ['시발', '씨발', '씨팔', '시팔', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새끼', '새끼', '좆', '존나', '졸라', '지랄', '미친년', '미친놈', '썅', '창녀', '걸레년', '니애미', '느금마', '엠창', '보지', '자지', '섹스', 'fuck', 'shit', 'bitch', 'porn'].map(w => new RegExp(Array.from(w).join('[\\s0-9.,*_~^!-]*'), 'gi'))
const clean = t => { t = String(t).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, ' ').replace(/\s+/g, ' ').trim(); t = Array.from(t).slice(0, 80).join(''); for (const r of BAD) t = t.replace(r, '♥♥'); return t }

// ───── 선물 꾸러미와 교환 : 물건은 보내는 사람의 기록에서 빠지는 순간과 같은 때에 서버의 보낼 칸으로 옮겨진다
// 꾸러미마다 번호가 있어 여러 번 와도 한 번만 전하고, 받는 사람의 기록에 들어갔다는 답이 온 뒤에야 지운다
const PID = /^[a-z0-9]{10,26}$/, BOXN = 100, DAYN = 40
const sg = o => { let a = 0xdeadbeef, b = 0x41c6ce57; const t = JSON.stringify(o); for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36) }
// 교환에 올릴 수 있는 재화. 차례는 화면(plus67.py 의 CUR)과 같다
const CUR = ['md', 'tk', 'thr', 'bt', 'rt', 'im', 'mst', 'grd', 'rl', 'bread', 'wood', 'stone', 'jelly', 'wheat', 'egg', 'milk', 'berry', 'honey'], CMX = 999999999
const okCur = a => { if (!a || typeof a !== 'object' || Array.isArray(a)) return false; const k = Object.keys(a); return k.length > 0 && k.every(n => CUR.includes(n) && Number.isInteger(a[n]) && a[n] > 0 && a[n] <= CMX) }
const sgP = p => sg(p.a ? [p.it, p.c, p.a] : [p.it, p.c])
function cleanPo(v) {
  if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !PID.test(v.id)) return null
  const o = { id: v.id, to: typeof v.to === 'string' ? v.to.normalize('NFC').trim().slice(0, 16) : '', m: clean(typeof v.m === 'string' ? v.m : '').slice(0, 40), c: v.c, it: Array.isArray(v.it) ? v.it : [] }
  if (!NICK.test(o.to) || !Number.isInteger(o.c) || o.c < 0 || o.c > (v.tr ? CMX : 1e6) || o.it.length > 6 || !o.it.every(e => e && typeof e === 'object' && !Array.isArray(e)) || JSON.stringify(o.it).length > 3000 || !o.c && !o.it.length && !v.tr) o.bad = 1
  if (v.a != null) { if (v.tr && okCur(v.a)) o.a = v.a; else o.bad = 1 }
  if (v.tr != null) { if (typeof v.tr === 'string' && PID.test(v.tr) && typeof v.want === 'string' && /^[a-z0-9]{1,16}$/.test(v.want)) { o.tr = v.tr; o.want = v.want } else o.bad = 1 }
  return o
}
const ids = l => (Array.isArray(l) ? l : []).filter(v => typeof v === 'string' && PID.test(v)).slice(0, 120)

// ───── 폰·컴퓨터 알림 : 자동 사냥 시간이 다 되면 브라우저 회사의 알림 서버로 신호만 보낸다. 글은 폰의 sw.js 가 띄운다
const PUSH = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\/[\x21-\x7e]{10,600}$/
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
// ───── 계정 하나마다 하나 : 비밀번호 확인, 접속 표, 캐릭터 기록
export class Account extends DurableObject {
  grantReceive(nick, gift) { return grantReceive(this.kv, nick, gift) }
  grantBox(body) { return grantBox(this.kv, body) }
  constructor(ctx, env) { super(ctx, env); this.kv = ctx.storage.kv; this.bad = [] }
  async mark(key, salt) { return sha(salt + '|' + key) }
  async open() { const t = rnd(24), l = (this.kv.get('tokens') || []).filter(o => o.end > Date.now()).slice(-4); l.push({ h: await sha(t), end: Date.now() + KEEP }); this.kv.put('tokens', l); return t }
  async signup(id, key) {
    if (this.kv.get('me')) return { err: 'taken' }
    const salt = rnd(16), hash = await this.mark(key, salt)
    if (this.kv.get('me')) return { err: 'taken' }
    this.kv.put('me', { id, pid: rnd(5), nick: '', at: Date.now(), owner: false }); this.kv.put('pw', { salt, hash })
    return { token: await this.open() }
  }
  own() { const m = this.kv.get('me'); if (m) this.kv.put('me', { ...m, owner: true }) }
  // 비밀번호를 마구 넣어 보는 것을 막는다 : 같은 곳에서 8번, 모두 합쳐 40번 틀리면 10분 쉰다
  slow(ip) { const t = Date.now(); this.bad = this.bad.filter(b => t - b.t < 6e5); return this.bad.length >= 40 || this.bad.filter(b => b.ip === ip).length >= 8 }
  async check(key, ip) {
    if (this.slow(ip)) return 'slow'
    const p = this.kv.get('pw'); if (!p) return 'wrong'
    this.bad.push({ t: Date.now(), ip }) // 확인하는 동안 한꺼번에 넣어 보지 못하게 먼저 적는다
    if (!same(await this.mark(key, p.salt), p.hash)) return 'wrong'
    this.bad = this.bad.filter(b => b.ip !== ip); return ''
  }
  async login(key, ip) { const e = await this.check(key, ip); return e ? { err: e } : { token: await this.open() } }
  // 둘째, 셋째 캐릭터는 본 계정에게 접속 표를 확인받는다
  async who(token) { const m = this.kv.get('me'); if (m && m.main) { const o = await acct(this.env, m.main).who(token); return o ? this.kv.get('me') || null : null } return this.who1(token) }
  async who1(token) { const h = await sha(token), o = (this.kv.get('tokens') || []).find(o => o.end > Date.now() && same(o.h, h)); return o ? this.kv.get('me') || null : null }
  async logout(token) { const h = await sha(token); this.kv.put('tokens', (this.kv.get('tokens') || []).filter(o => o.h !== h)) }
  // ── 캐릭터 셋 : 본 계정이 어느 자리가 만들어졌는지(chars)와 마지막에 고른 자리(slot)를 적어 둔다
  slots() { return [1, ...(this.kv.get('chars') || [])] }
  async pick(token, c) { if (!await this.who1(token)) return 0; const l = this.slots(), n = c || this.kv.get('slot') || 1; return l.includes(n) ? n : 1 }
  async choose(token, c) {
    const me = await this.who1(token); if (!me) return { err: 'login' }; if (!me.nick) return { err: 'first' }
    const l = this.kv.get('chars') || []; let made = 0
    if (c !== 1 && !l.includes(c)) { await acct(this.env, me.id + '#' + c).born(me.id, c); const q = this.kv.get('chars') || []; if (!q.includes(c)) this.kv.put('chars', [...q, c].sort()); made = 1 }
    this.kv.put('slot', c); return { ok: 1, c, made }
  }
  born(main, c) { if (!this.kv.get('me')) this.kv.put('me', { id: main + '#' + c, pid: rnd(5), nick: '', at: Date.now(), owner: false, main, c }) }
  async cards(token) { const me = await this.who1(token); if (!me) return null; const l = this.slots(); return { c: this.kv.get('slot') || 1, l: await Promise.all(l.map(async n => ({ c: n, ...(n === 1 ? this.card() : await acct(this.env, me.id + '#' + n).card()) }))) } }
  card() { const m = this.kv.get('me') || {}, r = { nick: m.nick || '' }; try { const d = JSON.parse(this.kv.get('save')?.data || '{}'), n = v => Number.isFinite(v) ? v : 0; r.lv = n(d.lv); r.job = d.job === 3 ? 4 : d.job === 2 ? 3 : d.job ? d.sub === 2 ? 2 : 1 : 0; r.gr = n(d.gr); r.tl = n(d.tl); r.f = n(d.look?.[0]); r.b = n(d.look?.[1]) } catch (e) {} return r }
  async drop() { const m = this.kv.get('me'); await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); return m ? m.nick : '' }
  // 마지막에 연 화면만 기록할 수 있다. 두 폰이 서로의 기록을 덮어쓰지 않는다
  async load(token) { const me = await this.who(token); if (!me) return null; const prev = this.kv.get('sid') || '', sid = rnd(8); this.kv.put('sid', sid); const s = this.kv.get('save'); return { me, sid, prev, rev: s ? s.rev : 0, save: s ? s.data : null, in: this.inbox() } }
  async save(token, sid, rev, data, x) {
    const me = await this.who(token); if (!me) return { err: 'login' }
    if (this.kv.get('sid') !== sid) return { err: 'moved' }
    const s = this.kv.get('save'); if (rev !== (s ? s.rev : 0) + 1) return { err: 'rev', rev: s ? s.rev : 0 }
    data = grantSave(this.kv, data)
    this.kv.put('save', { rev, data, at: Date.now() }); return { ok: 1, rev, born: me.at, gc: this.kv.get('grant:count') || 0, ...this.parcels(me, x) }
  }
  // 기록과 함께 온 꾸러미 : 기록을 적은 바로 그 순간에 보낼 칸(out)으로 옮기고, 받았다는 것은 받은 칸(in)에서 지운다
  parcels(me, x) {
    const r = {}, kv = this.kv; if (!x) { const l = this.inbox(); return l.length ? { in: l } : r }
    if (x.po && x.po.length) {
      const seen = kv.get('sent') || [], out = kv.get('out') || [], day = Math.floor(Date.now() / DAY), pd = kv.get('pd') || { d: 0, n: 0 }; if (pd.d !== day) { pd.d = day; pd.n = 0 } r.sent = []; r.back = []
      for (const p of x.po) {
        if (seen.includes(p.id)) { r.sent.push(p.id); continue }
        const why = p.bad ? 'bad' : !p.u ? 'none' : p.u === me.id ? 'self' : !p.tr && pd.n >= DAYN ? 'many' : out.length >= 60 ? 'busy' : ''; if (why) { r.back.push([p.id, why]); continue }
        if (!p.tr) pd.n++; seen.push(p.id); r.sent.push(p.id); out.push({ id: p.id, u: p.u, fu: me.id, f: me.nick, fp: me.pid, m: p.m, it: p.it, c: p.c, ...(p.a ? { a: p.a } : {}), at: Date.now(), ...(p.tr ? { tr: p.tr, want: p.want } : {}) })
      }
      if (r.sent.length) { kv.put('sent', seen.slice(-400)); kv.put('out', out); kv.put('pd', pd) }
    }
    if (x.ack && x.ack.length || x.rej && x.rej.length) {
      const l = kv.get('in') || [], a = new Set(x.ack || []), j = new Set(x.rej || []), left = l.filter(p => !a.has(p.id) && !j.has(p.id))
      if (left.length !== l.length) { const out = kv.get('out') || [], n = out.length; for (const p of l) if (j.has(p.id) && !p.b && !p.tr) out.push({ id: p.id + 'b', u: p.fu, fu: me.id, f: me.nick, fp: me.pid, m: '', it: p.it, c: p.c, at: Date.now(), b: 2 }); if (out.length !== n) kv.put('out', out); kv.put('in', left) }
    }
    if ((kv.get('out') || []).length) this.ctx.waitUntil(this.flush())
    const l = this.inbox(); if (l.length) r.in = l; return r
  }
  inbox() { return (this.kv.get('in') || []).map(({ fu, ...p }) => p) } // 보낸 사람의 아이디는 알려 주지 않는다. 닉네임만
  async mail(token) { const me = await this.who(token); return me ? { me, in: this.inbox(), gc: this.kv.get('grant:count') || 0 } : null }
  // 다른 계정(또는 교환을 맞춰 주는 곳)이 꾸러미를 넣는다. 같은 번호는 한 번만 받는다
  take(p) {
    if (!this.kv.get('me')) return 'none'; const l = this.kv.get('in') || [], got = this.kv.get('got') || []
    if (got.includes(p.id)) return 'ok'; if (l.length >= BOXN && !p.b && !p.tr) return 'full'
    const { u, want, ...q } = p; got.push(p.id); l.push(q); this.kv.put('got', got.slice(-600)); this.kv.put('in', l); return 'ok'
  }
  // 보낼 칸을 비운다. 전하지 못한 것은 알람이 다시 해 본다
  async flush() {
    if (this.fl) return; this.fl = 1
    try {
      for (const p of this.kv.get('out') || []) {
        let r; try { r = p.tr ? await hub(this.env).offer(p) : await acct(this.env, p.u).take(p) } catch (e) { console.error('parcel', String(e)); continue }
        if (r === 'full' || r === 'none') { if (p.b) { if (r === 'full') continue } else this.take({ ...p, id: p.id + 'b', m: '', b: r === 'full' ? 3 : 4 }) }
        this.kv.put('out', (this.kv.get('out') || []).filter(q => q.id !== p.id))
      }
    } finally { this.fl = 0 }
    if ((this.kv.get('out') || []).length) await this.ctx.storage.setAlarm(Date.now() + 15e3)
  }
  async alarm() { if (!this.kv.get('me')) return; await this.flush(); const b = this.kv.get('bell'); if (!b) return; if (b.at <= Date.now() + 2e3) { this.kv.delete('bell'); await hub(this.env).ring(b.ep) } else await this.wakeBy(b.at) }
  async wakeBy(t) { const a = await this.ctx.storage.getAlarm(); if (a == null || a > t) await this.ctx.storage.setAlarm(t) }
  async bell(token, ep, sec) { if (!await this.who(token)) return 'login'; if (!sec) { this.kv.delete('bell'); return '' } const at = Date.now() + sec * 1e3; this.kv.put('bell', { ep, at }); await this.wakeBy(at); return '' }
  // 음성 중계 열쇠는 로그인한 사람에게만, 10분에 스무 번까지 준다
  async ice(token) { const me = await this.who(token); if (!me || !me.nick) return 'login'; const t = Date.now(); this.iced = (this.iced || []).filter(v => t - v < 6e5); if (this.iced.length >= 20) return 'slow'; this.iced.push(t); return '' }
  setNick(nick) { const m = this.kv.get('me'); if (!m) return; this.kv.put('me', { ...m, nick }) }
  async setKey(token, old, key, ip) {
    if (!await this.who(token)) return { err: 'login' }
    const e = await this.check(old, ip); if (e) return { err: e }
    const salt = rnd(16), hash = await this.mark(key, salt); this.kv.put('pw', { salt, hash }); this.kv.put('tokens', []); return { token: await this.open() }
  }
  async wipe(token, key, ip) { const me = await this.who(token); if (!me) return { err: 'login' }; if (me.owner) return { err: 'owner' }; const e = await this.check(key, ip); if (e) return { err: e }; const names = [[me.nick, me.id]]; for (const n of this.kv.get('chars') || []) { const id = me.id + '#' + n; names.push([await acct(this.env, id).drop(), id]) } await this.ctx.storage.deleteAll(); return { ok: 1, names } }
}

// ───── 모두가 함께 보는 것 : 닉네임(겹치지 않게), 열린 방 목록, 서버 주인
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.ips = new Map()
    this.sql.exec('CREATE TABLE IF NOT EXISTS names(k TEXT PRIMARY KEY, id TEXT NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS rooms(c TEXT PRIMARY KEY, k INTEGER NOT NULL, n TEXT NOT NULL, at INTEGER NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS hots(q INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, n TEXT NOT NULL, d TEXT NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS trades(t TEXT NOT NULL, u TEXT NOT NULL, d TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(t,u))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY, u TEXT NOT NULL, d TEXT NOT NULL)')
    this.sql.exec('CREATE TABLE IF NOT EXISTS tdone(id TEXT PRIMARY KEY, at INTEGER NOT NULL)')
  }
  find(l) { return l.map(n => { const r = this.sql.exec('SELECT id FROM names WHERE k=?', String(n).toLowerCase()).toArray()[0]; return r ? r.id : '' }) }
  // ── 교환 : 두 사람이 낸 물건을 여기서 붙들고 있다가, 서로 본 것과 똑같으면 바꿔 주고 아니면 그대로 돌려준다
  async offer(p) {
    const t = Date.now(); if (this.sql.exec('SELECT id FROM tdone WHERE id=?', p.id).toArray().length) return 'ok'
    if (this.sql.exec('SELECT u FROM trades WHERE t=? AND u=?', p.tr, p.fu).toArray().length) { this.send(p, p.fu, 1); this.sql.exec('INSERT OR REPLACE INTO tdone(id,at) VALUES(?,?)', p.id, t); await this.post(); return 'ok' }
    this.sql.exec('INSERT INTO trades(t,u,d,at) VALUES(?,?,?,?)', p.tr, p.fu, JSON.stringify(p), t); this.sql.exec('INSERT OR REPLACE INTO tdone(id,at) VALUES(?,?)', p.id, t); this.sql.exec('DELETE FROM tdone WHERE at<?', t - 3 * DAY)
    const l = this.sql.exec('SELECT d FROM trades WHERE t=?', p.tr).toArray().map(r => JSON.parse(r.d))
    if (l.length > 1) { const [a, b] = l, ok = l.length === 2 && a.u === b.fu && b.u === a.fu && a.want === sgP(b) && b.want === sgP(a); for (const q of l) this.send(q, ok ? q.u : q.fu, ok ? 0 : 1); this.sql.exec('DELETE FROM trades WHERE t=?', p.tr) }
    await this.post(); if (await this.ctx.storage.getAlarm() == null && this.sql.exec('SELECT count(*) AS n FROM trades').one().n) await this.ctx.storage.setAlarm(t + 5e4); return 'ok'
  }
  send(p, u, back) { const { want, u: _, ...q } = p; this.sql.exec('INSERT OR REPLACE INTO posts(id,u,d) VALUES(?,?,?)', p.id + (back ? 'b' : 't'), u, JSON.stringify({ ...q, id: p.id + (back ? 'b' : 't'), ...(back ? { b: 1 } : {}) })) }
  // 알림을 보낼 때 쓰는 서명 열쇠. 처음 한 번 만들어 이 안에만 둔다
  async pushKey() { let k = this.ctx.storage.kv.get('push'); if (!k) { const g = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); k = { j: await crypto.subtle.exportKey('jwk', g.privateKey), p: b64u(await crypto.subtle.exportKey('raw', g.publicKey)) }; const o = this.ctx.storage.kv.get('push'); if (o) k = o; else this.ctx.storage.kv.put('push', k) } return k }
  async pushPub() { return (await this.pushKey()).p }
  async ring(ep) { try { const k = await this.pushKey(), key = await crypto.subtle.importKey('jwk', k.j, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), t = b64u(enc.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + b64u(enc.encode(JSON.stringify({ aud: new URL(ep).origin, exp: Math.floor(Date.now() / 1e3) + 36e3, sub: 'https://noah.net-zose.workers.dev' }))), g = b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(t))); const r = await fetch(ep, { method: 'POST', headers: { ttl: '3600', urgency: 'high', authorization: 'vapid t=' + t + '.' + g + ', k=' + k.p } }); if (!r.ok) console.warn('push', r.status) } catch (e) { console.warn('push', String(e)) } }
  async post() { for (const r of this.sql.exec('SELECT id,u,d FROM posts LIMIT 40').toArray()) try { await acct(this.env, r.u).take(JSON.parse(r.d)); this.sql.exec('DELETE FROM posts WHERE id=?', r.id) } catch (e) { console.error('post', String(e)) } if (this.sql.exec('SELECT count(*) AS n FROM posts').one().n) await this.ctx.storage.setAlarm(Date.now() + 1e4) }
  async alarm() {
    const t = Date.now(); for (const r of this.sql.exec('SELECT t,u,d FROM trades WHERE at<?', t - 45e3).toArray()) { this.send(JSON.parse(r.d), r.u, 1); this.sql.exec('DELETE FROM trades WHERE t=? AND u=?', r.t, r.u) }
    await this.post(); if (this.sql.exec('SELECT count(*) AS n FROM trades').one().n && await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(t + 2e4)
  }
  // 한 곳에서 한 시간에 계정을 서른 개까지만 만든다
  mayJoin(ip) { const t = Date.now(); if (this.ips.size > 5000) this.ips.clear(); const l = (this.ips.get(ip) || []).filter(v => t - v < 36e5); if (l.length >= 30) return false; l.push(t); this.ips.set(ip, l); return true }
  // 가장 먼저 가입한 사람이 서버 주인이다
  first(id) { if (this.ctx.storage.kv.get('owner')) return false; this.ctx.storage.kv.put('owner', id); return true }
  isOwner(id) { return this.ctx.storage.kv.get('owner') === id }
  claim(nick, id, old) {
    const k = nick.toLowerCase(), r = this.sql.exec('SELECT id FROM names WHERE k=?', k).toArray()[0]; if (r && r.id !== id) return 'taken'
    if (!r && OWNER_ONLY.includes(k) && !this.isOwner(id)) return 'reserved'
    if (old) this.sql.exec('DELETE FROM names WHERE k=? AND id=?', old.toLowerCase(), id)
    this.sql.exec('INSERT OR REPLACE INTO names(k,id) VALUES(?,?)', k, id); return ''
  }
  free(nick, id) { this.sql.exec('DELETE FROM names WHERE k=? AND id=?', nick.toLowerCase(), id) }
  // 모두에게 주는 핫타임. 7일 동안 두고, 그 전에 가입한 사람이 들어오면 한 번씩 받는다
  hotAdd(n, d) {
    const t = Date.now(), r = this.sql.exec('SELECT count(*) AS n, max(at) AS last FROM hots WHERE at>?', t - DAY).one(); if (r.n >= 1000) return { err: 'many' }; if (r.last && t - r.last < 4000) return { err: 'fast' }
    this.sql.exec('DELETE FROM hots WHERE at<?', t - 8 * DAY); return { q: this.sql.exec('INSERT INTO hots(at,n,d) VALUES(?,?,?) RETURNING q', t, n, d).one().q }
  }
  hots(q) { return this.sql.exec('SELECT q,at,n,d FROM hots WHERE q>? AND at>? ORDER BY q LIMIT 200', q, Date.now() - 7 * DAY).toArray() }
  people() { return this.sql.exec('SELECT count(*) AS n FROM names').one().n }
  room(c, k, n) { if (k > 0) this.sql.exec('INSERT OR REPLACE INTO rooms(c,k,n,at) VALUES(?,?,?,?)', c, k, n, Date.now()); else this.sql.exec('DELETE FROM rooms WHERE c=?', c) }
  // 음성으로 한 달에 쓴 양(바이트)을 어림한다. 무료 1,000GB 를 넘기 전에 멈춘다
  voice(n) { const k = 'vo:' + new Date().toISOString().slice(0, 7), v = (this.ctx.storage.kv.get(k) || 0) + n; if (n) this.ctx.storage.kv.put(k, v); return v < 85e10 }
  rooms() { return this.sql.exec('SELECT c,k,n FROM rooms WHERE at>? ORDER BY k>=? , k DESC, at LIMIT 20', Date.now() - 2e5, CAP).toArray() }
}

// ───── 방 하나마다 하나 : 들어온 사람의 소식을 나머지에게 그대로 전한다. 이름은 서버가 아는 것만 쓴다
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); this.talk = []; ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')) }
  all() { const l = []; for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a && w.readyState === 1) l.push([w, a]) } return l.sort((a, b) => a[1].t - b[1].t) }
  tell() { const l = this.all(), s = 'l' + JSON.stringify(l.map(([, a]) => [a.p, a.n, a.u, a.t, a.v ? 1 : 0])); for (const [w] of l) try { w.send(s) } catch (e) {} }
  async report() { const l = this.all(), c = this.ctx.storage.kv.get('c'); if (c && this.ctx.storage.kv.get('o') && this.said !== (this.said = l.length + '|' + (l[0]?.[1].n || '') + '|' + Math.floor(Date.now() / 9e4))) await this.env.HUB.get(this.env.HUB.idFromName('hub'), near).room(c, l.length, l[0]?.[1].n || '') }
  async fetch(req) {
    const h = req.headers, [client, ws] = Object.values(new WebSocketPair()), u = h.get('x-u'), kv = this.ctx.storage.kv
    this.sweep(); const l = this.all(), mine = l.filter(([, a]) => a.u === u)
    // 같은 계정이 다시 들어오면 예전 연결을 끊고 자리를 이어받는다
    for (const [w] of mine) { w.serializeAttachment(null); try { w.close(4002, 'moved') } catch (e) {} }
    if (l.length - mine.length >= CAP) { ws.accept(); ws.close(4001, 'full'); return new Response(null, { status: 101, webSocket: client }) }
    if (l.length === mine.length && !mine.length) { kv.put('c', h.get('x-c')); kv.put('o', h.get('x-o') === '1') }
    const a = { p: rnd(4), n: decodeURIComponent(h.get('x-n')), u, t: mine.length ? mine[0][1].t : Date.now(), t0: Date.now() }
    this.ctx.acceptWebSocket(ws); ws.serializeAttachment(a); ws.send('h' + JSON.stringify({ p: a.p, o: kv.get('o') ? 1 : 0 })); this.tell(); { const t = Date.now(), old = this.talk.filter(m => t - m[4] < 6e5); if (old.length) ws.send('C' + JSON.stringify(old)) }
    if (await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(Date.now() + 4e4)
    this.ctx.waitUntil(this.report()); return new Response(null, { status: 101, webSocket: client })
  }
  webSocketMessage(ws, m) {
    if (typeof m !== 'string' || m.length > 9000) return
    const a = ws.deserializeAttachment(), k = m[0]; if (!a || k === 'e' && m.length > 4600) return
    const t = Date.now(), r = this.rate.get(a.p) || { n: 90, c: 5, t }; r.n = Math.min(90, r.n + (t - r.t) * .045); r.c = Math.min(5, r.c + (t - r.t) * .0008); r.t = t; this.rate.set(a.p, r); if (r.n < 1) return; r.n--
    if (k === 'e') { const s = 'e' + a.p + m.slice(1); for (const w of this.ctx.getWebSockets()) if (w !== ws && w.readyState === 1) try { w.send(s) } catch (e) {} return }
    // 채팅 : 보낸 사람 이름은 서버가 붙인다. 5개를 한꺼번에 보내면 잠깐 쉬어야 한다
    if (k === 'c') { const s = clean(m.slice(1, 400)); if (!s) return; if (r.c < 1) return ws.send('n' + '조금 천천히 보내 주세요.'); r.c--; const o = [a.p, a.n, a.u, s, t]; this.talk.push(o); if (this.talk.length > 30) this.talk.shift(); const d = 'c' + JSON.stringify(o); for (const [w] of this.all()) try { w.send(d) } catch (e) {} return }
    // 음성에 들어오고 나감
    if (k === 'v') { const v = m[1] === '1' ? 1 : 0; if (a.v !== v) { ws.serializeAttachment({ ...a, v }); this.tell() } return }
    // 음성 연결에 필요한 말은 그 사람에게만 전한다. 둘 다 음성에 들어와 있어야 한다
    if (k === 't' && a.v) { const to = m.slice(1, 9); for (const [w, b] of this.all()) if (b.p === to && b.v) try { w.send('t' + a.p + m.slice(9)) } catch (e) {} }
  }
  async gone(ws) { const a = ws.deserializeAttachment(); if (a) { this.rate.delete(a.p); ws.serializeAttachment(null) } this.tell(); await this.report() }
  async webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code) } catch (e) {} await this.gone(ws) }
  async webSocketError(ws) { await this.gone(ws) }
  // 터널에 들어가거나 화면이 꺼져 소식이 끊긴 사람을 정리한다
  sweep() { const t = Date.now(); let n = 0; for (const [w, a] of this.all()) { const at = Math.max(a.t0 || a.t, +(this.ctx.getWebSocketAutoResponseTimestamp(w) || 0)); if (t - at > 5e4) { w.serializeAttachment(null); try { w.close(4000, 'quiet') } catch (e) {} n++ } } return n }
  async alarm() { if (this.sweep()) this.tell(); await this.report(); { const n = this.all().filter(([, a]) => a.v).length; if (n > 1) await this.env.HUB.get(this.env.HUB.idFromName('hub'), near).voice(n * (n - 1) * 40 * 6000) } if (this.all().length) await this.ctx.storage.setAlarm(Date.now() + 4e4); else await this.ctx.storage.deleteAll() }
}

const acct = (env, id) => env.ACCOUNT.get(env.ACCOUNT.idFromName('u:' + id), near), hub = env => env.HUB.get(env.HUB.idFromName('hub'), near)
const CHARS = 3, charNo = v => v === '0' ? 0 : v === '2' ? 2 : v === '3' ? 3 : 1, charId = (id, c) => c > 1 ? id + '#' + c : id
function session(req) { const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)__Host-noah=([a-z0-9_]{4,16})\.([0-9a-f]{48})(?:;|$)/); return m ? { id: m[1], token: m[2] } : null }

// 저장할 때마다 새 핫타임이 있는지 함께 알려 준다. 서버에 자주 묻지 않게 8초 동안은 기억한 것을 쓴다
let hotAt = 0, hotL = []
const hotFor = (l, q, born) => l.filter(r => r.q > q && r.at > born).map(r => ({ q: r.q, at: r.at, ...JSON.parse(r.d) }))
async function hotNow(env) { if (Date.now() - hotAt > 8000) { hotAt = Date.now(); hotL = await hub(env).hots(0) } return hotL }

// 폰에서 난 게임 오류 : 오류 글만 서버 기록에 남긴다. 한 곳에서 1분에 다섯 개, 모두 합쳐 예순 개까지
let erAt = 0, erC = new Map()
const erN = ip => { const t = Date.now(); if (t - erAt > 6e4) { erAt = t; erC = new Map() } const n = (erC.get(ip) || 0) + 1, a = (erC.get('') || 0) + 1; erC.set(ip, n).set('', a); return n <= 5 && a <= 60 }
const line = (t, n) => String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069]/g, ' ').slice(0, n)

async function api(req, env, url) {
  const p = url.pathname, me = session(req), ip = req.headers.get('cf-connecting-ip') || 'local'
  // x-char : 화면이 지금 쓰는 캐릭터 자리(1~3). 0 은 마지막에 고른 자리, 없으면 첫째
  let ch = charNo(req.headers.get('x-char')); const main = me && acct(env, me.id); let mine = me && acct(env, charId(me.id, ch))
  if (req.method === 'GET') {
    if (p === '/api/me') { if (!me) return json({ in: 0 }); if (ch !== 1 || req.headers.get('x-char') === '0') { ch = await main.pick(me.token, ch); if (!ch) return json({ in: 0 }, 200, cookie('', 0)); mine = acct(env, charId(me.id, ch)) } const r = await mine.load(me.token); return r ? json({ in: 1, hb: hotOK(r.me, r.me.main ? await main.who(me.token) : r.me) ? 1 : 0, c: ch, id: me.id, pid: r.me.pid, nick: r.me.nick, owner: r.me.owner, sid: r.sid, prev: r.prev, rev: r.rev, save: r.save, in: r.in, v: VER, hot: hotFor(await hub(env).hots(0), 0, r.me.at) }) : json({ in: 0 }, 200, cookie('', 0)) }
    if (p === '/api/hot') { const w = me && await mine.mail(me.token); return w ? json({ v: VER, in: w.in, gc: w.gc, hot: hotFor(await hub(env).hots(Math.max(0, +url.searchParams.get('q') || 0)), 0, w.me.at) }) : json({ err: 'login' }, 401) }
    if (p === '/api/chars') { const r = me && await main.cards(me.token); return r ? json({ ...r, max: CHARS }) : json({ err: 'login' }, 401) }
    if (p === '/api/find') { const n = (url.searchParams.get('n') || '').normalize('NFC').trim(); if (!me || !await main.who(me.token)) return json({ err: 'login' }, 401); return json({ ok: NICK.test(n) && (await hub(env).find([n]))[0] ? 1 : 0 }) }
    if (p === '/api/bell') return me ? json({ k: await hub(env).pushPub() }) : json({ err: 'login' }, 401)
    if (p === '/api/rooms') return me ? json({ l: await hub(env).rooms() }) : json({ err: 'login' }, 401)
    if (p === '/api/ice') {
      if (!me) return json({ err: 'login' }, 401); const e = await mine.ice(me.token); if (e) return json({ err: e }, e === 'slow' ? 429 : 401)
      if (!env.TURN_ID || !env.TURN_KEY) return json(env.DEV === '1' ? { servers: [], relay: 0 } : { err: 'off' })
      if (!await hub(env).voice(0)) return json({ err: 'full' })
      const r = await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/' + env.TURN_ID + '/credentials/generate-ice-servers', { method: 'POST', headers: { authorization: 'Bearer ' + env.TURN_KEY, 'content-type': 'application/json' }, body: '{"ttl":7200}' })
      if (!r.ok) { console.error('turn', r.status); return json({ err: 'off' }) } const j = await r.json(); return json({ servers: [].concat(j.iceServers || []).map(v => ({ ...v, urls: [].concat(v.urls).filter(u => !/:53(\?|$)/.test(u)) })), relay: 1 }) // 53번 문은 브라우저가 막는다
    }
    return json({ err: 'none' }, 404)
  }
  if (req.method !== 'POST') return json({ err: 'none' }, 405)
  if (req.headers.get('origin') !== url.origin) return json({ err: 'origin' }, 403) // 다른 사이트가 대신 누르지 못하게
  if (+(req.headers.get('content-length') || 0) > 4e5) return json({ err: 'big' }, 413)
  let b; try { b = await req.json() } catch (e) { return json({ err: 'bad' }, 400) } if (!b || typeof b !== 'object') return json({ err: 'bad' }, 400)
  if (p === '/api/signup') {
    if (!ID.test(b.id) || !KEY.test(b.key)) return json({ err: 'bad' }, 400)
    if (!await hub(env).mayJoin(ip)) return json({ err: 'slow' }, 429)
    const a = acct(env, b.id), r = await a.signup(b.id, b.key); if (r.err) return json(r, 409)
    if (await hub(env).first(b.id)) await a.own()
    return json({ ok: 1 }, 200, cookie(b.id + '.' + r.token, KEEP / 1e3))
  }
  if (p === '/api/login') { if (!ID.test(b.id) || !KEY.test(b.key)) return json({ err: 'wrong' }, 401); const r = await acct(env, b.id).login(b.key, ip); return r.err ? json(r, r.err === 'slow' ? 429 : 401) : json({ ok: 1 }, 200, cookie(b.id + '.' + r.token, KEEP / 1e3)) }
  if (!me) return json({ err: 'login' }, 401)
  const a = mine
  if (p === '/api/save') { if (typeof b.data !== 'string' || b.data.length > 3e5 || !Number.isInteger(b.rev) || typeof b.sid !== 'string' || !b.data.startsWith('{')) return json({ err: 'bad' }, 400)
    let x = null; if (b.po || b.ack || b.rej) { const po = (Array.isArray(b.po) ? b.po : []).slice(0, 12).map(cleanPo).filter(Boolean); if (po.length) { const l = await hub(env).find(po.map(v => v.to)); po.forEach((v, i) => { v.u = l[i] }) } x = { po, ack: ids(b.ack), rej: ids(b.rej) } }
    const r = await a.save(me.token, b.sid, b.rev, b.data, x); if (r.ok) { r.v = VER; const h = hotFor(await hotNow(env), Number.isInteger(b.hq) ? b.hq : 1e15, r.born); if (h.length) r.hot = h; delete r.born } return json(r, r.err === 'login' ? 401 : r.err ? 409 : 200) }
  if (p === '/api/bell') { const n = Number.isInteger(b.s) ? Math.max(0, Math.min(18000, b.s)) : 0; if (n && (typeof b.ep !== 'string' || !PUSH.test(b.ep))) return json({ err: 'bad' }, 400); const e = await a.bell(me.token, b.ep, n); return e ? json({ err: e }, 401) : json({ ok: 1 }) }
  if (p === '/api/logout') { await main.logout(me.token); return json({ ok: 1 }, 200, cookie('', 0)) }
  const who = await a.who(me.token); if (!who) return json({ err: 'login' }, 401, cookie('', 0))
  if (p === '/api/char') { if (![1, 2, 3].includes(b.c)) return json({ err: 'bad' }, 400); const r = await main.choose(me.token, b.c); return json(r, r.err ? 400 : 200) }
  if (p === '/api/grant') {
    // 둘째, 셋째 캐릭터로 들어와도 같은 계정이면 지급할 수 있다. 권한은 본 계정으로 확인한다
    const root = who.main ? await main.who(me.token) : who; if (!root) return json({ err: 'login' }, 401)
    const r = await grantRoute(root, b, a, async n => (await hub(env).find([n]))[0], id => acct(env, id))
    return json(r, r.err === 'forbidden' ? 403 : r.err ? 400 : 200)
  }
  if (p === '/api/err') { if (erN(ip)) console.error('client', JSON.stringify({ v: +b.v || 0, z: line(b.z, 12), m: line(b.m, 200), s: line(b.s, 500), ua: line(req.headers.get('user-agent'), 160) })); return json({ ok: 1 }) }
  if (p === '/api/nick') { const n = typeof b.nick === 'string' ? b.nick.normalize('NFC').trim() : ''; if (!NICK.test(n)) return json({ err: 'bad' }, 400); const e = await hub(env).claim(n, who.id, who.nick); if (e) return json({ err: e }, 409); await a.setNick(n); return json({ ok: 1, nick: n }) }
  if (p === '/api/hot') {
    if (!hotOK(who, who.main ? await main.who(me.token) : who)) return json({ err: 'no' }, 403); const g = cleanHot(b.g); if (!g) return json({ err: 'bad' }, 400)
    const r = await hub(env).hotAdd(who.nick, JSON.stringify(g)); hotAt = 0; return r.err ? json(r, 429) : json({ ok: 1, q: r.q, n: await hub(env).people() })
  }
  if (p === '/api/password') { if (!KEY.test(b.key) || !KEY.test(b.old)) return json({ err: 'bad' }, 400); const r = await main.setKey(me.token, b.old, b.key, ip); return r.err ? json(r, r.err === 'slow' ? 429 : 401) : json({ ok: 1 }, 200, cookie(me.id + '.' + r.token, KEEP / 1e3)) }
  if (p === '/api/delete') { if (!KEY.test(b.key)) return json({ err: 'bad' }, 400); const r = await main.wipe(me.token, b.key, ip); if (r.err) return json(r, r.err === 'slow' ? 429 : 401); for (const [n, id] of r.names) if (n) await hub(env).free(n, id); return json({ ok: 1 }, 200, cookie('', 0)) }
  return json({ err: 'none' }, 404)
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, env, url)
      const m = url.pathname.match(/^\/ws\/([A-Z0-9]{5})$/)
      if (m && req.headers.get('upgrade') === 'websocket') {
        if (!CODE.test(m[1]) || req.headers.get('origin') !== url.origin) return new Response('no', { status: 403 })
        const s = session(req), who = s && await acct(env, charId(s.id, charNo(url.searchParams.get('c')) || 1)).who(s.token); if (!who || !who.nick) return new Response('login', { status: 401 })
        const h = new Headers({ upgrade: 'websocket', 'x-u': who.pid, 'x-n': encodeURIComponent(who.nick), 'x-c': m[1], 'x-o': url.searchParams.get('o') === '1' ? '1' : '0' })
        return env.ROOM.get(env.ROOM.idFromName('r:' + m[1]), near).fetch('https://room/', { headers: h })
      }
    } catch (e) { console.error(e && e.stack || e); return json({ err: 'server' }, 500) }
    return env.ASSETS.fetch(req)
  }
}
