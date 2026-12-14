import { useId } from 'react';
import type { ModeId } from '../lib/commute';

function Texture({ prefix }: { prefix: string }) {
  return (
    <filter id={`${prefix}-finish`} x="-8%" y="-12%" width="116%" height="124%">
      <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="8" result="grain" />
      <feColorMatrix in="grain" type="saturate" values="0" result="mono" />
      <feComponentTransfer in="mono" result="softGrain"><feFuncA type="table" tableValues="0 .13" /></feComponentTransfer>
      <feBlend in="SourceGraphic" in2="softGrain" mode="soft-light" />
    </filter>
  );
}

function Wheel({ x, y, r = 34 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + 4} fill="#17201f" stroke="#77827f" strokeWidth="2" />
      <circle r={r - 3} fill="#202928" stroke="#080e0d" strokeWidth="3" />
      <circle r={r * .56} fill="#aab4ae" stroke="#e4e9df" strokeWidth="2" />
      <circle r={r * .37} fill="#596661" stroke="#d0d9d1" strokeWidth="2" />
      {Array.from({ length: 6 }, (_, index) => <path key={index} d={`M0 ${-r * .53}v${r * .22}`} transform={`rotate(${index * 60})`} stroke="#eef2e9" strokeOpacity=".82" strokeWidth="2.5" strokeLinecap="round" />)}
      <circle r="3" fill="#e8ece4" />
    </g>
  );
}

function CarShape({ prefix, electric = false }: { prefix: string; electric?: boolean }) {
  const paint = electric ? '#67ad75' : '#bd6b48';
  return (
    <svg viewBox="0 0 600 300" role="img" aria-label={electric ? 'Electric car model' : 'Petrol car model'}>
      <defs>
        <linearGradient id={`${prefix}-paint`} x1=".08" y1="0" x2=".86" y2="1"><stop stopColor={electric ? '#d9f3b6' : '#ffcb93'} /><stop offset=".18" stopColor={electric ? '#82c88e' : '#e28c5b'} /><stop offset=".48" stopColor={paint} /><stop offset=".78" stopColor={electric ? '#316d4f' : '#784839'} /><stop offset="1" stopColor={electric ? '#1f473c' : '#412d29'} /></linearGradient>
        <linearGradient id={`${prefix}-glass`} x1="0" y1="0" x2=".6" y2="1"><stop stopColor="#effbf0" stopOpacity=".93" /><stop offset=".34" stopColor="#9abbb7" stopOpacity=".88" /><stop offset="1" stopColor="#293e3d" /></linearGradient>
        <linearGradient id={`${prefix}-reflection`} x1="0" x2="1"><stop stopColor="#fff" stopOpacity=".75" /><stop offset=".48" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#e6ffee" stopOpacity=".24" /></linearGradient>
        <Texture prefix={prefix} />
      </defs>
      <ellipse cx="303" cy="249" rx="224" ry="25" fill="#101816" opacity=".27" />
      <path d="M55 192c4-20 17-34 39-43l63-22 89-71c13-11 29-17 48-17h107c24 0 46 11 61 31l46 61 39 16c20 8 31 22 31 42v29H48v-8c0-9 2-14 7-18Z" fill={`url(#${prefix}-paint)`} stroke="#fff0d7" strokeOpacity=".58" strokeWidth="2" filter={`url(#${prefix}-finish)`} />
      <path d="m263 66-78 61 114 1V47h-8c-11 0-20 5-28 19Zm50-19v81l167 1-42-56c-11-16-25-25-45-26H313Z" fill={`url(#${prefix}-glass)`} stroke="#d7e9df" strokeOpacity=".8" strokeWidth="2" />
      <path d="m212 111 63-50m-21 47 5-46m84-2v85" stroke="#f7fff1" strokeOpacity=".28" strokeWidth="3" />
      <path d="M48 190c153-12 305-9 527 2" fill="none" stroke="#ffe0b0" strokeOpacity=".42" strokeWidth="2" />
      <path d="M76 188h414" stroke="#201f1a" strokeOpacity=".4" strokeWidth="8" />
      <path d="M95 204h59m249 0h58" stroke="#f7dbb1" strokeOpacity=".65" strokeWidth="2" />
      <path d="M54 178c9-12 19-17 34-20l20-4-7 28H54Zm490 6 20 7c10 4 15 11 15 21h-40l-2-28Z" fill={electric ? '#f3ffe0' : '#fff0cc'} stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
      <path d="M65 177h30" stroke="#fff8df" strokeWidth="4" strokeLinecap="round" />
      <path d="M503 171h25" stroke="#cc4340" strokeWidth="5" strokeLinecap="round" />
      <path d="M160 130h21m242-1h20" stroke="#fff1db" strokeOpacity=".62" strokeWidth="2" />
      <path d="M300 129v56m117-56 5 57" stroke="#522f28" strokeOpacity=".45" strokeWidth="2" />
      <path d="M321 156h22m82 0h24" stroke="#fff5db" strokeOpacity=".78" strokeWidth="3" strokeLinecap="round" />
      <path d="M117 227c54-7 101-7 143 0m104 0c40-7 83-7 129 0" stroke="#f3d5b2" strokeOpacity=".24" strokeWidth="2" />
      <Wheel x={170} y={210} r={34} /><Wheel x={435} y={210} r={34} />
      <path d="M89 200c130-8 283-7 411 3" stroke={`url(#${prefix}-reflection)`} strokeWidth="4" opacity=".62" />
      {electric ? <g><path d="m357 147-18 27h17l-9 23 35-36h-20l13-14Z" fill="#eeffd1" stroke="#dbffb5" strokeWidth="1.5" /><circle cx="519" cy="173" r="3" fill="#a9efbc" /></g> : <path d="M470 151h33" stroke="#fff3e4" strokeOpacity=".42" strokeWidth="2" />}
    </svg>
  );
}

function BusShape({ prefix, electric = false }: { prefix: string; electric?: boolean }) {
  return (
    <svg viewBox="0 0 620 300" role="img" aria-label={electric ? 'Electric city bus model' : 'City bus model'}>
      <defs>
        <linearGradient id={`${prefix}-paint`} x1="0" y1="0" x2=".25" y2="1"><stop stopColor={electric ? '#e7f3b8' : '#b9dcb8'} /><stop offset=".2" stopColor={electric ? '#91c98d' : '#78ad86'} /><stop offset=".72" stopColor={electric ? '#438264' : '#41745a'} /><stop offset="1" stopColor="#254d40" /></linearGradient>
        <linearGradient id={`${prefix}-glass`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#dcf1e9" /><stop offset=".43" stopColor="#789a94" /><stop offset="1" stopColor="#273b3b" /></linearGradient>
        <Texture prefix={prefix} />
      </defs>
      <ellipse cx="313" cy="252" rx="252" ry="22" fill="#101816" opacity=".3" />
      <path d="M47 221V75c0-27 18-46 46-48h403c37 0 64 27 68 62l13 132H47Z" fill={`url(#${prefix}-paint)`} stroke="#e4f4df" strokeOpacity=".65" strokeWidth="2" filter={`url(#${prefix}-finish)`} />
      <path d="M69 60c0-13 10-22 25-22h56v91H69V60Zm68-22h74v91h-74V38Zm85 0h73v91h-73V38Zm84 0h73v91h-73V38Zm84 0h55c24 0 42 17 45 42l5 49h-105V38Z" fill={`url(#${prefix}-glass)`} stroke="#d9ede2" strokeOpacity=".78" strokeWidth="3" />
      <path d="M80 50v72m77-76v73m83-74v73m82-73v73m84-73v73" stroke="#eff9f0" strokeOpacity=".2" strokeWidth="4" />
      <path d="M72 145h478v39H72z" fill={electric ? '#e7edb3' : '#e8e7ce'} opacity=".9" />
      <path d="M77 153h462" stroke="#3e7455" strokeOpacity=".78" strokeWidth="3" />
      <path d="M84 190h461" stroke="#e5f4d5" strokeOpacity=".36" strokeWidth="4" />
      <path d="M348 132v55m74-55v55m66-55v55" stroke="#315b48" strokeOpacity=".45" strokeWidth="2" />
      <path d="M49 204h521" stroke="#203c32" strokeWidth="10" opacity=".62" />
      <path d="M51 213h516" stroke="#d6e4cb" strokeOpacity=".48" strokeWidth="2" />
      <path d="M537 148h17l6 26h-19Zm-485-2h12v28H52Z" fill="#fff3ce" stroke="#fff" strokeOpacity=".65" strokeWidth="2" />
      <Wheel x={151} y={218} r={31} /><Wheel x={453} y={218} r={31} />
      {electric ? <g><path d="m282 151-14 22h15l-8 22 30-31h-18l11-13Z" fill="#f3ffd5" /><rect x="299" y="27" width="43" height="7" rx="3.5" fill="#d4f2bc" /><text x="83" y="177" fill="#335d47" fontSize="11" fontWeight="700" letterSpacing="2">ELECTRIC</text></g> : <text x="83" y="177" fill="#55715b" fontSize="11" fontWeight="700" letterSpacing="2">CITY TRANSIT</text>}
    </svg>
  );
}

function MetroShape({ prefix }: { prefix: string }) {
  return (
    <svg viewBox="0 0 620 300" role="img" aria-label="Namma Metro train model">
      <defs>
        <linearGradient id={`${prefix}-paint`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#eff7fb" /><stop offset=".22" stopColor="#c6dce5" /><stop offset=".63" stopColor="#7699aa" /><stop offset="1" stopColor="#496878" /></linearGradient>
        <linearGradient id={`${prefix}-glass`} x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#d8f6ed" /><stop offset=".4" stopColor="#729b9f" /><stop offset="1" stopColor="#263e48" /></linearGradient>
        <Texture prefix={prefix} />
      </defs>
      <ellipse cx="315" cy="249" rx="244" ry="20" fill="#131c20" opacity=".3" />
      <path d="M38 214V123c0-47 24-77 71-87 73-15 323-15 396 0 47 10 71 40 71 87v91H38Z" fill={`url(#${prefix}-paint)`} stroke="#edf8f4" strokeOpacity=".72" strokeWidth="2" filter={`url(#${prefix}-finish)`} />
      <path d="M60 117c0-28 15-47 44-54l22-5v84H60v-25Zm83-61h76v86h-76V56Zm87 0h76v86h-76V56Zm87 0h76v86h-76V56Zm87 0 21 6c29 7 44 26 44 55v25h-65V55Z" fill={`url(#${prefix}-glass)`} stroke="#d7e9e8" strokeOpacity=".82" strokeWidth="3" />
      <path d="M49 151h526v23H49z" fill="#ce6570" />
      <path d="M49 177h526v13H49z" fill="#d6e6e3" opacity=".86" />
      <path d="M52 203h520" stroke="#28444d" strokeWidth="8" opacity=".75" />
      <path d="M64 113h63m17-49v74m86-76v75m87-75v75m87-75v75m87-76v74" stroke="#eff8ee" strokeOpacity=".2" strokeWidth="3" />
      <path d="M75 116h30m124 0h30m87 0h30m87 0h30" stroke="#effdf1" strokeOpacity=".48" strokeWidth="2" />
      <path d="M38 157h16v19H38m543-19h-16v19h16" fill="#ffe0ac" />
      <path d="M164 217v9m11-9v9m11-9v9m250-9v9m11-9v9m11-9v9" stroke="#dbe7e3" strokeWidth="3" strokeLinecap="round" />
      <circle cx="117" cy="218" r="9" fill="#182a30" /><circle cx="503" cy="218" r="9" fill="#182a30" />
      <path d="M222 204v-10m19 10v-10m19 10v-10" stroke="#e3f2ed" strokeOpacity=".55" strokeWidth="2" />
    </svg>
  );
}

function PlaneShape({ prefix }: { prefix: string }) {
  return (
    <svg viewBox="0 0 620 300" role="img" aria-label="Passenger aircraft model">
      <defs>
        <linearGradient id={`${prefix}-paint`} x1="0" y1="0" x2=".7" y2="1"><stop stopColor="#fffef0" /><stop offset=".25" stopColor="#dce6dd" /><stop offset=".62" stopColor="#a6bbb7" /><stop offset="1" stopColor="#627e7b" /></linearGradient>
        <linearGradient id={`${prefix}-wing`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#e7eee8" /><stop offset="1" stopColor="#7f9b98" /></linearGradient>
        <Texture prefix={prefix} />
      </defs>
      <ellipse cx="310" cy="247" rx="213" ry="20" fill="#192324" opacity=".3" />
      <path d="m46 153 145-15 93-84c15-13 34-19 54-16l27 4-50 90 171 7c38 2 63 12 66 25 3 14-22 25-62 30l-158 20 41 57-20 7c-21 7-40 5-59-5l-104-55-131 17c-30 4-57 0-66-9-9-9 2-20 28-27l101-31-103-1c-21 0-33-4-33-11 0-6 14-10 40-13Z" fill={`url(#${prefix}-paint)`} stroke="#f2f6e9" strokeOpacity=".72" strokeWidth="2" filter={`url(#${prefix}-finish)`} />
      <path d="m269 136 95-94c10-10 22-15 37-14l26 3-49 99m-109 6 115 111 30 7-42-120" fill={`url(#${prefix}-wing)`} stroke="#9eb5af" strokeWidth="2" />
      <path d="m185 138 51-45 39 42m-92 11 54 39 41-32" fill="#b2c5bf" stroke="#e3eee4" strokeWidth="2" />
      <path d="M68 151h54m-49 15 47 1" stroke="#6f8d88" strokeWidth="3" strokeLinecap="round" />
      <circle cx="313" cy="141" r="4" fill="#657f79" /><circle cx="336" cy="140" r="4" fill="#657f79" /><circle cx="359" cy="140" r="4" fill="#657f79" /><circle cx="382" cy="139" r="4" fill="#657f79" /><circle cx="405" cy="139" r="4" fill="#657f79" />
      <path d="M130 148c135-20 287-19 422 1" fill="none" stroke="#fff" strokeOpacity=".54" strokeWidth="3" />
      <path d="M465 133c20 3 36 8 49 14m-48 10c23-1 42-5 60-13" fill="none" stroke="#eef8eb" strokeOpacity=".5" strokeWidth="2" />
    </svg>
  );
}

export function VehicleScene({ mode }: { mode: ModeId }) {
  const prefix = `vehicle-${useId().replace(/:/g, '')}`;
  return (
    <div key={mode} className={`vehicle-art vehicle-art-${mode} ${mode === 'ev' ? 'is-electric' : ''}`}>
      {mode === 'car' && <CarShape prefix={prefix} />}
      {mode === 'bus' && <BusShape prefix={prefix} />}
      {mode === 'metro' && <MetroShape prefix={prefix} />}
      {mode === 'ev' && <CarShape prefix={prefix} electric />}
      {mode === 'flight' && <PlaneShape prefix={prefix} />}
    </div>
  );
}
