'use client';
// 앱 상태: 이 기기(localStorage)에 저장하고, 로그인하면 Supabase에도 저장해요.
import { useSyncExternalStore } from 'react';
import { DEFAULT_PREFS, placesOf, cityById } from '@/lib/data/catalog';
import { buildItinerary } from '@/lib/plan';

const KEY = 'mungetrip/v4';
const SHARED_FIELDS = ['cityId', 'start', 'end', 'who', 'prefs', 'days', 'extra', 'spots', 'addedBy', 'expenses', 'people', 'activity', 'flights', 'anchorsOn', 'fixed', 'stay', 'memo', 'legs'];

const blank = () => ({ v: 4, trips: {}, currentId: null, settings: { sound: false, haptic: true, notify: true }, savedAt: 0 });

let state = blank();
let ui = { route: null, stack: [], tab: 'home', sheet: null, toast: null, config: null, loaded: false, shareInfo: null };
const subs = new Set();
const emit = () => subs.forEach((f) => f());
let snapState = { state, ui };
const refresh = () => { snapState = { state, ui }; emit(); };

export function useStore() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => snapState, () => snapState);
}
export const getState = () => state;
export const getUi = () => ui;

// ───────── 저장
let saveTimer = null;
function persist() {
  state.savedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 저장 공간 부족 */ }
  if (ui.config?.user && ui.config?.db) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const slim = JSON.parse(JSON.stringify(state));
      Object.values(slim.trips).forEach((t) => (t.memories || []).forEach((m) => { delete m.photo; }));
      fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: slim }) }).catch(() => {});
    }, 1500);
  }
}
export function setState(fn, { save = true } = {}) {
  const next = structuredClone(state);
  fn(next);
  state = next;
  if (save) persist();
  refresh();
}
export function setUi(patch) { ui = { ...ui, ...patch }; refresh(); }

export async function boot() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...blank(), ...JSON.parse(raw), v: 4 };
  } catch { /* 처음 */ }
  let config = { auth: false, user: null, db: false, places: false, mapsKey: null };
  try { const r = await fetch('/api/config', { cache: 'no-store' }); if (r.ok) config = await r.json(); } catch { /* 오프라인 */ }
  ui = { ...ui, config };
  if (config.user && config.db) {
    try {
      const r = await fetch('/api/state', { cache: 'no-store' });
      const j = await r.json();
      if (j.state && (j.state.savedAt || 0) > (state.savedAt || 0)) {
        const photos = {};
        Object.values(state.trips).forEach((t) => (t.memories || []).forEach((m) => { if (m.photo) photos[m.id] = m.photo; }));
        state = { ...blank(), ...j.state };
        Object.values(state.trips).forEach((t) => (t.memories || []).forEach((m) => { if (photos[m.id]) m.photo = photos[m.id]; }));
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* */ }
      } else if (Object.keys(state.trips).length) persist();
    } catch { /* 서버 실패 → 이 기기 데이터 사용 */ }
  }
  const has = !!(state.currentId && state.trips[state.currentId]);
  // 로그인 기능이 켜져 있는데 로그인 전이면 시작 화면부터 (이번 창에서 '둘러보기'를 고른 경우는 제외)
  let guest = false;
  try { guest = sessionStorage.getItem('mt-guest') === '1'; } catch { /* */ }
  const skipStart = has && (config.user || !config.auth || guest);
  ui = { ...ui, loaded: true, route: skipStart ? null : 'login', tab: 'home' };
  refresh();
}

// ───────── 화면 이동
export function go(route, params = {}) {
  setUi({ stack: [...ui.stack, { route: ui.route, params: ui.params }], route, params, sheet: null });
  try { history.pushState({ mt: ui.stack.length }, ''); } catch { /* */ }
}
export function back() {
  if (ui.sheet) return setUi({ sheet: null });
  const prev = ui.stack[ui.stack.length - 1];
  if (!prev) return setUi({ route: null });
  setUi({ stack: ui.stack.slice(0, -1), route: prev.route, params: prev.params });
}
export function resetTo(route, tab) { setUi({ stack: [], route, params: {}, sheet: null, ...(tab ? { tab } : {}) }); }
export const setTab = (tab) => setUi({ tab, route: null, stack: [], sheet: null });
export const openSheet = (sheet) => setUi({ sheet });
export const closeSheet = () => setUi({ sheet: null });
let toastTimer = null;
export function toast(msg) {
  setUi({ toast: msg });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => setUi({ toast: null }), 2000);
}

// ───────── 여행
export const uid = () => Math.random().toString(36).slice(2, 10);
export const currentTrip = (s = state) => (s.currentId ? s.trips[s.currentId] : null);

export function tripDays(trip) {
  const a = new Date(trip.start + 'T00:00:00'), b = new Date(trip.end + 'T00:00:00');
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}
export function dayDate(trip, i) {
  const d = new Date(trip.start + 'T00:00:00');
  d.setDate(d.getDate() + i);
  return d;
}
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const md = (d) => `${d.getMonth() + 1}.${d.getDate()}`;
export function dday(trip) {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(trip.start + 'T00:00:00') - t) / 86400000);
}

export function placeMap(trip) {
  const m = {};
  placesOf(trip.cityId).forEach((p) => { m[p.id] = p; });
  Object.values(trip.extra || {}).forEach((p) => { m[p.id] = p; });
  const h = trip.spots?.hotel;
  (trip.days || []).flat().forEach((id) => {
    if (typeof id === 'string' && id.startsWith('hotel@')) {
      m[id] = { id, cityId: trip.cityId, name: h ? `${h.name} 들르기` : '숙소 들르기', en: h?.name || 'Hotel', kind: '숙소', area: '', desc: '숙소에 들러 쉬거나 짐 정리', tags: [], famous: false, romantic: false, easy: true, vibe: 'quiet', mins: 60, slot: 'any', lat: h?.lat, lng: h?.lng, source: 'hotel' };
    }
  });
  return m;
}
export function addHotelStop(d) {
  edit('숙소 들르기를 넣었어요', (t) => {
    const by = placeMap(t);
    const list = [...(t.days[d] || [])];
    const id = `hotel@${uid()}`;
    // 저녁 장소 앞, 없으면 가운데쯤에 넣어요. 끌어서 옮길 수 있어요.
    const eve = list.findIndex((x) => by[x]?.slot === 'evening');
    const at = eve >= 0 ? eve : Math.ceil(list.length / 2);
    list.splice(at, 0, id);
    t.days[d] = list;
  });
}

export function createTrip({ cityId, start, end, who, prefs = DEFAULT_PREFS, recommend = true }) {
  const id = uid();
  const trip = {
    id, cityId, start, end, who, prefs,
    days: [], extra: {}, spots: { hotel: null, arrive: null, depart: null }, addedBy: {},
    expenses: [], people: ['나'], activity: [], checks: {}, memories: [], shared: null, createdAt: Date.now(),
  };
  trip.days = recommend ? buildItinerary(placesOf(cityId), trip, tripDays(trip)) : Array.from({ length: tripDays(trip) }, () => []);
  setState((s) => { s.trips[id] = trip; s.currentId = id; });
  return id;
}

// ───────── 일정 직접 편집
export function setFixedTime(key, minutes) {
  edit(null, (t) => { const f = { ...(t.fixed || {}) }; if (minutes == null) delete f[key]; else f[key] = minutes; t.fixed = f; });
}
export function setLeg(key, leg) {
  edit(null, (t) => { const l = { ...(t.legs || {}) }; if (!leg) delete l[key]; else l[key] = leg; t.legs = l; });
}
export function setStay(id, minutes) { edit(null, (t) => { t.stay = { ...(t.stay || {}), [id]: minutes }; }); }
export function setMemo(id, text) { edit(null, (t) => { const m = { ...(t.memo || {}) }; if (text) m[id] = text; else delete m[id]; t.memo = m; }); }
export function reorderStop(d, from, to) {
  if (from === to) return;
  edit(null, (t) => { const a = [...(t.days[d] || [])]; const [x] = a.splice(from, 1); a.splice(to, 0, x); t.days[d] = a; });
}
export function moveStopToDay(id, to) {
  edit(null, (t) => { t.days = t.days.map((l) => (l || []).filter((x) => x !== id)); t.days[to] = [...(t.days[to] || []), id]; });
}
export function removeStop(id) {
  edit(null, (t) => { t.days = t.days.map((l) => (l || []).filter((x) => x !== id)); if (t.fixed?.[id] != null) { const f = { ...t.fixed }; delete f[id]; t.fixed = f; } });
}

/** 여행 수정: 여행지·날짜·동행, 일정은 keep(그대로)/redo(추천)/blank(빈 일정) */
export function updateTrip({ cityId, start, end, who, plan }) {
  const cur = currentTrip();
  if (!cur) return;
  const moved = cityId !== cur.cityId;
  edit('여행 정보를 바꿨어요', (t) => {
    t.cityId = cityId; t.start = start; t.end = end; t.who = who;
    const n = tripDays(t);
    const mode = moved && plan === 'keep' ? 'redo' : plan;
    if (mode === 'keep') {
      const old = (t.days || []).map((l) => [...(l || [])]);
      const next = Array.from({ length: n }, (_, i) => old[i] || []);
      if (old.length > n) next[n - 1] = [...next[n - 1], ...old.slice(n).flat()];
      t.days = next;
    } else if (mode === 'redo') {
      t.days = buildItinerary(placesOf(cityId), t, n);
    } else {
      t.days = Array.from({ length: n }, () => []);
    }
    if (mode !== 'keep') { t.fixed = {}; t.stay = {}; }
    if (moved) { t.spots = { hotel: null, arrive: null, depart: null }; t.extra = {}; t.fixed = {}; }
  });
}
export function deleteTrip(id) {
  setState((s) => {
    delete s.trips[id];
    if (s.currentId === id) s.currentId = Object.values(s.trips).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0]?.id || null;
  });
  resetTo(currentTrip() ? null : 'newtrip', 'home');
}

export function switchTrip(id) { setState((s) => { s.currentId = id; }); setTab('home'); }
export function deleteLocalData() {
  try { localStorage.removeItem(KEY); } catch { /* */ }
  state = blank();
  ui = { ...ui, route: 'login', stack: [], tab: 'home', sheet: null };
  refresh();
}

// ───────── 함께 쓰기 (서버 또는 같은 브라우저 데모)
const myName = () => ui.config?.user?.name || '나';
const shareMode = () => (ui.config?.user && ui.config?.db ? 'server' : ui.config?.auth && ui.config?.db ? 'login' : 'demo');
export const shareModeNow = shareMode;

function docOf(trip) { const d = {}; SHARED_FIELDS.forEach((k) => { d[k] = trip[k]; }); return d; }
function applyDoc(trip, doc) { SHARED_FIELDS.forEach((k) => { if (doc[k] !== undefined) trip[k] = doc[k]; }); }

const demoId = () => {
  try { let id = sessionStorage.getItem('mt-demo-id'); if (!id) { id = uid(); sessionStorage.setItem('mt-demo-id', id); } return id; } catch { return 'me'; }
};
const DEMO_COLORS = ['#CFE4F2', '#F8D2BE', '#D3E3CC', '#E4D9F2', '#F6E2A8'];
const demo = {
  key: (code) => `mt-share:${code}`,
  read(code) { try { return JSON.parse(localStorage.getItem(this.key(code))); } catch { return null; } },
  write(code, v) { localStorage.setItem(this.key(code), JSON.stringify(v)); },
  snap(code) {
    const v = this.read(code); if (!v) return null;
    const now = Date.now();
    return { code, doc: v.doc, version: v.version, members: Object.entries(v.members).map(([id, m]) => ({ id, name: m.name, color: m.color, online: now - m.seen < 15000, me: id === demoId() })) };
  },
  touch(code) { const v = this.read(code); if (!v) return; const id = demoId(); if (v.members[id]) { v.members[id].seen = Date.now(); this.write(code, v); } },
};

async function api(method, url, body) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

export async function startShare() {
  const trip = currentTrip(); if (!trip) return;
  const mode = shareMode();
  if (mode === 'login') { toast('함께 쓰려면 먼저 구글로 로그인해 주세요'); return false; }
  let snap;
  if (mode === 'server') {
    const r = await api('POST', '/api/share', { doc: docOf(trip) });
    if (!r.ok) { toast('공유를 시작하지 못했어요. 잠시 뒤 다시 해 주세요'); return false; }
    snap = r.j;
  } else {
    const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
    demo.write(code, { doc: docOf(trip), version: 1, members: { [demoId()]: { name: myName(), color: DEMO_COLORS[0], seen: Date.now() } } });
    snap = demo.snap(code);
  }
  setState((s) => { s.trips[trip.id].shared = { code: snap.code, version: snap.version }; });
  setUi({ shareInfo: { members: snap.members } });
  return true;
}

export async function joinShare(codeRaw) {
  const code = String(codeRaw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 6) { toast('초대 코드 6자리를 확인해 주세요'); return false; }
  const mode = shareMode();
  if (mode === 'login') { toast('먼저 구글로 로그인해 주세요'); return false; }
  let snap;
  if (mode === 'server') {
    const r = await api('POST', `/api/share/${code}`);
    if (!r.ok) { toast(r.status === 404 ? '그 코드의 여행을 찾지 못했어요' : '참여하지 못했어요'); return false; }
    snap = r.j;
  } else {
    const v = demo.read(code);
    if (!v) { toast('그 코드의 여행을 찾지 못했어요 (데모 모드는 같은 브라우저에서만 돼요)'); return false; }
    const id = demoId();
    if (!v.members[id]) v.members[id] = { name: `${myName()} ${Object.keys(v.members).length + 1}`, color: DEMO_COLORS[Object.keys(v.members).length % 5], seen: Date.now() };
    demo.write(code, v);
    snap = demo.snap(code);
  }
  const id = uid();
  setState((s) => {
    const t = { id, checks: {}, memories: [], createdAt: Date.now(), shared: { code, version: snap.version } };
    applyDoc(t, snap.doc);
    s.trips[id] = t; s.currentId = id;
  });
  setUi({ shareInfo: { members: snap.members } });
  return true;
}

export async function leaveShare() {
  const trip = currentTrip(); if (!trip?.shared) return;
  const code = trip.shared.code;
  if (shareMode() === 'server') await api('DELETE', `/api/share/${code}`);
  else { const v = demo.read(code); if (v) { delete v.members[demoId()]; demo.write(code, v); } }
  setState((s) => { s.trips[trip.id].shared = null; });
  setUi({ shareInfo: null });
}

/** 여행 고치기. 함께 쓰는 여행이면 서버에 올리고, 충돌하면 최신본에 다시 적용해요. */
export async function edit(message, producer) {
  const trip = currentTrip(); if (!trip) return;
  const tid = trip.id;
  const stamp = (t) => {
    producer(t);
    if (t.shared && message) t.activity = [{ who: myName(), what: message, at: Date.now() }, ...(t.activity || [])].slice(0, 30);
  };
  setState((s) => stamp(s.trips[tid]));
  const t = state.trips[tid];
  if (!t.shared) return;
  const code = t.shared.code;
  if (shareMode() === 'server') {
    let base = t.shared.version, doc = docOf(t);
    for (let i = 0; i < 3; i++) {
      const r = await api('PUT', `/api/share/${code}`, { doc, baseVersion: base });
      if (r.ok) { setState((s) => { s.trips[tid].shared.version = r.j.version; }, { save: true }); setUi({ shareInfo: { members: r.j.members } }); return; }
      if (r.status !== 409) { toast('함께 쓰기 저장에 실패했어요'); return; }
      setState((s) => { const x = s.trips[tid]; applyDoc(x, r.j.doc); stamp(x); x.shared.version = r.j.version; });
      base = r.j.version; doc = docOf(state.trips[tid]);
    }
  } else {
    const v = demo.read(code);
    if (!v) return;
    if (v.version !== t.shared.version) { setState((s) => { const x = s.trips[tid]; applyDoc(x, v.doc); stamp(x); }); }
    const nt = state.trips[tid];
    v.doc = docOf(nt); v.version += 1;
    demo.write(code, v);
    setState((s) => { s.trips[tid].shared.version = v.version; });
  }
}

export async function pullShared() {
  const trip = currentTrip(); if (!trip?.shared) return;
  const code = trip.shared.code;
  let snap = null;
  if (shareMode() === 'server') {
    const r = await api('GET', `/api/share/${code}`);
    if (r.status === 403 || r.status === 404) { setState((s) => { s.trips[trip.id].shared = null; }); toast('함께 쓰던 여행에서 빠졌어요'); return; }
    if (!r.ok) return;
    snap = r.j;
  } else { demo.touch(code); snap = demo.snap(code); }
  if (!snap) return;
  setUi({ shareInfo: { members: snap.members } });
  if (snap.version > (trip.shared.version || 0)) {
    setState((s) => { const x = s.trips[trip.id]; applyDoc(x, snap.doc); x.shared.version = snap.version; });
  }
}
export const watchDemo = (cb) => {
  const f = (e) => { if (e.key && e.key.startsWith('mt-share:')) cb(); };
  window.addEventListener('storage', f);
  return () => window.removeEventListener('storage', f);
};

export const regenerate = (prefs) => edit('취향에 맞춰 일정을 다시 짰어요', (t) => {
  t.prefs = prefs;
  const extras = Object.values(t.extra || {});
  t.days = buildItinerary([...placesOf(t.cityId), ...extras], t, tripDays(t));
});

export const cityName = (trip) => cityById(trip.cityId).name;
