'use client';
import { useEffect, useRef, useState } from 'react';
import { back, closeSheet, getState, setTab, useStore } from './store';
import { KIND_TINT } from '@/lib/data/catalog';

// ───────── 효과음 D (한 점) · 진동
let ctx = null;
function tone(f, at, dur, peak) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* 소리 없음 */ }
}
export function fx(kind = 'tap') {
  const s = getState().settings || {};
  if (s.sound) {
    if (kind === 'tap') tone(2100, 0, 0.03, 0.05);
    if (kind === 'add') tone(1600, 0, 0.05, 0.09);
    if (kind === 'done') { tone(1600, 0, 0.05, 0.08); tone(2130, 0.07, 0.07, 0.08); }
  }
  if (s.haptic) { try { navigator.vibrate?.(kind === 'done' ? [12, 50, 16] : kind === 'add' ? 14 : 8); } catch { /* */ } }
}

// ───────── 아이콘 (선 아이콘)
const P = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18',
  home: 'M4 11l8-7 8 7v9h-5v-6h-6v6H4z', cal: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  search: 'M11 5a6 6 0 1 0 0 12a6 6 0 1 0 0-12zM16 16l4 4', check: 'M4 4h16v16H4zM8 12l3 3 5-6',
  invite: 'M10 4.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7zM3.5 19c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5M19 8v6M16 11h6',
  expand: 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7', pin: 'M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11zM12 8a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
  speaker: 'M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 0 1 0 6', photo: 'M3 5h18v14H3zM9 8.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3zM4 18l5-5 4 4 3-3 4 4',
  user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM4 20c1.2-4 4.4-6 8-6s6.8 2 8 6', book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h4',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  route: 'M6 19a2 2 0 1 0 0-4a2 2 0 1 0 0 4zM18 9a2 2 0 1 0 0-4a2 2 0 1 0 0 4zM8 17h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4', hotel: 'M4 20V6h16v14M4 13h16M8 9h2M14 9h2M10 20v-3h4v3',
  plane: 'M3 14l18-6-6 10-3-4-4 3 1-5z', star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z',
  card: 'M4 6h16v12H4zM8 10h8M8 14h5', chat: 'M5 5h14v10H9l-4 4z', money: 'M7 8h10M7 12h10M7 16h6', wallet: 'M5 7h14v11H5zM5 11h14M15 15h2',
  alert: 'M12 4l8 15H4zM12 10v4M12 17v.5', copy: 'M8 8h11v11H8zM5 5h11v3M5 5v11h3', share: 'M12 4v11M8 8l4-4 4 4M5 13v6h14v-6',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', target: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', tidy: 'M4 7h11M4 12h7M4 17h4M17 5v14M14 16l3 3 3-3', out: 'M10 5H5v14h5M14 8l4 4-4 4M18 12H9',
};
export function Icon({ name, size = 22, color = 'currentColor', stroke = 1.9, fill = 'none' }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill={fill} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
      <path d={P[name]} />
    </svg>
  );
}

export function Header({ title, onBack = back, right }) {
  return (
    <header className="hdr">
      <button className="icon-btn" aria-label="뒤로" onClick={() => { fx('tap'); onBack(); }}><Icon name="back" /></button>
      <h1>{title}</h1>
      {right}
    </header>
  );
}

export function Mungi({ pose = 'front', size = 96, alt = '구름 캐릭터 뭉이', float = false }) {
  return <img src={`/mungi/${pose}.png`} alt={alt} width={size} height={size} className={float ? 'float' : ''} style={{ width: size, height: size, objectFit: 'contain' }} />;
}

const TABS = [['home', '홈', 'home'], ['itinerary', '일정', 'cal'], ['explore', '탐색', 'search'], ['pack', '준비', 'check'], ['settings', '설정', 'gear']];
export function TabBar() {
  const { ui } = useStore();
  return (
    <nav className="tabbar" aria-label="하단 탭">
      {TABS.map(([id, label, icon]) => (
        <button key={id} aria-current={ui.tab === id ? 'page' : undefined} onClick={() => { fx('tap'); setTab(id); }}>
          <span className="ic"><Icon name={icon} size={22} stroke={ui.tab === id ? 2 : 1.8} /></span>{label}
        </button>
      ))}
    </nav>
  );
}

export function Sheet({ label, children, tall = false, onClose = closeSheet }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const f = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', f);
    ref.current?.focus?.({ preventScroll: true });
    return () => window.removeEventListener('keydown', f);
  }, []);
  return (
    <div className="sheet-wrap">
      <button className="sheet-bg" aria-label="닫기" onClick={onClose} />
      <section ref={ref} tabIndex={-1} role="dialog" aria-label={label} className={`sheet${tall ? ' tall' : ''}`} style={{ outline: 'none' }}>
        <span className="grab" aria-hidden="true" />
        {children}
      </section>
    </div>
  );
}

export function SheetHead({ title, sub, onClose = closeSheet }) {
  return (
    <div className="flex between" style={{ alignItems: 'flex-start' }}>
      <div className="stack gap4"><h2 className="h2" style={{ fontSize: 18 }}>{title}</h2>{sub && <span className="small muted">{sub}</span>}</div>
      <button className="icon-btn" style={{ width: 40, height: 40 }} aria-label="닫기" onClick={onClose}><Icon name="close" size={20} /></button>
    </div>
  );
}

/** 장소 사진: 구글 사진이 있으면 실제 사진, 없으면 종류 색 바탕 */
export function PlacePhoto({ place, height = 168, radius = 18, label = true, count }) {
  const [broken, setBroken] = useState(false);
  const tint = KIND_TINT[place?.kind] || '#E3EEF6';
  const src = place?.photo && !broken ? `/api/photo?name=${encodeURIComponent(place.photo)}&w=900` : null;
  return (
    <span className="photo" style={{ height, borderRadius: radius, background: tint }}>
      {src ? <img src={src} alt={`${place.name} 사진`} loading="lazy" onError={() => setBroken(true)} /> : (
        <span className="stack gap4" style={{ alignItems: 'center' }}><Icon name="photo" size={28} color="#6B5552" stroke={1.6} />{label && <span>{place?.kind || '장소'}</span>}</span>
      )}
      {src && place.photoBy && <span style={{ position: 'absolute', left: 10, bottom: 8, fontSize: 10, color: '#FFFFFF', textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>사진 {place.photoBy}</span>}
      {count && <span className="count">{count}</span>}
    </span>
  );
}

export function Stars({ rating, count }) {
  if (!rating) return null;
  return <span><b style={{ fontWeight: 700 }}>★ {rating.toFixed(1)}</b>{count ? ` · 후기 ${count.toLocaleString('ko-KR')}개` : ''}</span>;
}

export function Toggle({ on, onChange, label }) {
  return <button role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => { fx('tap'); onChange(!on); }}><span /></button>;
}

export function Avatar({ name, color = '#CFE4F2', size = 32, ring = true }) {
  return <span style={{ width: size, height: size, borderRadius: size / 2, background: color, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.4, fontWeight: 700, border: ring ? '2px solid #FFFFFF' : 'none', flex: 'none' }}>{(name || '?').slice(0, 1)}</span>;
}
