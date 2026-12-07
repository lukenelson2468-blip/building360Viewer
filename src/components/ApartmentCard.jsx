export function ApartmentCard({ apartment, isSelected, onSelect }) {
  const isAvailable = apartment.status === 'Available';

  return (
    <button
      type="button"
      onClick={() => onSelect(apartment.id)}
      aria-pressed={isSelected}
      className={`group w-full rounded-2xl border bg-white p-4 text-left transition-all duration-200 ${
        isSelected
          ? 'border-[#292B2E] ring-2 ring-[#292B2E]/15 shadow-md'
          : 'border-black/8 shadow-[0_1px_4px_rgba(0,0,0,0.04)] hover:border-black/20 hover:shadow-md'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#292B2E]">{apartment.name}</h3>
          <p className="mt-0.5 text-xs text-neutral-500">
            Area <span className="font-semibold text-[#292B2E]">{apartment.areaSqm} m²</span>
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-[#292B2E]">
          <span
            className={`h-2 w-2 rounded-full ${
              isAvailable ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          {apartment.status}
        </span>
      </div>

      <div className="mt-3 flex h-44 w-full items-center justify-center overflow-hidden rounded-xl bg-[#FAFAF9] p-2">
        <img
          src={apartment.imageSrc}
          alt={`${apartment.name} floor plan`}
          loading="lazy"
          decoding="async"
          className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    </button>
  );
}
