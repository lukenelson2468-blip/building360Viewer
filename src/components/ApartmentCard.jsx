import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

const AVAILABILITY_STYLES = {
  available: { label: 'Available', dotClass: 'bg-[#22C55E]' },
  reserved: { label: 'Reserved', dotClass: 'bg-[#FACC15]' },
  sold: { label: 'Sold', dotClass: 'bg-[#EF4444]' },
  unknown: { label: 'Unavailable', dotClass: 'bg-neutral-400' }
};

function formatAreaValue(area, areaMin, areaMax) {
  if (typeof areaMin === 'number' && typeof areaMax === 'number' && areaMin !== areaMax) {
    return `${areaMin.toLocaleString()}–${areaMax.toLocaleString()}`;
  }
  return typeof area === 'number' ? area.toLocaleString() : String(area ?? '');
}

export function ApartmentCard({
  apartment,
  isSelected,
  onSelect,
  interactive = true,
  compact = false
}) {
  const floorPlanUrl = apartment.media?.floorPlans?.[0]?.url;
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [floorPlanUrl]);

  const isTypeSummary =
    typeof apartment.availableCount === 'number' &&
    typeof apartment.totalCount === 'number';

  const availabilityInfo =
    AVAILABILITY_STYLES[apartment.availability] ?? AVAILABILITY_STYLES.unknown;

  let availabilityText = availabilityInfo.label;
  let availabilityDotClass = availabilityInfo.dotClass;

  if (isTypeSummary) {
    if (apartment.availableCount > 0) {
      availabilityText = `${apartment.availableCount} of ${apartment.totalCount} available`;
      availabilityDotClass = AVAILABILITY_STYLES.available.dotClass;
    } else if ((apartment.reservedCount ?? 0) > 0) {
      availabilityText = `${apartment.reservedCount} reserved · 0 available`;
      availabilityDotClass = AVAILABILITY_STYLES.reserved.dotClass;
    } else if ((apartment.soldCount ?? 0) > 0) {
      availabilityText = `Sold out (0 of ${apartment.totalCount})`;
      availabilityDotClass = AVAILABILITY_STYLES.sold.dotClass;
    } else {
      availabilityText = `0 of ${apartment.totalCount} available`;
      availabilityDotClass = AVAILABILITY_STYLES.unknown.dotClass;
    }
  }

  const areaUnitLabel = apartment.areaUnit === 'sqft' ? 'sq ft' : 'm²';
  const formattedArea = formatAreaValue(apartment.area, apartment.areaMin, apartment.areaMax);

  const floorLabel =
    isTypeSummary || apartment.floor === undefined || apartment.floor === null
      ? null
      : apartment.floor === 0
        ? 'Ground'
        : `Floor ${apartment.floor}`;

  const specsParts = [];
  if (floorLabel) specsParts.push(floorLabel);
  if (typeof apartment.bedrooms === 'number') {
    specsParts.push(`${apartment.bedrooms} ${apartment.bedrooms === 1 ? 'bedroom' : 'bedrooms'}`);
  }
  if (typeof apartment.bathrooms === 'number') {
    specsParts.push(
      `${apartment.bathrooms} ${apartment.bathrooms === 1 ? 'bathroom' : 'bathrooms'}`
    );
  }

  const features = Array.isArray(apartment.features) ? apartment.features : [];

  return (
    <button
      type="button"
      onClick={interactive ? () => onSelect(apartment.id) : undefined}
      disabled={!interactive}
      tabIndex={interactive ? 0 : -1}
      aria-pressed={interactive ? isSelected : undefined}
      aria-hidden={!interactive}
      className={`group flex h-full w-full flex-col border bg-[rgba(21,22,20,0.9)] text-left text-[var(--brand-ivory)] backdrop-blur-md transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${
        compact ? 'rounded-2xl p-2.5' : 'rounded-3xl p-3.5 sm:p-5'
      } ${interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none cursor-default'} ${
        isSelected && interactive
          ? 'border-[var(--brand-gold)] ring-1 ring-[rgba(200,164,109,0.45)] shadow-[0_20px_48px_rgba(0,0,0,0.52)]'
          : 'border-[var(--glass-border)] shadow-[0_14px_34px_rgba(0,0,0,0.4)] hover:border-[var(--brand-gold-border-strong)]'
      }`}
    >
      <div className="flex shrink-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h3
            className={`truncate font-semibold tracking-[0.03em] text-[var(--brand-ivory)] ${
              compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'
            }`}
          >
            {apartment.name}
          </h3>
          <p className={`text-[var(--brand-muted)] ${compact ? 'text-[11px]' : 'mt-0.5 text-xs sm:text-sm'}`}>
            <span className="font-semibold text-[var(--brand-ivory)]">
              {formattedArea} {areaUnitLabel}
            </span>
          </p>
          {specsParts.length > 0 && (
            <p
              className={`truncate text-[var(--brand-muted)] ${
                compact ? 'text-[10px]' : 'mt-0.5 text-[11px] sm:text-xs'
              }`}
            >
              {specsParts.join(' · ')}
            </p>
          )}
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[rgba(21,22,20,0.85)] font-medium text-[var(--brand-ivory)] ring-1 ring-[var(--glass-border)] ${
            compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px] sm:text-xs'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2 ${availabilityDotClass}`}
          />
          <span className="whitespace-nowrap">{availabilityText}</span>
        </span>
      </div>

      <div
        className={`flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-[#F8F8F5] ring-1 ring-[var(--glass-border)] ${
          compact ? 'mt-2 rounded-xl p-1.5' : 'mt-3 rounded-2xl p-2.5 sm:mt-4 sm:p-3'
        }`}
      >
        {floorPlanUrl && !imgError ? (
          <img
            src={floorPlanUrl}
            alt={`${apartment.name} floor plan`}
            loading="eager"
            decoding="async"
            draggable={false}
            onError={() => setImgError(true)}
            className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 p-3 text-center text-[#6E695F]">
            <ImageOff className="h-6 w-6" />
            <span className="text-[11px] font-medium">Floor plan unavailable</span>
          </div>
        )}
      </div>

      {!compact && features.length > 0 && (
        <div className="mt-2 flex shrink-0 flex-wrap gap-1 overflow-hidden">
          {features.slice(0, 3).map((feature) => (
            <span
              key={feature}
              className="rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] px-2 py-0.5 text-[10px] font-medium text-[var(--brand-ivory)]/85"
            >
              {feature}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}
