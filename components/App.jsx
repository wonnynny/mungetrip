'use client';
import { useEffect } from 'react';
import { back, boot, currentTrip, getUi, joinShare, pullShared, resetTo, setTab, shareModeNow, toast, useStore, watchDemo } from './store';
import { Mungi } from './ui';
import { Login, NewTrip, CalendarSheet, TripEdit } from './screens/Start';
import Home from './screens/Home';
import Itinerary, { LegSheet, MapFull, Personalize, SpotSheet, StopSheet } from './screens/Itinerary';
import { HotelSearch, TripSetup } from './screens/TripSetup';
import Explore, { MyPlaceSheet, PlaceSheet } from './screens/Explore';
import Pack, { Address, Esim, Guide, Phrases, RateSheet, SosSheet } from './screens/Pack';
import { ExpenseSheet, Ledger, Memory, Settings, Together } from './screens/People';

const TABS = { home: Home, itinerary: Itinerary, explore: Explore, pack: Pack, settings: Settings };
const ROUTES = { map: MapFull, personalize: Personalize, together: Together, ledger: Ledger, memory: Memory, address: Address, phrases: Phrases, guide: Guide, esim: Esim, settings: Settings, tripedit: TripEdit, tripsetup: TripSetup, hotelsearch: HotelSearch };
const SHEETS = { calendar: CalendarSheet, spot: SpotSheet, stop: StopSheet, leg: LegSheet, myplace: MyPlaceSheet, place: PlaceSheet, rate: RateSheet, sos: SosSheet, expense: ExpenseSheet };

export default function App() {
  const { state, ui } = useStore();

  useEffect(() => { boot(); }, []);

  // 브라우저 뒤로 가기 = 앱 안에서 뒤로
  useEffect(() => {
    const f = () => { const u = getUi(); if (u.sheet || u.route) back(); };
    window.addEventListener('popstate', f);
    return () => window.removeEventListener('popstate', f);
  }, []);

  // 초대 링크 (?join=CODE)
  useEffect(() => {
    if (!ui.loaded) return;
    const code = new URLSearchParams(location.search).get('join');
    if (!code) return;
    if (shareModeNow() === 'login') { toast('초대받은 여행에 들어가려면 먼저 구글로 로그인해 주세요'); resetTo('login'); return; }
    history.replaceState(null, '', '/');
    joinShare(code).then((ok) => { if (ok) { resetTo(null, 'itinerary'); toast('함께 쓰는 여행에 들어왔어요'); } });
  }, [ui.loaded]);

  // 함께 쓰는 여행이면 4초마다 최신 상태 받기
  const code = currentTrip(state)?.shared?.code;
  useEffect(() => {
    if (!code) return;
    pullShared();
    const t = setInterval(() => { if (document.visibilityState === 'visible') pullShared(); }, 4000);
    const unwatch = watchDemo(() => pullShared());
    return () => { clearInterval(t); unwatch(); };
  }, [code]);

  if (!ui.loaded) {
    return <div className="app" style={{ alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(180deg, #CFE4F2, #F6FAFD)' }}><Mungi pose="fly" size={140} float alt="뭉게트립을 여는 중" /></div>;
  }

  const trip = currentTrip(state);
  let body;
  if (ui.route === 'login') body = <Login />;
  else if (ui.route === 'newtrip' || !trip) body = <NewTrip />;
  else {
    const Tab = TABS[ui.tab] || Home;
    const Route = ui.route ? ROUTES[ui.route] : null;
    body = (
      <>
        <Tab />
        {Route && <Route key={ui.route} />}
      </>
    );
  }
  const Sheet = ui.sheet ? SHEETS[ui.sheet.type] : null;
  return (
    <div className="app">
      {body}
      {Sheet && (trip || ui.sheet.type === 'calendar') && <Sheet key={`${ui.sheet.type}-${ui.sheet.id || ''}`} />}
      {ui.toast && <div className="toast" role="status">{ui.toast}</div>}
    </div>
  );
}

export { setTab };
