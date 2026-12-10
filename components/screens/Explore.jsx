'use client';
import { useEffect, useMemo, useState } from 'react';
import { cityById, cityCenter, countryOf, directionsUrl, KINDS, km, placesOf } from '@/lib/data/catalog';
import TripMap from '../TripMap';
import { rankPlaces } from '@/lib/plan';
import { closeSheet, currentTrip, edit, getUi, openSheet, placeMap, toast, tripDays, uid, useStore } from '../store';
import { fx, Icon, PlacePhoto, Sheet, SheetHead, Stars, TabBar } from '../ui';

const QUERY = {
  추천: (c) => `top things to see in ${c}`, 맛집: (c) => `best local food restaurants in ${c}`, 카페: (c) => `cafes in ${c}`,
  관광: (c) => `tourist attractions in ${c}`, 야경: (c) => `night view spots in ${c}`, 쇼핑: (c) => `shopping streets and malls in ${c}`, 체험: (c) => `things to do activities in ${c}`,
};
const cache = new Map();
export const seen = new Map();

async function googleSearch(q, trip, max = 12) {
  const key = `${trip.cityId}|${q}|${max}`;
  if (cache.has(key)) return cache.get(key);
  const c = cityCenter(trip.cityId);
  const p = fetch(`/api/places/search?q=${encodeURIComponent(q)}&city=${trip.cityId}&lat=${c.lat}&lng=${c.lng}&max=${max}`)
    .then((r) => r.json()).then((j) => { (j.places || []).forEach((x) => seen.set(x.id, x)); return j.places || []; })
    .catch(() => []);
  cache.set(key, p);
  return p;
}

export function whereIs(trip, id) {
  const d = (trip.days || []).findIndex((list) => (list || []).includes(id));
  return d;
}

export function addPlace(place, dayIdx) {
  const trip = currentTrip();
  const days = tripDays(trip);
  let d = dayIdx;
  if (d === undefined || d === null) {
    let best = 0;
    for (let i = 0; i < days; i++) if ((trip.days[i] || []).length < (trip.days[best] || []).length) best = i;
    d = best;
  }
  fx('add');
  edit(`Day ${d + 1}에 ${place.name}을(를) 담았어요`, (t) => {
    if (place.source !== 'local') t.extra = { ...(t.extra || {}), [place.id]: place };
    const list = [...(t.days[d] || [])];
    const by = placeMap(t);
    const eve = list.findIndex((id) => by[id]?.slot === 'evening');
    if (place.slot !== 'evening' && eve >= 0) list.splice(eve, 0, place.id); else list.push(place.id);
    t.days[d] = list;
    if (t.shared) t.addedBy = { ...(t.addedBy || {}), [place.id]: getUi().config?.user?.name || '나' };
  });
  toast(`Day ${d + 1}에 담았어요`);
}
export function removePlace(place) {
  fx('tap');
  edit(`${place.name}을(를) 일정에서 뺐어요`, (t) => { t.days = t.days.map((l) => (l || []).filter((x) => x !== place.id && x !== place.localId)); });
}

export default function Explore() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const city = cityById(trip.cityId);
  const [cat, setCat] = useState('추천');
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState('');
  const [g, setG] = useState({ key: '', list: [], busy: false });
  const placesOn = !!ui.config?.places;
  const local = useMemo(() => {
    const all = rankPlaces(placesOf(trip.cityId), trip);
    if (asked) return all.filter((p) => p.name.includes(asked) || p.en.toLowerCase().includes(asked.toLowerCase()) || p.desc.includes(asked) || p.area.includes(asked));
    if (cat === '추천') return all.slice(0, 12);
    return all.filter((p) => p.kind === cat);
  }, [trip, cat, asked]);

  useEffect(() => {
    if (!placesOn) return;
    const query = asked ? `${asked} ${city.nameEn}` : QUERY[cat](city.nameEn);
    const key = `${trip.cityId}|${query}`;
    let dead = false;
    setG((s) => ({ ...s, key, busy: true }));
    googleSearch(query, trip).then((list) => { if (!dead) setG({ key, list, busy: false }); });
    return () => { dead = true; };
  }, [placesOn, cat, asked, trip.cityId]); // eslint-disable-line react-hooks/exhaustive-deps

  const [pick, setPick] = useState(null);
  const names = new Set(g.list.map((p) => p.name.replace(/\s/g, '')));
  const hotel = trip.spots?.hotel?.lat ? trip.spots.hotel : null;
  const origin = hotel || cityCenter(trip.cityId);
  const distOf = (p) => (p.lat ? `${hotel ? '숙소' : '도심'}에서 ${km(origin, p) < 10 ? km(origin, p).toFixed(1) : Math.round(km(origin, p))}km` : '');
  const showMap = !!asked && g.list.length > 1;
  const layers = useMemo(() => [{ color: '#43302E', fill: '#B5CFE4', stops: showMap ? g.list : [], noLine: true }], [showMap, g.list]);
  const jump = (id) => { fx('tap'); setPick(id); document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const localShown = local.filter((p) => !names.has(p.name.replace(/\s/g, '')));
  const china = countryOf(trip.cityId).code === 'CN';
  return (
    <div className="screen">
      <header className="pad stack gap12" style={{ padding: 'calc(var(--safe-t) + 12px) 20px 0' }}>
        <div className="flex between" style={{ alignItems: 'baseline' }}>
          <h1 className="title">{city.name} 둘러보기</h1>
          <span className="tiny muted">{placesOn ? '구글 지도 정보' : '뭉이 추천'}</span>
        </div>
        <form className="field" onSubmit={(e) => { e.preventDefault(); fx('tap'); setAsked(q.trim()); }}>
          <Icon name="search" size={18} color="var(--sub)" />
          <label className="sr" htmlFor="exq">장소 검색</label>
          <input id="exq" type="search" placeholder="가고 싶은 곳 검색" value={q} enterKeyHint="search" onChange={(e) => { setQ(e.target.value); if (!e.target.value) setAsked(''); }} />
        </form>
      </header>
      <div role="tablist" aria-label="장소 종류" className="hscroll" style={{ padding: '14px 20px 10px', flex: 'none' }}>
        {['추천', ...KINDS].map((k) => <button key={k} role="tab" className="chip" aria-selected={!asked && cat === k} onClick={() => { fx('tap'); setAsked(''); setQ(''); setCat(k); }}>{k}</button>)}
      </div>
      <div className="scroll pad stack gap20" style={{ paddingTop: 4, paddingBottom: 20 }}>
        {asked && <span className="small muted">‘{asked}’ 검색 결과{showMap ? ` ${g.list.length}곳 · 지도 번호를 누르면 그 장소로 가요` : ''}</span>}
        {placesOn && g.busy && <span className="small muted">구글 지도에서 새 장소를 불러오는 중…</span>}
        {showMap && !g.busy && (
          <div style={{ flex: 'none' }}><TripMap layers={layers} anchors={hotel ? [{ ...hotel, mark: 'H' }] : []} height={220} mapsKey={ui.config?.mapsKey} selectedId={pick} onSelect={jump} label={`‘${asked}’ 검색 결과 ${g.list.length}곳의 위치 지도`} /></div>
        )}
        {g.list.map((p, i) => <Card key={p.id} p={p} trip={trip} n={showMap ? i + 1 : null} dist={distOf(p)} on={pick === p.id} />)}
        {placesOn && !g.busy && !g.list.length && <span className="small muted">{china ? '중국 도시는 구글 지도 정보가 적어요. 뭉이 추천 장소를 함께 보여 드릴게요.' : '구글 지도에서 찾은 곳이 없어요.'}</span>}
        {localShown.length > 0 && (placesOn ? <h2 className="sec-title" style={{ margin: '4px 0 -8px' }}>뭉이 추천 장소</h2> : null)}
        {localShown.map((p) => <Card key={p.id} p={p} trip={trip} dist={asked ? distOf(p) : ''} />)}
        <button className="card-soft flex gap12" style={{ border: '1.5px dashed #C9B9B3', background: '#FFFFFF', textAlign: 'left', color: 'var(--ink)', minHeight: 64 }} onClick={() => { fx('tap'); openSheet({ type: 'myplace', name: asked }); }}>
          <span className="tile" style={{ background: 'var(--sky)' }}><Icon name="pin" size={20} /></span>
          <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>찾는 곳이 없나요?</b><span className="tiny muted">지도에서 위치를 찍어 내 장소로 담아요</span></span>
          <Icon name="plus" size={18} />
        </button>
        {!placesOn && <p className="tiny muted" style={{ margin: 0, lineHeight: 1.6 }}>구글 장소 키를 넣으면 실제 사진, 평점, 방문자 후기가 함께 나오고 장소가 자동으로 새로 고쳐져요.</p>}
      </div>
      <TabBar />
    </div>
  );
}

function Card({ p, trip, n, dist, on }) {
  const d0 = whereIs(trip, p.id);
  const d = d0 >= 0 ? d0 : p.localId ? whereIs(trip, p.localId) : -1;
  return (
    <article id={`card-${p.id}`} className="stack gap10" style={on ? { outline: '2px solid #9CC6E4', outlineOffset: 6, borderRadius: 20 } : null}>
      <button className="row-btn" style={{ position: 'relative' }} aria-label={`${n ? `${n}번 ` : ''}${p.name} 사진과 후기 보기`} onClick={() => { fx('tap'); seen.set(p.id, p); openSheet({ type: 'place', id: p.id }); }}>
        <PlacePhoto place={p} height={168} />
        {n && <span className="num" style={{ position: 'absolute', left: 10, top: 10, background: '#FFFFFF', boxShadow: '0 1px 4px rgba(67,48,46,0.25)' }}>{n}</span>}
      </button>
      <div className="flex gap12" style={{ alignItems: 'flex-start' }}>
        <div className="grow stack" style={{ gap: 3, minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{p.name}</h2>
          {(p.area || dist) && <span className="small" style={{ color: 'var(--sub2)', fontWeight: 500 }}><Icon name="pin" size={13} /> {[p.area, dist].filter(Boolean).join(' · ')}</span>}
          <span className="small muted">{p.kind}{p.rating ? ' · ' : ''}{p.rating && <span style={{ color: 'var(--ink)' }}><Stars rating={p.rating} count={p.ratingCount} /></span>}</span>
          {p.desc && <span className="small muted ellipsis">{p.desc}</span>}
        </div>
        {d >= 0
          ? <button className="btn xs btn-sky" aria-pressed="true" onClick={() => removePlace(p)}>Day {d + 1} 담음</button>
          : <button className="btn xs btn-point" onClick={() => addPlace(p)}>+ 담기</button>}
      </div>
    </article>
  );
}

const LANG_NAME = { 'zh-CN': '중국어', 'zh-TW': '중국어(번체)', ja: '일본어', vi: '베트남어', th: '태국어', fr: '프랑스어', en: '영어' };

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 방법으로 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}

function CopyRow({ label, text, big }) {
  return (
    <div className="flex gap10" style={{ alignItems: 'center' }}>
      <span className="muted" style={{ width: 36, flex: 'none', fontSize: 13 }}>{label}</span>
      <span className="grow" lang="zh" style={{ fontSize: big ? 20 : 14, fontWeight: big ? 700 : 500, lineHeight: 1.45, wordBreak: 'break-all', userSelect: 'text' }}>{text}</span>
      <button className="btn xs btn-line" style={{ flex: 'none' }} aria-label={`${label} 복사`} onClick={async () => { fx('tap'); toast((await copyText(text)) ? `${label}을(를) 복사했어요` : '복사하지 못했어요. 길게 눌러 복사해 주세요'); }}>복사</button>
    </div>
  );
}

const detailCache = new Map();
async function loadDetails(place, city) {
  let gid = place.googleId;
  if (!gid) {
    const list = await googleSearch(`${place.en}, ${city.nameEn}`, { cityId: place.cityId || city.id }, 1);
    gid = list[0]?.googleId;
    if (!gid) return null;
  }
  if (detailCache.has(gid)) return detailCache.get(gid);
  const p = fetch(`/api/places/${gid}?city=${place.cityId || ''}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  detailCache.set(gid, p);
  return p;
}

export function PlaceSheet() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const id = ui.sheet?.id;
  const place = placeMap(trip)[id] || seen.get(id);
  const city = cityById(trip.cityId);
  const country = countryOf(trip.cityId);
  const [info, setInfo] = useState(undefined);
  const [idx, setIdx] = useState(0);
  const placesOn = !!ui.config?.places;
  useEffect(() => {
    setInfo(undefined); setIdx(0);
    if (!place || !placesOn || place.source === 'my' || place.source === 'hotel') { setInfo(null); return; }
    let dead = false;
    loadDetails(place, city).then((j) => { if (!dead) setInfo(j); });
    return () => { dead = true; };
  }, [id, placesOn]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!place) return null;
  const d0 = whereIs(trip, place.id);
  const d = d0 >= 0 ? d0 : place.localId ? whereIs(trip, place.localId) : -1;
  const days = tripDays(trip);
  const photos = info?.photos?.length ? info.photos : null;
  const today = info?.hours?.length ? info.hours[(new Date().getDay() + 6) % 7] : null;
  const go = (n) => { const el = document.getElementById('pslider'); if (!el || !photos) return; const i = (idx + n + photos.length) % photos.length; el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' }); setIdx(i); };
  return (
    <div className="full" role="dialog" aria-label={`${place.name} 상세`} style={{ zIndex: 45 }}>
      <div className="scroll">
        <div style={{ position: 'relative', height: 300, background: '#E3EEF6' }}>
          {photos ? (
            <div id="pslider" className="slider" onScroll={(e) => setIdx(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
              {photos.map((ph) => (
                <figure key={ph.name} style={{ margin: 0, position: 'relative' }}>
                  <img src={`/api/photo?name=${encodeURIComponent(ph.name)}&w=1000`} alt={`${place.name} 사진`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                  {ph.by && <figcaption style={{ position: 'absolute', right: 12, bottom: 10, fontSize: 10, color: '#FFFFFF', textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>사진 {ph.by}</figcaption>}
                </figure>
              ))}
            </div>
          ) : <PlacePhoto place={{ ...place, photo: info === undefined ? null : place.photo }} height={300} radius={0} />}
          <button className="icon-btn" aria-label="닫기" onClick={() => { fx('tap'); closeSheet(); }} style={{ position: 'absolute', left: 16, top: 'calc(var(--safe-t) + 16px)', background: '#FFFFFF', boxShadow: '0 2px 8px rgba(67,48,46,0.16)', width: 40, height: 40 }}><Icon name="close" size={18} /></button>
          {photos && photos.length > 1 && (
            <>
              <button className="icon-btn" aria-label="이전 사진" onClick={() => go(-1)} style={{ position: 'absolute', left: 12, top: 130, width: 40, height: 40, background: 'rgba(255,255,255,0.92)' }}><Icon name="back" size={18} /></button>
              <button className="icon-btn" aria-label="다음 사진" onClick={() => go(1)} style={{ position: 'absolute', right: 12, top: 130, width: 40, height: 40, background: 'rgba(255,255,255,0.92)' }}><Icon name="next" size={18} /></button>
              <span style={{ position: 'absolute', left: 0, right: 0, bottom: 14, display: 'flex', justifyContent: 'center', gap: 6 }}>{photos.map((_, k) => <span key={k} style={{ width: k === idx ? 18 : 6, height: 6, borderRadius: 3, background: k === idx ? '#FFFFFF' : 'rgba(255,255,255,0.6)', boxShadow: '0 0 0 1px rgba(67,48,46,0.15)' }} />)}</span>
            </>
          )}
        </div>
        <div className="pad stack gap4" style={{ paddingTop: 20, paddingBottom: 8 }}>
          <span className="small muted">{place.kind}{place.area ? ` · ${place.area}` : ''}</span>
          <h1 className="title" style={{ fontSize: 24 }}>{place.name}</h1>
          {(info?.place?.rating || place.rating) && <span className="small muted" style={{ fontSize: 14 }}><span style={{ color: 'var(--ink)' }}><Stars rating={info?.place?.rating || place.rating} count={info?.place?.ratingCount || place.ratingCount} /></span> · Google</span>}
          {place.desc && <p className="small" style={{ margin: '6px 0 0', color: 'var(--sub2)', lineHeight: 1.6, fontSize: 14 }}>{place.desc}</p>}
        </div>
        <div className="pad stack" style={{ paddingTop: 6 }}>
          {today && <div className="flex gap12" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', fontSize: 14 }}><span className="muted" style={{ width: 72, flex: 'none' }}>영업시간</span><span>{today.replace(/^[^:]+:\s*/, '')}{info.openNow === true ? ' · 지금 영업 중' : info.openNow === false ? ' · 지금은 닫힘' : ''}</span></div>}
          <div className="flex gap12" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', fontSize: 14 }}><span className="muted" style={{ width: 72, flex: 'none' }}>머무는 시간</span><span>약 {Math.round(place.mins / 6) / 10}시간</span></div>
          {info?.local && (info.local.name || info.local.address) && (
            <div className="stack gap8" style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
              <span className="tiny muted" style={{ fontWeight: 700 }}>{LANG_NAME[info.local.lang] || '현지어'}로 보여 주기 · 택시·길 묻기에</span>
              {info.local.name && <CopyRow label="이름" text={info.local.name} big />}
              {info.local.address && <CopyRow label="주소" text={info.local.address} />}
            </div>
          )}
          {(info?.address || place.pay) && <div className="flex gap12" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)', fontSize: 14 }}><span className="muted" style={{ width: 72, flex: 'none' }}>{info?.address ? '주소' : '결제'}</span><span>{info?.address || place.pay}</span></div>}
        </div>
        <section className="pad stack gap12" style={{ paddingTop: 18, paddingBottom: 24 }}>
          <div className="flex between" style={{ alignItems: 'baseline' }}><h2 className="h2">방문자 후기</h2>{info?.reviews?.length > 0 && <span className="tiny muted">Google 제공</span>}</div>
          {info === undefined && placesOn && <span className="small muted">후기를 불러오는 중…</span>}
          {info?.reviews?.map((r, i) => (
            <article key={i} className="stack gap8" style={{ paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
              <div className="flex gap10">
                {r.authorPhoto ? <img src={r.authorPhoto} alt="" width="32" height="32" style={{ borderRadius: 16 }} referrerPolicy="no-referrer" /> : <span aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 16, background: 'var(--softbg)' }} />}
                <span className="grow stack" style={{ gap: 0 }}>
                  {r.authorUrl ? <a href={r.authorUrl} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>{r.author}</a> : <span style={{ fontSize: 13, fontWeight: 600 }}>{r.author}</span>}
                  <span className="tiny muted">{r.rating ? `★ ${r.rating} · ` : ''}{r.when}{r.translated ? ' · 번역됨' : ''}</span>
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#5A4643', whiteSpace: 'pre-line', display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.text}</p>
            </article>
          ))}
          {(info === null || (info && !info.reviews?.length)) && <span className="small muted">{placesOn ? '아직 이 장소의 후기를 찾지 못했어요.' : '구글 장소 키를 넣으면 실제 방문자 후기가 여기에 나와요.'}</span>}
          {info?.mapsUrl && <a href={info.mapsUrl} target="_blank" rel="noreferrer" style={{ fontSize: 14, fontWeight: 600 }}>Google 지도에서 후기 더 보기</a>}
        </section>
      </div>
      <div className="flex gap10" style={{ padding: '12px 20px calc(20px + var(--safe-b))', borderTop: '1px solid var(--line)' }}>
        <a className="icon-btn line" style={{ width: 56, height: 56, borderRadius: 28 }} aria-label={country.mapApp === 'amap' ? '고덕지도로 길찾기' : '구글 지도로 길찾기'} href={directionsUrl(place, country)} target="_blank" rel="noreferrer"><Icon name="pin" size={22} /></a>
        {d >= 0 ? (
          <button className="btn btn-sky grow" onClick={() => removePlace(place)}>Day {d + 1}에 담았어요 · 빼기</button>
        ) : (
          <span className="grow flex gap8">
            <select aria-label="담을 날" id="addday" defaultValue="auto" style={{ height: 56, borderRadius: 28, border: '1.5px solid var(--line2)', background: '#FFFFFF', padding: '0 12px', fontSize: 14 }}>
              <option value="auto">비어 있는 날</option>
              {Array.from({ length: days }, (_, i) => <option key={i} value={i}>Day {i + 1}</option>)}
            </select>
            <button className="btn btn-point grow" onClick={() => { const v = document.getElementById('addday').value; addPlace(place, v === 'auto' ? undefined : Number(v)); }}>담기</button>
          </span>
        )}
      </div>
    </div>
  );
}

const MY_KINDS = ['맛집', '카페', '관광', '쇼핑', '야경', '체험', '숙소', '그 밖에'];

/** 탐색에 없는 곳: 지도에서 위치를 찍고 이름을 붙여 담아요 */
export function MyPlaceSheet() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const days = tripDays(trip);
  const [name, setName] = useState(ui.sheet?.name || '');
  const [kind, setKind] = useState('맛집');
  const [pin, setPin] = useState(null);
  const [day, setDay] = useState('auto');
  const [memo, setMemo] = useState('');
  const hotel = trip.spots?.hotel?.lat ? trip.spots.hotel : null;
  const center = hotel || cityCenter(trip.cityId);
  const layers = useMemo(() => [{ color: '#43302E', fill: '#B5CFE4', stops: pin ? [{ id: 'pin', name: name || '여기', lat: pin.lat, lng: pin.lng }] : [] }], [pin, name]);
  const anchors = useMemo(() => (pin ? (hotel ? [{ ...hotel, mark: 'H' }] : []) : [{ ...center, name: hotel ? hotel.name : '도시 중심', mark: hotel ? 'H' : '·' }]), [pin, hotel, center]);
  const ok = pin && name.trim();
  const save = () => {
    if (!ok) return;
    const p = { id: `my:${uid()}`, cityId: trip.cityId, name: name.trim(), en: name.trim(), kind: kind === '그 밖에' ? '내 장소' : kind, area: '내가 지도에 추가', desc: memo.trim() || '내가 지도에서 추가한 장소', tags: [], famous: false, romantic: false, easy: true, vibe: 'quiet', mins: kind === '카페' ? 50 : kind === '숙소' ? 60 : 70, slot: kind === '야경' ? 'evening' : 'any', lat: pin.lat, lng: pin.lng, source: 'my' };
    seen.set(p.id, p);
    addPlace(p, day === 'auto' ? undefined : Number(day));
    closeSheet();
  };
  return (
    <Sheet label="지도에서 내 장소 추가" tall>
      <SheetHead title="내 장소 추가" sub="지도를 눌러 위치를 찍고 이름을 붙여요" />
      <div className="scroll stack gap12">
        <div style={{ flex: 'none' }}>
          <TripMap layers={layers} anchors={anchors} height={240} mapsKey={ui.config?.mapsKey} onPick={(lat, lng) => { fx('tap'); setPin({ lat, lng }); }} label="위치를 찍는 지도" />
        </div>
        <span className="tiny" style={{ color: pin ? '#4F7A9E' : 'var(--sub)', fontWeight: pin ? 600 : 400 }}>{pin ? '위치를 찍었어요. 다시 누르면 옮겨져요' : '지도를 확대해서 정확한 곳을 눌러 주세요'}</span>
        <label className="stack gap8"><span className="lab">이름</span><input className="text-in" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 명가 딤섬" /></label>
        <div className="stack gap8"><span className="lab">종류</span><div className="chips">{MY_KINDS.map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => { fx('tap'); setKind(k); }}>{k}</button>)}</div></div>
        <label className="stack gap8"><span className="lab">메모 (선택)</span><input className="text-in" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예: 블로그에서 본 딤섬집, 2층" /></label>
        <label className="stack gap8"><span className="lab">담을 날</span>
          <select value={day} onChange={(e) => setDay(e.target.value)} style={{ height: 48, borderRadius: 14, border: '1.5px solid var(--line2)', background: '#FFFFFF', padding: '0 12px', fontSize: 15 }}>
            <option value="auto">비어 있는 날</option>
            {Array.from({ length: days }, (_, i) => <option key={i} value={i}>Day {i + 1}</option>)}
          </select>
        </label>
      </div>
      <button className="btn btn-point block" disabled={!ok} onClick={save}>{!pin ? '지도에서 위치를 찍어 주세요' : !name.trim() ? '이름을 넣어 주세요' : '일정에 담기'}</button>
    </Sheet>
  );
}
