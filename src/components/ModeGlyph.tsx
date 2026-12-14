import { BusFront, CarFront, Plane, TrainFront, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ModeId } from '../lib/commute';

const glyphs: Record<ModeId, LucideIcon> = {
  car: CarFront,
  bus: BusFront,
  metro: TrainFront,
  ev: Zap,
  flight: Plane,
};

export function ModeGlyph({ mode, size = 19 }: { mode: ModeId; size?: number }) {
  const Icon = glyphs[mode];
  return <Icon size={size} strokeWidth={1.7} aria-hidden="true" />;
}
