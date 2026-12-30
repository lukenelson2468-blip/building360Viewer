import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getFeatureIcon } from '../utils/apartmentFeatureData';
import { computeDisplayedImageRect, DEFAULT_ZOOM_STATE } from '../utils/scrubberZoom';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function boxesOverlap(a, b, pad = 4) {
  return !(
    a.right + pad < b.left ||
    a.left - pad > b.right ||
    a.bottom + pad < b.top ||
    a.top - pad > b.bottom
  );
}

/**
 * Reusable frame-synchronized, zoom-compatible apartment feature pins overlay.
 * Anchors each pin to the exact rendered image bounds (accounting for object-fit: contain
 * letterboxing and active zoom transforms) while keeping pin markers and labels unscaled.
 */
export function ApartmentFeaturePins({
  dataset,
  frameIndex = 0,
  visible = false,
  selectedFeatureId = null,
  onSelectFeature,
  onOpenPanorama,
  containerSize,
  imageDimensions,
  zoomState = DEFAULT_ZOOM_STATE
}) {
  const pointerDownRef = useRef({ x: 0, y: 0 });
  const [renderedPopover, setRenderedPopover] = useState(null);
  const [popoverVisible, setPopoverVisible] = useState(false);

  const layout = useMemo(() => {
    const cW = containerSize?.width || 0;
    const cH = containerSize?.height || 0;
    if (!visible || !dataset || frameIndex < 0 || cW <= 0 || cH <= 0) {
      return { items: [], cW, cH };
    }

    const imgW = imageDimensions?.width || dataset.imageWidth || 1920;
    const imgH = imageDimensions?.height || dataset.imageHeight || 1080;
    if (imgW <= 0 || imgH <= 0) {
      return { items: [], cW, cH };
    }

    const frameCount = dataset.frameCount || 0;
    if (frameCount <= 0) {
      return { items: [], cW, cH };
    }

    // Wrap cleanly across sequence boundary
    const normalizedFrameIdx = ((frameIndex % frameCount) + frameCount) % frameCount;
    const imgRect = computeDisplayedImageRect(cW, cH, imgW, imgH, zoomState);

    const active = [];
    for (const pin of dataset.pins) {
      if (!pin.enabled) continue;
      const frame = pin.frames[normalizedFrameIdx];
      if (!frame || !frame.visible) continue;

      const anchorX = imgRect.left + frame.x * imgRect.width;
      const anchorY = imgRect.top + frame.y * imgRect.height;

      // Hide pins outside visible scrubber bounds when zoomed in
      if (anchorX < -16 || anchorX > cW + 16 || anchorY < -16 || anchorY > cH + 16) {
        continue;
      }

      const isClickable = pin.clickable !== false;
      const isSelected = isClickable && pin.id === selectedFeatureId;
      active.push({
        pin,
        anchorX,
        anchorY,
        isClickable,
        isSelected,
        priority: isSelected ? 100 : isClickable ? 10 : 0
      });
    }

    active.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.pin.id.localeCompare(b.pin.id);
    });

    const isCompact = cW < 360 || cH < 240;
    const markerRadius = isCompact ? 13 : 15;
    const placedBoxes = [];
    const items = [];

    for (const entry of active) {
      const { pin, anchorX, anchorY, isSelected } = entry;
      const markerBox = {
        left: anchorX - markerRadius,
        top: anchorY - markerRadius,
        right: anchorX + markerRadius,
        bottom: anchorY + markerRadius
      };

      const estLabelW = clamp(pin.label.length * 6.8 + 20, 56, isCompact ? 112 : 148);
      const estLabelH = 24;

      const rightBox = {
        left: anchorX + markerRadius + 5,
        top: anchorY - estLabelH / 2,
        right: anchorX + markerRadius + 5 + estLabelW,
        bottom: anchorY + estLabelH / 2
      };
      const leftBox = {
        left: anchorX - markerRadius - 5 - estLabelW,
        top: anchorY - estLabelH / 2,
        right: anchorX - markerRadius - 5,
        bottom: anchorY + estLabelH / 2
      };

      const fitsRight =
        rightBox.right <= cW - 8 && !placedBoxes.some((b) => boxesOverlap(rightBox, b));
      const fitsLeft =
        leftBox.left >= 8 && !placedBoxes.some((b) => boxesOverlap(leftBox, b));

      let showLabel = true;
      let labelSide = 'right';
      if (fitsRight) {
        labelSide = 'right';
        placedBoxes.push(rightBox);
      } else if (fitsLeft) {
        labelSide = 'left';
        placedBoxes.push(leftBox);
      } else if (isSelected) {
        labelSide = anchorX > cW * 0.58 ? 'left' : 'right';
        placedBoxes.push(labelSide === 'left' ? leftBox : rightBox);
      } else {
        showLabel = false;
      }

      placedBoxes.push(markerBox);
      items.push({
        pin,
        anchorX,
        anchorY,
        isClickable: entry.isClickable,
        isSelected,
        showLabel,
        labelSide
      });
    }

    return { items, cW, cH };
  }, [
    visible,
    dataset,
    frameIndex,
    selectedFeatureId,
    containerSize?.width,
    containerSize?.height,
    imageDimensions?.width,
    imageDimensions?.height,
    zoomState?.scale,
    zoomState?.offsetX,
    zoomState?.offsetY
  ]);

  const selectedItem = visible ? layout.items.find((i) => i.isSelected) || null : null;

  // Smooth fade-in and fade-out for the active feature info popup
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

  // Dismiss feature popup when clicking/tapping anywhere outside the popup or feature pins
  useEffect(() => {
    if (!selectedFeatureId || typeof onSelectFeature !== 'function') return undefined;

    const handleOutsidePointerDown = (e) => {
      const target = e.target;
      if (
        target instanceof Element &&
        (target.closest('[data-feature-pin-popover="true"]') ||
          target.closest('[data-feature-pin-trigger="true"]'))
      ) {
        return;
      }
      onSelectFeature(null);
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown, { capture: true });
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown, { capture: true });
    };
  }, [selectedFeatureId, onSelectFeature]);

  if (!dataset || (!visible && !renderedPopover)) {
    return null;
  }

  const cW = layout.cW || containerSize?.width || 0;
  const cH = layout.cH || containerSize?.height || 0;
  const isCompact = cW < 360 || cH < 240;

  const handlePinPointerDown = (e) => {
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePinClick = (e, pin) => {
    e.stopPropagation();
    const dx = e.clientX - pointerDownRef.current.x;
    const dy = e.clientY - pointerDownRef.current.y;
    if (Math.hypot(dx, dy) > 6) {
      return;
    }
    if (pin.panorama && typeof onOpenPanorama === 'function') {
      onSelectFeature?.(null);
      onOpenPanorama(pin.panorama);
      return;
    }
    onSelectFeature?.(selectedFeatureId === pin.id ? null : pin.id);
  };

  const activePopover = selectedItem || renderedPopover;
  let popoverStyle = null;
  if (activePopover && cW > 0 && cH > 0) {
    const hasDetails =
      Boolean(activePopover.pin.description) ||
      Boolean(activePopover.pin.bulletPoints?.length);
    const popupW = Math.min(hasDetails ? 248 : 196, Math.max(150, cW - 20));
    const halfW = popupW / 2;
    const leftPx = clamp(
      activePopover.anchorX,
      halfW + 10,
      Math.max(halfW + 10, cW - halfW - 10)
    );

    const safeTop = 44; // Avoid top-right zoom controls & top-left preload indicator
    const safeBottom = 12;
    const availH = Math.max(64, cH - safeTop - safeBottom);
    const estH = Math.min(availH, hasDetails ? 128 : 54);

    let topPx;
    let translateY;
    if (activePopover.anchorY - 22 - estH >= safeTop) {
      topPx = activePopover.anchorY - 22;
      translateY = '-100%';
    } else if (activePopover.anchorY + 22 + estH <= cH - safeBottom) {
      topPx = activePopover.anchorY + 22;
      translateY = '0%';
    } else {
      topPx = safeTop + availH / 2;
      translateY = '-50%';
    }

    popoverStyle = {
      width: `${popupW}px`,
      maxHeight: `${availH}px`,
      left: `${leftPx}px`,
      top: `${topPx}px`,
      transform: `translate3d(-50%, ${translateY}, 0) scale(${popoverVisible ? 1 : 0.96})`
    };
  }

  return (
    <div
      aria-label="Apartment feature pins"
      data-feature-pins-layer="true"
      className={`pointer-events-none absolute inset-0 z-15 overflow-hidden transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {visible &&
        layout.items.map((item) => {
          const { pin, anchorX, anchorY, isClickable, isSelected, showLabel, labelSide } = item;
          const IconComponent = getFeatureIcon(pin);
          const isRedIndicator = pin.tone === 'red';

          // Non-clickable indicator pin (e.g. light red transparent Entrance marker)
          if (!isClickable) {
            return (
              <div
                key={pin.id}
                data-feature-pin-id={pin.id}
                data-feature-clickable="false"
                aria-label={pin.label}
                style={{
                  transform: `translate3d(${anchorX}px, ${anchorY}px, 0)`,
                  zIndex: 16
                }}
                className="pointer-events-none absolute left-0 top-0"
              >
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-0 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-[var(--brand-ivory)] backdrop-blur-[12px] ${
                    isCompact ? 'h-8 w-8' : 'h-9 w-9'
                  } ${
                    isRedIndicator
                      ? 'border-red-300/60 bg-red-500/35 shadow-[0_6px_18px_rgba(239,68,68,0.28)]'
                      : 'border-[var(--glass-border)] bg-[var(--glass-background)] shadow-[0_6px_18px_rgba(0,0,0,0.34)]'
                  }`}
                >
                  <IconComponent className="h-4 w-4 text-current" aria-hidden="true" />
                </span>

                {showLabel && (
                  <span
                    className={`absolute top-0 -translate-y-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium text-[var(--brand-ivory)] backdrop-blur-[12px] ${
                      labelSide === 'left'
                        ? isCompact
                          ? 'right-5'
                          : 'right-6'
                        : isCompact
                          ? 'left-5'
                          : 'left-6'
                    } ${
                      isRedIndicator
                        ? 'border-red-300/55 bg-red-500/30 shadow-[0_4px_14px_rgba(239,68,68,0.22)]'
                        : 'border-[var(--glass-border)] bg-[var(--glass-background)] shadow-[0_4px_14px_rgba(0,0,0,0.3)]'
                    }`}
                  >
                    {pin.label}
                  </span>
                )}
              </div>
            );
          }

          // Clickable feature pin matching landscape location pin styling
          return (
            <div
              key={pin.id}
              data-feature-pin-id={pin.id}
              data-feature-clickable="true"
              style={{
                transform: `translate3d(${anchorX}px, ${anchorY}px, 0)`,
                zIndex: isSelected ? 28 : 20
              }}
              className="pointer-events-none absolute left-0 top-0"
            >
              <button
                type="button"
                data-feature-pin-trigger="true"
                onPointerDown={handlePinPointerDown}
                onClick={(e) => handlePinClick(e, pin)}
                aria-pressed={pin.panorama ? undefined : isSelected}
                aria-label={
                  pin.panorama
                    ? `Open ${pin.label} 360 degree panorama`
                    : `Feature: ${pin.label}`
                }
                title={pin.panorama ? `${pin.label} — 360° View` : pin.label}
                className={`pointer-events-auto absolute left-0 top-0 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border shadow-[0_6px_18px_rgba(0,0,0,0.34)] backdrop-blur-[12px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] ${
                  isCompact ? 'h-8 w-8' : 'h-9 w-9'
                } ${
                  isSelected
                    ? 'border-[var(--brand-gold)] bg-[rgba(21,22,20,0.92)] text-[var(--brand-gold)] ring-2 ring-[rgba(200,164,109,0.35)]'
                    : 'border-[var(--glass-border)] bg-[var(--glass-background)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-background-elevated)]'
                }`}
              >
                <IconComponent className="h-4 w-4 text-current" aria-hidden="true" />
              </button>

              {showLabel && (
                <button
                  type="button"
                  data-feature-pin-trigger="true"
                  onPointerDown={handlePinPointerDown}
                  onClick={(e) => handlePinClick(e, pin)}
                  tabIndex={-1}
                  aria-hidden="true"
                  className={`pointer-events-auto absolute top-0 -translate-y-1/2 cursor-pointer whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium shadow-[0_4px_14px_rgba(0,0,0,0.3)] backdrop-blur-[12px] transition-colors duration-150 ${
                    labelSide === 'left'
                      ? isCompact
                        ? 'right-5'
                        : 'right-6'
                      : isCompact
                        ? 'left-5'
                        : 'left-6'
                  } ${
                    isSelected
                      ? 'border-[var(--brand-gold)] bg-[rgba(21,22,20,0.92)] text-[var(--brand-gold)]'
                      : 'border-[var(--glass-border)] bg-[var(--glass-background)] text-[var(--brand-ivory)] hover:border-[var(--brand-gold-border-strong)] hover:bg-[var(--glass-background-elevated)]'
                  }`}
                >
                  {pin.label}
                </button>
              )}
            </div>
          );
        })}

      {/* Compact frosted-glass feature information popup matching landscape pin popup */}
      {activePopover && popoverStyle && (
        <div
          data-no-scrub="true"
          data-no-sheet-drag="true"
          data-feature-pin-popover="true"
          data-feature-popover-id={activePopover.pin.id}
          role="dialog"
          aria-label={`${activePopover.pin.label} details`}
          aria-hidden={!popoverVisible}
          style={popoverStyle}
          onPointerDown={(e) => e.stopPropagation()}
          className={`glass-surface absolute z-30 flex flex-col overflow-hidden rounded-[18px] p-3.5 text-left text-[var(--brand-ivory)] shadow-[0_14px_38px_rgba(0,0,0,0.48)] transition-[opacity,transform] duration-180 ease-out ${
            popoverVisible
              ? 'pointer-events-auto opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          <div className="flex shrink-0 items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-gold)]">
                {(() => {
                  const PopIcon = getFeatureIcon(activePopover.pin);
                  return <PopIcon className="h-4 w-4 text-current" aria-hidden="true" />;
                })()}
              </span>
              <h4 className="truncate text-xs font-semibold tracking-[0.02em] text-[var(--brand-ivory)] sm:text-sm">
                {activePopover.pin.label}
              </h4>
            </div>

            <button
              type="button"
              onClick={() => onSelectFeature?.(null)}
              aria-label="Close feature details"
              title="Close"
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-active)] text-[var(--brand-ivory)] transition hover:bg-[rgba(200,164,109,0.24)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {(activePopover.pin.description ||
            (activePopover.pin.bulletPoints && activePopover.pin.bulletPoints.length > 0)) && (
            <div className="mt-2.5 min-h-0 flex-1 overflow-y-auto pr-0.5">
              {activePopover.pin.bulletPoints && activePopover.pin.bulletPoints.length > 0 && (
                <ul className="space-y-1.5 text-left text-[11px] leading-snug text-[var(--brand-ivory)]/90 sm:text-xs">
                  {activePopover.pin.bulletPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[var(--brand-gold)]"
                      />
                      <span className="min-w-0 break-words">{point}</span>
                    </li>
                  ))}
                </ul>
              )}

              {activePopover.pin.description && (
                <p className="text-left text-[11px] leading-relaxed text-[var(--brand-ivory)]/85">
                  {activePopover.pin.description}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
