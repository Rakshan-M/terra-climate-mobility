export interface Point {
  lat: number;
  lng: number;
}

export interface LocatedPlace {
  name: string;
  point: Point;
}

let lastGeocodeAt = 0;
let lastRouteAt = 0;

async function waitForNominatimSlot(): Promise<void> {
  const elapsed = Date.now() - lastGeocodeAt;
  if (elapsed < 1100) {
    await new Promise((resolve) => window.setTimeout(resolve, 1100 - elapsed));
  }
  lastGeocodeAt = Date.now();
}

export async function locatePlace(query: string): Promise<LocatedPlace> {
  await waitForNominatimSlot();
  const params = new URLSearchParams({ q: query, format: 'jsonv2', limit: '1' });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
  if (!response.ok) throw new Error('Place search is temporarily unavailable.');
  const results = (await response.json()) as Array<{ display_name: string; lat: string; lon: string }>;
  if (!results[0]) throw new Error(`Could not find “${query}”. Try a nearby landmark or area.`);
  return {
    name: results[0].display_name.split(',').slice(0, 3).join(', '),
    point: { lat: Number(results[0].lat), lng: Number(results[0].lon) },
  };
}

export interface RoadRoute {
  distanceKm: number;
  durationMinutes: number;
  coordinates: Point[];
  alternatives: number;
}

export async function getDrivingRoute(from: Point, to: Point): Promise<RoadRoute> {
  const elapsed = Date.now() - lastRouteAt;
  if (elapsed < 1100) {
    await new Promise((resolve) => window.setTimeout(resolve, 1100 - elapsed));
  }
  lastRouteAt = Date.now();
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const params = new URLSearchParams({ overview: 'full', geometries: 'geojson', alternatives: 'true' });
  const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?${params}`);
  if (!response.ok) throw new Error('The road routing service is temporarily unavailable.');
  const result = (await response.json()) as {
    code: string;
    routes?: Array<{ distance: number; duration: number; geometry: { coordinates: [number, number][] } }>;
  };
  const best = result.routes?.[0];
  if (result.code !== 'Ok' || !best) throw new Error('No drivable road route was found for those places.');
  return {
    distanceKm: best.distance / 1000,
    durationMinutes: best.duration / 60,
    coordinates: best.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
    alternatives: result.routes?.length ?? 1,
  };
}
