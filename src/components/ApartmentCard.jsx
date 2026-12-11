export function ApartmentCard({ apartment, isSelected, onSelect, interactive = true }) {
  const isAvailable = apartment.status === 'Available';

  return (
    <button
      type="button"
      onClick={interactive ? () => onSelect(apartment.id) : undefined}
      disabled={!interactive}
      tabIndex={interactive ? 0 : -1}
      aria-pressed={interactive ? isSelected : undefined}
      aria-hidden={!interactive}
      className={`group w-full rounded-3xl border bg-[#FAFAF8] p-4 text-left transition-all duration-200 sm:p-5 ${
        interactive ? 'cursor-pointer' : 'pointer-events-none cursor-default'
      } ${
        isSelected && interactive
          ? 'border-[#292B2E] ring-2 ring-[#292B2E]/20 shadow-[0_20px_45px_rgba(0,0,0,0.2)]'
          : 'border-black/10 shadow-[0_14px_34px_rgba(0,0,0,0.14)] hover:border-black/20'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold tracking-tight text-[#292B2E] sm:text-lg">
            {apartment.name}
          </h3>
          <p className="mt-0.5 text-xs text-neutral-500 sm:text-sm">
            Area <span className="font-semibold text-[#292B2E]">{apartment.areaSqm} m²</span>
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#292B2E] shadow-xs ring-1 ring-black/6 sm:text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              isAvailable ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {apartment.status}
        </span>
      </div>

      <div className="mt-3.5 flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-white p-3 ring-1 ring-black/5 sm:mt-4 sm:h-60">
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
