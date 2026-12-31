import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';
import { useScrubberZoom } from '../hooks/useScrubberZoom';
import { getApartmentMedia, useSequencePreloader } from '../lib/imageSequences';
import { LOCATION_PINS_DATASET } from '../lib/locationPins';
import { DEFAULT_ZOOM_STATE } from '../utils/scrubberZoom';
import { DragPrompt } from './DragPrompt';
import { FloorPlanViewer } from './FloorPlanViewer';
import { IsolatedBuildingView } from './IsolatedBuildingView';
import { LocationPins } from './LocationPins';

export function BuildingScrubber({
  viewMode = 'landscape',
  enable360 = true,
  isCarouselOpen = false,
  selectedBuilding = null,
  buildingModelUrl,
  apartments = [],
  selectedApartmentType = null,
  selectedFloor = null,
  floorApartments = [],
  selectedApartmentId = null,
  selectedApartment = null,
  onSelectApartmentId,
  onClearFloor,
  floorPlanViewMode = '3d',
  onChangeFloorPlanViewMode,
  isInterestFormOpen = false,
  onSetInterestFormOpen,
  isFloorPlanExpanded = false,
  onSetFloorPlanExpanded,
  onFeaturesClick,
  showApartmentFeatures = true,
  selectedFeatureId = null,
  onSelectFeature,
  onOpenPanorama,
  onSubmitEnquiry,
  onClearApartmentType,
  onFloorSelect,
  isCompactLandscape = false,
  sheetSnap = 'collapsed',
  onChangeSheetSnap,
  sheetMetrics,
  buildingResetTrigger = 0,
  onBuildingAzimuthChange,
  pinDataset = LOCATION_PINS_DATASET,
  pinsVisible = true,
  visibleCategories,
  selectedPinId = null,
  onSelectPin,
  buildings = [],
  onNavigateToBuilding,
  onOpenApartmentsForBuilding,
  landscapeZoom = DEFAULT_ZOOM_STATE,
  onLandscapeZoomChange,
  landscapeZoomActionsRef,
  apartmentZoomByType,
  onApartmentZoomChange,
  showDragPrompt = false,
  onApartmentScrub,
  hideScrubberPrompt = false,
  onLandscapeReady
}) {
  const {
    images,
    activeIndex,
    activeImage,
    hasInteracted,
    setHasInteracted,
    scrubByPixels
  } = useBuilding();

  const mainRef = useRef(null);
  const imgRef = useRef(null);
  const measureRafRef = useRef(null);
  const [scrubberSize, setScrubberSize] = useState({ width: 0, height: 0 });
  const [displayedFrame, setDisplayedFrame] = useState(() => ({
    index: activeIndex,
    width: pinDataset?.imageWidth || 1920,
    height: pinDataset?.imageHeight || 1080
  }));

  const [isDragging, setIsDragging] = useState(false);
  const [hasActivatedBuilding, setHasActivatedBuilding] = useState(
    () => viewMode === 'building'
  );
  const dragStateRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    captured: false,
    startedOnPin: false
  });
  const preloadedRefs = useRef([]);
  const landscapeReadyReportedRef = useRef(false);

  const notifyLandscapeReady = useCallback(() => {
    if (landscapeReadyReportedRef.current) return;
    landscapeReadyReportedRef.current = true;
    onLandscapeReady?.();
  }, [onLandscapeReady]);

  useEffect(() => {
    if (images.length === 0) {
      notifyLandscapeReady();
    }
  }, [images.length, notifyLandscapeReady]);

  const landscapeImageDims = useMemo(
    () => ({
      width: displayedFrame.width,
      height: displayedFrame.height
    }),
    [displayedFrame.width, displayedFrame.height]
  );

  const landscapeZoomCtrl = useScrubberZoom({
    zoomState: landscapeZoom,
    onZoomChange: onLandscapeZoomChange,
    containerRef: mainRef,
    containerSize: scrubberSize,
    imageDimensions: landscapeImageDims,
    disabled: viewMode === 'building' || images.length === 0
  });

  if (landscapeZoomActionsRef) {
    landscapeZoomActionsRef.current = {
      zoomIn: landscapeZoomCtrl.zoomIn,
      zoomOut: landscapeZoomCtrl.zoomOut,
      resetZoom: landscapeZoomCtrl.resetZoom
    };
  }

  // Progressively warm-load the selected apartment type's sequence when the user picks
  // an apartment type or opens its floor plan (without eagerly fetching on initial page load).
  const preloadTargetType = selectedApartment?.type ?? selectedApartmentType ?? null;
  const preloadMedia = useMemo(
    () => getApartmentMedia(preloadTargetType),
    [preloadTargetType]
  );
  useSequencePreloader(
    preloadMedia.frames,
    0,
    Boolean(preloadTargetType) && preloadMedia.has3DSequence
  );

  const updateScrubberBounds = useCallback(() => {
    const el = mainRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setScrubberSize((prev) => {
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
      updateScrubberBounds();
    });
  }, [updateScrubberBounds]);

  useEffect(() => {
    if (viewMode === 'building') {
      setHasActivatedBuilding(true);
    }
  }, [viewMode]);

  useEffect(() => {
    if (viewMode === 'building' || images.length === 0) return undefined;

    updateScrubberBounds();
    const el = mainRef.current;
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
  }, [viewMode, images.length, updateScrubberBounds, scheduleBoundsMeasure]);

  // Synchronize displayedFrame immediately when cached image is already complete on render
  useLayoutEffect(() => {
    if (viewMode === 'building') return;
    const imgEl = imgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      notifyLandscapeReady();
      setDisplayedFrame((prev) => {
        if (
          prev.index === activeIndex &&
          prev.width === imgEl.naturalWidth &&
          prev.height === imgEl.naturalHeight
        ) {
          return prev;
        }
        return {
          index: activeIndex,
          width: imgEl.naturalWidth,
          height: imgEl.naturalHeight
        };
      });
    }
  }, [activeIndex, activeImage?.src, viewMode]);

  const handleImageLoad = (e) => {
    const imgEl = e.currentTarget;
    const loadedIndex = Number(imgEl.dataset.frameIndex);
    if (!Number.isInteger(loadedIndex) || imgEl.naturalWidth <= 0) return;

    notifyLandscapeReady();
    setDisplayedFrame({
      index: loadedIndex,
      width: imgEl.naturalWidth,
      height: imgEl.naturalHeight
    });
  };

  useEffect(() => {
    preloadedRefs.current = images.map((item) => {
      const preloader = new window.Image();
      preloader.decoding = 'async';
      preloader.src = item.src;
      return preloader;
    });
  }, [images]);

  const handlePointerDown = (e) => {
    if (!enable360 || images.length === 0) return;
    if (e.target.closest('[data-no-scrub="true"]')) return;

    const pinchResult = landscapeZoomCtrl.handlePinchPointerDown(e);
    if (pinchResult.startedPinch) {
      if (!hasInteracted) {
        setHasInteracted(true);
      }
      if (selectedPinId) {
        onSelectPin?.(null);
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

    const startedOnPin = Boolean(e.target.closest('[data-pin-trigger="true"]'));

    if (!startedOnPin && showDragPrompt && !hasInteracted) {
      setHasInteracted(true);
    }

    if (!startedOnPin && selectedPinId) {
      onSelectPin?.(null);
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
    const pinchResult = landscapeZoomCtrl.handlePinchPointerMove(e);
    if (pinchResult.consumed) return;

    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    if (drag.startedOnPin && !drag.captured) {
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (dist <= 6) {
        return;
      }
      if (selectedPinId) {
        onSelectPin?.(null);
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
      if (selectedPinId) {
        onSelectPin?.(null);
      }
      if (!hasInteracted && Math.abs(deltaX) >= 1) {
        setHasInteracted(true);
      }
      scrubByPixels(-deltaX);
    }
  };

  const endDrag = (e) => {
    landscapeZoomCtrl.handlePinchPointerUp(e);

    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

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

  const isBuildingMode = viewMode === 'building';
  const isBottomSheetLayout = Boolean(sheetMetrics?.isBottomSheet);
  const settledReserveBottomPx = isBottomSheetLayout
    ? sheetSnap === 'collapsed'
      ? sheetMetrics.collapsedPx
      : sheetMetrics.halfPx
    : 0;
  const hideBuildingOverlays = isBottomSheetLayout && sheetSnap === 'full';

  return (
    <div className="relative flex h-full w-full flex-1 overflow-clip">
      {hasActivatedBuilding && (
        <main
          aria-hidden={!isBuildingMode}
          className={`relative h-full w-full flex-1 overflow-clip bg-black ${
            isBuildingMode
              ? isBottomSheetLayout
                ? 'flex flex-col'
                : 'flex flex-row'
              : 'hidden'
          }`}
        >
          <div
            style={
              isBottomSheetLayout
                ? { paddingBottom: `${settledReserveBottomPx}px` }
                : undefined
            }
            className={`relative min-h-0 flex-1 overflow-clip ${
              isBottomSheetLayout && isCompactLandscape ? 'pl-[52px]' : ''
            }`}
          >
            <IsolatedBuildingView
              modelUrl={buildingModelUrl}
              apartments={apartments}
              selectedApartmentType={selectedApartmentType}
              selectedFloor={selectedFloor}
              onClearApartmentType={onClearApartmentType}
              onFloorSelect={onFloorSelect}
              isActive={isBuildingMode}
              hideOverlays={hideBuildingOverlays}
              resetNorthTrigger={buildingResetTrigger}
              onAzimuthChange={onBuildingAzimuthChange}
            />
          </div>

          <FloorPlanViewer
            building={selectedBuilding}
            selectedFloor={selectedFloor}
            floorApartments={floorApartments}
            selectedApartmentType={selectedApartmentType}
            selectedApartmentId={selectedApartmentId}
            selectedApartment={selectedApartment}
            onSelectApartmentId={onSelectApartmentId}
            onClearFloor={onClearFloor}
            floorPlanViewMode={floorPlanViewMode}
            onChangeFloorPlanViewMode={onChangeFloorPlanViewMode}
            isInterestFormOpen={isInterestFormOpen}
            onSetInterestFormOpen={onSetInterestFormOpen}
            isExpanded={isFloorPlanExpanded}
            onSetExpanded={onSetFloorPlanExpanded}
            onFeaturesClick={onFeaturesClick}
            showApartmentFeatures={showApartmentFeatures}
            selectedFeatureId={selectedFeatureId}
            onSelectFeature={onSelectFeature}
            onOpenPanorama={onOpenPanorama}
            onSubmitEnquiry={onSubmitEnquiry}
            sheetSnap={sheetSnap}
            onChangeSheetSnap={onChangeSheetSnap}
            sheetMetrics={sheetMetrics}
            apartmentZoomByType={apartmentZoomByType}
            onApartmentZoomChange={onApartmentZoomChange}
            onApartmentScrub={onApartmentScrub}
            hideScrubberPrompt={hideScrubberPrompt}
          />
        </main>
      )}

      {!isBuildingMode &&
        (images.length === 0 ? (
          <main className="relative flex h-full w-full flex-1 items-center justify-center bg-[var(--brand-charcoal)] p-6">
            <div className="glass-surface max-w-md rounded-2xl p-8 text-center shadow-lg">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-gold)]">
                <ImageOff className="h-6 w-6" />
              </div>
              <h2 className="brand-heading text-lg font-semibold text-[var(--brand-ivory)]">
                No building photos found
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--brand-muted)]">
                Add your building images into{' '}
                <code className="rounded border border-[var(--glass-border)] bg-[var(--glass-active)] px-1.5 py-0.5 text-[var(--brand-ivory)]">
                  src/images/
                </code>{' '}
                to begin exploring.
              </p>
            </div>
          </main>
        ) : (
          <main
            ref={mainRef}
            data-tour="landscape-scrubber"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            aria-label="Interactive building angle scrubber"
            className={`relative flex h-full w-full flex-1 touch-none select-none items-center justify-center overflow-clip bg-[var(--brand-charcoal)] ${
              !enable360
                ? 'cursor-default'
                : isDragging
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
            }`}
          >
            {enable360 && <DragPrompt visible={showDragPrompt} />}

            <div
              data-zoom-stage="landscape"
              data-zoom-scale={landscapeZoomCtrl.scale}
              style={{
                transform: `translate3d(${landscapeZoomCtrl.offsetX}px, ${landscapeZoomCtrl.offsetY}px, 0) scale(${landscapeZoomCtrl.scale})`,
                transformOrigin: 'center center'
              }}
              className="pointer-events-none flex h-full w-full items-center justify-center will-change-transform"
            >
              {activeImage && (
                <img
                  ref={imgRef}
                  src={activeImage.src}
                  data-frame-index={activeIndex}
                  onLoad={handleImageLoad}
                  onError={notifyLandscapeReady}
                  alt="Building exterior view"
                  draggable={false}
                  decoding="sync"
                  className="pointer-events-none h-full w-full object-contain"
                />
              )}
            </div>

            <LocationPins
              pinDataset={pinDataset}
              frameIndex={displayedFrame.index}
              visible={pinsVisible}
              dimmed={showDragPrompt}
              visibleCategories={visibleCategories}
              selectedPinId={selectedPinId}
              onSelectPin={onSelectPin}
              containerSize={scrubberSize}
              imageDimensions={landscapeImageDims}
              zoomState={landscapeZoomCtrl.zoom}
              buildings={buildings}
              onNavigateToBuilding={onNavigateToBuilding}
              onOpenApartmentsForBuilding={onOpenApartmentsForBuilding}
            />
          </main>
        ))}
    </div>
  );
}
