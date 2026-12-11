import { Building2, LayoutGrid, Trees } from 'lucide-react';

export function TopNavigation({ viewMode, onSelectMode, isCarouselOpen, onToggleCarousel }) {
  const isLandscape = viewMode === 'landscape';
  const isBuilding = viewMode === 'building';

  return (
    <nav
      aria-label="Primary viewer navigation"
      className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-black/10 bg-white/90 p-1 shadow-[0_4px_20px_rgba(0,0,0,0.08)] backdrop-blur-md sm:gap-1 sm:p-1.5"
    >
      <button
        type="button"
        onClick={() => onSelectMode('landscape')}
        aria-pressed={isLandscape}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all duration-200 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-[13px] ${
          isLandscape
            ? 'bg-[#292B2E] text-white shadow-sm'
            : 'bg-white text-[#292B2E] hover:bg-black/5'
        }`}
      >
        <Trees className="h-3.5 w-3.5 shrink-0" />
        <span>Landscape</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectMode('building')}
        aria-pressed={isBuilding}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all duration-200 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-[13px] ${
          isBuilding
            ? 'bg-[#292B2E] text-white shadow-sm'
            : 'bg-white text-[#292B2E] hover:bg-black/5'
        }`}
      >
        <Building2 className="h-3.5 w-3.5 shrink-0" />
        <span>Building</span>
      </button>

      <button
        type="button"
        onClick={onToggleCarousel}
        aria-pressed={isCarouselOpen}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all duration-200 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-[13px] ${
          isCarouselOpen
            ? 'bg-[#292B2E] text-white shadow-sm'
            : 'bg-white text-[#292B2E] hover:bg-black/5'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
        <span>Apartments</span>
      </button>
    </nav>
  );
}
