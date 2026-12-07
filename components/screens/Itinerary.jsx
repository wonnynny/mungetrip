'use client';
import { useMemo, useState } from 'react';
import { AVOIDS, cityById, cityCenter, countryOf, LIKES, MOVES, PACE_NOTE, PACES, spotsOf } from '@/lib/data/catalog';
import { orderRoute, schedule } from '@/lib/plan';
import { km } from '@/lib/data/catalog';
import { back, closeSheet, currentTrip, dayDate, edit, go, md, openSheet, placeMap, regenerate, setTab, toast, tripDays, uid, useStore, WEEK } from '../store';
import TripMap, { DAY_COLORS } from '../TripMap';
import { Avatar, fx, Header, Icon, PlacePhoto, Sheet, SheetHead, TabBar } from '../ui';

const MARK = { hotel: 'H', arrive: '✈', depart: '✈', custom: '★' };

export function anchorsFor(trip, dayIdx, days) {
  const sp = trip.spots || {};
  const hotel = sp.hotel ? { ...sp.hotel, mark: 'H' } : null;
  const start = dayIdx === 0 && sp.arrive ? { ...sp.arrive, mark: '✈' } : hotel;
  const end = dayIdx === days - 1 && sp.depart ? { ...sp.depart, mark: '✈' } : null;
  return { start, end, hotel };
}


export function useDayView(trip, day) {
  const days = tripDays(trip);
  const byId = useMemo(() => placeMap(trip), [trip]);
  const shown = day === 'all' ? Array.from({ length: days }, (_, i) => i) : [day];
  const groups = shown.map((d) => {
    const { start, end } = anchorsFor(trip, d, days);
    return { d, start, end, sch: schedule(trip.days[d] || [], trip, byId, { start, end }) };
  });
  const all = groups.flatMap((g) => g.sch.stops.map((s) => s.place)).filter((p) => p?.lat);
  const c = all.length ? { lat: all.reduce((a, p) => a + p.lat, 0) / all.length, lng: all.reduce((a, p) => a + p.lng, 0) / all.length } : null;
  const near = (a) => a && (!c || km(a, c) < 12);
  const layers = groups.map((g) => ({
    ...(day === 'all' ? DAY_COLORS[g.d % DAY_COLORS.length] : { color: '#43302E', fill: '#B5CFE4' }),
    stops: g.sch.stops.map((s) => s.place),
    start: near(g.start) ? g.start : null,
  }));
  const anchors = [];
  groups.forEach((g) => [g.start, g.end].forEach((a) => { if (near(a) && !anchors.some((x) => x.id === a.id)) anchors.push(a); }));
  return { days, byId, groups, layers, anchors };
}

export function DayTabs({ trip, day, setDay, compact }) {
  const days = tripDays(trip);
  return (
    <div role="tablist" aria-label="날짜" className="hscroll" style={{ padding: compact ? 4 : '14px 20px 8px' }}>
      {Array.from({ length: days }, (_, i) => {
        const d = dayDate(trip, i);
        return <button key={i} role="tab" className="chip" aria-selected={day === i} onClick={() => { fx('tap'); setDay(i); }}>{compact ? `Day ${i + 1}` : `Day ${i + 1} · ${WEEK[d.getDay()]}`}</button>;
      })}
      <button role="tab" className="chip" aria-selected={day === 'all'} onClick={() => { fx('tap'); setDay('all'); }}>All</button>
    </div>
  );
}

export default function Itinerary() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const [day, setDay] = useState(0);
  const [editing, setEditing] = useState(false);
  const view = useDayView(trip, day === 'all' ? 'all' : Math.min(day, tripDays(trip) - 1));
  const city = cityById(trip.cityId);
  const members = trip.shared ? ui.shareInfo?.members || [] : [];
  const d0 = dayDate(trip, 0), dl = dayDate(trip, view.days - 1);
  const cur = day === 'all' ? null : Math.min(day, view.days - 1);

  const move = (d, i, dir) => edit(null, (t) => { const a = t.days[d]; const j = i + dir; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; });
  const remove = (d, id) => { fx('tap'); edit(`Day ${d + 1}에서 ${view.byId[id]?.name}을(를) 뺐어요`, (t) => { t.days[d] = t.days[d].filter((x) => x !== id); }); };
  const toDay = (d, id, to) => { fx('add'); edit(`${view.byId[id]?.name}을(를) Day ${to + 1}로 옮겼어요`, (t) => { t.days[d] = t.days[d].filter((x) => x !== id); t.days[to] = [...(t.days[to] || []), id]; }); };
  const tidy = () => {
    fx('done');
    const list = day === 'all' ? view.groups.map((g) => g.d) : [cur];
    edit('동선을 다시 정리했어요', (t) => { const by = placeMap(t); list.forEach((d) => { const { start } = anchorsFor(t, d, tripDays(t)); t.days[d] = orderRoute(t.days[d] || [], by, start); }); });
    toast('가까운 곳끼리 동선을 정리했어요');
  };

  return (
    <div className="screen">
      <header className="flex gap12 pad" style={{ padding: 'calc(var(--safe-t) + 12px) 20px 12px' }}>
        <div className="grow stack" style={{ gap: 2 }}>
          <h1 className="title">{city.name} 일정</h1>
          <span className="small muted">{md(d0)} – {md(dl)} · {trip.who}랑</span>
        </div>
        {members.length > 0 && <div className="flex" aria-label={`함께 쓰는 사람 ${members.length}명`}>{members.slice(0, 3).map((m, i) => <span key={m.id} style={{ marginLeft: i ? -8 : 0 }}><Avatar name={m.name} color={m.color} /></span>)}</div>}
        <button className="icon-btn line" aria-label="일행 초대" onClick={() => { fx('tap'); go('together'); }}><Icon name="invite" size={18} /></button>
      </header>
      <div className="scroll">
        <div style={{ padding: '0 16px' }}>
          <TripMap layers={view.layers} anchors={view.anchors} mapsKey={ui.config?.mapsKey} label={day === 'all' ? '전체 일정 동선이 날짜별 색으로 표시된 지도' : `Day ${cur + 1} 동선 지도`}>
            {day === 'all' && <div className="map-legend" aria-label="날짜별 색">{view.groups.map((g) => <span key={g.d} className="flex" style={{ gap: 4 }}><span className="dot" style={{ background: DAY_COLORS[g.d % DAY_COLORS.length].color }} />Day {g.d + 1}</span>)}</div>}
            <button aria-label="지도 크게 보기" onClick={() => { fx('tap'); go('map', { day }); }} style={{ position: 'absolute', right: 10, top: 10, width: 40, height: 40, borderRadius: 12, border: 'none', background: '#FFFFFF', boxShadow: '0 2px 8px rgba(67,48,46,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="expand" size={18} /></button>
          </TripMap>
        </div>
        <DayTabs trip={trip} day={day} setDay={setDay} />
        <div className="hscroll" style={{ padding: '2px 20px 6px' }}>
          <button className="btn xs btn-line" onClick={() => { fx('tap'); openSheet({ type: 'spot', target: 'hotel' }); }}><Icon name="hotel" size={16} />{trip.spots?.hotel ? trip.spots.hotel.name.slice(0, 10) : '숙소 · 공항'}</button>
          <button className="btn xs btn-line" onClick={tidy}><Icon name="route" size={16} />동선 정리</button>
          <button className="btn xs btn-line" onClick={() => { fx('tap'); go('personalize'); }}><Icon name="sliders" size={16} />취향</button>
          <button className="btn xs btn-line" aria-pressed={editing} style={editing ? { background: 'var(--sky)', borderColor: 'var(--skyline)' } : null} onClick={() => { fx('tap'); setEditing(!editing); }}><Icon name="edit" size={16} />{editing ? '편집 끝' : '편집'}</button>
        </div>
        <ol className="pad stack" style={{ listStyle: 'none', margin: 0, padding: '4px 20px 20px' }}>
          {view.groups.map((g) => (
            <li key={g.d} className="stack">
              {day === 'all' && <div className="flex gap8" style={{ padding: '14px 0 2px', fontSize: 14, fontWeight: 700 }}><span className="dot" style={{ background: DAY_COLORS[g.d % DAY_COLORS.length].color }} />Day {g.d + 1} {md(dayDate(trip, g.d))}<span className="tiny muted" style={{ fontWeight: 500 }}>{g.sch.stops.length}곳</span></div>}
              <div className="flex gap12" style={{ padding: '8px 0' }}>
                <span className="num" style={{ borderRadius: 9, background: '#FFFFFF', border: '2px solid #43302E', fontSize: 12 }}>{g.start ? g.start.mark : 'H'}</span>
                {g.start ? <span className="grow small muted" style={{ fontSize: 14 }}>{g.start.name}에서 출발 · {g.sch.startTime}</span>
                  : <button className="grow link" style={{ textAlign: 'left', fontSize: 14 }} onClick={() => openSheet({ type: 'spot', target: 'hotel' })}>숙소를 넣으면 이동 시간이 정확해져요</button>}
              </div>
              {g.sch.stops.map((s, i) => {
                const col = day === 'all' ? DAY_COLORS[g.d % DAY_COLORS.length] : null;
                return (
                  <div key={s.place.id} className="stack">
                    {s.move && <span className="flex gap8 tiny muted" style={{ padding: '2px 0 2px 13px' }}><span style={{ width: 2, height: 22, background: 'var(--line2)' }} />{s.move}</span>}
                    <div className="flex gap12" style={{ padding: '6px 0' }}>
                      <span className="num" style={col ? { background: col.fill, border: `2px solid ${col.color}` } : null}>{i + 1}</span>
                      <button className="grow row-btn stack" style={{ gap: 0 }} onClick={() => { fx('tap'); openSheet({ type: 'place', id: s.place.id }); }}>
                        <span className="ellipsis" style={{ fontSize: 15, fontWeight: 600 }}>{s.place.name}</span>
                        <span className="tiny muted">{s.place.kind} · {Math.round(s.place.mins / 6) / 10}시간{trip.addedBy?.[s.place.id] ? ` · ${trip.addedBy[s.place.id]} 담음` : ''}</span>
                      </button>
                      {editing ? (
                        <span className="flex" style={{ gap: 2 }}>
                          <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label="위로" onClick={() => move(g.d, i, -1)}><Icon name="up" size={16} /></button>
                          <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label="아래로" onClick={() => move(g.d, i, 1)}><Icon name="down" size={16} /></button>
                          {view.days > 1 && (
                            <select aria-label="다른 날로 옮기기" value="" onChange={(e) => toDay(g.d, s.place.id, Number(e.target.value))} style={{ height: 34, borderRadius: 10, border: '1.5px solid var(--line2)', background: '#FFFFFF', fontSize: 12 }}>
                              <option value="" disabled>날</option>
                              {Array.from({ length: view.days }, (_, k) => k).filter((k) => k !== g.d).map((k) => <option key={k} value={k}>Day {k + 1}</option>)}
                            </select>
                          )}
                          <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label="빼기" onClick={() => remove(g.d, s.place.id)}><Icon name="trash" size={16} color="var(--danger)" /></button>
                        </span>
                      ) : <span className="small muted" style={{ fontWeight: 600 }}>{s.time}</span>}
                    </div>
                  </div>
                );
              })}
              {g.sch.tail && (
                <div className="stack">
                  <span className="flex gap8 tiny muted" style={{ padding: '2px 0 2px 13px' }}><span style={{ width: 2, height: 22, background: 'var(--line2)' }} />{g.sch.tail.move}</span>
                  <div className="flex gap12" style={{ padding: '6px 0' }}><span className="num" style={{ borderRadius: 9, background: '#FFFFFF', border: '2px solid #43302E', fontSize: 12 }}>✈</span><span className="grow small" style={{ fontSize: 14 }}>{g.sch.tail.place.name} 도착 · {g.sch.tail.time}</span></div>
                </div>
              )}
            </li>
          ))}
          <li style={{ paddingTop: 12 }}><button className="btn sm block" style={{ background: '#FFFFFF', border: '1.5px dashed #C9B9B3', color: 'var(--ink)', fontWeight: 600 }} onClick={() => { fx('tap'); setTab('explore'); }}>+ 장소 추가</button></li>
        </ol>
      </div>
      <TabBar />
    </div>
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
