'use client';
// 지도: 구글 지도 키가 있으면 실제 구글 지도, 없으면 그림 지도로 동선을 보여 줘요.
import { useEffect, useMemo, useRef, useState } from 'react';

let loading = null;
function loadMaps(key) {
  if (typeof window === 'undefined') return Promise.reject();
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    window.__mtMapsReady = () => resolve(window.google.maps);
    window.gm_authFailure = () => { window.__mtMapsFailed = true; window.dispatchEvent(new Event('mt-maps-failed')); };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=ko&region=KR&callback=__mtMapsReady&loading=async`;
    s.async = true;
    s.onerror = () => reject(new Error('maps load failed'));
    document.head.appendChild(s);
  });
  return loading;
}

const pinSvg = (n, fill, stroke, big) => {
  const r = big ? 17 : 13, s = r * 2 + 6;
  return {
    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${big ? 3.5 : 2.5}"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="${big ? 14 : 12}" font-weight="700" fill="#43302E">${n}</text></svg>`),
    size: s,
  };
};
const anchorSvg = (ch) => 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><rect x="2" y="2" width="26" height="26" rx="8" fill="#FFFFFF" stroke="#43302E" stroke-width="2.5"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#43302E">${ch}</text></svg>`);

const SOFT_STYLE = [
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#CFE2F3' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#F1F3EE' }] },
];

/**
 * layers: [{ color, fill, stops: [place] }]  (날짜별)
 * anchors: [{ lat, lng, name, mark }]   (H 숙소, ✈ 공항)
 */
export default function TripMap({ layers, anchors = [], height = 272, radius = 20, mapsKey, selectedId, onSelect, onPick, label, children }) {
  const box = useRef(null);
  const gref = useRef({ map: null, objs: [] });
  const [mode, setMode] = useState(mapsKey ? 'loading' : 'svg');
  const [w, setW] = useState(358);

  const points = useMemo(() => [...layers.flatMap((l) => l.stops), ...anchors].filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng)), [layers, anchors]);

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(() => setW(box.current?.clientWidth || 358));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!mapsKey) { setMode('svg'); return; }
    if (window.__mtMapsFailed) { setMode('svg'); return; }
    let dead = false;
    const fail = () => !dead && setMode('svg');
    window.addEventListener('mt-maps-failed', fail);
    loadMaps(mapsKey).then((gm) => {
      if (dead || !box.current) return;
      const el = box.current.querySelector('.gmap');
      gref.current.map = new gm.Map(el, { center: { lat: 0, lng: 0 }, zoom: 13, disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy', clickableIcons: false, styles: SOFT_STYLE });
      setMode('google');
    }).catch(fail);
    return () => { dead = true; window.removeEventListener('mt-maps-failed', fail); };
  }, [mapsKey]);

  // 화면이 다시 그려져도(4초마다 공동 편집 확인 등) 지도는 그대로 두고,
  // 장소가 실제로 바뀔 때만 다시 그리고, 보이는 범위는 장소 묶음이 바뀔 때만 맞춰요.
  const latest = useRef({});
  latest.current = { layers, anchors, onSelect, onPick };
  const drawSig = useMemo(() => JSON.stringify({
    l: layers.map((l) => [l.color, l.fill, !!l.noLine, l.start ? [l.start.lat, l.start.lng] : null, l.end ? [l.end.lat, l.end.lng] : null, l.stops.map((p) => [p?.id, p?.lat, p?.lng])]),
    a: anchors.map((x) => [x?.lat, x?.lng, x?.mark]),
  }), [layers, anchors]);
  const fitSig = useMemo(() => JSON.stringify(points.map((p) => [Math.round(p.lat * 1e4), Math.round(p.lng * 1e4)])), [points]);

  useEffect(() => {
    if (mode !== 'google') return;
    const gm = window.google.maps, map = gref.current.map;
    const { layers: L, anchors: A } = latest.current;
    gref.current.objs.forEach((o) => o.setMap(null));
    gref.current.objs = [];
    const bounds = new gm.LatLngBounds();
    L.forEach((l) => {
      const path = [...(l.start ? [l.start] : []), ...l.stops, ...(l.end ? [l.end] : [])].filter((p) => p?.lat).map((p) => ({ lat: p.lat, lng: p.lng }));
      if (path.length > 1 && !l.noLine) {
        gref.current.objs.push(new gm.Polyline({ map, path, strokeOpacity: 0, icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, strokeColor: l.color, strokeWeight: 4, scale: 2 }, offset: '0', repeat: '12px' }] }));
      }
      l.stops.forEach((p, i) => {
        if (!p?.lat) return;
        const big = selectedId === p.id;
        const ic = pinSvg(i + 1, l.fill, l.color, big);
        const m = new gm.Marker({ map, position: { lat: p.lat, lng: p.lng }, title: p.name, zIndex: big ? 99 : 10, icon: { url: ic.url, scaledSize: new gm.Size(ic.size, ic.size), anchor: new gm.Point(ic.size / 2, ic.size / 2) } });
        m.addListener('click', () => latest.current.onSelect?.(p.id));
        gref.current.objs.push(m);
        bounds.extend({ lat: p.lat, lng: p.lng });
      });
      [l.start, l.end].forEach((x) => { if (x?.lat) bounds.extend({ lat: x.lat, lng: x.lng }); });
    });
    A.forEach((a) => {
      if (!a?.lat) return;
      gref.current.objs.push(new gm.Marker({ map, position: { lat: a.lat, lng: a.lng }, title: a.name, zIndex: 5, icon: { url: anchorSvg(a.mark || 'H'), scaledSize: new gm.Size(30, 30), anchor: new gm.Point(15, 15) } }));
      bounds.extend({ lat: a.lat, lng: a.lng });
    });
    if (!bounds.isEmpty() && gref.current.fitSig !== fitSig) {
      gref.current.fitSig = fitSig;
      map.fitBounds(bounds, 48);
      gm.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 16) map.setZoom(16); });
    }
  }, [mode, drawSig, fitSig, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 고른 장소가 화면 밖이면 그쪽으로만 옮겨요 (확대 정도는 그대로)
  useEffect(() => {
    if (mode !== 'google' || !selectedId) return;
    const map = gref.current.map;
    const p = latest.current.layers.flatMap((l) => l.stops).find((x) => x?.id === selectedId);
    if (p?.lat && map.getBounds() && !map.getBounds().contains({ lat: p.lat, lng: p.lng })) map.panTo({ lat: p.lat, lng: p.lng });
  }, [mode, selectedId]);

  // 지도 눌러 위치 찍기
  useEffect(() => {
    if (mode !== 'google' || !onPick) return;
    const l = gref.current.map.addListener('click', (e) => latest.current.onPick?.(e.latLng.lat(), e.latLng.lng()));
    return () => l.remove();
  }, [mode, !!onPick]); // eslint-disable-line react-hooks/exhaustive-deps

  // 그림 지도 좌표 계산
  const proj = useMemo(() => {
    const H = height, W = w, padX = 34, padTop = 44, padBottom = 40;
    if (!points.length) return { x: () => W / 2, y: () => H / 2, inv: () => null, W, H };
    let minLat = Math.min(...points.map((p) => p.lat)), maxLat = Math.max(...points.map((p) => p.lat));
    let minLng = Math.min(...points.map((p) => p.lng)), maxLng = Math.max(...points.map((p) => p.lng));
    const k = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
    let spanX = (maxLng - minLng) * k || 0.01, spanY = maxLat - minLat || 0.01;
    const scale = Math.min((W - padX * 2) / spanX, (H - padTop - padBottom) / spanY);
    const cx = (minLng + maxLng) / 2, cy = (minLat + maxLat) / 2;
    const x = (lng) => W / 2 + (lng - cx) * k * scale;
    const y = (lat) => padTop + (H - padTop - padBottom) / 2 - (lat - cy) * scale;
    const inv = (px, py) => ({ lng: cx + (px - W / 2) / (k * scale), lat: cy - (py - padTop - (H - padTop - padBottom) / 2) / scale });
    return { x, y, inv, W, H };
  }, [points, w, height]);

  return (
    <div ref={box} className="map-box" style={{ height, borderRadius: radius }}>
      <div className="gmap" style={{ position: 'absolute', inset: 0, display: mode === 'google' ? 'block' : 'none' }} />
      {mode !== 'google' && (
        <svg width={proj.W} height={proj.H} role="img" aria-label={label || '동선 지도'} style={{ position: 'absolute', inset: 0, cursor: onPick ? 'crosshair' : 'default' }}
          onClick={(e) => { if (!onPick) return; const r = e.currentTarget.getBoundingClientRect(); const ll = proj.inv(e.clientX - r.left, e.clientY - r.top); if (ll) onPick(ll.lat, ll.lng); }}>
          <rect width={proj.W} height={proj.H} fill="#EEF1EC" />
          {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M0 ${(i + 1) * proj.H / 8}H${proj.W}M${(i + 1) * proj.W / 8} 0V${proj.H}`} stroke="#FFFFFF" strokeWidth={i % 3 === 1 ? 9 : 5} />)}
          {layers.map((l, li) => {
            const pts = [...(l.start ? [l.start] : []), ...l.stops, ...(l.end ? [l.end] : [])].filter((p) => p?.lat);
            return pts.length > 1 && !l.noLine ? <path key={`r${li}`} d={'M' + pts.map((p) => `${proj.x(p.lng)} ${proj.y(p.lat)}`).join('L')} fill="none" stroke={l.color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 8" /> : null;
          })}
          {anchors.map((a, i) => a?.lat ? (
            <g key={`a${i}`}><rect x={proj.x(a.lng) - 13} y={proj.y(a.lat) - 13} width="26" height="26" rx="8" fill="#FFFFFF" stroke="#43302E" strokeWidth="2" /><text x={proj.x(a.lng)} y={proj.y(a.lat) + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#43302E">{a.mark || 'H'}</text></g>
          ) : null)}
          {layers.map((l, li) => l.stops.map((p, i) => {
            if (!p?.lat) return null;
            const big = selectedId === p.id, r = big ? 18 : layers.length > 1 ? 11 : 14;
            return (
              <g key={`${li}-${p.id}`} style={{ cursor: onSelect ? 'pointer' : 'default' }} onClick={(e) => { if (onSelect) { e.stopPropagation(); onSelect(p.id); } }}>
                <circle cx={proj.x(p.lng)} cy={proj.y(p.lat)} r={r} fill={l.fill} stroke={l.color} strokeWidth={big ? 3.5 : 2} />
                <text x={proj.x(p.lng)} y={proj.y(p.lat) + 4} textAnchor="middle" fontSize={layers.length > 1 && !big ? 11 : 13} fontWeight="700" fill="#43302E">{i + 1}</text>
              </g>
            );
          }))}
        </svg>
      )}
      {mode !== 'google' && <span className="map-label">{mapsKey ? '지도를 불러오는 중' : '그림 지도 · 구글 지도 키를 넣으면 실제 지도로 바뀌어요'}</span>}
      {children}
    </div>
  );
}

export const DAY_COLORS = [
  { color: '#43302E', fill: '#EDE5E1' },
  { color: '#4F7A9E', fill: '#B5CFE4' },
  { color: '#5F7D57', fill: '#D3E3CC' },
  { color: '#9A5B3F', fill: '#F3D9C8' },
  { color: '#6A5B9A', fill: '#DDD8F0' },
  { color: '#3F7F7A', fill: '#CBE6E2' },
  { color: '#8A6E1F', fill: '#F1E4B8' },
];
