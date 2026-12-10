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
        <button className="flex gap8" onClick={() => { fx('tap'); openSheet({ type: 'myplace', name: asked || q.trim() }); }}
          style={{ alignSelf: 'flex-start', minHeight: 32, margin: '-4px 0 -6px', padding: 0, border: 'none', background: 'transparent', color: '#4F7A9E', fontSize: 13, fontWeight: 600, cursor: 'pointer', alignItems: 'center' }}>
          <Icon name="plus" size={15} />블로그에서 본 곳, 목록에 없는 곳 직접 추가
        </button>
      </header>
      <div role="tablist" aria-label="장소 종류" className="hscroll" style={{ padding: '14px 20px 10px', flex: 'none' }}>
        {['추천', ...KINDS].map((k) => <button key={k} role="tab" className="chip" aria-selected={!asked && cat === k} onClick={() => { fx('tap'); setAsked(''); setQ(''); setCat(k); }}>{k}</button>)}
      </div>
      <div className="scroll pad stack gap20" style={{ paddingTop: 4, paddingBottom: 20 }}>
        {asked && (
          <div className="flex between gap8" style={{ alignItems: 'center', flex: 'none' }}>
            <span className="small muted" style={{ minWidth: 0 }}>‘{asked}’ 검색 결과{g.list.length ? ` ${g.list.length}곳` : ''}</span>
            {g.list.length > 0 && <button className="btn xs btn-line" style={{ flex: 'none' }} onClick={() => { fx('tap'); openSheet({ type: 'myplace', name: asked }); }}><Icon name="plus" size={14} />원하는 곳이 없어요</button>}
          </div>
        )}
        {placesOn && g.busy && <span className="small muted">구글 지도에서 새 장소를 불러오는 중…</span>}
        {showMap && !g.busy && (
          <div style={{ flex: 'none' }}><TripMap layers={layers} anchors={hotel ? [{ ...hotel, mark: 'H' }] : []} height={220} mapsKey={ui.config?.mapsKey} selectedId={pick} onSelect={jump} label={`‘${asked}’ 검색 결과 ${g.list.length}곳의 위치 지도`} /></div>
        )}
        {g.list.map((p, i) => <Card key={p.id} p={p} trip={trip} n={showMap ? i + 1 : null} dist={distOf(p)} on={pick === p.id} />)}
        {placesOn && !g.busy && !g.list.length && !asked && <span className="small muted">{china ? '중국 도시는 구글 지도 정보가 적어요. 뭉이 추천 장소를 함께 보여 드릴게요.' : '구글 지도에서 찾은 곳이 없어요.'}</span>}
        {asked && !g.busy && !g.list.length && (
          <button className="card-soft flex gap12" style={{ border: '1.5px solid #9CC6E4', textAlign: 'left', color: 'var(--ink)', minHeight: 64, flex: 'none' }} onClick={() => { fx('tap'); openSheet({ type: 'myplace', name: asked }); }}>
            <span className="tile" style={{ background: '#FFFFFF' }}><Icon name="plus" size={20} /></span>
            <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>{`‘${asked}’을(를) 못 찾았어요`}</b><span className="tiny muted">중국어 이름이나 주소로 찾아서 ‘{asked}’(이)라는 이름으로 담을 수 있어요</span></span>
            <Icon name="next" size={18} />
          </button>
        )}
        {localShown.length > 0 && (placesOn ? <h2 className="sec-title" style={{ margin: '4px 0 -8px' }}>뭉이 추천 장소</h2> : null)}
        {localShown.map((p) => <Card key={p.id} p={p} trip={trip} dist={asked ? distOf(p) : ''} />)}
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
const HANGUL_RE = /[가-힣]/;

/**
 * 목록에 없는 곳 직접 추가
 * 1) 찾기: 가게 이름 · 중국어 이름 · 주소 (구글 검색, 결과는 지도 번호와 함께)
 * 2) 고르기: 누르면 지도에서 위치 확인, 내가 부를 이름·종류·날짜 정하고 담기
 * 검색으로도 없을 때만 지도에서 직접 찍기
 */
export function MyPlaceSheet() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const days = tripDays(trip);
  const city = cityById(trip.cityId);
  const china = countryOf(trip.cityId).code === 'CN';
  const typed = (ui.sheet?.name || '').trim();
  const [q, setQ] = useState(typed);
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(null);
  const [pinMode, setPinMode] = useState(false);
  const [pin, setPin] = useState(null);
  const [name, setName] = useState(typed);
  const [touched, setTouched] = useState(false);
  const [kind, setKind] = useState('맛집');
  const [day, setDay] = useState('auto');
  const [memo, setMemo] = useState('');
  const placesOn = !!ui.config?.places;
  const hotel = trip.spots?.hotel?.lat ? trip.spots.hotel : null;
  const origin = hotel || cityCenter(trip.cityId);
  const dist = (p) => (p?.lat ? `${hotel ? '숙소' : '도심'}에서 ${km(origin, p) < 10 ? km(origin, p).toFixed(1) : Math.round(km(origin, p))}km` : '');
  const pick = list?.find((p) => p.id === sel) || null;

  const search = async (text) => {
    const t = (text ?? q).trim();
    if (!t) return;
    setPinMode(false); setPin(null);
    if (!placesOn) { setList([]); return; }
    setBusy(true); setSel(null);
    const c = cityCenter(trip.cityId);
    try {
      const r = await fetch(`/api/places/search?q=${encodeURIComponent(`${t} ${city.nameEn}`)}&city=${trip.cityId}&lat=${c.lat}&lng=${c.lng}&max=8`);
      const j = await r.json();
      const res = j.places || [];
      res.forEach((x) => seen.set(x.id, x));
      setList(res);
      if (res.length === 1) choose(res[0]);
    } catch { setList([]); }
    setBusy(false);
  };
  useEffect(() => { if (typed) search(typed); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function choose(p) {
    fx('tap');
    setSel(p.id);
    if (!touched) setName(typed && HANGUL_RE.test(typed) && typed !== p.name ? typed : p.name);
    if (MY_KINDS.includes(p.kind)) setKind(p.kind);
  }
  const ready = (pick || pin) && name.trim();
  const save = () => {
    if (!ready) return;
    const base = pick
      ? { ...pick, en: pick.name !== name.trim() ? pick.name : pick.en }
      : { id: `my:${uid()}`, cityId: trip.cityId, en: name.trim(), area: '내가 지도에 찍은 곳', tags: [], famous: false, romantic: false, easy: true, vibe: 'quiet', lat: pin.lat, lng: pin.lng, source: 'my' };
    const p = {
      ...base,
      name: name.trim(),
      kind: kind === '그 밖에' ? '내 장소' : kind,
      desc: memo.trim() || base.desc || '내가 추가한 장소',
      mins: base.mins || (kind === '카페' ? 50 : 70),
      slot: kind === '야경' ? 'evening' : base.slot || 'any',
    };
    seen.set(p.id, p);
    addPlace(p, day === 'auto' ? undefined : Number(day));
    closeSheet();
  };

  const layers = useMemo(() => {
    if (pinMode) return [{ color: '#43302E', fill: '#B5CFE4', stops: pin ? [{ id: 'pin', name: name || '여기', lat: pin.lat, lng: pin.lng }] : [], noLine: true }];
    return [{ color: '#43302E', fill: '#B5CFE4', stops: list || [], noLine: true }];
  }, [pinMode, pin, list, name]);
  const anchors = useMemo(() => (hotel ? [{ ...hotel, mark: 'H' }] : (list?.length || pin) ? [] : [{ ...origin, name: '도시 중심', mark: '·' }]), [hotel, list, pin, origin]);
  const showMap = pinMode || (list && list.length > 0);

  return (
    <Sheet label="목록에 없는 곳 추가" tall>
      <SheetHead title="직접 추가" sub={pinMode ? '지도를 눌러 위치를 찍어요' : '찾아서 고르고, 내가 부를 이름으로 담아요'} />
      <div className="scroll stack gap12">
        {!pinMode && (
          <form className="field" onSubmit={(e) => { e.preventDefault(); search(); }}>
            <Icon name="search" size={18} color="var(--sub)" />
            <label className="sr" htmlFor="myq">가게 이름, 중국어 이름, 주소로 찾기</label>
            <input id="myq" type="search" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" placeholder={china ? '가게 이름 · 중국어 이름 · 주소' : '가게 이름 · 현지어 이름 · 주소'} autoFocus={!typed} />
            {q && <button type="submit" className="btn xs btn-point" style={{ flex: 'none' }}>찾기</button>}
          </form>
        )}
        {!pinMode && !list && !busy && (
          <p className="tiny muted" style={{ margin: 0, lineHeight: 1.6 }}>
            블로그나 지도 앱에서 본 {china ? '중국어 간판 이름(예: 名家点心)이나 주소(예: 市南区中山路 100号)' : '현지어 이름이나 주소'}를 붙여 넣으면 가장 잘 찾아요. 찾은 곳은 내가 부르는 이름으로 바꿔서 담을 수 있어요.
          </p>
        )}
        {busy && <span className="small muted">찾는 중…</span>}
        {showMap && (
          <div style={{ flex: 'none' }}>
            <TripMap layers={layers} anchors={anchors} height={200} mapsKey={ui.config?.mapsKey} selectedId={sel}
              onSelect={pinMode ? undefined : (id) => { const p = list.find((x) => x.id === id); if (p) choose(p); }}
              onPick={pinMode ? (lat, lng) => { fx('tap'); setPin({ lat, lng }); } : undefined}
              label={pinMode ? '위치를 찍는 지도' : '찾은 곳의 위치 지도'} />
          </div>
        )}
        {!pinMode && list?.length > 0 && !pick && <span className="tiny muted" style={{ fontWeight: 600 }}>{list.length}곳을 찾았어요 · 눌러서 위치를 확인하고 골라요</span>}
        {!pinMode && list?.map((p, i) => (sel && sel !== p.id ? null : (
          <button key={p.id} className="row row-btn" aria-pressed={sel === p.id} onClick={() => (sel === p.id ? setSel(null) : choose(p))}
            style={{ borderRadius: 12, padding: '6px 8px', background: sel === p.id ? 'var(--softbg)' : 'transparent', border: sel === p.id ? '1.5px solid #9CC6E4' : 'none', minHeight: 56 }}>
            <span className="num" style={sel === p.id ? { background: 'var(--point)', color: '#FFFFFF', width: 26, height: 26 } : { width: 26, height: 26 }}>{i + 1}</span>
            <span className="grow stack" style={{ gap: 0, minWidth: 0, textAlign: 'left' }}>
              <b className="ellipsis" style={{ fontSize: 15 }}>{p.name}</b>
              <span className="tiny muted ellipsis">{[p.kind, p.area, dist(p)].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="tiny" style={{ fontWeight: 600, color: '#4F7A9E', flex: 'none' }}>{sel === p.id ? '다시 고르기' : p.rating ? `★ ${p.rating}` : ''}</span>
          </button>
        )))}
        {!pinMode && list && list.length === 0 && !busy && (
          <span className="small muted">{placesOn ? '찾지 못했어요. 중국어 이름이나 주소로 다시 찾아보거나, 아래에서 지도에 직접 찍어 주세요.' : '장소 검색은 구글 장소 키가 있어야 켜져요. 지도에 직접 찍어 주세요.'}</span>
        )}

        {(pick || pin) && (
          <div className="stack gap12" style={{ paddingTop: 4 }}>
            <label className="stack gap8">
              <span className="lab">내가 부를 이름</span>
              <input className="text-in" value={name} onChange={(e) => { setTouched(true); setName(e.target.value); }} placeholder="예: 명가 딤섬" />
              {pick && name.trim() !== pick.name && <span className="tiny muted">구글 지도 이름: {pick.name} · 사진·후기·중국어 주소는 그대로 볼 수 있어요</span>}
              {pick && typed && HANGUL_RE.test(typed) && name.trim() !== typed && (
                <button className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => { setTouched(true); setName(typed); }}>‘{typed}’(으)로 부르기</button>
              )}
            </label>
            <div className="stack gap8"><span className="lab">종류</span><div className="chips">{MY_KINDS.map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => { fx('tap'); setKind(k); }}>{k}</button>)}</div></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <label className="stack gap8"><span className="lab">담을 날</span>
                <select value={day} onChange={(e) => setDay(e.target.value)} style={{ height: 48, borderRadius: 14, border: '1.5px solid var(--line2)', background: '#FFFFFF', padding: '0 12px', fontSize: 15 }}>
                  <option value="auto">비어 있는 날</option>
                  {Array.from({ length: days }, (_, i) => <option key={i} value={i}>Day {i + 1}</option>)}
                </select>
              </label>
              <label className="stack gap8"><span className="lab">메모 (선택)</span><input className="text-in" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예: 2층, 새우만두" /></label>
            </div>
          </div>
        )}

        {pinMode ? (
          <button className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => { fx('tap'); setPinMode(false); setPin(null); }}>← 검색으로 찾기</button>
        ) : (
          <button className="link small" style={{ alignSelf: 'flex-start', color: 'var(--sub2)' }} onClick={() => { fx('tap'); setPinMode(true); setSel(null); if (!touched && !name) setName(typed); }}>검색해도 없으면 지도에서 직접 찍기</button>
        )}
      </div>
      <button className="btn btn-point block" disabled={!ready} onClick={save}>
        {ready ? `${day === 'auto' ? '일정' : `Day ${Number(day) + 1}`}에 담기` : pinMode ? (pin ? '이름을 넣어 주세요' : '지도에서 위치를 찍어 주세요') : list?.length ? '찾은 곳 중에서 골라 주세요' : '먼저 찾아 주세요'}
      </button>
    </Sheet>
  );
}
