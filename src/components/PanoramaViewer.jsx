import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  X
} from 'lucide-react';
import { loadPanoramaImage } from '../utils/panoramaAssets';
import { readPanoramaHintSeen, savePanoramaHintSeen } from '../data/guidedTourSteps';

const MIN_FOV = 42;
const MAX_FOV = 95;
const DEFAULT_FOV = 75;
const MAX_PITCH_DEG = 82;
const DEG_TO_RAD = Math.PI / 180;
const DAMPING_FACTOR = 0.14;
const CLOSE_FADE_MS = 220;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Reusable fullscreen 360° spherical equirectangular panorama viewer built on Three.js.
 * Accepts direct `src` or lazy `assetStem`, `roomName`, `initialDirection`, and `onClose`.
 */
export function PanoramaViewer({
  src = null,
  assetStem = null,
  roomName = 'Room View',
  initialDirection = null,
  onClose
}) {
  const overlayRef = useRef(null);
  const canvasHostRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [isVisible, setIsVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [hasInteracted, setHasInteracted] = useState(false);
  const [showFirstVisitHint] = useState(() => !readPanoramaHintSeen());
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() =>
    Boolean(document.fullscreenElement || document.webkitFullscreenElement)
  );

  const isClosingRef = useRef(false);
  const closeTimerRef = useRef(null);
  const hasInteractedRef = useRef(false);

  const markInteracted = useCallback(() => {
    if (!hasInteractedRef.current) {
      hasInteractedRef.current = true;
      setHasInteracted(true);
      savePanoramaHintSeen();
    }
  }, []);

  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(
      document.fullscreenEnabled ||
        document.webkitFullscreenEnabled ||
        document.documentElement?.requestFullscreen ||
        document.documentElement?.webkitRequestFullscreen
    );

  // Smooth fade-in on mount
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      setIsVisible(true);
    });
    return () => {
      cancelAnimationFrame(rafId);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsVisible(false);

    // Only exit browser fullscreen if the panorama overlay itself is the fullscreen element
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl && fsEl === overlayRef.current) {
      try {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch {
        // Ignore exit errors
      }
    }

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current?.();
    }, CLOSE_FADE_MS);
  }, []);

  // Track fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(
        Boolean(document.fullscreenElement || document.webkitFullscreenElement)
      );
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const target = overlayRef.current || document.documentElement;
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;

    try {
      if (!fsEl) {
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        } else if (target.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejections
    }
  }, []);

  // Escape key closes panorama cleanly without propagating to underlying viewer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [requestClose]);

  const initialYaw = initialDirection?.yawDeg ?? 0;
  const initialPitch = initialDirection?.pitchDeg ?? 0;
  const initialFov = clamp(initialDirection?.fov ?? DEFAULT_FOV, MIN_FOV, MAX_FOV);

  // Initialize Three.js spherical panorama renderer, damped camera, and input handlers
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return undefined;

    let disposed = false;
    let rafId = null;

    setIsLoading(true);
    setError('');

    const initW = Math.max(1, host.clientWidth || window.innerWidth);
    const initH = Math.max(1, host.clientHeight || window.innerHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0c);

    const camera = new THREE.PerspectiveCamera(initialFov, initW / initH, 0.1, 1100);
    camera.position.set(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    host.appendChild(renderer.domElement);

    // Inverted sphere for 2:1 equirectangular panorama projection
    const geometry = new THREE.SphereGeometry(500, 64, 40);
    geometry.scale(-1, 1, 1);

    const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const sphere = new THREE.Mesh(geometry, material);
    sphere.visible = false;
    scene.add(sphere);

    let texture = null;
    const lookTarget = new THREE.Vector3();

    const camState = {
      yaw: initialYaw,
      pitch: clamp(initialPitch, -MAX_PITCH_DEG, MAX_PITCH_DEG),
      fov: initialFov,
      targetYaw: initialYaw,
      targetPitch: clamp(initialPitch, -MAX_PITCH_DEG, MAX_PITCH_DEG),
      targetFov: initialFov,
      dirty: true
    };

    const updateCameraOrientation = () => {
      const phi = (90 - camState.pitch) * DEG_TO_RAD;
      const theta = camState.yaw * DEG_TO_RAD;
      lookTarget.set(
        500 * Math.sin(phi) * Math.cos(theta),
        500 * Math.cos(phi),
        500 * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(lookTarget);
      if (Math.abs(camera.fov - camState.fov) > 0.01) {
        camera.fov = camState.fov;
        camera.updateProjectionMatrix();
      }
    };

    const scheduleRenderLoop = () => {
      if (disposed || rafId !== null) return;
      rafId = requestAnimationFrame(tick);
    };

    const tick = () => {
      rafId = null;
      if (disposed) return;

      const dYaw = camState.targetYaw - camState.yaw;
      const dPitch = camState.targetPitch - camState.pitch;
      const dFov = camState.targetFov - camState.fov;

      const stillMoving =
        Math.abs(dYaw) > 0.008 || Math.abs(dPitch) > 0.008 || Math.abs(dFov) > 0.01;

      if (stillMoving) {
        camState.yaw += dYaw * DAMPING_FACTOR;
        camState.pitch += dPitch * DAMPING_FACTOR;
        camState.fov += dFov * DAMPING_FACTOR;
        camState.dirty = true;
      } else {
        camState.yaw = camState.targetYaw;
        camState.pitch = camState.targetPitch;
        camState.fov = camState.targetFov;
      }

      if (camState.dirty) {
        camState.dirty = false;
        updateCameraOrientation();
        renderer.render(scene, camera);
      }

      if (stillMoving) {
        scheduleRenderLoop();
      }
    };

    // Lazy-load and cache the equirectangular panorama image
    loadPanoramaImage({ src, assetStem })
      .then(({ image }) => {
        if (disposed) return;
        texture = new THREE.Texture(image);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        texture.needsUpdate = true;

        material.map = texture;
        material.needsUpdate = true;
        sphere.visible = true;

        camState.dirty = true;
        updateCameraOrientation();
        renderer.render(scene, camera);
        setIsLoading(false);
        scheduleRenderLoop();
      })
      .catch(() => {
        if (disposed) return;
        setError('Unable to load 360° panorama.');
        setIsLoading(false);
      });

    // Pointer drag + multi-touch pinch zoom state
    const activePointers = new Map();
    const drag = {
      active: false,
      pointerId: null,
      lastX: 0,
      lastY: 0,
      velYaw: 0,
      velPitch: 0
    };
    const pinch = {
      active: false,
      ids: [null, null],
      startDist: 0,
      startFov: initialFov,
      suppressDragUntilLift: false
    };

    const handlePointerDown = (e) => {
      if (e.target instanceof Element && e.target.closest('button, [data-pano-ui="true"]')) {
        return;
      }
      e.stopPropagation();

      if (e.pointerType === 'touch') {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size >= 2) {
          const entries = Array.from(activePointers.entries()).slice(0, 2);
          const [idA, pA] = entries[0];
          const [idB, pB] = entries[1];
          pinch.active = true;
          pinch.ids = [idA, idB];
          pinch.startDist = Math.max(10, Math.hypot(pB.x - pA.x, pB.y - pA.y));
          pinch.startFov = camState.targetFov;
          pinch.suppressDragUntilLift = true;
          drag.active = false;
          drag.pointerId = null;
          setIsDragging(false);
          markInteracted();
          return;
        }
        if (pinch.suppressDragUntilLift) {
          return;
        }
      }

      drag.active = true;
      drag.pointerId = e.pointerId;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.velYaw = 0;
      drag.velPitch = 0;
      setIsDragging(true);

      try {
        host.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events
      }
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch' && activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (pinch.active) {
        const pA = activePointers.get(pinch.ids[0]);
        const pB = activePointers.get(pinch.ids[1]);
        if (pA && pB) {
          const curDist = Math.max(10, Math.hypot(pB.x - pA.x, pB.y - pA.y));
          const ratio = pinch.startDist / curDist;
          camState.targetFov = clamp(pinch.startFov * ratio, MIN_FOV, MAX_FOV);
          camState.dirty = true;
          scheduleRenderLoop();
        }
        return;
      }

      if (!drag.active || drag.pointerId !== e.pointerId) return;
      e.stopPropagation();

      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;

      if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
        markInteracted();
        // Scale sensitivity naturally with current FOV so zoomed-in panning stays precise
        const fovScale = camState.fov / DEFAULT_FOV;
        const degPerPx = 0.22 * fovScale;
        const dYaw = -dx * degPerPx;
        const dPitch = dy * degPerPx;

        drag.velYaw = dYaw;
        drag.velPitch = dPitch;

        camState.targetYaw += dYaw;
        camState.targetPitch = clamp(
          camState.targetPitch + dPitch,
          -MAX_PITCH_DEG,
          MAX_PITCH_DEG
        );
        camState.dirty = true;
        scheduleRenderLoop();
      }
    };

    const endPointer = (e) => {
      if (e.pointerType === 'touch') {
        activePointers.delete(e.pointerId);
        if (activePointers.size < 2 && pinch.active) {
          pinch.active = false;
        }
        if (activePointers.size === 0) {
          pinch.suppressDragUntilLift = false;
        }
      }

      if (!drag.active || drag.pointerId !== e.pointerId) return;

      // Apply subtle inertia glide after releasing drag
      camState.targetYaw += clamp(drag.velYaw * 2.2, -16, 16);
      camState.targetPitch = clamp(
        camState.targetPitch + clamp(drag.velPitch * 1.6, -10, 10),
        -MAX_PITCH_DEG,
        MAX_PITCH_DEG
      );
      camState.dirty = true;
      scheduleRenderLoop();

      try {
        if (host.hasPointerCapture?.(e.pointerId)) {
          host.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      drag.active = false;
      drag.pointerId = null;
      setIsDragging(false);
    };

    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      markInteracted();
      const step = e.ctrlKey ? e.deltaY * 0.14 : Math.sign(e.deltaY) * 4.5;
      camState.targetFov = clamp(camState.targetFov + step, MIN_FOV, MAX_FOV);
      camState.dirty = true;
      scheduleRenderLoop();
    };

    const handleTouchMove = (e) => {
      if (e.touches && e.touches.length >= 2) {
        e.preventDefault();
      }
    };

    const handleResize = () => {
      if (disposed || !host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      camState.dirty = true;
      scheduleRenderLoop();
    };

    const handleArrowKey = (e) => {
      if (e.key === 'ArrowLeft') {
        markInteracted();
        camState.targetYaw -= 12;
        camState.dirty = true;
        scheduleRenderLoop();
      } else if (e.key === 'ArrowRight') {
        markInteracted();
        camState.targetYaw += 12;
        camState.dirty = true;
        scheduleRenderLoop();
      } else if (e.key === 'ArrowUp') {
        markInteracted();
        camState.targetPitch = clamp(camState.targetPitch + 8, -MAX_PITCH_DEG, MAX_PITCH_DEG);
        camState.dirty = true;
        scheduleRenderLoop();
      } else if (e.key === 'ArrowDown') {
        markInteracted();
        camState.targetPitch = clamp(camState.targetPitch - 8, -MAX_PITCH_DEG, MAX_PITCH_DEG);
        camState.dirty = true;
        scheduleRenderLoop();
      }
    };

    host.addEventListener('pointerdown', handlePointerDown);
    host.addEventListener('pointermove', handlePointerMove);
    host.addEventListener('pointerup', endPointer);
    host.addEventListener('pointercancel', endPointer);
    host.addEventListener('wheel', handleWheel, { passive: false });
    host.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('keydown', handleArrowKey);
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(host);
    }

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);

      resizeObserver?.disconnect();
      host.removeEventListener('pointerdown', handlePointerDown);
      host.removeEventListener('pointermove', handlePointerMove);
      host.removeEventListener('pointerup', endPointer);
      host.removeEventListener('pointercancel', endPointer);
      host.removeEventListener('wheel', handleWheel);
      host.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('keydown', handleArrowKey);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);

      geometry.dispose();
      material.dispose();
      texture?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [src, assetStem, initialYaw, initialPitch, initialFov, markInteracted]);

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${roomName} 360 degree panorama viewer`}
      data-panorama-viewer="true"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={`pointer-events-auto fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[var(--brand-charcoal)] transition-opacity duration-[220ms] ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Interactive Three.js 360° sphere canvas host */}
      <div
        ref={canvasHostRef}
        className={`h-full w-full touch-none select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      />

      {/* Top frosted-glass bar: Back button + Room label on left, Fullscreen + Close on right */}
      <div
        data-pano-ui="true"
        className="pointer-events-none absolute inset-x-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4"
      >
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={requestClose}
            aria-label="Back to floor plan"
            title="Back to floor plan"
            className="glass-surface glass-button !h-[42px] !min-h-[42px] gap-1.5 rounded-full px-3.5 text-xs font-medium text-[var(--brand-ivory)] shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:text-[13px]"
          >
            <ArrowLeft className="h-4 w-4 text-current" aria-hidden="true" />
            <span>Back</span>
          </button>

          <div
            aria-label={`Viewing ${roomName}`}
            className="glass-surface inline-flex h-[42px] items-center rounded-full px-4 text-xs font-semibold tracking-[0.06em] text-[var(--brand-ivory)] shadow-[0_8px_24px_rgba(0,0,0,0.4)] sm:text-[13px]"
          >
            <span>{roomName}</span>
          </div>
        </div>

        <div className="glass-toolbar pointer-events-auto">
          {canFullscreen && (
            <>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                aria-pressed={isFullscreen}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                className="glass-button !h-[40px] !min-h-[40px] !w-[40px] !min-w-[40px] p-0"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4 text-current" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4 text-current" aria-hidden="true" />
                )}
              </button>
              <span aria-hidden="true" className="glass-divider" />
            </>
          )}

          <button
            type="button"
            onClick={requestClose}
            aria-label="Close panorama viewer"
            title="Close"
            className="glass-button !h-[40px] !min-h-[40px] !w-[40px] !min-w-[40px] p-0"
          >
            <X className="h-4 w-4 text-current" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* First-time contextual 360° instruction (warm ivory, non-blocking, fades on first interaction) */}
      {!isLoading && !error && showFirstVisitHint && (
        <div
          role="status"
          aria-live="polite"
          aria-hidden={hasInteracted}
          data-panorama-hint="true"
          className={`pointer-events-none absolute inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-20 flex justify-center px-4 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none ${
            hasInteracted ? 'translate-y-1 opacity-0' : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="flex max-w-[min(92vw,420px)] items-center gap-2.5 rounded-[16px] border border-[#C8A46D]/60 bg-[#F5F1E7] px-4 py-2.5 text-xs font-medium text-[#151614] shadow-[0_16px_40px_rgba(0,0,0,0.45)] sm:text-[13px]">
            <Move className="h-4 w-4 shrink-0 text-[#8A6833]" aria-hidden="true" />
            <span>Drag to look around and explore the interior in 360°.</span>
          </div>
        </div>
      )}

      {/* Subtle loading indicator while panorama image is loading */}
      {isLoading && !error && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[rgba(21,22,20,0.62)]">
          <div className="glass-surface flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-medium text-[var(--brand-ivory)] shadow-xl sm:text-sm">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-gold)]" aria-hidden="true" />
            <span>Loading {roomName}…</span>
          </div>
        </div>
      )}

      {/* Graceful error fallback */}
      {error && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[rgba(12,13,11,0.78)] p-6">
          <div className="glass-surface max-w-xs rounded-2xl p-5 text-center text-[var(--brand-ivory)] shadow-2xl">
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={requestClose}
              className="btn-brand-primary mt-3 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold"
            >
              Return to floor plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default PanoramaViewer;
