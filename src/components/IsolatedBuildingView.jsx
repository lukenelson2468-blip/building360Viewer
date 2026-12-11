

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Loader2 } from 'lucide-react';
import { FloorModelViewer } from './FloorModelViewer';
import heroBuildingUrl from '../3DFiles/HeroBuilding.glb?url';
import groundFloorModel from '../3DFiles/Floors/porcheGLB.glb?url';
  const floorModelUrls = {
  0: groundFloorModel,
  1: groundFloorModel,
  2: groundFloorModel,
  3: groundFloorModel,
  4: groundFloorModel,
  5: groundFloorModel,
  6: groundFloorModel,
  7: groundFloorModel,
  8: groundFloorModel,
  9: groundFloorModel,
  10: groundFloorModel,
  11: groundFloorModel,
  12: groundFloorModel,
  13: groundFloorModel,
  14: groundFloorModel,
  15: groundFloorModel,
  16: groundFloorModel
}; 

export function IsolatedBuildingView({ resetNorthTrigger = 0, onAzimuthChange }) {
  const containerRef = useRef(null);

  const [loadingText, setLoadingText] = useState('Loading 3D building…');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [floorButtons, setFloorButtons] = useState([]);
  const [selectedFloor, setSelectedFloor] = useState(null);

  const markerDataRef = useRef([]);
  const markerRefs = useRef([]);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const initialCameraPosRef = useRef(null);
  const initialAzimuthRef = useRef(0);
  const buildingLoadedRef = useRef(false);
  const modalOpenRef = useRef(false);
  const onAzimuthChangeRef = useRef(onAzimuthChange);
  onAzimuthChangeRef.current = onAzimuthChange;

  useEffect(() => {
    if (resetNorthTrigger === 0) return;
    if (!buildingLoadedRef.current || !controlsRef.current || !cameraRef.current || !initialCameraPosRef.current) {
      return;
    }
    cameraRef.current.position.copy(initialCameraPosRef.current);
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
    onAzimuthChangeRef.current?.(0);
  }, [resetNorthTrigger]);

  useEffect(() => {
    const isOpen = selectedFloor !== null;
    modalOpenRef.current = isOpen;
    if (controlsRef.current) {
      controlsRef.current.enabled = !isOpen;
    }
  }, [selectedFloor]);

  useEffect(() => {
    if (selectedFloor === null) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedFloor(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedFloor]);
 

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let disposed = false;
    let rafId = null;
    let loadedModel = null;

    // Building dimensions accessible throughout the effect
    const buildingSize = new THREE.Vector3();
    let buildingMaxDim = 1;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(
      45,
      width / height,
      0.1,
      1000
    );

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
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    container.appendChild(renderer.domElement);

    // Camera controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;

    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);

    // Prevent camera from going underneath the building
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;

    // Lighting
    const ambientFill = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(ambientFill);

    const hemiFill = new THREE.HemisphereLight(
      0xfff5e4,
      0x1e293b,
      0.45
    );
    scene.add(hemiFill);

    const sunLight = new THREE.DirectionalLight(0xfff4de, 3.2);
    sunLight.position.set(25, 40, 20);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.bias = -0.0005;

    scene.add(sunLight);
    scene.add(sunLight.target);

    // Load building
    const gltfLoader = new GLTFLoader();

    gltfLoader.load(
      heroBuildingUrl,

      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;

        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        // Store dimensions before centering the model
        buildingSize.copy(size);
        buildingMaxDim = Math.max(size.x, size.y, size.z) || 1;

        model.position.sub(center);

        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        scene.add(model);
        loadedModel = model;

        const maxDim = buildingMaxDim;

        // Create 17 floor markers
        const floorCount = 17;

        const markers = Array.from({ length: floorCount }, (_, i) => {
          let label;

          if (i === 0) {
            label = 'Ground';
          } else if (i === 1) {
            label = '1st Floor';
          } else {
            label = `${i}`;
          }

          return {
            id: i,
            label,
            y: -size.y / 2 + size.y * ((i + 0.5) / floorCount)
          };
        });

        markerDataRef.current = markers;
        setFloorButtons(markers);

        // Camera positioning
        const fovRad = (camera.fov * Math.PI) / 180;

        const dist =
          (maxDim / (2 * Math.tan(fovRad / 2))) * 1.45;

        camera.position.set(
          dist * 0.75,
          dist * 0.4,
          dist * 0.85
        );

        camera.near = Math.max(0.05, maxDim * 0.002);
        camera.far = maxDim * 50;
        camera.updateProjectionMatrix();

        // Scale sun lamp and shadow frustum
        sunLight.position.set(
          maxDim * 1.2,
          maxDim * 1.8,
          maxDim * 0.9
        );

        sunLight.target.position.set(0, 0, 0);

        sunLight.shadow.camera.near = maxDim * 0.1;
        sunLight.shadow.camera.far = maxDim * 6;

        const halfExtent = maxDim * 0.85;

        sunLight.shadow.camera.left = -halfExtent;
        sunLight.shadow.camera.right = halfExtent;
        sunLight.shadow.camera.top = halfExtent;
        sunLight.shadow.camera.bottom = -halfExtent;

        sunLight.shadow.camera.updateProjectionMatrix();

        controls.target.set(0, 0, 0);
        controls.minDistance = maxDim * 0.35;
        controls.maxDistance = maxDim * 6;
        controls.update();

        initialCameraPosRef.current = camera.position.clone();
        initialAzimuthRef.current = controls.getAzimuthalAngle();
        buildingLoadedRef.current = true;
        onAzimuthChangeRef.current?.(0);

        setIsLoading(false);
      },

      (progressEvent) => {
        if (disposed || !progressEvent.total) return;

        const pct = Math.min(
          99,
          Math.round(
            (progressEvent.loaded / progressEvent.total) * 100
          )
        );

        setLoadingText(`Loading 3D building (${pct}%)…`);
      },

      () => {
        if (disposed) return;

        setError('Failed to load HeroBuilding 3D model.');
        setIsLoading(false);
      }
    );

    // Resize handling
    const handleResize = () => {
      if (!container || disposed) return;

      const nextW = Math.max(1, container.clientWidth);
      const nextH = Math.max(1, container.clientHeight);

      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();

      renderer.setSize(nextW, nextH);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Animation loop
    let lastReportedDeg = 0;
    const animate = () => {
      if (disposed) return;

      if (!modalOpenRef.current) {
        controls.update();

        if (buildingLoadedRef.current && onAzimuthChangeRef.current) {
          const deg =
            ((controls.getAzimuthalAngle() - initialAzimuthRef.current) * 180) / Math.PI;
          if (Math.abs(deg - lastReportedDeg) >= 0.25) {
            lastReportedDeg = deg;
            onAzimuthChangeRef.current(deg);
          }
        }

        // Fixed marker column beside the building.
        // This position never changes when the camera rotates.
        const markerX =
          buildingSize.x / 2 + buildingMaxDim * 0.025;

        markerDataRef.current.forEach((marker, index) => {
          const element = markerRefs.current[index];

          if (!element) return;

          const worldPosition = new THREE.Vector3(
            markerX,
            marker.y,
            0
          );

          // Project fixed 3D position into screen coordinates
          const projected = worldPosition.project(camera);

          const visible =
            projected.z >= -1 &&
            projected.z <= 1 &&
            projected.x >= -1 &&
            projected.x <= 1 &&
            projected.y >= -1 &&
            projected.y <= 1;

          element.style.display = visible ? 'flex' : 'none';

          if (visible) {
            const x =
              (projected.x * 0.5 + 0.5) * container.clientWidth;

            const y =
              (-projected.y * 0.5 + 0.5) * container.clientHeight;

            element.style.left = `${x}px`;
            element.style.top = `${y}px`;
          }
        });

        renderer.render(scene, camera);
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    // Cleanup
    return () => {
      disposed = true;

      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }

      resizeObserver.disconnect();
      controlsRef.current = null;
      cameraRef.current = null;
      buildingLoadedRef.current = false;
      controls.dispose();

      if (loadedModel) {
        const geometries = new Set();
        const materials = new Set();
        const textures = new Set();

        loadedModel.traverse((obj) => {
          if (obj.geometry) {
            geometries.add(obj.geometry);
          }

          if (obj.material) {
            const mats = Array.isArray(obj.material)
              ? obj.material
              : [obj.material];

            mats.forEach((mat) => {
              materials.add(mat);

              Object.values(mat).forEach((val) => {
                if (val && val.isTexture) {
                  textures.add(val);
                }
              });
            });
          }
        });

        geometries.forEach((geometry) => geometry.dispose());
        materials.forEach((material) => material.dispose());
        textures.forEach((texture) => texture.dispose());
      }

      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative h-full w-full touch-none bg-black">
      <div ref={containerRef} className="h-full w-full" />

      {/* Floor buttons */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {floorButtons.map((floor, index) => {
          const isSelected = selectedFloor === floor.id;
          const isTextButton = floor.id === 0 || floor.id === 1;

          return (
            <button
              key={floor.id}
              ref={(element) => {
                markerRefs.current[index] = element;
              }}
              onClick={() => setSelectedFloor(floor.id)}
              aria-label={floor.label}
              className={`
                absolute
                -translate-x-1/2
                -translate-y-1/2
                pointer-events-auto
                flex items-center justify-center
                border border-white/40
                backdrop-blur-sm
                text-white
                transition-all duration-200
                ${
                  isTextButton
                    ? 'rounded-md px-2.5 py-1 text-xs font-medium'
                    : 'h-7 w-7 rounded-full text-xs font-medium'
                }
                ${
                  isSelected
                    ? 'border-white/90 bg-white/30 text-white shadow-lg'
                    : isTextButton
                      ? 'bg-transparent text-white/90 hover:bg-white/15'
                      : 'bg-white/10 text-white/80 hover:bg-white/25'
                }
              `}
            >
              {floor.label}
            </button>
          );
        })}
      </div>

      {/* Isolated Floor Modal (isolated backdrop; do not stopPropagation on pointermove/pointerup so OrbitControls receives document events) */}
      {selectedFloor !== null && (
        <div className="pointer-events-auto absolute inset-0 z-40 touch-none bg-black/50 backdrop-blur-[2px]">
          <div className="absolute inset-4 flex flex-col overflow-hidden rounded-xl border border-white/20 bg-[#151515] shadow-2xl">
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-black/80 px-5 py-3 backdrop-blur-md">
              <h2 className="text-sm font-medium text-white">
                {selectedFloor === 0
                  ? 'Ground Floor'
                  : selectedFloor === 1
                  ? '1st Floor'
                  : `Floor ${selectedFloor}`}
              </h2>

              <button
                type="button"
                onClick={() => setSelectedFloor(null)}
                className="rounded-full border border-white/20 px-3 py-1 text-xs text-white/80 transition hover:bg-white/15"
              >
                Close
              </button>
            </div>

            {/* 3D Model */}
            <div className="min-h-0 flex-1">
              {floorModelUrls[selectedFloor] ? (
                <FloorModelViewer
                  key={selectedFloor}
                  modelUrl={floorModelUrls[selectedFloor]}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-white/60">
                  No 3D model has been assigned to this floor yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      

      {/* Loading overlay */}
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 rounded-full border border-slate-700 bg-slate-900/90 px-4 py-2 text-sm text-slate-200 shadow-xl">
            <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
            <span>{loadingText}</span>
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


