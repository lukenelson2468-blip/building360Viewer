import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ImageOff, Loader2, MoveHorizontal } from 'lucide-react';
import { useScrubberZoom } from '../hooks/useScrubberZoom';
import {
  HIGH_SENSITIVITY_PX_PER_TURN,
  useSequencePreloader
} from '../lib/imageSequences';
import { DEFAULT_ZOOM_STATE } from '../utils/scrubberZoom';
import { ApartmentFeaturePins } from './ApartmentFeaturePins';
import { ZoomControls } from './ZoomControls';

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
  className = '',
  zoomState,
  onZoomChange,
  featureDataset = null,
  showFeatures = false,
  selectedFeatureId = null,
  onSelectFeature,
  onOpenPanorama,
  onUserScrub,
  hidePrompt = false
}) {
  const [angleDeg, setAngleDeg] = useState(() => {
    if (!frames.length) return 0;
    return ((initialFrameIndex % frames.length) / frames.length) * 360;
  });
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [internalZoom, setInternalZoom] = useState(DEFAULT_ZOOM_STATE);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [imageDims, setImageDims] = useState({ width: 0, height: 0 });

  const containerRef = useRef(null);
  const measureRafRef = useRef(null);
  const dragStateRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    captured: false,
    startedOnPin: false
  });
  const imgRef = useRef(null);
  const prevSequenceKeyRef = useRef(sequenceKey);

  const isControlledZoom = zoomState !== undefined;
  const resolvedZoom = isControlledZoom ? zoomState : internalZoom;
  const resolvedScaleRef = useRef(resolvedZoom?.scale ?? 1);
  resolvedScaleRef.current = resolvedZoom?.scale ?? 1;

  const handleZoomChange = useCallback(
    (nextZoom) => {
      if (Math.abs((nextZoom?.scale ?? 1) - resolvedScaleRef.current) > 1e-4) {
        onSelectFeature?.(null);
      }
      if (onZoomChange) {
        onZoomChange(nextZoom);
      } else {
        setInternalZoom(nextZoom);
      }
    },
    [onZoomChange, onSelectFeature]
  );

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

  const updateBounds = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setContainerSize((prev) => {
      if (Math.abs(prev.width - rect.width) < 0.5 && Math.abs(prev.height - rect.height) < 0.5) {
        return prev;
      }
      return { width: rect.width, height: rect.height };
    });
  }, []);

  const scheduleBoundsMeasure = useCallback(() => {
    if (measureRafRef.current) {
      cancelAnimationFrame(measureRafRef.current);
    }
    measureRafRef.current = requestAnimationFrame(() => {
      measureRafRef.current = null;
      updateBounds();
    });
  }, [updateBounds]);

  useEffect(() => {
    updateBounds();
    const el = containerRef.current;
    let observer = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(scheduleBoundsMeasure);
      observer.observe(el);
    }

    window.addEventListener('resize', scheduleBoundsMeasure, { passive: true });
    window.addEventListener('orientationchange', scheduleBoundsMeasure, { passive: true });
    document.addEventListener('fullscreenchange', scheduleBoundsMeasure);
    document.addEventListener('webkitfullscreenchange', scheduleBoundsMeasure);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', scheduleBoundsMeasure);
      window.removeEventListener('orientationchange', scheduleBoundsMeasure);
      document.removeEventListener('fullscreenchange', scheduleBoundsMeasure);
      document.removeEventListener('webkitfullscreenchange', scheduleBoundsMeasure);
      if (measureRafRef.current) {
        cancelAnimationFrame(measureRafRef.current);
        measureRafRef.current = null;
      }
    };
  }, [updateBounds, scheduleBoundsMeasure]);

  const zoomCtrl = useScrubberZoom({
    zoomState: resolvedZoom,
    onZoomChange: handleZoomChange,
    containerRef,
    containerSize,
    imageDimensions: imageDims,
    disabled: disabled || frameCount === 0
  });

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
      setImageDims((prev) =>
        prev.width === el.naturalWidth && prev.height === el.naturalHeight
          ? prev
          : { width: el.naturalWidth, height: el.naturalHeight }
      );
      setLoadError(false);
    }
  }, [sequenceKey, activeIndex, activeFrame]);

  useEffect(() => {
    return () => {
      dragStateRef.current = {
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        lastX: 0,
        captured: false,
        startedOnPin: false
      };
    };
  }, []);

  const handlePointerDown = (e) => {
    if (disabled || frameCount === 0) return;

    const startedOnPin = Boolean(e.target.closest('[data-feature-pin-trigger="true"]'));
    const blockedTarget = e.target.closest(
      'button, a, input, textarea, select, [data-no-scrub="true"]'
    );
    if (!startedOnPin && blockedTarget && e.currentTarget.contains(blockedTarget)) {
      return;
    }

    e.stopPropagation();

    const pinchResult = zoomCtrl.handlePinchPointerDown(e);
    if (pinchResult.startedPinch) {
      if (selectedFeatureId) {
        onSelectFeature?.(null);
      }
      dragStateRef.current = {
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        lastX: 0,
        captured: false,
        startedOnPin: false
      };
      setIsDragging(false);
    }
    if (pinchResult.consumed) return;
    if (frameCount <= 1) return;

    if (!startedOnPin && selectedFeatureId) {
      onSelectFeature?.(null);
    }

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      captured: false,
      startedOnPin
    };

    if (!startedOnPin) {
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragStateRef.current.captured = true;
      } catch {
        // Ignore synthetic events where pointer capture is unavailable
      }
    }
  };

  const handlePointerMove = (e) => {
    const pinchResult = zoomCtrl.handlePinchPointerMove(e);
    if (pinchResult.consumed) return;

    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    e.stopPropagation();

    if (drag.startedOnPin && !drag.captured) {
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (dist <= 6) {
        return;
      }
      if (selectedFeatureId) {
        onSelectFeature?.(null);
      }
      setIsDragging(true);
      drag.lastX = e.clientX;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.captured = true;
      } catch {
        // Ignore synthetic events
      }
    }

    const deltaX = e.clientX - drag.lastX;
    drag.lastX = e.clientX;

    if (Math.abs(deltaX) > 0) {
      if (selectedFeatureId) {
        onSelectFeature?.(null);
      }
      if (Math.abs(deltaX) >= 2) {
        if (!hasInteracted) {
          setHasInteracted(true);
        }
        onUserScrub?.();
      }
      const deltaDegrees = (-deltaX / sensitivityPxPerTurn) * 360;
      setAngleDeg((prev) => prev + deltaDegrees);
    }
  };

  const endDrag = (e) => {
    zoomCtrl.handlePinchPointerUp(e);

    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    e.stopPropagation();
    try {
      if (drag.captured && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    dragStateRef.current = {
      active: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      lastX: 0,
      captured: false,
      startedOnPin: false
    };
    setIsDragging(false);
  };

  const currentSrc = activeFrame?.src ?? null;
  const matchingDisplayedSrc =
    displayedFrame?.sequenceKey === sequenceKey ? displayedFrame.src : null;
  const visibleSrc = matchingDisplayedSrc || currentSrc;

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Interactive apartment 3D floor plan scrubber"
      data-sequence-key={sequenceKey}
      data-frame-index={activeIndex}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={`relative flex h-full w-full touch-none select-none items-center justify-center overflow-hidden bg-[var(--brand-charcoal)] ${
        disabled || frameCount <= 1
          ? 'cursor-default'
          : isDragging
            ? 'cursor-grabbing'
            : 'cursor-grab'
      } ${className}`}
    >
      {/* Persistent zoom viewport shared by all frames in this sequence */}
      {visibleSrc && !loadError ? (
        <div
          data-zoom-stage={sequenceKey}
          data-zoom-scale={zoomCtrl.scale}
          style={{
            transform: `translate3d(${zoomCtrl.offsetX}px, ${zoomCtrl.offsetY}px, 0) scale(${zoomCtrl.scale})`,
            transformOrigin: 'center center'
          }}
          className="pointer-events-none relative flex h-full w-full items-center justify-center will-change-transform"
        >
          {matchingDisplayedSrc && (
            <img
              src={matchingDisplayedSrc}
              alt={alt}
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                if (el.naturalWidth > 0) {
                  setImageDims((prev) =>
                    prev.width === el.naturalWidth && prev.height === el.naturalHeight
                      ? prev
                      : { width: el.naturalWidth, height: el.naturalHeight }
                  );
                }
              }}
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
              onLoad={(e) => {
                const el = e.currentTarget;
                setDisplayedFrame({ sequenceKey, index: activeIndex, src: currentSrc });
                if (el.naturalWidth > 0) {
                  setImageDims((prev) =>
                    prev.width === el.naturalWidth && prev.height === el.naturalHeight
                      ? prev
                      : { width: el.naturalWidth, height: el.naturalHeight }
                  );
                }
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
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 p-6 text-center text-[var(--brand-muted)]">
          <ImageOff className="h-7 w-7" aria-hidden="true" />
          <p className="text-xs font-medium">Unable to load floor plan frame.</p>
        </div>
      )}

      {/* Frame-synchronized, zoom-compatible apartment feature pins */}
      {!disabled && !loadError && featureDataset && (
        <ApartmentFeaturePins
          dataset={featureDataset}
          frameIndex={
            displayedFrame?.sequenceKey === sequenceKey
              ? displayedFrame.index
              : activeIndex
          }
          visible={showFeatures}
          selectedFeatureId={selectedFeatureId}
          onSelectFeature={onSelectFeature}
          onOpenPanorama={onOpenPanorama}
          containerSize={containerSize}
          imageDimensions={imageDims}
          zoomState={zoomCtrl.zoom}
        />
      )}

      {/* Compact frosted-glass zoom controls */}
      {!disabled && frameCount > 0 && !loadError && (
        <div className="pointer-events-none absolute right-2.5 top-2.5 z-20">
          <ZoomControls
            compact
            scale={zoomCtrl.scale}
            onZoomIn={zoomCtrl.zoomIn}
            onZoomOut={zoomCtrl.zoomOut}
            onResetZoom={zoomCtrl.resetZoom}
          />
        </div>
      )}

      {/* Drag-to-rotate instruction */}
      {!hidePrompt && !disabled && frameCount > 1 && !hasInteracted && preloadStats.isAnchorReady && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
          <div className="glass-surface flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-medium text-[var(--brand-ivory)] shadow-lg sm:text-xs">
            <MoveHorizontal className="h-3.5 w-3.5 animate-pulse text-[var(--brand-gold)]" aria-hidden="true" />
            <span>{promptLabel}</span>
          </div>
        </div>
      )}

      {/* Subtle progressive loading indicator */}
      {frameCount > 0 && !preloadStats.isAnchorReady && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[rgba(21,22,20,0.55)] backdrop-blur-[2px]">
          <div className="glass-surface flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--brand-ivory)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--brand-gold)]" aria-hidden="true" />
            <span>Loading 3D view…</span>
          </div>
        </div>
      )}

      {frameCount > 1 &&
        preloadStats.isAnchorReady &&
        preloadStats.loadedCount + preloadStats.failedCount < preloadStats.totalCount && (
          <div
            aria-live="polite"
            className="glass-surface pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium text-[var(--brand-ivory)]/90"
          >
            <Loader2 className="h-3 w-3 animate-spin text-[var(--brand-gold)]" aria-hidden="true" />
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
