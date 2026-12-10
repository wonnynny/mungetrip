'use client';
import { useState } from 'react';
import { signIn, signOut } from 'next-auth/react';
import { cityById, countryOf, localKit } from '@/lib/data/catalog';
import { closeSheet, currentTrip, dayDate, dday, deleteLocalData, edit, go, joinShare, leaveShare, md, openSheet, setState, shareModeNow, startShare, switchTrip, toast, tripDays, uid, useStore } from '../store';
import { Avatar, fx, Header, Icon, Mungi, Sheet, SheetHead, TabBar, Toggle } from '../ui';

const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };

export function Together() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const mode = shareModeNow();
  const members = ui.shareInfo?.members || [];
  const link = trip.shared && typeof window !== 'undefined' ? `${location.origin}/?join=${trip.shared.code}` : '';
  const run = async (fn) => { setBusy(true); fx('tap'); const ok = await fn(); setBusy(false); if (ok) fx('done'); };
  return (
    <div className="full">
      <Header title="함께 쓰기" />
      <div className="scroll pad stack gap24" style={{ paddingTop: 8, paddingBottom: 24 }}>
        {mode === 'login' && !trip.shared && (
          <div className="card-soft stack gap10">
            <b>구글로 로그인하면 함께 쓸 수 있어요</b>
            <span className="small" style={{ color: 'var(--sub2)', lineHeight: 1.6 }}>일행도 구글로 로그인하면 같은 일정을 같이 고치고 가계부를 함께 써요.</span>
            <button className="btn sm btn-point" onClick={() => signIn('google')}>Google로 로그인</button>
          </div>
        )}
        {trip.shared ? (
          <>
            <section className="card-soft stack gap12" style={{ padding: 18 }}>
              <div className="stack gap4"><h2 className="h2">일행을 초대해요</h2><p className="small" style={{ margin: 0, lineHeight: 1.6, color: 'var(--sub2)' }}>{mode === 'server' ? '링크를 받은 사람이 구글로 로그인하면 같은 일정을 같이 고치고, 가계부도 함께 써요.' : '데모 모드예요. 같은 브라우저의 다른 탭에서만 함께 써져요. Supabase를 연결하면 다른 휴대폰끼리도 돼요.'}</p></div>
              <div style={{ height: 48, borderRadius: 14, background: '#FFFFFF', display: 'flex', alignItems: 'center', padding: '0 14px', fontSize: 14, fontWeight: 600, overflow: 'hidden' }} className="ellipsis">{link.replace(/^https?:\/\//, '')}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button className="btn sm btn-point" onClick={async () => { try { await navigator.clipboard.writeText(link); fx('done'); toast('링크를 복사했어요'); } catch { toast(`코드: ${trip.shared.code}`); } }}>링크 복사</button>
                <button className="btn sm btn-line" onClick={async () => { try { await navigator.share({ title: '뭉게트립 같이 쓰자', text: `${cityById(trip.cityId).name} 여행 같이 짜자! 초대 코드 ${trip.shared.code}`, url: link }); } catch { /* 취소 */ } }}>공유하기</button>
              </div>
              <span className="tiny" style={{ color: 'var(--sub2)' }}>초대 코드 <b style={{ letterSpacing: 2 }}>{trip.shared.code}</b>로도 들어올 수 있어요</span>
            </section>
            <section className="stack">
              <h2 className="h2" style={{ fontSize: 15, marginBottom: 6 }}>함께하는 사람 {members.length}명</h2>
              {members.map((m) => (
                <div key={m.id} className="row">
                  <span style={{ position: 'relative' }}><Avatar name={m.name} color={m.color} size={40} ring={false} />{m.online && <span aria-label="지금 보는 중" style={{ position: 'absolute', right: -1, bottom: -1, width: 12, height: 12, borderRadius: 6, background: '#5F9E6E', border: '2px solid #FFFFFF' }} />}</span>
                  <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>{m.name}{m.me && m.name !== '나' ? ' (나)' : ''}</b><span className="tiny muted">{m.online ? '지금 보는 중' : '접속 안 함'}</span></span>
                </div>
              ))}
            </section>
            <section className="stack gap10">
              <h2 className="h2" style={{ fontSize: 15 }}>최근 바뀐 것</h2>
              {!(trip.activity || []).length && <span className="small muted">아직 바뀐 게 없어요.</span>}
              {(trip.activity || []).slice(0, 8).map((a, i) => (
                <div key={i} className="flex gap10" style={{ fontSize: 14, lineHeight: 1.5, alignItems: 'flex-start' }}><span className="dot" style={{ width: 8, height: 8, marginTop: 8, background: '#9CC6E4' }} /><span className="grow"><b style={{ fontWeight: 600 }}>{a.who}</b> · {a.what}</span><span className="tiny muted" style={{ whiteSpace: 'nowrap' }}>{ago(a.at)}</span></div>
              ))}
            </section>
            <button className="btn sm btn-danger" onClick={() => run(async () => { await leaveShare(); toast('함께 쓰기에서 나왔어요. 일정은 이 기기에 남아요'); return true; })}>이 여행에서 나가기</button>
          </>
        ) : (
          <>
            <section className="card-soft stack gap12" style={{ padding: 18 }}>
              <div className="flex gap12"><Mungi pose="front" size={56} /><div className="stack gap4"><h2 className="h2">같이 짜면 더 즐거워</h2><span className="small" style={{ color: 'var(--sub2)' }}>일정 담기·순서·동선 정리와 가계부가 모두에게 바로 반영돼요.</span></div></div>
              <button className="btn btn-point block" disabled={busy || mode === 'login'} onClick={() => run(startShare)}>{busy ? '여는 중…' : '공유 시작하고 초대 코드 받기'}</button>
            </section>
            <section className="stack gap10">
              <h2 className="h2" style={{ fontSize: 15 }}>초대 코드로 참여</h2>
              <input className="text-in" placeholder="예: K7Q2MX" value={code} maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} aria-label="초대 코드" style={{ letterSpacing: 3, fontWeight: 700 }} />
              <button className="btn sm btn-line" disabled={busy || code.length < 6 || mode === 'login'} onClick={() => run(() => joinShare(code))}>참여하기</button>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export function Ledger() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const country = countryOf(trip.cityId);
  const unit = { JP: '엔', CN: '위안', VN: '동', TH: '바트', TW: '대만달러', SG: '싱가포르달러', FR: '유로' }[country.code] || '';
  const [seg, setSeg] = useState('쓴 돈');
  const people = trip.shared && ui.shareInfo?.members?.length ? ui.shareInfo.members.map((m) => m.name) : trip.people || ['나'];
  const E = trip.expenses || [];
  const fmt = (n) => `${Math.round(n).toLocaleString('ko-KR')}${unit}`;
  const total = E.reduce((a, e) => a + e.amount, 0);
  const share = people.length ? total / people.length : 0;
  const paid = Object.fromEntries(people.map((p) => [p, 0]));
  E.forEach((e) => { paid[e.payer] = (paid[e.payer] || 0) + e.amount; });
  const bal = Object.entries(paid).map(([name, v]) => ({ name, b: v - (people.includes(name) ? share : 0), paid: v }));
  const cred = bal.filter((p) => p.b > 0.5).map((p) => ({ ...p })), debt = bal.filter((p) => p.b < -0.5).map((p) => ({ ...p, b: -p.b }));
  const transfers = [];
  debt.forEach((d) => cred.forEach((c) => { const x = Math.min(d.b, c.b); if (x > 0.5) { transfers.push([d.name, c.name, x]); d.b -= x; c.b -= x; } }));
  const rate = trip.rate || localKit(country.code)?.rate || 0;
  return (
    <div className="full">
      <Header title="가계부 · 정산" />
      <div className="pad stack gap12" style={{ paddingTop: 4 }}>
        <div className="stack" style={{ gap: 2 }}>
          <span className="small muted">{people.length}명이 함께 쓴 돈</span>
          <span style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em' }}>{fmt(total)}</span>
          <span className="small muted">1인당 {fmt(share)}{rate ? ` · 약 ${Math.round(total * rate).toLocaleString('ko-KR')}원${trip.rate ? '' : ' (예시 환율)'}` : ''}</span>
        </div>
        <div className="seg" role="tablist" aria-label="가계부 화면">{['쓴 돈', '정산'].map((x) => <button key={x} role="tab" aria-selected={seg === x} onClick={() => { fx('tap'); setSeg(x); }}>{x}</button>)}</div>
      </div>
      <div className="scroll pad" style={{ paddingTop: 10, paddingBottom: 16 }}>
        {seg === '쓴 돈' ? (
          <div className="stack">
            {!E.length && <span className="small muted" style={{ padding: '16px 0' }}>아직 적은 돈이 없어요. 아래 버튼으로 적어 보세요.</span>}
            {E.map((e) => (
              <div key={e.id} className="row" style={{ minHeight: 62 }}>
                <Avatar name={e.payer} size={36} ring={false} color={e.payer === people[0] ? '#CFE4F2' : '#F8D2BE'} />
                <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }} className="ellipsis">{e.title}</b><span className="tiny muted">{e.payer} 냄 · {people.length}명이 나눔 · {e.day}</span></span>
                <b style={{ fontSize: 15, whiteSpace: 'nowrap' }}>{fmt(e.amount)}</b>
                <button className="icon-btn" style={{ width: 34, height: 34 }} aria-label={`${e.title} 지우기`} onClick={() => { fx('tap'); edit(`가계부에서 ${e.title}을(를) 지웠어요`, (t) => { t.expenses = t.expenses.filter((x) => x.id !== e.id); }); }}><Icon name="trash" size={16} color="#B3A6A3" /></button>
              </div>
            ))}
          </div>
        ) : (
          <div className="stack gap20">
            <div className="stack gap10">
              {!transfers.length && <span className="small muted">주고받을 돈이 없어요.</span>}
              {transfers.map(([f, to, x], i) => <div key={i} className="card-soft flex gap10"><span className="grow" style={{ fontSize: 15, fontWeight: 600 }}>{f} → {to}</span><b style={{ fontSize: 18 }}>{fmt(x)}</b></div>)}
            </div>
            <section className="stack">
              <h2 className="sec-title">사람별</h2>
              {bal.map((p) => <div key={p.name} className="row" style={{ minHeight: 52, fontSize: 14 }}><span className="grow" style={{ fontWeight: 600 }}>{p.name}</span><span className="muted">낸 돈 {fmt(p.paid)}</span><b style={{ width: 96, textAlign: 'right', color: p.b >= 0 ? 'var(--ok)' : 'var(--danger)' }}>{p.b >= 0 ? '+' : '−'}{fmt(Math.abs(p.b))}</b></div>)}
            </section>
            {!trip.shared && (
              <section className="stack gap8">
                <h2 className="sec-title">함께 나누는 사람</h2>
                <div className="chips">{people.map((p) => <span key={p} className="chip on" style={{ display: 'inline-flex', alignItems: 'center' }}>{p}</span>)}</div>
                <form className="flex gap8" onSubmit={(e) => { e.preventDefault(); const v = e.currentTarget.elements.pn.value.trim(); if (!v || people.includes(v)) return; fx('add'); edit(null, (t) => { t.people = [...(t.people || ['나']), v]; }); e.currentTarget.reset(); }}>
                  <input name="pn" className="text-in grow" placeholder="이름 추가 (예: 지원)" aria-label="함께 나누는 사람 이름" />
                  <button className="btn sm btn-line">추가</button>
                </form>
                <span className="tiny muted">함께 쓰기를 켜면 참여한 사람 이름으로 자동으로 바뀌어요.</span>
              </section>
            )}
          </div>
        )}
      </div>
      <div style={{ padding: '12px 20px calc(20px + var(--safe-b))', borderTop: '1px solid var(--line)' }}>
        <button className="btn btn-point block" onClick={() => { fx('tap'); openSheet({ type: 'expense', people, unit }); }}>+ 쓴 돈 적기</button>
      </div>
    </div>
  );
}

export function ExpenseSheet() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  const { people = ['나'], unit = '' } = ui.sheet || {};
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [payer, setPayer] = useState(people[0]);
  const n = dday(trip), days = tripDays(trip);
  const dayIdx = n <= 0 && -n < days ? -n : 0;
  const save = () => {
    const a = Number(amount);
    if (!title.trim() || !a) return;
    fx('add');
    edit(`가계부에 ${title.trim()} ${a.toLocaleString('ko-KR')}${unit}을 적었어요`, (t) => { t.expenses = [{ id: uid(), title: title.trim(), amount: a, payer, day: md(dayDate(t, dayIdx)), at: Date.now() }, ...(t.expenses || [])]; });
    closeSheet();
  };
  return (
    <Sheet label="쓴 돈 적기">
      <SheetHead title="쓴 돈 적기" />
      <div className="stack gap8"><label className="lab" htmlFor="ex-t">어디에 썼나요?</label><input id="ex-t" className="text-in" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 맥주 박물관 입장권" /></div>
      <div className="stack gap8"><label className="lab" htmlFor="ex-a">얼마 ({unit})</label><input id="ex-a" className="text-in" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0" /></div>
      <div className="stack gap8"><span className="lab">낸 사람</span><div className="chips">{people.map((p) => <button key={p} className="chip" aria-pressed={payer === p} onClick={() => setPayer(p)}>{p}</button>)}</div></div>
      <button className="btn btn-point block" disabled={!title.trim() || !Number(amount)} onClick={save}>적기</button>
    </Sheet>
  );
}

export function Memory() {
  const { state } = useStore();
  const trip = currentTrip(state);
  const days = tripDays(trip);
  const n = dday(trip);
  const dayIdx = n <= 0 && -n < days ? -n : n > 0 ? -1 : days - 1;
  const [mood, setMood] = useState('좋아');
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null);
  const MOODS = ['최고', '좋아', '그냥', '피곤', '설렘'];
  const MOOD_BG = { 최고: '#CFE4F2', 좋아: '#E3EFE0', 그냥: '#F1EBE7', 피곤: '#E8E6F4', 설렘: '#F8E4D6' };
  const pickPhoto = (file) => {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 720 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      setPhoto(c.toDataURL('image/jpeg', 0.72));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  };
  const save = () => {
    if (!text.trim() && !photo) return;
    fx('done');
    const date = dayIdx >= 0 ? dayDate(trip, dayIdx) : new Date();
    setState((s) => { const t = s.trips[trip.id]; t.memories = [{ id: uid(), day: dayIdx >= 0 ? `Day ${dayIdx + 1}` : '출발 전', date: date.getDate(), mood, text: text.trim(), photo, at: Date.now() }, ...(t.memories || [])]; });
    setText(''); setPhoto(null);
    toast('기록했어요');
  };
  return (
    <div className="full">
      <Header title="여행 기록" />
      <div className="scroll pad stack gap20" style={{ paddingTop: 4, paddingBottom: 20 }}>
        <section className="card-soft stack gap12">
          <div className="flex gap10"><Mungi pose="front" size={44} /><span className="grow jua" style={{ fontSize: 18 }}>오늘은 어땠어?</span><span className="tiny" style={{ color: 'var(--sub2)' }}>{dayIdx >= 0 ? `Day ${dayIdx + 1} · ${md(dayDate(trip, dayIdx))}` : `출발 D-${n}`}</span></div>
          <div className="seg" role="radiogroup" aria-label="오늘 기분" style={{ background: 'transparent', padding: 0 }}>{MOODS.map((m) => <button key={m} role="radio" aria-checked={mood === m} onClick={() => { fx('tap'); setMood(m); }} style={{ background: mood === m ? '#FFFFFF' : 'rgba(255,255,255,0.5)' }}>{m}</button>)}</div>
          <label className="sr" htmlFor="memo">한 줄 일기</label>
          <textarea id="memo" className="text-in" rows={2} placeholder="한 줄로 남겨 볼까?" value={text} onChange={(e) => setText(e.target.value)} style={{ border: 'none' }} />
          {photo && <img src={photo} alt="고른 사진" style={{ borderRadius: 14, maxHeight: 160, objectFit: 'cover' }} />}
          <div className="flex gap8">
            <label className="btn sm btn-line" style={{ cursor: 'pointer' }}><Icon name="photo" size={18} />사진<input type="file" accept="image/*" className="sr" onChange={(e) => pickPhoto(e.target.files?.[0])} /></label>
            <button className="btn sm btn-point grow" disabled={!text.trim() && !photo} onClick={save}>남기기</button>
          </div>
          <span className="tiny" style={{ color: 'var(--sub2)' }}>기록은 나만 봐요. 사진은 이 기기에만 저장돼요.</span>
        </section>
        {(trip.memories || []).map((e) => (
          <article key={e.id} className="flex gap12" style={{ alignItems: 'stretch' }}>
            <div className="stack" style={{ alignItems: 'center', gap: 6, width: 48, flex: 'none' }}><span className="tiny muted" style={{ fontWeight: 700 }}>{e.day}</span><span style={{ fontSize: 18, fontWeight: 700 }}>{e.date}</span><span style={{ flex: 1, width: 2, background: 'var(--line2)' }} /></div>
            <div className="grow stack gap8" style={{ paddingBottom: 8 }}>
              <span className="pill" style={{ alignSelf: 'flex-start', background: MOOD_BG[e.mood] || '#F1EBE7' }}>{e.mood}</span>
              {e.text && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6 }}>{e.text}</p>}
              {e.photo && <img src={e.photo} alt="여행 사진" style={{ borderRadius: 16, maxHeight: 220, objectFit: 'cover' }} />}
              <button className="link tiny muted" style={{ alignSelf: 'flex-start', fontWeight: 500 }} onClick={() => { setState((s) => { const t = s.trips[trip.id]; t.memories = t.memories.filter((x) => x.id !== e.id); }); }}>지우기</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function Settings() {
  const { state, ui } = useStore();
  const cfg = ui.config || {};
  const trips = Object.values(state.trips).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const set = (k, v) => setState((s) => { s.settings = { ...s.settings, [k]: v }; });
  const T = [['sound', '효과음', '담기 · 완료할 때 아주 짧은 소리 (한 점)'], ['haptic', '진동', '버튼을 누를 때 짧게 톡 (안드로이드)'], ['notify', '준비 알림', '홈에서 출발 전 할 일을 먼저 보여 줘요']];
  const asTab = ui.tab === 'settings' && ui.route !== 'settings';
  return (
    <div className={asTab ? 'screen' : 'full'}>
      {asTab ? <header className="pad" style={{ padding: 'calc(var(--safe-t) + 12px) 20px 8px' }}><h1 className="title">설정</h1></header> : <Header title="설정" />}
      <div className="scroll pad stack gap24" style={{ paddingTop: 4, paddingBottom: 24 }}>
        <section className="flex gap12">
          {cfg.user?.image ? <img src={cfg.user.image} alt="" width="56" height="56" style={{ borderRadius: 28 }} referrerPolicy="no-referrer" /> : <Avatar name={cfg.user?.name || '나'} size={56} ring={false} />}
          <span className="grow stack" style={{ gap: 2 }}>
            <b style={{ fontSize: 17 }}>{cfg.user?.name || '로그인하지 않았어요'}</b>
            <span className="small muted">{cfg.user ? `${cfg.user.email} · Google로 로그인` : cfg.auth ? '로그인하면 다른 기기에서도 이어서 써요' : '지금은 이 기기에만 저장돼요'}</span>
          </span>
        </section>
        {!cfg.user && cfg.auth && <button className="btn sm btn-point" onClick={() => signIn('google')}>Google로 로그인</button>}
        <section className="stack">
          <h2 className="sec-title">내 여행</h2>
          {trips.map((t) => {
            const n = dday(t), c = cityById(t.cityId);
            return (
              <button key={t.id} className="row row-btn" onClick={() => { fx('tap'); switchTrip(t.id); }}>
                <span className="tile" style={{ background: t.id === state.currentId ? 'var(--sky)' : '#F1EBE7', fontSize: 11 }}>{n > 0 ? `D-${n}` : -n < tripDays(t) ? '여행 중' : '지난'}</span>
                <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>{c.name} · {t.who}랑</b><span className="tiny muted">{md(dayDate(t, 0))} – {md(dayDate(t, tripDays(t) - 1))}{t.shared ? ' · 함께 쓰는 중' : ''}{t.id === state.currentId ? ' · 보는 중' : ''}</span></span>
                <Icon name="next" size={18} color="#B3A6A3" />
              </button>
            );
          })}
          <button className="row row-btn" style={{ fontWeight: 600, fontSize: 14 }} onClick={() => { fx('tap'); go('newtrip'); }}>+ 새 여행 만들기</button>
          <button className="row row-btn" onClick={() => { fx('tap'); go('memory'); }}><span className="tile" style={{ background: '#FBE3E5' }}><Icon name="book" size={18} /></span><span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>여행 기록</b><span className="tiny muted">사진 · 하루 메모</span></span><Icon name="next" size={18} color="#B3A6A3" /></button>
        </section>
        <section className="stack">
          <h2 className="sec-title">소리 · 알림</h2>
          {T.map(([k, label, sub]) => (
            <div key={k} className="row" style={{ minHeight: 60 }}>
              <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>{label}</b><span className="tiny muted">{sub}</span></span>
              <Toggle on={!!state.settings?.[k]} label={label} onChange={(v) => { set(k, v); if (k === 'sound' && v) setTimeout(() => fx('done'), 60); }} />
            </div>
          ))}
        </section>
        <section className="stack gap8">
          <h2 className="sec-title">연결 상태</h2>
          <span className="small muted">구글 로그인 {cfg.auth ? '켜짐' : '꺼짐'} · 구글 지도 {cfg.mapsKey ? '켜짐' : '꺼짐'} · 장소 사진·후기 {cfg.places ? '켜짐' : '꺼짐'} · 저장소 {cfg.db ? 'Supabase' : '이 기기'}</span>
        </section>
        <div className="stack gap4">
          {cfg.user && <button className="btn sm btn-line" onClick={() => { try { sessionStorage.removeItem('mt-guest'); } catch { /* */ } signOut({ callbackUrl: '/' }); }}><Icon name="out" size={18} />로그아웃</button>}
          <button className="btn sm" style={{ background: 'transparent', color: 'var(--danger)', fontWeight: 600, fontSize: 13 }} onClick={() => { if (window.confirm('이 기기에 저장된 여행을 모두 지울까요?')) deleteLocalData(); }}>이 기기의 여행 기록 지우기</button>
        </div>
      </div>
      {asTab && <TabBar />}
    </div>
  );
}

export const _unused = { joinShare, go };
