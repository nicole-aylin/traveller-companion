// Data store: the artifact database (synced across devices) when available,
// otherwise this browser's localStorage. Collections hold one document per item.
import * as fb from './firebase.js';
export const account = fb.account;

const COLLS = ['chars', 'ships', 'systems', 'drafts', 'markets', 'meta', 'creatures', 'business', 'names', 'routes', 'combats', 'vehicles', 'log', 'threads', 'events'];
const cache = Object.fromEntries(COLLS.map(c => [c, new Map()]));
const listeners = new Set();
const timers = new Map();
const writing = new Map();
let db = null;
export const status = { mode: 'loading', loaded: new Set(), error: null };

const lsKey = c => 'trav-app:' + c;
function lsLoad(c) { try { return JSON.parse(localStorage.getItem(lsKey(c)) || '{}'); } catch { return {}; } }
function lsSave(c) { try { localStorage.setItem(lsKey(c), JSON.stringify(Object.fromEntries(cache[c]))); } catch {} }

function emit(c) { for (const f of listeners) try { f(c); } catch (e) { console.error(e); } }
export const onChange = f => (listeners.add(f), () => listeners.delete(f));

// Database snapshots are frozen; edits need a deep copy
export const thaw = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

export const all = c => [...cache[c].values()];
export const get = (c, id) => cache[c].get(id);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function useLocal(reason) {
  status.mode = 'local'; status.error = reason || null;
  for (const c of COLLS) { cache[c] = new Map(Object.entries(lsLoad(c))); status.loaded.add(c); }
  emit('*');
}

// init({ local: true }) skips the shared database and uses this browser's storage only (test pages)
export async function init({ local = false } = {}) {
  if (local) { useLocal('Local only (test page).'); return; }
  if (fb.enabled) {
    // Shared Firebase database: waits on the sign-in screen until someone with access signs in
    try { db = await fb.connect(); }
    catch (e) { console.error(e); useLocal('Could not reach the shared database (' + (e?.message || e) + '). Using this browser only.'); return; }
    status.backend = 'firebase';
  }
  const timer = setTimeout(() => { if (status.mode === 'loading') useLocal('Saved data did not answer in time: using this browser only.'); }, 12000);
  if (!db) {
    try {
      db = window.claude?.use ? await window.claude.use('db') : null;
    } catch (e) { db = null; }
    if (db) status.backend = 'claude';
  }
  if (!db) { clearTimeout(timer); if (status.mode === 'loading') useLocal('Sign in to claude.ai to sync between devices. Using this browser only.'); return; }
  for (const c of COLLS) {
    try {
      db.collection(c).onSnapshot(snap => {
        clearTimeout(timer);
        if (status.mode !== 'db') { status.mode = 'db'; status.error = null; }
        const m = new Map();
        // snapshot data is frozen all the way down: take a deep, editable copy
        for (const d of snap.docs) { const v = thaw(d.data()); const id = v?.id || d.id; if (id) m.set(id, { ...v, id }); }
        // keep local edits that have not been written yet
        for (const [id, v] of cache[c]) if (timers.has(c + '/' + id) || writing.has(c + '/' + id)) m.set(id, v);
        cache[c] = m; status.loaded.add(c);
        emit(c);
      }, err => { console.error(err); status.error = String(err?.message || err); emit(c); });
    } catch (e) { console.error(e); }
  }
}

// Save (debounced per document)
export function put(c, obj, delay = 500) {
  if (!obj.id) obj.id = uid();
  obj.updated = Date.now();
  cache[c].set(obj.id, obj);
  emit(c);
  const key = c + '/' + obj.id;
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => flush(c, obj.id), delay));
  return obj;
}
async function flush(c, id) {
  const key = c + '/' + id;
  timers.delete(key);
  if (status.mode !== 'db') { lsSave(c); return; }
  if (writing.get(key)) { writing.set(key, 'again'); return; }
  writing.set(key, true);
  try {
    const v = cache[c].get(id);
    if (v) await db.doc(`${c}/${id}`).set(JSON.parse(JSON.stringify(v)));
  } catch (e) { console.error(e); status.error = 'Could not save: ' + (e?.message || e); emit(c); }
  const again = writing.get(key) === 'again';
  writing.delete(key);
  if (again) flush(c, id);
}
// Write a document only if the database doesn't have it yet (seeding defaults). With Firebase this
// asks the server, so a device with an empty offline cache can't overwrite lists edited elsewhere.
// Returns true if it wrote. Offline with Firebase it writes nothing.
export async function seed(c, obj) {
  if (!obj.id || cache[c].has(obj.id)) return false;
  if (status.mode === 'db' && db.doc(`${c}/${obj.id}`).createIfMissing) {
    obj.updated = Date.now();
    try { return await db.doc(`${c}/${obj.id}`).createIfMissing(JSON.parse(JSON.stringify(obj))); }
    catch (e) { console.warn(e); return false; }
  }
  if (status.mode === 'loading') return false;
  put(c, obj, 0); return true;
}
export async function del(c, id) {
  cache[c].delete(id);
  clearTimeout(timers.get(c + '/' + id)); timers.delete(c + '/' + id);
  emit(c);
  if (status.mode === 'db') { try { await db.doc(`${c}/${id}`).delete(); } catch (e) { console.error(e); } }
  else lsSave(c);
}
// Write many documents (sector import)
export async function putMany(c, objs, onProgress) {
  for (const o of objs) { if (!o.id) o.id = uid(); o.updated = Date.now(); cache[c].set(o.id, o); }
  emit(c);
  if (status.mode !== 'db') { lsSave(c); return; }
  let done = 0, failed = 0;
  for (let i = 0; i < objs.length; i += 20) {
    const batch = objs.slice(i, i + 20);
    const res = await Promise.allSettled(batch.map(o => { const k = c + '/' + o.id; writing.set(k, true); return db.doc(`${c}/${o.id}`).set(JSON.parse(JSON.stringify(o))).finally(() => writing.delete(k)); }));
    failed += res.filter(r => r.status === 'rejected').length;
    done += batch.length; onProgress && onProgress(done, objs.length);
  }
  return failed;
}

// Backup: every collection as one JSON object, and restore from one (moving a campaign between databases)
export function exportAll() {
  return { app: 'traveller-companion', version: 1, saved: new Date().toISOString(),
    collections: Object.fromEntries(COLLS.map(c => [c, all(c).map(thaw)])) };
}
export async function importAll(data, onProgress) {
  if (!data || data.app !== 'traveller-companion' || typeof data.collections !== 'object') throw new Error('Not a Traveller Companion backup file');
  const todo = COLLS.filter(c => Array.isArray(data.collections[c]));
  const total = todo.reduce((n, c) => n + data.collections[c].length, 0);
  let done = 0, failed = 0;
  for (const c of todo) {
    const objs = data.collections[c].filter(o => o && typeof o === 'object').map(o => ({ ...o }));
    const base = done;
    failed += (await putMany(c, objs, d => onProgress && onProgress(base + d, total))) || 0;
    done += objs.length; onProgress && onProgress(done, total);
  }
  return { total, failed };
}
