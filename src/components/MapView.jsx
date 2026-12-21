// Leaflet map wrapper: base layers (map / dark / satellite), toggleable overlay groups,
// optional heatmap and click-to-pick. Popups use data-href links routed by react-router.
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from '../lib/store.jsx';
import { tr } from '../lib/i18n.js';

let heatReady;
const loadHeat = () => (heatReady ||= import('leaflet.heat'));

const BASES = () => ({
  [tr('Karta', 'Map')]: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }),
  [tr('Mörk', 'Dark')]: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, attribution: '© OpenStreetMap © CARTO' }),
  [tr('Satellit', 'Satellite')]: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles © Esri' }),
});

export const pinIcon = (emoji, color = '#c6ff3d') => L.divIcon({ className: '', html: `<div class="pin" style="background:${color}"><span>${emoji}</span></div>`, iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30] });

/**
 * groups: [{ name, visible, markers: [{ lat, lng, emoji, color, html, radius? }] }]
 */
export default function MapView({ groups = [], heat = null, center = [59.6, 16.5], zoom = 6, fit = true, onPick, pick, className = 'map', circle }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({});
  const nav = useNavigate();
  const { settings } = useApp();

  useEffect(() => {
    const map = L.map(ref.current, { zoomControl: true, attributionControl: true }).setView(center, zoom);
    const bases = BASES();
    const dark = document.documentElement.dataset.theme === 'dark';
    bases[dark ? tr('Mörk', 'Dark') : tr('Karta', 'Map')].addTo(map);
    mapRef.current = map;
    layersRef.current.control = L.control.layers(bases, {}, { position: 'topright' }).addTo(map);
    const onClick = (e) => { const a = e.target.closest('[data-href]'); if (a) { e.preventDefault(); nav(a.dataset.href); } };
    ref.current.addEventListener('click', onClick);
    setTimeout(() => map.invalidateSize(), 200);
    return () => { map.remove(); mapRef.current = null; };
  }, [settings.theme]); // eslint-disable-line react-hooks/exhaustive-deps

  // overlays
  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    const ctl = layersRef.current.control;
    (layersRef.current.overlays || []).forEach((l) => { ctl.removeLayer(l); map.removeLayer(l); });
    const overlays = [];
    const bounds = [];
    for (const g of groups) {
      const lg = L.layerGroup();
      for (const m of g.markers) {
        if (m.lat == null || m.lng == null) continue;
        const mk = m.radius
          ? L.circle([m.lat, m.lng], { radius: m.radius, color: m.color || '#ffb547', fillOpacity: 0.12, weight: 1.5, dashArray: '5 6' })
          : L.marker([m.lat, m.lng], { icon: pinIcon(m.emoji || '📍', m.color) });
        if (m.html) mk.bindPopup(m.html);
        mk.addTo(lg);
        if (g.visible !== false) bounds.push([m.lat, m.lng]);
      }
      if (g.visible !== false) lg.addTo(map);
      ctl.addOverlay(lg, `${g.name} (${g.markers.filter((m) => m.lat != null).length})`);
      overlays.push(lg);
    }
    if (heat?.points?.length) {
      loadHeat().then((HeatMod) => {
        if (!mapRef.current) return;
        const hl = new HeatMod.HeatLayer(heat.points.map((p) => [p.lat, p.lng, p.w ?? 0.6]), { radius: 28, blur: 22, maxZoom: 11, gradient: { 0.2: '#1b3a28', 0.45: '#2f8a4f', 0.7: '#a6e01f', 1: '#f5ff9a' } });
        if (heat.visible !== false) hl.addTo(map);
        ctl.addOverlay(hl, tr('Fångsttäthet (heatmap)', 'Catch density (heatmap)'));
        overlays.push(hl);
        layersRef.current.overlays = overlays;
      });
    }
    if (circle?.lat != null) {
      const c = L.circle([circle.lat, circle.lng], { radius: circle.radius * 1000, color: '#c6ff3d', weight: 1.5, fillOpacity: 0.05 }).addTo(map);
      overlays.push(c);
      map.fitBounds(c.getBounds(), { padding: [20, 20] });
    } else if (fit && bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 12 });
    else if (fit && bounds.length === 1) map.setView(bounds[0], 11);
    layersRef.current.overlays = overlays;
  }, [groups, heat, circle, settings.theme]); // eslint-disable-line react-hooks/exhaustive-deps

  // pick mode
  useEffect(() => {
    const map = mapRef.current; if (!map || !onPick) return;
    let mk = pick?.lat != null ? L.marker([pick.lat, pick.lng], { icon: pinIcon('🎯'), draggable: true }).addTo(map) : null;
    if (mk) { map.setView([pick.lat, pick.lng], Math.max(map.getZoom(), 10)); mk.on('dragend', () => { const p = mk.getLatLng(); onPick({ lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) }); }); }
    const h = (e) => onPick({ lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.lng.toFixed(5) });
    map.on('click', h);
    return () => { map.off('click', h); mk && map.removeLayer(mk); };
  }, [pick?.lat, pick?.lng, onPick, settings.theme]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={ref} className={className} />;
}
