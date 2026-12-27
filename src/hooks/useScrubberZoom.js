import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ZOOM_STATE,
  MAX_ZOOM,
  MIN_ZOOM,
  ZOOM_STEP,
  clampZoomState,
  computeZoomAroundPoint,
  roundZoomScale
} from '../utils/scrubberZoom';

/**
 * Shared zoom controller hook for image-sequence scrubbers.
 * Handles mouse wheel zoom, two-finger pinch-to-zoom, button zoom/reset,
 * and automatic viewport edge clamping without reloading image frames.
 */
export function useScrubberZoom({
  zoomState = DEFAULT_ZOOM_STATE,
  onZoomChange,
  containerRef,
  containerSize,
  imageDimensions,
  disabled = false
}) {
  const [isPinching, setIsPinching] = useState(false);

  const clampedZoom = useMemo(
    () => clampZoomState(zoomState, containerSize, imageDimensions),
    [zoomState, containerSize?.width, containerSize?.height, imageDimensions?.width, imageDimensions?.height]
  );

  const latestRef = useRef({
    zoom: clampedZoom,
    containerSize,
    imageDimensions,
    disabled,
    onZoomChange
  });
  latestRef.current = {
    zoom: clampedZoom,
    containerSize,
    imageDimensions,
    disabled,
    onZoomChange
  };

  // Multi-touch pointer tracking for pinch-to-zoom
  const activePointersRef = useRef(new Map());
  const pinchStateRef = useRef({
    active: false,
    pointerIds: [null, null],
    startDist: 0,
    startZoom: DEFAULT_ZOOM_STATE,
    startMidX: 0,
    startMidY: 0,
    suppressScrubUntilAllLifted: false
  });

  // Sync clamped offsets back when container resizes (e.g. fullscreen / orientation change)
  useEffect(() => {
    if (!onZoomChange) return;
    const rawScale = zoomState?.scale ?? MIN_ZOOM;
    const rawX = zoomState?.offsetX ?? 0;
    const rawY = zoomState?.offsetY ?? 0;
    if (
      Math.abs(clampedZoom.scale - rawScale) > 1e-4 ||
      Math.abs(clampedZoom.offsetX - rawX) > 0.5 ||
      Math.abs(clampedZoom.offsetY - rawY) > 0.5
    ) {
      onZoomChange(clampedZoom);
    }
  }, [clampedZoom, zoomState, onZoomChange]);

  const commitZoom = useCallback((nextZoom) => {
    const { onZoomChange: update } = latestRef.current;
    if (!update) return;
    update(nextZoom);
  }, []);

  const zoomByStep = useCallback(
    (delta) => {
      const { zoom, containerSize: cSize, imageDimensions: imgDims, disabled: isOff } =
        latestRef.current;
      if (isOff) return;
      const targetScale = roundZoomScale(Math.round((zoom.scale + delta) * 10) / 10);
      const next = computeZoomAroundPoint(zoom, targetScale, cSize, imgDims, null);
      commitZoom(next);
    },
    [commitZoom]
  );

  const zoomIn = useCallback(() => zoomByStep(ZOOM_STEP), [zoomByStep]);
  const zoomOut = useCallback(() => zoomByStep(-ZOOM_STEP), [zoomByStep]);

  const resetZoom = useCallback(() => {
    if (latestRef.current.disabled) return;
    commitZoom(DEFAULT_ZOOM_STATE);
  }, [commitZoom]);

  // Attach non-passive wheel & multi-touch touchmove listeners strictly to the scrubber container
  useEffect(() => {
    const el = containerRef?.current;
    if (!el || disabled) return undefined;

    const handleWheel = (e) => {
      const { zoom, containerSize: cSize, imageDimensions: imgDims, disabled: isOff } =
        latestRef.current;
      if (isOff) return;
      const noScrubTarget =
        e.target instanceof Element ? e.target.closest('[data-no-scrub="true"]') : null;
      if (noScrubTarget && el.contains(noScrubTarget)) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const rect = el.getBoundingClientRect();
      const focalPoint = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };

      let targetScale;
      if (e.ctrlKey) {
        // Trackpad pinch gesture
        targetScale = roundZoomScale(zoom.scale - e.deltaY * 0.005);
      } else {
        const direction = e.deltaY < 0 ? 1 : -1;
        targetScale = roundZoomScale(
          Math.round((zoom.scale + direction * ZOOM_STEP) * 10) / 10
        );
      }

      if (Math.abs(targetScale - zoom.scale) < 1e-4) return;
      const next = computeZoomAroundPoint(zoom, targetScale, cSize, imgDims, focalPoint);
      commitZoom(next);
    };

    const handleTouchMove = (e) => {
      if (e.touches && e.touches.length >= 2) {
        e.preventDefault();
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchmove', handleTouchMove);
    };
  }, [containerRef, disabled, commitZoom]);

  // Cleanup active pointers on disable or unmount
  useEffect(() => {
    return () => {
      activePointersRef.current.clear();
      pinchStateRef.current.active = false;
      pinchStateRef.current.suppressScrubUntilAllLifted = false;
    };
  }, []);

  const handlePinchPointerDown = useCallback((e) => {
    if (latestRef.current.disabled) return { consumed: false, startedPinch: false };
    if (e.pointerType !== 'touch') {
      return { consumed: false, startedPinch: false };
    }

    const pointers = activePointersRef.current;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size >= 2) {
      const entries = Array.from(pointers.entries()).slice(0, 2);
      const [idA, pA] = entries[0];
      const [idB, pB] = entries[1];
      const dist = Math.hypot(pB.x - pA.x, pB.y - pA.y);
      const el = containerRef?.current;
      const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0 };

      pinchStateRef.current = {
        active: true,
        pointerIds: [idA, idB],
        startDist: Math.max(10, dist),
        startZoom: latestRef.current.zoom,
        startMidX: (pA.x + pB.x) / 2 - rect.left,
        startMidY: (pA.y + pB.y) / 2 - rect.top,
        suppressScrubUntilAllLifted: true
      };
      setIsPinching(true);

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events
      }

      return { consumed: true, startedPinch: true };
    }

    return {
      consumed: pinchStateRef.current.suppressScrubUntilAllLifted,
      startedPinch: false
    };
  }, [containerRef]);

  const handlePinchPointerMove = useCallback(
    (e) => {
      if (e.pointerType !== 'touch') return { consumed: false };

      const pointers = activePointersRef.current;
      if (pointers.has(e.pointerId)) {
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      const pinch = pinchStateRef.current;
      if (!pinch.active) {
        return { consumed: pinch.suppressScrubUntilAllLifted };
      }

      const [idA, idB] = pinch.pointerIds;
      const pA = pointers.get(idA);
      const pB = pointers.get(idB);
      if (!pA || !pB) {
        return { consumed: true };
      }

      e.stopPropagation();

      const { containerSize: cSize, imageDimensions: imgDims } = latestRef.current;
      const el = containerRef?.current;
      const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0 };

      const curDist = Math.hypot(pB.x - pA.x, pB.y - pA.y);
      const curMidX = (pA.x + pB.x) / 2 - rect.left;
      const curMidY = (pA.y + pB.y) / 2 - rect.top;

      const scaleFactor = curDist / Math.max(10, pinch.startDist);
      const targetScale = roundZoomScale(pinch.startZoom.scale * scaleFactor);

      // Anchor around the initial pinch midpoint and follow natural midpoint movement
      const scaled = computeZoomAroundPoint(
        pinch.startZoom,
        targetScale,
        cSize,
        imgDims,
        { x: pinch.startMidX, y: pinch.startMidY }
      );

      const next = clampZoomState(
        {
          scale: scaled.scale,
          offsetX: scaled.offsetX + (curMidX - pinch.startMidX),
          offsetY: scaled.offsetY + (curMidY - pinch.startMidY)
        },
        cSize,
        imgDims
      );

      commitZoom(next);
      return { consumed: true };
    },
    [containerRef, commitZoom]
  );

  const handlePinchPointerUp = useCallback((e) => {
    if (e.pointerType !== 'touch') return { consumed: false };

    const pointers = activePointersRef.current;
    const wasTracked = pointers.delete(e.pointerId);
    const pinch = pinchStateRef.current;
    const wasPinchingOrSuppressed = pinch.active || pinch.suppressScrubUntilAllLifted;

    if (pointers.size < 2 && pinch.active) {
      pinch.active = false;
      setIsPinching(false);
    }
    if (pointers.size === 0) {
      pinch.suppressScrubUntilAllLifted = false;
    }

    return { consumed: wasTracked && wasPinchingOrSuppressed };
  }, []);

  const canZoomIn = clampedZoom.scale < MAX_ZOOM - 1e-3;
  const canZoomOut = clampedZoom.scale > MIN_ZOOM + 1e-3;

  return {
    zoom: clampedZoom,
    scale: clampedZoom.scale,
    offsetX: clampedZoom.offsetX,
    offsetY: clampedZoom.offsetY,
    zoomPercent: Math.round(clampedZoom.scale * 100),
    isZoomed: canZoomOut,
    canZoomIn,
    canZoomOut,
    isPinching,
    zoomIn,
    zoomOut,
    resetZoom,
    handlePinchPointerDown,
    handlePinchPointerMove,
    handlePinchPointerUp
  };
}
