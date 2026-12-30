import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ApartmentCard } from './ApartmentCard';
import { SidebarToggle } from './SidebarToggle';

function computeCarouselMetrics(viewerWidth, viewerHeight) {
  const vw = Math.max(280, viewerWidth || 1024);
  const vh = Math.max(260, viewerHeight || 720);

  const isLandscapeShort = vh < 540 && vw > vh;
  const isPortraitNarrow = vw < 640 && vh >= vw;

  const topReserve = isLandscapeShort ? 70 : 76;
  const bottomReserve = isLandscapeShort ? 70 : 76;
  const controlsReserve = isLandscapeShort ? 54 : 62;
  const availCardH = Math.max(135, vh - topReserve - bottomReserve - controlsReserve - 8);

  if (isLandscapeShort) {
    const cardH = Math.min(240, Math.round(availCardH));
    const cardW = Math.min(340, Math.max(195, Math.round(vw * 0.4)));
    return {
      cardW,
      cardH,
      padRight: 28,
      compact: true,
      peeks: [
        { x: 0, y: 0, scale: 1, z: 30, opacity: 1 },
        { x: 9, y: 3, scale: 0.95, z: 25, opacity: 0.95 },
        { x: 17, y: 6, scale: 0.9, z: 20, opacity: 0.88 },
        { x: 24, y: 9, scale: 0.85, z: 15, opacity: 0.78 }
      ]
    };
  }

  if (isPortraitNarrow) {
    const cardW = Math.min(330, Math.max(205, Math.round(vw - 84)));
    const cardH = Math.min(340, Math.max(210, Math.round(availCardH * 0.72)));
    return {
      cardW,
      cardH,
      padRight: 28,
      compact: cardH < 250,
      peeks: [
        { x: 0, y: 0, scale: 1, z: 30, opacity: 1 },
        { x: 10, y: 4, scale: 0.95, z: 25, opacity: 0.95 },
        { x: 19, y: 8, scale: 0.9, z: 20, opacity: 0.88 },
        { x: 26, y: 12, scale: 0.85, z: 15, opacity: 0.78 }
      ]
    };
  }

  // Tablet & Desktop
  const cardW = Math.min(440, Math.max(310, Math.round(vw * 0.35)));
  const cardH = Math.min(390, Math.max(240, Math.round(availCardH * 0.78)));
  return {
    cardW,
    cardH,
    padRight: 54,
    compact: cardH < 250,
    peeks: [
      { x: 0, y: 0, scale: 1, z: 30, opacity: 1 },
      { x: 16, y: 6, scale: 0.95, z: 25, opacity: 0.96 },
      { x: 30, y: 12, scale: 0.9, z: 20, opacity: 0.9 },
      { x: 42, y: 18, scale: 0.85, z: 15, opacity: 0.8 }
    ]
  };
}

export function ApartmentCarousel({
  apartments,
  cardOrder,
  onChangeOrder,
  selectedApartmentId,
  onSelectApartment,
  isOpen,
  onToggle,
  viewerSize
}) {
  const [shuffleState, setShuffleState] = useState(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const animatingRef = useRef(false);
  const timersRef = useRef([]);

  useEffect(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    animatingRef.current = false;
    setShuffleState(null);
    setIsAnimating(false);
  }, [apartments]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const metrics = useMemo(
    () => computeCarouselMetrics(viewerSize?.width, viewerSize?.height),
    [viewerSize?.width, viewerSize?.height]
  );

  const apartmentsById = useMemo(
    () => new Map(apartments.map((apt) => [apt.id, apt])),
    [apartments]
  );

  const orderedApartments = useMemo(
    () => cardOrder.map((id) => apartmentsById.get(id)).filter(Boolean),
    [cardOrder, apartmentsById]
  );

  const frontApartment = orderedApartments[0] || null;
  const frontOriginalIndex = frontApartment
    ? apartments.findIndex((a) => a.id === frontApartment.id)
    : -1;

  const schedule = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const handleNext = () => {
    if (animatingRef.current || orderedApartments.length <= 1) return;
    animatingRef.current = true;
    const movingId = orderedApartments[0].id;
    setIsAnimating(true);
    setShuffleState({ id: movingId, dir: 'next', stage: 'out' });

    schedule(() => {
      onChangeOrder((prev) => {
        if (prev.length <= 1) return prev;
        return [...prev.slice(1), prev[0]];
      });
      setShuffleState({ id: movingId, dir: 'next', stage: 'under' });
    }, 200);

    schedule(() => {
      setShuffleState(null);
      setIsAnimating(false);
      animatingRef.current = false;
    }, 450);
  };

  const handlePrev = () => {
    if (animatingRef.current || orderedApartments.length <= 1) return;
    animatingRef.current = true;
    const movingId = orderedApartments[orderedApartments.length - 1].id;
    setIsAnimating(true);
    setShuffleState({ id: movingId, dir: 'prev', stage: 'out' });

    schedule(() => {
      onChangeOrder((prev) => {
        if (prev.length <= 1) return prev;
        return [prev[prev.length - 1], ...prev.slice(0, -1)];
      });
      setShuffleState({ id: movingId, dir: 'prev', stage: 'over' });
    }, 200);

    schedule(() => {
      setShuffleState(null);
      setIsAnimating(false);
      animatingRef.current = false;
    }, 450);
  };

  const getCardStyle = (aptId, stackIndex) => {
    const { peeks } = metrics;
    const lastPeek = peeks[peeks.length - 1];

    if (shuffleState && shuffleState.id === aptId) {
      if (shuffleState.dir === 'next' && shuffleState.stage === 'out') {
        return {
          transform: 'translate3d(-72%, -16px, 0) scale(1.03) rotate(-6deg)',
          zIndex: 40,
          opacity: 0.94
        };
      }
      if (shuffleState.dir === 'next' && shuffleState.stage === 'under') {
        const backSlot = peeks[Math.min(stackIndex, peeks.length - 1)];
        return {
          transform: `translate3d(${backSlot.x}px, ${backSlot.y}px, 0) scale(${backSlot.scale}) rotate(0deg)`,
          zIndex: 1,
          opacity: stackIndex >= peeks.length ? 0 : backSlot.opacity
        };
      }
      if (shuffleState.dir === 'prev' && shuffleState.stage === 'out') {
        return {
          transform: 'translate3d(-72%, 12px, 0) scale(0.95) rotate(-5deg)',
          zIndex: 1,
          opacity: 0.96
        };
      }
      if (shuffleState.dir === 'prev' && shuffleState.stage === 'over') {
        return {
          transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)',
          zIndex: 40,
          opacity: 1
        };
      }
    }

    if (stackIndex < peeks.length) {
      const slot = peeks[stackIndex];
      return {
        transform: `translate3d(${slot.x}px, ${slot.y}px, 0) scale(${slot.scale}) rotate(0deg)`,
        zIndex: slot.z,
        opacity: slot.opacity
      };
    }

    return {
      transform: `translate3d(${lastPeek.x + 6}px, ${lastPeek.y + 2}px, 0) scale(0.82) rotate(0deg)`,
      zIndex: 5,
      opacity: 0
    };
  };

  return (
    <div
      aria-label="Apartments card carousel"
      style={{
        '--carousel-card-w': `${metrics.cardW}px`,
        '--carousel-card-h': `${metrics.cardH}px`,
        '--carousel-pr': `${metrics.padRight}px`
      }}
      className="pointer-events-none absolute inset-y-0 right-0 z-30 flex items-center justify-end"
    >
      <div
        style={{ paddingRight: 'var(--carousel-pr)' }}
        className={`relative flex flex-col items-center transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <SidebarToggle isOpen={isOpen} onToggle={onToggle} />

        <div
          data-tour={isOpen ? 'apartment-carousel' : undefined}
          className={`flex flex-col items-center transition-opacity duration-200 ${
            isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          {orderedApartments.length === 0 ? (
            <div
              style={{ width: 'var(--carousel-card-w)' }}
              className="glass-surface pointer-events-auto rounded-3xl p-6 text-center text-xs text-[var(--brand-muted)] shadow-xl"
            >
              No apartments available for this building.
            </div>
          ) : (
            <>
              {/* Stacked Physical Card Deck */}
              <div
                style={{
                  width: 'var(--carousel-card-w)',
                  height: 'var(--carousel-card-h)'
                }}
                className="relative max-w-[calc(100dvw-5rem)]"
              >
                {orderedApartments.map((apartment, index) => {
                  const isForeground = index === 0 && !isAnimating;
                  const style = getCardStyle(apartment.id, index);

                  return (
                    <div
                      key={apartment.id}
                      style={style}
                      className="absolute inset-0 will-change-transform transition-[transform,opacity] duration-200 ease-out"
                    >
                      <ApartmentCard
                        apartment={apartment}
                        compact={metrics.compact}
                        interactive={isForeground}
                        isSelected={selectedApartmentId === apartment.id}
                        onSelect={(id) => onSelectApartment(id)}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Deck Controls */}
              <div
                className={`glass-toolbar pointer-events-auto ${
                  metrics.compact ? 'mt-2.5' : 'mt-4'
                }`}
              >
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={isAnimating || orderedApartments.length <= 1}
                  aria-label="Previous apartment"
                  title="Previous apartment"
                  className={`glass-button gap-1 font-medium ${
                    metrics.compact
                      ? 'min-h-[40px] px-2.5 py-1 text-[11px]'
                      : 'px-3 py-1.5 text-xs'
                  }`}
                >
                  <ChevronLeft className="h-5 w-5 text-current" aria-hidden="true" />
                  <span>Prev</span>
                </button>

                <span aria-hidden="true" className="glass-divider" />

                <span className="min-w-[44px] px-1 text-center font-mono text-[11px] font-semibold text-[var(--brand-ivory)] sm:min-w-[48px] sm:text-xs">
                  {String(frontOriginalIndex + 1).padStart(2, '0')}{' '}
                  <span className="text-[var(--brand-muted)]">/</span>{' '}
                  {String(apartments.length).padStart(2, '0')}
                </span>

                <span aria-hidden="true" className="glass-divider" />

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={isAnimating || orderedApartments.length <= 1}
                  aria-label="Next apartment"
                  title="Next apartment"
                  className={`glass-button gap-1 font-medium ${
                    metrics.compact
                      ? 'min-h-[40px] px-2.5 py-1 text-[11px]'
                      : 'px-3 py-1.5 text-xs'
                  }`}
                >
                  <span>Next</span>
                  <ChevronRight className="h-5 w-5 text-current" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
