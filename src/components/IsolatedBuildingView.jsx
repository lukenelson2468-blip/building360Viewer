import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { Loader2 } from 'lucide-react';
import heroBuildingUrl from '../3DFiles/HeroBuilding.glb?url';
import sunriseHdriUrl from '../HDRI/spruit_sunrise_8k.hdr?url';

export function IsolatedBuildingView() {
  const containerRef = useRef(null);
  const [loadingText, setLoadingText] = useState('Loading 3D building & HDRI environment…');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let disposed = false;
    let rafId = null;
    let envRenderTarget = null;
    let bgTexture = null;
    let loadedModel = null;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(12, 7, 14);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();

    let hdriDone = false;
    let modelDone = false;
    const checkLoaded = () => {
      if (!disposed && hdriDone && modelDone) {
        setIsLoading(false);
      }
    };

    const hdrLoader = new HDRLoader();
    hdrLoader.load(
      sunriseHdriUrl,
      (hdrTexture) => {
        if (disposed) {
          hdrTexture.dispose();
          return;
        }
        hdrTexture.mapping = THREE.EquirectangularReflectionMapping;
        envRenderTarget = pmremGenerator.fromEquirectangular(hdrTexture);
        bgTexture = hdrTexture;
        scene.environment = envRenderTarget.texture;
        scene.background = bgTexture;
        hdriDone = true;
        checkLoaded();
      },
      undefined,
      () => {
        if (disposed) return;
        hdriDone = true;
        setError((prev) => prev || 'Failed to load HDRI environment.');
        checkLoaded();
      }
    );

    const gltfLoader = new GLTFLoader();
    gltfLoader.load(
      heroBuildingUrl,
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        model.position.sub(center);
        scene.add(model);
        loadedModel = model;

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const fovRad = (camera.fov * Math.PI) / 180;
        const dist = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.45;

        camera.position.set(dist * 0.75, dist * 0.4, dist * 0.85);
        camera.near = Math.max(0.05, maxDim * 0.002);
        camera.far = maxDim * 50;
        camera.updateProjectionMatrix();

        controls.target.set(0, 0, 0);
        controls.minDistance = maxDim * 0.35;
        controls.maxDistance = maxDim * 6;
        controls.update();

        modelDone = true;
        checkLoaded();
      },
      (progressEvent) => {
        if (disposed || !progressEvent.total) return;
        const pct = Math.min(99, Math.round((progressEvent.loaded / progressEvent.total) * 100));
        setLoadingText(`Loading 3D building (${pct}%)…`);
      },
      () => {
        if (disposed) return;
        modelDone = true;
        setError((prev) => prev || 'Failed to load HeroBuilding 3D model.');
        checkLoaded();
      }
    );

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

    const animate = () => {
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();

      if (loadedModel) {
        loadedModel.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
            materials.forEach((mat) => {
              Object.values(mat).forEach((val) => {
                if (val && typeof val === 'object' && val.isTexture) {
                  val.dispose();
                }
              });
              mat.dispose();
            });
          }
        });
      }

      if (bgTexture) bgTexture.dispose();
      if (envRenderTarget) envRenderTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />

      {isLoading && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 rounded-full border border-slate-700 bg-slate-900/90 px-4 py-2 text-sm text-slate-200 shadow-xl">
            <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
            <span>{loadingText}</span>
          </div>
        </div>
      )}

      {error && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-red-500/40 bg-red-950/80 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
    </div>
  );
}
