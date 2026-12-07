import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ApartmentCard } from './ApartmentCard';
import { SidebarToggle } from './SidebarToggle';

const floorPlanModules = import.meta.glob(
  '../assets/FloorPlans/*.{png,jpg,jpeg,webp,avif,PNG,JPG,JPEG,WEBP,AVIF}',
  { eager: true, import: 'default' }
);

const PLACEHOLDER_AREAS = [71, 84, 65, 108, 92];

function buildApartmentList() {
  return Object.entries(floorPlanModules)
    .sort(([pathA], [pathB]) => {
      const nameA = pathA.split('/').pop() || pathA;
      const nameB = pathB.split('/').pop() || pathB;
      return nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' });
    })
    .map(([filePath, imageSrc], index) => {
      const filename = filePath.split('/').pop() || `floorplan-${index + 1}`;
      const num = String(index + 1).padStart(2, '0');
      const areaSqm = PLACEHOLDER_AREAS[index] ?? 70 + index * 8;

      return {
        id: filename,
        name: `Apartment ${num}`,
        areaSqm,
        status: 'Available',
        imageSrc
      };
    });
}

export function ApartmentSidebar({ isOpen, onToggle }) {
  const apartments = useMemo(() => buildApartmentList(), []);
  const [selectedApartmentId, setSelectedApartmentId] = useState(null);

  return (
    <aside
      aria-label="Apartments sidebar"
      className={`fixed inset-y-0 right-0 z-40 flex h-full min-w-0 flex-col bg-[#F5F5F3] transition-[width] duration-300 ease-out md:relative md:inset-auto md:z-30 md:shrink-0 ${
        isOpen
          ? 'w-full border-l border-black/10 md:w-[40%] lg:w-[36%] lg:max-w-[500px]'
          : 'w-0 border-l-0'
      }`}
    >
      <SidebarToggle isOpen={isOpen} onToggle={onToggle} />

      <div
        className={`flex h-full w-full flex-col overflow-hidden transition-opacity duration-200 ${
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {/* Fixed Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-black/8 bg-[#F5F5F3] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-[#292B2E] px-3.5 py-1.5 text-xs font-semibold text-white">
              Apartments
            </span>
            <span className="text-xs font-medium text-neutral-500">
              {apartments.length} {apartments.length === 1 ? 'Unit' : 'Units'}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggle}
            aria-label="Close apartments sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#292B2E] shadow-xs transition hover:bg-black/5 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Independently Scrollable Apartment Cards */}
        <div className="apartment-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {apartments.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-black/15 bg-white/70 p-6 text-center text-xs text-neutral-500">
              No floor-plan images found in <code className="mx-1">src/assets/FloorPlans/</code>.
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {apartments.map((apartment) => (
                <ApartmentCard
                  key={apartment.id}
                  apartment={apartment}
                  isSelected={selectedApartmentId === apartment.id}
                  onSelect={(id) =>
                    setSelectedApartmentId((prev) => (prev === id ? null : id))
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
