import { Building2 } from 'lucide-react';
import type { Building } from '../types/building';

interface BuildingSelectorProps {
  buildings: Building[];
  selectedBuildingId: string | null;
  onSelectBuilding: (buildingId: string) => void;
}

export function BuildingSelector({
  buildings,
  selectedBuildingId,
  onSelectBuilding
}: BuildingSelectorProps) {
  if (buildings.length === 0) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label="Select building"
      className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-black/10 bg-white/90 p-1 shadow-[0_4px_16px_rgba(0,0,0,0.08)] backdrop-blur-md"
    >
      {buildings.map((building) => {
        const isSelected = building.id === selectedBuildingId;
        return (
          <button
            key={building.id}
            type="button"
            onClick={() => onSelectBuilding(building.id)}
            aria-pressed={isSelected}
            style={
              isSelected
                ? { backgroundColor: 'var(--brand-primary, #292B2E)' }
                : undefined
            }
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-all duration-200 sm:text-xs ${
              isSelected
                ? 'text-white shadow-xs'
                : 'bg-white text-[#292B2E] hover:bg-black/5'
            }`}
          >
            <Building2 className="h-3 w-3 shrink-0" />
            <span>{building.name}</span>
          </button>
        );
      })}
    </div>
  );
}
