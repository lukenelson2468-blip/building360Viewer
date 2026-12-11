import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ApartmentCard } from './ApartmentCard';
import { SidebarToggle } from './SidebarToggle';

const PEEK_OFFSETS = [
  { x: 0, y: 0, scale: 1, z: 30, opacity: 1 },
  { x: 16, y: 6, scale: 0.95, z: 25, opacity: 0.96 },
  { x: 30, y: 12, scale: 0.9, z: 20, opacity: 0.9 },
  { x: 42, y: 18, scale: 0.85, z: 15, opacity: 0.8 }
];

export function ApartmentCarousel({
  apartments,
  cardOrder,
  onChangeOrder,
  selectedApartmentId,
  onSelectApartment,
  isOpen,
  onToggle
}) {
  const [shuffleState, setShuffleState] = useState(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const animatingRef = useRef(false);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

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
    if (shuffleState && shuffleState.id === aptId) {
      if (shuffleState.dir === 'next' && shuffleState.stage === 'out') {
        return {
          transform: 'translate3d(-72%, -18px, 0) scale(1.03) rotate(-6deg)',
          zIndex: 40,
          opacity: 0.94
        };
      }
      if (shuffleState.dir === 'next' && shuffleState.stage === 'under') {
        const backSlot = PEEK_OFFSETS[Math.min(stackIndex, PEEK_OFFSETS.length - 1)];
        return {
          transform: `translate3d(${backSlot.x}px, ${backSlot.y}px, 0) scale(${backSlot.scale}) rotate(0deg)`,
          zIndex: 1,
          opacity: stackIndex >= PEEK_OFFSETS.length ? 0 : backSlot.opacity
        };
      }
      if (shuffleState.dir === 'prev' && shuffleState.stage === 'out') {
        return {
          transform: 'translate3d(-72%, 14px, 0) scale(0.95) rotate(-5deg)',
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

    if (stackIndex < PEEK_OFFSETS.length) {
      const slot = PEEK_OFFSETS[stackIndex];
      return {
        transform: `translate3d(${slot.x}px, ${slot.y}px, 0) scale(${slot.scale}) rotate(0deg)`,
        zIndex: slot.z,
        opacity: slot.opacity
      };
    }

    return {
      transform: 'translate3d(48px, 20px, 0) scale(0.82) rotate(0deg)',
      zIndex: 5,
      opacity: 0
    };
  };

  return (
    <div
      aria-label="Apartments card carousel"
      className="pointer-events-none absolute inset-y-0 right-0 z-30 flex items-center justify-end"
    >
      <div
        className={`relative flex flex-col items-center pr-8 transition-transform duration-300 ease-out sm:pr-12 md:pr-14 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <SidebarToggle isOpen={isOpen} onToggle={onToggle} />

        <div
          className={`flex flex-col items-center transition-opacity duration-200 ${
            isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          {orderedApartments.length === 0 ? (
            <div className="pointer-events-auto w-[min(80vw,340px)] rounded-3xl border border-black/10 bg-white/95 p-6 text-center text-xs text-neutral-500 shadow-xl sm:w-[390px]">
              No floor-plan images found in <code>src/assets/FloorPlans/</code>.
            </div>
          ) : (
            <>
              {/* Stacked Physical Card Deck */}
              <div className="relative h-[300px] w-[min(78vw,320px)] sm:h-[372px] sm:w-[390px] lg:w-[430px]">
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
                        interactive={isForeground}
                        isSelected={selectedApartmentId === apartment.id}
                        onSelect={(id) =>
                          onSelectApartment((prev) => (prev === id ? null : id))
                        }
                      />
                    </div>
                  );
                })}
              </div>

              {/* Deck Controls */}
              <div className="pointer-events-auto mt-4 flex items-center gap-2 rounded-full border border-black/10 bg-white/95 p-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.12)] backdrop-blur-md">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={isAnimating || orderedApartments.length <= 1}
                  aria-label="Previous apartment"
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-[#292B2E] transition hover:bg-black/5 active:scale-95 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>

                <span className="min-w-[46px] text-center font-mono text-xs font-semibold text-neutral-500">
                  {String(frontOriginalIndex + 1).padStart(2, '0')} /{' '}
                  {String(apartments.length).padStart(2, '0')}
                </span>

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={isAnimating || orderedApartments.length <= 1}
                  aria-label="Next apartment"
                  className="inline-flex items-center gap-1 rounded-full bg-[#292B2E] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#1e2022] active:scale-95 disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
