import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Floating frosted-glass onboarding tooltip dynamically anchored to the
 * Apartments navigation button across desktop, mobile portrait, and mobile landscape.
 */
export function ApartmentOnboardingHint({
  visible,
  targetRef,
  containerRef,
  isCompactLandscape = false
}) {
  const tooltipRef = useRef(null);
  const [rendered, setRendered] = useState(visible);
  const [shown, setShown] = useState(false);
  const [coords, setCoords] = useState(null);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      const rafId = requestAnimationFrame(() => {
        setShown(true);
      });
      return () => cancelAnimationFrame(rafId);
    }

    setShown(false);
    const timer = window.setTimeout(() => {
      setRendered(false);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [visible]);

  const measureAnchor = useCallback(() => {
    const targetEl = targetRef?.current;
    const containerEl = containerRef?.current;
    if (!targetEl || !containerEl) return;

    const tRect = targetEl.getBoundingClientRect();
    const cRect = containerEl.getBoundingClientRect();
    if (tRect.width === 0 || tRect.height === 0 || cRect.width === 0 || cRect.height === 0) {
      return;
    }

    const tipEl = tooltipRef.current;
    const tipW = tipEl?.offsetWidth || 210;
    const tipH = tipEl?.offsetHeight || 36;
    const gap = 12;

    const relLeft = tRect.left - cRect.left;
    const relRight = tRect.right - cRect.left;
    const relTop = tRect.top - cRect.top;
    const relBottom = tRect.bottom - cRect.top;
    const relCenterX = relLeft + tRect.width / 2;
    const relCenterY = relTop + tRect.height / 2;

    if (isCompactLandscape) {
      // Target is on the left vertical rail -> place tooltip to the right with left-pointing arrow
      const left = clamp(relRight + gap, 12, Math.max(12, cRect.width - tipW - 12));
      const top = clamp(relCenterY - tipH / 2, 12, Math.max(12, cRect.height - tipH - 12));
      const arrowTop = clamp(relCenterY - top, 12, Math.max(12, tipH - 12));
      setCoords({
        placement: 'right',
        left,
        top,
        arrowOffset: arrowTop
      });
    } else {
      // Target is in top horizontal bar -> place tooltip below with upward-pointing arrow
      const left = clamp(relCenterX - tipW / 2, 12, Math.max(12, cRect.width - tipW - 12));
      const top = clamp(relBottom + gap, 12, Math.max(12, cRect.height - tipH - 12));
      const arrowLeft = clamp(relCenterX - left, 16, Math.max(16, tipW - 16));
      setCoords({
        placement: 'bottom',
        left,
        top,
        arrowOffset: arrowLeft
      });
    }
  }, [targetRef, containerRef, isCompactLandscape]);

  useLayoutEffect(() => {
    if (!rendered) return undefined;

    measureAnchor();
    const rafId = requestAnimationFrame(measureAnchor);

    const containerEl = containerRef?.current;
    const targetEl = targetRef?.current;
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measureAnchor);
      if (containerEl) observer.observe(containerEl);
      if (targetEl) observer.observe(targetEl);
    }

    window.addEventListener('resize', measureAnchor, { passive: true });
    window.addEventListener('orientationchange', measureAnchor, { passive: true });
    document.addEventListener('fullscreenchange', measureAnchor);
    document.addEventListener('webkitfullscreenchange', measureAnchor);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', measureAnchor);
      window.removeEventListener('orientationchange', measureAnchor);
      document.removeEventListener('fullscreenchange', measureAnchor);
      document.removeEventListener('webkitfullscreenchange', measureAnchor);
    };
  }, [rendered, measureAnchor, containerRef, targetRef]);

  if (!rendered) return null;

  const isPositioned = Boolean(coords);
  const isRightPlacement = coords?.placement === 'right';

  return (
    <div
      ref={tooltipRef}
      role="status"
      aria-live="polite"
      data-apartment-onboarding-hint="true"
      aria-hidden={!shown}
      style={
        coords
          ? {
              left: `${coords.left}px`,
              top: `${coords.top}px`
            }
          : {
              left: '-9999px',
              top: '-9999px'
            }
      }
      className={`glass-surface pointer-events-none absolute z-40 whitespace-nowrap rounded-xl border border-[var(--glass-border)] bg-[var(--glass-background-elevated)] px-3 py-2 text-xs font-medium text-[var(--brand-ivory)] shadow-[0_12px_32px_rgba(0,0,0,0.42)] transition-[opacity,transform] duration-250 ease-out sm:text-[13px] ${
        shown && isPositioned
          ? 'translate-y-0 opacity-100'
          : isRightPlacement
            ? '-translate-x-1.5 opacity-0'
            : '-translate-y-1.5 opacity-0'
      }`}
    >
      {/* Pointer arrow aimed directly at the Apartments button */}
      {coords && (
        <span
          aria-hidden="true"
          style={
            isRightPlacement
              ? {
                  top: `${coords.arrowOffset}px`,
                  left: '-5px',
                  transform: 'translateY(-50%) rotate(45deg)'
                }
              : {
                  left: `${coords.arrowOffset}px`,
                  top: '-5px',
                  transform: 'translateX(-50%) rotate(45deg)'
                }
          }
          className={`absolute h-2.5 w-2.5 bg-[var(--glass-background-elevated)] ${
            isRightPlacement
              ? 'border-b border-l border-[var(--glass-border)]'
              : 'border-l border-t border-[var(--glass-border)]'
          }`}
        />
      )}

      <span>Click here to view apartments</span>
    </div>
  );
}
