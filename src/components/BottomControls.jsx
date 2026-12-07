import { Compass, Maximize2, Minimize2 } from 'lucide-react';

export function BottomControls({ onResetNorth, isFullscreen, onToggleFullscreen }) {
  return (
    <div
      role="toolbar"
      aria-label="Viewer controls"
      className="pointer-events-auto absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-black/10 bg-white/90 p-1.5 shadow-[0_4px_20px_rgba(0,0,0,0.1)] backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onResetNorth}
        title="Reset North"
        aria-label="Reset North"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#292B2E] shadow-xs transition duration-150 hover:bg-black/5 active:scale-95"
      >
        <Compass className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onToggleFullscreen}
        title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        aria-pressed={isFullscreen}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#292B2E] shadow-xs transition duration-150 hover:bg-black/5 active:scale-95"
      >
        {isFullscreen ? (
          <Minimize2 className="h-4 w-4" />
        ) : (
          <Maximize2 className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}
