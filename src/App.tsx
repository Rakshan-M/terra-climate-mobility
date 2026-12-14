import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp,
  Clock3, Compass, ExternalLink, Gauge, Globe2, Leaf, LocateFixed, Map as MapIcon, MapPin, Menu,
  Navigation, Route, Search, Sparkles, X, Zap,
} from 'lucide-react';
import { ModeGlyph } from './components/ModeGlyph';
import {
  bengaluruEvNote, estimateAll, estimateMode, factorNote, formatKg, formatMinutes,
  formatRupees, modes, offsetModel, percentLowerThan, rideProviders, sampleDistanceKm,
} from './lib/commute';
import type { ModeId, ModeEstimate } from './lib/commute';
import { getDrivingRoute, locatePlace } from './lib/places';
import type { Point } from './lib/places';

const MapCanvas = lazy(() => import('./components/MapCanvas'));
const VehicleSceneModel = lazy(() => import('./components/VehicleScene').then((module) => ({ default: module.VehicleScene })));

function VehicleScene({ mode }: { mode: ModeId }) {
  return <Suspense fallback={<div className={`vehicle-art vehicle-art-${mode} vehicle-loading`} />}><VehicleSceneModel mode={mode} /></Suspense>;
}

const glyphChars = ['·', '∙', '∘', '＋', '×', '⋅', '∶', '⠿'];
const glyphPattern = Array.from({ length: 192 }, (_, index) => ({
  char: glyphChars[(index * 5 + Math.floor(index / 13)) % glyphChars.length],
  delay: `${((index * 17) % 31) / 10}s`,
}));

function GlyphSwell() {
  return (
    <div className="glyph-swell" aria-hidden="true" onPointerMove={(event) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.setProperty('--pointer-x', `${((event.clientX - bounds.left) / bounds.width) * 100}%`);
      event.currentTarget.style.setProperty('--pointer-y', `${((event.clientY - bounds.top) / bounds.height) * 100}%`);
    }}>
      {glyphPattern.map((item, index) => <span key={index} style={{ '--glyph-delay': item.delay } as CSSProperties}>{item.char}</span>)}
    </div>
  );
}

type PageId = 'overview' | 'map' | 'compare' | 'planner' | 'ev' | 'impact';
type NavItem = { id: PageId; label: string; icon: typeof Leaf; eyebrow?: string };

const navItems: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'map', label: 'Map & directions', icon: MapIcon },
  { id: 'compare', label: 'Compare commute', icon: ArrowLeftRight },
  { id: 'planner', label: 'Trip planner', icon: Route },
  { id: 'ev', label: 'Bengaluru EV', icon: Zap },
  { id: 'impact', label: 'My impact', icon: Leaf },
];

const initialFrom: Point = { lat: 12.9346, lng: 77.6050 };
const initialTo: Point = { lat: 13.0470, lng: 77.6205 };

function App() {
  const [page, setPage] = useState<PageId>('overview');
  const [distance, setDistance] = useState(sampleDistanceKm);
  const [selectedMode, setSelectedMode] = useState<ModeId>('metro');
  const [immersive, setImmersive] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [originQuery, setOriginQuery] = useState('Christ University, Bengaluru');
  const [destinationQuery, setDestinationQuery] = useState('Manyata Tech Park, Bengaluru');
  const [originPoint, setOriginPoint] = useState<Point>(initialFrom);
  const [destinationPoint, setDestinationPoint] = useState<Point>(initialTo);
  const [resolvedOrigin, setResolvedOrigin] = useState('Christ University, Bengaluru');
  const [resolvedDestination, setResolvedDestination] = useState('Manyata Tech Park, Bengaluru');
  const [routePoints, setRoutePoints] = useState<Point[]>([]);
  const [routeDriveMinutes, setRouteDriveMinutes] = useState<number | null>(null);
  const [routeMessage, setRouteMessage] = useState('Try a sample Bengaluru journey, or search for two places.');
  const [routeError, setRouteError] = useState('');
  const [routeBusy, setRouteBusy] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [pinTarget, setPinTarget] = useState<'origin' | 'destination' | null>(null);
  const [targetKg, setTargetKg] = useState(1.0);
  const [legOne, setLegOne] = useState<ModeId>('car');
  const [legTwo, setLegTwo] = useState<ModeId>('metro');
  const [legOneDistance, setLegOneDistance] = useState(6);
  const [legTwoDistance, setLegTwoDistance] = useState(8);
  const [evGrid, setEvGrid] = useState(65);

  const estimates = useMemo(() => estimateAll(distance), [distance]);
  const estimatesByMode = useMemo(() => new Map(estimates.map((item) => [item.mode.id, item])), [estimates]);
  const selectedEstimate = estimatesByMode.get(selectedMode)!;
  const carEstimate = estimatesByMode.get('car')!;
  const metroEstimate = estimatesByMode.get('metro')!;
  const chosenSavings = percentLowerThan(selectedEstimate.emissionsKg, carEstimate.emissionsKg);
  const plannerTotal = estimateMode(modes.find((mode) => mode.id === legOne)!, legOneDistance).emissionsKg
    + estimateMode(modes.find((mode) => mode.id === legTwo)!, legTwoDistance).emissionsKg;
  const plannerOver = plannerTotal > targetKg;

  const changePage = (nextPage: PageId) => {
    setPage(nextPage);
    setMenuOpen(false);
    if (nextPage === 'map') setPinTarget(null);
  };

  const handleMapPick = (point: Point) => {
    const label = `Map pin (${point.lat.toFixed(4)}, ${point.lng.toFixed(4)})`;
    if (pinTarget === 'origin') {
      setOriginPoint(point);
      setOriginQuery(label);
      setResolvedOrigin(label);
    } else if (pinTarget === 'destination') {
      setDestinationPoint(point);
      setDestinationQuery(label);
      setResolvedDestination(label);
    }
    setPinTarget(null);
    setRouteError('');
    setRouteDriveMinutes(null);
    setRoutePoints([]);
    setRouteMessage('Pin set. Add the other place, then calculate the road route.');
  };

  const calculateRoute = async () => {
    setRouteBusy(true);
    setRouteError('');
    setRoutePoints([]);
    setRouteDriveMinutes(null);
    setRouteMessage('Finding places and checking the road network…');
    try {
      const origin = originQuery.trim() === resolvedOrigin
        ? { point: originPoint, name: originQuery }
        : await locatePlace(originQuery.trim());
      const destination = destinationQuery.trim() === resolvedDestination
        ? { point: destinationPoint, name: destinationQuery }
        : await locatePlace(destinationQuery.trim());
      const roadRoute = await getDrivingRoute(origin.point, destination.point);
      setOriginPoint(origin.point);
      setDestinationPoint(destination.point);
      setOriginQuery(origin.name);
      setDestinationQuery(destination.name);
      setResolvedOrigin(origin.name);
      setResolvedDestination(destination.name);
      setRoutePoints(roadRoute.coordinates);
      setRouteDriveMinutes(roadRoute.durationMinutes);
      setDistance(roadRoute.distanceKm);
      setRouteMessage(`Road route ready · ${roadRoute.distanceKm.toFixed(1)} km · ${formatMinutes(roadRoute.durationMinutes)} estimated drive`);
      setPage('map');
    } catch (error) {
      setRouteError(error instanceof Error ? error.message : 'Could not calculate this route.');
      setRouteMessage('The sample trip is still available while the public routing service is offline.');
    } finally {
      setRouteBusy(false);
    }
  };

  return (
    <div className="app-shell" data-active-mode={selectedMode}>
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><Leaf size={17} fill="currentColor" /></div>
          <div><strong>terra</strong><span>CLIMATE MOBILITY</span></div>
          <button className="mobile-close icon-button" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X size={18} /></button>
        </div>
        <div className="workspace-label">STUDENT FIELD LAB <span>13</span></div>
        <div className="sidebar-section-label">EXPLORE</div>
        <nav className="primary-nav" aria-label="Main navigation" style={{ '--active-offset': `${navItems.findIndex((item) => item.id === page) * 47}px` } as CSSProperties}>
          <span className="nav-glass-pill" aria-hidden="true" />
          {navItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => changePage(item.id)}>
                <Icon size={17} strokeWidth={1.75} />
                <span>{item.label}</span>
                {index === 2 && <span className="nav-live-dot" />}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="sdg-card">
            <div className="sdg-orbit"><span>13</span></div>
            <div><strong>Climate action</strong><p>Small route choices add up.</p></div>
            <ArrowUpRight size={14} />
          </div>
          <div className="profile-row"><div className="profile-avatar">A</div><div><strong>Alex Morgan</strong><span>Student account</span></div><ChevronDown size={15} /></div>
        </div>
      </aside>

      {menuOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}

      <main className="main-shell">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-divider">/</span><strong>{navItems.find((item) => item.id === page)?.label}</strong></div>
          <div className="topbar-right">
            <div className="city-pill"><span className="online-dot" /> Bengaluru, IN <ChevronDown size={13} /></div>
            <button className="top-help" onClick={() => changePage('impact')}><CircleHelp size={17} /><span>How estimates work</span></button>
            <button className="profile-avatar profile-avatar-small" aria-label="Account">A</button>
          </div>
        </header>

        {page === 'overview' && (
          <OverviewPage
            distance={distance}
            setDistance={setDistance}
            selectedMode={selectedMode}
            setSelectedMode={setSelectedMode}
            onStepMode={(direction) => {
              const index = modes.findIndex((mode) => mode.id === selectedMode);
              const next = (index + direction + modes.length) % modes.length;
              setSelectedMode(modes[next].id);
            }}
            estimates={estimates}
            selectedEstimate={selectedEstimate}
            carEstimate={carEstimate}
            metroEstimate={metroEstimate}
            chosenSavings={chosenSavings}
            onOpenImmersive={() => setImmersive(true)}
            onOpenMap={() => changePage('map')}
            onCompare={() => changePage('compare')}
          />
        )}
        {page === 'compare' && (
          <ComparePage distance={distance} setDistance={setDistance} estimates={estimates} onSelect={(id) => { setSelectedMode(id); setImmersive(true); }} />
        )}
        {page === 'map' && (
          <MapPage
            distance={distance}
            originQuery={originQuery}
            destinationQuery={destinationQuery}
            setOriginQuery={(value) => { setOriginQuery(value); setRouteError(''); setRoutePoints([]); setRouteDriveMinutes(null); }}
            setDestinationQuery={(value) => { setDestinationQuery(value); setRouteError(''); setRoutePoints([]); setRouteDriveMinutes(null); }}
            originPoint={originPoint}
            destinationPoint={destinationPoint}
            routePoints={routePoints}
            routeDriveMinutes={routeDriveMinutes}
            routeMessage={routeMessage}
            routeError={routeError}
            routeBusy={routeBusy}
            onCalculate={calculateRoute}
            satellite={satellite}
            setSatellite={setSatellite}
            pinTarget={pinTarget}
            setPinTarget={setPinTarget}
            onMapPick={handleMapPick}
            estimates={estimates}
          />
        )}
        {page === 'planner' && (
          <PlannerPage
            legOne={legOne} setLegOne={setLegOne} legTwo={legTwo} setLegTwo={setLegTwo}
            legOneDistance={legOneDistance} setLegOneDistance={setLegOneDistance}
            legTwoDistance={legTwoDistance} setLegTwoDistance={setLegTwoDistance}
            targetKg={targetKg} setTargetKg={setTargetKg} total={plannerTotal}
            over={plannerOver} onCompare={() => changePage('compare')}
          />
        )}
        {page === 'ev' && <EvPage grid={evGrid} setGrid={setEvGrid} distance={distance} onCompare={() => changePage('compare')} />}
        {page === 'impact' && <ImpactPage selected={selectedEstimate} setMode={setSelectedMode} car={carEstimate} distance={distance} setDistance={setDistance} estimates={estimates} />}
        <footer className="page-footer"><span>Terra is a student concept for SDG 13 · Climate Action.</span><span>Sample factors · Road map © OpenStreetMap contributors</span></footer>
      </main>

      {immersive && <ImmersiveView mode={selectedMode} estimate={selectedEstimate} distance={distance} onClose={() => setImmersive(false)} />}
    </div>
  );
}

function SectionHeading({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return <div className="section-heading"><div><div className="eyebrow"><span className="eyebrow-dot" />{kicker}</div><h2>{title}</h2></div>{children}</div>;
}

function OverviewPage({
  distance, setDistance, selectedMode, setSelectedMode, onStepMode, estimates, selectedEstimate, carEstimate, metroEstimate,
  chosenSavings, onOpenImmersive, onOpenMap, onCompare,
}: {
  distance: number; setDistance: (distance: number) => void; selectedMode: ModeId; setSelectedMode: (id: ModeId) => void; onStepMode: (direction: -1 | 1) => void;
  estimates: ModeEstimate[]; selectedEstimate: ModeEstimate; carEstimate: ModeEstimate; metroEstimate: ModeEstimate;
  chosenSavings: number; onOpenImmersive: () => void; onOpenMap: () => void; onCompare: () => void;
}) {
  const sceneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selectedMode !== 'bus') return;
    const updateProgress = () => {
      const scene = sceneRef.current;
      if (!scene) return;
      const progress = Math.min(1, Math.max(0, window.scrollY / 320));
      scene.style.setProperty('--scroll-progress', String(progress));
      scene.style.setProperty('--scroll-lift', `${progress * -24}px`);
      scene.style.setProperty('--scroll-scale', `${1 + progress * .055}`);
      scene.style.setProperty('--scroll-rotate-x', `${8 - progress * 8}deg`);
      scene.style.setProperty('--scroll-rotate-y', `${-8 + progress * 8}deg`);
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
    return () => window.removeEventListener('scroll', updateProgress);
  }, [selectedMode]);
  const ranked = estimates.filter((estimate) => estimate.mode.id !== 'flight');
  const max = Math.max(...ranked.map((estimate) => estimate.emissionsKg), 1);
  return (
    <div className="content-wrap overview-page">
      <div className="page-intro intro-row">
        <div><div className="eyebrow"><span className="eyebrow-dot" />SDG 13 · CLIMATE ACTION</div><h1>Move well.<br /><em>Leave less behind.</em></h1><p>See the carbon cost of your commute before you choose how to get there.</p></div>
        <button className="outline-button" onClick={onOpenMap}><MapPin size={16} /> Plan a route <ArrowRight size={15} /></button>
      </div>

      <section className="impact-hero">
        <div className="hero-copy">
          <div className="hero-kicker"><span className="live-ring" /> YOUR {distance.toFixed(distance % 1 ? 1 : 0)} KM COMPARISON <span className="hero-separator">/</span> BENGALURU</div>
          <h2>One journey.<br /><span>Different footprints.</span></h2>
          <p>Choose a way to move and watch its estimated impact change.</p>
          <div className="hero-quick-stats">
            <div><span>LOWER IMPACT THAN CAR</span><strong>{chosenSavings}% <small>less CO₂e</small></strong></div>
            <div><span>SELECTED MODE</span><strong>{selectedEstimate.mode.shortName} <small>{formatKg(selectedEstimate.emissionsKg)} kg</small></strong></div>
          </div>
          <button className="hero-link" onClick={onCompare}>Explore all comparisons <ArrowRight size={15} /></button>
        </div>
        <div className="hero-art-side">
          <div ref={sceneRef} className="hero-art" data-scene-mode={selectedMode} style={{ '--smoke-level': selectedMode === 'ev' ? 0 : Math.min(.32, (selectedEstimate.emissionsKg / Math.max(...estimates.map((item) => item.emissionsKg), 0.01)) * .3) } as CSSProperties}>
            <GlyphSwell />
            <div className="hero-art-vignette" />
            <div className="vehicle-stage">
              <button className="mode-arrow mode-arrow-left" onClick={() => onStepMode(-1)} aria-label={`Previous mode: ${modes[(modes.findIndex((item) => item.id === selectedMode) + modes.length - 1) % modes.length].name}`}><ChevronLeft size={20} /></button>
              <button className="vehicle-focus" onClick={onOpenImmersive} aria-label={`Open immersive ${selectedEstimate.mode.name} view`}>
                <div className="vehicle-spotlight"><VehicleScene mode={selectedMode} /></div>
                <span className="model-caption"><span>{selectedEstimate.mode.name.toUpperCase()} · {formatKg(selectedEstimate.emissionsKg)} KG CO₂e</span><span className="model-open"><ArrowUpRight size={14} /></span></span>
              </button>
              <button className="mode-arrow mode-arrow-right" onClick={() => onStepMode(1)} aria-label={`Next mode: ${modes[(modes.findIndex((item) => item.id === selectedMode) + 1) % modes.length].name}`}><ChevronRight size={20} /></button>
            </div>
            <div className="hero-floating-note"><div className="spark-icon"><Sparkles size={14} /></div><div><strong>{selectedEstimate.mode.shortName} in focus</strong><span>{selectedEstimate.mode.category} · {formatMinutes(selectedEstimate.minutes)}</span></div></div>
            <div className="orbit-label orbit-label-a">−{chosenSavings}% <span>vs car</span></div>
            <div className="orbit-label orbit-label-b">{formatKg(selectedEstimate.emissionsKg)} <span>kg CO₂e</span></div>
          </div>
        </div>
      </section>

      <section className="choice-section">
        <SectionHeading kicker="PICK YOUR MODE" title="The journey, reimagined.">
          <span className="micro-note"><Sparkles size={13} /> Tap a mode to preview</span>
        </SectionHeading>
        <div className="mode-selector" role="tablist" aria-label="Choose a mode of transport">
          {modes.map((mode) => {
            const estimate = estimates.find((item) => item.mode.id === mode.id)!;
            return (
              <button key={mode.id} className={`mode-tile ${selectedMode === mode.id ? 'selected' : ''}`} role="tab" aria-selected={selectedMode === mode.id} onClick={() => setSelectedMode(mode.id)} style={{ '--mode-accent': mode.accent } as CSSProperties}>
                <span className="mode-icon"><ModeGlyph mode={mode.id} size={18} /></span>
                <span className="mode-name">{mode.shortName}</span>
                <span className="mode-co2">{formatKg(estimate.emissionsKg)} <small>kg</small></span>
                {selectedMode === mode.id && <span className="mode-selected-dot"><Check size={10} /></span>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="data-grid">
        <div className="panel chart-panel">
          <div className="panel-head"><div><div className="eyebrow">EMISSIONS PER PASSENGER</div><h3>A lighter route starts here.</h3></div><button className="quiet-button" onClick={onCompare}>Full comparison <ArrowRight size={14} /></button></div>
          <div className="distance-control">
            <div><span>Journey distance</span><strong>{distance.toFixed(distance % 1 ? 1 : 0)} <small>km</small></strong></div>
            <input aria-label="Journey distance in kilometres" type="range" min="1" max="40" step="0.5" value={distance} onChange={(event) => setDistance(Number(event.target.value))} />
            <span className="range-ends"><span>1 km</span><span>40 km</span></span>
          </div>
          <div className="bar-chart">
            {ranked.map((item) => {
              const isSelected = item.mode.id === selectedMode;
              return <button className={`bar-row ${isSelected ? 'bar-row-selected' : ''}`} key={item.mode.id} onClick={() => setSelectedMode(item.mode.id)}>
                <span className="bar-label"><ModeGlyph mode={item.mode.id} size={15} /><span>{item.mode.shortName}</span></span>
                <span className="bar-track"><span className="bar-fill" style={{ width: `${Math.max(item.emissionsKg === 0 ? 1.5 : 4, (item.emissionsKg / max) * 100)}%`, background: item.mode.accent }} /></span>
                <strong className="bar-value">{formatKg(item.emissionsKg)} <small>kg</small></strong>
              </button>;
            })}
          </div>
          <div className="chart-footnote"><span className="chart-dot" /> Lower footprint <span className="footnote-right">{factorNote}</span></div>
        </div>

        <div className="panel decision-panel">
          <div className="panel-head"><div><div className="eyebrow">THE QUICK READ</div><h3>Small change.<br />Clear difference.</h3></div><div className="decision-icon"><Leaf size={18} /></div></div>
          <div className="decision-callout"><span>Metro compared with a solo petrol car</span><strong>{percentLowerThan(metroEstimate.emissionsKg, carEstimate.emissionsKg)}<small>% less</small></strong><div className="decision-progress"><span style={{ width: `${percentLowerThan(metroEstimate.emissionsKg, carEstimate.emissionsKg)}%` }} /></div><div className="decision-caption">{formatKg(metroEstimate.emissionsKg)} kg vs {formatKg(carEstimate.emissionsKg)} kg CO₂e for this trip</div></div>
          <div className="time-cost-row"><div><Clock3 size={15} /><span>Metro time</span><strong>{formatMinutes(metroEstimate.minutes)}</strong></div><div><Gauge size={15} /><span>Estimated fare</span><strong>{formatRupees(metroEstimate.fareInr)}</strong></div></div>
          <button className="soft-link" onClick={onOpenMap}>See the route on map <ArrowUpRight size={15} /></button>
        </div>
      </section>

      <TrafficSection distance={distance} estimates={estimates} selectedMode={selectedMode} onSelect={setSelectedMode} />

      <div className="sample-output"><div className="sample-badge">DEMO INPUT → OUTPUT</div><p><strong>Input:</strong> {distance.toFixed(distance % 1 ? 1 : 0)} km journey · <strong>Output:</strong> car {formatKg(carEstimate.emissionsKg)} kg, bus {formatKg(estimates.find((item) => item.mode.id === 'bus')!.emissionsKg)} kg, metro {formatKg(metroEstimate.emissionsKg)} kg CO₂e per passenger.</p><span>Sample factors are shown for demonstration; actual emissions vary by vehicle, occupancy, electricity mix and route.</span></div>
    </div>
  );
}

function TrafficSection({ distance, estimates, selectedMode, onSelect }: { distance: number; estimates: ModeEstimate[]; selectedMode: ModeId; onSelect: (mode: ModeId) => void }) {
  const sceneModes: ModeId[] = ['car', 'bus', 'ev'];
  const traffic = sceneModes.map((id, index) => ({
    estimate: estimates.find((item) => item.mode.id === id)!,
    start: `${index * 34 + 3}%`,
    duration: `${22 + index * 3}s`,
    delay: `${index * -7}s`,
    lane: index,
  }));
  const maxEmission = Math.max(...traffic.map((item) => item.estimate.emissionsKg), 0.01);

  return (
    <section className="traffic-section" aria-label="Animated transport emissions comparison">
      <div className="traffic-section-head">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" />IN MOTION · BENGALURU</div>
          <h2>Every ride leaves a different trace.</h2>
          <p>Compare the emissions behind a {distance.toFixed(distance % 1 ? 1 : 0)} km journey.</p>
        </div>
        <div className="traffic-live-label"><span /> LIVE COMPARISON</div>
      </div>

      <div className="traffic-road-scene" aria-label="Vehicles move across a road; fossil-fuel modes leave a faint exhaust trail">
        <div className="traffic-cityline" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div>
        <div className="traffic-road" aria-hidden="true"><span className="traffic-road-line" /></div>
        {traffic.map(({ estimate, start, duration, delay, lane }) => {
          const isElectric = estimate.mode.id === 'ev';
          const smoke = isElectric ? 0 : .1 + (estimate.emissionsKg / maxEmission) * .42;
          return (
            <button
              key={estimate.mode.id}
              className={`traffic-vehicle ${isElectric ? 'traffic-vehicle-electric' : ''} ${selectedMode === estimate.mode.id ? 'traffic-vehicle-selected' : ''}`}
              onClick={() => onSelect(estimate.mode.id)}
              aria-label={`Select ${estimate.mode.name}, ${formatKg(estimate.emissionsKg)} kilograms of carbon dioxide equivalent`}
              style={{ '--traffic-start': start, '--traffic-duration': duration, '--traffic-delay': delay, '--traffic-lane': lane, '--smoke-opacity': smoke } as CSSProperties}
            >
              <span className="traffic-exhaust" aria-hidden="true"><i /><i /><i /></span>
              <span className="traffic-vehicle-art" aria-hidden="true"><VehicleScene mode={estimate.mode.id} /></span>
              <span className="traffic-headlight" aria-hidden="true" />
            </button>
          );
        })}
        <span className="traffic-horizon-label">BENGALURU · SAMPLE EMISSIONS MODEL</span>
      </div>

      <div className="traffic-mode-legend">
        {traffic.map(({ estimate }) => {
          const isElectric = estimate.mode.id === 'ev';
          return (
            <button key={estimate.mode.id} className={`traffic-legend-item ${selectedMode === estimate.mode.id ? 'is-selected' : ''} ${isElectric ? 'is-electric' : ''}`} onClick={() => onSelect(estimate.mode.id)}>
              <span className="traffic-legend-icon"><ModeGlyph mode={estimate.mode.id} size={16} /></span>
              <span className="traffic-legend-copy"><strong>{estimate.mode.shortName}</strong><small>{isElectric ? 'No tailpipe exhaust' : 'Faint exhaust trail'}</small></span>
              <span className="traffic-legend-emissions">{formatKg(estimate.emissionsKg)} <small>kg CO₂e</small></span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ComparePage({ distance, setDistance, estimates, onSelect }: { distance: number; setDistance: (value: number) => void; estimates: ModeEstimate[]; onSelect: (id: ModeId) => void }) {
  const car = estimates.find((item) => item.mode.id === 'car')!;
  const providers = rideProviders.map((provider) => ({ ...provider, low: provider.baseInr + provider.perKmInr * distance * 0.9, high: provider.baseInr + provider.perKmInr * distance * 1.2 }));
  const sortedProviders = [...providers].sort((a, b) => a.low - b.low);
  return (
    <div className="content-wrap">
      <div className="page-intro page-intro-compact"><div><div className="eyebrow"><span className="eyebrow-dot" />DECIDE WITH THE FULL PICTURE</div><h1>Compare your <em>commute.</em></h1><p>Emissions lead the decision. Time and typical cost help complete it.</p></div><div className="page-intro-mark"><ArrowLeftRight size={22} /></div></div>
      <div className="compare-toolbar panel"><div><span>Trip length</span><strong>{distance.toFixed(distance % 1 ? 1 : 0)} km</strong></div><input type="range" min="1" max="40" step="0.5" value={distance} onChange={(event) => setDistance(Number(event.target.value))} /><span className="toolbar-place">Bengaluru sample <ChevronDown size={14} /></span></div>
      <div className="compare-grid">
        {estimates.map((item, index) => {
          const isLow = index === 0;
          return <button key={item.mode.id} className={`compare-card panel ${isLow ? 'compare-card-low' : ''}`} onClick={() => onSelect(item.mode.id)}>
            <div className="compare-card-top"><span className="compare-mode-icon" style={{ color: item.mode.accent }}><ModeGlyph mode={item.mode.id} size={21} /></span>{isLow && <span className="lowest-pill"><Sparkles size={12} /> LOWEST EMISSIONS</span>}<ArrowUpRight size={15} className="compare-open" /></div>
            <div className="compare-mode-name">{item.mode.name}</div>
            <div className="compare-emission"><strong>{formatKg(item.emissionsKg)}</strong><span>kg CO₂e</span></div>
            <div className="compare-card-bar"><span style={{ width: `${Math.max(0, item.emissionsKg / Math.max(car.emissionsKg, 0.01) * 100)}%`, background: item.mode.accent }} /></div>
            <div className="compare-meta"><span><Clock3 size={14} />{formatMinutes(item.minutes)}</span><span><Gauge size={14} />~{formatRupees(item.fareInr)}</span></div>
            <p>{item.mode.description}</p>
          </button>;
        })}
      </div>
      <section className="panel rides-panel">
        <div className="panel-head"><div><div className="eyebrow">RIDE-HAILING PRICE CHECK</div><h3>Check the fare, then choose.</h3></div><span className="estimate-tag">ESTIMATED RANGE</span></div>
        <p className="rides-intro">Typical sample fare ranges for a private car ride. Live fares, surge pricing and availability are shown by each provider before booking.</p>
        <div className="provider-list">{sortedProviders.map((provider, index) => <div className="provider-row" key={provider.id}><div className={`provider-logo provider-${provider.id}`}>{provider.name.slice(0, 1)}</div><div className="provider-name"><strong>{provider.name}</strong><span>{index === 0 ? 'Lowest sample estimate' : 'Standard car · sample estimate'}</span></div><strong className="provider-price">{formatRupees(provider.low)}–{formatRupees(provider.high)}</strong><a className="provider-link" href={provider.url} target="_blank" rel="noreferrer">Open app <ExternalLink size={13} /></a></div>)}</div>
        <div className="provider-foot"><CircleHelp size={14} /> Prices are illustrative estimates, not quotes from the providers. Confirm the final fare in their official app.</div>
      </section>
      <p className="method-note">{factorNote}</p>
    </div>
  );
}

function MapPage(props: {
  distance: number; originQuery: string; destinationQuery: string; setOriginQuery: (value: string) => void; setDestinationQuery: (value: string) => void;
  originPoint: Point; destinationPoint: Point; routePoints: Point[]; routeDriveMinutes: number | null; routeMessage: string; routeError: string; routeBusy: boolean;
  onCalculate: () => void; satellite: boolean; setSatellite: (value: boolean) => void; pinTarget: 'origin' | 'destination' | null;
  setPinTarget: (value: 'origin' | 'destination' | null) => void; onMapPick: (point: Point) => void; estimates: ModeEstimate[];
}) {
  const car = props.estimates.find((item) => item.mode.id === 'car')!;
  return (
    <div className="content-wrap map-page">
      <div className="page-intro page-intro-compact"><div><div className="eyebrow"><span className="eyebrow-dot" />BENGALURU ROUTE LAB</div><h1>See the path.<br /><em>Know the footprint.</em></h1><p>Search two places, or pin them on the map. Get a road route and compare the trip's estimated carbon cost.</p></div><div className="map-page-metric"><span>ROAD ROUTE</span><strong>{props.distance.toFixed(1)}<small> km</small></strong></div></div>
      <div className="route-workspace">
        <aside className="route-panel panel">
          <div className="route-panel-heading"><div className="eyebrow">PLAN A JOURNEY</div><span className="route-city"><span className="online-dot" /> BLR</span></div>
          <div className="location-fields">
            <div className="location-line"><span className="location-dot origin-dot" /><label htmlFor="route-origin">FROM</label><input id="route-origin" value={props.originQuery} onChange={(event) => props.setOriginQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') props.onCalculate(); }} /></div>
            <div className="location-connector" />
            <div className="location-line"><span className="location-dot destination-dot" /><label htmlFor="route-destination">TO</label><input id="route-destination" value={props.destinationQuery} onChange={(event) => props.setDestinationQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') props.onCalculate(); }} /></div>
          </div>
          <div className="pin-tools"><button className={props.pinTarget === 'origin' ? 'pin-active' : ''} onClick={() => props.setPinTarget(props.pinTarget === 'origin' ? null : 'origin')}><MapPin size={13} /> Pin origin</button><button className={props.pinTarget === 'destination' ? 'pin-active' : ''} onClick={() => props.setPinTarget(props.pinTarget === 'destination' ? null : 'destination')}><MapPin size={13} /> Pin destination</button></div>
          <button className="primary-button route-search-button" onClick={props.onCalculate} disabled={props.routeBusy || !props.originQuery.trim() || !props.destinationQuery.trim()}>{props.routeBusy ? <span className="button-spinner" /> : <Search size={16} />}{props.routeBusy ? 'Finding route…' : 'Calculate road route'}<ArrowRight size={15} /></button>
          <div className={`route-message ${props.routeError ? 'route-message-error' : ''}`}>{props.routeError && <CircleHelp size={14} />}{props.routeError || props.routeMessage}</div>
          <div className="route-result"><div className="route-result-head"><span className="route-result-icon"><Navigation size={16} /></span><div><strong>{props.routePoints.length ? 'Best available road route' : 'Sample trip preview'}</strong><span>{props.routePoints.length ? 'OSRM · OpenStreetMap road data' : 'Example markers · route not yet calculated'}</span></div><span className="route-status">{props.routePoints.length ? 'READY' : 'SAMPLE'}</span></div><div className="route-result-stats"><div><span>DISTANCE</span><strong>{props.distance.toFixed(1)} <small>km</small></strong></div><div><span>CAR CO₂e</span><strong>{formatKg(car.emissionsKg)} <small>kg</small></strong></div><div><span>TRAVEL TIME</span><strong>{formatMinutes(props.routeDriveMinutes ?? car.minutes)}</strong></div></div></div>
          <div className="route-disclaimer"><CircleHelp size={14} /><span>Demo routing is car-oriented and does not include live traffic. Bus and metro route geometry or schedules are not provided here; their emissions are compared using the same journey distance.</span></div>
        </aside>
        <div className={`map-frame ${props.pinTarget ? 'map-frame-picking' : ''}`}>
          <Suspense fallback={<div className="map-loading">Loading interactive map…</div>}><MapCanvas from={props.originPoint} to={props.destinationPoint} route={props.routePoints} satellite={props.satellite} picking={Boolean(props.pinTarget)} onPick={props.onMapPick} /></Suspense>
          <div className="map-top-controls"><div className="map-layer-control"><button className={!props.satellite ? 'layer-active' : ''} onClick={() => props.setSatellite(false)}><MapIcon size={14} /> Map</button><button className={props.satellite ? 'layer-active' : ''} onClick={() => props.setSatellite(true)}><Globe2 size={14} /> Satellite</button></div><button className="map-locate" title="Return to Bengaluru" onClick={() => window.dispatchEvent(new Event('terra-reset-map'))}><LocateFixed size={16} /></button></div>
          {props.pinTarget && <div className="map-pick-banner"><MapPin size={15} /> Click the map to set {props.pinTarget === 'origin' ? 'your starting point' : 'your destination'} <button onClick={() => props.setPinTarget(null)} aria-label="Cancel map pin"><X size={14} /></button></div>}
          <div className="map-distance-chip"><Route size={14} /><strong>{props.distance.toFixed(1)} km</strong><span>sample trip</span></div>
        </div>
      </div>
      <div className="map-note-bar"><span><span className="chart-dot" /> Map data © OpenStreetMap contributors</span><span>Satellite imagery © Esri and imagery partners</span></div>
    </div>
  );
}

function ModeSelect({ value, onChange, label }: { value: ModeId; onChange: (value: ModeId) => void; label: string }) {
  return <label className="planner-select"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value as ModeId)}>{modes.filter((mode) => mode.id !== 'flight').map((mode) => <option key={mode.id} value={mode.id}>{mode.name}</option>)}</select><ChevronDown size={14} /></label>;
}

function PlannerPage(props: {
  legOne: ModeId; setLegOne: (value: ModeId) => void; legTwo: ModeId; setLegTwo: (value: ModeId) => void;
  legOneDistance: number; setLegOneDistance: (value: number) => void; legTwoDistance: number; setLegTwoDistance: (value: number) => void;
  targetKg: number; setTargetKg: (value: number) => void; total: number; over: boolean; onCompare: () => void;
}) {
  const nextLowerMode = (id: ModeId): ModeId => {
    const current = modes.find((mode) => mode.id === id)!;
    return [...modes].filter((mode) => mode.emissionsKgPerPassengerKm < current.emissionsKgPerPassengerKm)
      .sort((a, b) => b.emissionsKgPerPassengerKm - a.emissionsKgPerPassengerKm)[0]?.id ?? id;
  };
  let suggestedLeg: 1 | 2 = 1;
  let suggestedId = nextLowerMode(props.legOne);
  if (suggestedId === props.legOne) {
    suggestedLeg = 2;
    suggestedId = nextLowerMode(props.legTwo);
  }
  const suggestedMode = modes.find((mode) => mode.id === suggestedId)!;
  const otherLegMode = modes.find((mode) => mode.id === (suggestedLeg === 1 ? props.legTwo : props.legOne))!;
  const suggestedDistance = suggestedLeg === 1 ? props.legOneDistance : props.legTwoDistance;
  const otherDistance = suggestedLeg === 1 ? props.legTwoDistance : props.legOneDistance;
  const revised = estimateMode(suggestedMode, suggestedDistance).emissionsKg
    + estimateMode(otherLegMode, otherDistance).emissionsKg;
  return (
    <div className="content-wrap">
      <div className="page-intro page-intro-compact"><div><div className="eyebrow"><span className="eyebrow-dot" />STAY WITHIN A TARGET</div><h1>Make room for a <em>lighter plan.</em></h1><p>Set an emissions ceiling for a multi-leg trip. Swap one leg and see the new estimate.</p></div><div className="page-intro-mark"><Route size={22} /></div></div>
      <section className="planner-layout">
        <div className="panel planner-form"><div className="panel-head"><div><div className="eyebrow">YOUR SAMPLE PLAN</div><h3>Two legs. One target.</h3></div><div className="planner-trip-tag"><MapPin size={13} /> Bengaluru</div></div>
          <div className="leg-card"><div className="leg-index">01</div><div className="leg-body"><ModeSelect value={props.legOne} onChange={props.setLegOne} label="TRAVEL MODE" /><label className="distance-input"><span>DISTANCE</span><input type="number" min="0.5" max="1000" step="0.5" value={props.legOneDistance} onChange={(event) => props.setLegOneDistance(Math.max(0, Number(event.target.value)))} /><small>km</small></label></div></div>
          <div className="leg-connector"><span /></div>
          <div className="leg-card"><div className="leg-index">02</div><div className="leg-body"><ModeSelect value={props.legTwo} onChange={props.setLegTwo} label="TRAVEL MODE" /><label className="distance-input"><span>DISTANCE</span><input type="number" min="0.5" max="1000" step="0.5" value={props.legTwoDistance} onChange={(event) => props.setLegTwoDistance(Math.max(0, Number(event.target.value)))} /><small>km</small></label></div></div>
          <div className="target-control"><div><span>MY EMISSIONS TARGET</span><strong>{props.targetKg.toFixed(1)} <small>kg CO₂e</small></strong></div><input type="range" min="0.2" max="5" step="0.1" value={props.targetKg} onChange={(event) => props.setTargetKg(Number(event.target.value))} /></div>
        </div>
        <div className={`panel planner-result ${props.over ? 'planner-over' : 'planner-in-target'}`}><div className="eyebrow">ESTIMATED TRIP IMPACT</div><div className="planner-total">{formatKg(props.total)} <small>kg CO₂e</small></div><div className="target-meter"><span style={{ width: `${Math.min(100, (props.total / props.targetKg) * 100)}%` }} /></div><div className="target-meter-labels"><span>0 kg</span><span>Target {props.targetKg.toFixed(1)} kg</span></div><div className="planner-status"><span className="status-icon">{props.over ? <ArrowDownRight size={17} /> : <Check size={17} />}</span><div><strong>{props.over ? 'Above your target' : 'Within your target'}</strong><span>{props.over ? `${formatKg(props.total - props.targetKg)} kg over the limit` : 'This plan fits your emissions ceiling.'}</span></div></div>
          {props.over && <div className="revised-plan"><div className="revised-label"><Sparkles size={13} /> TRY THIS CHANGE</div><div className="revised-swap"><span>{modes.find((mode) => mode.id === (suggestedLeg === 1 ? props.legOne : props.legTwo))!.shortName}</span><ArrowRight size={14} /><strong>{suggestedMode.shortName}</strong><span>on leg {suggestedLeg}</span></div><div className="revised-total"><span>Revised estimate</span><strong>{formatKg(revised)} kg CO₂e</strong></div><p>Keep the other leg as {otherLegMode.shortName}. This one change brings the plan {revised <= props.targetKg ? 'under your target.' : 'closer to your target.'}</p></div>}
          <button className="primary-button" onClick={props.onCompare}>Compare travel modes <ArrowRight size={15} /></button>
        </div>
      </section>
      <p className="method-note">This sample planner uses the editable factors in the project JSON file; it does not model transfers or exact transit routes.</p>
    </div>
  );
}

function EvPage({ grid, setGrid, distance, onCompare }: { grid: number; setGrid: (value: number) => void; distance: number; onCompare: () => void }) {
  const baseline = estimateMode(modes.find((mode) => mode.id === 'car')!, distance).emissionsKg;
  const baseEv = estimateMode(modes.find((mode) => mode.id === 'ev')!, distance).emissionsKg;
  const ev = baseEv * (grid / 65);
  return (
    <div className="content-wrap ev-page">
      <div className="page-intro page-intro-compact"><div><div className="eyebrow"><span className="eyebrow-dot" />ELECTRIFY THE JOURNEY</div><h1>Electric miles, <em>made visible.</em></h1><p>Compare a sample EV and city bus footprint, then explore how the electricity mix shifts the result.</p></div><div className="ev-page-symbol"><Zap size={24} /></div></div>
      <section className="ev-hero panel"><div className="ev-hero-copy"><div className="ev-chip"><span /> BENGALURU · SAMPLE ESTIMATE</div><h2>Clean at the tailpipe.<br /><em>Cleaner across the grid.</em></h2><p>{bengaluruEvNote}</p><div className="ev-savings"><span>EV vs solo petrol car · {distance.toFixed(0)} km</span><strong>{percentLowerThan(ev, baseline)}<small>% lower CO₂e</small></strong></div></div><div className="ev-visual"><div className="ev-glow" /><VehicleScene mode="ev" /><div className="ev-visual-caption"><Zap size={13} /> ELECTRIC DRIVE / {formatKg(ev)} KG CO₂e</div></div></section>
      <section className="ev-grid-layout"><div className="panel grid-slider-panel"><div className="eyebrow">GRID CARBON INTENSITY</div><h3>Power changes the picture.</h3><p>Adjust this illustrative index to see how electricity's carbon intensity affects the EV estimate.</p><div className="grid-slider-label"><span>Lower-carbon grid</span><strong>{grid}<small> / 100</small></strong><span>Higher-carbon grid</span></div><input type="range" min="20" max="100" value={grid} onChange={(event) => setGrid(Number(event.target.value))} aria-label="Electricity carbon intensity" /><div className="grid-results"><div><span>ELECTRIC CAR</span><strong>{formatKg(ev)} <small>kg CO₂e</small></strong></div><div><span>PETROL CAR</span><strong>{formatKg(baseline)} <small>kg CO₂e</small></strong></div></div></div>
        <div className="panel ebus-panel"><div className="ebus-icon"><ModeGlyph mode="bus" size={23} /></div><div className="eyebrow">CITY TRANSIT</div><h3>Electric buses are part of Bengaluru's shift.</h3><p>{bengaluruEvNote} Select “City bus” in Compare Commute to see its sample per-passenger footprint.</p><button className="soft-link" onClick={onCompare}>Compare bus emissions <ArrowRight size={14} /></button></div>
      </section>
      <div className="method-note">This EV slider is a scenario control, not a live electricity-grid feed. Vehicle production and battery manufacturing are outside this trip estimate.</div>
    </div>
  );
}

function ImpactPage({ selected, setMode, car, distance, setDistance, estimates }: { selected: ModeEstimate; setMode: (id: ModeId) => void; car: ModeEstimate; distance: number; setDistance: (value: number) => void; estimates: ModeEstimate[] }) {
  const [trips, setTrips] = useState(20);
  const [offsetPlan, setOffsetPlan] = useState<'trees' | 'switch'>('trees');
  const monthlySelected = selected.emissionsKg * trips;
  const tripDifference = car.emissionsKg - selected.emissionsKg;
  const treeCount = Math.ceil(monthlySelected / offsetModel.treeUptakeKgOverTenYears);
  const lowestGroundMode = estimates.filter((item) => item.mode.id !== 'flight').sort((a, b) => a.emissionsKg - b.emissionsKg)[0];
  const switchSavings = Math.max(0, selected.emissionsKg - lowestGroundMode.emissionsKg) * trips;
  const alreadyLowest = selected.emissionsKg <= lowestGroundMode.emissionsKg;
  return (
    <div className="content-wrap">
      <div className="page-intro page-intro-compact"><div><div className="eyebrow"><span className="eyebrow-dot" />YOUR JOURNEY FOOTPRINT</div><h1>See your impact.<br /><em>Choose what changes.</em></h1><p>Estimate emissions for a mode and distance, then compare a tree-growth equivalent or a lower-emission trip.</p></div><div className="page-intro-mark"><Leaf size={22} /></div></div>
      <section className="impact-calculator panel">
        <div className="impact-calculator-heading"><div><span className="eyebrow">TRIP INPUT</span><h2>What are you planning?</h2></div><div className="impact-mode-badge"><ModeGlyph mode={selected.mode.id} size={17} /><span>{selected.mode.name}</span></div></div>
        <div className="impact-input-grid">
          <label className="impact-input-field"><span>MODE OF TRANSPORT</span><select value={selected.mode.id} onChange={(event) => setMode(event.target.value as ModeId)}>{modes.map((mode) => <option key={mode.id} value={mode.id}>{mode.name}</option>)}</select></label>
          <label className="impact-input-field impact-distance-field"><span>ONE WAY DISTANCE <strong>{distance.toFixed(distance % 1 ? 1 : 0)} km</strong></span><input type="range" min="1" max="40" step="0.5" value={distance} onChange={(event) => setDistance(Number(event.target.value))} aria-label="Journey distance in kilometres" /></label>
          <label className="impact-input-field impact-trips-field"><span>SIMILAR TRIPS <strong>{trips}</strong></span><input type="range" min="1" max="100" step="1" value={trips} onChange={(event) => setTrips(Number(event.target.value))} aria-label="Number of similar journeys" /></label>
        </div>
        <div className="impact-live-total"><div><span>ESTIMATED EMISSIONS</span><strong>{formatKg(selected.emissionsKg)} <small>kg CO₂e</small></strong><span className="impact-live-subtotal">{trips} trips · {formatKg(monthlySelected)} kg total</span></div><div className="impact-live-side"><span>ESTIMATED PER TRIP</span><strong>{selected.mode.shortName} · {distance.toFixed(distance % 1 ? 1 : 0)} km</strong></div></div>
      </section>

      <section className="offset-section">
        <div className="offset-section-heading"><div><div className="eyebrow"><span className="eyebrow-dot" />WAYS TO RESPOND</div><h2>Choose a next step.</h2></div><div className="offset-toggle" role="tablist" aria-label="Choose an emissions response"><button className={offsetPlan === 'trees' ? 'active' : ''} role="tab" aria-selected={offsetPlan === 'trees'} onClick={() => setOffsetPlan('trees')}><Leaf size={14} />Tree estimate</button><button className={offsetPlan === 'switch' ? 'active' : ''} role="tab" aria-selected={offsetPlan === 'switch'} onClick={() => setOffsetPlan('switch')}><Route size={14} />Change mode</button></div></div>
        {offsetPlan === 'trees' ? <div className="offset-answer panel"><div className="offset-answer-icon"><Leaf size={21} /></div><div className="offset-answer-copy"><span>ILLUSTRATIVE TEN-YEAR TREE EQUIVALENT</span><strong>{treeCount} <small>{treeCount === 1 ? 'sapling' : 'saplings'}</small></strong><p>{formatKg(monthlySelected)} kg CO₂e is roughly equivalent to the ten-year uptake of {treeCount} urban {treeCount === 1 ? 'sapling' : 'saplings'}.</p><small className="offset-caveat">{offsetModel.treeUptakeNote} This is a scale comparison, not a verified carbon offset.</small></div><div className="tree-grove" aria-hidden="true">{Array.from({ length: Math.min(treeCount, 8) }, (_, index) => <span key={index}><i /><b /></span>)}</div></div> : <div className="offset-answer panel"><div className="offset-answer-icon"><Route size={21} /></div><div className="offset-answer-copy"><span>LOWEST EMISSION GROUND MODE IN THIS SAMPLE</span><strong>{alreadyLowest ? 'Already there' : `${formatKg(switchSavings)} kg`} <small>{alreadyLowest ? '' : 'less CO₂e'}</small></strong><p>{alreadyLowest ? `${selected.mode.name} is already the lowest-emission ground option in this sample.` : `Replacing ${trips} similar ${selected.mode.shortName} trips with ${lowestGroundMode.mode.name} would reduce the estimate by about ${formatKg(switchSavings)} kg CO₂e.`}</p><button className="soft-link" onClick={() => { setMode(lowestGroundMode.mode.id); setOffsetPlan('trees'); }}>Try {lowestGroundMode.mode.shortName} for this journey <ArrowRight size={14} /></button></div></div>}
      </section>

      <section className="impact-detail-grid"><div className="panel impact-detail-card"><div className="detail-icon"><ArrowDownRight size={17} /></div><span>DIFFERENCE VS SOLO CAR</span><strong>{tripDifference < 0 ? '+' : '−'}{formatKg(Math.abs(tripDifference))} <small>kg / trip</small></strong><p>{tripDifference < 0 ? 'Extra' : 'Lower'} emissions for one {distance.toFixed(0)} km trip.</p></div><div className="panel impact-detail-card"><div className="detail-icon"><Route size={17} /></div><span>TOTAL DISTANCE</span><strong>{(distance * trips).toFixed(0)} <small>km across trips</small></strong><p>{trips} similar trips at the selected one-way distance.</p></div><div className="panel impact-detail-card"><div className="detail-icon"><Sparkles size={17} /></div><span>MODE SELECTED</span><strong className="impact-mode"><ModeGlyph mode={selected.mode.id} size={18} /> {selected.mode.name}</strong><p>{selected.mode.description}</p></div></section>
      <div className="method-note">The trip result multiplies the selected per-passenger factor by distance. Tree uptake uses a U.S. urban seedling reference and is not locally calibrated; actual uptake and survival vary. <a href="https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-revision-history" target="_blank" rel="noreferrer">EPA tree calculation basis</a>. This is an estimate, not a personal emissions account.</div>
    </div>
  );
}

function ImmersiveView({ mode, estimate, distance, onClose }: { mode: ModeId; estimate: ModeEstimate; distance: number; onClose: () => void }) {
  return (
    <div className="immersive-overlay" role="dialog" aria-modal="true" aria-label={`${estimate.mode.name} emissions detail`}>
      <div className="immersive-backdrop"><GlyphSwell /></div>
      <button className="icon-button immersive-close" onClick={onClose} aria-label="Close immersive view"><X size={20} /></button>
      <div className="immersive-topline"><span className="hero-kicker"><span className="live-ring" /> IMMERSIVE MODE STUDY</span><span className="immersive-index">01 / 06</span></div>
      <div className="immersive-content"><div className="immersive-model"><VehicleScene mode={mode} /><div className="immersive-model-shadow" /></div><div className="immersive-info"><div className="eyebrow">{estimate.mode.category.toUpperCase()} · {distance.toFixed(1)} KM SAMPLE</div><h2>{estimate.mode.name}</h2><p>{estimate.mode.description}</p><div className="immersive-number"><strong>{formatKg(estimate.emissionsKg)}</strong><span>kg CO₂e<br />per passenger</span></div><div className="immersive-meta"><span><Clock3 size={15} /> {formatMinutes(estimate.minutes)} estimate</span><span><Gauge size={15} /> {formatRupees(estimate.fareInr)} sample fare</span></div><button className="outline-button" onClick={onClose}>Back to comparison <ArrowRight size={15} /></button></div></div>
      <div className="immersive-bottom"><span>DEMO FACTORS · ROUTE AND OCCUPANCY CHANGE THE RESULT</span><span>CHOOSE A MODE TO EXPLORE</span></div>
    </div>
  );
}

export default App;
