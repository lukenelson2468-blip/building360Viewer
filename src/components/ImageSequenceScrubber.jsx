import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ImageOff, Loader2, MoveHorizontal } from 'lucide-react';
import {
  HIGH_SENSITIVITY_PX_PER_TURN,
  useSequencePreloader
} from '../lib/imageSequences';

/**
 * Reusable 120-frame horizontal drag/swipe image-sequence scrubber.
 * Keeps frame state completely independent from the landscape and 3D building viewers.
 */
export function ImageSequenceScrubber({
  sequenceKey,
  frames = [],
  initialFrameIndex = 0,
  onFrameIndexChange,
  sensitivityPxPerTurn = HIGH_SENSITIVITY_PX_PER_TURN,
  disabled = false,
  alt = 'Interactive 360 apartment view',
  promptLabel = 'Drag to rotate floor plan',
  className = ''
}) {
  const [angleDeg, setAngleDeg] = useState(() => {
    if (!frames.length) return 0;
    return ((initialFrameIndex % frames.length) / frames.length) * 360;
  });
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const dragStateRef = useRef({ active: false, pointerId: null, lastX: 0 });
  const imgRef = useRef(null);
  const prevSequenceKeyRef = useRef(sequenceKey);

  const frameCount = frames.length;
  const normalizedAngle = ((angleDeg % 360) + 360) % 360;
  const activeIndex =
    frameCount === 0
      ? -1
      : frameCount === 1
        ? 0
        : Math.round((normalizedAngle / 360) * frameCount) % frameCount;

  const activeFrame = activeIndex >= 0 ? frames[activeIndex] : null;
  const [displayedFrame, setDisplayedFrame] = useState(() =>
    activeFrame ? { sequenceKey, index: activeIndex, src: activeFrame.src } : null
  );

  // When sequenceKey changes (e.g. 2BHK -> 3BHK), clear any stale previous-type frame immediately
  useEffect(() => {
    if (prevSequenceKeyRef.current !== sequenceKey) {
      prevSequenceKeyRef.current = sequenceKey;
      const clampedIdx = frameCount > 0 ? Math.max(0, initialFrameIndex) % frameCount : 0;
      const nextAngle = frameCount > 0 ? (clampedIdx / frameCount) * 360 : 0;
      setAngleDeg(nextAngle);
      setLoadError(false);
      const nextFrame = frames[clampedIdx] ?? null;
      setDisplayedFrame(
        nextFrame ? { sequenceKey, index: clampedIdx, src: nextFrame.src } : null
      );
    }
  }, [sequenceKey, frameCount, initialFrameIndex, frames]);

  useEffect(() => {
    if (activeIndex >= 0) {
      onFrameIndexChange?.(activeIndex);
    }
  }, [activeIndex, onFrameIndexChange]);

  const preloadStats = useSequencePreloader(
    frames,
    Math.max(0, activeIndex),
    !disabled && frameCount > 0
  );

  // Synchronously commit cached images before paint to avoid visual lag
  useLayoutEffect(() => {
    const el = imgRef.current;
    if (activeFrame && el && el.complete && el.naturalWidth > 0) {
      setDisplayedFrame((prev) =>
        prev?.sequenceKey === sequenceKey &&
        prev?.src === activeFrame.src &&
        prev?.index === activeIndex
          ? prev
          : { sequenceKey, index: activeIndex, src: activeFrame.src }
      );
      setLoadError(false);
    }
  }, [sequenceKey, activeIndex, activeFrame]);

  useEffect(() => {
    return () => {
      dragStateRef.current = { active: false, pointerId: null, lastX: 0 };
    };
  }, []);

  const handlePointerDown = (e) => {
    if (disabled || frameCount <= 1) return;
    if (e.target.closest('button, a, input, textarea, select')) return;

    e.stopPropagation();

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX
    };
    setIsDragging(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events where pointer capture is unavailable
    }
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    e.stopPropagation();

    const deltaX = e.clientX - drag.lastX;
    drag.lastX = e.clientX;

    if (Math.abs(deltaX) > 0) {
      if (!hasInteracted && Math.abs(deltaX) >= 2) {
        setHasInteracted(true);
      }
      const deltaDegrees = (-deltaX / sensitivityPxPerTurn) * 360;
      setAngleDeg((prev) => prev + deltaDegrees);
    }
  };

  const endDrag = (e) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    dragStateRef.current = { active: false, pointerId: null, lastX: 0 };
    setIsDragging(false);
  };

  const currentSrc = activeFrame?.src ?? null;
  const matchingDisplayedSrc =
    displayedFrame?.sequenceKey === sequenceKey ? displayedFrame.src : null;
  const visibleSrc = matchingDisplayedSrc || currentSrc;

  return (
    <div
      role="region"
      aria-label="Interactive apartment 3D floor plan scrubber"
      data-sequence-key={sequenceKey}
      data-frame-index={activeIndex}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={`relative flex h-full w-full touch-none select-none items-center justify-center overflow-hidden bg-[#1A1B1E] ${
        disabled || frameCount <= 1
          ? 'cursor-default'
          : isDragging
            ? 'cursor-grabbing'
            : 'cursor-grab'
      } ${className}`}
    >
      {/* Active frame loader (updates cleanly while keeping last decoded frame of same sequence visible) */}
      {visibleSrc && !loadError ? (
        <>
          {matchingDisplayedSrc && (
            <img
              src={matchingDisplayedSrc}
              alt={alt}
              draggable={false}
              className="pointer-events-none h-full w-full select-none object-contain"
            />
          )}
          {currentSrc && currentSrc !== matchingDisplayedSrc && (
            <img
              ref={imgRef}
              src={currentSrc}
              alt=""
              aria-hidden="true"
              draggable={false}
              decoding="async"
              onLoad={() => {
                setDisplayedFrame({ sequenceKey, index: activeIndex, src: currentSrc });
                setLoadError(false);
              }}
              onError={() => {
                if (!matchingDisplayedSrc) {
                  setLoadError(true);
                }
              }}
              className="pointer-events-none absolute inset-0 h-full w-full opacity-0 object-contain"
            />
          )}
          {currentSrc && currentSrc === matchingDisplayedSrc && (
            <img
              ref={imgRef}
              src={currentSrc}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="hidden"
            />
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 p-6 text-center text-white/60">
          <ImageOff className="h-7 w-7" aria-hidden="true" />
          <p className="text-xs font-medium">Unable to load floor plan frame.</p>
        </div>
      )}

      {/* Drag-to-rotate instruction */}
      {!disabled && frameCount > 1 && !hasInteracted && preloadStats.isAnchorReady && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
          <div className="glass-surface flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-medium text-white shadow-lg sm:text-xs">
            <MoveHorizontal className="h-3.5 w-3.5 animate-pulse text-white" aria-hidden="true" />
            <span>{promptLabel}</span>
          </div>
        </div>
      )}

      {/* Subtle progressive loading indicator */}
      {frameCount > 0 && !preloadStats.isAnchorReady && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/35 backdrop-blur-[2px]">
          <div className="glass-surface flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-white">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" aria-hidden="true" />
            <span>Loading 3D view…</span>
          </div>
        </div>
      )}

      {frameCount > 1 &&
        preloadStats.isAnchorReady &&
        preloadStats.loadedCount + preloadStats.failedCount < preloadStats.totalCount && (
          <div
            aria-live="polite"
            className="glass-surface pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium text-white/85"
          >
            <Loader2 className="h-3 w-3 animate-spin text-amber-400" aria-hidden="true" />
            <span>
              {Math.round(
                ((preloadStats.loadedCount + preloadStats.failedCount) /
                  Math.max(1, preloadStats.totalCount)) *
                  100
              )}
              %
            </span>
          </div>
        )}
    </div>
  );
}
