import { DurableObject } from 'cloudflare:workers';

/* Counts the players. Each running game holds one socket open to one small object, so "playing now" is the number of open sockets.
   Only numbers are kept: no ids, no addresses. The game's own files never pass through here. */
const STALE = 200_000, MAXW = 200, IST = 330 * 60_000;
const hourOf = (t) => Math.floor((t + IST) / 3_600_000), dayOf = (t) => Math.floor((t + IST) / 86_400_000);

export class Players extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS days(d INTEGER PRIMARY KEY, players INTEGER NOT NULL DEFAULT 0, fresh INTEGER NOT NULL DEFAULT 0, peak INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS hours(h INTEGER PRIMARY KEY, peak INTEGER NOT NULL) WITHOUT ROWID');
    /* Answered without waking the object, so a quiet player costs next to nothing. */
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('a', 'b'));
  }
  /** Players whose line still answers. A phone that lost its network leaves a dead socket behind for a while. */
  live(now, skip) {
    let n = 0; for (const s of this.ctx.getWebSockets('p')) {
      if (s === skip || s.readyState !== 1) continue; const t = Math.max(this.ctx.getWebSocketAutoResponseTimestamp(s)?.getTime() ?? 0, s.deserializeAttachment() ?? 0);
      if (now - t < STALE) n++; else try { s.close(1001, 'quiet'); } catch { /* already gone */ }
    } return n;
  }
  stats(now, n) {
    const h = hourOf(now), d = dayOf(now), one = (q, ...a) => this.sql.exec(q, ...a).one();
    return JSON.stringify({ now: n, h, d, since: one('SELECT MIN(d) v FROM days').v, total: one('SELECT COALESCE(SUM(fresh),0) v FROM days').v, peak: one('SELECT COALESCE(MAX(peak),0) v FROM days').v,
      hours: this.sql.exec('SELECT h, peak FROM hours WHERE h > ?', h - 24).toArray(), days: this.sql.exec('SELECT d, players, fresh, peak FROM days WHERE d > ?', d - 14).toArray() });
  }
  tell(now, n) { const w = this.ctx.getWebSockets('w'); if (!w.length) return; const m = this.stats(now, n); for (const s of w) try { s.send(m); } catch { /* closing */ } }
  async fetch(req) {
    const u = new URL(req.url), now = Date.now(), [mine, theirs] = Object.values(new WebSocketPair());
    if (u.pathname === '/api/live') {
      if (this.ctx.getWebSockets('w').length >= MAXW) return new Response('Too many viewers', { status: 503 });
      this.ctx.acceptWebSocket(theirs, ['w']); theirs.send(this.stats(now, this.live(now)));
      if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(now + 60_000);
      return new Response(null, { status: 101, webSocket: mine });
    }
    theirs.serializeAttachment(now); this.ctx.acceptWebSocket(theirs, ['p']);
    const n = this.live(now), h = hourOf(now), d = dayOf(now), fresh = u.searchParams.has('new') ? 1 : 0, first = fresh || u.searchParams.has('day') ? 1 : 0;
    const was = this.sql.exec('SELECT peak FROM days WHERE d = ?', d).toArray()[0]?.peak ?? -1, hw = this.sql.exec('SELECT peak FROM hours WHERE h = ?', h).toArray()[0]?.peak ?? -1;
    if (first || n > was) this.sql.exec('INSERT INTO days(d, players, fresh, peak) VALUES(?1, ?2, ?3, ?4) ON CONFLICT(d) DO UPDATE SET players = players + ?2, fresh = fresh + ?3, peak = MAX(peak, ?4)', d, first, fresh, n);
    if (n > hw) { this.sql.exec('INSERT INTO hours(h, peak) VALUES(?1, ?2) ON CONFLICT(h) DO UPDATE SET peak = ?2', h, n); if (hw < 0) this.sql.exec('DELETE FROM hours WHERE h < ?', h - 48); }
    this.tell(now, n); return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage() {}
  webSocketClose(s) { if (this.ctx.getTags(s)[0] === 'p') { const now = Date.now(); this.tell(now, this.live(now, s)); } }
  webSocketError(s) { this.webSocketClose(s); }
  /** Runs once a minute while somebody has the live page open, to drop dead sockets and to turn the hour. */
  async alarm() { if (!this.ctx.getWebSockets('w').length) return; const now = Date.now(); this.tell(now, this.live(now)); await this.ctx.storage.setAlarm(now + 60_000); }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname !== '/api/play' && u.pathname !== '/api/live') return env.ASSETS.fetch(req);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Open /live to see the players', { status: 426 });
    let from = ''; try { from = new URL(req.headers.get('Origin') ?? '').host; } catch { /* none sent */ }
    if (from !== u.host) return new Response('Not from here', { status: 403 });
    return env.PLAYERS.get(env.PLAYERS.idFromName('all')).fetch(req);
  },
};
