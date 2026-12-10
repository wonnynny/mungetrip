// 취향 점수, 일정 자동 생성, 동선 정리, 시간표
import { km, LIKE_TAGS, PER_DAY } from './data/catalog';

const DAY_TRIP = 300;

export function scorePlace(p, trip) {
  const prefs = trip.prefs;
  let score = p.famous ? 0.5 : 0;
  const want = new Set((prefs.likes || []).flatMap((l) => LIKE_TAGS[l] || []));
  const matched = (p.tags || []).filter((t) => want.has(t));
  score += matched.length * 3;
  if (trip.who === '연인' && p.romantic) score += 2;
  if (trip.who === '가족' && p.easy) score += 2;
  if (trip.who === '혼자' && p.vibe === 'quiet') score += 1;
  if (trip.who === '친구' && p.vibe === 'lively') score += 1;
  const avoid = prefs.avoids || [];
  if (avoid.includes('긴 줄') && p.famous && p.vibe === 'lively') score -= 1;
  if (avoid.includes('많이 걷기') && !p.easy) score -= 1.5;
  if (avoid.includes('비싼 곳') && (p.tags || []).includes('가성비')) score += 1;
  if (p.mins >= DAY_TRIP && !matched.length) score -= 10;
  if (p.rating) score += Math.max(0, p.rating - 4) * 2;
  return score;
}

export const rankPlaces = (places, trip) =>
  places.map((p) => ({ p, s: scorePlace(p, trip) })).sort((a, b) => b.s - a.s).map((x) => x.p);

/** 가까운 곳부터 잇고, 저녁·야경 장소는 뒤로 보내요. start가 있으면 그 위치에서 가장 가까운 곳부터. */
export function orderRoute(ids, byId, start) {
  const places = ids.map((id) => byId[id]).filter(Boolean);
  const evening = places.filter((p) => p.slot === 'evening');
  const pool = places.filter((p) => p.slot !== 'evening');
  const out = [];
  const near = (list, from) => {
    let best = 0;
    list.forEach((p, i) => { if (km(from, p) < km(from, list[best])) best = i; });
    return best;
  };
  if (pool.length) {
    const i = start ? near(pool, start) : Math.max(0, pool.findIndex((p) => p.slot === 'morning'));
    out.push(pool.splice(i, 1)[0]);
  }
  const take = (list) => {
    while (list.length) {
      const last = out[out.length - 1] || start;
      out.push(list.splice(last ? near(list, last) : 0, 1)[0]);
    }
  };
  take(pool);
  take([...evening]);
  return out.map((p) => p.id);
}

/** 여행 일수만큼 일정을 자동으로 짜요. */
export function buildItinerary(places, trip, days) {
  const byId = Object.fromEntries(places.map((p) => [p.id, p]));
  const perDay = PER_DAY[trip.prefs.pace] || 4;
  const ranked = rankPlaces(places, trip);
  const result = Array.from({ length: days }, () => []);
  let free = Array.from({ length: days }, (_, i) => i);
  const big = ranked.find((p) => p.mins >= DAY_TRIP && scorePlace(p, trip) >= 3);
  if (big && days >= 3) { result[1] = [big.id]; free = free.filter((d) => d !== 1); }
  const pool = ranked.filter((p) => p.mins < DAY_TRIP).slice(0, perDay * free.length);
  const spread = (k) => Math.max(...pool.map((p) => p[k])) - Math.min(...pool.map((p) => p[k]));
  const axis = pool.length && spread('lng') > spread('lat') ? 'lng' : 'lat';
  pool.sort((a, b) => a[axis] - b[axis]);
  let cursor = 0;
  const chunks = free.map((_, i) => {
    const size = Math.round((pool.length - cursor) / (free.length - i));
    const c = pool.slice(cursor, cursor + size);
    cursor += size;
    return c;
  });
  const eve = (c) => c.filter((p) => p.slot === 'evening').length;
  for (let g = 0; g < 20; g++) {
    const over = chunks.findIndex((c) => eve(c) > 2);
    const under = chunks.findIndex((c) => eve(c) < 2 && c.some((p) => p.slot !== 'evening'));
    if (over < 0 || under < 0) break;
    const ei = chunks[over].findIndex((p) => p.slot === 'evening');
    const ni = chunks[under].findIndex((p) => p.slot !== 'evening');
    [chunks[over][ei], chunks[under][ni]] = [chunks[under][ni], chunks[over][ei]];
  }
  free.forEach((d, i) => { result[d] = orderRoute(chunks[i].map((p) => p.id), byId); });
  return result;
}

export function travel(a, b, move) {
  const d = km(a, b);
  if (d < 1.2 || (move === '걷기' && d < 2.5)) { const m = Math.max(5, Math.round(d * 13)); return { mins: m, label: `도보 ${m}분` }; }
  if (d >= 15) { const m = Math.round(15 + d * 1.3); return { mins: m, label: `택시 ${m}분` }; }
  if (move === '택시') { const m = Math.round(8 + d * 2.2); return { mins: m, label: `택시 ${m}분` }; }
  const m = Math.round(10 + d * 3.5);
  return { mins: m, label: `대중교통 ${m}분` };
}

const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;

/** 하루 시간표. start(숙소·공항)에서 출발하고, end(출발 공항)가 있으면 마지막에 붙여요. */
export function schedule(ids, trip, byId, { start, end, startAt } = {}) {
  const places = ids.map((id) => byId[id]).filter(Boolean);
  const late = (trip.prefs.avoids || []).includes('이른 아침');
  let t = startAt ?? (late ? 10 * 60 + 30 : 9 * 60 + 30);
  const move = trip.prefs.move;
  const stops = [];
  let prev = start || null;
  const startTime = hhmm(t);
  places.forEach((p) => {
    let moveLabel = null;
    if (prev) { const tr = travel(prev, p, move); t += tr.mins; moveLabel = (prev === start ? `${start.name}에서 ` : '') + tr.label; }
    if (p.slot === 'evening') t = Math.max(t, 17 * 60 + 30);
    stops.push({ place: p, time: hhmm(t), move: moveLabel });
    t += p.mins + 10;
    prev = p;
  });
  let tail = null;
  if (end && prev) { const tr = travel(prev, end, move); tail = { place: end, time: hhmm(t + tr.mins), move: tr.label }; }
  return { startTime, stops, tail };
}

// ───────── 일정 화면용: 공항·숙소까지 넣은 하루 줄 목록
export const fmtTime = (m) => (m == null ? '' : hhmm(((Math.round(m) % 1440) + 1440) % 1440));
/** "9", "930", "09:30", "19:00" → 분. 못 읽으면 null */
export function toMin(v) {
  const s = String(v ?? '').trim();
  if (!s) return null;
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(s);
  let h, mm;
  if (m) { h = Number(m[1]); mm = Number(m[2]); } else {
    const d = s.replace(/[^0-9]/g, '');
    if (!d || d.length > 4) return null;
    if (d.length <= 2) { h = Number(d); mm = 0; } else { h = Number(d.slice(0, -2)); mm = Number(d.slice(-2)); }
  }
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
}
export const durLabel = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간` : '') + (m % 60 ? `${m >= 60 ? ' ' : ''}${m % 60}분` : '');
const nDaysOf = (trip) => Math.max(1, Math.round((new Date(trip.end + 'T00:00:00') - new Date(trip.start + 'T00:00:00')) / 86400000) + 1);
const flightLine = (f, kind) => {
  if (!f) return '';
  const no = (f.no || '').toUpperCase();
  if (kind === 'arr') return [no, f.dep && f.arr ? `${f.dep} 출발 → ${f.arr} 도착` : f.arr ? `${f.arr} 도착` : ''].filter(Boolean).join(' · ');
  return [no, f.dep ? `${f.dep} 출발` : ''].filter(Boolean).join(' · ');
};

// 구간마다 이동 수단을 직접 고를 수 있어요 (예: 공항 → 숙소 직행 열차)
export const LEG_MODES = ['도보', '택시', '지하철', '직행 열차', '버스'];
export function legEstimate(mode, d) {
  if (mode === '도보') return Math.max(5, Math.round(d * 13));
  if (mode === '택시') return d >= 15 ? Math.round(15 + d * 1.3) : Math.round(8 + d * 2.2);
  if (mode === '지하철') return Math.round(12 + d * 2.2);
  if (mode === '직행 열차') return Math.round(15 + d * 0.9);
  if (mode === '버스') return Math.round(12 + d * 3);
  return Math.round(10 + d * 3);
}
function legOf(trip, key, a, b, move) {
  const o = trip.legs?.[key];
  if (!o?.mode) return { ...travel(a, b, move), custom: false };
  const mins = o.mins ?? legEstimate(o.mode, km(a, b));
  return { mins, label: `${o.mode} ${mins}분`, custom: true };
}

/**
 * 하루 일정 줄. 각 줄: { key, type: 'air'|'hotel'|'stop', name, meta, time(분), fixed, move, place?, at?, late? }
 * trip.fixed[key] 가 있으면 그 시간으로 고정, 뒤 장소는 거기서부터 다시 계산해요.
 */
export function dayRows(trip, d, byId) {
  const nDays = nDaysOf(trip);
  const sp = trip.spots || {};
  const on = trip.anchorsOn !== false;
  const fl = trip.flights || {};
  const fixed = trip.fixed || {};
  const move = trip.prefs?.move;
  const late0 = (trip.prefs?.avoids || []).includes('이른 아침');
  const stayOf = (p) => trip.stay?.[p.id] ?? p.mins;
  const fx = (k, v) => (fixed[k] != null ? fixed[k] : v);
  const hotel = on && sp.hotel?.lat ? sp.hotel : null;
  const arrive = on && d === 0 && sp.arrive?.lat ? sp.arrive : null;
  const depart = on && d === nDays - 1 && sp.depart?.lat ? sp.depart : null;
  const rows = [];
  let t, prev = null;
  const sk = `${d}:start`;
  if (arrive) {
    t = fx(sk, toMin(fl.out?.arr) ?? 10 * 60);
    rows.push({ key: sk, type: 'air', name: `${arrive.name} 도착`, meta: flightLine(fl.out, 'arr') || '도착 시간을 넣어 주세요', time: t, fixed: fixed[sk] != null, at: arrive });
    prev = arrive;
    if (hotel) {
      const k = `${d}:first`;
      const tr = legOf(trip, k, arrive, hotel, move);
      t = fx(k, t + tr.mins);
      rows.push({ key: k, type: 'hotel', name: hotel.name, meta: '짐 맡기기 · 20분', time: t, fixed: fixed[k] != null, move: tr.label, legCustom: tr.custom, from: arrive.name, at: hotel });
      t += 20; prev = hotel;
    }
  } else if (hotel) {
    t = fx(sk, late0 ? 10 * 60 : 9 * 60);
    rows.push({ key: sk, type: 'hotel', name: hotel.name, meta: d === nDays - 1 && nDays > 1 ? '체크아웃 · 짐 챙기기' : '숙소에서 출발', time: t, fixed: fixed[sk] != null, at: hotel });
    prev = hotel;
  } else {
    t = late0 ? 10 * 60 + 30 : 9 * 60 + 30;
  }
  (trip.days[d] || []).forEach((id, i) => {
    const p = byId[id];
    if (!p) return;
    let mv = null, lc = false;
    const from = prev?.name;
    if (prev && prev.lat != null && p.lat != null) { const tr = legOf(trip, id, prev, p, move); t += tr.mins; mv = tr.label; lc = tr.custom; }
    if (p.slot === 'evening') t = Math.max(t, 17 * 60 + 30);
    const auto = t;
    t = fx(id, t);
    const clash = fixed[id] != null && i > 0 && t < auto - 5;
    rows.push({ key: id, type: 'stop', idx: i, place: p, name: p.name, meta: clash ? `앞 일정과 시간이 겹쳐요 · ${fmtTime(auto)} 이후가 좋아요` : `${p.kind} · ${durLabel(stayOf(p))}`, late: clash, memo: trip.memo?.[id] || '', time: t, fixed: fixed[id] != null, move: mv, legCustom: lc, from });
    t += stayOf(p) + 10;
    prev = p;
  });
  const ek = `${d}:end`;
  if (depart) {
    const tr = prev ? legOf(trip, ek, prev, depart, move) : { mins: 0, label: '' };
    t = fx(ek, t + tr.mins);
    const dep = toMin(fl.back?.dep);
    const deadline = dep != null ? dep - (fl.buffer ?? 120) : null;
    const late = deadline != null && t > deadline;
    rows.push({ key: ek, type: 'air', name: `${depart.name} 출국`, meta: late ? `비행기 시간에 늦어요 · ${fmtTime(deadline)}까지 가야 해요` : [flightLine(fl.back, 'dep'), deadline != null ? `${fmtTime(deadline)}까지 도착` : ''].filter(Boolean).join(' · ') || '출발 시간을 넣어 주세요', time: t, fixed: fixed[ek] != null, move: tr.label, legCustom: tr.custom, from: prev?.name, at: depart, late });
  } else if (hotel && d < nDays - 1 && prev && prev !== hotel) {
    const tr = legOf(trip, ek, prev, hotel, move);
    t = fx(ek, t + tr.mins);
    rows.push({ key: ek, type: 'hotel', name: '숙소로 돌아가기', meta: hotel.name, time: t, fixed: fixed[ek] != null, move: tr.label, legCustom: tr.custom, from: prev.name, at: hotel });
  }
  return rows;
}
