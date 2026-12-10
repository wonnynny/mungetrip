'use client';
import { useMemo, useState } from 'react';
import { cityById, cityCenter, km, spotsOf } from '@/lib/data/catalog';
import { fmtTime, toMin } from '@/lib/plan';
import { back, currentTrip, dayDate, edit, go, md, openSheet, toast, tripDays, useStore, WEEK } from '../store';
import TripMap from '../TripMap';
import { fx, Header, Icon, Stars, Toggle } from '../ui';
import { seen } from './Explore';

const BUFFERS = [[180, '3시간'], [120, '2시간'], [90, '1시간 30분'], [60, '1시간']];
const tidyTime = (v) => { const m = toMin(v); return m == null ? '' : fmtTime(m); };

function FlightBox({ title, value, onChange, onCommit, airports, airport, onAirport, airportLabel }) {
  const set = (k) => (e) => onChange({ ...value, [k]: k === 'no' ? e.target.value.toUpperCase().slice(0, 8) : e.target.value.replace(/[^0-9:]/g, '').slice(0, 5) });
  const fix = () => () => onCommit(value);
  return (
    <section className="stack gap8">
      <h2 className="h2" style={{ fontSize: 15 }}>{title}</h2>
      <div className="stack gap10" style={{ padding: 12, borderRadius: 16, background: 'var(--softbg)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <label className="stack gap4"><span className="tiny muted" style={{ fontWeight: 600 }}>편명</span><input className="text-in" style={{ height: 44, padding: '0 10px' }} value={value.no || ''} onChange={set('no')} onBlur={fix('no')} placeholder="KE845" autoCapitalize="characters" /></label>
          <label className="stack gap4"><span className="tiny muted" style={{ fontWeight: 600 }}>출발</span><input className="text-in" style={{ height: 44, padding: '0 10px' }} inputMode="numeric" value={value.dep || ''} onChange={set('dep')} onBlur={fix('dep')} placeholder="08:10" /></label>
          <label className="stack gap4"><span className="tiny muted" style={{ fontWeight: 600 }}>도착</span><input className="text-in" style={{ height: 44, padding: '0 10px' }} inputMode="numeric" value={value.arr || ''} onChange={set('arr')} onBlur={fix('arr')} placeholder="09:40" /></label>
        </div>
        <label className="flex gap8" style={{ alignItems: 'center' }}>
          <span className="tiny muted" style={{ fontWeight: 600, flex: 'none' }}>{airportLabel}</span>
          <select value={airport || ''} onChange={(e) => onAirport(e.target.value)} style={{ flex: 1, minWidth: 0, height: 38, borderRadius: 10, border: '1.5px solid var(--line2)', background: '#FFFFFF', fontSize: 14, padding: '0 8px' }}>
            <option value="">동선에 넣지 않기</option>
            {airports.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      </div>
    </section>
  );
}

export function TripSetup() {
  const { state } = useStore();
  const trip = currentTrip(state);
  const airports = spotsOf(trip.cityId);
  const fl = trip.flights || {};
  const [out, setOut] = useState(fl.out || { no: '', dep: '', arr: '' });
  const [ret, setRet] = useState(fl.back || { no: '', dep: '', arr: '' });
  const firstAir = airports.find((a) => a.kind === 'airport') || airports[0];
  const buffer = fl.buffer ?? 120;
  const on = trip.anchorsOn !== false;
  const sp = trip.spots || {};
  const arriveId = sp.arrive?.id || (sp.arriveOff ? '' : firstAir?.id || '');
  const departId = sp.depart?.id || (sp.departOff ? '' : firstAir?.id || '');
  const n = tripDays(trip);
  const d0 = dayDate(trip, 0), dl = dayDate(trip, n - 1);
  const hotel = trip.spots?.hotel;
  const dep = toMin(ret.dep);
  const clean = (f) => ({ no: (f.no || '').toUpperCase(), dep: tidyTime(f.dep), arr: tidyTime(f.arr) });
  // 입력은 칸을 벗어날 때 바로 저장해요 (숙소 찾기에 다녀와도 그대로)
  const commit = (o = out, r = ret, extra = {}) => {
    const co = clean(o), cr = clean(r);
    setOut(co); setRet(cr);
    edit(null, (t) => {
      t.flights = { ...(t.flights || {}), out: co, back: cr, ...extra };
      t.spots = { ...(t.spots || {}) };
      if (!t.spots.arrive && !t.spots.arriveOff && firstAir && (co.no || co.arr)) t.spots.arrive = firstAir;
      if (!t.spots.depart && !t.spots.departOff && firstAir && (cr.no || cr.dep)) t.spots.depart = firstAir;
    });
  };
  const setAirport = (k) => (id) => { fx('tap'); edit(null, (t) => { t.spots = { ...(t.spots || {}), [k]: id ? airports.find((a) => a.id === id) || null : null, [`${k}Off`]: !id }; }); };
  return (
    <div className="full">
      <Header title="항공편 · 숙소" />
      <div className="scroll pad stack gap20" style={{ paddingTop: 4, paddingBottom: 16 }}>
        <FlightBox title={`가는 비행기 · ${md(d0)} (${WEEK[d0.getDay()]})`} value={out} onChange={setOut} onCommit={(v) => commit(v, ret)} airports={airports} airport={arriveId} onAirport={setAirport('arrive')} airportLabel="도착 공항" />
        <div className="stack gap8">
          <FlightBox title={`오는 비행기 · ${md(dl)} (${WEEK[dl.getDay()]})`} value={ret} onChange={setRet} onCommit={(v) => commit(out, v)} airports={airports} airport={departId} onAirport={setAirport('depart')} airportLabel="출발 공항" />
          <label className="flex gap8 small" style={{ alignItems: 'center', color: 'var(--sub2)', flexWrap: 'wrap' }}>
            공항에는 출발
            <select value={buffer} onChange={(e) => commit(out, ret, { buffer: Number(e.target.value) })} style={{ height: 34, borderRadius: 10, border: '1.5px solid var(--line2)', background: '#FFFFFF', fontSize: 13, fontWeight: 600, padding: '0 6px' }}>
              {BUFFERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            전까지 도착하게 맞춰요{dep != null ? ` (${fmtTime(dep - buffer)}까지)` : ''}
          </label>
        </div>
        <section className="stack gap8">
          <h2 className="h2" style={{ fontSize: 15 }}>숙소</h2>
          <button className="card-line flex gap12" style={{ textAlign: 'left', minHeight: 64 }} onClick={() => { fx('tap'); commit(); go('hotelsearch'); }}>
            <span className="num anchor-num" style={{ width: 32, height: 32 }}>H</span>
            <span className="grow stack" style={{ gap: 0, minWidth: 0 }}>
              <b className="ellipsis" style={{ fontSize: 15 }}>{hotel ? hotel.name : '숙소를 정해 주세요'}</b>
              <span className="tiny muted">{hotel ? `${md(d0)} – ${md(dl)} · ${n - 1}박` : '이름으로 찾고 지도에서 위치를 확인한 뒤 골라요'}</span>
            </span>
            <span className="small" style={{ fontWeight: 600, color: '#4F7A9E' }}>{hotel ? '바꾸기' : '찾기'}</span>
          </button>
          {hotel && <button className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => { fx('tap'); edit('숙소를 지웠어요', (t) => { t.spots = { ...(t.spots || {}), hotel: null }; }); }}>숙소 지우기</button>}
        </section>
        <div className="row" style={{ minHeight: 64, borderTop: '1px solid var(--line)', borderBottom: 'none' }}>
          <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>공항과 숙소를 동선에 넣기</b><span className="tiny muted">첫날·마지막 날은 공항, 매일 숙소에서 출발하고 돌아와요</span></span>
          <Toggle on={on} label="공항과 숙소를 동선에 넣기" onChange={(v) => edit(null, (t) => { t.anchorsOn = v; })} />
        </div>
        <p className="tiny muted" style={{ margin: 0, lineHeight: 1.6 }}>편명만으로 시간을 불러오지는 않아요. 항공권에 적힌 시간을 넣어 주세요. 넣은 내용은 바로 저장돼요.</p>
      </div>
      <div style={{ padding: '12px 20px calc(20px + var(--safe-b))', borderTop: '1px solid var(--line)' }}>
        <button className="btn btn-point block" onClick={() => { fx('done'); commit(); back(); toast('일정에 반영했어요'); }}>완료</button>
      </div>
    </div>
  );
}

export function HotelSearch() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const city = cityById(trip.cityId);
  const center = cityCenter(trip.cityId);
  const airport = useMemo(() => spotsOf(trip.cityId).find((a) => a.kind === 'airport'), [trip.cityId]);
  const [q, setQ] = useState('');
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(null);
  const placesOn = !!ui.config?.places;
  const search = async (e) => {
    e?.preventDefault();
    const text = q.trim();
    if (!text) return;
    if (!placesOn) { setList([]); return; }
    setBusy(true); setSel(null);
    try {
      const looksHotel = /호텔|숙소|리조트|게스트|hotel|inn|酒店|宾馆|ホテル/i.test(text);
      const query = `${text}${looksHotel ? '' : ' 호텔'} ${city.nameEn}`;
      const r = await fetch(`/api/places/search?q=${encodeURIComponent(query)}&city=${trip.cityId}&lat=${center.lat}&lng=${center.lng}&max=10`);
      const j = await r.json();
      const res = j.places || [];
      setList(res);
      setSel(res[0]?.id || null);
    } catch { setList([]); }
    setBusy(false);
  };
  const pick = list?.find((p) => p.id === sel);
  const dist = (p) => [`도심까지 ${km(p, center).toFixed(1)}km`, airport ? `공항까지 ${Math.round(km(p, airport))}km` : ''].filter(Boolean).join(' · ');
  const choose = () => {
    if (!pick) return;
    fx('done');
    edit(`숙소를 ${pick.name}(으)로 정했어요`, (t) => { t.spots = { ...(t.spots || {}), hotel: { id: pick.googleId || pick.id, name: pick.name, lat: pick.lat, lng: pick.lng, kind: 'hotel', address: pick.area || '' } }; });
    back();
    toast('숙소를 정했어요. 동선을 다시 계산했어요');
  };
  const layers = useMemo(() => [{ color: '#43302E', fill: '#B5CFE4', stops: list || [], noLine: true }], [list]);
  return (
    <div className="full">
      <Header title="숙소 찾기" />
      <div className="pad" style={{ paddingTop: 0, paddingBottom: 10 }}>
        <form className="field" onSubmit={search}>
          <Icon name="search" size={18} color="var(--sub)" />
          <label className="sr" htmlFor="hotelq">숙소 이름 검색</label>
          <input id="hotelq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="호텔 이름 (예: 하얏트, 샹그릴라)" enterKeyHint="search" />
        </form>
      </div>
      <div className="scroll">
        <div style={{ padding: '0 16px' }}>
          <TripMap layers={layers} anchors={pick ? [] : [{ ...center, name: '도시 중심', mark: '·' }]} height={210} mapsKey={ui.config?.mapsKey} selectedId={sel} onSelect={(id) => { fx('tap'); setSel(id); }} label={pick ? `${pick.name} 위치가 크게 표시된 지도` : '숙소 검색 결과 지도'} />
        </div>
        {pick && (
          <section aria-label="고른 숙소 미리 보기" className="stack gap10" style={{ margin: '10px 16px 0', padding: 14, borderRadius: 18, border: '1.5px solid #9CC6E4', background: 'var(--softbg)' }}>
            <div className="stack" style={{ gap: 2 }}>
              <b style={{ fontSize: 16 }}>{pick.name}</b>
              <span className="tiny muted">{pick.area || ''}{pick.rating ? <> · <Stars rating={pick.rating} count={pick.ratingCount} /></> : null}</span>
              <span className="tiny" style={{ color: 'var(--sub2)' }}>{dist(pick)}</span>
            </div>
            <div className="flex gap8">
              <button className="btn sm btn-line" onClick={() => { fx('tap'); seen.set(pick.id, pick); openSheet({ type: 'place', id: pick.id }); }}>사진·후기 보기</button>
              <button className="btn sm btn-point grow" onClick={choose}>이 숙소로 정하기</button>
            </div>
          </section>
        )}
        <div className="pad stack" style={{ paddingTop: 12, paddingBottom: 20 }}>
          {busy && <span className="small muted">찾는 중…</span>}
          {!placesOn && <span className="small muted">숙소 검색은 구글 장소 키가 있어야 켜져요.</span>}
          {list === null && !busy && placesOn && <span className="small muted">호텔 이름을 검색하면 지점이 여러 곳일 때도 지도에서 위치를 비교하고 고를 수 있어요.</span>}
          {list?.length === 0 && !busy && placesOn && <span className="small muted">찾지 못했어요. 다른 이름이나 중국어 이름으로 찾아보세요.</span>}
          {list?.length > 0 && <span className="tiny muted" style={{ fontWeight: 600, marginBottom: 4 }}>검색 결과 {list.length}곳 · 눌러서 위치 확인</span>}
          {list?.map((p, i) => (
            <button key={p.id} className="row row-btn" aria-pressed={sel === p.id} onClick={() => { fx('tap'); setSel(p.id); }} style={{ borderRadius: 12, padding: '6px 8px', background: sel === p.id ? 'var(--softbg)' : 'transparent' }}>
              <span className="num" style={sel === p.id ? { background: 'var(--point)', color: '#FFFFFF', width: 26, height: 26 } : { width: 26, height: 26 }}>{i + 1}</span>
              <span className="grow stack" style={{ gap: 0, minWidth: 0, textAlign: 'left' }}><b className="ellipsis" style={{ fontSize: 15 }}>{p.name}</b><span className="tiny muted ellipsis">{p.area || dist(p)}</span></span>
              {p.rating ? <span className="tiny muted" style={{ fontWeight: 600 }}>★ {p.rating}</span> : null}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
