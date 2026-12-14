import transportData from '../data/transport.json';

export type ModeId = 'car' | 'bus' | 'metro' | 'ev' | 'flight';

export interface TransportMode {
  id: ModeId;
  name: string;
  shortName: string;
  category: string;
  emissionsKgPerPassengerKm: number;
  speedKmh: number;
  fareBaseInr: number;
  farePerKmInr: number;
  description: string;
  accent: string;
}

export const modes = transportData.modes as TransportMode[];
export const rideProviders = transportData.rideProviders;
export const sampleDistanceKm = transportData.defaultDistanceKm;
export const factorNote = transportData.factorNote;
export const bengaluruEvNote = transportData.bengaluruEvNote;
export const offsetModel = transportData.offsetModel;

export interface ModeEstimate {
  mode: TransportMode;
  emissionsKg: number;
  minutes: number;
  fareInr: number;
}

export function estimateMode(mode: TransportMode, distanceKm: number): ModeEstimate {
  const distance = Math.max(0, distanceKm);
  return {
    mode,
    emissionsKg: mode.emissionsKgPerPassengerKm * distance,
    minutes: distance === 0 ? 0 : (distance / mode.speedKmh) * 60,
    fareInr: mode.fareBaseInr + mode.farePerKmInr * distance,
  };
}

export function estimateAll(distanceKm: number): ModeEstimate[] {
  return modes
    .map((mode) => estimateMode(mode, distanceKm))
    .sort((a, b) => a.emissionsKg - b.emissionsKg);
}

export function formatKg(value: number): string {
  if (value === 0) return '0';
  if (value < 0.01) return value.toFixed(3);
  return value.toFixed(2);
}

export function formatMinutes(value: number): string {
  const minutes = Math.max(0, Math.round(value));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours} hr ${remainder} min` : `${hours} hr`;
}

export function formatRupees(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function percentLowerThan(value: number, reference: number): number {
  if (reference <= 0) return 0;
  return Math.max(0, Math.round(((reference - value) / reference) * 100));
}
