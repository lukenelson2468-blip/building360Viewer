export function ApartmentCard({
  apartment,
  isSelected,
  onSelect,
  interactive = true,
  compact = false
}) {
  const isAvailable = apartment.status === 'Available';

  return (
    <button
      type="button"
      onClick={interactive ? () => onSelect(apartment.id) : undefined}
      disabled={!interactive}
      tabIndex={interactive ? 0 : -1}
      aria-pressed={interactive ? isSelected : undefined}
      aria-hidden={!interactive}
      className={`group flex h-full w-full flex-col border bg-[#FAFAF8] text-left transition-all duration-200 ${
        compact ? 'rounded-2xl p-2.5' : 'rounded-3xl p-3.5 sm:p-5'
      } ${interactive ? 'cursor-pointer' : 'pointer-events-none cursor-default'} ${
        isSelected && interactive
          ? 'border-[#292B2E] ring-2 ring-[#292B2E]/20 shadow-[0_20px_45px_rgba(0,0,0,0.2)]'
          : 'border-black/10 shadow-[0_14px_34px_rgba(0,0,0,0.14)] hover:border-black/20'
      }`}
    >
      <div className="flex shrink-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h3
            className={`truncate font-semibold tracking-tight text-[#292B2E] ${
              compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'
            }`}
          >
            {apartment.name}
          </h3>
          <p className={`text-neutral-500 ${compact ? 'text-[11px]' : 'mt-0.5 text-xs sm:text-sm'}`}>
            Area <span className="font-semibold text-[#292B2E]">{apartment.areaSqm} m²</span>
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-white font-medium text-[#292B2E] shadow-xs ring-1 ring-black/6 ${
            compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px] sm:text-xs'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${
              isAvailable ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {apartment.status}
        </span>
      </div>

      <div
        className={`flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-white ring-1 ring-black/5 ${
          compact ? 'mt-2 rounded-xl p-1.5' : 'mt-3 rounded-2xl p-2.5 sm:mt-4 sm:p-3'
        }`}
      >
        <img
          src={apartment.imageSrc}
          alt={`${apartment.name} floor plan`}
          loading="eager"
          decoding="async"
          draggable={false}
          className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    </button>
  );
}
