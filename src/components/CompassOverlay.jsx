import { useBuilding } from '../context/BuildingContext';

function getCardinalLabel(deg) {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return directions[Math.round(deg / 45) % 8];
}

export function CompassOverlay() {
  const { normalizedAngle, resetToNorth } = useBuilding();
  const displayAngle = Math.round(normalizedAngle) % 360;
  const cardinal = getCardinalLabel(displayAngle);

  return (
    <button
      type="button"
      onClick={resetToNorth}
      title="Compass (starts at North) — click to reset to North"
      className="group absolute right-4 top-4 z-20 flex items-center gap-2.5 rounded-xl border border-slate-700/80 bg-slate-950/75 px-3 py-2 text-left shadow-lg backdrop-blur-md transition hover:border-amber-500/50"
    >
      <div className="relative h-14 w-14 shrink-0">
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke="rgba(148, 163, 184, 0.25)"
            strokeWidth="1.5"
          />
          <circle
            cx="32"
            cy="32"
            r="19"
            fill="none"
            stroke="rgba(148, 163, 184, 0.14)"
            strokeDasharray="2 3"
          />
          <text x="32" y="11" textAnchor="middle" className="fill-amber-400 text-[8px] font-bold">
            N
          </text>
          <text x="54" y="35" textAnchor="middle" className="fill-slate-400 text-[7px] font-semibold">
            E
          </text>
          <text x="32" y="58" textAnchor="middle" className="fill-slate-400 text-[7px] font-semibold">
            S
          </text>
          <text x="10" y="35" textAnchor="middle" className="fill-slate-400 text-[7px] font-semibold">
            W
          </text>

          <g
            style={{
              transform: `rotate(${normalizedAngle}deg)`,
              transformOrigin: '32px 32px'
            }}
          >
            <polygon points="32,12 35.5,32 32,29 28.5,32" fill="#f59e0b" />
            <polygon points="32,52 35,32 32,35 29,32" fill="#475569" />
            <circle cx="32" cy="32" r="2.8" fill="#f8fafc" />
          </g>
        </svg>
      </div>

      <div className="min-w-[46px] font-mono text-sm font-bold text-amber-400">
        {displayAngle}° {cardinal}
      </div>
    </button>
  );
}
