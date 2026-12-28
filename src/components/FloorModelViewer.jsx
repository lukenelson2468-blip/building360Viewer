import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Loader2 } from 'lucide-react';

export function FloorModelViewer({ modelUrl }) {
  const containerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [loadingText, setLoadingText] = useState('Loading floor model…');
  const [error, setError] = useState('');

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !modelUrl) {
      setLoading(false);
      setError('No floor model URL provided.');
      return undefined;
    }

    setLoading(true);
    setLoadingText('Loading floor model…');
    setError('');

    let disposed = false;
    let animationId = null;
    let loadedRoot = null;
    let modelSphere = null;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x151515);

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.05, 1000);
    camera.position.set(5, 3.5, 5);

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Studio IBL environment so PBR metals, glass, and clearcoat render accurately
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.maxPolarAngle = Math.PI / 2;
    controls.target.set(0, 0, 0);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambient);

    const hemisphere = new THREE.HemisphereLight(0xffffff, 0x334155, 0.75);
    scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xfff7ea, 5 );
    sun.position.set(10, 16, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    scene.add(sun);
    scene.add(sun.target);

    const frameCameraToSphere = (sphere, aspect) => {
      const radius = Math.max(sphere.radius, 0.1);
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.4, aspect));
      const limitingFov = Math.min(vFov, hFov);
      const distance = (radius / Math.sin(limitingFov / 2)) * 1.15;

      const viewDir = new THREE.Vector3(1, 0.52, 1).normalize();
      camera.position.copy(viewDir.multiplyScalar(distance));
      camera.near = Math.max(0.01, radius * 0.01);
      camera.far = radius * 100;
      camera.updateProjectionMatrix();

      sun.position.set(radius * 2.2, radius * 3.2, radius * 1.8);
      sun.target.position.set(0, 0, 0);
      sun.shadow.camera.near = radius * 0.1;
      sun.shadow.camera.far = radius * 12;
      const extent = radius * 1.6;
      sun.shadow.camera.left = -extent;
      sun.shadow.camera.right = extent;
      sun.shadow.camera.top = extent;
      sun.shadow.camera.bottom = -extent;
      sun.shadow.camera.updateProjectionMatrix();

      controls.target.set(0, 0, 0);
      controls.minDistance = radius * 0.65;
      controls.maxDistance = radius * 8;
      controls.update();
    };

    // Load model
    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        model.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());

        // Center model cleanly inside a world-origin pivot
        model.position.sub(center);
        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        const pivot = new THREE.Group();
        pivot.add(model);
        scene.add(pivot);
        pivot.updateMatrixWorld(true);
        loadedRoot = pivot;

        const centeredBox = new THREE.Box3().setFromObject(pivot);
        modelSphere = centeredBox.getBoundingSphere(new THREE.Sphere());

        const currentW = Math.max(1, container.clientWidth);
        const currentH = Math.max(1, container.clientHeight);
        camera.aspect = currentW / currentH;
        frameCameraToSphere(modelSphere, camera.aspect);

        setLoading(false);
      },
      (progressEvent) => {
        if (disposed || !progressEvent.total) return;
        const pct = Math.min(99, Math.round((progressEvent.loaded / progressEvent.total) * 100));
        setLoadingText(`Loading floor model (${pct}%)…`);
      },
      (err) => {
        if (disposed) return;
        console.error('Floor model loading error:', err);
        setError('Unable to load this floor model.');
        setLoading(false);
      }
    );

    // Resize
    let prevW = width;
    let prevH = height;
    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      if (w === prevW && h === prevH) return;
      prevW = w;
      prevH = h;

      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation
    const animate = () => {
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      animationId = requestAnimationFrame(animate);
    };
    animationId = requestAnimationFrame(animate);

    // Cleanup
    return () => {
      disposed = true;
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
      }
      resizeObserver.disconnect();
      controls.dispose();

      if (loadedRoot) {
        const geometries = new Set();
        const materials = new Set();
        const textures = new Set();

        loadedRoot.traverse((obj) => {
          if (obj.geometry) geometries.add(obj.geometry);
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((mat) => {
              materials.add(mat);
              Object.values(mat).forEach((value) => {
                if (value && typeof value === 'object' && value.isTexture) {
                  textures.add(value);
                }
              });
            });
          }
        });

        geometries.forEach((item) => item.dispose());
        materials.forEach((item) => item.dispose());
        textures.forEach((item) => item.dispose());
      }

      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  return (
    <div className="relative h-full w-full touch-none select-none bg-[var(--brand-charcoal)]">
      <div ref={containerRef} className="h-full w-full" />

      {loading && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[rgba(21,22,20,0.72)] text-sm text-[var(--brand-ivory)] backdrop-blur-sm">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--brand-gold)]" />
          <span>{loadingText}</span>
        </div>
      )}

      {error && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-sm text-red-300">
          {error}
        </div>
      )}
    </div>
  );
}
