import { MoveHorizontal } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';

export function DragPrompt() {
  const { images, hasInteracted } = useBuilding();

  if (images.length === 0 || hasInteracted) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
      <div className="glass-surface flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-white sm:text-sm">
        <MoveHorizontal className="h-4 w-4 animate-pulse text-white" aria-hidden="true" />
        <span>Drag to explore building</span>
      </div>
    </div>
  );
}
