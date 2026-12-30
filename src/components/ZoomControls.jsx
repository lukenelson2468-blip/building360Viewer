import { Minus, Plus, RotateCcw } from 'lucide-react';
import { MAX_ZOOM, MIN_ZOOM } from '../utils/scrubberZoom';

/**
 * Compact frosted-glass zoom controls (Zoom Out, Reset Zoom, Zoom In)
 * consistent with the viewer's glass-toolbar aesthetic.
 */
export function ZoomControls({
  scale = MIN_ZOOM,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  disabled = false,
  compact = false,
  tourId = undefined,
  className = ''
}) {
  const isAtMin = scale <= MIN_ZOOM + 1e-3;
  const isAtMax = scale >= MAX_ZOOM - 1e-3;
  const zoomPercent = Math.round(scale * 100);

  const btnSizeClass = compact
    ? '!h-8 !min-h-[32px] !w-8 !min-w-[32px] p-0'
    : 'h-[44px] w-[44px] p-0';
  const resetSizeClass = compact
    ? '!h-8 !min-h-[32px] !min-w-[44px] px-1.5 text-[11px]'
    : 'h-[44px] min-w-[50px] px-2 text-xs';
  const iconClass = compact ? 'h-3.5 w-3.5 text-current' : 'h-4 w-4 text-current';
  const dividerClass = compact ? 'glass-divider !h-4' : 'glass-divider';

  return (
    <div
      role="group"
      aria-label="Zoom controls"
      data-no-scrub="true"
      data-no-sheet-drag="true"
      data-tour={tourId}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={`glass-toolbar pointer-events-auto ${
        compact ? '!rounded-[14px] !p-1 !gap-0.5' : ''
      } ${className}`}
    >
      <button
        type="button"
        onClick={onZoomOut}
        disabled={disabled || isAtMin}
        aria-label="Zoom out"
        title="Zoom out"
        className={`glass-button ${btnSizeClass}`}
      >
        <Minus className={iconClass} aria-hidden="true" />
      </button>

      <span aria-hidden="true" className={dividerClass} />

      <button
        type="button"
        onClick={onResetZoom}
        disabled={disabled || isAtMin}
        aria-label={`Reset zoom (${zoomPercent}%)`}
        title={isAtMin ? `Zoom ${zoomPercent}%` : `Reset zoom (${zoomPercent}% → 100%)`}
        className={`glass-button gap-1 font-semibold tabular-nums text-[var(--brand-ivory)] ${resetSizeClass}`}
      >
        {!isAtMin && (
          <RotateCcw className="h-3 w-3 shrink-0 text-[var(--brand-gold)]" aria-hidden="true" />
        )}
        <span>{zoomPercent}%</span>
      </button>

      <span aria-hidden="true" className={dividerClass} />

      <button
        type="button"
        onClick={onZoomIn}
        disabled={disabled || isAtMax}
        aria-label="Zoom in"
        title="Zoom in"
        className={`glass-button ${btnSizeClass}`}
      >
        <Plus className={iconClass} aria-hidden="true" />
      </button>
    </div>
  );
}
