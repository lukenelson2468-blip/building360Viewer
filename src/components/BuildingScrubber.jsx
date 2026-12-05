import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';
import { CompassOverlay } from './CompassOverlay';
import { DragPrompt } from './DragPrompt';

export function BuildingScrubber() {
  const {
    images,
    activeImage,
    hasInteracted,
    setHasInteracted,
    scrubByPixels
  } = useBuilding();

  const [isDragging, setIsDragging] = useState(false);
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
      scrubByPixels(deltaX);
    }
  };

  const endDrag = (e) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    dragStateRef.current = { active: false, pointerId: null, lastX: 0 };
    setIsDragging(false);
  };

  if (images.length === 0) {
    return (
      <main className="relative flex flex-1 items-center justify-center bg-gradient-to-b from-slate-950 to-slate-900 p-6">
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
