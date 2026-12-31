import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';
import { useProject } from '../hooks/useProject';
import { BuildingScrubber } from './BuildingScrubber';
import { TopNavigation } from './TopNavigation';
import { BuildingSelector } from './BuildingSelector';
import { BrandingBadge } from './BrandingBadge';
import { CompassOverlay } from './CompassOverlay';
import { BottomControls } from './BottomControls';
import { ApartmentCarousel } from './ApartmentCarousel';
import { ApartmentOnboardingHint } from './ApartmentOnboardingHint';
import { FullscreenOnboarding } from './FullscreenOnboarding';
import { GuidedTour } from './GuidedTour';
import { computeSheetMetrics } from './FloorPlanViewer';
import {
  clearGuidedTourStatus,
  clearPanoramaHintSeen,
  GUIDED_TOUR_STEPS,
  readGuidedTourStatus,
  saveGuidedTourStatus
} from '../data/guidedTourSteps';
import { getApartmentMedia } from '../lib/imageSequences';
import { CATEGORY_CONFIG, LOCATION_PINS_DATASET } from '../lib/locationPins';
import {
  getAllApartments,
  getApartmentByFloorAndType,
  getApartmentsByFloor,
  getApartmentTypeCards
} from '../utils/apartmentInventory';
import { hasApartmentFeatureData } from '../utils/apartmentFeatureData';
import { DEFAULT_ZOOM_STATE } from '../utils/scrubberZoom';

const ONBOARDING_DISMISSED_KEY = 'fullscreen_onboarding_dismissed';
const APARTMENT_HINT_DISMISSED_KEY = 'apartment_onboarding_hint_dismissed';
const APARTMENT_HINT_DELAY_MS = 650;

const LazyPanoramaViewer = lazy(() => import('./PanoramaViewer'));

export function ViewerLayout({ projectId }) {
  const {
    images: landscapeImages,
    activeIndex: landscapeActiveIndex,
    normalizedAngle,
    resetToNorth: resetLandscapeNorth,
    hasInteracted,
    setHasInteracted
  } = useBuilding();
  const { project, loading: projectLoading, error: projectError } = useProject(projectId);

  const layoutRef = useRef(null);
  const viewerRef = useRef(null);
  const measureRafRef = useRef(null);
  const landscapeZoomActionsRef = useRef(null);
  const apartmentsButtonRef = useRef(null);
  const apartmentHintTimerRef = useRef(null);
  const apartmentHintSettleTimerRef = useRef(null);

  const [viewMode, setViewMode] = useState('landscape');
  const [landscapeZoom, setLandscapeZoom] = useState(DEFAULT_ZOOM_STATE);
  const [apartmentZoomByType, setApartmentZoomByType] = useState(() => ({}));
  const [selectedBuildingId, setSelectedBuildingId] = useState(null);
  const [isCarouselOpen, setIsCarouselOpen] = useState(false);
  const [cardOrder, setCardOrder] = useState([]);
  const [selectedApartmentType, setSelectedApartmentType] = useState(null);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [selectedApartmentId, setSelectedApartmentId] = useState(null);
  const [floorPlanViewMode, setFloorPlanViewMode] = useState('3d');
  const [showApartmentFeatures, setShowApartmentFeatures] = useState(true);
  const [selectedFeatureId, setSelectedFeatureId] = useState(null);
  const lastActiveApartmentTypeRef = useRef(null);
  const [activePanorama, setActivePanorama] = useState(null);
  const [isInterestFormOpen, setIsInterestFormOpen] = useState(false);
  const [isFloorPlanExpanded, setIsFloorPlanExpanded] = useState(false);
  const [sheetSnap, setSheetSnap] = useState('collapsed');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isFullscreenOnboardingResolved, setIsFullscreenOnboardingResolved] = useState(false);
  const [showApartmentHint, setShowApartmentHint] = useState(false);
  const [isApartmentHintPending, setIsApartmentHintPending] = useState(false);
  const [isApartmentHintSettling, setIsApartmentHintSettling] = useState(false);
  const [showRotateHint, setShowRotateHint] = useState(false);
  const [isLandscapeReady, setIsLandscapeReady] = useState(
    () => landscapeImages.length === 0
  );
  const [tourActive, setTourActive] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [tourAutoStartEligible, setTourAutoStartEligible] = useState(
    () => !readGuidedTourStatus()
  );
  const tourAutoAdvanceTimerRef = useRef(null);
  const tourStep0StartIndexRef = useRef(landscapeActiveIndex);
  const tourStep1StartScaleRef = useRef(1);
  const tourStep5StartApartmentIdRef = useRef(null);
  const tourSuppressBuildingAutoAdvanceRef = useRef(false);
  const tourStep7StartModeRef = useRef('3d');
  const tourStep7Visited2DRef = useRef(false);
  const tourStep6ScrubbedRef = useRef(false);
  const landscapeActiveIndexRef = useRef(landscapeActiveIndex);
  landscapeActiveIndexRef.current = landscapeActiveIndex;
  const [buildingResetTrigger, setBuildingResetTrigger] = useState(0);
  const [buildingAzimuth, setBuildingAzimuth] = useState(0);
  const [pinsVisible, setPinsVisible] = useState(true);
  const [visibleCategories, setVisibleCategories] = useState(
    () => new Set(Object.keys(CATEGORY_CONFIG))
  );
  const [selectedPinId, setSelectedPinId] = useState(null);
  const [viewerSize, setViewerSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 720
  }));

  const viewerSettings = project?.viewerSettings;
  const enableLandscape = viewerSettings?.enableLandscape ?? true;
  const enableBuilding = viewerSettings?.enableBuilding ?? true;
  const enableApartments = viewerSettings?.enableApartments ?? true;
  const enableFullscreen = viewerSettings?.enableFullscreen ?? true;
  const enable360 = viewerSettings?.enable360 ?? true;

  const showOnboardingRef = useRef(showOnboarding);
  showOnboardingRef.current = showOnboarding;
  const showRotateHintRef = useRef(showRotateHint);
  showRotateHintRef.current = showRotateHint;
  const showApartmentHintRef = useRef(showApartmentHint);
  showApartmentHintRef.current = showApartmentHint;
  const isCarouselOpenRef = useRef(isCarouselOpen);
  isCarouselOpenRef.current = isCarouselOpen;
  const enableApartmentsRef = useRef(enableApartments);
  enableApartmentsRef.current = enableApartments;
  const landscapeScaleRef = useRef(landscapeZoom.scale);
  landscapeScaleRef.current = landscapeZoom.scale;
  const tourActiveRef = useRef(tourActive);
  tourActiveRef.current = tourActive;
  const tourStepIdRef = useRef(GUIDED_TOUR_STEPS[tourStepIndex]?.id ?? null);
  tourStepIdRef.current = GUIDED_TOUR_STEPS[tourStepIndex]?.id ?? null;

  const scheduleTourAdvance = useCallback((expectedStepId, nextIndex, delayMs = 0) => {
    if (tourAutoAdvanceTimerRef.current !== null) {
      window.clearTimeout(tourAutoAdvanceTimerRef.current);
      tourAutoAdvanceTimerRef.current = null;
    }

    const commit = () => {
      tourAutoAdvanceTimerRef.current = null;
      if (!tourActiveRef.current || tourStepIdRef.current !== expectedStepId) return;
      setTourStepIndex(nextIndex);
    };

    if (delayMs > 0) {
      tourAutoAdvanceTimerRef.current = window.setTimeout(commit, delayMs);
    } else {
      commit();
    }
  }, []);

  useEffect(() => {
    return () => {
      if (tourAutoAdvanceTimerRef.current !== null) {
        window.clearTimeout(tourAutoAdvanceTimerRef.current);
        tourAutoAdvanceTimerRef.current = null;
      }
    };
  }, []);

  const handleDismissTour = useCallback(() => {
    if (tourAutoAdvanceTimerRef.current !== null) {
      window.clearTimeout(tourAutoAdvanceTimerRef.current);
      tourAutoAdvanceTimerRef.current = null;
    }
    setTourActive(false);
    setTourAutoStartEligible(false);
    saveGuidedTourStatus('dismissed');
    setHasInteracted(true);
  }, [setHasInteracted]);

  const handleCompleteTour = useCallback(() => {
    if (tourAutoAdvanceTimerRef.current !== null) {
      window.clearTimeout(tourAutoAdvanceTimerRef.current);
      tourAutoAdvanceTimerRef.current = null;
    }
    setTourActive(false);
    setTourAutoStartEligible(false);
    saveGuidedTourStatus('completed');
    setHasInteracted(true);
  }, [setHasInteracted]);

  const handleRestartTour = useCallback(() => {
    if (tourAutoAdvanceTimerRef.current !== null) {
      window.clearTimeout(tourAutoAdvanceTimerRef.current);
      tourAutoAdvanceTimerRef.current = null;
    }
    clearGuidedTourStatus();
    clearPanoramaHintSeen();
    setTourAutoStartEligible(false);
    setShowOnboarding(false);
    setShowRotateHint(false);
    setIsFullscreenOnboardingResolved(true);
    setShowApartmentHint(false);
    setIsInterestFormOpen(false);
    setIsFloorPlanExpanded(false);
    setActivePanorama(null);
    setSelectedPinId(null);
    setIsCarouselOpen(false);
    if (enableLandscape) {
      setViewMode('landscape');
    }
    tourStep0StartIndexRef.current = landscapeActiveIndex;
    tourStep1StartScaleRef.current = landscapeScaleRef.current;
    tourSuppressBuildingAutoAdvanceRef.current = false;
    tourStep6ScrubbedRef.current = false;
    setTourStepIndex(0);
    setTourActive(true);
  }, [enableLandscape, landscapeActiveIndex]);

  // Initialize building selection and viewer mode when project loads or changes
  useEffect(() => {
    if (!project) {
      setSelectedBuildingId(null);
      setSelectedApartmentId(null);
      setCardOrder([]);
      return;
    }

    const { defaultMode, enableLandscape: canLandscape, enableBuilding: canBuilding } =
      project.viewerSettings;

    if (defaultMode === 'building' && canBuilding) {
      setViewMode('building');
    } else if (defaultMode === 'landscape' && canLandscape) {
      setViewMode('landscape');
    } else if (canBuilding) {
      setViewMode('building');
    } else {
      setViewMode('landscape');
    }

    setSelectedBuildingId((prev) => {
      if (prev && project.buildings.some((b) => b.id === prev)) {
        return prev;
      }
      return project.buildings[0]?.id ?? null;
    });

    setSelectedApartmentType(null);
    setSelectedApartmentId(null);
    setSelectedFloor(null);
    setIsInterestFormOpen(false);
    setIsFloorPlanExpanded(false);
    setSheetSnap('collapsed');
  }, [project]);

  // Reflect project name and developer branding in document title
  useEffect(() => {
    if (!project) return;
    document.title = project.branding.developerName
      ? `${project.name} — ${project.branding.developerName}`
      : project.name;
  }, [project]);

  const buildings = project?.buildings ?? [];

  const selectedBuilding = useMemo(
    () => buildings.find((building) => building.id === selectedBuildingId) ?? null,
    [buildings, selectedBuildingId]
  );

  const isCsvBuilding = selectedBuilding?.inventorySource === 'creasent-csv';

  const buildingFloorApartments = useMemo(() => {
    if (isCsvBuilding) {
      return getAllApartments();
    }
    return selectedBuilding?.apartments ?? [];
  }, [isCsvBuilding, selectedBuilding]);

  const apartments = useMemo(() => {
    if (isCsvBuilding) {
      return getApartmentTypeCards(
        buildingFloorApartments,
        selectedBuilding?.id ?? 'bldg-hero-tower'
      );
    }
    return selectedBuilding?.apartments ?? [];
  }, [isCsvBuilding, buildingFloorApartments, selectedBuilding]);

  const floorApartments = useMemo(() => {
    if (selectedFloor === null) return [];
    return getApartmentsByFloor(selectedFloor, buildingFloorApartments);
  }, [selectedFloor, buildingFloorApartments]);

  const activeFloorApartment = useMemo(() => {
    if (!selectedApartmentId || !isCsvBuilding) return null;
    return (
      buildingFloorApartments.find((apt) => apt.id === selectedApartmentId) ?? null
    );
  }, [selectedApartmentId, isCsvBuilding, buildingFloorApartments]);

  const selectedApartment = useMemo(() => {
    if (isCsvBuilding) {
      return (
        activeFloorApartment ??
        apartments.find((apt) => apt.id === selectedApartmentType) ??
        null
      );
    }
    return apartments.find((apt) => apt.id === selectedApartmentId) ?? null;
  }, [
    isCsvBuilding,
    activeFloorApartment,
    apartments,
    selectedApartmentType,
    selectedApartmentId
  ]);

  const sheetMetrics = useMemo(
    () => computeSheetMetrics(viewerSize.width, viewerSize.height),
    [viewerSize.width, viewerSize.height]
  );

  const handleClearFloor = useCallback(() => {
    setSelectedFloor(null);
    setSelectedApartmentId(null);
    setIsInterestFormOpen(false);
    setIsFloorPlanExpanded(false);
    setSheetSnap('collapsed');
  }, []);

  const handleSelectApartmentType = useCallback(
    (typeOrId) => {
      if (!typeOrId) return;
      if (isCsvBuilding) {
        setSelectedApartmentType(typeOrId);
        setIsInterestFormOpen(false);
        setIsFloorPlanExpanded(false);

        if (selectedFloor !== null) {
          const matchingUnit = getApartmentByFloorAndType(
            selectedFloor,
            typeOrId,
            buildingFloorApartments
          );
          if (matchingUnit) {
            setSelectedApartmentId(matchingUnit.id);
            setSheetSnap(sheetMetrics.canUseHalf ? 'half' : 'full');
          } else {
            setSelectedFloor(null);
            setSelectedApartmentId(null);
            setSheetSnap('collapsed');
          }
        } else {
          setSheetSnap('collapsed');
        }

        if (getApartmentMedia(typeOrId).has3DSequence) {
          setFloorPlanViewMode('3d');
        }

        if (enableBuilding) {
          tourSuppressBuildingAutoAdvanceRef.current = false;
          setViewMode('building');
        }
        setIsCarouselOpen(false);
      } else {
        setSelectedApartmentId((prev) => (prev === typeOrId ? null : typeOrId));
      }
    },
    [
      isCsvBuilding,
      enableBuilding,
      selectedFloor,
      buildingFloorApartments,
      sheetMetrics.canUseHalf
    ]
  );

  const handleClearApartmentType = useCallback(() => {
    setSelectedApartmentType(null);
  }, []);

  const handleFloorSelect = useCallback(
    (payload) => {
      const nextFloor = payload?.floorNumber ?? null;
      const nextUnitId = payload?.apartmentId ?? null;

      setSelectedFloor(nextFloor);
      setSelectedApartmentId(nextUnitId);
      setIsInterestFormOpen(false);
      setIsFloorPlanExpanded(false);
      setSheetSnap(sheetMetrics.canUseHalf ? 'half' : 'full');

      const resolvedApt = nextUnitId
        ? buildingFloorApartments.find((a) => a.id === nextUnitId)
        : null;
      const nextMediaType = resolvedApt?.type ?? selectedApartmentType;
      if (nextMediaType && resolvedApt?.type !== activeFloorApartment?.type) {
        setFloorPlanViewMode('3d');
      }
    },
    [
      buildingFloorApartments,
      selectedApartmentType,
      activeFloorApartment?.type,
      sheetMetrics.canUseHalf
    ]
  );

  const handleSelectFloorApartmentId = useCallback(
    (unitId) => {
      setSelectedApartmentId(unitId);
      setIsInterestFormOpen(false);
      const nextApt = buildingFloorApartments.find((a) => a.id === unitId);
      if (nextApt && getApartmentMedia(nextApt.type).has3DSequence) {
        setFloorPlanViewMode('3d');
      }
    },
    [buildingFloorApartments]
  );

  // Toggle frame-synchronized apartment feature pins (enabled only for types with feature data)
  const handleFeaturesClick = useCallback(
    (apartment) => {
      if (!hasApartmentFeatureData(apartment?.type)) return;
      if (showApartmentFeatures) {
        setShowApartmentFeatures(false);
        setSelectedFeatureId(null);
      } else {
        setShowApartmentFeatures(true);
      }
      if (tourActiveRef.current && tourStepIdRef.current === 'explore-interior') {
        scheduleTourAdvance('explore-interior', 9, 240);
      }
    },
    [showApartmentFeatures, scheduleTourAdvance]
  );

  // Enable Explore Interior by default when opening an apartment floor plan or switching
  // apartment types, while preserving the user's toggle preference across floors of the same type.
  const activeFloorApartmentType = activeFloorApartment?.type ?? null;
  useEffect(() => {
    if (selectedFloor === null) {
      lastActiveApartmentTypeRef.current = null;
      setShowApartmentFeatures(true);
      setSelectedFeatureId(null);
      return;
    }

    if (
      activeFloorApartmentType &&
      lastActiveApartmentTypeRef.current !== activeFloorApartmentType
    ) {
      lastActiveApartmentTypeRef.current = activeFloorApartmentType;
      setShowApartmentFeatures(true);
      setSelectedFeatureId(null);
    }
  }, [selectedFloor, activeFloorApartmentType]);

  // Clear open feature popup or panorama when switching units or leaving 3D mode
  useEffect(() => {
    setSelectedFeatureId(null);
    if (floorPlanViewMode !== '3d') {
      setActivePanorama(null);
    }
  }, [selectedApartmentId, floorPlanViewMode]);

  const handleOpenPanorama = useCallback(
    (panoramaConfig) => {
      if (!panoramaConfig) return;
      setSelectedFeatureId(null);
      setActivePanorama(panoramaConfig);
      if (tourActiveRef.current && tourStepIdRef.current === 'explore-interior') {
        scheduleTourAdvance('explore-interior', 9, 0);
      }
    },
    [scheduleTourAdvance]
  );

  const handleApartmentScrub = useCallback(() => {
    if (
      tourActiveRef.current &&
      tourStepIdRef.current === 'apartment-scrubber' &&
      !tourStep6ScrubbedRef.current
    ) {
      tourStep6ScrubbedRef.current = true;
      scheduleTourAdvance('apartment-scrubber', 7, 360);
    }
  }, [scheduleTourAdvance]);

  const handleClosePanorama = useCallback(() => {
    setActivePanorama(null);
  }, []);

  // Dedicated CRM / backend integration hook (returns undelivered status until wired)
  const handleSubmitEnquiry = useCallback(async (_enquiryPayload) => {
    return {
      delivered: false,
      message:
        'Enquiry ready to connect: wire `handleSubmitEnquiry` in ViewerLayout.jsx to your CRM or backend endpoint.'
    };
  }, []);

  // Auto-adapt sheet snap if rotating into a short landscape viewport while half-expanded
  useEffect(() => {
    if (
      viewMode === 'building' &&
      sheetMetrics.isBottomSheet &&
      !sheetMetrics.canUseHalf &&
      sheetSnap === 'half' &&
      selectedFloor !== null
    ) {
      setSheetSnap('full');
    }
  }, [
    viewMode,
    sheetMetrics.isBottomSheet,
    sheetMetrics.canUseHalf,
    sheetSnap,
    selectedFloor
  ]);

  // Exit building view clears transient floor inspection state so reopening starts fresh
  useEffect(() => {
    if (viewMode !== 'building') {
      setSelectedFloor(null);
      setSelectedApartmentId(null);
      setIsInterestFormOpen(false);
      setIsFloorPlanExpanded(false);
      setActivePanorama(null);
      setSheetSnap('collapsed');
    }
  }, [viewMode]);

  // Unified Escape key hierarchy: panorama -> feature popup -> expanded overlay -> interest form -> step down sheet / clear floor -> exit building view
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;

      if (activePanorama) {
        return;
      }
      if (selectedFeatureId) {
        setSelectedFeatureId(null);
        return;
      }
      if (isFloorPlanExpanded) {
        setIsFloorPlanExpanded(false);
        return;
      }
      if (isInterestFormOpen) {
        setIsInterestFormOpen(false);
        return;
      }
      if (viewMode === 'building' && sheetMetrics.isBottomSheet && sheetSnap !== 'collapsed') {
        if (sheetSnap === 'full' && sheetMetrics.canUseHalf) {
          setSheetSnap('half');
        } else {
          handleClearFloor();
        }
        return;
      }
      if (viewMode === 'building' && selectedFloor !== null) {
        handleClearFloor();
        return;
      }
      if (viewMode === 'building' && enableLandscape && !isCarouselOpen) {
        setViewMode('landscape');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activePanorama,
    selectedFeatureId,
    isFloorPlanExpanded,
    isInterestFormOpen,
    viewMode,
    sheetMetrics.isBottomSheet,
    sheetMetrics.canUseHalf,
    sheetSnap,
    selectedFloor,
    handleClearFloor,
    enableLandscape,
    isCarouselOpen
  ]);

  const availablePinCategories = useMemo(() => {
    const seen = new Set();
    for (const pin of LOCATION_PINS_DATASET.pins) {
      if (pin.enabled) {
        seen.add(pin.category);
      }
    }
    return Array.from(seen);
  }, []);

  useEffect(() => {
    if (viewMode !== 'landscape' || !pinsVisible) {
      setSelectedPinId(null);
    }
  }, [viewMode, pinsVisible]);

  const dismissDragPrompt = useCallback(() => {
    setHasInteracted(true);
  }, [setHasInteracted]);

  const handleSelectMode = useCallback(
    (nextMode) => {
      dismissDragPrompt();
      if (nextMode === 'building') {
        tourSuppressBuildingAutoAdvanceRef.current = false;
      }
      setViewMode(nextMode);
    },
    [dismissDragPrompt]
  );

  const handleToggleCarousel = useCallback(() => {
    dismissDragPrompt();
    setIsCarouselOpen((prev) => !prev);
  }, [dismissDragPrompt]);

  const handleTogglePins = useCallback(() => {
    dismissDragPrompt();
    setPinsVisible((prev) => !prev);
    if (tourActiveRef.current && tourStepIdRef.current === 'location-pins') {
      scheduleTourAdvance('location-pins', 3, 240);
    }
  }, [dismissDragPrompt, scheduleTourAdvance]);

  const handleSelectPin = useCallback(
    (pinId) => {
      if (pinId) {
        dismissDragPrompt();
        if (tourActiveRef.current && tourStepIdRef.current === 'location-pins') {
          scheduleTourAdvance('location-pins', 3, 280);
        }
      }
      setSelectedPinId(pinId);
    },
    [dismissDragPrompt, scheduleTourAdvance]
  );

  const handleTogglePinCategory = useCallback(
    (category) => {
      dismissDragPrompt();
      setVisibleCategories((prev) => {
        const next = new Set(prev);
        if (next.has(category)) {
          next.delete(category);
        } else {
          next.add(category);
        }
        return next;
      });
    },
    [dismissDragPrompt]
  );

  const handleResetPinCategories = useCallback(() => {
    dismissDragPrompt();
    setVisibleCategories(new Set(Object.keys(CATEGORY_CONFIG)));
  }, [dismissDragPrompt]);

  // Reconcile apartment card order and clear invalid apartment selection when building/apartments change
  useEffect(() => {
    const validIds = new Set(apartments.map((apt) => apt.id));
    const validUnitIds = new Set(
      (isCsvBuilding ? buildingFloorApartments : apartments).map((apt) => apt.id)
    );

    setCardOrder((prev) => {
      const preserved = prev.filter((id) => validIds.has(id));
      const preservedSet = new Set(preserved);
      const added = apartments.map((apt) => apt.id).filter((id) => !preservedSet.has(id));
      return [...preserved, ...added];
    });

    setSelectedApartmentId((prev) => (prev && validUnitIds.has(prev) ? prev : null));
    setSelectedApartmentType((prev) => (prev && validIds.has(prev) ? prev : null));
  }, [apartments, isCsvBuilding, buildingFloorApartments]);

  const handleSelectBuilding = useCallback(
    (buildingId) => {
      dismissDragPrompt();
      if (buildingId === selectedBuildingId) return;
      const nextBuilding = buildings.find((b) => b.id === buildingId) ?? null;
      const nextIsCsv = nextBuilding?.inventorySource === 'creasent-csv';
      const nextApartments = nextIsCsv
        ? getApartmentTypeCards(getAllApartments(), nextBuilding?.id ?? buildingId)
        : nextBuilding?.apartments ?? [];
      const nextApartmentIds = new Set(nextApartments.map((a) => a.id));

      setSelectedBuildingId(nextBuilding ? nextBuilding.id : null);
      setBuildingAzimuth(0);
      setSelectedPinId(null);
      setSelectedApartmentType(null);
      setSelectedFloor(null);
      setIsInterestFormOpen(false);
      setIsFloorPlanExpanded(false);
      setSheetSnap('collapsed');
      setSelectedApartmentId((prev) => (prev && nextApartmentIds.has(prev) ? prev : null));
    },
    [buildings, selectedBuildingId, dismissDragPrompt]
  );

  const handleNavigatePinToBuilding = useCallback(
    (buildingId) => {
      if (!buildingId) return;
      handleSelectBuilding(buildingId);
      setViewMode('building');
      setSelectedPinId(null);
    },
    [handleSelectBuilding]
  );

  const handleOpenApartmentsFromPin = useCallback(
    (buildingId) => {
      if (buildingId) {
        handleSelectBuilding(buildingId);
      }
      setIsCarouselOpen(true);
      setSelectedPinId(null);
    },
    [handleSelectBuilding]
  );

  const scheduleMeasure = useCallback(() => {
    if (measureRafRef.current !== null) {
      cancelAnimationFrame(measureRafRef.current);
    }
    measureRafRef.current = requestAnimationFrame(() => {
      measureRafRef.current = null;
      const el = viewerRef.current;
      const nextW = el ? el.clientWidth : window.innerWidth;
      const nextH = el ? el.clientHeight : window.innerHeight;
      if (nextW > 0 && nextH > 0) {
        setViewerSize((prev) =>
          prev.width === nextW && prev.height === nextH
            ? prev
            : { width: nextW, height: nextH }
        );
      }
      if (window.innerWidth > window.innerHeight) {
        setShowRotateHint(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!project) return undefined;
    scheduleMeasure();

    const viewerEl = viewerRef.current;
    let resizeObserver = null;
    if (viewerEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleMeasure);
      resizeObserver.observe(viewerEl);
    }

    const handleOrientationOrResize = () => {
      scheduleMeasure();
    };

    window.addEventListener('resize', handleOrientationOrResize);
    window.addEventListener('orientationchange', handleOrientationOrResize);

    return () => {
      if (measureRafRef.current !== null) {
        cancelAnimationFrame(measureRafRef.current);
      }
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleOrientationOrResize);
      window.removeEventListener('orientationchange', handleOrientationOrResize);
    };
  }, [scheduleMeasure, project]);

  const releaseOrientationLock = useCallback(() => {
    try {
      if (window.screen?.orientation?.unlock) {
        window.screen.orientation.unlock();
      }
    } catch {
      // Ignore unsupported orientation unlock
    }
  }, []);

  const attemptLandscapeLock = useCallback(async () => {
    try {
      if (window.screen?.orientation?.lock) {
        await window.screen.orientation.lock('landscape');
        setShowRotateHint(false);
        scheduleMeasure();
        return true;
      }
    } catch {
      // Orientation lock failed or unsupported (e.g., iOS Safari or desktop)
    }

    // If still in portrait after attempting lock, show subtle manual rotate hint
    if (window.innerHeight > window.innerWidth) {
      setShowRotateHint(true);
    }
    return false;
  }, [scheduleMeasure]);

  const dismissApartmentHint = useCallback(() => {
    if (apartmentHintTimerRef.current !== null) {
      window.clearTimeout(apartmentHintTimerRef.current);
      apartmentHintTimerRef.current = null;
    }
    setIsApartmentHintPending(false);
    const wasVisible = showApartmentHintRef.current;
    setShowApartmentHint(false);
    if (wasVisible) {
      if (apartmentHintSettleTimerRef.current !== null) {
        window.clearTimeout(apartmentHintSettleTimerRef.current);
      }
      setIsApartmentHintSettling(true);
      apartmentHintSettleTimerRef.current = window.setTimeout(() => {
        apartmentHintSettleTimerRef.current = null;
        setIsApartmentHintSettling(false);
      }, 280);
    }
    try {
      sessionStorage.setItem(APARTMENT_HINT_DISMISSED_KEY, '1');
    } catch {
      // Ignore sessionStorage restrictions
    }
  }, []);

  const scheduleApartmentHint = useCallback(() => {
    // Consolidated into Guided Tour Step 4 ("Find your ideal apartment") for first-time visitors
    if (tourActiveRef.current || !readGuidedTourStatus()) return;
    if (!enableApartmentsRef.current || isCarouselOpenRef.current) return;

    let alreadyShown = false;
    try {
      alreadyShown = sessionStorage.getItem(APARTMENT_HINT_DISMISSED_KEY) === '1';
    } catch {
      alreadyShown = false;
    }
    if (alreadyShown) return;

    if (apartmentHintTimerRef.current !== null) {
      window.clearTimeout(apartmentHintTimerRef.current);
    }

    setIsApartmentHintPending(true);
    apartmentHintTimerRef.current = window.setTimeout(() => {
      apartmentHintTimerRef.current = null;
      setIsApartmentHintPending(false);
      if (!enableApartmentsRef.current || isCarouselOpenRef.current || showOnboardingRef.current) {
        return;
      }
      let dismissedNow = false;
      try {
        dismissedNow = sessionStorage.getItem(APARTMENT_HINT_DISMISSED_KEY) === '1';
      } catch {
        dismissedNow = false;
      }
      if (!dismissedNow) {
        setShowApartmentHint(true);
      }
    }, APARTMENT_HINT_DELAY_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (apartmentHintTimerRef.current !== null) {
        window.clearTimeout(apartmentHintTimerRef.current);
        apartmentHintTimerRef.current = null;
      }
      if (apartmentHintSettleTimerRef.current !== null) {
        window.clearTimeout(apartmentHintSettleTimerRef.current);
        apartmentHintSettleTimerRef.current = null;
      }
    };
  }, []);

  // Dismiss apartment onboarding hint on any subsequent user interaction
  useEffect(() => {
    if (!showApartmentHint) return undefined;

    const handleUserInteraction = () => {
      dismissApartmentHint();
    };

    document.addEventListener('pointerdown', handleUserInteraction, { capture: true });
    document.addEventListener('wheel', handleUserInteraction, { capture: true, passive: true });
    document.addEventListener('keydown', handleUserInteraction, { capture: true });

    return () => {
      document.removeEventListener('pointerdown', handleUserInteraction, { capture: true });
      document.removeEventListener('wheel', handleUserInteraction, { capture: true });
      document.removeEventListener('keydown', handleUserInteraction, { capture: true });
    };
  }, [showApartmentHint, dismissApartmentHint]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const fsActive = Boolean(
        document.fullscreenElement || document.webkitFullscreenElement
      );
      setIsFullscreen(fsActive);
      if (fsActive) {
        const wasOnboardingOpen = showOnboardingRef.current;
        setShowOnboarding(false);
        setIsFullscreenOnboardingResolved(true);
        try {
          sessionStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
        } catch {
          // Ignore sessionStorage restrictions
        }
        if (wasOnboardingOpen) {
          scheduleApartmentHint();
        }
      } else {
        setShowRotateHint(false);
        releaseOrientationLock();
      }
      scheduleMeasure();
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, [releaseOrientationLock, scheduleMeasure, scheduleApartmentHint]);

  useEffect(() => {
    if (!project) return undefined;

    if (!enableFullscreen) {
      setShowOnboarding(false);
      setIsFullscreenOnboardingResolved(true);
      return undefined;
    }

    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
    } catch {
      dismissed = false;
    }

    if (dismissed || document.fullscreenElement || document.webkitFullscreenElement) {
      setIsFullscreenOnboardingResolved(true);
      return undefined;
    }

    setIsFullscreenOnboardingResolved(false);
    if (!isLandscapeReady) {
      return undefined;
    }

    const timerId = setTimeout(() => {
      let dismissedNow = false;
      try {
        dismissedNow = sessionStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
      } catch {
        dismissedNow = false;
      }
      if (dismissedNow || document.fullscreenElement || document.webkitFullscreenElement) {
        setIsFullscreenOnboardingResolved(true);
        return;
      }
      setShowOnboarding(true);
    }, 1500);

    return () => clearTimeout(timerId);
  }, [project, enableFullscreen, isLandscapeReady]);

  const dismissOnboarding = useCallback(() => {
    const wasOpen = showOnboardingRef.current;
    setShowOnboarding(false);
    setShowRotateHint(false);
    setIsFullscreenOnboardingResolved(true);
    try {
      sessionStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      // Ignore sessionStorage restrictions
    }
    if (wasOpen) {
      scheduleApartmentHint();
    }
  }, [scheduleApartmentHint]);

  const handleResetNorth = useCallback(() => {
    dismissDragPrompt();
    if (viewMode === 'building') {
      setBuildingResetTrigger((prev) => prev + 1);
    } else {
      resetLandscapeNorth();
    }
  }, [viewMode, resetLandscapeNorth, dismissDragPrompt]);

  const handleApartmentZoomChange = useCallback((typeKey, nextZoom) => {
    if (!typeKey) return;
    setApartmentZoomByType((prev) => ({
      ...prev,
      [typeKey]: nextZoom
    }));
  }, []);

  const handleLandscapeZoomChange = useCallback(
    (nextZoom) => {
      const nextScale = nextZoom?.scale ?? 1;
      if (Math.abs(nextScale - landscapeScaleRef.current) > 1e-4) {
        setSelectedPinId(null);
        dismissDragPrompt();
      }
      setLandscapeZoom(nextZoom);
    },
    [dismissDragPrompt]
  );

  const handleLandscapeZoomIn = useCallback(() => {
    landscapeZoomActionsRef.current?.zoomIn();
  }, []);

  const handleLandscapeZoomOut = useCallback(() => {
    landscapeZoomActionsRef.current?.zoomOut();
  }, []);

  const handleLandscapeResetZoom = useCallback(() => {
    landscapeZoomActionsRef.current?.resetZoom();
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (!enableFullscreen) return;

    if (showOnboarding) {
      dismissOnboarding();
    } else {
      dismissDragPrompt();
    }

    const target = layoutRef.current || document.documentElement;
    const isCurrentlyFs = Boolean(
      document.fullscreenElement || document.webkitFullscreenElement
    );

    try {
      if (!isCurrentlyFs) {
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        } else if (target.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        } else {
          // Fullscreen API unsupported (e.g., iPhone Safari): still offer landscape hint in portrait
          if (window.innerHeight > window.innerWidth) {
            setShowRotateHint(true);
          }
          return;
        }
        await attemptLandscapeLock();
        scheduleMeasure();
      } else {
        releaseOrientationLock();
        setShowRotateHint(false);
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
        scheduleMeasure();
      }
    } catch {
      if (window.innerHeight > window.innerWidth) {
        setShowRotateHint(true);
      }
    }
  }, [
    enableFullscreen,
    showOnboarding,
    dismissOnboarding,
    dismissDragPrompt,
    attemptLandscapeLock,
    releaseOrientationLock,
    scheduleMeasure
  ]);

  const handleLandscapeReady = useCallback(() => {
    setIsLandscapeReady(true);
  }, []);

  // Ensure landscape readiness settles when landscape mode is disabled, inactive, or has no frames
  useEffect(() => {
    if (!project) return undefined;
    if (!enableLandscape || viewMode !== 'landscape' || landscapeImages.length === 0) {
      setIsLandscapeReady(true);
      return undefined;
    }
    return undefined;
  }, [project, enableLandscape, viewMode, landscapeImages.length]);

  // Start guided tour automatically in a fresh tab session only after landscape loading,
  // orientation/rotate prompts, and the fullscreen prompt have resolved.
  useEffect(() => {
    if (
      !project ||
      !tourAutoStartEligible ||
      !isLandscapeReady ||
      showOnboarding ||
      showRotateHint ||
      !isFullscreenOnboardingResolved
    ) {
      return undefined;
    }

    const timerId = window.setTimeout(() => {
      if (showOnboardingRef.current || showRotateHintRef.current || readGuidedTourStatus()) {
        if (readGuidedTourStatus()) {
          setTourAutoStartEligible(false);
        }
        return;
      }
      tourStep0StartIndexRef.current = landscapeActiveIndexRef.current;
      tourStep1StartScaleRef.current = landscapeScaleRef.current;
      tourSuppressBuildingAutoAdvanceRef.current = false;
      setTourAutoStartEligible(false);
      setTourStepIndex(0);
      setTourActive(true);
    }, 420);

    return () => window.clearTimeout(timerId);
  }, [
    project,
    tourAutoStartEligible,
    isLandscapeReady,
    showOnboarding,
    showRotateHint,
    isFullscreenOnboardingResolved
  ]);

  // Reset step-entry baselines whenever the active tour step changes
  const currentTourStepId = GUIDED_TOUR_STEPS[tourStepIndex]?.id ?? null;
  useEffect(() => {
    if (!tourActive) return;
    if (currentTourStepId === 'explore-property') {
      tourStep0StartIndexRef.current = landscapeActiveIndexRef.current;
    } else if (currentTourStepId === 'zoom-controls') {
      tourStep1StartScaleRef.current = landscapeScaleRef.current;
    } else if (currentTourStepId === 'floor-selector') {
      tourStep5StartApartmentIdRef.current = activeFloorApartment?.id ?? null;
    } else if (currentTourStepId === 'apartment-scrubber') {
      tourStep6ScrubbedRef.current = false;
    } else if (currentTourStepId === 'view-toggle') {
      tourStep7StartModeRef.current = floorPlanViewMode;
      tourStep7Visited2DRef.current = floorPlanViewMode === '2d';
    }
  }, [tourActive, currentTourStepId]);

  // Auto-advance Step 1 when the user drags/scrubs the landscape scene
  useEffect(() => {
    if (!tourActive || currentTourStepId !== 'explore-property') return;
    const total = landscapeImages.length;
    if (total <= 1 || landscapeActiveIndex < 0) return;
    const startIdx = tourStep0StartIndexRef.current;
    const rawDiff = Math.abs(landscapeActiveIndex - startIdx);
    const circularDiff = Math.min(rawDiff, total - rawDiff);
    if (circularDiff >= 2) {
      scheduleTourAdvance('explore-property', 1, 350);
    }
  }, [tourActive, currentTourStepId, landscapeActiveIndex, landscapeImages.length, scheduleTourAdvance]);

  // Auto-advance Step 2 when the user zooms in (or adjusts zoom) on the landscape view
  useEffect(() => {
    if (!tourActive || currentTourStepId !== 'zoom-controls') return;
    if (Math.abs(landscapeZoom.scale - tourStep1StartScaleRef.current) > 0.04) {
      scheduleTourAdvance('zoom-controls', 2, 350);
    }
  }, [tourActive, currentTourStepId, landscapeZoom.scale, scheduleTourAdvance]);

  // If the user opens the Apartments carousel during Steps 1–4, advance smoothly to Step 5
  useEffect(() => {
    if (!tourActive || tourStepIndex > 3 || !isCarouselOpen) return;
    scheduleTourAdvance(currentTourStepId, 4, 220);
  }, [tourActive, tourStepIndex, currentTourStepId, isCarouselOpen, scheduleTourAdvance]);

  // If the user enters Building Isolate (via selecting an apartment or clicking Building)
  // during Steps 1–5, advance smoothly to Step 6 (or Step 7 if an apartment is already open).
  // Skip auto-advance when the user deliberately stepped Back from Step 5 -> Step 4 while in Building view.
  useEffect(() => {
    if (viewMode !== 'building') {
      tourSuppressBuildingAutoAdvanceRef.current = false;
      return;
    }
    if (!tourActive || tourStepIndex > 4 || tourSuppressBuildingAutoAdvanceRef.current) return;
    if (!isCarouselOpen) {
      const nextIdx = activeFloorApartment ? 6 : 5;
      scheduleTourAdvance(currentTourStepId, nextIdx, 220);
    }
  }, [
    tourActive,
    tourStepIndex,
    currentTourStepId,
    viewMode,
    isCarouselOpen,
    activeFloorApartment,
    scheduleTourAdvance
  ]);

  // Auto-advance Step 6 -> Step 7 only when the user picks a new floor & apartment
  useEffect(() => {
    if (!tourActive || currentTourStepId !== 'floor-selector') return;
    if (
      viewMode === 'building' &&
      activeFloorApartment &&
      activeFloorApartment.id !== tourStep5StartApartmentIdRef.current
    ) {
      scheduleTourAdvance('floor-selector', 6, 260);
    }
  }, [tourActive, currentTourStepId, viewMode, activeFloorApartment, scheduleTourAdvance]);

  // If the user switches to 2D Plan during Step 7, advance smoothly to Step 8 (view-toggle)
  useEffect(() => {
    if (!tourActive || currentTourStepId !== 'apartment-scrubber') return;
    if (viewMode === 'building' && activeFloorApartment && floorPlanViewMode === '2d') {
      scheduleTourAdvance('apartment-scrubber', 7, 220);
    }
  }, [
    tourActive,
    currentTourStepId,
    viewMode,
    activeFloorApartment,
    floorPlanViewMode,
    scheduleTourAdvance
  ]);

  // Auto-advance Step 8 -> Step 9 once the user explores 2D/3D and returns to 3D View
  // (keeps 2D Plan unobstructed while viewing it, and guarantees Explore Interior is active on Step 9)
  useEffect(() => {
    if (!tourActive || currentTourStepId !== 'view-toggle') return;
    if (floorPlanViewMode === '2d') {
      tourStep7Visited2DRef.current = true;
      return;
    }
    if (
      floorPlanViewMode === '3d' &&
      (tourStep7Visited2DRef.current || tourStep7StartModeRef.current === '2d')
    ) {
      scheduleTourAdvance('view-toggle', 8, 280);
    }
  }, [tourActive, currentTourStepId, floorPlanViewMode, scheduleTourAdvance]);

  // Auto-complete Step 10 when the user opens the Express Interest enquiry form
  useEffect(() => {
    if (!tourActive || currentTourStepId !== 'express-interest') return;
    if (isInterestFormOpen) {
      handleCompleteTour();
    }
  }, [tourActive, currentTourStepId, isInterestFormOpen, handleCompleteTour]);

  const handleTourNext = useCallback(() => {
    if (tourAutoAdvanceTimerRef.current !== null) {
      window.clearTimeout(tourAutoAdvanceTimerRef.current);
      tourAutoAdvanceTimerRef.current = null;
    }

    const step = GUIDED_TOUR_STEPS[tourStepIndex];
    if (!step) return;

    if (tourStepIndex >= GUIDED_TOUR_STEPS.length - 1) {
      handleCompleteTour();
      return;
    }

    // Never forcibly open the Apartments carousel, jump to Building Isolate, or select a floor/unit.
    // Stepping past Steps 4, 5, or 6 queues the next step silently until the user enters that view.
    if (step.id === 'view-toggle' && floorPlanViewMode !== '3d') {
      setFloorPlanViewMode('3d');
    } else if (step.id === 'floor-selector' && activeFloorApartment && floorPlanViewMode !== '3d') {
      setFloorPlanViewMode('3d');
    }

    setTourStepIndex((prev) => Math.min(GUIDED_TOUR_STEPS.length - 1, prev + 1));
  }, [tourStepIndex, handleCompleteTour, floorPlanViewMode, activeFloorApartment]);

  const handleTourBack = useCallback(() => {
    if (tourAutoAdvanceTimerRef.current !== null) {
      window.clearTimeout(tourAutoAdvanceTimerRef.current);
      tourAutoAdvanceTimerRef.current = null;
    }
    if (tourStepIndex <= 0) return;

    const prevIndex = tourStepIndex - 1;
    const prevStep = GUIDED_TOUR_STEPS[prevIndex];

    if (prevStep?.id === 'apartment-carousel' && enableApartments) {
      setIsCarouselOpen(true);
    } else if (prevStep?.id === 'apartments-nav') {
      if (viewMode === 'building') {
        tourSuppressBuildingAutoAdvanceRef.current = true;
      }
      setIsCarouselOpen(false);
    } else if (
      (prevStep?.id === 'location-pins' ||
        prevStep?.id === 'zoom-controls' ||
        prevStep?.id === 'explore-property') &&
      enableLandscape
    ) {
      tourSuppressBuildingAutoAdvanceRef.current = false;
      setIsCarouselOpen(false);
      setViewMode('landscape');
    } else if (prevStep?.id === 'floor-selector' && sheetMetrics.isBottomSheet && sheetSnap === 'full') {
      setSheetSnap(sheetMetrics.canUseHalf ? 'half' : 'collapsed');
    } else if (
      (prevStep?.id === 'apartment-scrubber' || prevStep?.id === 'explore-interior') &&
      floorPlanViewMode !== '3d'
    ) {
      setFloorPlanViewMode('3d');
    }

    setTourStepIndex(prevIndex);
  }, [
    tourStepIndex,
    viewMode,
    enableApartments,
    enableLandscape,
    sheetMetrics.isBottomSheet,
    sheetMetrics.canUseHalf,
    sheetSnap,
    floorPlanViewMode
  ]);

  const isCurrentTourStepAvailable = useMemo(() => {
    if (
      !tourActive ||
      showOnboarding ||
      showRotateHint ||
      Boolean(activePanorama) ||
      isInterestFormOpen ||
      isFloorPlanExpanded
    ) {
      return false;
    }

    switch (currentTourStepId) {
      case 'explore-property':
      case 'zoom-controls':
      case 'location-pins':
        return enableLandscape && viewMode === 'landscape' && !isCarouselOpen;
      case 'apartments-nav':
        return enableApartments && !isCarouselOpen;
      case 'apartment-carousel':
        return enableApartments && isCarouselOpen;
      case 'floor-selector':
        return (
          enableBuilding &&
          viewMode === 'building' &&
          !isCarouselOpen &&
          !(selectedFloor !== null && !activeFloorApartment) &&
          !(sheetMetrics.isBottomSheet && sheetSnap === 'full')
        );
      case 'apartment-scrubber':
      case 'explore-interior':
        return (
          viewMode === 'building' &&
          !isCarouselOpen &&
          Boolean(activeFloorApartment) &&
          floorPlanViewMode === '3d' &&
          !(sheetMetrics.isBottomSheet && sheetSnap === 'collapsed')
        );
      case 'view-toggle':
      case 'express-interest':
        return (
          viewMode === 'building' &&
          !isCarouselOpen &&
          Boolean(activeFloorApartment) &&
          !(sheetMetrics.isBottomSheet && sheetSnap === 'collapsed')
        );
      default:
        return false;
    }
  }, [
    tourActive,
    showOnboarding,
    showRotateHint,
    activePanorama,
    isInterestFormOpen,
    isFloorPlanExpanded,
    currentTourStepId,
    enableLandscape,
    enableApartments,
    enableBuilding,
    viewMode,
    isCarouselOpen,
    selectedFloor,
    sheetMetrics.isBottomSheet,
    sheetSnap,
    activeFloorApartment,
    floorPlanViewMode
  ]);

  if (projectLoading) {
    return (
      <div className="flex h-dvh w-dvw items-center justify-center bg-[var(--brand-charcoal)] text-[var(--brand-ivory)]">
        <div className="glass-surface flex items-center gap-2.5 rounded-full px-4 py-2 text-sm shadow-lg">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-gold)]" />
          <span>Loading project…</span>
        </div>
      </div>
    );
  }

  if (projectError || !project) {
    return (
      <div className="flex h-dvh w-dvw items-center justify-center bg-[var(--brand-charcoal)] p-6 text-[var(--brand-ivory)]">
        <div className="glass-surface max-w-md rounded-2xl p-6 text-center shadow-lg">
          <h1 className="brand-heading text-base font-semibold text-[var(--brand-ivory)]">
            Project unavailable
          </h1>
          <p className="mt-2 text-sm text-[var(--brand-muted)]">
            {projectError || 'The requested project could not be loaded.'}
          </p>
        </div>
      </div>
    );
  }

  const brandingStyle = {
    '--brand-primary': project.branding.primaryColor || '#151614',
    '--brand-secondary': project.branding.secondaryColor || '#F5F1E7',
    '--brand-accent': project.branding.accentColor || '#C8A46D'
  };

  const activeCompassAngle = viewMode === 'building' ? buildingAzimuth : normalizedAngle;
  const isCompactHeight = viewerSize.height < 540 && viewerSize.width > viewerSize.height;
  const isSheetFull = viewMode === 'building' && sheetMetrics.isBottomSheet && sheetSnap === 'full';
  const showBuildingSelector =
    !isSheetFull && (buildings.length > 1 || (viewMode === 'building' && buildings.length > 0));
  const hideBottomControlsForSheet =
    !showOnboarding && viewMode === 'building' && sheetMetrics.isBottomSheet && sheetSnap === 'full';
  const bottomControlsSheetOffset =
    viewMode === 'building' && sheetMetrics.isBottomSheet && !isSheetFull
      ? (sheetSnap === 'half' ? sheetMetrics.halfPx : sheetMetrics.collapsedPx) + 8
      : null;

  const isDragPromptActive =
    enable360 &&
    viewMode === 'landscape' &&
    !hasInteracted &&
    isFullscreenOnboardingResolved &&
    !showOnboarding &&
    !tourActive &&
    !tourAutoStartEligible &&
    !showApartmentHint &&
    !isApartmentHintPending &&
    !isApartmentHintSettling &&
    !showRotateHint &&
    !isCarouselOpen &&
    !selectedPinId &&
    !activePanorama;

  return (
    <div
      ref={layoutRef}
      style={brandingStyle}
      data-selected-apartment-id={
        activeFloorApartment?.id ?? (isCsvBuilding ? selectedApartmentType : selectedApartmentId) ?? ''
      }
      data-selected-floor={selectedFloor ?? ''}
      className={`flex h-dvh w-dvw overflow-clip bg-[var(--brand-charcoal)] ${
        isFullscreen
          ? 'p-0'
          : 'p-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:p-3'
      }`}
    >
      <div
        className={`relative flex h-full w-full overflow-clip bg-[var(--brand-charcoal)] shadow-[0_8px_36px_rgba(0,0,0,0.45)] ${
          isFullscreen ? 'rounded-none border-0' : 'rounded-2xl border border-[var(--glass-border)]'
        }`}
      >
        {/* Main 3D / Scrubbable Viewer Region */}
        <div
          ref={viewerRef}
          className="relative flex h-full min-w-0 flex-1 flex-col overflow-clip"
        >
          {isCompactHeight ? (
            <>
              <div className="pointer-events-none absolute inset-x-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.5rem,env(safe-area-inset-top))] z-30 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center">
                  <BrandingBadge branding={project.branding} projectName={project.name} compact />
                </div>

                {showBuildingSelector && (
                  <div className="flex min-w-0 justify-center">
                    <BuildingSelector
                      buildings={buildings}
                      selectedBuildingId={selectedBuildingId}
                      onSelectBuilding={handleSelectBuilding}
                    />
                  </div>
                )}

                <div className="flex shrink-0 items-center justify-end">
                  <CompassOverlay
                    angle={activeCompassAngle}
                    onResetNorth={handleResetNorth}
                  />
                </div>
              </div>

              {(enableLandscape || enableBuilding || enableApartments) && (
                <div className="pointer-events-none absolute bottom-2 left-[max(0.5rem,env(safe-area-inset-left))] top-[64px] z-30 flex items-center">
                  <TopNavigation
                    viewMode={viewMode}
                    onSelectMode={handleSelectMode}
                    isCarouselOpen={isCarouselOpen}
                    onToggleCarousel={handleToggleCarousel}
                    enableLandscape={enableLandscape}
                    enableBuilding={enableBuilding}
                    enableApartments={enableApartments}
                    isCompactLandscape
                    pinsVisible={pinsVisible}
                    onTogglePins={handleTogglePins}
                    availableCategories={availablePinCategories}
                    visibleCategories={visibleCategories}
                    onToggleCategory={handleTogglePinCategory}
                    onResetCategories={handleResetPinCategories}
                    apartmentsButtonRef={apartmentsButtonRef}
                    highlightApartments={showApartmentHint && !showOnboarding && !tourActive}
                    onRestartTour={handleRestartTour}
                  />
                </div>
              )}
            </>
          ) : (
            <div className="pointer-events-none absolute inset-x-2 top-[max(0.75rem,env(safe-area-inset-top))] z-30 flex flex-col items-center gap-2 sm:inset-x-4 sm:top-4">
              <div className="flex w-full items-center justify-between gap-1.5 sm:gap-2">
                <div className="hidden min-w-0 items-center md:flex lg:min-w-[140px]">
                  <BrandingBadge branding={project.branding} projectName={project.name} />
                </div>

                <TopNavigation
                  viewMode={viewMode}
                  onSelectMode={handleSelectMode}
                  isCarouselOpen={isCarouselOpen}
                  onToggleCarousel={handleToggleCarousel}
                  enableLandscape={enableLandscape}
                  enableBuilding={enableBuilding}
                  enableApartments={enableApartments}
                  isCompactLandscape={false}
                  pinsVisible={pinsVisible}
                  onTogglePins={handleTogglePins}
                  availableCategories={availablePinCategories}
                  visibleCategories={visibleCategories}
                  onToggleCategory={handleTogglePinCategory}
                  onResetCategories={handleResetPinCategories}
                  apartmentsButtonRef={apartmentsButtonRef}
                  highlightApartments={showApartmentHint && !showOnboarding && !tourActive}
                  onRestartTour={handleRestartTour}
                />

                <div className="flex shrink-0 items-center justify-end lg:min-w-[140px]">
                  <CompassOverlay
                    angle={activeCompassAngle}
                    onResetNorth={handleResetNorth}
                  />
                </div>
              </div>

              {showBuildingSelector && (
                <BuildingSelector
                  buildings={buildings}
                  selectedBuildingId={selectedBuildingId}
                  onSelectBuilding={handleSelectBuilding}
                />
              )}
            </div>
          )}

          <BuildingScrubber
            viewMode={viewMode}
            enable360={enable360}
            isCarouselOpen={isCarouselOpen}
            selectedBuilding={selectedBuilding}
            buildingModelUrl={selectedBuilding?.model?.url}
            apartments={buildingFloorApartments}
            selectedApartmentType={isCsvBuilding ? selectedApartmentType : null}
            selectedFloor={selectedFloor}
            floorApartments={floorApartments}
            selectedApartmentId={isCsvBuilding ? selectedApartmentId : null}
            selectedApartment={activeFloorApartment}
            onSelectApartmentId={handleSelectFloorApartmentId}
            onClearFloor={handleClearFloor}
            floorPlanViewMode={floorPlanViewMode}
            onChangeFloorPlanViewMode={setFloorPlanViewMode}
            isInterestFormOpen={isInterestFormOpen}
            onSetInterestFormOpen={setIsInterestFormOpen}
            isFloorPlanExpanded={isFloorPlanExpanded}
            onSetFloorPlanExpanded={setIsFloorPlanExpanded}
            onFeaturesClick={handleFeaturesClick}
            showApartmentFeatures={showApartmentFeatures}
            selectedFeatureId={selectedFeatureId}
            onSelectFeature={setSelectedFeatureId}
            onOpenPanorama={handleOpenPanorama}
            onSubmitEnquiry={handleSubmitEnquiry}
            onClearApartmentType={handleClearApartmentType}
            onFloorSelect={handleFloorSelect}
            isCompactLandscape={isCompactHeight}
            sheetSnap={sheetSnap}
            onChangeSheetSnap={setSheetSnap}
            sheetMetrics={sheetMetrics}
            buildingResetTrigger={buildingResetTrigger}
            onBuildingAzimuthChange={setBuildingAzimuth}
            pinDataset={LOCATION_PINS_DATASET}
            pinsVisible={pinsVisible}
            visibleCategories={visibleCategories}
            selectedPinId={selectedPinId}
            onSelectPin={handleSelectPin}
            buildings={buildings}
            onNavigateToBuilding={handleNavigatePinToBuilding}
            onOpenApartmentsForBuilding={handleOpenApartmentsFromPin}
            landscapeZoom={landscapeZoom}
            onLandscapeZoomChange={handleLandscapeZoomChange}
            landscapeZoomActionsRef={landscapeZoomActionsRef}
            apartmentZoomByType={apartmentZoomByType}
            onApartmentZoomChange={handleApartmentZoomChange}
            showDragPrompt={isDragPromptActive}
            onApartmentScrub={handleApartmentScrub}
            hideScrubberPrompt={tourActive && isCurrentTourStepAvailable}
            onLandscapeReady={handleLandscapeReady}
          />

          {enableApartments && (
            <ApartmentCarousel
              apartments={apartments}
              cardOrder={cardOrder}
              onChangeOrder={setCardOrder}
              selectedApartmentId={isCsvBuilding ? selectedApartmentType : selectedApartmentId}
              onSelectApartment={handleSelectApartmentType}
              isOpen={isCarouselOpen}
              onToggle={handleToggleCarousel}
              viewerSize={viewerSize}
            />
          )}

          <FullscreenOnboarding
            visible={showOnboarding}
            onDismiss={dismissOnboarding}
          />

          <ApartmentOnboardingHint
            visible={showApartmentHint && enableApartments && !showOnboarding && !tourActive}
            targetRef={apartmentsButtonRef}
            containerRef={viewerRef}
            isCompactLandscape={isCompactHeight}
          />

          <GuidedTour
            active={tourActive}
            steps={GUIDED_TOUR_STEPS}
            currentStepIndex={tourStepIndex}
            stepAvailable={isCurrentTourStepAvailable}
            containerRef={viewerRef}
            isCompactLandscape={isCompactHeight}
            onNext={handleTourNext}
            onBack={handleTourBack}
            onSkip={handleDismissTour}
            onClose={handleDismissTour}
          />

          <BottomControls
            onResetNorth={handleResetNorth}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            enableFullscreen={enableFullscreen}
            showOnboarding={showOnboarding}
            onDismissOnboarding={dismissOnboarding}
            showRotateHint={showRotateHint}
            onDismissRotateHint={() => setShowRotateHint(false)}
            compactHeight={isCompactHeight}
            hidden={hideBottomControlsForSheet}
            bottomOffsetPx={bottomControlsSheetOffset}
            alignEnd={viewMode === 'building' && sheetMetrics.isBottomSheet && sheetSnap === 'half'}
            showZoomControls={viewMode === 'landscape'}
            zoomScale={landscapeZoom.scale}
            onZoomIn={handleLandscapeZoomIn}
            onZoomOut={handleLandscapeZoomOut}
            onResetZoom={handleLandscapeResetZoom}
          />

          {activePanorama && (
            <Suspense
              fallback={
                <div className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(21,22,20,0.92)]">
                  <div className="glass-surface flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-medium text-[var(--brand-ivory)] shadow-xl sm:text-sm">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-gold)]" aria-hidden="true" />
                    <span>Loading {activePanorama.roomName || 'Panorama'}…</span>
                  </div>
                </div>
              }
            >
              <LazyPanoramaViewer
                src={activePanorama.src}
                assetStem={activePanorama.assetStem}
                roomName={activePanorama.roomName}
                initialDirection={activePanorama.initialDirection}
                onClose={handleClosePanorama}
              />
            </Suspense>
          )}
        </div>
      </div>
    </div>
  );
}
