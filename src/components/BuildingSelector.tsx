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
      className="glass-toolbar no-scrollbar pointer-events-auto max-w-full overflow-x-auto"
    >
      {buildings.map((building) => {
        const isSelected = building.id === selectedBuildingId;
        return (
          <button
            key={building.id}
            type="button"
            onClick={() => onSelectBuilding(building.id)}
            aria-pressed={isSelected}
            aria-label={`Select ${building.name}`}
            title={building.name}
            className={`glass-button shrink-0 gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-medium ${
              isSelected ? 'glass-button--active' : ''
            }`}
          >
            <Building2 className="h-4 w-4 shrink-0 text-current" aria-hidden="true" />
            <span>{building.name}</span>
          </button>
        );
      })}
    </div>
  );
}
