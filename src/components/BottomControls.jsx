import { Compass, Maximize2, Minimize2, X } from 'lucide-react';

export function BottomControls({
  onResetNorth,
  isFullscreen,
  onToggleFullscreen,
  showOnboarding = false,
  onDismissOnboarding
}) {
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3 px-4 ${
        showOnboarding ? 'z-50' : 'z-30'
      }`}
    >
      {showOnboarding && (
        <div
          role="dialog"
          aria-label="Fullscreen onboarding prompt"
          className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-white/40 bg-white/95 py-1.5 pl-4 pr-2 text-xs font-medium text-[#292B2E] shadow-[0_8px_30px_rgba(0,0,0,0.22)] backdrop-blur-md sm:text-[13px]"
        >
          <span>Enter fullscreen for the best experience</span>
          <button
            type="button"
            onClick={onDismissOnboarding}
            className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold text-neutral-600 transition hover:bg-neutral-200 hover:text-[#292B2E]"
          >
            <span>Skip</span>
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      <div
        role="toolbar"
        aria-label="Viewer controls"
        className={`pointer-events-auto flex items-center gap-1.5 rounded-full border border-black/10 p-1.5 backdrop-blur-md transition-all duration-300 ${
          showOnboarding
            ? 'bg-white/25 shadow-none'
            : 'bg-white/90 shadow-[0_4px_20px_rgba(0,0,0,0.1)]'
        }`}
      >
        <button
          type="button"
          onClick={onResetNorth}
          disabled={showOnboarding}
          title="Reset North"
          aria-label="Reset North"
          className={`flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#292B2E] shadow-xs transition duration-150 ${
            showOnboarding
              ? 'pointer-events-none opacity-30 blur-[1.5px]'
              : 'hover:bg-black/5 active:scale-95'
          }`}
        >
          <Compass className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          aria-pressed={isFullscreen}
          className={`relative flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#292B2E] transition duration-200 hover:bg-neutral-50 active:scale-95 ${
            showOnboarding
              ? 'ring-4 ring-white/90 shadow-[0_0_28px_rgba(255,255,255,0.85)]'
              : 'shadow-xs hover:bg-black/5'
          }`}
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
}
