import { MoveHorizontal } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';

export function DragPrompt() {
  const { images, hasInteracted } = useBuilding();

  if (images.length === 0 || hasInteracted) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
      <div className="flex items-center gap-2.5 rounded-full border border-slate-600/70 bg-slate-950/80 px-4 py-2 text-sm font-medium text-slate-100 shadow-xl backdrop-blur-md">
        <MoveHorizontal className="h-4 w-4 animate-pulse text-amber-400" />
        <span>Drag to explore building</span>
      </div>
    </div>
  );
}
