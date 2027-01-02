// Everything that is remembered. SQLite here; the same tables fit Cloudflare D1.
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DAY = 864e5, hash = (text) => createHash("sha256").update(text).digest("hex");
export const fresh = (length = 10) => { const letters = "abcdefghjkmnpqrstuvwxyz23456789"; return [...randomBytes(length)].map((value) => letters[value % letters.length]).join(""); };
export function openStore(file) {
  mkdirSync(file.replace(/\/[^/]*$/, ""), { recursive: true });
  const db = new DatabaseSync(file), cached = new Map(), sql = (text) => { if (!cached.has(text)) cached.set(text, db.prepare(text)); return cached.get(text); };
  db.exec("PRAGMA journal_mode = WAL"); db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const columns = db.prepare("PRAGMA table_info(made)").all().map(({ name }) => name); for (const [name, type] of [["began", "INTEGER"], ["photo", "INTEGER"], ["front", "INTEGER"], ["gave_way", "TEXT"]]) if (!columns.includes(name)) db.exec(`ALTER TABLE made ADD COLUMN ${name} ${type}`);
  const CARD = "SELECT made.*, people.handle, people.name, people.picture, (SELECT COUNT(*) FROM likes WHERE likes.made = made.id) AS likes, EXISTS (SELECT 1 FROM likes WHERE likes.made = made.id AND likes.person = ?) AS liked FROM made JOIN people ON people.id = made.person";
  const card = (row) => row && { id: row.id, wish: row.wish, place: row.place, label: row.label, mode: row.mode, lat: row.lat, lon: row.lon, reach: row.reach, rings: JSON.parse(row.rings), state: row.state, asked: row.asked, finished: row.finished, hidden: row.hidden, photo: !!row.photo, front: row.front, likes: row.likes, liked: !!row.liked, by: { id: row.person, handle: row.handle, name: row.name, picture: row.picture } };
  if (!sql("SELECT 1 FROM notes WHERE key = 'salt'").get()) sql("INSERT INTO notes VALUES ('salt', ?)").run(randomBytes(32).toString("hex")); const mark = (person) => hash(`${sql("SELECT value FROM notes WHERE key = 'salt'").get().value} ${person}`), stale = () => sql("DELETE FROM used WHERE at < ?").run(Date.now() - DAY);
  const apart = (a, b) => Math.hypot((a.lat - b.lat) * 110574, (a.lon - b.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180));
  return {
    signIn({ id, handle, name, picture }) { const key = randomBytes(32).toString("base64url"); sql("INSERT INTO people VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET handle = excluded.handle, name = excluded.name, picture = excluded.picture, seen = excluded.seen").run(id, handle, name, picture ?? null, Date.now()); sql("INSERT INTO sessions VALUES (?, ?, ?)").run(hash(key), id, Date.now() + 90 * DAY); return key; },
    who(key) { return key ? sql("SELECT people.id, handle, name, picture FROM sessions JOIN people ON people.id = sessions.person WHERE key = ? AND until > ?").get(hash(key), Date.now()) ?? null : null; },
    signOut(key) { if (key) sql("DELETE FROM sessions WHERE key = ?").run(hash(key)); },

    today(person) { return sql("SELECT COUNT(*) AS n FROM made WHERE person = ? AND asked > ? AND state != 'failed'").get(person, Date.now() - DAY).n + sql("SELECT COUNT(*) AS n FROM used WHERE mark = ? AND at > ? AND counts").get(mark(person), Date.now() - DAY).n; },
    busy(person) { return sql("SELECT COUNT(*) AS n FROM made WHERE person = ? AND state = 'building'").get(person).n; },
    started(id) { sql("UPDATE made SET began = ? WHERE id = ?").run(Date.now(), id); },
    /** What was going on when the server stopped. */
    unfinished() { return sql("SELECT id FROM made WHERE state = 'building' ORDER BY asked").all().map(({ id }) => id); },
    /** What the last day cost; what is still being built counts with a usual price. */
    spentToday() { return sql("SELECT COALESCE(SUM(CASE state WHEN 'building' THEN 0.25 ELSE cost END), 0) AS sum FROM made WHERE asked > ?").get(Date.now() - DAY).sum + sql("SELECT COALESCE(SUM(cost), 0) AS sum FROM used WHERE at > ?").get(Date.now() - DAY).sum; },
    usual(mode, reach) { const rows = sql("SELECT finished - COALESCE(began, asked) AS took FROM made WHERE state = 'done' AND mode = ? AND reach BETWEEN ? AND ? ORDER BY asked DESC LIMIT 12").all(mode, reach / 2, reach * 2).map(({ took }) => took).sort((a, b) => a - b); return rows.length > 2 ? rows[rows.length >> 1] / 1000 : 660; },

    begin(person, site, wish, place) { stale(); const id = fresh(); sql("INSERT INTO made (id, person, wish, place, label, mode, lat, lon, reach, rings, state, asked) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'building', ?)").run(id, person, wish, place, site.label, site.mode, site.lat, site.lon, site.reach, JSON.stringify(site.rings.slice(0, 1)), Date.now()); return id; },
    /** What stands where this is going to be, and gives way to it. */
    covers(id) {
      const mine = sql("SELECT * FROM made WHERE id = ?").get(id), wide = (mine.reach + 340) / 110574, near = sql("SELECT * FROM made WHERE hidden IS NULL AND removed IS NULL AND state != 'failed' AND id != ? AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?").all(id, mine.lat - wide, mine.lat + wide, mine.lon - wide * 4, mine.lon + wide * 4);
      return near.filter((other) => { const far = apart(mine, other), ratio = other.reach / mine.reach; return mine.mode === other.mode ? far < Math.max(3, Math.min(mine.reach, other.reach) * 0.7) && (mine.mode === "replace" ? ratio < 2.5 : ratio > 0.4 && ratio < 2.5) : mine.mode === "replace" && far < mine.reach * 0.5 && other.reach < mine.reach * 1.2; }).map((other) => other.id);
    },
    /** From now on it is what stands there. What it covers steps back into the history. */
    stand(id) { for (const other of this.covers(id)) sql("UPDATE made SET hidden = ?, gave_way = ? WHERE id = ?").run(Date.now(), id, other); },
    /** It did not come to anything: what had made room for it stands again. Gives back which. */
    restore(id) { const back = sql("SELECT id FROM made WHERE gave_way = ? AND removed IS NULL").all(id).map((one) => one.id); sql("UPDATE made SET hidden = NULL, gave_way = NULL WHERE gave_way = ?").run(id); return back; },
    /** Its maker stops it while it is being built. Gives back what stands again, or null if there is nothing to stop. */
    stop(id, person) { const { changes } = sql("UPDATE made SET state = 'failed', finished = ?, removed = ?, wish = '', post = NULL WHERE id = ? AND person = ? AND state = 'building'").run(Date.now(), Date.now(), id, person); return changes ? this.restore(id) : null; },
    /** What this person is having built right now. */
    building(person) { return sql("SELECT id FROM made WHERE person = ? AND state = 'building' ORDER BY asked DESC").all(person).map(({ id }) => this.card(id, person)); },
    finish(id, { state, cost = 0, score = null, scores = [] }) { sql("UPDATE made SET state = ?, finished = ?, cost = ?, score = ?, scores = ? WHERE id = ?").run(state, Date.now(), cost, score, JSON.stringify(scores), id); },
    card(id, person = "") { return card(sql(`${CARD} WHERE made.id = ? AND removed IS NULL`).get(person, id)); },
    near(lat, lon, person = "", wide = 0.035) { return sql(`${CARD} WHERE hidden IS NULL AND removed IS NULL AND state != 'failed' AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? ORDER BY asked LIMIT 200`).all(person, lat - wide, lat + wide, lon - wide / Math.max(0.1, Math.cos((lat * Math.PI) / 180)), lon + wide / Math.max(0.1, Math.cos((lat * Math.PI) / 180))).map(card); },
    /** Every version of one spot, the newest first. */
    history(id, person = "") { const one = sql("SELECT * FROM made WHERE id = ?").get(id); if (!one) return []; const wide = one.reach / 110574 + 1e-4; return sql(`${CARD} WHERE removed IS NULL AND state = 'done' AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? ORDER BY asked DESC, made.rowid DESC LIMIT 60`).all(person, one.lat - wide, one.lat + wide, one.lon - wide * 3, one.lon + wide * 3).filter((row) => apart(one, row) < Math.max(3, Math.min(one.reach, row.reach) * 0.7)).map(card); },
    withFront(id, side) { sql("UPDATE made SET front = ? WHERE id = ?").run(Math.round(side), id); },
    withPhoto(id) { sql("UPDATE made SET photo = 1 WHERE id = ?").run(id); },
    /** Somebody finds that it should not be public. When three people do, it is hidden until Curt has looked at it. */
    report(id, person) { sql("INSERT OR IGNORE INTO reports VALUES (?, ?, ?)").run(id, person, Date.now()); const { n } = sql("SELECT COUNT(*) AS n FROM reports WHERE made = ?").get(id); if (n >= 3) sql("UPDATE made SET removed = ? WHERE id = ? AND removed IS NULL").run(Date.now(), id); return { hidden: n >= 3 }; },
    /** All there is, for the globe. What made room for something newer only counts. */
    everywhere() { return sql("SELECT made.id, lat, lon, asked, wish, hidden, handle, name, picture, (SELECT COUNT(*) FROM likes WHERE likes.made = made.id) AS likes FROM made JOIN people ON people.id = made.person WHERE removed IS NULL AND state = 'done' ORDER BY asked DESC LIMIT 3000").all().map(({ hidden, handle, name, picture, wish, ...one }) => (hidden ? { ...one, old: true } : { ...one, wish: [...wish].slice(0, 90).join(""), by: { handle, name, picture } })); },
    summary(person = "") { const shown = (order) => sql(`${CARD} WHERE hidden IS NULL AND removed IS NULL AND state = 'done' ORDER BY ${order} LIMIT 12`).all(person).map(card); return { ...sql("SELECT COUNT(*) AS changes, COUNT(DISTINCT person) AS people FROM made WHERE removed IS NULL AND state = 'done'").get(), latest: shown("finished DESC"), loved: shown("likes DESC, finished DESC").filter(({ likes }) => likes > 0) }; },
    like(id, person) { const had = sql("DELETE FROM likes WHERE made = ? AND person = ?").run(id, person).changes; if (!had && sql("SELECT 1 FROM made WHERE id = ? AND removed IS NULL").get(id)) sql("INSERT INTO likes VALUES (?, ?, ?)").run(id, person, Date.now()); return { liked: !had, likes: sql("SELECT COUNT(*) AS n FROM likes WHERE made = ?").get(id).n }; },
    /** The maker takes it back: it is gone, and what stood there before is there again. */
    remove(id, person) {
      const one = sql("SELECT * FROM made WHERE id = ? AND person = ? AND removed IS NULL").get(id, person); if (!one || one.state === "building") return false;
      sql("UPDATE made SET removed = ?, wish = '', post = NULL WHERE id = ?").run(Date.now(), id); sql("DELETE FROM likes WHERE made = ?").run(id);
      if (!one.hidden) { const before = this.history(id).find((other) => other.hidden); if (before) sql("UPDATE made SET hidden = NULL WHERE id = ?").run(before.id); } return true;
    },

    /** Everything about a person goes, at their wish. Gives back what files go with it, or null while something of theirs is still being built. */
    forget(person) {
      if (this.busy(person)) return null; const all = sql("SELECT id FROM made WHERE person = ?").all(person).map(({ id }) => id);
      stale(); sql("INSERT INTO used SELECT ?, asked, cost, state != 'failed' FROM made WHERE person = ? AND asked > ?").run(mark(person), person, Date.now() - DAY);
      for (const id of all) this.remove(id, person); for (const table of ["made", "likes", "sessions", "reports"]) sql(`DELETE FROM ${table} WHERE person = ?`).run(person); sql("DELETE FROM people WHERE id = ?").run(person); return all;
    },

    /** A post on X by the maker that leads to this thing. */
    posted(id, person, post) { return sql("UPDATE made SET post = ? WHERE id = ? AND person = ? AND post IS NULL AND removed IS NULL").run(post, id, person).changes > 0; },
    waiting() { return sql("SELECT COUNT(*) AS n FROM made WHERE told IS NULL AND removed IS NULL AND (state = 'building' OR (state = 'done' AND finished > ?))").get(Date.now() - 2 * DAY).n; },
    toTell() { return sql("SELECT made.id, made.wish, made.place, made.label, made.post, made.asked, made.finished, people.handle FROM made JOIN people ON people.id = made.person WHERE state = 'done' AND post IS NOT NULL AND told IS NULL AND removed IS NULL").all(); },
    told(id) { sql("UPDATE made SET told = ? WHERE id = ?").run(Date.now(), id); },
    note: (key) => sql("SELECT value FROM notes WHERE key = ?").get(key)?.value ?? null,
    write(key, value) { sql("INSERT INTO notes VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(key, String(value)); },
  };
}
