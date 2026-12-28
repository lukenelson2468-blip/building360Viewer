import { useEffect, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';

const FADE_OUT_MS = 280;

/**
 * Landscape "Drag to view in 3D" frosted-glass instruction popup with a subtle
 * radial spotlight overlay. Completely pointer-events-none so users can drag,
 * swipe, zoom, or click location pins directly through it.
 */
export function DragPrompt({ visible = true }) {
  const { images, hasInteracted } = useBuilding();
  const shouldShow = visible && images.length > 0 && !hasInteracted;

  const [isMounted, setIsMounted] = useState(shouldShow);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (shouldShow) {
      setIsMounted(true);
      let raf2 = null;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsActive(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2 !== null) cancelAnimationFrame(raf2);
      };
    }

    setIsActive(false);
    const timer = window.setTimeout(() => {
      setIsMounted(false);
    }, FADE_OUT_MS);
    return () => window.clearTimeout(timer);
  }, [shouldShow]);

  if (!isMounted) {
    return null;
  }

  return (
    <>
      {/* Subtle radial spotlight darkening the outer scene while keeping the center bright */}
      <div
        aria-hidden="true"
        data-drag-prompt-spotlight="true"
        className={`drag-prompt-spotlight pointer-events-none absolute inset-0 z-[15] transition-opacity duration-[260ms] ease-out motion-reduce:transition-none ${
          isActive ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Centered frosted-glass instruction card positioned above dimmed location pins */}
      <div
        role="status"
        aria-live="polite"
        aria-hidden={!isActive}
        data-drag-prompt="true"
        className="pointer-events-none absolute inset-0 z-[25] flex items-center justify-center px-4 py-14"
      >
        <div
          className={`drag-prompt-card flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium tracking-[0.02em] text-[var(--brand-ivory)] transition-[opacity,transform] duration-[260ms] ease-out motion-reduce:transition-none sm:gap-3 sm:px-5 sm:py-3 sm:text-[14px] ${
            isActive ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
          }`}
        >
          <MoveHorizontal
            className="drag-arrow-glide h-4 w-4 shrink-0 text-[var(--brand-gold)] sm:h-[18px] sm:w-[18px]"
            aria-hidden="true"
          />
          <span className="whitespace-nowrap">Drag to view in 3D</span>
        </div>
      </div>
    </>
  );
}
