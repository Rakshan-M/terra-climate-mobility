import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type { Point } from '../lib/places';

const BENGALURU: [number, number] = [12.9716, 77.5946];
const normalTiles = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const satelliteTiles = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

function endpointIcon(kind: 'origin' | 'destination') {
  const content = kind === 'origin'
    ? '<span class="map-marker map-marker-origin"><i></i></span>'
    : '<span class="map-marker map-marker-destination"><i></i></span>';
  return L.divIcon({ html: content, className: 'terra-map-icon', iconSize: [28, 36], iconAnchor: [14, 32] });
}

function MapEvents({ onPick, picking }: { onPick?: (point: Point) => void; picking: boolean }) {
  useMapEvents({
    click(event) {
      if (picking && onPick) onPick({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
}

function FitRoute({ route, from, to }: { route: Point[]; from?: Point; to?: Point }) {
  const map = useMap();
  useEffect(() => {
    if (route.length > 1) {
      map.fitBounds(route.map((point) => [point.lat, point.lng] as [number, number]), { padding: [52, 52], maxZoom: 14 });
    } else if (from && to) {
      map.fitBounds([[from.lat, from.lng], [to.lat, to.lng]], { padding: [64, 64], maxZoom: 14 });
    } else if (from || to) {
      const point = from ?? to!;
      map.flyTo([point.lat, point.lng], 13, { duration: 0.8 });
    }
  }, [from, map, route, to]);
  return null;
}

function MapReset() {
  const map = useMap();
  useEffect(() => {
    const reset = () => map.flyTo(BENGALURU, 12, { duration: 0.8 });
    window.addEventListener('terra-reset-map', reset);
    return () => window.removeEventListener('terra-reset-map', reset);
  }, [map]);
  return null;
}

export interface MapCanvasProps {
  from?: Point;
  to?: Point;
  route?: Point[];
  satellite?: boolean;
  picking?: boolean;
  onPick?: (point: Point) => void;
  compact?: boolean;
}

export default function MapCanvas({ from, to, route = [], satellite = false, picking = false, onPick, compact = false }: MapCanvasProps) {
  return (
    <MapContainer center={BENGALURU} zoom={12} scrollWheelZoom className={`terra-map ${compact ? 'terra-map-compact' : ''}`}>
      <TileLayer
        attribution={satellite
          ? 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community'
          : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}
        url={satellite ? satelliteTiles : normalTiles}
      />
      <MapEvents onPick={onPick} picking={picking} />
      <FitRoute route={route} from={from} to={to} />
      <MapReset />
      {from && <Marker position={[from.lat, from.lng]} icon={endpointIcon('origin')} keyboard={false} />}
      {to && <Marker position={[to.lat, to.lng]} icon={endpointIcon('destination')} keyboard={false} />}
      {route.length > 1 && <Polyline positions={route.map((point) => [point.lat, point.lng])} pathOptions={{ color: '#6d8e5b', weight: 6, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }} />}
    </MapContainer>
  );
}
