'use client';
import { useMemo, useRef, useState } from 'react';
import { AVOIDS, cityById, cityCenter, countryOf, LIKES, MOVES, PACE_NOTE, PACES, spotsOf } from '@/lib/data/catalog';
import { dayRows, fmtTime, LEG_MODES, orderRoute, toMin } from '@/lib/plan';
import { km } from '@/lib/data/catalog';
import { addHotelStop, back, closeSheet, currentTrip, dayDate, edit, go, md, moveStopToDay, openSheet, placeMap, regenerate, removeStop, reorderStop, setFixedTime, setLeg, setMemo, setStay, setTab, toast, tripDays, uid, useStore, WEEK } from '../store';
import TripMap, { DAY_COLORS } from '../TripMap';
import { Avatar, fx, Header, Icon, PlacePhoto, Sheet, SheetHead, TabBar } from '../ui';

const MARK = { hotel: 'H', arrive: '✈', depart: '✈', custom: '★' };

export function anchorsFor(trip, dayIdx, days) {
  const sp = trip.spots || {};
  const on = trip.anchorsOn !== false;
  const hotel = on && sp.hotel ? { ...sp.hotel, mark: 'H' } : null;
  const start = on && dayIdx === 0 && sp.arrive ? { ...sp.arrive, mark: '✈' } : hotel;
  const end = on && dayIdx === days - 1 && sp.depart ? { ...sp.depart, mark: '✈' } : null;
  return { start, end, hotel };
}

export function useDayView(trip, day) {
  const days = tripDays(trip);
  const byId = useMemo(() => placeMap(trip), [trip]);
  const shown = day === 'all' ? Array.from({ length: days }, (_, i) => i) : [day];
  const groups = shown.map((d) => {
    const rows = dayRows(trip, d, byId);
    const stopRows = rows.filter((r) => r.type === 'stop');
    const first = rows[0]?.type !== 'stop' ? rows[0] : null;
    const last = rows.length > 1 && rows[rows.length - 1].type !== 'stop' ? rows[rows.length - 1] : null;
    const mk = (r) => (r?.at ? { ...r.at, id: r.at.id || `${r.type}-${r.at.lat}`, mark: r.type === 'air' ? '✈' : 'H' } : null);
    return { d, rows, start: mk(first), end: mk(last), sch: { stops: stopRows.map((r) => ({ place: r.place, time: fmtTime(r.time), move: r.move })) } };
  });
  const layers = groups.map((g) => ({
    ...(day === 'all' ? DAY_COLORS[g.d % DAY_COLORS.length] : { color: '#43302E', fill: '#B5CFE4' }),
    stops: g.sch.stops.map((s) => s.place),
    start: g.start, end: g.end,
  }));
  const anchors = [];
  groups.forEach((g) => [g.start, g.end].forEach((a) => { if (a && !anchors.some((x) => x.lat === a.lat && x.lng === a.lng)) anchors.push(a); }));
  return { days, byId, groups, layers, anchors };
}

export function DayTabs({ trip, day, setDay, compact }) {
  const days = tripDays(trip);
  return (
    <div role="tablist" aria-label="날짜" className="hscroll" style={{ padding: compact ? 4 : '12px 20px 6px' }}>
      {Array.from({ length: days }, (_, i) => {
        const d = dayDate(trip, i);
        return <button key={i} role="tab" className="chip" aria-selected={day === i} onClick={() => { fx('tap'); setDay(i); }}>{compact ? `Day ${i + 1}` : `Day ${i + 1} · ${WEEK[d.getDay()]}`}</button>;
      })}
      <button role="tab" className="chip" aria-selected={day === 'all'} onClick={() => { fx('tap'); setDay('all'); }}>All</button>
    </div>
  );
}

/** 시간 직접 입력: 숫자만 쳐도 돼요 (1900 → 19:00). 비우면 자동 시간으로 돌아가요. */
export function TimeInput({ value, fixed, onCommit, label, className = 'time-in', style }) {
  const [draft, setDraft] = useState(null);
  const shown = draft ?? fmtTime(value);
  const commit = () => {
    if (draft == null) return;
    const txt = draft.trim();
    setDraft(null);
    if (!txt) { onCommit(null); return; }
    const v = toMin(txt);
    if (v == null) { toast('시간은 19:00처럼 넣어 주세요'); return; }
    if (v !== value || !fixed) onCommit(v);
  };
  return (
    <input type="text" inputMode="numeric" maxLength={5} aria-label={label} className={className} style={style} data-fixed={fixed ? '' : undefined}
      value={shown}
      onFocus={(e) => { setDraft(fmtTime(value)); requestAnimationFrame(() => e.target.select()); }}
      onChange={(e) => setDraft(e.target.value.replace(/[^0-9:]/g, '').slice(0, 5))}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setDraft(null); e.currentTarget.blur(); } }} />
  );
}

function MoveLine({ r, d }) {
  return (
    <button className="flex gap8 tiny" aria-label={`${r.from || '앞 장소'}에서 ${r.name}까지 이동 수단 바꾸기 · 지금 ${r.move}`} onClick={() => { fx('tap'); openSheet({ type: 'leg', key: r.key, d }); }}
      style={{ alignSelf: 'flex-start', minHeight: 26, padding: '0 6px 0 37px', border: 'none', background: 'transparent', color: r.legCustom ? '#4F7A9E' : 'var(--sub)', fontWeight: r.legCustom ? 600 : 400, cursor: 'pointer', alignItems: 'center' }}>
      <span style={{ width: 2, height: 16, background: 'var(--line2)' }} />{r.move}<Icon name="down" size={11} />
    </button>
  );
}

/** 구간 이동 수단: 도보·택시·지하철·직행 열차·버스, 걸리는 시간도 직접 */
export function LegSheet() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const key = ui.sheet?.key, d = ui.sheet?.d ?? 0;
  const byId = placeMap(trip);
  const row = dayRows(trip, d, byId).find((x) => x.key === key);
  const cur = trip.legs?.[key] || null;
  const [mode, setMode] = useState(cur?.mode || null);
  const [mins, setMins] = useState(cur?.mins != null ? String(cur.mins) : '');
  if (!row) return null;
  const save = () => {
    fx('done');
    if (!mode) setLeg(key, null);
    else { const m = Number(mins); setLeg(key, { mode, ...(m > 0 ? { mins: Math.round(m) } : {}) }); }
    closeSheet();
    toast(mode ? `${mode}로 바꿨어요. 뒤 시간도 다시 계산했어요` : '이동 수단을 자동으로 돌렸어요');
  };
  return (
    <Sheet label="이동 수단">
      <SheetHead title="이동 수단" sub={`${row.from || '앞 장소'} → ${row.name}`} />
      <div className="chips">
        <button className="chip" aria-pressed={!mode} onClick={() => { fx('tap'); setMode(null); setMins(''); }}>자동</button>
        {LEG_MODES.map((m) => <button key={m} className="chip" aria-pressed={mode === m} onClick={() => { fx('tap'); setMode(m); }}>{m}</button>)}
      </div>
      {mode && (
        <label className="stack gap8"><span className="lab">걸리는 시간 (분) · 비우면 거리로 어림해요</span>
          <input className="text-in" type="number" inputMode="numeric" min="1" value={mins} onChange={(e) => setMins(e.target.value)} placeholder="예: 45" style={{ fontSize: 17, fontWeight: 700 }} />
        </label>
      )}
      <span className="tiny muted">지금: {row.move}</span>
      <button className="btn btn-point block" onClick={save}>정하기</button>
    </Sheet>
  );
}

function DayList({ trip, g, all, color }) {
  const box = useRef(null);
  const [drag, setDrag] = useState(null); // { from, to, rects }
  const stops = g.rows.filter((r) => r.type === 'stop');
  const order = stops.map((_, i) => i);
  if (drag) { const [x] = order.splice(drag.from, 1); order.splice(drag.to, 0, x); }
  let si = 0;
  const startDrag = (e, i) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* */ }
    const rects = [...box.current.querySelectorAll('[data-stop]')].map((el) => el.getBoundingClientRect());
    setDrag({ from: i, to: i, rects });
  };
  const moveDrag = (e) => {
    if (!drag) return;
    const y = e.clientY;
    const to = drag.rects.filter((r, k) => k !== drag.from && r.top + r.height / 2 < y).length;
    if (to !== drag.to) setDrag({ ...drag, to });
  };
  const endDrag = () => {
    if (!drag) return;
    const { from, to } = drag;
    setDrag(null);
    if (from !== to) { fx('add'); reorderStop(g.d, from, to); toast('순서를 바꿨어요'); }
  };
  const rowView = (r, label) => (
    <div className="flex gap8" style={{ minHeight: 52 }}>
      {r.type === 'stop'
        ? <button className="grip" aria-label={`${r.name} 순서 옮기기 (끌어서 옮겨요)`} onPointerDown={(e) => startDrag(e, r.idx)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}><Icon name="grip" size={18} stroke={3.2} /></button>
        : <span style={{ width: 22, flex: 'none' }} />}
      {r.type === 'stop'
        ? (r.place?.source === 'hotel'
          ? <span className="num anchor-num" style={color ? { borderColor: color.color } : null}>H</span>
          : <span className="num" style={color ? { background: color.fill, border: `2px solid ${color.color}` } : null}>{label}</span>)
        : <span className="num anchor-num" style={color ? { borderColor: color.color } : null}>{r.type === 'air' ? <Icon name="plane" size={15} /> : 'H'}</span>}
      <button className="grow row-btn stack" style={{ gap: 0, minWidth: 0, padding: '4px 0' }} onClick={() => { fx('tap'); if (r.type === 'stop') openSheet({ type: 'stop', id: r.key, d: g.d }); else go('tripsetup'); }}>
        <span className="ellipsis" style={{ fontSize: 15, fontWeight: 600 }}>{r.name}</span>
        <span className="tiny" style={{ color: r.late ? 'var(--danger)' : 'var(--sub)', fontWeight: r.late ? 600 : 400 }}>{r.meta}{trip.addedBy?.[r.key] ? ` · ${trip.addedBy[r.key]} 담음` : ''}</span>
        {r.memo && <span className="tiny ellipsis" style={{ color: '#4F7A9E' }}>메모 · {r.memo}</span>}
      </button>
      <span className="stack" style={{ alignItems: 'flex-end', gap: 0, flex: 'none' }}>
        <TimeInput value={r.time} fixed={r.fixed} label={`${r.name} 방문 시간`} onCommit={(v) => { fx('tap'); setFixedTime(r.key, v); if (v != null) toast(`${r.name} ${fmtTime(v)}로 정했어요`); }} />
      </span>
    </div>
  );
  return (
    <li className="stack">
      {all && <div className="flex gap8" style={{ padding: '14px 0 2px', fontSize: 14, fontWeight: 700 }}><span className="dot" style={{ background: color.color }} />Day {g.d + 1} {md(dayDate(trip, g.d))}<span className="tiny muted" style={{ fontWeight: 500 }}>{stops.length}곳</span></div>}
      <div ref={box} className="stack">
        {g.rows.map((r) => {
          if (r.type !== 'stop') return (
            <div key={r.key} className="stack">
              {r.move && <MoveLine r={r} d={g.d} />}
              {rowView(r)}
            </div>
          );
          const pos = si++;
          const sr = stops[order[pos]];
          const num = order.slice(0, pos + 1).filter((k) => stops[k].place?.source !== 'hotel').length;
          const isDragged = drag && order[pos] === drag.from;
          return (
            <div key={sr.key} data-stop="" className={`stack${isDragged ? ' dragging' : ''}`}>
              {sr.move && (drag ? <span style={{ height: 26 }} /> : <MoveLine r={sr} d={g.d} />)}
              {rowView(sr, num)}
            </div>
          );
        })}
        {!stops.length && <span className="small muted" style={{ padding: '10px 0 4px 30px' }}>아직 담은 곳이 없어요. 탐색에서 담아 보세요.</span>}
      </div>
      <button className="link small" style={{ alignSelf: 'flex-start', margin: '6px 0 0 30px', minHeight: 32, display: 'flex', alignItems: 'center', gap: 6 }}
        onClick={() => { fx('add'); if (!trip.spots?.hotel) { toast('먼저 숙소를 정해 주세요'); go('tripsetup'); return; } addHotelStop(g.d); toast(`Day ${g.d + 1} 중간에 숙소 들르기를 넣었어요. 끌어서 옮길 수 있어요`); }}>
        <Icon name="hotel" size={15} />{all ? `Day ${g.d + 1}에 ` : ''}중간에 숙소 들르기
      </button>
    </li>
  );
}

export default function Itinerary() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const [day, setDay] = useState(0);
  const view = useDayView(trip, day === 'all' ? 'all' : Math.min(day, tripDays(trip) - 1));
  const city = cityById(trip.cityId);
  const members = trip.shared ? ui.shareInfo?.members || [] : [];
  const d0 = dayDate(trip, 0), dl = dayDate(trip, view.days - 1);
  const cur = day === 'all' ? null : Math.min(day, view.days - 1);
  const count = view.groups.reduce((n, g) => n + g.sch.stops.length, 0);
  const tidy = () => {
    fx('done');
    const list = view.groups.map((g) => g.d);
    edit('동선 순서를 정리했어요', (t) => { const by = placeMap(t); list.forEach((d) => { const { start } = anchorsFor(t, d, tripDays(t)); t.days[d] = orderRoute(t.days[d] || [], by, start); }); });
    toast('가까운 곳끼리 순서를 정리했어요. 직접 정한 시간은 그대로예요');
  };

  return (
    <div className="screen">
      <header className="flex gap10 pad" style={{ padding: 'calc(var(--safe-t) + 12px) 20px 10px', alignItems: 'center' }}>
        <div className="grow stack" style={{ gap: 2, minWidth: 0 }}>
          <h1 className="title">{city.name} 일정</h1>
          <span className="small muted">{md(d0)} – {md(dl)} · {trip.who}랑</span>
        </div>
        {members.length > 0 && <div className="flex" aria-label={`함께 쓰는 사람 ${members.length}명`}>{members.slice(0, 3).map((m, i) => <span key={m.id} style={{ marginLeft: i ? -8 : 0 }}><Avatar name={m.name} color={m.color} /></span>)}</div>}
        <button className="btn xs btn-line" style={{ flex: 'none' }} onClick={() => { fx('tap'); go('tripsetup'); }}><Icon name="plane" size={16} />항공편 · 숙소</button>
      </header>
      <div className="scroll">
        <div style={{ padding: '0 16px' }}>
          <TripMap layers={view.layers} anchors={view.anchors} mapsKey={ui.config?.mapsKey} height={210} label={day === 'all' ? '전체 일정 동선이 날짜별 색으로 표시된 지도 · 공항과 숙소 포함' : `Day ${cur + 1} 동선 지도 · 공항과 숙소 포함`}>
            {day === 'all' && <div className="map-legend" aria-label="날짜별 색">{view.groups.map((g) => <span key={g.d} className="flex" style={{ gap: 4 }}><span className="dot" style={{ background: DAY_COLORS[g.d % DAY_COLORS.length].color }} />Day {g.d + 1}</span>)}</div>}
            <button aria-label="지도 크게 보기" onClick={() => { fx('tap'); go('map', { day }); }} style={{ position: 'absolute', right: 10, top: 10, width: 40, height: 40, borderRadius: 12, border: 'none', background: '#FFFFFF', boxShadow: '0 2px 8px rgba(67,48,46,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="expand" size={18} /></button>
          </TripMap>
        </div>
        <DayTabs trip={trip} day={day} setDay={setDay} />
        <div className="flex gap8" style={{ padding: '2px 20px 4px', alignItems: 'center' }}>
          <span className="grow tiny muted">{day === 'all' ? `${view.days}일 동안 ` : ''}{count}곳 · 시간은 눌러서 고쳐요</span>
          <button className="btn xs btn-line" onClick={() => { fx('tap'); go('personalize'); }}><Icon name="sliders" size={15} />취향</button>
          <button className="btn xs btn-line" onClick={tidy}><Icon name="tidy" size={15} />동선 순서 정리</button>
        </div>
        <ol className="stack" style={{ listStyle: 'none', margin: 0, padding: '2px 20px 20px' }}>
          {view.groups.map((g) => <DayList key={g.d} trip={trip} g={g} all={day === 'all'} color={day === 'all' ? DAY_COLORS[g.d % DAY_COLORS.length] : null} />)}
          {!trip.spots?.hotel && (
            <li style={{ paddingTop: 8 }}><button className="card-soft flex gap10" style={{ width: '100%', border: 'none', textAlign: 'left', color: 'var(--ink)' }} onClick={() => { fx('tap'); go('tripsetup'); }}><Icon name="hotel" size={20} /><span className="grow small">숙소와 항공편을 넣으면 공항·숙소까지 동선에 넣고 이동 시간을 계산해요</span><Icon name="next" size={16} /></button></li>
          )}
          <li style={{ paddingTop: 12 }}><button className="btn sm block" style={{ background: '#FFFFFF', border: '1.5px dashed #C9B9B3', color: 'var(--ink)', fontWeight: 600 }} onClick={() => { fx('tap'); setTab('explore'); }}>+ 장소 추가</button></li>
        </ol>
      </div>
      <TabBar />
    </div>
  );
}

/** 장소 하나 설정: 시간, 머무는 시간, 순서, 다른 날, 메모 */
export function StopSheet() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const id = ui.sheet?.id;
  const byId = placeMap(trip);
  const p = byId[id];
  const d = (trip.days || []).findIndex((l) => (l || []).includes(id));
  const [memo, setMemoText] = useState(trip.memo?.[id] || '');
  if (!p || d < 0) return null;
  const rows = dayRows(trip, d, byId);
  const row = rows.find((r) => r.key === id);
  const idx = trip.days[d].indexOf(id);
  const days = tripDays(trip);
  const stay = trip.stay?.[id] ?? p.mins;
  const saveMemo = () => { if ((trip.memo?.[id] || '') !== memo.trim()) setMemo(id, memo.trim()); };
  return (
    <Sheet label={`${p.name} 설정`} onClose={() => { saveMemo(); closeSheet(); }}>
      <SheetHead title={p.name} sub={`${p.kind} · Day ${d + 1}의 ${idx + 1}번째`} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <label className="stack gap8"><span className="lab">방문 시간</span><TimeInput className="text-in" style={{ fontSize: 17, fontWeight: 700 }} value={row?.time} fixed={row?.fixed} label="방문 시간" onCommit={(v) => { setFixedTime(id, v); }} /></label>
        <label className="stack gap8"><span className="lab">머무는 시간 (분)</span>
          <input className="text-in" type="number" inputMode="numeric" min="10" step="10" defaultValue={stay} key={stay} style={{ fontSize: 17, fontWeight: 700 }}
            onBlur={(e) => { const v = Math.max(10, Math.round(Number(e.target.value) || 0)); if (v !== stay) setStay(id, v); }} />
        </label>
      </div>
      <div className="flex between" style={{ marginTop: -4 }}>
        <span className="tiny muted">{row?.fixed ? '' : '앞 장소와 이동 시간으로 자동 계산했어요'}</span>
        {row?.fixed && <button className="link small" onClick={() => { fx('tap'); setFixedTime(id, null); }}>자동 시간으로</button>}
      </div>
      <div className="stack gap8">
        <span className="lab">다른 날로 옮기기</span>
        <div className="chips">
          {Array.from({ length: days }, (_, k) => k).filter((k) => k !== d).map((k) => (
            <button key={k} className="chip" onClick={() => { fx('add'); moveStopToDay(id, k); closeSheet(); toast(`${p.name}을(를) Day ${k + 1}로 옮겼어요`); }}>Day {k + 1}</button>
          ))}
        </div>
      </div>
      <label className="stack gap8"><span className="lab">메모</span><input className="text-in" value={memo} onChange={(e) => setMemoText(e.target.value)} onBlur={saveMemo} placeholder="예: 입장권 미리 사기" /></label>
      <div className="flex gap8">
        <button className="btn sm btn-line" style={{ color: 'var(--danger)' }} onClick={() => { fx('tap'); removeStop(id); closeSheet(); toast(`${p.name}을(를) 일정에서 뺐어요`); }}>빼기</button>
        <button className="btn sm btn-line" onClick={() => { saveMemo(); fx('tap'); openSheet({ type: 'place', id }); }}><Icon name="photo" size={16} />사진·후기</button>
        <button className="btn sm btn-point grow" onClick={() => { saveMemo(); fx('done'); closeSheet(); }}>완료</button>
      </div>
    </Sheet>
  );
}

export function MapFull() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const init = ui.params?.day ?? 'all';
  const [day, setDay] = useState(init);
  const view = useDayView(trip, day === 'all' ? 'all' : Math.min(day, tripDays(trip) - 1));
  const allStops = view.groups.flatMap((g) => g.sch.stops.map((s, i) => ({ ...s, d: g.d, i })));
  const [sel, setSel] = useState(null);
  const pick = allStops.find((s) => s.place.id === sel) || allStops[0];
  return (
    <div className="full">
      <TripMap layers={view.layers} anchors={view.anchors} mapsKey={ui.config?.mapsKey} height={typeof window !== 'undefined' ? Math.min(window.innerHeight, 900) : 800} radius={0} selectedId={pick?.place.id} onSelect={setSel} label="크게 보는 동선 지도">
        <div className="flex gap8" style={{ position: 'absolute', left: 12, right: 12, top: 'calc(var(--safe-t) + 12px)' }}>
          <button className="icon-btn" aria-label="지도 닫기" onClick={() => { fx('tap'); back(); }} style={{ background: '#FFFFFF', boxShadow: '0 2px 10px rgba(67,48,46,0.16)' }}><Icon name="back" size={20} /></button>
          <div className="grow" style={{ borderRadius: 24, background: '#FFFFFF', boxShadow: '0 2px 10px rgba(67,48,46,0.16)' }}><DayTabs trip={trip} day={day} setDay={(d) => { setDay(d); setSel(null); }} compact /></div>
        </div>
        {pick && (
          <article className="flex gap12" style={{ position: 'absolute', left: 12, right: 12, bottom: 'calc(24px + var(--safe-b))', borderRadius: 22, background: '#FFFFFF', boxShadow: '0 8px 28px rgba(67,48,46,0.2)', padding: 12 }}>
            <span style={{ width: 64, flex: 'none' }}><PlacePhoto place={pick.place} height={64} radius={14} label={false} /></span>
            <span className="grow stack" style={{ gap: 2 }}>
              <span className="tiny muted" style={{ fontWeight: 600 }}>Day {pick.d + 1} · {pick.i + 1}번째 · {pick.place.kind} · {pick.time}</span>
              <span className="ellipsis" style={{ fontSize: 16, fontWeight: 700 }}>{pick.place.name}</span>
              <span className="small muted">{pick.move || '첫 장소'}</span>
            </span>
            <button className="btn xs btn-point" onClick={() => { fx('tap'); openSheet({ type: 'place', id: pick.place.id }); }}>상세</button>
          </article>
        )}
      </TripMap>
    </div>
  );
}

export function SpotSheet() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const [tab, setTab_] = useState(ui.sheet?.target || 'hotel');
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState(null);
  const [name, setName] = useState('');
  const presets = spotsOf(trip.cityId);
  const center = cityCenter(trip.cityId);
  const TABS = [['hotel', '숙소'], ['arrive', '도착'], ['depart', '출발'], ['custom', '그 밖에']];
  const save = (spot) => {
    fx('done');
    const s = { id: spot.id || uid(), name: spot.name, lat: spot.lat, lng: spot.lng, kind: tab, address: spot.address || '' };
    edit(`${TABS.find((t) => t[0] === tab)[1]} 위치를 ${s.name}(으)로 정했어요`, (t) => {
      t.spots = t.spots || {};
      if (tab === 'custom') {
        const p = { id: `my:${s.id}`, cityId: t.cityId, name: s.name, en: s.name, kind: '내 장소', area: s.address || '내가 추가', desc: '내가 추가한 장소', tags: [], famous: false, romantic: false, easy: true, vibe: 'quiet', mins: 60, slot: 'any', lat: s.lat, lng: s.lng, source: 'my' };
        t.extra = { ...(t.extra || {}), [p.id]: p };
        t.days[0] = [...(t.days[0] || []), p.id];
      } else t.spots[tab] = s;
    });
    toast(tab === 'custom' ? `${s.name}을(를) Day 1에 담았어요` : '저장했어요. 이동 시간을 다시 계산했어요');
    closeSheet();
  };
  const search = async (e) => {
    e?.preventDefault();
    if (!q.trim()) return;
    if (!ui.config?.places) { setResults([]); return; }
    setBusy(true);
    try {
      const r = await fetch(`/api/places/search?q=${encodeURIComponent(q)}&city=${trip.cityId}&lat=${center.lat}&lng=${center.lng}&max=6`);
      const j = await r.json();
      setResults(j.places || []);
    } catch { setResults([]); }
    setBusy(false);
  };
  const isAir = tab === 'arrive' || tab === 'depart';
  const current = tab !== 'custom' ? trip.spots?.[tab] : null;
  return (
    <Sheet label="동선에 쓸 위치 추가" tall>
      <SheetHead title="동선에 쓸 위치" sub="이동 시간은 이 위치에서부터 계산해요" />
      <div className="seg" role="tablist" aria-label="위치 종류">
        {TABS.map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => { fx('tap'); setTab_(id); setResults(null); setPin(null); }}>{l}</button>)}
      </div>
      <div className="scroll stack gap12">
        {current && (
          <div className="card-soft flex gap10" style={{ padding: '12px 14px' }}>
            <span className="tile" style={{ background: '#FFFFFF' }}>{MARK[tab]}</span>
            <span className="grow stack" style={{ gap: 0 }}><span className="tiny muted">지금 저장된 곳</span><b className="ellipsis">{current.name}</b></span>
            <button className="link" onClick={() => { edit(null, (t) => { t.spots[tab] = null; }); toast('지웠어요'); }}>지우기</button>
          </div>
        )}
        {isAir ? (
          <div className="stack gap10">
            <h3 className="sec-title" style={{ margin: 0 }}>{cityById(trip.cityId).name} 근처 공항 · 역</h3>
            {presets.map((a) => (
              <button key={a.id} className="card-line flex gap12" style={{ textAlign: 'left', minHeight: 64 }} onClick={() => save(a)}>
                <span className="tile"><Icon name={a.kind === 'airport' ? 'plane' : 'cal'} size={18} /></span>
                <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>{a.name}</b><span className="tiny muted">{a.sub}</span></span>
              </button>
            ))}
            <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>{tab === 'arrive' ? 'Day 1 첫 장소는 도착 공항에서부터 이동 시간을 계산해요.' : '마지막 날은 마지막 장소에서 공항까지 가는 시간을 보여 줘요.'}</p>
          </div>
        ) : (
          <div className="stack gap12">
            <form onSubmit={search} className="field"><Icon name="search" size={18} color="var(--sub)" /><label className="sr" htmlFor="spotq">{tab === 'hotel' ? '호텔 이름이나 주소 검색' : '장소 이름이나 주소 검색'}</label><input id="spotq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'hotel' ? '호텔 이름이나 주소 검색' : '장소 이름이나 주소 검색'} enterKeyHint="search" /></form>
            {busy && <span className="small muted">찾는 중…</span>}
            {results && !ui.config?.places && <span className="small muted">장소 검색은 구글 장소 키를 넣으면 켜져요. 아래 지도에서 직접 찍어 주세요.</span>}
            {results?.length === 0 && ui.config?.places && <span className="small muted">찾지 못했어요. 지도에서 직접 찍어 주세요.</span>}
            {results?.map((r) => (
              <button key={r.id} className="row row-btn" onClick={() => save({ id: r.googleId, name: r.name, lat: r.lat, lng: r.lng, address: r.area })}>
                <span className="tile">{tab === 'hotel' ? 'H' : '★'}</span>
                <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>{r.name}</b><span className="tiny muted">{r.area}</span></span>
              </button>
            ))}
            <h3 className="sec-title" style={{ margin: '6px 0 0' }}>지도에서 직접 찍기</h3>
            <TripMap layers={[{ color: '#43302E', fill: '#B5CFE4', stops: pin ? [{ id: 'pin', name: name || '여기', lat: pin.lat, lng: pin.lng }] : [] }]} anchors={pin ? [] : [{ ...center, name: '도시 중심', mark: '·' }]} height={220} mapsKey={ui.config?.mapsKey} onPick={(lat, lng) => { fx('tap'); setPin({ lat, lng }); }} label="위치를 찍는 지도" />
            <span className="tiny muted">{pin ? '찍은 곳에 이름을 붙여 저장하세요' : '지도를 눌러 위치를 찍으세요'}</span>
            <input className="text-in" placeholder={tab === 'hotel' ? '숙소 이름 (예: 바닷가 호텔)' : '장소 이름'} value={name} onChange={(e) => setName(e.target.value)} aria-label="이름" />
            <button className="btn btn-point block" disabled={!pin || !name.trim()} onClick={() => save({ name: name.trim(), lat: pin.lat, lng: pin.lng })}>저장하고 동선 다시 계산</button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function Personalize() {
  const { state } = useStore();
  const trip = currentTrip(state);
  const [p, setP] = useState(trip.prefs);
  const toggle = (k, v) => { fx('tap'); setP({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }); };
  return (
    <div className="full">
      <Header title="여행 취향" />
      <div className="scroll pad stack gap24" style={{ paddingTop: 8, paddingBottom: 16 }}>
        <p className="small muted" style={{ margin: 0, fontSize: 14 }}>고른 취향에 맞춰 탐색 추천과 일정 순서가 바뀌어요.</p>
        <section className="stack gap10">
          <h2 className="h2" style={{ fontSize: 15 }}>좋아하는 것 <span className="small muted" style={{ fontWeight: 500 }}>여러 개 골라도 돼요</span></h2>
          <div className="chips">{LIKES.map((l) => <button key={l} className="chip" aria-pressed={p.likes.includes(l)} onClick={() => toggle('likes', l)}>{l}</button>)}</div>
        </section>
        <section className="stack gap10">
          <h2 className="h2" style={{ fontSize: 15 }}>여행 속도</h2>
          <div className="seg" role="radiogroup" aria-label="여행 속도">{PACES.map((x) => <button key={x} role="radio" aria-checked={p.pace === x} onClick={() => { fx('tap'); setP({ ...p, pace: x }); }}>{x}</button>)}</div>
          <span className="small muted">{PACE_NOTE[p.pace]}</span>
        </section>
        <section className="stack gap10">
          <h2 className="h2" style={{ fontSize: 15 }}>주로 이동은</h2>
          <div className="seg" role="radiogroup" aria-label="이동 수단">{MOVES.map((x) => <button key={x} role="radio" aria-checked={p.move === x} onClick={() => { fx('tap'); setP({ ...p, move: x }); }}>{x}</button>)}</div>
        </section>
        <section className="stack gap10">
          <h2 className="h2" style={{ fontSize: 15 }}>꼭 피하고 싶은 것</h2>
          <div className="chips">{AVOIDS.map((l) => <button key={l} className="chip" aria-pressed={p.avoids.includes(l)} onClick={() => toggle('avoids', l)}>{l}</button>)}</div>
        </section>
      </div>
      <div className="stack gap8" style={{ padding: '12px 24px calc(24px + var(--safe-b))', borderTop: '1px solid var(--line)' }}>
        <button className="btn btn-point block" onClick={() => { fx('done'); regenerate(p); back(); toast('취향에 맞춰 일정을 다시 짰어요'); }}>이 취향으로 일정 다시 짜기</button>
        <button className="btn sm" style={{ background: 'transparent', color: 'var(--sub2)', fontWeight: 600 }} onClick={() => { fx('tap'); edit('취향을 바꿨어요', (t) => { t.prefs = p; }); back(); toast('취향만 저장했어요'); }}>일정은 그대로 두고 저장만</button>
      </div>
    </div>
  );
}

export { countryOf };
