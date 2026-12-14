'use client';
import { checklistOf, cityById } from '@/lib/data/catalog';
import { dayRows, fmtTime } from '@/lib/plan';
import { currentTrip, dayDate, dday, go, md, placeMap, setTab, tripDays, useStore, WEEK } from '../store';
import { Avatar, fx, Icon, Mungi, TabBar } from '../ui';

export default function Home() {
  const { state, ui } = useStore();
  const trip = currentTrip(state);
  if (!trip) return null;
  const city = cityById(trip.cityId);
  const n = dday(trip), days = tripDays(trip);
  const todayIdx = n <= 0 && -n < days ? -n : 0;
  const byId = placeMap(trip);
  const sch = { stops: dayRows(trip, todayIdx, byId).filter((r) => r.type === 'stop').map((r) => ({ place: r.place, time: fmtTime(r.time) })) };
  const pack = checklistOf(trip);
  const done = pack.filter((p) => trip.checks?.[p.id]).length;
  const nextTodo = pack.filter((p) => !trip.checks?.[p.id]).sort((a, b) => (b.due || 0) - (a.due || 0))[0];
  const d0 = dayDate(trip, 0), dl = dayDate(trip, days - 1);
  const headline = n > 0 ? <>떠나기까지<br />{n}일 남았어</> : -n < days ? <>여행 {-n + 1}일째,<br />오늘도 즐겁게!</> : <>다녀온 여행,<br />기록을 남겨 볼까?</>;
  const members = trip.shared ? ui.shareInfo?.members || [] : [];
  return (
    <div className="screen">
      <div className="scroll">
        <div style={{ background: 'linear-gradient(180deg, #CFE4F2 0%, #E6F1F9 100%)', padding: 'calc(var(--safe-t) + 28px) 20px 22px', borderRadius: '0 0 28px 28px' }}>
          <div className="flex" style={{ alignItems: 'flex-end', gap: 8 }}>
            <div className="grow stack gap4" style={{ paddingBottom: 6 }}>
              <span className="flex" style={{ fontSize: 14, fontWeight: 500, gap: 2, alignItems: 'center' }}>{city.name} · {md(d0)} – {md(dl)} · {trip.who}랑
                <button aria-label="여행 수정" onClick={() => { fx('tap'); go('tripedit'); }} style={{ width: 32, height: 32, margin: '-6px 0', border: 'none', background: 'transparent', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <span style={{ width: 22, height: 22, borderRadius: 11, background: 'rgba(255,255,255,0.85)', border: '1px solid rgba(67,48,46,0.18)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="edit" size={12} stroke={2.4} /></span>
                </button>
              </span>
              <h1 className="jua" style={{ margin: 0, fontSize: 32, lineHeight: 1.15 }}>{headline}</h1>
            </div>
            <Mungi pose="front" size={96} float alt="웃고 있는 뭉이" />
          </div>
        </div>
        <div className="pad stack gap20" style={{ paddingTop: 20, paddingBottom: 20 }}>
          <button className="card-soft stack gap10" style={{ border: 'none', textAlign: 'left', color: 'var(--ink)' }} onClick={() => { fx('tap'); setTab('pack'); }}>
            <span className="flex between" style={{ fontSize: 14 }}><b>준비 {pack.length}개 중 {done}개 완료</b><span style={{ fontWeight: 600, textDecoration: 'underline' }}>이어서 하기</span></span>
            <span className="progress"><span style={{ width: `${pack.length ? (done / pack.length) * 100 : 0}%` }} /></span>
            <span className="small" style={{ color: 'var(--sub2)' }}>{nextTodo ? `다음 할 일 · ${nextTodo.title}` : '준비를 모두 마쳤어요!'}</span>
          </button>
          <section className="stack">
            <div className="flex between" style={{ marginBottom: 4 }}>
              <h2 className="h2">Day {todayIdx + 1} 일정 <span className="small muted" style={{ fontWeight: 500 }}>{md(dayDate(trip, todayIdx))} ({WEEK[dayDate(trip, todayIdx).getDay()]})</span></h2>
              <button className="link" onClick={() => { fx('tap'); setTab('itinerary'); }}>전체 보기</button>
            </div>
            {sch.stops.length === 0 && <span className="small muted" style={{ padding: '12px 0' }}>아직 담은 곳이 없어요. 탐색에서 담아 보세요.</span>}
            {sch.stops.map((s, i) => (
              <div key={s.place.id} className="row">
                <span className="num">{i + 1}</span>
                <span className="grow ellipsis" style={{ fontSize: 15, fontWeight: 500 }}>{s.place.name}</span>
                <span className="small muted" style={{ fontWeight: 600 }}>{s.time}</span>
              </div>
            ))}
          </section>
          <button className="btn btn-line sm block" onClick={() => { fx('tap'); go('together'); }}>
            {members.length > 1 ? <span className="flex">{members.slice(0, 4).map((m, i) => <span key={m.id} style={{ marginLeft: i ? -8 : 0 }}><Avatar name={m.name} color={m.color} size={26} /></span>)}</span> : <Icon name="invite" size={18} />}
            {members.length > 1 ? `${members.length}명이 함께 쓰는 중` : '일행 초대하기'}
          </button>
        </div>
      </div>
      <TabBar />
    </div>
  );
}
