import { Compass, Maximize2, Minimize2, RotateCw, X } from 'lucide-react';
import { ZoomControls } from './ZoomControls';

export function BottomControls({
  onResetNorth,
  isFullscreen,
  onToggleFullscreen,
  enableFullscreen = true,
  showOnboarding = false,
  onDismissOnboarding,
  showRotateHint = false,
  onDismissRotateHint,
  compactHeight = false,
  hidden = false,
  bottomOffsetPx = null,
  alignEnd = false,
  showZoomControls = false,
  zoomScale = 1,
  onZoomIn,
  onZoomOut,
  onResetZoom
}) {
  const dynamicStyle =
    typeof bottomOffsetPx === 'number'
      ? { bottom: `calc(${bottomOffsetPx}px + env(safe-area-inset-bottom, 0px))` }
      : undefined;

  return (
    <div
      style={dynamicStyle}
      aria-hidden={hidden}
      className={`pointer-events-none absolute inset-x-0 flex flex-col gap-2.5 px-3 transition-[bottom,opacity] duration-200 sm:px-4 ${
        alignEnd ? 'items-end' : 'items-center'
      } ${
        typeof bottomOffsetPx === 'number'
          ? ''
          : compactHeight
            ? 'bottom-[max(0.625rem,env(safe-area-inset-bottom))]'
            : 'bottom-[max(1rem,env(safe-area-inset-bottom))]'
      } ${showOnboarding ? 'z-50' : 'z-30'} ${hidden ? 'opacity-0' : 'opacity-100'}`}
    >
      {showOnboarding && (
        <div
          role="dialog"
          aria-label="Fullscreen onboarding prompt"
          className="glass-surface pointer-events-auto flex items-center gap-2.5 rounded-full py-1.5 pl-4 pr-2 text-xs font-medium text-[var(--brand-ivory)] shadow-[0_12px_36px_rgba(0,0,0,0.42)] sm:text-[13px]"
        >
          <span>Enter fullscreen for the best experience</span>
          <button
            type="button"
            onClick={onDismissOnboarding}
            aria-label="Skip fullscreen prompt"
            title="Skip"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] px-3 py-1 text-[11px] font-semibold text-[var(--brand-ivory)] transition duration-150 hover:border-[var(--brand-gold-border-strong)] hover:bg-[rgba(200,164,109,0.24)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)]"
          >
            <span>Skip</span>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {!showOnboarding && showRotateHint && (
        <div
          role="status"
          aria-live="polite"
          className="glass-surface pointer-events-auto flex items-center gap-2 rounded-full py-1.5 pl-3.5 pr-2 text-xs font-medium text-[var(--brand-ivory)]"
        >
          <RotateCw className="h-4 w-4 shrink-0 text-[var(--brand-gold)]" aria-hidden="true" />
          <span>Rotate your device to landscape</span>
          <button
            type="button"
            onClick={onDismissRotateHint}
            aria-label="Dismiss rotation hint"
            title="Dismiss"
            className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-ivory)] transition duration-150 hover:bg-[rgba(200,164,109,0.24)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <div
          role="toolbar"
          aria-label="Viewer controls"
          className={`glass-toolbar ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}
        >
          <button
            type="button"
            onClick={onResetNorth}
            disabled={showOnboarding}
            title="Reset North"
            aria-label="Reset North"
            className={`glass-button h-[44px] w-[44px] p-0 ${
              showOnboarding ? 'opacity-30 blur-[1px]' : ''
            }`}
          >
            <Compass className="h-5 w-5 text-current" aria-hidden="true" />
          </button>

          {enableFullscreen && (
            <>
              <span aria-hidden="true" className="glass-divider" />
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                aria-pressed={isFullscreen}
                className={`glass-button h-[44px] w-[44px] p-0 ${
                  showOnboarding
                    ? 'glass-button--active ring-2 ring-[var(--brand-gold)] shadow-[0_0_24px_rgba(200,164,109,0.45)]'
                    : ''
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-5 w-5 text-current" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-5 w-5 text-current" aria-hidden="true" />
                )}
              </button>
            </>
          )}
        </div>

        {showZoomControls && (
          <ZoomControls
            scale={zoomScale}
            onZoomIn={onZoomIn}
            onZoomOut={onZoomOut}
            onResetZoom={onResetZoom}
            disabled={showOnboarding || hidden}
            compact={compactHeight}
            tourId="zoom-controls"
            className={`${hidden ? '!pointer-events-none' : ''} ${
              showOnboarding ? 'opacity-30 blur-[1px]' : ''
            }`}
          />
        )}
      </div>
    </div>
  );
}
