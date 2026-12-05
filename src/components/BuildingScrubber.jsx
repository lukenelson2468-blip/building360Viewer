import { useEffect, useRef, useState } from 'react';
import { Box, ImageOff, Images } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';
import { CompassOverlay } from './CompassOverlay';
import { DragPrompt } from './DragPrompt';
import { IsolatedBuildingView } from './IsolatedBuildingView';

export function BuildingScrubber() {
  const {
    images,
    activeImage,
    hasInteracted,
    setHasInteracted,
    scrubByPixels
  } = useBuilding();

  const [isDragging, setIsDragging] = useState(false);
  const [isIsolated, setIsIsolated] = useState(false);
  const dragStateRef = useRef({ active: false, pointerId: null, lastX: 0 });
  const preloadedRefs = useRef([]);

  useEffect(() => {
    preloadedRefs.current = images.map((item) => {
      const preloader = new window.Image();
      preloader.decoding = 'async';
      preloader.src = item.src;
      return preloader;
    });
  }, [images]);

  const handlePointerDown = (e) => {
    if (images.length === 0) return;
    if (e.target.closest('button')) return;

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX
    };
    setIsDragging(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events where pointer capture is unavailable
    }
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const deltaX = e.clientX - drag.lastX;
    drag.lastX = e.clientX;

    if (Math.abs(deltaX) > 0) {
      if (!hasInteracted && Math.abs(deltaX) >= 2) {
        setHasInteracted(true);
      }
      scrubByPixels(-deltaX);
    }
  };

  const endDrag = (e) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    dragStateRef.current = { active: false, pointerId: null, lastX: 0 };
    setIsDragging(false);
  };

  const isolateButton = (
    <button
      type="button"
      onClick={() => setIsIsolated((prev) => !prev)}
      aria-pressed={isIsolated}
      className={`absolute left-4 top-1/2 z-30 inline-flex -translate-y-1/2 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold shadow-lg backdrop-blur-md transition ${
        isIsolated
          ? 'border-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400'
          : 'border-slate-700/80 bg-slate-950/75 text-slate-100 hover:border-amber-500/60 hover:bg-slate-900'
      }`}
    >
      {isIsolated ? (
        <>
          <Images className="h-4 w-4" />
          <span>Back to Photos</span>
        </>
      ) : (
        <>
          <Box className="h-4 w-4 text-amber-400" />
          <span>Isolate Building</span>
        </>
      )}
    </button>
  );

  if (isIsolated) {
    return (
      <main className="relative flex flex-1 overflow-hidden bg-slate-950">
        {isolateButton}
        <IsolatedBuildingView />
      </main>
    );
  }

  if (images.length === 0) {
    return (
      <main className="relative flex flex-1 items-center justify-center bg-gradient-to-b from-slate-950 to-slate-900 p-6">
        {isolateButton}
        <CompassOverlay />
        <div className="max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-slate-400">
            <ImageOff className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-100">No building photos found</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Add your building images into{' '}
            <code className="rounded bg-slate-800 px-1.5 py-0.5 text-amber-300">src/images/</code>{' '}
            to begin exploring.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      aria-label="Interactive building angle scrubber"
      className={`relative flex flex-1 touch-none select-none items-center justify-center overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {isolateButton}
      <CompassOverlay />
      <DragPrompt />

      {activeImage && (
        <img
          src={activeImage.src}
          alt="Building exterior view"
          draggable={false}
          decoding="sync"
          className="pointer-events-none max-h-full max-w-full object-contain p-3 sm:p-6"
        />
      )}
    </main>
  );
}
