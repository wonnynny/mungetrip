'use client';
import { useMemo, useState } from 'react';
import { signIn } from 'next-auth/react';
import { CITY_LIST, WHOS, countryOf } from '@/lib/data/catalog';
import { closeSheet, createTrip, getState, openSheet, resetTo, setUi, toast, useStore, WEEK } from '../store';
import { fx, Header, Icon, Sheet, SheetHead } from '../ui';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s) => new Date(s + 'T00:00:00');

export function Login() {
  const { ui } = useStore();
  const cfg = ui.config || {};
  const hasTrip = Object.keys(getState().trips).length > 0;
  const skip = () => { fx('tap'); try { sessionStorage.setItem('mt-guest', '1'); } catch { /* */ } resetTo(hasTrip ? null : 'newtrip', 'home'); };
  return (
    <div className="screen" style={{ background: 'linear-gradient(180deg, #BCDDF2 0%, #DDEEF8 55%, #F6FAFD 100%)' }}>
      <div aria-hidden="true" style={{ position: 'absolute', left: -60, top: 120, width: 190, height: 70, borderRadius: 40, background: '#FFFFFF', opacity: 0.75, filter: 'blur(2px)' }} />
      <div aria-hidden="true" style={{ position: 'absolute', right: -50, top: 250, width: 170, height: 60, borderRadius: 40, background: '#FFFFFF', opacity: 0.7, filter: 'blur(2px)' }} />
      <div className="stack" style={{ flex: 1, alignItems: 'center', paddingTop: 'calc(var(--safe-t) + 56px)', position: 'relative' }}>
        <span className="jua" style={{ fontSize: 22 }}>뭉게트립</span>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img src="/mungi/fly.png" alt="날개를 펴고 하늘을 나는 뭉이" className="float" style={{ width: 'min(260px, 62vw)', height: 'auto' }} />
        </div>
      </div>
      <div className="stack gap12" style={{ padding: '0 28px calc(36px + var(--safe-b))', alignItems: 'center', textAlign: 'center', position: 'relative' }}>
        <h1 className="jua" style={{ margin: 0, fontSize: 34, lineHeight: 1.3 }}>구름처럼 가볍게,<br />어디든 떠나 볼까?</h1>
        <p className="muted" style={{ margin: '0 0 10px', fontSize: 15, lineHeight: 1.65, color: 'var(--sub2)' }}>일정, 장소, 준비물은<br />뭉이가 폭신하게 챙겨 줄게.</p>
        {cfg.user ? (
          <button className="btn btn-point block" onClick={skip}>{cfg.user.name}님으로 계속하기</button>
        ) : cfg.auth ? (
          <button className="btn btn-point block" onClick={() => { fx('tap'); signIn('google'); }}>
            <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 14, background: '#FFFFFF', color: '#43302E', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>G</span>Google로 시작하기
          </button>
        ) : (
          <button className="btn btn-point block" onClick={skip}>뭉이랑 시작하기</button>
        )}
        {cfg.auth && !cfg.user && <button className="btn sm" style={{ background: 'transparent', color: 'var(--sub2)', fontWeight: 600 }} onClick={skip}>로그인 없이 둘러볼게요</button>}
        {!cfg.auth && <span className="tiny muted">구글 로그인은 설정을 마치면 켜져요. 지금은 이 기기에만 저장돼요.</span>}
        <span className="tiny muted" style={{ marginTop: 4 }}><a href="/privacy" style={{ color: 'inherit' }}>개인정보처리방침</a> · <a href="/terms" style={{ color: 'inherit' }}>서비스 약관</a></span>
      </div>
    </div>
  );
}

export function NewTrip() {
  const { ui } = useStore();
  const draft = ui.draft || {};
  const [city, setCity] = useState(draft.cityId || null);
  const [who, setWho] = useState(draft.who || null);
  const [q, setQ] = useState('');
  const start = draft.start || null, end = draft.end || null;
  const cities = useMemo(() => CITY_LIST.filter((c) => !q || c.name.includes(q) || c.nameEn.toLowerCase().includes(q.toLowerCase()) || countryOf(c.id).name.includes(q)), [q]);
  const s = start && parse(start), e = end && parse(end), nights = s && e ? Math.round((e - s) / 86400000) : 0;
  const hasTrip = Object.keys(getState().trips).length > 0;
  const cityName = CITY_LIST.find((c) => c.id === city)?.name;
  const ready = city && start && end && who;
  const missing = !city ? '여행지를 골라 주세요' : !start ? '날짜를 골라 주세요' : !who ? '누구랑 가는지 골라 주세요' : '';
  const make = (recommend) => {
    if (!ready) return;
    fx('done');
    createTrip({ cityId: city, start, end, who, recommend });
    setUi({ draft: null });
    resetTo(null, 'home');
    toast(recommend ? `뭉이가 ${cityName} 일정을 짜 뒀어요` : `${cityName} 여행을 만들었어요. 탐색에서 장소를 담아 보세요`);
  };
  const keep = (patch) => setUi({ draft: { cityId: city, who, start, end, ...patch } });
  return (
    <div className="screen">
      {hasTrip ? <Header title="" /> : <div style={{ height: 'calc(var(--safe-t) + 24px)' }} />}
      <div className="scroll pad stack gap24" style={{ paddingTop: 4, paddingBottom: 16 }}>
        <h1 className="jua" style={{ margin: 0, fontSize: 30, lineHeight: 1.3 }}>어디로, 언제,<br />누구랑 떠나?</h1>
        <section className="stack gap10">
          <h2 className="sec-title" style={{ margin: 0, fontSize: 14 }}>여행지</h2>
          <label className="field"><Icon name="search" size={18} color="var(--sub)" /><span className="sr">도시 검색</span><input type="search" placeholder="도시 이름으로 찾기" value={q} onChange={(ev) => setQ(ev.target.value)} /></label>
          <div className="chips">
            {cities.map((c) => (
              <button key={c.id} className="chip" aria-pressed={city === c.id} onClick={() => { fx('tap'); setCity(c.id); keep({ cityId: c.id }); }}>{c.name}{c.id === 'qingdao' && <span className="tiny" style={{ marginLeft: 6, color: 'var(--bar)', fontWeight: 700 }}>새로</span>}</button>
            ))}
            {!cities.length && <span className="small muted">아직 없는 도시예요. 지금은 11개 도시를 고를 수 있어요.</span>}
          </div>
          {city && <span className="small muted">{CITY_LIST.find((c) => c.id === city)?.blurb}</span>}
        </section>
        <section className="stack gap10">
          <h2 className="sec-title" style={{ margin: 0, fontSize: 14 }}>날짜</h2>
          <button className="field" style={{ border: 'none', textAlign: 'left', borderRadius: 14 }} onClick={() => { fx('tap'); keep({}); openSheet({ type: 'calendar' }); }}>
            <Icon name="cal" size={18} color="var(--sub)" />
            {s && e ? <>
              <span className="grow">{s.getMonth() + 1}월 {s.getDate()}일 ({WEEK[s.getDay()]}) – {e.getMonth() + 1}월 {e.getDate()}일 ({WEEK[e.getDay()]})</span>
              <span className="small muted">{nights}박 {nights + 1}일</span>
            </> : <span className="grow" style={{ color: 'var(--sub)' }}>떠나는 날과 돌아오는 날 고르기</span>}
          </button>
        </section>
        <section className="stack gap10">
          <h2 className="sec-title" style={{ margin: 0, fontSize: 14 }}>누구랑</h2>
          <div className="seg" role="radiogroup" aria-label="동행">
            {WHOS.map((w) => <button key={w} role="radio" aria-checked={who === w} onClick={() => { fx('tap'); setWho(w); keep({ who: w }); }}>{w}</button>)}
          </div>
        </section>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>취향(맛집 위주, 느긋하게 등)은 나중에 일정 화면에서 바꿀 수 있어요.</p>
      </div>
      <div className="pad stack gap8" style={{ padding: '12px 24px calc(24px + var(--safe-b))' }}>
        <button className="btn btn-point block" disabled={!ready} onClick={() => make(true)}>{ready ? '뭉이가 추천 일정 짜 주기' : missing}</button>
        <button className="btn btn-line block" disabled={!ready} onClick={() => make(false)}>빈 일정으로 내가 직접 짜기</button>
      </div>
    </div>
  );
}

export function CalendarSheet() {
  const { ui } = useStore();
  const d = ui.draft || {};
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [start, setStart] = useState(d.start ? parse(d.start) : null);
  const [end, setEnd] = useState(d.end ? parse(d.end) : null);
  const [month, setMonth] = useState(() => { const m = start || today; return new Date(m.getFullYear(), m.getMonth(), 1); });
  const first = month.getDay(), daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: daysIn }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  const pick = (day) => {
    fx('tap');
    if (!start || end) { setStart(day); setEnd(null); }
    else if (day > start) setEnd(day);
    else setStart(day);
  };
  const same = (a, b) => a && b && a.getTime() === b.getTime();
  const nights = start && end ? Math.round((end - start) / 86400000) : 0;
  const tooLong = nights > 13;
  const fmt = (x) => `${x.getMonth() + 1}월 ${x.getDate()}일 (${WEEK[x.getDay()]})`;
  return (
    <Sheet label="여행 날짜 고르기">
      <SheetHead title="언제 떠나요?" />
      <div className="flex between">
        <button className="icon-btn line" aria-label="이전 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="back" size={16} /></button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{month.getFullYear()}년 {month.getMonth() + 1}월</span>
        <button className="icon-btn line" aria-label="다음 달" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="next" size={16} /></button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', rowGap: 4, textAlign: 'center' }}>
        {WEEK.map((w, i) => <span key={w} style={{ fontSize: 12, fontWeight: 600, padding: '4px 0', color: i === 0 ? '#B0574A' : 'var(--sub)' }}>{w}</span>)}
        {cells.map((c, i) => {
          if (!c) return <span key={`b${i}`} />;
          const past = c < today, edge = same(c, start) || same(c, end), inRange = start && end && c > start && c < end;
          const bg = start && end && same(c, start) ? 'linear-gradient(90deg, transparent 50%, var(--softbg) 50%)' : start && end && same(c, end) ? 'linear-gradient(90deg, var(--softbg) 50%, transparent 50%)' : inRange ? 'var(--softbg)' : 'transparent';
          return (
            <span key={c.getDate()} style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg }}>
              <button disabled={past} aria-pressed={edge} aria-label={`${c.getMonth() + 1}월 ${c.getDate()}일`} onClick={() => pick(c)}
                style={{ width: 40, height: 40, borderRadius: 20, border: 'none', fontSize: 14, background: edge ? 'var(--point)' : 'transparent', color: edge ? '#FFFFFF' : past ? '#CFC4C0' : c.getDay() === 0 ? '#B0574A' : 'var(--ink)', fontWeight: edge ? 700 : 500, cursor: past ? 'default' : 'pointer' }}>{c.getDate()}</button>
            </span>
          );
        })}
      </div>
      <div className="card-soft flex gap10" style={{ padding: '12px 14px' }}>
        <Icon name="cal" size={20} color="#4F7A9E" />
        <span className="grow" style={{ fontSize: 14, fontWeight: 600 }}>{start && end ? `${fmt(start)} – ${fmt(end)} · ${nights}박 ${nights + 1}일` : start ? `${fmt(start)} 출발 · 돌아오는 날을 골라 주세요` : '떠나는 날을 골라 주세요'}</span>
      </div>
      {tooLong && <span className="small" style={{ color: 'var(--danger)' }}>일정은 최대 14일까지 만들 수 있어요.</span>}
      <button className="btn btn-point block" disabled={!start || !end || tooLong} onClick={() => { fx('done'); setUi({ draft: { ...d, start: iso(start), end: iso(end) } }); closeSheet(); }}>{end ? '이 날짜로 정하기' : '돌아오는 날 고르기'}</button>
    </Sheet>
  );
}
