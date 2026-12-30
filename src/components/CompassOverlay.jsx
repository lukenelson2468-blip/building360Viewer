export function CompassOverlay({ angle = 0, onResetNorth }) {
  const normalized = ((angle % 360) + 360) % 360;
  const displayAngle = Math.round(normalized) % 360;

  return (
    <div className="glass-toolbar pointer-events-auto shrink-0 !p-1 sm:!p-[5px]">
      <button
        type="button"
        onClick={onResetNorth}
        title={`Compass (${displayAngle}°) — Reset North`}
        aria-label={`Compass heading ${displayAngle} degrees, reset North`}
        className="glass-button group relative h-[40px] !min-h-[40px] w-[40px] !min-w-[40px] p-0 sm:h-[44px] sm:!min-h-[44px] sm:w-[44px] sm:!min-w-[44px]"
      >
        <span className="text-sm font-semibold tracking-tight text-[var(--brand-ivory)] transition-colors group-hover:text-[var(--brand-gold)]">
          N
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ transform: `rotate(${normalized}deg)` }}
        >
          <span className="absolute left-1/2 top-1 h-0 w-0 -translate-x-1/2 border-x-[4px] border-b-[6px] border-x-transparent border-b-[var(--brand-ivory)] transition-colors group-hover:border-b-[var(--brand-gold)]" />
        </span>
      </button>
    </div>
  );
}
