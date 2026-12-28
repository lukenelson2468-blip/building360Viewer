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
      className="pointer-events-none relative min-w-0 max-w-full"
    >
      <nav
        aria-label="Primary viewer navigation"
        className={`glass-toolbar no-scrollbar pointer-events-auto ${
          isCompactLandscape
            ? 'flex-col'
            : 'max-w-full flex-row overflow-x-auto !gap-0.5 sm:!gap-1'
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
              : '!min-w-0 gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-1.5 sm:px-2.5 sm:text-xs lg:gap-2 lg:px-3.5 lg:text-[13px]'
          } ${isLandscape ? 'glass-button--active' : ''}`}
        >
          <Trees
            className={`shrink-0 text-current ${
              isCompactLandscape ? 'h-5 w-5' : 'h-3.5 w-3.5 sm:h-4 sm:w-4 lg:h-5 lg:w-5'
            }`}
            aria-hidden="true"
          />
          {!isCompactLandscape && <span>Landscape</span>}
        </button>
      )}

      {enableLandscape && enableBuilding && !isCompactLandscape && (
        <span aria-hidden="true" className="glass-divider hidden lg:block" />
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
              : '!min-w-0 gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-1.5 sm:px-2.5 sm:text-xs lg:gap-2 lg:px-3.5 lg:text-[13px]'
          } ${isBuilding ? 'glass-button--active' : ''}`}
        >
          <Building2
            className={`shrink-0 text-current ${
              isCompactLandscape ? 'h-5 w-5' : 'h-3.5 w-3.5 sm:h-4 sm:w-4 lg:h-5 lg:w-5'
            }`}
            aria-hidden="true"
          />
          {!isCompactLandscape && <span>Building</span>}
        </button>
      )}

      {(enableLandscape || enableBuilding) && enableApartments && !isCompactLandscape && (
        <span aria-hidden="true" className="glass-divider hidden lg:block" />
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
              : '!min-w-0 gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-1.5 sm:px-2.5 sm:text-xs lg:gap-2 lg:px-3.5 lg:text-[13px]'
          } ${isCarouselOpen ? 'glass-button--active' : ''} ${
            highlightApartments
              ? 'ring-2 ring-[var(--brand-gold)] shadow-[0_0_20px_rgba(200,164,109,0.42)]'
              : ''
          }`}
        >
          <LayoutGrid
            className={`shrink-0 text-current ${
              isCompactLandscape ? 'h-5 w-5' : 'h-3.5 w-3.5 sm:h-4 sm:w-4 lg:h-5 lg:w-5'
            }`}
            aria-hidden="true"
          />
          {!isCompactLandscape && <span>Apartments</span>}
        </button>
      )}

      {showPinControls && (
        <>
          {(enableLandscape || enableBuilding || enableApartments) && !isCompactLandscape && (
            <span aria-hidden="true" className="glass-divider hidden lg:block" />
          )}

          <button
            type="button"
            onClick={onTogglePins}
            aria-pressed={pinsVisible}
            aria-label="Location Pins"
            title="Location Pins"
            className={`glass-button shrink-0 whitespace-nowrap ${
              isCompactLandscape
                ? 'h-[44px] w-[44px] p-0'
                : '!min-w-[36px] gap-1 px-2 py-2 text-[11px] font-medium sm:min-w-[44px] sm:gap-1.5 sm:px-2.5 sm:text-xs lg:gap-2 lg:px-3.5 lg:text-[13px]'
            } ${pinsVisible ? 'glass-button--active' : ''}`}
          >
            <MapPin
              className={`shrink-0 text-current ${
                isCompactLandscape ? 'h-5 w-5' : 'h-3.5 w-3.5 sm:h-4 sm:w-4 lg:h-5 lg:w-5'
              }`}
              aria-hidden="true"
            />
            {!isCompactLandscape && <span className="hidden sm:inline">Pins</span>}
          </button>

          {pinsVisible && hasCategoryFilter && (
            <>
              {!isCompactLandscape && (
                <span aria-hidden="true" className="glass-divider hidden lg:block" />
              )}
              <button
                type="button"
                onClick={() => setIsFilterOpen((prev) => !prev)}
                aria-expanded={isFilterOpen}
                aria-haspopup="dialog"
                aria-label="Filter location pin categories"
                title="Filter pin categories"
                className={`glass-button relative shrink-0 ${
                  isCompactLandscape ? 'h-[44px] w-[44px] p-0' : '!min-w-[36px] px-2 py-2 sm:min-w-[40px] lg:min-w-[44px]'
                } ${isFilterOpen ? 'glass-button--active' : ''}`}
              >
                <SlidersHorizontal
                  className={`shrink-0 text-current ${
                    isCompactLandscape ? 'h-4 w-4' : 'h-3.5 w-3.5 sm:h-4 sm:w-4'
                  }`}
                  aria-hidden="true"
                />
                {activeCategoryCount < availableCategories.length && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--brand-gold)]"
                  />
                )}
              </button>
            </>
          )}
        </>
      )}
    </nav>

    {showPinControls && pinsVisible && hasCategoryFilter && isFilterOpen && (
      <div
        role="dialog"
        aria-label="Location pin categories"
        className={`glass-surface pointer-events-auto absolute z-40 w-56 rounded-[18px] p-2.5 text-[var(--brand-ivory)] shadow-[0_14px_36px_rgba(0,0,0,0.42)] ${
          isCompactLandscape
            ? 'left-full top-0 ml-2'
            : 'right-0 top-full mt-2'
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--brand-muted)]">
            Location Categories
          </span>
          {typeof onResetCategories === 'function' && (
            <button
              type="button"
              onClick={onResetCategories}
              aria-label="Reset category filters"
              title="Show all categories"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--brand-ivory)]/80 transition hover:bg-[var(--glass-hover)] hover:text-[var(--brand-gold)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)]"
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
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${
                  isChecked
                    ? 'border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-ivory)] hover:bg-[rgba(200,164,109,0.22)]'
                    : 'border-transparent text-[var(--brand-muted)] hover:bg-[var(--glass-hover)] hover:text-[var(--brand-ivory)]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CategoryIcon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isChecked ? 'text-[var(--brand-gold)]' : 'text-current'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{config.label}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    isChecked
                      ? 'border-[var(--brand-gold)] bg-[var(--brand-gold)] text-[var(--brand-charcoal)]'
                      : 'border-[var(--glass-border)] bg-transparent'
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
