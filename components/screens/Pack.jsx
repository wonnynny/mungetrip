'use client';
import { useState } from 'react';
import { checklistOf, CONSULAR_CALL, countryOf, guideFor, localKit, LOCAL_LINE, MY_SECTIONS, phrasesOf, recAppsFor, storeUrl, directionsUrl, VERIFIED_AT } from '@/lib/data/catalog';
import { back, currentTrip, dayDate, dday, edit, go, md, openSheet, placeMap, setState, toast, tripDays, uid, useStore } from '../store';
import { Avatar, fx, Header, Icon, Sheet, SheetHead, TabBar } from '../ui';

const speak = (text, lang) => {
  try { const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* 음성 없음 */ }
};
const SPEECH = { JP: 'ja-JP', CN: 'zh-CN', TW: 'zh-TW', VN: 'vi-VN', TH: 'th-TH', SG: 'en-SG', FR: 'fr-FR' };

export default function Pack() {
  const { state } = useStore();
  const trip = currentTrip(state);
  const country = countryOf(trip.cityId);
  const [seg, setSeg] = useState('준비');
  const items = checklistOf(trip);
  const recs = recAppsFor(trip);
  const [adding, setAdding] = useState(null); // 항목을 추가하고 있는 구역
  const [text, setText] = useState('');
  const addMine = (sec) => {
    const t = text.trim();
    if (!t) return;
    fx('add');
    setState((s) => { const tr = s.trips[trip.id]; tr.myChecks = [...(tr.myChecks || []), { id: uid(), sec, title: t.slice(0, 60) }]; });
    setText('');
    toast(`‘${t}’을(를) 넣었어요`);
  };
  const removeMine = (i) => {
    fx('tap');
    setState((s) => { const tr = s.trips[trip.id]; tr.myChecks = (tr.myChecks || []).filter((c) => c.id !== i.myId); const ck = { ...(tr.checks || {}) }; delete ck[i.id]; tr.checks = ck; });
    toast(`‘${i.title}’을(를) 지웠어요`);
  };
  const HINT = { 입국: '예: 여권 사본 출력하기', 통신: '예: 보조배터리 완충', '필수 앱': '예: 항공사 앱 체크인', 짐: '예: 우산, 상비약, 멀티탭', 기타: '예: 환전, 반려동물 맡기기' };
  const done = items.filter((i) => trip.checks?.[i.id]).length;
  const n = dday(trip);
  const toggle = (id) => {
    const on = !trip.checks?.[id];
    fx(on ? 'add' : 'tap');
    setState((s) => { const t = s.trips[trip.id]; t.checks = { ...(t.checks || {}), [id]: on }; });
    if (on && done + 1 === items.length) fx('done');
  };
  const action = (i) => {
    if (guideFor(i.id)) return ['가이드', () => go('guide', { id: i.id })];
    if (i.id.includes('esim') && i.section === '통신') return ['비교', () => go('esim')];
    if (i.app) return ['설치', () => window.open(storeUrl(i.app), '_blank', 'noopener')];
    if (i.url) return ['열기', () => window.open(i.url, '_blank', 'noopener')];
    return null;
  };
  const tools = [
    ['address', '주소 카드', `택시 기사님께 보여 주기 · ${country.name}어 크게`, 'card', '#CFE4F2', () => go('address')],
    ['phrases', '상황별 회화', '식당 · 교통 · 쇼핑 · 읽어 주기', 'chat', '#E4EDF4', () => go('phrases')],
    ['sos', '긴급 연락처', country.emergency, 'alert', '#F8D9C8', () => openSheet({ type: 'sos' })],
  ];
  return (
    <div className="screen">
      <header className="pad stack gap12" style={{ padding: 'calc(var(--safe-t) + 12px) 20px 0' }}>
        <h1 className="title">{country.name} 여행 준비</h1>
        <div className="seg" role="tablist" aria-label="준비 화면">
          {['준비', '현지에서'].map((x) => <button key={x} role="tab" aria-selected={seg === x} onClick={() => { fx('tap'); setSeg(x); }}>{x}</button>)}
        </div>
      </header>
      <div className="scroll pad" style={{ paddingTop: 18, paddingBottom: 20 }}>
        {seg === '준비' ? (
          <div className="stack gap20">
            <div className="card-soft stack gap8" style={{ padding: '14px 16px' }}>
              <div className="flex between" style={{ fontSize: 14 }}><b>{items.length}개 중 {done}개 완료</b><span style={{ color: 'var(--sub2)' }}>{n > 0 ? `출발 D-${n}` : n === 0 ? '오늘 출발' : '여행 중'}</span></div>
              <div className="progress"><span style={{ width: `${(done / items.length) * 100}%` }} /></div>
            </div>
            <div className="card-line stack gap4" style={{ background: 'var(--surf)', border: 'none' }}>
              <span className="tiny muted" style={{ fontWeight: 700 }}>{country.name}에서 꼭 알아 둘 것</span>
              <span className="small">전압 {country.voltage} · {country.plug}{country.koreanPlugOk ? ' (한국 플러그 대부분 OK)' : ' (어댑터 필요)'}</span>
              <span className="small">{country.tip} · {country.note}</span>
            </div>
            {MY_SECTIONS.map((sec) => {
              const list = items.filter((i) => i.section === sec);
              if (!list.length && sec !== '기타' && adding !== sec) return null;
              return (
                <section key={sec} className="stack">
                  <h2 className="sec-title" style={{ marginBottom: 2 }}>{sec === '기타' ? '내가 더 챙길 것' : sec}</h2>
                  {list.map((i) => <CheckRow key={i.id} i={i} trip={trip} action={action(i)} onToggle={() => toggle(i.id)} onRemove={i.mine ? () => removeMine(i) : null} />)}
                  {adding === sec ? (
                    <form className="flex gap8" style={{ padding: '8px 0' }} onSubmit={(e) => { e.preventDefault(); addMine(sec); }}>
                      <input className="text-in grow" style={{ minWidth: 0, height: 46 }} autoFocus value={text} maxLength={60} onChange={(e) => setText(e.target.value)} placeholder={HINT[sec]} aria-label={`${sec}에 넣을 항목`}
                        onKeyDown={(e) => { if (e.key === 'Escape') { setAdding(null); setText(''); } }} />
                      <button className="btn sm btn-point" style={{ flex: 'none' }} disabled={!text.trim()}>넣기</button>
                      <button type="button" className="btn sm btn-line" style={{ flex: 'none' }} onClick={() => { setAdding(null); setText(''); }}>닫기</button>
                    </form>
                  ) : (
                    <button className="flex gap8" onClick={() => { fx('tap'); setAdding(sec); setText(''); }}
                      style={{ alignSelf: 'flex-start', minHeight: 40, padding: '0 2px', border: 'none', background: 'transparent', color: '#4F7A9E', fontSize: 14, fontWeight: 600, cursor: 'pointer', alignItems: 'center' }}>
                      <Icon name="plus" size={16} />{sec === '기타' ? '챙길 것 추가' : `${sec}에 추가`}
                    </button>
                  )}
                  {sec === '필수 앱' && recs.length > 0 && (
                    <div className="stack" style={{ marginTop: 14 }}>
                      <div className="flex between" style={{ alignItems: 'baseline' }}>
                        <h2 className="sec-title" style={{ margin: 0 }}>추천 앱</h2>
                        <span className="tiny muted">있으면 편해요 · 준비 개수엔 안 들어가요</span>
                      </div>
                      {recs.map((i) => <CheckRow key={i.id} i={i} trip={trip} action={['설치', () => window.open(storeUrl(i.app), '_blank', 'noopener')]} onToggle={() => { const on = !trip.checks?.[i.id]; fx(on ? 'add' : 'tap'); setState((st) => { const t = st.trips[trip.id]; t.checks = { ...(t.checks || {}), [i.id]: on }; }); }} soft />)}
                    </div>
                  )}
                </section>
              );
            })}
            <p className="tiny muted" style={{ margin: 0 }}>입국 정보 확인일 {VERIFIED_AT} · 출발 전 외교부 해외안전여행에서 한 번 더 확인하세요.</p>
          </div>
        ) : (
          <div className="stack gap10">
            <RateCard trip={trip} />
            <LedgerCard trip={trip} />
            <h2 className="sec-title" style={{ margin: '10px 0 0' }}>더 보기</h2>
            {tools.map(([id, title, sub, icon, bg, fn]) => (
              <button key={id} className="card-line flex gap12" style={{ minHeight: 68, textAlign: 'left' }} onClick={() => { fx('tap'); fn(); }}>
                <span className="tile" style={{ background: bg }}><Icon name={icon} size={20} /></span>
                <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>{title}</b><span className="tiny muted">{sub}</span></span>
                <Icon name="next" size={18} color="#B3A6A3" />
              </button>
            ))}
          </div>
        )}
      </div>
      <TabBar />
    </div>
  );
}

function CheckRow({ i, trip, action: a, onToggle, onRemove, soft }) {
  const on = !!trip.checks?.[i.id];
  return (
    <div className="row" style={{ minHeight: 56 }}>
      <input type="checkbox" checked={on} onChange={onToggle} id={`ck-${i.id}`} style={{ width: 22, height: 22, margin: 0, accentColor: '#43302E', flex: 'none' }} />
      <label htmlFor={`ck-${i.id}`} className="grow stack" style={{ gap: 0, cursor: 'pointer', padding: '8px 0', minWidth: 0 }}>
        <span style={{ fontSize: 15, fontWeight: soft ? 500 : 500, color: on ? '#9A8C89' : 'var(--ink)', textDecoration: on ? 'line-through' : 'none' }}>{i.title}</span>
        {(i.sub || i.due) && <span className="tiny muted">{i.sub}{i.due && !on ? ` · 출발 ${i.due}일 전까지` : ''}</span>}
      </label>
      {a && <button className="pill" style={{ border: 'none', height: 30, padding: '0 12px', background: soft ? '#F1EDEA' : 'var(--sky)', flex: 'none' }} onClick={() => { fx('tap'); a[1](); }}>{a[0]}</button>}
      {onRemove && <button className="icon-btn" style={{ width: 36, height: 36, flex: 'none' }} aria-label={`${i.title} 지우기`} onClick={onRemove}><Icon name="close" size={16} color="#9A8C89" /></button>}
    </div>
  );
}

const UNIT = { JP: '엔', CN: '위안', VN: '동', TH: '바트', TW: '대만달러', SG: '싱가포르달러', FR: '유로' };

// 현지에서: 환율 계산기 (바로 쓰기)
function RateCard({ trip }) {
  const country = countryOf(trip.cityId);
  const kit = localKit(country.code);
  const unit = UNIT[country.code] || kit?.currency || '';
  const rate = trip.rate || kit?.rate || 1;
  const [amt, setAmt] = useState('100');
  const [toWon, setToWon] = useState(true);
  const [editRate, setEditRate] = useState(false);
  const v = Number(amt) || 0;
  const out = toWon ? `${Math.round(v * rate).toLocaleString('ko-KR')}원` : `${(v / rate).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}${unit}`;
  return (
    <section className="card-line stack gap12" style={{ padding: 16 }}>
      <div className="flex between">
        <span className="flex gap8"><span className="tile" style={{ background: '#E3EFE0', width: 32, height: 32 }}><Icon name="money" size={18} /></span><b style={{ fontSize: 16 }}>환율 계산기</b></span>
        <button className="pill" style={{ border: 'none', height: 30, padding: '0 12px', background: 'var(--sky)' }} onClick={() => { fx('tap'); setToWon(!toWon); }}>{toWon ? `${unit} → 원` : `원 → ${unit}`} ⇄</button>
      </div>
      <label className="field" style={{ height: 56 }}>
        <span className="sr">{toWon ? unit : '원'} 금액</span>
        <input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} style={{ fontSize: 22, fontWeight: 700 }} />
        <span style={{ fontWeight: 700, color: 'var(--sub2)' }}>{toWon ? unit : '원'}</span>
      </label>
      <div className="card-soft flex between" style={{ padding: '12px 14px' }}><span className="small muted">{toWon ? '원화로' : `${unit}로`}</span><b style={{ fontSize: 24 }}>{out}</b></div>
      <div className="chips">{(toWon ? [10, 50, 100, 500, 1000] : [10000, 50000, 100000]).map((x) => <button key={x} className="chip" onClick={() => { fx('tap'); setAmt(String(x)); }}>{x.toLocaleString('ko-KR')}</button>)}</div>
      {editRate ? (
        <form className="flex gap8" onSubmit={(e) => { e.preventDefault(); const r = Number(e.currentTarget.elements.rt.value); if (r > 0) { setState((s) => { s.trips[trip.id].rate = r; }); toast('환율을 바꿨어요'); } setEditRate(false); }}>
          <label className="field grow" style={{ height: 44 }}><span className="small muted" style={{ whiteSpace: 'nowrap' }}>1{unit} =</span><input name="rt" inputMode="decimal" defaultValue={rate} aria-label="환율" /><span className="small muted">원</span></label>
          <button className="btn sm btn-line">저장</button>
        </form>
      ) : (
        <button className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => setEditRate(true)}>1{unit} = {rate.toLocaleString('ko-KR')}원 {trip.rate ? '(내가 고친 환율)' : '(예시 환율)'} · 오늘 환율로 고치기</button>
      )}
    </section>
  );
}

// 현지에서: 가계부 (바로 적기)
function LedgerCard({ trip }) {
  const { ui } = useStore();
  const country = countryOf(trip.cityId);
  const unit = UNIT[country.code] || '';
  const people = trip.shared && ui.shareInfo?.members?.length ? ui.shareInfo.members.map((m) => m.name) : trip.people || ['나'];
  const E = trip.expenses || [];
  const total = E.reduce((a, e) => a + e.amount, 0);
  const rate = trip.rate || localKit(country.code)?.rate || 0;
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [payer, setPayer] = useState(people[0]);
  const fmt = (n) => `${Math.round(n).toLocaleString('ko-KR')}${unit}`;
  const n = dday(trip), days = tripDays(trip);
  const dayIdx = n <= 0 && -n < days ? -n : 0;
  const save = (e) => {
    e.preventDefault();
    const a = Number(amount);
    if (!title.trim() || !a) return;
    fx('add');
    edit(`가계부에 ${title.trim()} ${a.toLocaleString('ko-KR')}${unit}을 적었어요`, (t) => { t.expenses = [{ id: uid(), title: title.trim(), amount: a, payer: people.includes(payer) ? payer : people[0], day: md(dayDate(t, dayIdx)), at: Date.now() }, ...(t.expenses || [])]; });
    setTitle(''); setAmount('');
  };
  return (
    <section className="card-line stack gap12" style={{ padding: 16 }}>
      <div className="flex between">
        <span className="flex gap8"><span className="tile" style={{ background: '#FBE3E5', width: 32, height: 32 }}><Icon name="wallet" size={18} /></span><b style={{ fontSize: 16 }}>가계부</b></span>
        <button className="link small" onClick={() => { fx('tap'); go('ledger'); }}>정산 · 전체 보기</button>
      </div>
      <div className="stack" style={{ gap: 0 }}>
        <span style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em' }}>{fmt(total)}</span>
        <span className="tiny muted">{people.length}명 · 1인당 {fmt(people.length ? total / people.length : 0)}{rate ? ` · 약 ${Math.round(total * rate).toLocaleString('ko-KR')}원` : ''}</span>
      </div>
      <form className="stack gap8" onSubmit={save}>
        <div className="flex gap8">
          <input className="text-in grow" style={{ minWidth: 0 }} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="어디에 썼나요? (예: 택시)" aria-label="쓴 곳" />
          <input className="text-in" style={{ width: 110 }} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder={`0${unit}`} aria-label={`금액 (${unit})`} />
        </div>
        {people.length > 1 && <div className="chips"><span className="tiny muted" style={{ alignSelf: 'center' }}>낸 사람</span>{people.map((p) => <button type="button" key={p} className="chip" aria-pressed={payer === p} onClick={() => setPayer(p)}>{p}</button>)}</div>}
        <button className="btn btn-point block" disabled={!title.trim() || !Number(amount)}>+ 적기</button>
      </form>
      {E.length > 0 && (
        <div className="stack">
          {E.slice(0, 4).map((e) => (
            <div key={e.id} className="row" style={{ minHeight: 48 }}>
              <Avatar name={e.payer} size={28} ring={false} color={e.payer === people[0] ? '#CFE4F2' : '#F8D2BE'} />
              <span className="grow ellipsis" style={{ fontSize: 14, fontWeight: 500 }}>{e.title}</span>
              <span className="tiny muted">{e.day}</span>
              <b style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{fmt(e.amount)}</b>
            </div>
          ))}
          {E.length > 4 && <button className="link small" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={() => go('ledger')}>{E.length - 4}개 더 보기</button>}
        </div>
      )}
    </section>
  );
}

export function Guide() {
  const { ui } = useStore();
  const g = guideFor(ui.params?.id);
  const trip = currentTrip();
  if (!g) return null;
  return (
    <div className="full">
      <Header title={g.title} />
      <div className="scroll pad stack gap16" style={{ paddingTop: 4, paddingBottom: 16 }}>
        <div className="chips">{g.chips.map((c) => <span key={c} className="pill" style={{ height: 30, fontSize: 13, fontWeight: 600 }}>{c}</span>)}</div>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, color: 'var(--sub2)' }}>{g.intro}</p>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {g.steps.map(([title, body], i) => (
            <li key={i} className="flex gap12" style={{ alignItems: 'stretch' }}>
              <div className="stack" style={{ alignItems: 'center', width: 32, flex: 'none' }}>
                <span className="num" style={{ width: 32, height: 32, borderRadius: 16, fontSize: 14 }}>{i + 1}</span>
                <span style={{ flex: 1, width: 2, marginTop: 4, background: i === g.steps.length - 1 ? 'transparent' : 'var(--track)' }} />
              </div>
              <div className="stack gap4" style={{ padding: '4px 0 20px', flex: 1 }}>
                <h2 className="h2" style={{ fontSize: 16 }}>{title}</h2>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--sub2)' }}>{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="card-line small" style={{ margin: 0, background: 'var(--surf)', border: 'none', color: 'var(--sub2)', lineHeight: 1.6 }}>절차는 바뀔 수 있어요. 출발 전에 공식 안내를 한 번 더 확인해 주세요.</p>
      </div>
      <div className="flex gap8" style={{ padding: '12px 20px calc(20px + var(--safe-b))', borderTop: '1px solid var(--line)' }}>
        {g.url && <a className="btn btn-line grow" href={g.url} target="_blank" rel="noreferrer" style={{ fontSize: 15 }}>공식 사이트 열기</a>}
        <button className="btn btn-point grow" onClick={() => { fx('done'); setState((s) => { const t = s.trips[trip.id]; t.checks = { ...(t.checks || {}), [ui.params.id]: true }; }); back(); }}>다 했어요</button>
      </div>
    </div>
  );
}

export function Esim() {
  const trip = currentTrip();
  const country = countryOf(trip.cityId);
  const [who, setWho] = useState(trip.who === '혼자' || trip.who === '연인' ? '혼자 또는 둘' : '셋 이상');
  const best = who === '셋 이상' ? 'wifi' : 'esim';
  const O = [
    ['esim', '이심 (eSIM)', 'QR 코드로 설치하는 데이터. 유심을 갈아 끼우지 않아서 한국 번호 문자도 그대로 받아요.', [['비용', '저렴'], ['설치', 'QR 1분'], ['나눠 쓰기', '핫스팟']]],
    ['wifi', '포켓 와이파이', '기기 하나로 여러 명이 함께 써요. 공항에서 받고 돌려줘야 하고, 충전을 챙겨야 해요.', [['비용', '보통'], ['설치', '없음'], ['나눠 쓰기', '여러 명']]],
    ['usim', '유심', '이심이 안 되는 폰이라면 좋아요. 도착해서 갈아 끼우고, 한국 유심은 잘 보관해요.', [['비용', '저렴'], ['설치', '갈아 끼우기'], ['나눠 쓰기', '핫스팟']]],
    ['roam', '통신사 로밍', '아무것도 안 해도 돼서 가장 편해요. 대신 하루 요금이 가장 비싸요.', [['비용', '비쌈'], ['설치', '신청만'], ['나눠 쓰기', '핫스팟']]],
  ];
  return (
    <div className="full">
      <Header title="데이터 준비 비교" />
      <div className="scroll pad stack gap16" style={{ paddingTop: 4, paddingBottom: 24 }}>
        {country.code === 'CN' && <div className="card-soft small" style={{ lineHeight: 1.6 }}><b>중국은 꼭 확인!</b> 구글·카카오톡·인스타그램이 막혀 있어요. 이심을 살 때 ‘홍콩 경유’ 같은 <b>로밍형(해외 경유망)</b>인지 확인하세요. 로밍도 같은 이유로 잘 돼요.</div>}
        <section className="stack gap10">
          <h2 className="h2" style={{ fontSize: 15 }}>누가 쓰나요?</h2>
          <div className="seg" role="radiogroup" aria-label="사용 인원">{['혼자 또는 둘', '셋 이상'].map((x) => <button key={x} role="radio" aria-checked={who === x} onClick={() => { fx('tap'); setWho(x); }}>{x}</button>)}</div>
        </section>
        {O.map(([id, name, desc, stats]) => (
          <article key={id} className="stack gap10" style={{ borderRadius: 20, padding: 16, background: id === best ? 'var(--softbg)' : '#F7F5F4', border: `2px solid ${id === best ? '#43302E' : 'transparent'}` }}>
            <div className="flex gap8"><h3 className="grow" style={{ margin: 0, fontSize: 17 }}>{name}</h3>{id === best && <span className="pill" style={{ background: 'var(--point)', color: '#FFFFFF' }}>추천</span>}</div>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--sub2)' }}>{desc}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>{stats.map(([k, v]) => <span key={k} className="stack" style={{ borderRadius: 12, background: '#FFFFFF', padding: '8px 10px', gap: 2 }}><span className="tiny muted" style={{ fontWeight: 600, fontSize: 11 }}>{k}</span><b style={{ fontSize: 14 }}>{v}</b></span>)}</div>
          </article>
        ))}
        <div className="card-line stack gap4" style={{ background: 'var(--surf)', border: 'none' }}>
          <h3 style={{ margin: 0, fontSize: 14 }}>내 폰이 이심을 지원하나요?</h3>
          <p className="small" style={{ margin: 0, lineHeight: 1.6, color: 'var(--sub2)' }}>아이폰은 XS 이후, 갤럭시는 S23 이후 대부분 지원해요. 설정 › 휴대전화 정보에서 ‘EID’가 보이면 쓸 수 있어요.</p>
        </div>
      </div>
    </div>
  );
}

export function Address() {
  const { state } = useStore();
  const trip = currentTrip(state);
  const country = countryOf(trip.cityId);
  const line = LOCAL_LINE[country.code] || LOCAL_LINE.SG;
  const byId = placeMap(trip);
  const cards = [
    trip.spots?.hotel && { id: 'hotel', tag: '숙소', p: trip.spots.hotel, text: line.take },
    trip.spots?.depart && { id: 'depart', tag: '공항', p: trip.spots.depart, text: line.place },
    ...(trip.days || []).flat().slice(0, 12).map((id) => byId[id] && { id, tag: '장소', p: { ...byId[id], local: byId[id].en }, text: line.place }),
  ].filter(Boolean);
  const [sel, setSel] = useState(cards[0]?.id);
  const c = cards.find((x) => x.id === sel) || cards[0];
  return (
    <div className="full">
      <Header title="주소 카드" />
      <div className="scroll pad stack gap16" style={{ paddingTop: 4, paddingBottom: 20 }}>
        <p className="small muted" style={{ margin: 0, fontSize: 14 }}>택시 기사님이나 길을 묻고 싶은 분께 화면을 그대로 보여 주세요.</p>
        {!c ? (
          <div className="card-soft stack gap10"><b>숙소를 먼저 넣어 주세요</b><span className="small" style={{ color: 'var(--sub2)' }}>일정 탭 › 숙소 · 공항에서 호텔을 넣으면 현지어 주소 카드가 만들어져요.</span><button className="btn sm btn-point" onClick={() => { back(); openSheet({ type: 'spot', target: 'hotel' }); }}>숙소 넣기</button></div>
        ) : (
          <>
            <section aria-label={`${c.tag} 주소 카드`} className="stack gap12" style={{ borderRadius: 24, border: '2px solid #43302E', padding: '22px 20px' }}>
              <span className="pill" style={{ alignSelf: 'flex-start', background: 'var(--sky)' }}>{c.tag}</span>
              <p lang={line.lang} style={{ margin: 0, fontSize: 26, fontWeight: 700, lineHeight: 1.45 }}>{c.text}</p>
              <p style={{ margin: 0, fontSize: 20, fontWeight: 700, lineHeight: 1.5 }}>{c.p.local || c.p.name}</p>
              {c.p.address && <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6 }}>{c.p.address}</p>}
              <p className="small muted" style={{ margin: 0, paddingTop: 12, borderTop: '1px solid var(--line)', lineHeight: 1.6 }}>{c.tag === '숙소' ? '이 호텔까지 가 주세요.' : '여기로 가 주세요.'} · {c.p.name}</p>
            </section>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button className="btn sm btn-point" onClick={() => { fx('tap'); speak(c.text, SPEECH[country.code] || 'en-US'); }}><Icon name="speaker" size={18} />읽어 주기</button>
              <a className="btn sm btn-line" href={directionsUrl(c.p, country)} target="_blank" rel="noreferrer"><Icon name="pin" size={18} />지도로 길찾기</a>
            </div>
            <section className="stack">
              <h2 className="sec-title">다른 카드</h2>
              {cards.filter((x) => x.id !== c.id).map((x) => (
                <button key={x.id} className="row row-btn" onClick={() => { fx('tap'); setSel(x.id); }}>
                  <span className="tile">{x.tag === '숙소' ? 'H' : x.tag === '공항' ? '✈' : '·'}</span>
                  <span className="grow stack" style={{ gap: 0 }}><b style={{ fontSize: 15 }}>{x.p.name}</b><span className="tiny muted">{x.tag}</span></span>
                  <Icon name="next" size={18} color="#B3A6A3" />
                </button>
              ))}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export function Phrases() {
  const trip = currentTrip();
  const country = countryOf(trip.cityId);
  const all = phrasesOf(country.code);
  const cats = Object.keys(all);
  const [cat, setCat] = useState(cats[0]);
  const [big, setBig] = useState(null);
  return (
    <div className="full">
      <Header title={`상황별 회화 · ${{ JP: '일본어', CN: '중국어', TW: '중국어', VN: '베트남어', TH: '태국어', SG: '영어', FR: '프랑스어' }[country.code] || ''}`} />
      {cats.length > 1 && <div role="tablist" aria-label="상황" className="hscroll" style={{ padding: '4px 20px 12px', flex: 'none' }}>{cats.map((c) => <button key={c} role="tab" className="chip" aria-selected={cat === c} onClick={() => { fx('tap'); setCat(c); }}>{c}</button>)}</div>}
      <div className="scroll pad stack gap10" style={{ paddingTop: 4, paddingBottom: 24 }}>
        {all[cat].map(([ko, local, say]) => (
          <article key={ko} className="card-line flex gap12">
            <button className="grow row-btn stack gap4" onClick={() => setBig({ ko, local })} aria-label={`${ko} 크게 보기`}>
              <span className="small muted" style={{ fontWeight: 600 }}>{ko}</span>
              <span style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.4 }}>{local}</span>
              {say && <span className="small" style={{ color: '#4F7A9E' }}>{say}</span>}
            </button>
            <button className="icon-btn" style={{ background: 'var(--softbg)' }} aria-label={`${ko} 듣기`} onClick={() => { fx('tap'); speak(local, SPEECH[country.code] || 'en-US'); }}><Icon name="speaker" size={20} /></button>
          </article>
        ))}
        <p className="small muted" style={{ margin: '6px 0 0' }}>문장을 누르면 화면 가득 크게 보여 줘요.</p>
      </div>
      {big && (
        <button onClick={() => setBig(null)} aria-label="닫기" style={{ position: 'absolute', inset: 0, zIndex: 50, border: 'none', background: '#FFFFFF', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: 28 }}>
          <span style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.35, textAlign: 'center' }}>{big.local}</span>
          <span className="muted" style={{ fontSize: 16 }}>{big.ko} · 눌러서 닫기</span>
        </button>
      )}
    </div>
  );
}

export function RateSheet() {
  const trip = currentTrip();
  const country = countryOf(trip.cityId);
  const kit = localKit(country.code);
  const [rate, setRate] = useState(kit?.rate || 1);
  const [amt, setAmt] = useState('100');
  const v = Number(amt) || 0;
  return (
    <Sheet label="환율 계산기">
      <SheetHead title="환율 계산기" sub="예시 환율이에요. 오늘 환율로 고쳐 쓰세요." />
      <label className="lab" htmlFor="amt">{kit?.currency}</label>
      <input id="amt" className="text-in" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} style={{ fontSize: 24, height: 60, fontWeight: 700 }} />
      <div className="card-soft flex between"><span className="small muted">원화로</span><b style={{ fontSize: 24 }}>{Math.round(v * rate).toLocaleString('ko-KR')}원</b></div>
      <div className="chips">{[10, 50, 100, 500, 1000].map((x) => <button key={x} className="chip" onClick={() => setAmt(String(x))}>{x.toLocaleString('ko-KR')}</button>)}</div>
      <label className="lab" htmlFor="rate">1 {kit?.currency} = 몇 원?</label>
      <input id="rate" className="text-in" inputMode="decimal" value={rate} onChange={(e) => setRate(Number(e.target.value.replace(/[^0-9.]/g, '')) || 0)} />
    </Sheet>
  );
}

export function SosSheet() {
  const trip = currentTrip();
  const country = countryOf(trip.cityId);
  return (
    <Sheet label="긴급 연락처">
      <SheetHead title="긴급 연락처" sub={country.name} />
      <div className="card-soft stack gap4"><span className="tiny muted" style={{ fontWeight: 700 }}>현지 긴급 번호</span><b style={{ fontSize: 20 }}>{country.emergency}</b></div>
      <div className="card-line stack gap4"><span className="tiny muted" style={{ fontWeight: 700 }}>영사콜센터 (24시간, 한국어)</span><b style={{ fontSize: 18 }}>{CONSULAR_CALL}</b><a className="link" href={`tel:${CONSULAR_CALL}`} style={{ alignSelf: 'flex-start' }}>전화 걸기</a></div>
      <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>여권을 잃어버리면 가까운 대한민국 대사관·영사관에서 여행증명서를 받을 수 있어요. 여권 사진 면을 휴대폰에 저장해 두세요.</p>
    </Sheet>
  );
}

export { edit };
