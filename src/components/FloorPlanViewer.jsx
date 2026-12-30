import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ImageOff,
  Layers,
  Maximize2,
  ScanEye,
  X
} from 'lucide-react';
import { getApartmentMedia } from '../lib/imageSequences';
import { getApartmentFeatureDataset } from '../utils/apartmentFeatureData';
import { DEFAULT_ZOOM_STATE } from '../utils/scrubberZoom';
import { ImageSequenceScrubber } from './ImageSequenceScrubber';
import { ApartmentInterestForm } from './ApartmentInterestForm';
import { STATUS_CONFIG } from './IsolatedBuildingView';

/**
 * Configurable snap positions and drag-velocity thresholds for the mobile bottom sheet.
 */
export const SHEET_SNAP_CONFIG = {
  collapsedHeightPx: 80,
  compactCollapsedHeightPx: 72,
  halfHeightRatio: 0.5,
  fullHeightRatio: 0.92,
  compactFullHeightRatio: 0.94,
  minUsableHalfHeightPx: 255, // Below this half height (e.g. mobile landscape), floor click opens to 'full'
  velocityThresholdPxPerMs: 0.45
};

/**
 * Compute whether the viewport uses the desktop side-by-side panel or the
 * 3-snap mobile/compact bottom sheet, along with exact pixel snap heights.
 */
export function computeSheetMetrics(viewerWidth, viewerHeight) {
  const vw = Math.max(300, viewerWidth || 1024);
  const vh = Math.max(300, viewerHeight || 720);

  const isBottomSheet = vw < 1024 || vh < 540;
  const isCompactLandscape = vh < 540 && vw > vh;

  const collapsedPx = isCompactLandscape
    ? SHEET_SNAP_CONFIG.compactCollapsedHeightPx
    : SHEET_SNAP_CONFIG.collapsedHeightPx;

  const rawHalfPx = Math.round(vh * SHEET_SNAP_CONFIG.halfHeightRatio);
  const canUseHalf = rawHalfPx >= SHEET_SNAP_CONFIG.minUsableHalfHeightPx;
  const halfPx = canUseHalf
    ? rawHalfPx
    : Math.max(210, Math.round(vh * 0.62));

  const fullRatio = isCompactLandscape
    ? SHEET_SNAP_CONFIG.compactFullHeightRatio
    : SHEET_SNAP_CONFIG.fullHeightRatio;
  const fullPx = Math.min(vh - 8, Math.round(vh * fullRatio));

  return {
    isBottomSheet,
    isCompactLandscape,
    canUseHalf,
    collapsedPx,
    halfPx,
    fullPx
  };
}

function getSnapHeightPx(snap, metrics) {
  if (snap === 'full') return metrics.fullPx;
  if (snap === 'half') return metrics.halfPx;
  return metrics.collapsedPx;
}

/**
 * Interactive floor plan and residence inspection panel.
 * Renders as a persistent frosted-glass side panel on desktop and as a
 * 3-snap draggable bottom sheet on mobile and compact viewports.
 */
export function FloorPlanViewer({
  building,
  selectedFloor,
  floorApartments = [],
  selectedApartmentType = null,
  selectedApartmentId = null,
  selectedApartment = null,
  onSelectApartmentId,
  onClearFloor,
  floorPlanViewMode = '3d',
  onChangeFloorPlanViewMode,
  isInterestFormOpen = false,
  onSetInterestFormOpen,
  isExpanded = false,
  onSetExpanded,
  onFeaturesClick,
  showApartmentFeatures = true,
  selectedFeatureId = null,
  onSelectFeature,
  onOpenPanorama,
  onSubmitEnquiry,
  sheetSnap = 'collapsed',
  onChangeSheetSnap,
  sheetMetrics,
  apartmentZoomByType,
  onApartmentZoomChange,
  onApartmentScrub,
  hideScrubberPrompt = false
}) {
  // Preserve 3D frame indices across 3D <-> 2D view switches per apartment type
  const frameIndexByTypeRef = useRef(new Map());
  const sheetRef = useRef(null);
  const dragStateRef = useRef({
    active: false,
    pointerId: null,
    startY: 0,
    startHeight: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0
  });
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);

  const metrics = sheetMetrics ?? {
    isBottomSheet: false,
    isCompactLandscape: false,
    canUseHalf: true,
    collapsedPx: SHEET_SNAP_CONFIG.collapsedHeightPx,
    halfPx: 360,
    fullPx: 660
  };

  const activeMediaType = selectedApartment?.type ?? selectedApartmentType ?? null;
  const media = useMemo(() => getApartmentMedia(activeMediaType), [activeMediaType]);
  const featureDataset = useMemo(
    () => getApartmentFeatureDataset(activeMediaType),
    [activeMediaType]
  );
  const hasFeatureData = Boolean(featureDataset);
  const canToggleFeatures = hasFeatureData && floorPlanViewMode === '3d';
  const isFeaturesActive = Boolean(showApartmentFeatures && canToggleFeatures);

  // Default to 3D View whenever a 3D sequence is available
  useEffect(() => {
    if (!selectedApartment) return;
    if (media.has3DSequence && floorPlanViewMode !== '3d' && floorPlanViewMode !== '2d') {
      onChangeFloorPlanViewMode?.('3d');
    }
  }, [selectedApartment, media.has3DSequence, floorPlanViewMode, onChangeFloorPlanViewMode]);

  const handleFrameIndexChange = useCallback(
    (nextIndex) => {
      if (media.sequenceKey) {
        frameIndexByTypeRef.current.set(media.sequenceKey, nextIndex);
      }
    },
    [media.sequenceKey]
  );

  const preservedFrameIndex = media.sequenceKey
    ? frameIndexByTypeRef.current.get(media.sequenceKey) ?? 0
    : 0;

  const activeApartmentZoom =
    (media.sequenceKey && apartmentZoomByType?.[media.sequenceKey]) || DEFAULT_ZOOM_STATE;

  const handleActiveApartmentZoomChange = useCallback(
    (nextZoom) => {
      if (media.sequenceKey) {
        onApartmentZoomChange?.(media.sequenceKey, nextZoom);
      }
    },
    [media.sequenceKey, onApartmentZoomChange]
  );

  const statusMeta = selectedApartment
    ? STATUS_CONFIG[selectedApartment.availability] ?? STATUS_CONFIG.unknown
    : null;

  const isSold = selectedApartment?.availability === 'sold';
  const showDualUnitSelector =
    selectedFloor !== null && !selectedApartmentType && floorApartments.length > 1;

  const targetSheetHeightPx = getSnapHeightPx(sheetSnap, metrics);

  // Sync settled inline height whenever snap or viewport dimensions update while not dragging
  useEffect(() => {
    const el = sheetRef.current;
    if (!el || !metrics.isBottomSheet || isDraggingSheet) return;
    el.style.height = `${targetSheetHeightPx}px`;
  }, [targetSheetHeightPx, metrics.isBottomSheet, isDraggingSheet]);

  const stepExpandSnap = useCallback(() => {
    if (!onChangeSheetSnap) return;
    if (sheetSnap === 'collapsed') {
      onChangeSheetSnap(metrics.canUseHalf ? 'half' : 'full');
    } else if (sheetSnap === 'half') {
      onChangeSheetSnap('full');
    } else {
      onChangeSheetSnap(metrics.canUseHalf ? 'half' : 'collapsed');
    }
  }, [sheetSnap, metrics.canUseHalf, onChangeSheetSnap]);

  const handleSheetHandleKeyDown = useCallback(
    (e) => {
      if (!onChangeSheetSnap) return;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (sheetSnap === 'collapsed') {
          onChangeSheetSnap(metrics.canUseHalf ? 'half' : 'full');
        } else if (sheetSnap === 'half') {
          onChangeSheetSnap('full');
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (sheetSnap === 'full') {
          onChangeSheetSnap(metrics.canUseHalf ? 'half' : 'collapsed');
        } else if (sheetSnap === 'half') {
          onChangeSheetSnap('collapsed');
        }
      }
    },
    [sheetSnap, metrics.canUseHalf, onChangeSheetSnap]
  );

  // Vertical drag gesture handlers restricted strictly to the sheet handle / header bar
  const handleDragStart = (e) => {
    if (!metrics.isBottomSheet || !sheetRef.current) return;
    if (e.target.closest('[data-no-sheet-drag="true"]')) return;

    e.stopPropagation();

    const currentHeight = sheetRef.current.getBoundingClientRect().height || targetSheetHeightPx;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeight: currentHeight,
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0
    };
    setIsDraggingSheet(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture
    }
  };

  const handleDragMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId || !sheetRef.current) return;

    e.stopPropagation();

    const now = performance.now();
    const dt = Math.max(1, now - drag.lastTime);
    const stepDeltaY = drag.lastY - e.clientY;
    drag.velocityY = stepDeltaY / dt;
    drag.lastY = e.clientY;
    drag.lastTime = now;

    const rawNextHeight = drag.startHeight + (drag.startY - e.clientY);
    const minH = metrics.collapsedPx - 14;
    const maxH = metrics.fullPx + 10;
    const clampedHeight = Math.max(minH, Math.min(maxH, rawNextHeight));

    sheetRef.current.style.height = `${clampedHeight}px`;
  };

  const finishDrag = (e) => {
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

    const finalHeight = sheetRef.current
      ? sheetRef.current.getBoundingClientRect().height
      : targetSheetHeightPx;
    const velocity = drag.velocityY;
    const movedDistance = Math.abs(drag.startHeight - finalHeight);

    dragStateRef.current = {
      active: false,
      pointerId: null,
      startY: 0,
      startHeight: 0,
      lastY: 0,
      lastTime: 0,
      velocityY: 0
    };
    setIsDraggingSheet(false);

    const allowedSnaps = metrics.canUseHalf
      ? ['collapsed', 'half', 'full']
      : ['collapsed', 'full'];

    let nextSnap = sheetSnap;
    const threshold = SHEET_SNAP_CONFIG.velocityThresholdPxPerMs;

    if (Math.abs(velocity) >= threshold && movedDistance > 16) {
      const currentIdx = Math.max(0, allowedSnaps.indexOf(sheetSnap));
      if (velocity > 0) {
        nextSnap = allowedSnaps[Math.min(allowedSnaps.length - 1, currentIdx + 1)];
      } else {
        nextSnap = allowedSnaps[Math.max(0, currentIdx - 1)];
      }
    } else {
      let bestDist = Infinity;
      for (const candidate of allowedSnaps) {
        const dist = Math.abs(getSnapHeightPx(candidate, metrics) - finalHeight);
        if (dist < bestDist) {
          bestDist = dist;
          nextSnap = candidate;
        }
      }
    }

    onChangeSheetSnap?.(nextSnap);
  };

  const renderSpecsList = (compactMode = false) => (
    <dl
      className={`grid rounded-2xl border border-[var(--glass-border)] bg-[rgba(21,22,20,0.52)] px-3 text-center ${
        compactMode
          ? 'grid-cols-2 gap-1 py-1.5'
          : selectedApartment.powderRooms > 0
            ? 'grid-cols-4 gap-1.5 py-2'
            : 'grid-cols-3 gap-1.5 py-2'
      }`}
    >
      <div>
        <dt className="text-[10px] text-[var(--brand-muted)]">Area</dt>
        <dd className="text-xs font-semibold text-[var(--brand-ivory)]">
          {selectedApartment.area.toLocaleString()} sq ft
        </dd>
      </div>
      <div>
        <dt className="text-[10px] text-[var(--brand-muted)]">Bedrooms</dt>
        <dd className="text-xs font-semibold text-[var(--brand-ivory)]">
          {selectedApartment.bedrooms}
        </dd>
      </div>
      <div>
        <dt className="text-[10px] text-[var(--brand-muted)]">Bathrooms</dt>
        <dd className="text-xs font-semibold text-[var(--brand-ivory)]">
          {selectedApartment.bathrooms}
        </dd>
      </div>
      {selectedApartment.powderRooms > 0 && (
        <div>
          <dt className="text-[10px] text-[var(--brand-muted)]">Powder Room</dt>
          <dd className="text-xs font-semibold text-[var(--brand-ivory)]">
            {selectedApartment.powderRooms}
          </dd>
        </div>
      )}
    </dl>
  );

  const renderViewToggleRow = () => (
    <div className="flex shrink-0 items-center justify-between gap-2">
      <div
        role="tablist"
        aria-label="Floor plan view mode"
        data-tour="floorplan-view-toggle"
        className="inline-flex rounded-full border border-[var(--glass-border)] bg-[rgba(21,22,20,0.65)] p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={floorPlanViewMode === '3d'}
          onClick={() => onChangeFloorPlanViewMode?.('3d')}
          className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${
            floorPlanViewMode === '3d'
              ? 'bg-[var(--glass-active)] text-[var(--brand-gold)] ring-1 ring-[var(--brand-gold-border-strong)] shadow-xs'
              : 'text-[var(--brand-muted)] hover:text-[var(--brand-ivory)]'
          }`}
        >
          3D View
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={floorPlanViewMode === '2d'}
          onClick={() => onChangeFloorPlanViewMode?.('2d')}
          className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${
            floorPlanViewMode === '2d'
              ? 'bg-[var(--glass-active)] text-[var(--brand-gold)] ring-1 ring-[var(--brand-gold-border-strong)] shadow-xs'
              : 'text-[var(--brand-muted)] hover:text-[var(--brand-ivory)]'
          }`}
        >
          2D Plan
        </button>
      </div>

      {(floorPlanViewMode === '2d' ? Boolean(media.floorPlanUrl) : media.has3DSequence) && (
        <button
          type="button"
          onClick={() => onSetExpanded?.(true)}
          aria-label="Expand floor plan view"
          title="Expand"
          className="glass-button !h-7 !min-h-[28px] !w-7 !min-w-[28px] rounded-full border border-[var(--glass-border)] p-0"
        >
          <Maximize2 className="h-3.5 w-3.5 text-current" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  const renderMediaStage = () => (
    <div
      data-tour="apartment-scrubber"
      className="relative h-full w-full min-h-[140px] flex-1 overflow-hidden rounded-2xl border border-[var(--glass-border)] bg-[var(--brand-charcoal)]"
    >
      {/* Keep 3D scrubber mounted across 3D <-> 2D toggles so frame state & cache stay instant */}
      {media.has3DSequence && (
        <div
          className={`absolute inset-0 transition-opacity duration-200 ${
            floorPlanViewMode === '3d'
              ? 'pointer-events-auto opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
          aria-hidden={floorPlanViewMode !== '3d'}
        >
          <ImageSequenceScrubber
            key={media.sequenceKey}
            sequenceKey={media.sequenceKey}
            frames={media.frames}
            initialFrameIndex={preservedFrameIndex}
            onFrameIndexChange={handleFrameIndexChange}
            disabled={floorPlanViewMode !== '3d'}
            zoomState={activeApartmentZoom}
            onZoomChange={handleActiveApartmentZoomChange}
            featureDataset={featureDataset}
            showFeatures={isFeaturesActive}
            selectedFeatureId={selectedFeatureId}
            onSelectFeature={onSelectFeature}
            onOpenPanorama={onOpenPanorama}
            onUserScrub={onApartmentScrub}
            hidePrompt={hideScrubberPrompt}
            alt={`${selectedApartment.type} Unit ${selectedApartment.id} 3D floor plan`}
          />
        </div>
      )}

      {floorPlanViewMode === '3d' && !media.has3DSequence && (
        <div className="flex h-full flex-col items-center justify-center p-4 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-gold)]">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-xs font-semibold text-[var(--brand-ivory)]">
            3D preview coming soon
          </p>
          <p className="mt-1 max-w-[220px] text-[11px] text-[var(--brand-muted)]">
            Interactive 3D views for {selectedApartment.type} residences will be available shortly.
          </p>
          {media.floorPlanUrl && (
            <button
              type="button"
              onClick={() => onChangeFloorPlanViewMode?.('2d')}
              className="mt-3 cursor-pointer rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] px-3 py-1 text-[11px] font-medium text-[var(--brand-ivory)] transition hover:border-[var(--brand-gold-border-strong)] hover:bg-[rgba(200,164,109,0.24)]"
            >
              View 2D Plan
            </button>
          )}
        </div>
      )}

      {floorPlanViewMode === '2d' && (
        <div className="flex h-full w-full items-center justify-center bg-[#F8F8F5] p-2.5 transition-opacity duration-200 sm:p-3">
          {media.floorPlanUrl ? (
            <img
              src={media.floorPlanUrl}
              alt={`${selectedApartment.type} Unit ${selectedApartment.id} 2D floor plan`}
              draggable={false}
              className="max-h-full max-w-full select-none object-contain"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1.5 text-[#6E695F]">
              <ImageOff className="h-6 w-6" aria-hidden="true" />
              <span className="text-xs font-medium">2D floor plan unavailable</span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderActionButtons = (stacked = false) => {
    const exploreInteriorTitle = !hasFeatureData
      ? 'Interior exploration unavailable for this apartment type'
      : floorPlanViewMode !== '3d'
        ? 'Switch to 3D View to explore interior'
        : isFeaturesActive
          ? 'Hide interior panorama buttons'
          : 'Explore interior panoramas';

    return (
      <div
        className={`grid shrink-0 items-stretch ${
          stacked
            ? 'grid-cols-1 gap-1.5'
            : 'grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2 max-[340px]:grid-cols-1'
        }`}
      >
        <button
          type="button"
          data-tour="explore-interior-btn"
          disabled={!canToggleFeatures}
          aria-pressed={isFeaturesActive}
          title={exploreInteriorTitle}
          onClick={() => canToggleFeatures && onFeaturesClick?.(selectedApartment)}
          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 text-center text-[11px] leading-tight transition duration-150 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] sm:px-3 sm:text-xs ${
            stacked ? '!min-h-[36px] py-1.5' : '!min-h-[42px] py-2'
          } ${
            isFeaturesActive
              ? 'cursor-pointer border-[var(--brand-gold)] bg-[var(--glass-active)] font-semibold text-[var(--brand-gold)] shadow-sm hover:bg-[rgba(200,164,109,0.22)] active:scale-[0.98]'
              : 'glass-button !min-w-0 border-[var(--glass-border)] font-medium text-[var(--brand-ivory)]'
          }`}
        >
          <ScanEye className="h-3.5 w-3.5 shrink-0 text-current sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="truncate">Explore Interior</span>
        </button>

        <button
          type="button"
          data-tour="express-interest-btn"
          onClick={() => onSetInterestFormOpen?.(true)}
          className={`btn-brand-primary inline-flex w-full cursor-pointer items-center justify-center rounded-xl px-3 text-center text-[11px] font-semibold leading-tight tracking-[0.02em] sm:text-xs ${
            stacked ? 'min-h-[36px] py-1.5' : 'min-h-[42px] py-2'
          }`}
        >
          {isSold ? 'Enquire About Similar Apartments' : 'Express Interest'}
        </button>
      </div>
    );
  };

  const renderDualUnitBanner = () =>
    showDualUnitSelector ? (
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--glass-border)] bg-[rgba(21,22,20,0.45)] px-3.5 py-1.5 sm:px-4">
        <span className="shrink-0 text-[10px] font-medium text-[var(--brand-muted)]">
          Floor {selectedFloor}:
        </span>
        {floorApartments.map((apt) => {
          const isUnitActive = apt.id === selectedApartmentId;
          const unitStatus = STATUS_CONFIG[apt.availability] ?? STATUS_CONFIG.unknown;
          return (
            <button
              key={apt.id}
              type="button"
              onClick={() => onSelectApartmentId?.(apt.id)}
              aria-pressed={isUnitActive}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${
                isUnitActive
                  ? 'border-[var(--brand-gold)] bg-[var(--glass-active)] text-[var(--brand-ivory)]'
                  : 'border-transparent bg-[rgba(245,241,231,0.06)] text-[var(--brand-muted)] hover:border-[var(--glass-border)] hover:text-[var(--brand-ivory)]'
              }`}
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: unitStatus.color }}
                className="h-1.5 w-1.5 rounded-full"
              />
              {apt.type} ({apt.id})
            </button>
          );
        })}
      </div>
    ) : null;

  const renderMultiChoiceCards = () => (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3.5 sm:p-4">
      {floorApartments.map((apt) => {
        const unitStatus = STATUS_CONFIG[apt.availability] ?? STATUS_CONFIG.unknown;
        return (
          <button
            key={apt.id}
            type="button"
            onClick={() => onSelectApartmentId?.(apt.id)}
            className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[var(--glass-border)] bg-[rgba(245,241,231,0.03)] p-3.5 text-left transition duration-150 hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-active)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[var(--brand-ivory)]">{apt.type}</span>
                <span className="rounded-md border border-[var(--glass-border)] bg-[var(--glass-active)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--brand-ivory)]">
                  Unit {apt.id}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--brand-muted)]">
                {apt.area.toLocaleString()} sq ft · {apt.bedrooms}{' '}
                {apt.bedrooms === 1 ? 'Bed' : 'Beds'} · {apt.bathrooms}{' '}
                {apt.bathrooms === 1 ? 'Bath' : 'Baths'}
                {apt.powderRooms > 0 ? ` · ${apt.powderRooms} Powder` : ''}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[rgba(21,22,20,0.65)] px-2.5 py-1 text-[11px] font-medium text-[var(--brand-ivory)]">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: unitStatus.color }}
                  className="h-2 w-2 rounded-full"
                />
                {unitStatus.label}
              </span>
              <ChevronRight
                className="h-4 w-4 text-[var(--brand-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand-gold)]"
                aria-hidden="true"
              />
            </div>
          </button>
        );
      })}
    </div>
  );

  // =========================================================================
  // MOBILE & COMPACT EXPANDABLE 3-SNAP BOTTOM SHEET
  // =========================================================================
  if (metrics.isBottomSheet) {
    const isCollapsed = sheetSnap === 'collapsed';
    const isFull = sheetSnap === 'full';
    const useSideSplitInSheet = metrics.isCompactLandscape && !isCollapsed;

    return (
      <>
        <aside
          ref={sheetRef}
          aria-label="Apartment floor plan explorer"
          data-sheet-snap={sheetSnap}
          style={{ height: `${targetSheetHeightPx}px` }}
          onPointerDown={(e) => e.stopPropagation()}
          className={`glass-surface pointer-events-auto absolute inset-x-0 bottom-0 flex w-full flex-col overflow-hidden rounded-t-[24px] border-b-0 bg-[rgba(21,22,20,0.88)] text-[var(--brand-ivory)] shadow-[0_-16px_44px_rgba(0,0,0,0.52)] ${
            isFull ? 'z-40' : 'z-25'
          } ${
            isDraggingSheet
              ? 'transition-none'
              : 'transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
        >
          {/* Dedicated Top Vertical Drag Handle + Compact Header Row */}
          <div
            data-sheet-handle="true"
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            className="shrink-0 touch-none select-none border-b border-[var(--glass-border)] px-3.5 pb-2 pt-2"
          >
            <div className="mb-1.5 flex justify-center">
              <button
                type="button"
                aria-label={`Apartment sheet handle (${sheetSnap})`}
                aria-valuetext={sheetSnap}
                onKeyDown={handleSheetHandleKeyDown}
                onClick={stepExpandSnap}
                className="flex h-4 w-16 cursor-grab items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] active:cursor-grabbing"
              >
                <span className="h-1 w-10 rounded-full bg-[rgba(200,164,109,0.45)]" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              {selectedApartment ? (
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-semibold tracking-[0.02em] text-[var(--brand-ivory)]">
                    {selectedApartment.type} · Floor {selectedApartment.floor}
                  </span>
                  <span className="shrink-0 rounded-md border border-[var(--glass-border)] bg-[var(--glass-active)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--brand-ivory)]">
                    {selectedApartment.id}
                  </span>
                  {statusMeta && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--glass-border)] bg-[rgba(21,22,20,0.65)] px-2 py-0.5 text-[10px] font-medium text-[var(--brand-ivory)]">
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: statusMeta.color }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                      <span>{statusMeta.label}</span>
                    </span>
                  )}
                </div>
              ) : selectedFloor !== null ? (
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-semibold text-[var(--brand-ivory)]">
                    Floor {selectedFloor}
                  </span>
                  <span className="truncate text-xs text-[var(--brand-muted)]">
                    Choose residence type
                  </span>
                </div>
              ) : (
                <div className="flex min-w-0 items-center gap-2">
                  <Layers className="h-4 w-4 shrink-0 text-[var(--brand-gold)]" aria-hidden="true" />
                  <span className="truncate text-xs font-medium text-[var(--brand-ivory)]/90 sm:text-sm">
                    Select a floor to explore its 3D floor plan
                  </span>
                </div>
              )}

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  data-no-sheet-drag="true"
                  onClick={stepExpandSnap}
                  aria-label={isFull ? 'Collapse apartment panel' : 'Expand apartment panel'}
                  title={isFull ? 'Collapse' : 'Expand'}
                  className="glass-button !h-8 !min-h-[32px] !w-8 !min-w-[32px] rounded-full p-0"
                >
                  {isFull ? (
                    <ChevronDown className="h-4 w-4 text-current" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="h-4 w-4 text-current" aria-hidden="true" />
                  )}
                </button>

                {selectedFloor !== null && (
                  <button
                    type="button"
                    data-no-sheet-drag="true"
                    onClick={onClearFloor}
                    aria-label="Close selected floor"
                    title="Close"
                    className="glass-button !h-8 !min-h-[32px] !w-8 !min-w-[32px] rounded-full p-0"
                  >
                    <X className="h-4 w-4 text-current" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Body rendered when sheet is Half or Fully Expanded */}
          {!isCollapsed && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              {selectedFloor === null && (
                <div className="flex flex-1 flex-col items-center justify-center p-4 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-gold)]">
                    <Layers className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 className="brand-heading mt-2.5 text-sm font-semibold text-[var(--brand-ivory)]">
                    Explore your apartment
                  </h2>
                  <p className="mt-1 max-w-[260px] text-xs text-[var(--brand-muted)]">
                    Select a floor on the building to explore its interactive 3D floor plan.
                  </p>
                  <div
                    aria-label="Floor availability key"
                    className="mt-3 flex flex-wrap items-center justify-center gap-3 rounded-full border border-[var(--glass-border)] bg-[rgba(21,22,20,0.52)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--brand-ivory)]/90"
                  >
                    {(['available', 'reserved', 'sold']).map((key) => (
                      <span key={key} className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: STATUS_CONFIG[key].color }}
                          className="h-2 w-2 rounded-full"
                        />
                        <span>{STATUS_CONFIG[key].label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {selectedFloor !== null && !selectedApartment && floorApartments.length > 0 && renderMultiChoiceCards()}

              {selectedApartment && !useSideSplitInSheet && (
                <div className="flex min-h-0 flex-1 flex-col">
                  {renderDualUnitBanner()}

                  <div className="px-3.5 pt-2">{renderViewToggleRow()}</div>

                  <div className="mx-3.5 mt-2 flex min-h-[145px] flex-1">
                    {renderMediaStage()}
                  </div>

                  <div className="shrink-0 space-y-2 px-3.5 pb-1.5 pt-2">
                    <div className="max-h-[96px] overflow-y-auto">
                      {isFull ? (
                        renderSpecsList(false)
                      ) : (
                        <p className="rounded-xl border border-[var(--glass-border)] bg-[rgba(21,22,20,0.52)] px-3 py-1.5 text-center text-[11px] font-medium text-[var(--brand-ivory)]/90">
                          {selectedApartment.area.toLocaleString()} sq ft · {selectedApartment.bedrooms} Bed ·{' '}
                          {selectedApartment.bathrooms} Bath
                          {selectedApartment.powderRooms > 0
                            ? ` · ${selectedApartment.powderRooms} Powder`
                            : ''}
                        </p>
                      )}
                    </div>
                    {renderActionButtons()}
                  </div>
                </div>
              )}

              {/* Mobile Landscape Split: generous scrubber left + scrollable details & CTA right */}
              {selectedApartment && useSideSplitInSheet && (
                <div className="flex min-h-0 flex-1 flex-col">
                  {renderDualUnitBanner()}
                  <div className="flex min-h-0 flex-1 flex-row gap-3 px-3.5 pb-1 pt-2">
                    <div className="flex min-h-[160px] min-w-0 flex-1">
                      {renderMediaStage()}
                    </div>

                    <div className="flex w-[220px] shrink-0 flex-col justify-between gap-2 overflow-y-auto sm:w-[250px]">
                      <div className="space-y-2">
                        {renderViewToggleRow()}
                        {renderSpecsList(true)}
                      </div>
                      {renderActionButtons(true)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Enquiry Form Overlay anchored inside sheet */}
          {isInterestFormOpen && selectedApartment && (
            <ApartmentInterestForm
              building={building}
              apartment={selectedApartment}
              onSubmitEnquiry={onSubmitEnquiry}
              onClose={() => onSetInterestFormOpen?.(false)}
            />
          )}
        </aside>

        {isExpanded && selectedApartment && (
          <ExpandedLightbox
            selectedApartment={selectedApartment}
            floorPlanViewMode={floorPlanViewMode}
            media={media}
            preservedFrameIndex={preservedFrameIndex}
            onFrameIndexChange={handleFrameIndexChange}
            zoomState={activeApartmentZoom}
            onZoomChange={handleActiveApartmentZoomChange}
            featureDataset={featureDataset}
            canToggleFeatures={canToggleFeatures}
            isFeaturesActive={isFeaturesActive}
            onToggleFeatures={() => canToggleFeatures && onFeaturesClick?.(selectedApartment)}
            selectedFeatureId={selectedFeatureId}
            onSelectFeature={onSelectFeature}
            onOpenPanorama={onOpenPanorama}
            onClose={() => onSetExpanded?.(false)}
          />
        )}
      </>
    );
  }

  // =========================================================================
  // DESKTOP SIDE-BY-SIDE RIGHT PANEL (>= 1024px wide & >= 540px tall)
  // =========================================================================
  return (
    <>
      <aside
        aria-label="Apartment floor plan explorer"
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-none relative z-20 flex h-full w-[385px] shrink-0 flex-col pb-[74px] pl-0 pr-11 pt-[74px] xl:w-[440px]"
      >
        <div className="glass-surface pointer-events-auto relative flex h-full flex-col overflow-hidden rounded-3xl bg-[rgba(21,22,20,0.84)] text-[var(--brand-ivory)] shadow-[0_18px_48px_rgba(0,0,0,0.48)] transition-all duration-200">
          {selectedFloor === null && (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-gold)]">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>

              <h2 className="brand-heading mt-3 text-base font-semibold text-[var(--brand-ivory)]">
                Explore your apartment
              </h2>
              <p className="mt-1.5 max-w-[260px] text-xs leading-relaxed text-[var(--brand-muted)]">
                Select a floor on the building to explore its interactive 3D floor plan.
              </p>

              {selectedApartmentType && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] px-3 py-1 text-[11px] font-medium text-[var(--brand-ivory)]">
                  <Building2 className="h-3.5 w-3.5 text-[var(--brand-gold)]" aria-hidden="true" />
                  <span>Showing {selectedApartmentType} floors</span>
                </div>
              )}

              <div
                aria-label="Floor availability key"
                className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-full border border-[var(--glass-border)] bg-[rgba(21,22,20,0.52)] px-3.5 py-1.5 text-[11px] font-medium text-[var(--brand-ivory)]/90"
              >
                {(['available', 'reserved', 'sold']).map((key) => (
                  <span key={key} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: STATUS_CONFIG[key].color }}
                      className="h-2 w-2 rounded-full"
                    />
                    <span>{STATUS_CONFIG[key].label}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {selectedFloor !== null && !selectedApartment && floorApartments.length > 0 && (
            <div className="flex h-full flex-col overflow-hidden p-5">
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--glass-border)] pb-3">
                <div>
                  <h2 className="brand-heading text-base font-semibold text-[var(--brand-ivory)]">
                    Floor {selectedFloor}
                  </h2>
                  <p className="text-[11px] text-[var(--brand-muted)]">
                    Choose an apartment to inspect
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClearFloor}
                  aria-label="Close floor selection"
                  title="Close"
                  className="glass-button !h-9 !min-h-[36px] !w-9 !min-w-[36px] rounded-full p-0"
                >
                  <X className="h-4 w-4 text-current" aria-hidden="true" />
                </button>
              </div>
              {renderMultiChoiceCards()}
            </div>
          )}

          {selectedApartment && (
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--glass-border)] px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-base font-semibold tracking-[0.03em] text-[var(--brand-ivory)]">
                      {selectedApartment.type}
                    </h2>
                    <span className="text-xs text-[var(--brand-muted)]">·</span>
                    <span className="text-xs font-medium text-[var(--brand-ivory)]/90">
                      Floor {selectedApartment.floor}
                    </span>
                    <span className="rounded-md border border-[var(--glass-border)] bg-[var(--glass-active)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--brand-ivory)]">
                      {selectedApartment.id}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {statusMeta && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[rgba(21,22,20,0.65)] px-2.5 py-1 text-[11px] font-medium text-[var(--brand-ivory)]">
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: statusMeta.color }}
                        className="h-2 w-2 rounded-full"
                      />
                      <span>{statusMeta.label}</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onClearFloor}
                    aria-label="Close floor plan panel"
                    title="Close"
                    className="glass-button !h-8 !min-h-[32px] !w-8 !min-w-[32px] rounded-full p-0"
                  >
                    <X className="h-4 w-4 text-current" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {renderDualUnitBanner()}

              <div className="px-4 pt-2.5">{renderViewToggleRow()}</div>

              <div className="mx-4 mt-2 flex min-h-0 flex-1">{renderMediaStage()}</div>

              <div className="shrink-0 space-y-2.5 p-4 pt-3">
                {renderSpecsList(false)}
                {renderActionButtons()}
              </div>
            </div>
          )}

          {isInterestFormOpen && selectedApartment && (
            <ApartmentInterestForm
              building={building}
              apartment={selectedApartment}
              onSubmitEnquiry={onSubmitEnquiry}
              onClose={() => onSetInterestFormOpen?.(false)}
            />
          )}
        </div>
      </aside>

      {isExpanded && selectedApartment && (
        <ExpandedLightbox
          selectedApartment={selectedApartment}
          floorPlanViewMode={floorPlanViewMode}
          media={media}
          preservedFrameIndex={preservedFrameIndex}
          onFrameIndexChange={handleFrameIndexChange}
          zoomState={activeApartmentZoom}
          onZoomChange={handleActiveApartmentZoomChange}
          featureDataset={featureDataset}
          canToggleFeatures={canToggleFeatures}
          isFeaturesActive={isFeaturesActive}
          onToggleFeatures={() => canToggleFeatures && onFeaturesClick?.(selectedApartment)}
          selectedFeatureId={selectedFeatureId}
          onSelectFeature={onSelectFeature}
          onOpenPanorama={onOpenPanorama}
          onClose={() => onSetExpanded?.(false)}
        />
      )}
    </>
  );
}

function ExpandedLightbox({
  selectedApartment,
  floorPlanViewMode,
  media,
  preservedFrameIndex,
  onFrameIndexChange,
  zoomState,
  onZoomChange,
  featureDataset,
  canToggleFeatures,
  isFeaturesActive,
  onToggleFeatures,
  selectedFeatureId,
  onSelectFeature,
  onOpenPanorama,
  onClose
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Expanded ${selectedApartment.type} Unit ${selectedApartment.id} floor plan`}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[rgba(12,13,11,0.82)] p-4 backdrop-blur-sm sm:p-6"
    >
      <div className="glass-surface flex h-[86dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-[rgba(21,22,20,0.94)] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--glass-border)] px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-[0.02em] text-[var(--brand-ivory)]">
            <span>
              {selectedApartment.type} · Floor {selectedApartment.floor} · Unit{' '}
              {selectedApartment.id}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {canToggleFeatures && (
              <button
                type="button"
                aria-pressed={isFeaturesActive}
                onClick={onToggleFeatures}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${
                  isFeaturesActive
                    ? 'border-[var(--brand-gold)] bg-[var(--glass-active)] font-semibold text-[var(--brand-gold)]'
                    : 'border-[var(--glass-border)] bg-[rgba(245,241,231,0.05)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-hover)]'
                }`}
              >
                <ScanEye className="h-3.5 w-3.5 shrink-0 text-current" aria-hidden="true" />
                <span>Explore Interior</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close expanded floor plan"
              title="Close"
              className="glass-button !h-9 !min-h-[36px] !w-9 !min-w-[36px] rounded-full p-0"
            >
              <X className="h-4 w-4 text-current" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1 bg-[var(--brand-charcoal)]">
          {floorPlanViewMode === '2d' ? (
            <div className="flex h-full w-full items-center justify-center bg-[#F8F8F5] p-6">
              {media.floorPlanUrl ? (
                <img
                  src={media.floorPlanUrl}
                  alt={`${selectedApartment.type} Unit ${selectedApartment.id} 2D floor plan`}
                  draggable={false}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-sm text-[#6E695F]">2D floor plan unavailable</span>
              )}
            </div>
          ) : media.has3DSequence ? (
            <ImageSequenceScrubber
              key={`expanded-${media.sequenceKey}`}
              sequenceKey={media.sequenceKey}
              frames={media.frames}
              initialFrameIndex={preservedFrameIndex}
              onFrameIndexChange={onFrameIndexChange}
              zoomState={zoomState}
              onZoomChange={onZoomChange}
              featureDataset={featureDataset}
              showFeatures={isFeaturesActive}
              selectedFeatureId={selectedFeatureId}
              onSelectFeature={onSelectFeature}
              onOpenPanorama={onOpenPanorama}
              alt={`${selectedApartment.type} Unit ${selectedApartment.id} expanded 3D floor plan`}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[var(--brand-muted)]">
              3D preview coming soon
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
