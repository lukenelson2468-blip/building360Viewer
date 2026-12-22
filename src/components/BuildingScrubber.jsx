import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useBuilding } from '../context/BuildingContext';
import { DragPrompt } from './DragPrompt';
import { IsolatedBuildingView } from './IsolatedBuildingView';

export function BuildingScrubber({
  viewMode = 'landscape',
  enable360 = true,
  isCarouselOpen = false,
  buildingModelUrl,
  floorModels,
  buildingResetTrigger = 0,
  onBuildingAzimuthChange
}) {
  const {
    images,
    activeImage,
    hasInteracted,
    setHasInteracted,
    scrubByPixels
  } = useBuilding();

  const [isDragging, setIsDragging] = useState(false);
  const [hasActivatedBuilding, setHasActivatedBuilding] = useState(
    () => viewMode === 'building'
  );
  const dragStateRef = useRef({ active: false, pointerId: null, lastX: 0 });
  const preloadedRefs = useRef([]);

  useEffect(() => {
    if (viewMode === 'building') {
      setHasActivatedBuilding(true);
    }
  }, [viewMode]);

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

  const isBuildingMode = viewMode === 'building';

  return (
    <div className="relative flex h-full w-full flex-1 overflow-hidden">
      {hasActivatedBuilding && (
        <main
          aria-hidden={!isBuildingMode}
          className={`relative h-full w-full flex-1 overflow-hidden bg-black ${
            isBuildingMode ? 'flex' : 'hidden'
          }`}
        >
          <IsolatedBuildingView
            modelUrl={buildingModelUrl}
            floorModels={floorModels}
            isActive={isBuildingMode}
            resetNorthTrigger={buildingResetTrigger}
            onAzimuthChange={onBuildingAzimuthChange}
          />
        </main>
      )}

      {!isBuildingMode &&
        (images.length === 0 ? (
          <main className="relative flex h-full w-full flex-1 items-center justify-center bg-[#EBEBE8] p-6">
            <div className="max-w-md rounded-2xl border border-black/10 bg-white/95 p-8 text-center shadow-lg">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-[#292B2E]">
                <ImageOff className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-semibold text-[#292B2E]">No building photos found</h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-500">
                Add your building images into{' '}
                <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-[#292B2E]">src/images/</code>{' '}
                to begin exploring.
              </p>
            </div>
          </main>
        ) : (
          <main
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            aria-label="Interactive building angle scrubber"
            className={`relative flex h-full w-full flex-1 touch-none select-none items-center justify-center overflow-hidden bg-[#ECECE9] ${
              !enable360
                ? 'cursor-default'
                : isDragging
                  ? 'cursor-grabbing'
                  : 'cursor-grab'
            }`}
          >
            {enable360 && !isCarouselOpen && <DragPrompt />}

            {activeImage && (
              <img
                src={activeImage.src}
                alt="Building exterior view"
                draggable={false}
                decoding="sync"
                className="pointer-events-none h-full w-full object-contain"
              />
            )}
          </main>
        ))}
    </div>
  );
}
