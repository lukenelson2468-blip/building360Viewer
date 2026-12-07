import { MoveHorizontal } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';

export function DragPrompt() {
  const { images, hasInteracted } = useBuilding();

  if (images.length === 0 || hasInteracted) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
      <div className="flex items-center gap-2 rounded-full border border-black/10 bg-white/90 px-4 py-2 text-xs font-medium text-[#292B2E] shadow-[0_4px_20px_rgba(0,0,0,0.12)] backdrop-blur-md sm:text-sm">
        <MoveHorizontal className="h-4 w-4 animate-pulse text-[#292B2E]" />
        <span>Drag to explore building</span>
      </div>
    </div>
  );
}
