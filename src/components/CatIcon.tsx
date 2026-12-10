import { BatteryCharging, BatteryFull, Bot, Cable, Cctv, Earbuds, Headphones, MapPin, Package, Plug, Printer, Projector, Speaker, Zap, type LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = { Plug, BatteryCharging, Zap, Cable, Earbuds, Headphones, Speaker, Projector, BatteryFull, Bot, Cctv, MapPin, Printer, Package };

/** カテゴリのアイコン（Lucide に統一。catalog.json の icon 名で引く） */
export function CatIcon({ name, size = 24 }: { name: string; size?: number }) {
  const I = ICONS[name] ?? Package;
  return <I aria-hidden="true" width={size} height={size} strokeWidth={2} />;
}
