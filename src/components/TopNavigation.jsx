import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  LayoutGrid,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  Trees
} from 'lucide-react';
import { CATEGORY_CONFIG } from '../lib/locationPins';

export function TopNavigation({
  viewMode,
  onSelectMode,
  isCarouselOpen,
  onToggleCarousel,
  enableLandscape = true,
  enableBuilding = true,
  enableApartments = true,
  isCompactLandscape = false,
  pinsVisible = true,
  onTogglePins,
  availableCategories = [],
  visibleCategories,
  onToggleCategory,
  onResetCategories,
  apartmentsButtonRef,
  highlightApartments = false
}) {
  const isLandscape = viewMode === 'landscape';
  const isBuilding = viewMode === 'building';
  const showPinControls = enableLandscape && isLandscape && typeof onTogglePins === 'function';

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!showPinControls || !pinsVisible) {
      setIsFilterOpen(false);
    }
  }, [showPinControls, pinsVisible]);

  useEffect(() => {
    if (!isFilterOpen) return undefined;

    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsFilterOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsFilterOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFilterOpen]);

  if (!enableLandscape && !enableBuilding && !enableApartments && !showPinControls) {
    return null;
  }

  const activeCategoryCount = visibleCategories
    ? availableCategories.filter((cat) => visibleCategories.has(cat)).length
    : availableCategories.length;
  const hasCategoryFilter =
    availableCategories.length > 0 && typeof onToggleCategory === 'function';

  return (
    <div
      ref={wrapperRef}
      className="pointer-events-none relative max-w-full"
    >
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
          ref={apartmentsButtonRef}
          type="button"
          data-apartments-trigger="true"
          onClick={onToggleCarousel}
          aria-pressed={isCarouselOpen}
          aria-label={isCarouselOpen ? 'Close apartments' : 'Open apartments'}
          title="Apartments"
          className={`glass-button shrink-0 whitespace-nowrap ${
            isCompactLandscape
              ? 'h-[44px] w-[44px] p-0'
              : '!min-w-0 gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-2 sm:px-3.5 sm:text-[13px]'
          } ${isCarouselOpen ? 'glass-button--active' : ''} ${
            highlightApartments
              ? 'ring-2 ring-white/85 shadow-[0_0_20px_rgba(255,255,255,0.45)]'
              : ''
          }`}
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

      {showPinControls && (
        <>
          <button
            type="button"
            onClick={onTogglePins}
            aria-pressed={pinsVisible}
            aria-label="Location Pins"
            title="Location Pins"
            className={`glass-button shrink-0 whitespace-nowrap ${
              isCompactLandscape
                ? 'h-[44px] w-[44px] p-0'
                : '!min-w-0 gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-2 sm:px-3 sm:text-[13px]'
            } ${pinsVisible ? 'glass-button--active' : ''}`}
          >
            <MapPin
              className={`shrink-0 text-white ${
                isCompactLandscape ? 'h-5 w-5' : 'h-3.5 w-3.5 sm:h-5 sm:w-5'
              }`}
              aria-hidden="true"
            />
            {!isCompactLandscape && <span className="hidden sm:inline">Pins</span>}
          </button>

          {pinsVisible && hasCategoryFilter && (
            <button
              type="button"
              onClick={() => setIsFilterOpen((prev) => !prev)}
              aria-expanded={isFilterOpen}
              aria-haspopup="dialog"
              aria-label="Filter location pin categories"
              title="Filter pin categories"
              className={`glass-button relative shrink-0 ${
                isCompactLandscape ? 'h-[44px] w-[44px] p-0' : '!min-w-[36px] px-2 py-2 sm:min-w-[44px]'
              } ${isFilterOpen ? 'glass-button--active' : ''}`}
            >
              <SlidersHorizontal
                className={`shrink-0 text-white ${
                  isCompactLandscape ? 'h-4 w-4' : 'h-3.5 w-3.5 sm:h-4 sm:w-4'
                }`}
                aria-hidden="true"
              />
              {activeCategoryCount < availableCategories.length && (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400"
                />
              )}
            </button>
          )}
        </>
      )}
    </nav>

    {showPinControls && pinsVisible && hasCategoryFilter && isFilterOpen && (
      <div
        role="dialog"
        aria-label="Location pin categories"
        className={`glass-surface pointer-events-auto absolute z-40 w-56 rounded-[18px] p-2.5 text-white shadow-[0_12px_32px_rgba(0,0,0,0.28)] ${
          isCompactLandscape
            ? 'left-full top-0 ml-2'
            : 'right-0 top-full mt-2'
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
            Location Categories
          </span>
          {typeof onResetCategories === 'function' && (
            <button
              type="button"
              onClick={onResetCategories}
              aria-label="Reset category filters"
              title="Show all categories"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-white/80 transition hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              All
            </button>
          )}
        </div>

        <div className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
          {availableCategories.map((category) => {
            const config = CATEGORY_CONFIG[category] ?? CATEGORY_CONFIG.general;
            const CategoryIcon = config.icon || MapPin;
            const isChecked = visibleCategories ? visibleCategories.has(category) : true;

            return (
              <button
                key={category}
                type="button"
                role="checkbox"
                aria-checked={isChecked}
                onClick={() => onToggleCategory(category)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${
                  isChecked
                    ? 'bg-white/15 text-white hover:bg-white/20'
                    : 'text-white/55 hover:bg-white/10 hover:text-white/80'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CategoryIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{config.label}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    isChecked
                      ? 'border-white/70 bg-white text-[#292B2E]'
                      : 'border-white/30 bg-transparent'
                  }`}
                >
                  {isChecked && <Check className="h-3 w-3 stroke-[2.5]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    )}
  </div>
  );
}
