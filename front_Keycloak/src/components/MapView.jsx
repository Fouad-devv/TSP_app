import { useEffect } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import useAppStore from '../store/useAppStore';
import VillageMarkers from './VillageMarkers';
import RoutePolyLines from './RoutePolyLine';
import BlockedRouteLayer from './BlockedRouteLayer';

const TILE_URL  = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Fixes dark-tile and wrong-size issues caused by flex/grid layout shifts,
// off-screen mount (mobile stacked layout), and viewport resizes.
function MapInvalidator() {
  const map = useMap();

  // 1) Staggered delays — catches slow layout settling
  useEffect(() => {
    const timers = [80, 300, 700].map((ms) =>
      setTimeout(() => map.invalidateSize({ pan: false }), ms)
    );
    return () => timers.forEach(clearTimeout);
  }, [map]);

  // 2) ResizeObserver — fires when the container is resized
  useEffect(() => {
    const container = map.getContainer();
    if (!container || typeof ResizeObserver === 'undefined') return;
    let rafId;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    });
    ro.observe(container);
    return () => { ro.disconnect(); cancelAnimationFrame(rafId); };
  }, [map]);

  // 3) IntersectionObserver — fires when map scrolls into view (mobile)
  useEffect(() => {
    const container = map.getContainer();
    if (!container || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) map.invalidateSize({ pan: false }); },
      { threshold: 0.05 }
    );
    io.observe(container);
    return () => io.disconnect();
  }, [map]);

  // 4) Window resize fallback
  useEffect(() => {
    let rafId;
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(rafId); };
  }, [map]);

  return null;
}

export default function MapView({
  villes = [],
  routes = [],
  blockedRoutes = [],
  loading = false,
  height = '100%',
  onVilleSelect,
  highlightIds = [],
}) {
  const { mapCenter, mapZoom } = useAppStore();

  return (
    <MapContainer
      center={mapCenter}
      zoom={mapZoom}
      style={{ height, width: '100%', borderRadius: 8 }}
      preferCanvas
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
      <MapInvalidator />
      <BlockedRouteLayer blockedRoutes={blockedRoutes} />
      <RoutePolyLines routes={routes} loading={loading} />
      <VillageMarkers villes={villes} onSelect={onVilleSelect} highlightIds={highlightIds} />
    </MapContainer>
  );
}
