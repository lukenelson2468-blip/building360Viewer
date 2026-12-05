import { Gauge } from 'lucide-react';
import { SENSITIVITY_PRESETS, useBuilding } from '../context/BuildingContext';

const MIN_PX = 180;
const MAX_PX = 1200;

export function SensitivityControl() {
  const { sensitivityPx, setSensitivityPx, images } = useBuilding();

  const dialValue = Math.round(((MAX_PX - sensitivityPx) / (MAX_PX - MIN_PX)) * 100);
  const dialRotationDeg = -135 + (dialValue / 100) * 270;

  const handleDialChange = (nextDial) => {
    const clamped = Math.max(0, Math.min(100, Number(nextDial)));
    const nextPx = Math.round(MAX_PX - (clamped / 100) * (MAX_PX - MIN_PX));
    setSensitivityPx(nextPx);
  };

  return (
    <footer className="border-t border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-950 shadow-inner"
            title={`Sensitivity: ${dialValue}%`}
          >
            <div
              className="h-full w-full transition-transform duration-150"
              style={{ transform: `rotate(${dialRotationDeg}deg)` }}
            >
              <span className="mx-auto mt-1 block h-2.5 w-1 rounded-full bg-amber-400" />
            </div>
            <Gauge className="pointer-events-none absolute h-3.5 w-3.5 text-slate-500" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <label htmlFor="sensitivity-dial" className="text-xs font-semibold text-slate-200">
                Swipe Sensitivity Dial
              </label>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-400">
                {dialValue}%
              </span>
            </div>
            <input
              id="sensitivity-dial"
              type="range"
              min="0"
              max="100"
              value={dialValue}
              onChange={(e) => handleDialChange(e.target.value)}
              className="mt-1 h-1.5 w-40 cursor-pointer accent-amber-500 sm:w-52"
              aria-label="Swipe sensitivity dial"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 p-1">
          {Object.values(SENSITIVITY_PRESETS).map((preset) => {
            const isActive = Math.abs(sensitivityPx - preset.pxPerTurn) <= 60;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSensitivityPx(preset.pxPerTurn)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="hidden text-xs text-slate-400 md:block">
          {images.length > 0
            ? 'Grab & drag or swipe to explore'
            : 'Add images to src/images/'}
        </div>
      </div>
    </footer>
  );
}
