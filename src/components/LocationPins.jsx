import { useEffect, useMemo, useRef, useState } from 'react';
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
  dimmed = false,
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
  const [renderedPopover, setRenderedPopover] = useState(null);
  const [popoverVisible, setPopoverVisible] = useState(false);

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

  const selectedItem = visible ? layout.items.find((i) => i.isSelected) || null : null;

  // Smooth fade-in and fade-out for the active location pin popover
  useEffect(() => {
    if (selectedItem) {
      setRenderedPopover(selectedItem);
      const rafId = requestAnimationFrame(() => {
        setPopoverVisible(true);
      });
      return () => cancelAnimationFrame(rafId);
    }

    setPopoverVisible(false);
    const timer = window.setTimeout(() => {
      setRenderedPopover(null);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [selectedItem]);

  // Dismiss active popup when clicking or tapping anywhere outside the popup or pin buttons
  useEffect(() => {
    if (!selectedPinId || typeof onSelectPin !== 'function') return undefined;

    const handleOutsidePointerDown = (e) => {
      const target = e.target;
      if (
        target instanceof Element &&
        (target.closest('[data-pin-popover="true"]') ||
          target.closest('[data-pin-trigger="true"]'))
      ) {
        return;
      }
      onSelectPin(null);
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown, { capture: true });
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown, { capture: true });
    };
  }, [selectedPinId, onSelectPin]);

  if (!visible && !renderedPopover) {
    return null;
  }

  if (layout.items.length === 0 && !renderedPopover) {
    return null;
  }

  const cW = layout.displayedBounds?.cW || containerSize?.width || 0;
  const cH = layout.displayedBounds?.cH || containerSize?.height || 0;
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

  const activePopoverItem = selectedItem || renderedPopover;
  const selectedMatchedBuilding = activePopoverItem?.pin.buildingId
    ? buildingsById.get(activePopoverItem.pin.buildingId) ?? null
    : null;

  const selectedCategoryInfo = activePopoverItem
    ? CATEGORY_CONFIG[activePopoverItem.pin.category] ?? CATEGORY_CONFIG.general
    : null;

  let popoverStyle = null;
  if (activePopoverItem && cW > 0 && cH > 0) {
    const bulletsCount = activePopoverItem.pin.bulletPoints?.length || 0;
    const popupWidth = Math.min(300, Math.max(220, cW - 24));
    const halfW = popupWidth / 2;
    const leftPx = clamp(
      activePopoverItem.anchorX,
      halfW + 12,
      Math.max(halfW + 12, cW - halfW - 12)
    );

    const safeTop = isCompactViewport ? 52 : 76;
    const safeBottom = isCompactViewport ? 64 : 84;
    const availH = Math.max(120, cH - safeTop - safeBottom);
    const estH = Math.min(
      availH,
      bulletsCount > 0 ? Math.min(300, 74 + bulletsCount * 24) : 138
    );

    let topPx;
    let translateY;
    if (activePopoverItem.anchorY - 20 - estH >= safeTop) {
      topPx = activePopoverItem.anchorY - 20;
      translateY = '-100%';
    } else if (activePopoverItem.anchorY + 20 + estH <= cH - safeBottom) {
      topPx = activePopoverItem.anchorY + 20;
      translateY = '0%';
    } else {
      topPx = safeTop + availH / 2;
      translateY = '-50%';
    }

    popoverStyle = {
      width: `${popupWidth}px`,
      maxHeight: `${availH}px`,
      left: `${leftPx}px`,
      top: `${topPx}px`,
      transform: `translate3d(-50%, ${translateY}, 0) scale(${popoverVisible ? 1 : 0.96})`
    };
  }

  const showCategorySubtitle =
    activePopoverItem &&
    (Boolean(activePopoverItem.pin.distance) ||
      (selectedCategoryInfo?.label &&
        selectedCategoryInfo.label.toLowerCase() !==
          activePopoverItem.pin.label.toLowerCase()));

  return (
    <div
      aria-label="Landscape location pins"
      data-pins-dimmed={dimmed ? 'true' : 'false'}
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      <div
        className={`pointer-events-none absolute inset-0 transition-[opacity,filter] duration-[260ms] ease-out motion-reduce:transition-none ${
          dimmed ? 'pins-dimmed' : 'opacity-100'
        }`}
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
                className="pointer-events-none absolute left-0 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--brand-gold)] ring-2 ring-[var(--brand-charcoal)]/90 shadow"
              />

              {/* Vertical leader line */}
              {showLabel && (
                <span
                  aria-hidden="true"
                  style={{
                    height: `${leaderHeight}px`,
                    transform: `translate3d(${labelOffsetX * 0.5}px, -${leaderHeight}px, 0)`
                  }}
                  className="pointer-events-none absolute left-0 top-0 w-[1.5px] -translate-x-1/2 bg-[var(--brand-gold)]/75"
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
                className={`pointer-events-auto absolute left-0 top-0 flex items-center gap-1.5 rounded-[14px] border shadow-[0_6px_22px_rgba(0,0,0,0.34)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${glassClass} ${
                  showLabel
                    ? isCompactViewport
                      ? 'px-2.5 py-1 text-[11px]'
                      : 'px-3 py-1.5 text-xs'
                    : 'h-8 w-8 justify-center rounded-full p-0'
                } ${
                  isSelected
                    ? 'border-[var(--brand-gold)] bg-[rgba(21,22,20,0.92)] text-[var(--brand-gold)]'
                    : layout.useBlur
                      ? 'border-[var(--glass-border)] bg-[var(--glass-background)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-background-elevated)]'
                      : 'border-[var(--glass-border)] bg-[var(--glass-background-elevated)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-background-solid)]'
                }`}
              >
                <IconComponent className="h-3.5 w-3.5 shrink-0 text-current" aria-hidden="true" />
                {showLabel && (
                  <span className="max-w-[140px] truncate font-medium whitespace-nowrap">
                    {pin.label}
                  </span>
                )}
                {showLabel && matchedBuilding && (
                  <span className="rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--brand-ivory)]">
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
              className={`pointer-events-auto relative flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border shadow-[0_6px_18px_rgba(0,0,0,0.34)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${glassClass} ${
                isCompactViewport ? 'h-8 w-8' : 'h-9 w-9'
              } ${
                isSelected
                  ? 'border-[var(--brand-gold)] bg-[rgba(21,22,20,0.92)] text-[var(--brand-gold)] ring-2 ring-[rgba(200,164,109,0.35)]'
                  : layout.useBlur
                    ? 'border-[var(--glass-border)] bg-[var(--glass-background)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-background-elevated)]'
                    : 'border-[var(--glass-border)] bg-[var(--glass-background-elevated)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-background-solid)]'
              }`}
            >
              <IconComponent
                className="h-4 w-4 text-current"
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
                className={`pointer-events-auto absolute top-0 -translate-y-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium shadow-[0_4px_14px_rgba(0,0,0,0.3)] transition-colors duration-150 ${glassClass} ${
                  labelSide === 'left'
                    ? isCompactViewport
                      ? 'right-5'
                      : 'right-6'
                    : isCompactViewport
                      ? 'left-5'
                      : 'left-6'
                } ${
                  isSelected
                    ? 'border-[var(--brand-gold)] bg-[rgba(21,22,20,0.92)] text-[var(--brand-gold)]'
                    : layout.useBlur
                      ? 'border-[var(--glass-border)] bg-[var(--glass-background)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-background-elevated)]'
                      : 'border-[var(--glass-border)] bg-[var(--glass-background-elevated)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-background-solid)]'
                }`}
              >
                {pin.label}
              </button>
            )}
          </div>
        );
      })}
      </div>

      {/* Compact Frosted-Glass Info Popover for Selected Pin */}
      {activePopoverItem && popoverStyle && (
        <div
          data-no-scrub="true"
          data-pin-popover="true"
          data-pin-popover-id={activePopoverItem.pin.id}
          role="dialog"
          aria-label={`${activePopoverItem.pin.label} details`}
          aria-hidden={!popoverVisible}
          style={popoverStyle}
          className={`glass-surface absolute z-40 flex flex-col overflow-hidden rounded-[18px] p-3.5 text-left text-[var(--brand-ivory)] shadow-[0_14px_38px_rgba(0,0,0,0.48)] transition-[opacity,transform] duration-180 ease-out ${
            popoverVisible
              ? 'pointer-events-auto opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          <div className="flex shrink-0 items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-gold)]">
                {(() => {
                  const PopIcon = selectedCategoryInfo?.icon || MapPin;
                  return <PopIcon className="h-4 w-4 text-current" aria-hidden="true" />;
                })()}
              </span>
              <div className="min-w-0">
                <h4 className="truncate text-xs font-semibold tracking-[0.02em] text-[var(--brand-ivory)] sm:text-sm">
                  {activePopoverItem.pin.label}
                </h4>
                {showCategorySubtitle && (
                  <p className="text-[11px] text-[var(--brand-muted)]">
                    {selectedCategoryInfo?.label}
                    {activePopoverItem.pin.distance
                      ? ` · ${activePopoverItem.pin.distance}`
                      : ''}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectPin(null)}
              aria-label="Close location details"
              title="Close"
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-ivory)] transition hover:bg-[rgba(200,164,109,0.24)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            {activePopoverItem.pin.bulletPoints &&
              activePopoverItem.pin.bulletPoints.length > 0 && (
                <ul className="mt-2.5 space-y-1.5 text-left text-[11px] leading-snug text-[var(--brand-ivory)]/90 sm:text-xs">
                  {activePopoverItem.pin.bulletPoints.map((point, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[var(--brand-gold)]"
                      />
                      <span className="min-w-0 break-words">{point}</span>
                    </li>
                  ))}
                </ul>
              )}

            {activePopoverItem.pin.description && (
              <p className="mt-2 text-left text-[11px] leading-relaxed text-[var(--brand-ivory)]/85">
                {activePopoverItem.pin.description}
              </p>
            )}

            {activePopoverItem.pin.distance &&
              !activePopoverItem.pin.description &&
              !(activePopoverItem.pin.bulletPoints?.length > 0) && (
                <p className="mt-2 flex items-center gap-1 text-[11px] text-[var(--brand-muted)]">
                  <Navigation className="h-3 w-3 text-[var(--brand-gold)]" aria-hidden="true" />
                  <span>{activePopoverItem.pin.distance} away</span>
                </p>
              )}
          </div>

          {selectedMatchedBuilding && (
            <div className="mt-2.5 flex shrink-0 items-center gap-1.5 border-t border-[var(--glass-border)] pt-2.5">
              {onNavigateToBuilding && (
                <button
                  type="button"
                  onClick={() => onNavigateToBuilding(selectedMatchedBuilding.id)}
                  className="btn-brand-primary inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] px-2.5 py-1.5 text-[11px] font-semibold"
                >
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View Building</span>
                </button>
              )}
              {onOpenApartmentsForBuilding && (
                <button
                  type="button"
                  onClick={() => onOpenApartmentsForBuilding(selectedMatchedBuilding.id)}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-[var(--glass-border)] bg-[var(--glass-active)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--brand-ivory)] transition hover:border-[var(--brand-gold-border-strong)] hover:bg-[rgba(200,164,109,0.24)]"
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
