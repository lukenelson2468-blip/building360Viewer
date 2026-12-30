import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { X } from 'lucide-react';
import { BUILDING_HDRI_ASSET } from '../lib/imageSequences';

/**
 * Configurable vertical floor proportions and selectable residential floor bounds.
 * Change `firstSelectableFloor` to 2 when Floor 2 should become interactive.
 */
export const FLOOR_CONFIG = {
  groundHeight: 4.5,
  firstFloorHeight: 4.0,
  residentialHeight: 3.2,
  totalResidentialFloors: 29, // Physical residential storeys: Floor 2..30
  firstPhysicalResidentialFloor: 2,
  firstSelectableFloor: 2,
  lastSelectableFloor: 30,
  bottomInsetRatio: 0.08,
  topInsetRatio: 0.07,
  verticalOffsetRatio: 0.0
};

/**
 * Configurable status colors and labels mapped from CSV availability.
 */
export const STATUS_CONFIG = {
  available: {
    color: '#22C55E',
    label: 'Available',
    bgTint: 'rgba(34, 197, 94, 0.24)',
    borderColor: 'rgba(34, 197, 94, 0.80)',
    glowColor: 'rgba(34, 197, 94, 0.25)'
  },
  reserved: {
    color: '#FACC15',
    label: 'Reserved',
    bgTint: 'rgba(250, 204, 21, 0.22)',
    borderColor: 'rgba(250, 204, 21, 0.82)',
    glowColor: 'rgba(250, 204, 21, 0.24)'
  },
  sold: {
    color: '#EF4444',
    label: 'Sold',
    bgTint: 'rgba(239, 68, 68, 0.22)',
    borderColor: 'rgba(239, 68, 68, 0.80)',
    glowColor: 'rgba(239, 68, 68, 0.24)'
  },
  unknown: {
    color: '#9CA3AF',
    label: 'Unknown',
    bgTint: 'rgba(156, 163, 175, 0.20)',
    borderColor: 'rgba(156, 163, 175, 0.55)',
    glowColor: 'rgba(156, 163, 175, 0.16)'
  }
};

/**
 * Central lighting and HDRI IBL settings for IsolatedBuildingView so brightness,
 * reflections, rotation, exposure, and fill balance can be tuned from one object.
 */
export const LIGHTING_CONFIG = {
  ambientColor: 0xffffff,
  ambientIntensity: 0.95,
  hemiSkyColor: 0xeef2ff,
  hemiGroundColor: 0x94a3b8,
  hemiIntensity: 0.9,
  sunColor: 0xfff4e5,
  sunIntensity: 2.35,
  fillColor: 0xe5efff,
  fillIntensity: 1.0,
  rimColor: 0xffffff,
  rimIntensity: 0.75,
  envIntensity: 1.25,
  envRotationY: 0,
  toneMappingExposure: 1.08
};

function computePhysicalFloorY(floorNumber, sizeY) {
  const {
    groundHeight,
    firstFloorHeight,
    residentialHeight,
    totalResidentialFloors,
    firstPhysicalResidentialFloor,
    bottomInsetRatio,
    topInsetRatio,
    verticalOffsetRatio
  } = FLOOR_CONFIG;

  const totalPhysicalHeight =
    groundHeight + firstFloorHeight + totalResidentialFloors * residentialHeight;

  const floorCenter =
    groundHeight +
    firstFloorHeight +
    (floorNumber - firstPhysicalResidentialFloor + 0.5) * residentialHeight;

  const normalizedHeight = floorCenter / totalPhysicalHeight;
  const usableHeight = sizeY * (1 - bottomInsetRatio - topInsetRatio);
  const modelMinY = -sizeY / 2;

  return (
    modelMinY +
    sizeY * bottomInsetRatio +
    normalizedHeight * usableHeight +
    sizeY * verticalOffsetRatio
  );
}

function resolveUnfilteredFloorAvailability(floorApartments) {
  if (!Array.isArray(floorApartments) || floorApartments.length === 0) {
    return 'unknown';
  }
  if (floorApartments.some((apt) => apt.availability === 'available')) {
    return 'available';
  }
  if (floorApartments.some((apt) => apt.availability === 'reserved')) {
    return 'reserved';
  }
  if (floorApartments.every((apt) => apt.availability === 'sold')) {
    return 'sold';
  }
  return 'unknown';
}

export function IsolatedBuildingView({
  modelUrl,
  apartments = [],
  selectedApartmentType = null,
  selectedFloor: controlledSelectedFloor,
  onClearApartmentType,
  onFloorSelect,
  isActive = true,
  hideOverlays = false,
  resetNorthTrigger = 0,
  onAzimuthChange
}) {
  const containerRef = useRef(null);

  const [loadProgress, setLoadProgress] = useState(0);
  const [loadMode, setLoadMode] = useState('pending'); // 'pending' | 'determinate' | 'indeterminate'
  const [isLoading, setIsLoading] = useState(true);
  const [showLoadingOverlay, setShowLoadingOverlay] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isLoading) {
      setShowLoadingOverlay(true);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setShowLoadingOverlay(false);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  const [internalSelectedFloor, setInternalSelectedFloor] = useState(null);
  const isControlledFloor = controlledSelectedFloor !== undefined;
  const selectedFloor = isControlledFloor ? controlledSelectedFloor : internalSelectedFloor;
  const setSelectedFloor = useCallback(
    (next) => {
      if (!isControlledFloor) {
        setInternalSelectedFloor(next);
      }
    },
    [isControlledFloor]
  );
  const [physicalFloorMap, setPhysicalFloorMap] = useState(() => new Map());

  const buildingSizeRef = useRef(new THREE.Vector3());
  const buildingMaxDimRef = useRef(1);
  const markerDataRef = useRef([]);
  const markerRefsMap = useRef(new Map());
  const updateMarkersFnRef = useRef(null);
  const requestRenderRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const initialCameraPosRef = useRef(null);
  const initialAzimuthRef = useRef(0);
  const buildingLoadedRef = useRef(false);
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;
  const onAzimuthChangeRef = useRef(onAzimuthChange);
  onAzimuthChangeRef.current = onAzimuthChange;

  // Group all residential inventory by eligible floor number without mutating or reloading 3D assets.
  const floorRecordsByNumber = useMemo(() => {
    const map = new Map();
    if (!Array.isArray(apartments)) return map;

    for (const apt of apartments) {
      const floorNum = Number(apt.floor);
      if (
        !Number.isInteger(floorNum) ||
        floorNum < FLOOR_CONFIG.firstSelectableFloor ||
        floorNum > FLOOR_CONFIG.lastSelectableFloor
      ) {
        continue;
      }
      if (!map.has(floorNum)) {
        map.set(floorNum, []);
      }
      map.get(floorNum).push(apt);
    }
    return map;
  }, [apartments]);

  // Compute filtered visible floor markers + physical world Y coordinates.
  const visibleFloorMarkers = useMemo(() => {
    if (physicalFloorMap.size === 0 || floorRecordsByNumber.size === 0) {
      return [];
    }

    const sortedFloors = Array.from(floorRecordsByNumber.keys()).sort((a, b) => a - b);
    const markers = [];

    for (const floorNumber of sortedFloors) {
      const floorApartments = floorRecordsByNumber.get(floorNumber) ?? [];
      const physicalY = physicalFloorMap.get(floorNumber);
      if (typeof physicalY !== 'number') continue;

      let matchingApartment = null;
      let filteredApartments = floorApartments;
      let availability = 'unknown';

      if (selectedApartmentType) {
        matchingApartment =
          floorApartments.find(
            (apt) =>
              apt.type === selectedApartmentType ||
              (typeof apt.bedrooms === 'number' &&
                `${apt.bedrooms}BHK` === selectedApartmentType)
          ) ?? null;

        if (!matchingApartment) {
          continue;
        }
        filteredApartments = [matchingApartment];
        availability = matchingApartment.availability || 'unknown';
      } else {
        availability = resolveUnfilteredFloorAvailability(floorApartments);
      }

      const statusMeta = STATUS_CONFIG[availability] ?? STATUS_CONFIG.unknown;
      const ariaLabel = selectedApartmentType
        ? `Floor ${floorNumber} · ${selectedApartmentType} · ${statusMeta.label}`
        : `Floor ${floorNumber} · ${statusMeta.label}`;

      markers.push({
        floorNumber,
        label: String(floorNumber),
        y: physicalY,
        availability,
        statusMeta,
        ariaLabel,
        matchingApartment,
        apartments: floorApartments,
        filteredApartments
      });
    }

    return markers;
  }, [physicalFloorMap, floorRecordsByNumber, selectedApartmentType]);

  // Keep projection ref synced without restarting Three.js scene or OrbitControls
  markerDataRef.current = visibleFloorMarkers;

  // Synchronously project newly filtered floor buttons before paint so there is zero frame lag
  useLayoutEffect(() => {
    updateMarkersFnRef.current?.();
  }, [visibleFloorMarkers]);

  // Clear stale floor selection if the active filter excludes it or modelUrl changes
  useEffect(() => {
    if (selectedFloor === null) return;
    const stillVisible = visibleFloorMarkers.some(
      (marker) => marker.floorNumber === selectedFloor
    );
    if (!stillVisible) {
      setSelectedFloor(null);
    }
  }, [visibleFloorMarkers, selectedFloor]);

  useEffect(() => {
    setSelectedFloor(null);
  }, [modelUrl]);

  useEffect(() => {
    if (resetNorthTrigger === 0) return;
    if (
      !buildingLoadedRef.current ||
      !controlsRef.current ||
      !cameraRef.current ||
      !initialCameraPosRef.current
    ) {
      return;
    }
    cameraRef.current.position.copy(initialCameraPosRef.current);
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
    onAzimuthChangeRef.current?.(0);
    requestRenderRef.current?.();
  }, [resetNorthTrigger]);

  useEffect(() => {
    if (isActive) {
      requestRenderRef.current?.();
    }
  }, [isActive]);

  const handleFloorButtonClick = useCallback(
    (marker) => {
      setSelectedFloor(marker.floorNumber);
      const payload = {
        floorNumber: marker.floorNumber,
        apartmentType: selectedApartmentType ?? null,
        apartmentId: selectedApartmentType
          ? marker.matchingApartment?.id ?? null
          : marker.apartments.length === 1
            ? marker.apartments[0].id
            : null,
        availability: marker.availability,
        apartments: marker.apartments
      };
      onFloorSelect?.(payload);
    },
    [selectedApartmentType, onFloorSelect]
  );

  // One-time Three.js scene setup keyed only by modelUrl
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    markerRefsMap.current.clear();
    setPhysicalFloorMap(new Map());
    setSelectedFloor(null);

    if (!modelUrl) {
      setIsLoading(false);
      setError('No 3D model has been assigned to this building.');
      return undefined;
    }

    setIsLoading(true);
    setShowLoadingOverlay(true);
    setLoadProgress(0);
    setLoadMode('pending');
    setError('');

    let disposed = false;
    let rafId = null;
    let loadedModel = null;
    let sceneDirty = true;
    let finishTimerId = null;
    let finishRafId = null;
    let indeterminateTimerId = null;

    const hdriNeeded = Boolean(BUILDING_HDRI_ASSET?.url);
    const loadState = {
      gltfLoaded: 0,
      gltfTotal: 0,
      gltfDone: false,
      hdriLoaded: 0,
      hdriTotal: 0,
      hdriDone: !hdriNeeded,
      hdriEnvReady: !hdriNeeded,
      hasDeterminate: false,
      lastReportedPct: -1,
      finishing: false
    };

    indeterminateTimerId = window.setTimeout(() => {
      if (disposed || loadState.finishing || loadState.hasDeterminate) return;
      setLoadMode('indeterminate');
    }, 350);

    const scheduleFinishLoading = () => {
      if (disposed || loadState.finishing) return;
      loadState.finishing = true;
      if (indeterminateTimerId !== null) {
        window.clearTimeout(indeterminateTimerId);
        indeterminateTimerId = null;
      }

      if (loadState.hasDeterminate) {
        loadState.lastReportedPct = 100;
        setLoadProgress(100);
        setLoadMode('determinate');
      } else {
        setLoadProgress(100);
        setLoadMode('done-indeterminate');
      }

      // Render the initial ready frame behind the overlay before fading it out
      finishRafId = requestAnimationFrame(() => {
        if (disposed) return;
        if (isActiveRef.current) {
          updateMarkersFnRef.current?.();
          renderer.render(scene, camera);
          sceneDirty = false;
        }
        finishTimerId = window.setTimeout(() => {
          if (disposed) return;
          setIsLoading(false);
        }, 160);
      });
    };

    const syncLoadProgress = () => {
      if (disposed || loadState.finishing) return;

      if (loadState.gltfDone && loadState.hdriEnvReady) {
        scheduleFinishLoading();
        return;
      }

      // Wait until the primary building asset has a known total size before computing a percentage
      if (!loadState.gltfDone && loadState.gltfTotal <= 0) {
        if (loadState.gltfLoaded > 0 && !loadState.hasDeterminate) {
          if (indeterminateTimerId !== null) {
            window.clearTimeout(indeterminateTimerId);
            indeterminateTimerId = null;
          }
          setLoadMode('indeterminate');
        }
        return;
      }

      // If GLTF finished without a known total and HDRI also lacks a known total, stay indeterminate
      if (loadState.gltfDone && loadState.gltfTotal <= 0) {
        if (hdriNeeded && !loadState.hdriDone && loadState.hdriTotal <= 0) {
          if (!loadState.hasDeterminate) {
            setLoadMode('indeterminate');
          }
          return;
        }
      }

      const gltfTotal = loadState.gltfTotal > 0 ? loadState.gltfTotal : 0;
      const gltfLoaded = loadState.gltfDone
        ? gltfTotal
        : Math.min(loadState.gltfLoaded, gltfTotal);

      const hdriTotal = hdriNeeded && loadState.hdriTotal > 0 ? loadState.hdriTotal : 0;
      const hdriLoaded = !hdriNeeded || hdriTotal <= 0
        ? 0
        : loadState.hdriDone
          ? hdriTotal
          : Math.min(loadState.hdriLoaded, hdriTotal);

      const effectiveTotal = gltfTotal + hdriTotal;
      if (effectiveTotal <= 0) {
        if (!loadState.hasDeterminate) {
          setLoadMode('indeterminate');
        }
        return;
      }

      const effectiveLoaded = gltfLoaded + hdriLoaded;
      const rawPct = Math.round((effectiveLoaded / effectiveTotal) * 100);
      const clampedPct = Math.min(99, Math.max(0, rawPct));
      const monotonicPct =
        loadState.lastReportedPct >= 0
          ? Math.max(loadState.lastReportedPct, clampedPct)
          : clampedPct;

      if (!loadState.hasDeterminate) {
        loadState.hasDeterminate = true;
        if (indeterminateTimerId !== null) {
          window.clearTimeout(indeterminateTimerId);
          indeterminateTimerId = null;
        }
        setLoadMode('determinate');
      }

      if (monotonicPct !== loadState.lastReportedPct) {
        loadState.lastReportedPct = monotonicPct;
        setLoadProgress(monotonicPct);
      }
    };
    const markSceneDirty = () => {
      sceneDirty = true;
    };
    requestRenderRef.current = markSceneDirty;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(12, 7, 14);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHTING_CONFIG.toneMappingExposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    container.appendChild(renderer.domElement);

    // Lightweight neutral fallback IBL immediately; replaced once scene HDRI (.exr / .hdr) finishes loading
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnvironment = new RoomEnvironment();
    let activeEnvTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
    roomEnvironment.dispose();
    scene.environment = activeEnvTarget.texture;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = LIGHTING_CONFIG.envIntensity;
    }
    if (scene.environmentRotation) {
      scene.environmentRotation.set(0, LIGHTING_CONFIG.envRotationY, 0);
    }

    if (BUILDING_HDRI_ASSET?.url) {
      const hdriLoader =
        BUILDING_HDRI_ASSET.extension === 'hdr' ? new RGBELoader() : new EXRLoader();

      hdriLoader.load(
        BUILDING_HDRI_ASSET.url,
        (hdriTexture) => {
          if (disposed) {
            hdriTexture.dispose();
            return;
          }
          loadState.hdriDone = true;
          if (loadState.hdriTotal > 0 && loadState.hdriLoaded < loadState.hdriTotal) {
            loadState.hdriLoaded = loadState.hdriTotal;
          }
          hdriTexture.mapping = THREE.EquirectangularReflectionMapping;
          const hdriEnvTarget = pmremGenerator.fromEquirectangular(hdriTexture);
          hdriTexture.dispose();

          const previousTarget = activeEnvTarget;
          activeEnvTarget = hdriEnvTarget;

          // Apply HDRI strictly as IBL lighting/reflections while keeping black scene.background
          scene.environment = hdriEnvTarget.texture;
          if ('environmentIntensity' in scene) {
            scene.environmentIntensity = LIGHTING_CONFIG.envIntensity;
          }
          if (scene.environmentRotation) {
            scene.environmentRotation.set(0, LIGHTING_CONFIG.envRotationY, 0);
          }

          previousTarget?.dispose();
          loadState.hdriEnvReady = true;
          markSceneDirty();
          syncLoadProgress();
        },
        (progressEvent) => {
          if (disposed) return;
          loadState.hdriLoaded = progressEvent.loaded || 0;
          if (progressEvent.lengthComputable && progressEvent.total > 0) {
            loadState.hdriTotal = progressEvent.total;
          }
          syncLoadProgress();
        },
        () => {
          if (disposed) return;
          // Retain neutral RoomEnvironment IBL fallback gracefully if HDRI fails
          loadState.hdriDone = true;
          loadState.hdriEnvReady = true;
          syncLoadProgress();
        }
      );
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.addEventListener('change', markSceneDirty);

    // 360-degree architectural lighting setup (single shadow-casting key light)
    const ambientFill = new THREE.AmbientLight(
      LIGHTING_CONFIG.ambientColor,
      LIGHTING_CONFIG.ambientIntensity
    );
    scene.add(ambientFill);

    const hemiFill = new THREE.HemisphereLight(
      LIGHTING_CONFIG.hemiSkyColor,
      LIGHTING_CONFIG.hemiGroundColor,
      LIGHTING_CONFIG.hemiIntensity
    );
    scene.add(hemiFill);

    const sunLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.sunColor,
      LIGHTING_CONFIG.sunIntensity
    );
    sunLight.position.set(25, 40, 20);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.fillColor,
      LIGHTING_CONFIG.fillIntensity
    );
    fillLight.position.set(-22, 18, -20);
    fillLight.castShadow = false;
    scene.add(fillLight);
    scene.add(fillLight.target);

    const rimLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.rimColor,
      LIGHTING_CONFIG.rimIntensity
    );
    rimLight.position.set(0, 28, -32);
    rimLight.castShadow = false;
    scene.add(rimLight);
    scene.add(rimLight.target);

    const gltfLoader = new GLTFLoader();

    gltfLoader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        buildingSizeRef.current.copy(size);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        buildingMaxDimRef.current = maxDim;

        model.position.sub(center);

        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        scene.add(model);
        loadedModel = model;

        // Precompute full set of physical floor Y heights independent of filtering
        const floorHeights = new Map();
        for (
          let floor = FLOOR_CONFIG.firstPhysicalResidentialFloor;
          floor <= FLOOR_CONFIG.lastSelectableFloor;
          floor += 1
        ) {
          floorHeights.set(floor, computePhysicalFloorY(floor, size.y));
        }
        setPhysicalFloorMap(floorHeights);

        // Camera framing
        const fovRad = (camera.fov * Math.PI) / 180;
        const dist = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.45;
        camera.position.set(dist * 0.75, dist * 0.4, dist * 0.85);
        camera.near = Math.max(0.05, maxDim * 0.002);
        camera.far = maxDim * 50;
        camera.updateProjectionMatrix();

        // Scale key, fill, and rim lights relative to loaded building dimensions
        sunLight.position.set(maxDim * 1.2, maxDim * 1.8, maxDim * 0.9);
        sunLight.target.position.set(0, 0, 0);
        sunLight.shadow.camera.near = maxDim * 0.1;
        sunLight.shadow.camera.far = maxDim * 6;
        const halfExtent = maxDim * 0.85;
        sunLight.shadow.camera.left = -halfExtent;
        sunLight.shadow.camera.right = halfExtent;
        sunLight.shadow.camera.top = halfExtent;
        sunLight.shadow.camera.bottom = -halfExtent;
        sunLight.shadow.camera.updateProjectionMatrix();

        fillLight.position.set(-maxDim * 1.15, maxDim * 0.85, -maxDim * 0.95);
        fillLight.target.position.set(0, 0, 0);

        rimLight.position.set(maxDim * 0.15, maxDim * 1.1, -maxDim * 1.4);
        rimLight.target.position.set(0, 0, 0);

        controls.target.set(0, 0, 0);
        controls.minDistance = maxDim * 0.35;
        controls.maxDistance = maxDim * 6;
        controls.update();
        controls.saveState();
        controls.reset();
        camera.updateMatrixWorld(true);

        initialCameraPosRef.current = camera.position.clone();
        initialAzimuthRef.current = controls.getAzimuthalAngle();
        buildingLoadedRef.current = true;
        onAzimuthChangeRef.current?.(0);
        markSceneDirty();
        loadState.gltfDone = true;
        if (loadState.gltfTotal > 0 && loadState.gltfLoaded < loadState.gltfTotal) {
          loadState.gltfLoaded = loadState.gltfTotal;
        }
        syncLoadProgress();
      },
      (progressEvent) => {
        if (disposed) return;
        loadState.gltfLoaded = progressEvent.loaded || 0;
        if (progressEvent.lengthComputable && progressEvent.total > 0) {
          loadState.gltfTotal = progressEvent.total;
        }
        syncLoadProgress();
      },
      () => {
        if (disposed) return;
        if (indeterminateTimerId !== null) {
          window.clearTimeout(indeterminateTimerId);
          indeterminateTimerId = null;
        }
        if (finishTimerId !== null) {
          window.clearTimeout(finishTimerId);
          finishTimerId = null;
        }
        if (finishRafId !== null) {
          cancelAnimationFrame(finishRafId);
          finishRafId = null;
        }
        setError('Failed to load building 3D model.');
        setIsLoading(false);
        setShowLoadingOverlay(false);
      }
    );

    const handleResize = () => {
      if (!container || disposed) return;
      const nextW = Math.max(1, container.clientWidth);
      const nextH = Math.max(1, container.clientHeight);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
      markSceneDirty();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const projVecA = new THREE.Vector3();
    const projVecB = new THREE.Vector3();
    const markerVec = new THREE.Vector3();
    let lastReportedDeg = 0;

    const projectMarkerButtons = () => {
      camera.updateMatrixWorld();
      const cW = container.clientWidth;
      const cH = container.clientHeight;
      const bSize = buildingSizeRef.current;
      const bMaxDim = buildingMaxDimRef.current;
      const markerX = bSize.x / 2 + bMaxDim * 0.025;

      // Measure current screen pixel spacing for one physical residential storey
      const ySampleMid = computePhysicalFloorY(16, bSize.y);
      const ySampleNext = computePhysicalFloorY(17, bSize.y);
      projVecA.set(markerX, ySampleMid, 0).project(camera);
      projVecB.set(markerX, ySampleNext, 0).project(camera);
      const storeyPitchPx = Math.abs(
        ((-projVecA.y * 0.5 + 0.5) * cH) - ((-projVecB.y * 0.5 + 0.5) * cH)
      );

      let btnSize = 26;
      let staggerCols = 1;
      let staggerStep = 0;
      let fontSize = '11px';

      if (storeyPitchPx < 11.5) {
        btnSize = 18;
        staggerCols = 3;
        staggerStep = 20;
        fontSize = '9.5px';
      } else if (storeyPitchPx < 26) {
        btnSize = 20;
        staggerCols = 2;
        staggerStep = 22;
        fontSize = '10px';
      }

      const markers = markerDataRef.current;
      for (let i = 0; i < markers.length; i += 1) {
        const marker = markers[i];
        const element = markerRefsMap.current.get(marker.floorNumber);
        if (!element) continue;

        markerVec.set(markerX, marker.y, 0);
        const projected = markerVec.project(camera);

        const visible =
          projected.z >= -1 &&
          projected.z <= 1 &&
          projected.x >= -1 &&
          projected.x <= 1 &&
          projected.y >= -1 &&
          projected.y <= 1;

        element.style.display = visible ? 'flex' : 'none';

        if (visible) {
          const rawX = (projected.x * 0.5 + 0.5) * cW;
          const rawY = (-projected.y * 0.5 + 0.5) * cH;

          const staggerCol = staggerCols > 1 ? marker.floorNumber % staggerCols : 0;
          const offsetX = staggerCol * staggerStep;
          const clampedX = Math.max(
            btnSize / 2 + 8,
            Math.min(cW - btnSize / 2 - 8, rawX + offsetX)
          );
          const clampedY = Math.max(
            btnSize / 2 + 8,
            Math.min(cH - btnSize / 2 - 8, rawY)
          );

          element.style.width = `${btnSize}px`;
          element.style.height = `${btnSize}px`;
          element.style.fontSize = fontSize;
          element.style.left = `${clampedX}px`;
          element.style.top = `${clampedY}px`;
        }
      }
    };

    updateMarkersFnRef.current = projectMarkerButtons;

    const animate = () => {
      if (disposed) return;

      if (isActiveRef.current) {
        const controlsMoved = controls.update();

        if (sceneDirty || controlsMoved) {
          sceneDirty = false;
          if (buildingLoadedRef.current && onAzimuthChangeRef.current) {
            const deg =
              ((controls.getAzimuthalAngle() - initialAzimuthRef.current) * 180) / Math.PI;
            if (Math.abs(deg - lastReportedDeg) >= 0.25) {
              lastReportedDeg = deg;
              onAzimuthChangeRef.current(deg);
            }
          }

          projectMarkerButtons();
          renderer.render(scene, camera);
        }
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (finishRafId !== null) cancelAnimationFrame(finishRafId);
      if (finishTimerId !== null) window.clearTimeout(finishTimerId);
      if (indeterminateTimerId !== null) window.clearTimeout(indeterminateTimerId);

      resizeObserver.disconnect();
      updateMarkersFnRef.current = null;
      requestRenderRef.current = null;
      controls.removeEventListener('change', markSceneDirty);
      controlsRef.current = null;
      cameraRef.current = null;
      buildingLoadedRef.current = false;
      controls.dispose();

      scene.environment = null;
      activeEnvTarget?.dispose();
      pmremGenerator.dispose();

      if (loadedModel) {
        const geometries = new Set();
        const materials = new Set();
        const textures = new Set();

        loadedModel.traverse((obj) => {
          if (obj.geometry) geometries.add(obj.geometry);
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((mat) => {
              materials.add(mat);
              Object.values(mat).forEach((val) => {
                if (val && val.isTexture) textures.add(val);
              });
            });
          }
        });

        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        textures.forEach((t) => t.dispose());
      }

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  return (
    <div className="relative h-full w-full touch-none bg-black">
      <div ref={containerRef} className="h-full w-full" />

      {/* Floor projection buttons keyed stably by physical floorNumber */}
      <div
        aria-label="Residential floor markers"
        aria-hidden={hideOverlays}
        data-tour="floor-selector"
        className={`pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-200 ${
          hideOverlays ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {visibleFloorMarkers.map((floor) => {
          const isSelected = selectedFloor === floor.floorNumber;
          const { statusMeta } = floor;

          return (
            <button
              key={floor.floorNumber}
              type="button"
              data-floor-number={floor.floorNumber}
              data-availability={floor.availability}
              tabIndex={hideOverlays ? -1 : 0}
              ref={(element) => {
                if (element) {
                  markerRefsMap.current.set(floor.floorNumber, element);
                } else {
                  markerRefsMap.current.delete(floor.floorNumber);
                }
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => !hideOverlays && handleFloorButtonClick(floor)}
              aria-label={floor.ariaLabel}
              aria-pressed={isSelected}
              title={floor.ariaLabel}
              style={{
                backgroundColor: isSelected
                  ? 'rgba(21, 22, 20, 0.94)'
                  : statusMeta.bgTint,
                borderColor: isSelected ? '#C8A46D' : statusMeta.borderColor,
                boxShadow: isSelected
                  ? `0 0 0 2px rgba(200, 164, 109, 0.45), 0 4px 14px rgba(0, 0, 0, 0.5)`
                  : `0 0 10px ${statusMeta.glowColor}, 0 2px 8px rgba(0, 0, 0, 0.35)`
              }}
              className={`${
                hideOverlays ? 'pointer-events-none' : 'pointer-events-auto'
              } absolute hidden -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border font-semibold leading-none text-[var(--brand-ivory)] backdrop-blur-md transition-[background-color,border-color,transform,box-shadow] duration-150 hover:scale-110 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] active:scale-95`}
            >
              {floor.label}
            </button>
          );
        })}
      </div>

      {/* Active filter chip + compact availability legend */}
      <div
        aria-hidden={hideOverlays}
        className={`pointer-events-none absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.625rem,env(safe-area-inset-left))] z-20 flex flex-col items-start gap-2 transition-opacity duration-200 sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:left-[max(1rem,env(safe-area-inset-left))] ${
          hideOverlays ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {selectedApartmentType && (
          <div
            role="status"
            aria-label={`Filtered by ${selectedApartmentType}`}
            className={`glass-surface ${
              hideOverlays ? 'pointer-events-none' : 'pointer-events-auto'
            } inline-flex items-center gap-2 rounded-full border-[var(--brand-gold-border-strong)] py-1 pl-3 pr-1.5 text-xs font-medium text-[var(--brand-ivory)] shadow-[0_8px_24px_rgba(0,0,0,0.38)]`}
          >
            <span className="text-[var(--brand-gold)]">{selectedApartmentType}</span>
            <button
              type="button"
              onClick={onClearApartmentType}
              tabIndex={hideOverlays ? -1 : 0}
              aria-label={`Clear ${selectedApartmentType} filter`}
              title="Clear apartment filter"
              className="flex h-5 w-5 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-ivory)] transition duration-150 hover:bg-[rgba(200,164,109,0.28)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}

        <div
          aria-label="Floor availability legend"
          className="glass-surface pointer-events-auto hidden items-center gap-3 rounded-full px-3 py-1.5 text-[11px] font-medium text-[var(--brand-ivory)]/95 shadow-[0_6px_20px_rgba(0,0,0,0.34)] sm:inline-flex"
        >
          {(['available', 'reserved', 'sold']).map((statusKey) => (
            <span key={statusKey} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                style={{ backgroundColor: STATUS_CONFIG[statusKey].color }}
                className="h-2 w-2 rounded-full"
              />
              <span>{STATUS_CONFIG[statusKey].label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Minimalist loading progress indicator */}
      {showLoadingOverlay && !error && (
        <div
          data-loading={isLoading ? 'true' : 'false'}
          aria-hidden={!isLoading}
          className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[rgba(21,22,20,0.72)] backdrop-blur-[4px] transition-opacity duration-300 ease-out ${
            isLoading ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="w-[min(76vw,300px)] sm:w-[320px]">
            <div className="mb-2 flex items-baseline justify-between gap-4 text-xs font-medium tracking-[0.06em] text-[var(--brand-ivory)] sm:text-[13px]">
              <span>Loading building</span>
              {loadMode === 'determinate' && (
                <span className="tabular-nums text-[var(--brand-gold)]">{loadProgress}%</span>
              )}
            </div>
            <div
              role="progressbar"
              aria-label="Loading building"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={loadMode === 'determinate' ? loadProgress : undefined}
              className="relative h-[3px] w-full overflow-hidden rounded-full bg-[rgba(200,164,109,0.2)]"
            >
              {loadMode === 'indeterminate' ? (
                <div className="loading-bar-indeterminate h-full rounded-full bg-[var(--brand-gold)]" />
              ) : (
                <div
                  className="h-full w-full origin-left rounded-full bg-[var(--brand-gold)] transition-transform duration-150 ease-out will-change-transform"
                  style={{ transform: `scaleX(${loadProgress / 100})` }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-red-500/40 bg-red-950/80 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
    </div>
  );
}
