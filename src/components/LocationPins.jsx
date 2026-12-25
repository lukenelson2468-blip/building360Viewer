import { useMemo, useRef } from 'react';
import { Building2, LayoutGrid, MapPin, Navigation, X } from 'lucide-react';
import { CATEGORY_CONFIG } from '../lib/locationPins';
import { computeDisplayedImageRect, DEFAULT_ZOOM_STATE } from '../utils/scrubberZoom';

function boxesOverlap(a, b, pad = 6) {
  return !(
    a.right + pad < b.left ||
    a.left - pad > b.right ||
    a.bottom + pad < b.top ||
    a.top - pad > b.bottom
  );
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function LocationPins({
  pinDataset,
  frameIndex,
  visible = true,
  visibleCategories,
  disabledPinIds,
  selectedPinId,
  onSelectPin,
  containerSize,
  imageDimensions,
  zoomState = DEFAULT_ZOOM_STATE,
  buildings = [],
  onNavigateToBuilding,
  onOpenApartmentsForBuilding
}) {
  const pointerDownRef = useRef({ x: 0, y: 0 });

  const buildingsById = useMemo(
    () => new Map(buildings.map((b) => [b.id, b])),
    [buildings]
  );

  const layout = useMemo(() => {
    const cW = containerSize?.width || 0;
    const cH = containerSize?.height || 0;
    if (!visible || !pinDataset || frameIndex < 0 || cW <= 0 || cH <= 0) {
      return { items: [], useBlur: true, displayedBounds: null };
    }

    const imgW = imageDimensions?.width || pinDataset.imageWidth || 1920;
    const imgH = imageDimensions?.height || pinDataset.imageHeight || 1080;
    if (imgW <= 0 || imgH <= 0) {
      return { items: [], useBlur: true, displayedBounds: null };
    }

    const imgRect = computeDisplayedImageRect(cW, cH, imgW, imgH, zoomState);
    const displayedW = imgRect.width;
    const displayedH = imgRect.height;
    const offsetX = imgRect.left;
    const offsetY = imgRect.top;

    const active = [];
    for (const pin of pinDataset.pins) {
      if (!pin.enabled) continue;
      if (disabledPinIds?.has(pin.id)) continue;
      if (visibleCategories && !visibleCategories.has(pin.category)) continue;

      const frame = pin.frames[frameIndex];
      if (!frame || !frame.visible) continue;

      const anchorX = offsetX + frame.x * displayedW;
      const anchorY = offsetY + frame.y * displayedH;
      if (anchorX < -24 || anchorX > cW + 24 || anchorY < -24 || anchorY > cH + 24) {
        continue;
      }
      const isBuilding = pin.category === 'building' || Boolean(pin.buildingId);
      const isSelected = pin.id === selectedPinId;

      active.push({
        pin,
        anchorX,
        anchorY,
        isBuilding,
        isSelected,
        priority: (isSelected ? 1000 : 0) + (isBuilding ? 100 : 0)
      });
    }

    // Deterministic priority order: selected -> building -> amenity (stable by id)
    active.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.pin.id.localeCompare(b.pin.id);
    });

    const isCompactViewport = cW < 640 || cH < 500;
    const placedBoxes = [];
    const items = [];

    for (const entry of active) {
      const { pin, anchorX, anchorY, isBuilding, isSelected } = entry;
      const markerRadius = isCompactViewport ? 15 : 17;

      // Always register the fixed anchor marker footprint
      const markerBox = {
        left: anchorX - markerRadius,
        top: anchorY - markerRadius,
        right: anchorX + markerRadius,
        bottom: anchorY + markerRadius
      };

      const estLabelW = clamp(pin.label.length * 7.2 + 28, 72, isCompactViewport ? 148 : 196);
      const estLabelH = isBuilding ? 38 : 28;

      let showLabel = true;
      let labelSide = 'right';
      let labelOffsetX = 0;
      let labelOffsetY = 0;

      if (isBuilding) {
        const leaderH = isCompactViewport ? 22 : 28;
        const candidates = [
          { dx: 0, dy: -leaderH - estLabelH / 2 },
          { dx: 0, dy: -(leaderH + 28) - estLabelH / 2 },
          { dx: -44, dy: -leaderH - estLabelH / 2 },
          { dx: 44, dy: -leaderH - estLabelH / 2 }
        ];

        let chosen = null;
        for (const cand of candidates) {
          const cx = clamp(anchorX + cand.dx, estLabelW / 2 + 8, cW - estLabelW / 2 - 8);
          const cy = anchorY + cand.dy;
          const box = {
            left: cx - estLabelW / 2,
            top: cy - estLabelH / 2,
            right: cx + estLabelW / 2,
            bottom: cy + estLabelH / 2
          };
          if (box.top >= 8 && !placedBoxes.some((b) => boxesOverlap(box, b))) {
            chosen = { box, dx: cx - anchorX, dy: cand.dy };
            break;
          }
        }

        if (chosen) {
          labelOffsetX = chosen.dx;
          labelOffsetY = chosen.dy;
          placedBoxes.push(chosen.box);
        } else {
          showLabel = isSelected;
          labelOffsetY = -leaderH - estLabelH / 2;
        }
      } else {
        // Amenity pin label placement: right side -> left side -> above -> collapse to icon-only
        const rightBox = {
          left: anchorX + markerRadius + 6,
          top: anchorY - estLabelH / 2,
          right: anchorX + markerRadius + 6 + estLabelW,
          bottom: anchorY + estLabelH / 2
        };
        const leftBox = {
          left: anchorX - markerRadius - 6 - estLabelW,
          top: anchorY - estLabelH / 2,
          right: anchorX - markerRadius - 6,
          bottom: anchorY + estLabelH / 2
        };

        const fitsRight =
          rightBox.right <= cW - 10 && !placedBoxes.some((b) => boxesOverlap(rightBox, b));
        const fitsLeft =
          leftBox.left >= 10 && !placedBoxes.some((b) => boxesOverlap(leftBox, b));

        if (fitsRight) {
          labelSide = 'right';
          placedBoxes.push(rightBox);
        } else if (fitsLeft) {
          labelSide = 'left';
          placedBoxes.push(leftBox);
        } else if (isSelected) {
          labelSide = anchorX > cW * 0.62 ? 'left' : 'right';
          placedBoxes.push(labelSide === 'left' ? leftBox : rightBox);
        } else {
          showLabel = false;
        }
      }

      placedBoxes.push(markerBox);
      items.push({
        pin,
        anchorX,
        anchorY,
        isBuilding,
        isSelected,
        showLabel,
        labelSide,
        labelOffsetX,
        labelOffsetY
      });
    }

    // Minimize expensive backdrop-filter effects when many pins are visible simultaneously
    const useBlur = items.length <= 12;

    return {
      items,
      useBlur,
      displayedBounds: { offsetX, offsetY, displayedW, displayedH, cW, cH }
    };
  }, [
    visible,
    pinDataset,
    frameIndex,
    visibleCategories,
    disabledPinIds,
    selectedPinId,
    containerSize?.width,
    containerSize?.height,
    imageDimensions?.width,
    imageDimensions?.height,
    zoomState?.scale,
    zoomState?.offsetX,
    zoomState?.offsetY
  ]);

  if (!visible || layout.items.length === 0) {
    return null;
  }

  const selectedItem = layout.items.find((i) => i.isSelected) || null;
  const cW = layout.displayedBounds?.cW || 0;
  const cH = layout.displayedBounds?.cH || 0;
  const isCompactViewport = cW < 640 || cH < 500;

  const handlePinPointerDown = (e) => {
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePinClick = (e, pinId) => {
    e.stopPropagation();
    const dx = e.clientX - pointerDownRef.current.x;
    const dy = e.clientY - pointerDownRef.current.y;
    if (Math.hypot(dx, dy) > 6) {
      return;
    }
    onSelectPin(selectedPinId === pinId ? null : pinId);
  };

  const selectedMatchedBuilding = selectedItem?.pin.buildingId
    ? buildingsById.get(selectedItem.pin.buildingId) ?? null
    : null;

  const selectedCategoryInfo = selectedItem
    ? CATEGORY_CONFIG[selectedItem.pin.category] ?? CATEGORY_CONFIG.general
    : null;

  return (
    <div
      aria-label="Landscape location pins"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {layout.items.map((item) => {
        const {
          pin,
          anchorX,
          anchorY,
          isBuilding,
          isSelected,
          showLabel,
          labelSide,
          labelOffsetX,
          labelOffsetY
        } = item;

        const categoryInfo = CATEGORY_CONFIG[pin.category] ?? CATEGORY_CONFIG.general;
        const IconComponent = categoryInfo.icon || MapPin;
        const matchedBuilding = pin.buildingId ? buildingsById.get(pin.buildingId) : null;
        const availableCount = matchedBuilding
          ? matchedBuilding.apartments.filter((a) => a.availability === 'available').length
          : 0;

        const glassClass = layout.useBlur
          ? 'backdrop-blur-[12px]'
          : '';

        if (isBuilding) {
          const labelTop = labelOffsetY;
          const leaderHeight = Math.max(12, Math.round(Math.abs(labelTop) - 16));

          return (
            <div
              key={pin.id}
              data-pin-id={pin.id}
              style={{
                transform: `translate3d(${anchorX}px, ${anchorY}px, 0)`,
                zIndex: isSelected ? 35 : 25
              }}
              className="pointer-events-none absolute left-0 top-0"
            >
              {/* Exact coordinate anchor dot */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-[#292B2E]/85 shadow"
              />

              {/* Vertical leader line */}
              {showLabel && (
                <span
                  aria-hidden="true"
                  style={{
                    height: `${leaderHeight}px`,
                    transform: `translate3d(${labelOffsetX * 0.5}px, -${leaderHeight}px, 0)`
                  }}
                  className="pointer-events-none absolute left-0 top-0 w-[1.5px] -translate-x-1/2 bg-white/75"
                />
              )}

              <button
                type="button"
                data-pin-trigger="true"
                onPointerDown={handlePinPointerDown}
                onClick={(e) => handlePinClick(e, pin.id)}
                aria-pressed={isSelected}
                aria-label={`${pin.label} (${categoryInfo.label})`}
                title={pin.label}
                style={{
                  transform: showLabel
                    ? `translate3d(calc(-50% + ${labelOffsetX}px), calc(${labelOffsetY}px - 50%), 0)`
                    : 'translate3d(-50%, -50%, 0)'
                }}
                className={`pointer-events-auto absolute left-0 top-0 flex items-center gap-1.5 rounded-[14px] border border-white/25 text-white shadow-[0_6px_20px_rgba(0,0,0,0.28)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${glassClass} ${
                  showLabel
                    ? isCompactViewport
                      ? 'px-2.5 py-1 text-[11px]'
                      : 'px-3 py-1.5 text-xs'
                    : 'h-8 w-8 justify-center rounded-full p-0'
                } ${
                  isSelected
                    ? 'bg-[rgba(41,43,46,0.92)] border-white/70'
                    : layout.useBlur
                      ? 'bg-[rgba(41,43,46,0.65)] hover:bg-[rgba(41,43,46,0.85)]'
                      : 'bg-[rgba(41,43,46,0.84)] hover:bg-[rgba(41,43,46,0.94)]'
                }`}
              >
                <IconComponent className="h-3.5 w-3.5 shrink-0 text-white" aria-hidden="true" />
                {showLabel && (
                  <span className="max-w-[140px] truncate font-medium whitespace-nowrap">
                    {pin.label}
                  </span>
                )}
                {showLabel && matchedBuilding && (
                  <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white/95">
                    {availableCount} avail.
                  </span>
                )}
              </button>
            </div>
          );
        }

        // Amenity pin variant
        return (
          <div
            key={pin.id}
            data-pin-id={pin.id}
            style={{
              transform: `translate3d(${anchorX}px, ${anchorY}px, 0)`,
              zIndex: isSelected ? 35 : 20
            }}
            className="pointer-events-none absolute left-0 top-0"
          >
            <button
              type="button"
              data-pin-trigger="true"
              onPointerDown={handlePinPointerDown}
              onClick={(e) => handlePinClick(e, pin.id)}
              aria-pressed={isSelected}
              aria-label={`${pin.label} (${categoryInfo.label})`}
              title={pin.label}
              className={`pointer-events-auto relative flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-white shadow-[0_6px_18px_rgba(0,0,0,0.28)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${glassClass} ${
                isCompactViewport ? 'h-8 w-8' : 'h-9 w-9'
              } ${
                isSelected
                  ? 'border-white/80 bg-[rgba(41,43,46,0.92)] ring-2 ring-white/40'
                  : layout.useBlur
                    ? 'border-white/25 bg-[rgba(41,43,46,0.65)] hover:bg-[rgba(41,43,46,0.86)]'
                    : 'border-white/25 bg-[rgba(41,43,46,0.84)] hover:bg-[rgba(41,43,46,0.95)]'
              }`}
            >
              <IconComponent
                className={isCompactViewport ? 'h-4 w-4 text-white' : 'h-4 w-4 text-white'}
                aria-hidden="true"
              />
            </button>

            {showLabel && (
              <button
                type="button"
                data-pin-trigger="true"
                onPointerDown={handlePinPointerDown}
                onClick={(e) => handlePinClick(e, pin.id)}
                tabIndex={-1}
                aria-hidden="true"
                className={`pointer-events-auto absolute top-0 -translate-y-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium text-white shadow-[0_4px_14px_rgba(0,0,0,0.25)] transition-colors duration-150 ${glassClass} ${
                  labelSide === 'left'
                    ? isCompactViewport
                      ? 'right-5'
                      : 'right-6'
                    : isCompactViewport
                      ? 'left-5'
                      : 'left-6'
                } ${
                  isSelected
                    ? 'border-white/75 bg-[rgba(41,43,46,0.92)]'
                    : layout.useBlur
                      ? 'border-white/25 bg-[rgba(41,43,46,0.65)] hover:bg-[rgba(41,43,46,0.86)]'
                      : 'border-white/25 bg-[rgba(41,43,46,0.84)] hover:bg-[rgba(41,43,46,0.95)]'
                }`}
              >
                {pin.label}
              </button>
            )}
          </div>
        );
      })}

      {/* Compact Frosted-Glass Info Popover for Selected Pin */}
      {selectedItem && (
        <div
          data-no-scrub="true"
          role="dialog"
          aria-label={`${selectedItem.pin.label} details`}
          style={{
            left: `${clamp(
              selectedItem.anchorX,
              isCompactViewport ? 140 : 164,
              Math.max(isCompactViewport ? 140 : 164, cW - (isCompactViewport ? 140 : 164))
            )}px`,
            top: `${
              selectedItem.anchorY > cH * 0.55
                ? clamp(selectedItem.anchorY - 24, 96, cH - 72)
                : clamp(selectedItem.anchorY + 24, 80, cH - 180)
            }px`,
            transform:
              selectedItem.anchorY > cH * 0.55
                ? 'translate3d(-50%, -100%, 0)'
                : 'translate3d(-50%, 0, 0)'
          }}
          className="glass-surface pointer-events-auto absolute z-40 w-[min(272px,calc(100%-2rem))] rounded-[18px] p-3.5 text-white shadow-[0_14px_34px_rgba(0,0,0,0.38)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15">
                {(() => {
                  const PopIcon = selectedCategoryInfo?.icon || MapPin;
                  return <PopIcon className="h-4 w-4 text-white" aria-hidden="true" />;
                })()}
              </span>
              <div className="min-w-0">
                <h4 className="truncate text-xs font-semibold text-white sm:text-sm">
                  {selectedItem.pin.label}
                </h4>
                <p className="text-[11px] text-white/75">
                  {selectedCategoryInfo?.label}
                  {selectedItem.pin.distance ? ` · ${selectedItem.pin.distance}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectPin(null)}
              aria-label="Close location details"
              title="Close"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {selectedItem.pin.description && (
            <p className="mt-2 text-[11px] leading-relaxed text-white/85">
              {selectedItem.pin.description}
            </p>
          )}

          {selectedItem.pin.distance && !selectedItem.pin.description && (
            <p className="mt-2 flex items-center gap-1 text-[11px] text-white/85">
              <Navigation className="h-3 w-3" aria-hidden="true" />
              <span>{selectedItem.pin.distance} away</span>
            </p>
          )}

          {selectedMatchedBuilding && (
            <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/15 pt-2.5">
              {onNavigateToBuilding && (
                <button
                  type="button"
                  onClick={() => onNavigateToBuilding(selectedMatchedBuilding.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/30"
                >
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View Building</span>
                </button>
              )}
              {onOpenApartmentsForBuilding && (
                <button
                  type="button"
                  onClick={() => onOpenApartmentsForBuilding(selectedMatchedBuilding.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-white/12 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/25"
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Apartments</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
