import { Building2, LayoutGrid, Trees } from 'lucide-react';

export function TopNavigation({
  viewMode,
  onSelectMode,
  isCarouselOpen,
  onToggleCarousel,
  enableLandscape = true,
  enableBuilding = true,
  enableApartments = true,
  isCompactLandscape = false
}) {
  const isLandscape = viewMode === 'landscape';
  const isBuilding = viewMode === 'building';

  if (!enableLandscape && !enableBuilding && !enableApartments) {
    return null;
  }

  return (
    <nav
      aria-label="Primary viewer navigation"
      className={`glass-toolbar no-scrollbar pointer-events-auto ${
        isCompactLandscape
          ? 'flex-col'
          : 'max-w-full flex-row overflow-x-auto'
      }`}
    >
      {enableLandscape && (
        <button
          type="button"
          onClick={() => onSelectMode('landscape')}
          aria-pressed={isLandscape}
          aria-label="Landscape view"
          title="Landscape"
          className={`glass-button shrink-0 whitespace-nowrap ${
            isCompactLandscape
              ? 'h-[44px] w-[44px] p-0'
              : '!min-w-0 gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-2 sm:px-3.5 sm:text-[13px]'
          } ${isLandscape ? 'glass-button--active' : ''}`}
        >
          <Trees
            className={`shrink-0 text-white ${
              isCompactLandscape ? 'h-5 w-5' : 'h-3.5 w-3.5 sm:h-5 sm:w-5'
            }`}
            aria-hidden="true"
          />
          {!isCompactLandscape && <span>Landscape</span>}
        </button>
      )}

      {enableBuilding && (
        <button
          type="button"
          onClick={() => onSelectMode('building')}
          aria-pressed={isBuilding}
          aria-label="Building view"
          title="Building"
          className={`glass-button shrink-0 whitespace-nowrap ${
            isCompactLandscape
              ? 'h-[44px] w-[44px] p-0'
              : '!min-w-0 gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-2 sm:px-3.5 sm:text-[13px]'
          } ${isBuilding ? 'glass-button--active' : ''}`}
        >
          <Building2
            className={`shrink-0 text-white ${
              isCompactLandscape ? 'h-5 w-5' : 'h-3.5 w-3.5 sm:h-5 sm:w-5'
            }`}
            aria-hidden="true"
          />
          {!isCompactLandscape && <span>Building</span>}
        </button>
      )}

      {enableApartments && (
        <button
          type="button"
          onClick={onToggleCarousel}
          aria-pressed={isCarouselOpen}
          aria-label={isCarouselOpen ? 'Close apartments' : 'Open apartments'}
          title="Apartments"
          className={`glass-button shrink-0 whitespace-nowrap ${
            isCompactLandscape
              ? 'h-[44px] w-[44px] p-0'
              : '!min-w-0 gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-2 sm:px-3.5 sm:text-[13px]'
          } ${isCarouselOpen ? 'glass-button--active' : ''}`}
        >
          <LayoutGrid
            className={`shrink-0 text-white ${
              isCompactLandscape ? 'h-5 w-5' : 'h-3.5 w-3.5 sm:h-5 sm:w-5'
            }`}
            aria-hidden="true"
          />
          {!isCompactLandscape && <span>Apartments</span>}
        </button>
      )}
    </nav>
  );
}
