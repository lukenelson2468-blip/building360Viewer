import { Building2, Compass } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';

export function Header() {
  const { images, resetToNorth } = useBuilding();

  return (
    <header className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-400">
          <Building2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-sm font-semibold text-slate-100 sm:text-base">Building Orbit View</h1>
          <p className="text-xs text-slate-400">Interactive 360° exterior explorer</p>
        </div>
      </div>

      {images.length > 0 && (
        <button
          type="button"
          onClick={resetToNorth}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700"
          title="Reset compass to North"
        >
          <Compass className="h-3.5 w-3.5 text-amber-400" />
          <span>Reset North</span>
        </button>
      )}
    </header>
  );
}
