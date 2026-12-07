export function CompassOverlay({ angle = 0, onResetNorth }) {
  const normalized = ((angle % 360) + 360) % 360;
  const displayAngle = Math.round(normalized) % 360;

  return (
    <button
      type="button"
      onClick={onResetNorth}
      title={`Compass (${displayAngle}°) — click to reset North`}
      aria-label={`Compass heading ${displayAngle} degrees, reset North`}
      className="pointer-events-auto relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white/95 text-[#292B2E] shadow-[0_4px_16px_rgba(0,0,0,0.1)] backdrop-blur-md transition hover:scale-105 active:scale-95 sm:h-11 sm:w-11"
    >
      <span className="text-xs font-bold tracking-tight text-[#292B2E]">N</span>
      <span
        className="pointer-events-none absolute inset-0"
        style={{ transform: `rotate(${normalized}deg)` }}
      >
        <span className="absolute left-1/2 top-0.5 h-0 w-0 -translate-x-1/2 border-x-[4px] border-b-[6px] border-x-transparent border-b-[#292B2E]" />
      </span>
    </button>
  );
}
