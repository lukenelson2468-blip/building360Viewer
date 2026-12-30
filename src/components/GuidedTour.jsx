import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function rectsOverlap(a, b, pad = 6) {
  return !(
    a.right + pad <= b.left ||
    a.left - pad >= b.right ||
    a.bottom + pad <= b.top ||
    a.top - pad >= b.bottom
  );
}

/**
 * Resolve the visual bounding box of the target relative to containerEl.
 * Supports single DOM targets, full-canvas scrubber stages, and projected floor button clusters.
 */
function measureTargetRelativeRect(step, containerEl) {
  if (!step || !containerEl) return null;

  const cRect = containerEl.getBoundingClientRect();
  if (cRect.width <= 0 || cRect.height <= 0) return null;

  const root = containerEl.querySelector(step.targetSelector);
  if (!root) return null;

  const rootStyle = window.getComputedStyle(root);
  if (rootStyle.display === 'none' || rootStyle.visibility === 'hidden' || rootStyle.opacity === '0') {
    return null;
  }

  if (step.targetMode === 'floor-cluster') {
    const parentLoading = root.parentElement?.querySelector('[data-loading="true"]');
    if (parentLoading) return null;

    const buttons = root.querySelectorAll('button[data-floor-number]');
    let minL = Infinity;
    let minT = Infinity;
    let maxR = -Infinity;
    let maxB = -Infinity;
    let visibleCount = 0;

    for (const btn of buttons) {
      const style = window.getComputedStyle(btn);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const r = btn.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.right < cRect.left || r.left > cRect.right || r.bottom < cRect.top || r.top > cRect.bottom) {
        continue;
      }
      minL = Math.min(minL, r.left - cRect.left);
      minT = Math.min(minT, r.top - cRect.top);
      maxR = Math.max(maxR, r.right - cRect.left);
      maxB = Math.max(maxB, r.bottom - cRect.top);
      visibleCount += 1;
    }

    if (visibleCount === 0 || !Number.isFinite(minL)) return null;

    const pad = step.spotlightPadding ?? 10;
    const left = clamp(minL - pad, 6, cRect.width - 20);
    const top = clamp(minT - pad, 6, cRect.height - 20);
    const right = clamp(maxR + pad, left + 20, cRect.width - 6);
    const bottom = clamp(maxB + pad, top + 20, cRect.height - 6);

    return {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
      radius: 18,
      isCanvas: false
    };
  }

  const r = root.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;

  // Guard against off-screen / scrolled-away targets
  const relL = r.left - cRect.left;
  const relT = r.top - cRect.top;
  const relR = r.right - cRect.left;
  const relB = r.bottom - cRect.top;
  if (relR < 4 || relL > cRect.width - 4 || relB < 4 || relT > cRect.height - 4) {
    return null;
  }

  const isCanvas =
    step.targetMode === 'canvas' ||
    (r.width > cRect.width * 0.72 && r.height > cRect.height * 0.72);

  if (isCanvas) {
    return {
      left: 0,
      top: 0,
      right: cRect.width,
      bottom: cRect.height,
      width: cRect.width,
      height: cRect.height,
      radius: 16,
      isCanvas: true
    };
  }

  const pad = step.spotlightPadding ?? 6;
  const left = clamp(relL - pad, 4, cRect.width - 16);
  const top = clamp(relT - pad, 4, cRect.height - 16);
  const right = clamp(relR + pad, left + 16, cRect.width - 4);
  const bottom = clamp(relB + pad, top + 16, cRect.height - 4);
  const computedRadius = parseFloat(rootStyle.borderRadius) || 14;

  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
    radius: Math.min(24, Math.max(12, computedRadius + 3)),
    isCanvas: false
  };
}

/**
 * Compute optimal non-overlapping position & directional arrow for the ivory tour card.
 * Automatically adapts across desktop, tablet, mobile portrait, and mobile landscape.
 */
function computeCardPlacement(step, targetRect, cardW, cardH, vw, vh, isCompactLandscape) {
  const isSmallMobile = vw < 640 || vh < 500;
  const margin = isSmallMobile ? 10 : 18;
  const gap = isSmallMobile ? 10 : 14;

  // Full-canvas targets (e.g., Step 1 Landscape Scrubber): dock unobtrusively clear of the central tower
  if (targetRect.isCanvas) {
    if (isCompactLandscape) {
      // Mobile landscape: sit neatly beside the left vertical rail, clear of BrandingBadge,
      // the central Hero Tower, and the bottom Reset North / Fullscreen / Zoom controls
      const left = clamp(76, margin, Math.max(margin, vw - cardW - margin));
      const top = clamp(72, 66, Math.max(66, vh - cardH - 72));
      return { left, top, placement: 'docked', arrow: null };
    }
    if (vw < 640) {
      // Mobile portrait: sit neatly above the bottom controls, clear of the 16:9 center render
      const left = clamp((vw - cardW) / 2, margin, Math.max(margin, vw - cardW - margin));
      const top = clamp(vh - cardH - 80, 72, Math.max(72, vh - cardH - margin));
      return { left, top, placement: 'docked', arrow: null };
    }
    if (vw < 1024) {
      // Tablet portrait: lower-left placement sitting cleanly above the bottom control bar
      const left = margin + 4;
      const top = clamp(vh - cardH - 86, 82, Math.max(82, vh - cardH - margin));
      return { left, top, placement: 'docked', arrow: null };
    }
    // Desktop: refined lower-left gallery placement clear of center building & bottom controls
    const left = margin + 4;
    const top = clamp(vh - cardH - 22, 82, Math.max(82, vh - cardH - margin));
    return { left, top, placement: 'docked', arrow: null };
  }

  const targetCx = targetRect.left + targetRect.width / 2;
  const targetCy = targetRect.top + targetRect.height / 2;

  // In compact landscape, top navigation sits on the left vertical rail so prefer right placement
  const preferred =
    isCompactLandscape &&
    (step.id === 'location-pins' || step.id === 'apartments-nav')
      ? 'right'
      : step.preferredPlacement || 'bottom';

  const baseOrder = ['right', 'left', 'top', 'bottom'];
  const candidates = [
    ...(preferred !== 'bottom-left' ? [preferred] : []),
    ...baseOrder.filter((side) => side !== preferred)
  ];

  // Protect the central Hero Tower on Landscape apartment-carousel step and the 3D Hero Tower
  // (which sits to the left of the floor buttons) on Building floor-selector step.
  const towerZone =
    !isSmallMobile && step.id === 'apartment-carousel'
      ? {
          left: vw * 0.37,
          right: vw * 0.63,
          top: vh * 0.14,
          bottom: vh * 0.84
        }
      : !isSmallMobile && step.id === 'floor-selector'
        ? {
            left: Math.max(0, targetRect.left - vw * 0.28),
            right: targetRect.left,
            top: vh * 0.14,
            bottom: vh * 0.86
          }
        : null;

  let bestFit = null;

  for (let i = 0; i < candidates.length; i += 1) {
    const side = candidates[i];
    let left;
    let top;

    if (side === 'bottom') {
      left = clamp(targetCx - cardW / 2, margin, Math.max(margin, vw - cardW - margin));
      top = targetRect.bottom + gap;
    } else if (side === 'top') {
      left = clamp(targetCx - cardW / 2, margin, Math.max(margin, vw - cardW - margin));
      top = targetRect.top - gap - cardH;
    } else if (side === 'left') {
      left = targetRect.left - gap - cardW;
      top = clamp(targetCy - cardH / 2, margin, Math.max(margin, vh - cardH - margin));
    } else {
      left = targetRect.right + gap;
      top = clamp(targetCy - cardH / 2, margin, Math.max(margin, vh - cardH - margin));
    }

    const box = { left, top, right: left + cardW, bottom: top + cardH };
    const inBounds =
      box.left >= margin - 1 &&
      box.top >= margin - 1 &&
      box.right <= vw - margin + 1 &&
      box.bottom <= vh - margin + 1;

    if (!inBounds || rectsOverlap(box, targetRect, 4)) {
      continue;
    }

    // Score prefers earlier candidate order and penalizes overlapping the Hero Tower
    const towerPenalty = towerZone && rectsOverlap(box, towerZone, 0) ? 10 : 0;
    const score = i + towerPenalty;

    if (!bestFit || score < bestFit.score) {
      let arrow = null;
      if (side === 'bottom') {
        arrow = { side: 'top', offset: clamp(targetCx - left, 22, Math.max(22, cardW - 22)) };
      } else if (side === 'top') {
        arrow = { side: 'bottom', offset: clamp(targetCx - left, 22, Math.max(22, cardW - 22)) };
      } else if (side === 'left') {
        arrow = { side: 'right', offset: clamp(targetCy - top, 22, Math.max(22, cardH - 22)) };
      } else {
        arrow = { side: 'left', offset: clamp(targetCy - top, 22, Math.max(22, cardH - 22)) };
      }
      bestFit = { left, top, placement: side, arrow, score };
    }
  }

  // On desktop/tablet Step 5 (apartment-carousel), if every anchored side either collides with
  // the central Hero Tower or doesn't fit clear of Prev/Next controls, dock cleanly in lower-left.
  if (
    !isSmallMobile &&
    step.id === 'apartment-carousel' &&
    (!bestFit || bestFit.score >= 10)
  ) {
    const dockedLeft = margin + 4;
    const dockedTop = clamp(vh - cardH - 22, 82, Math.max(82, vh - cardH - margin));
    const dockedBox = {
      left: dockedLeft,
      top: dockedTop,
      right: dockedLeft + cardW,
      bottom: dockedTop + cardH
    };
    if (!rectsOverlap(dockedBox, targetRect, 6)) {
      return { left: dockedLeft, top: dockedTop, placement: 'docked', arrow: null };
    }
  }

  if (bestFit) {
    return bestFit;
  }

  // Mobile / tight viewport fallback: dock cleanly away from the target so the control stays clickable
  const targetInLowerHalf = targetCy > vh * 0.5;
  const fallbackLeft = clamp((vw - cardW) / 2, margin, Math.max(margin, vw - cardW - margin));
  const fallbackTop = targetInLowerHalf
    ? margin
    : Math.max(margin, vh - cardH - margin);

  return {
    left: fallbackLeft,
    top: fallbackTop,
    placement: 'docked',
    arrow: null
  };
}

/**
 * Reusable luxury GuidedTour overlay with non-blocking SVG cutout spotlight,
 * champagne-gold target highlight, warm ivory tutorial cards, and full keyboard/mobile support.
 */
export function GuidedTour({
  active = false,
  steps = [],
  currentStepIndex = 0,
  stepAvailable = true,
  containerRef,
  isCompactLandscape = false,
  onNext,
  onBack,
  onSkip,
  onClose
}) {
  const maskId = useId().replace(/:/g, '');
  const cardRef = useRef(null);
  const [layout, setLayout] = useState(null);

  const step = active && stepAvailable ? steps[currentStepIndex] ?? null : null;
  const totalSteps = steps.length;
  const isFirst = currentStepIndex <= 0;
  const isLast = currentStepIndex >= totalSteps - 1;

  const measureAndPosition = useCallback(() => {
    const containerEl = containerRef?.current;
    if (!step || !containerEl) {
      setLayout(null);
      return;
    }

    const cRect = containerEl.getBoundingClientRect();
    if (cRect.width <= 0 || cRect.height <= 0) {
      setLayout(null);
      return;
    }

    const targetRect = measureTargetRelativeRect(step, containerEl);
    if (!targetRect) {
      setLayout(null);
      return;
    }

    const isCompact = cRect.width < 640 || cRect.height < 500;
    const defaultCardW = isCompactLandscape
      ? Math.min(268, Math.max(240, cRect.width - 100))
      : isCompact
        ? Math.min(312, Math.max(248, cRect.width - 20))
        : 328;
    const cardEl = cardRef.current;
    const cardW = cardEl?.offsetWidth || defaultCardW;
    const cardH = cardEl?.offsetHeight || (isCompactLandscape ? 156 : isCompact ? 168 : 196);

    const cardPlacement = computeCardPlacement(
      step,
      targetRect,
      cardW,
      cardH,
      cRect.width,
      cRect.height,
      isCompactLandscape
    );

    const nextLayout = {
      vw: cRect.width,
      vh: cRect.height,
      targetRect,
      card: cardPlacement,
      isCompact
    };

    setLayout((prev) => {
      if (
        prev &&
        Math.abs(prev.vw - nextLayout.vw) < 0.5 &&
        Math.abs(prev.vh - nextLayout.vh) < 0.5 &&
        prev.isCompact === nextLayout.isCompact &&
        prev.targetRect.isCanvas === nextLayout.targetRect.isCanvas &&
        Math.abs(prev.targetRect.left - nextLayout.targetRect.left) < 0.5 &&
        Math.abs(prev.targetRect.top - nextLayout.targetRect.top) < 0.5 &&
        Math.abs(prev.targetRect.width - nextLayout.targetRect.width) < 0.5 &&
        Math.abs(prev.targetRect.height - nextLayout.targetRect.height) < 0.5 &&
        Math.abs(prev.card.left - nextLayout.card.left) < 0.5 &&
        Math.abs(prev.card.top - nextLayout.card.top) < 0.5 &&
        prev.card.placement === nextLayout.card.placement &&
        prev.card.arrow?.side === nextLayout.card.arrow?.side &&
        Math.abs((prev.card.arrow?.offset ?? 0) - (nextLayout.card.arrow?.offset ?? 0)) < 0.5
      ) {
        return prev;
      }
      return nextLayout;
    });
  }, [step, containerRef, isCompactLandscape]);

  // Recalculate geometry whenever step, viewport, DOM target, or animations settle
  useLayoutEffect(() => {
    if (!step) {
      setLayout(null);
      return undefined;
    }

    measureAndPosition();
    let rafId = requestAnimationFrame(measureAndPosition);
    let settleTimer = window.setTimeout(measureAndPosition, 260);
    let postTransitionTimer = window.setTimeout(measureAndPosition, 390);
    let intervalId = null;

    // Poll briefly when waiting for 3D projected floor buttons or animated drawers to settle
    if (step.targetMode === 'floor-cluster' || step.id === 'apartment-carousel') {
      intervalId = window.setInterval(measureAndPosition, 220);
    }

    const containerEl = containerRef?.current;
    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(measureAndPosition);
      if (containerEl) resizeObserver.observe(containerEl);
      if (cardRef.current) resizeObserver.observe(cardRef.current);
      const targetEl = containerEl?.querySelector(step.targetSelector);
      if (targetEl) resizeObserver.observe(targetEl);
    }

    const handleTransitionEnd = () => {
      measureAndPosition();
    };
    containerEl?.addEventListener('transitionend', handleTransitionEnd, { capture: true });
    window.addEventListener('resize', measureAndPosition, { passive: true });
    window.addEventListener('orientationchange', measureAndPosition, { passive: true });
    document.addEventListener('fullscreenchange', measureAndPosition);
    document.addEventListener('webkitfullscreenchange', measureAndPosition);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.clearTimeout(postTransitionTimer);
      if (intervalId !== null) window.clearInterval(intervalId);
      resizeObserver?.disconnect();
      containerEl?.removeEventListener('transitionend', handleTransitionEnd, { capture: true });
      window.removeEventListener('resize', measureAndPosition);
      window.removeEventListener('orientationchange', measureAndPosition);
      document.removeEventListener('fullscreenchange', measureAndPosition);
      document.removeEventListener('webkitfullscreenchange', measureAndPosition);
    };
  }, [step, measureAndPosition, containerRef]);

  // Re-measure right after card mounts so measured cardHeight refines exact placement
  useLayoutEffect(() => {
    if (layout && cardRef.current) {
      const rafId = requestAnimationFrame(measureAndPosition);
      return () => cancelAnimationFrame(rafId);
    }
    return undefined;
  }, [Boolean(layout), currentStepIndex, measureAndPosition]);

  // Keyboard navigation: Escape dismisses tour, Left/Right step when not typing in form fields
  useEffect(() => {
    if (!step || !layout) return undefined;

    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext?.();
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        onBack?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [step, layout, isFirst, onNext, onBack, onClose]);

  if (!step || !layout) {
    return null;
  }

  const StepIcon = step.icon;
  const { vw, vh, targetRect, card, isCompact } = layout;

  const arrowStyle = card.arrow
    ? card.arrow.side === 'top'
      ? { left: `${card.arrow.offset}px`, top: '-6px', transform: 'translateX(-50%) rotate(45deg)' }
      : card.arrow.side === 'bottom'
        ? { left: `${card.arrow.offset}px`, bottom: '-6px', transform: 'translateX(-50%) rotate(45deg)' }
        : card.arrow.side === 'left'
          ? { top: `${card.arrow.offset}px`, left: '-6px', transform: 'translateY(-50%) rotate(45deg)' }
          : { top: `${card.arrow.offset}px`, right: '-6px', transform: 'translateY(-50%) rotate(45deg)' }
    : null;

  const arrowBorderClass = card.arrow
    ? card.arrow.side === 'top'
      ? 'border-l border-t'
      : card.arrow.side === 'bottom'
        ? 'border-b border-r'
        : card.arrow.side === 'left'
          ? 'border-b border-l'
          : 'border-r border-t'
    : '';

  return (
    <div
      data-guided-tour="true"
      data-tour-step-id={step.id}
      className="pointer-events-none absolute inset-0 z-[55] overflow-clip"
    >
      {/* Subtle non-blocking dimming overlay with crisp rounded cutout over the active target */}
      <svg
        aria-hidden="true"
        width={vw}
        height={vh}
        viewBox={`0 0 ${vw} ${vh}`}
        style={{ pointerEvents: 'none' }}
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <mask id={`tour-mask-${maskId}`}>
            <rect x="0" y="0" width={vw} height={vh} fill="white" />
            {targetRect.isCanvas ? (
              <rect
                x="10"
                y="10"
                width={Math.max(0, vw - 20)}
                height={Math.max(0, vh - 20)}
                rx="14"
                ry="14"
                fill="black"
              />
            ) : (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx={targetRect.radius}
                ry={targetRect.radius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={vw}
          height={vh}
          pointerEvents="none"
          fill={targetRect.isCanvas ? 'rgba(12, 13, 11, 0.28)' : 'rgba(12, 13, 11, 0.48)'}
          mask={`url(#tour-mask-${maskId})`}
        />
      </svg>

      {/* Restrained champagne-gold outline around the highlighted element */}
      {!targetRect.isCanvas && (
        <div
          aria-hidden="true"
          data-tour-spotlight="true"
          style={{
            left: `${targetRect.left}px`,
            top: `${targetRect.top}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
            borderRadius: `${targetRect.radius}px`
          }}
          className="pointer-events-none absolute border-[1.5px] border-[#C8A46D] shadow-[0_0_0_3px_rgba(200,164,109,0.18),0_0_22px_rgba(200,164,109,0.24)] transition-[left,top,width,height,border-radius] duration-200 ease-out motion-reduce:transition-none"
        />
      )}

      {/* Warm ivory luxury tutorial card */}
      <div
        ref={cardRef}
        key={step.id}
        role="dialog"
        aria-modal="false"
        aria-label={`Quick Tour step ${currentStepIndex + 1} of ${totalSteps}: ${step.title}`}
        data-tour-card="true"
        data-no-scrub="true"
        data-no-sheet-drag="true"
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        style={{
          left: `${card.left}px`,
          top: `${card.top}px`,
          width: isCompactLandscape
            ? `${Math.min(268, Math.max(240, vw - 100))}px`
            : isCompact
              ? `${Math.min(312, Math.max(248, vw - 20))}px`
              : '328px'
        }}
        className={`tour-card-enter pointer-events-auto absolute rounded-[16px] border border-[#C8A46D]/60 bg-[#F5F1E7] text-[#151614] shadow-[0_20px_50px_rgba(0,0,0,0.42),0_4px_16px_rgba(21,22,20,0.2)] ${
          isCompactLandscape ? 'p-3' : isCompact ? 'p-3.5' : 'p-4'
        }`}
      >
        {/* Small directional arrow pointing toward the highlighted UI element */}
        {card.arrow && arrowStyle && (
          <span
            aria-hidden="true"
            style={arrowStyle}
            className={`pointer-events-none absolute h-2.5 w-2.5 border-[#C8A46D]/60 bg-[#F5F1E7] ${arrowBorderClass}`}
          />
        )}

        {/* Header row: icon + QUICK TOUR label + step count + close button */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#C8A46D]/45 bg-[#C8A46D]/14 text-[#8A6833]">
              <StepIcon className="h-3.5 w-3.5 stroke-[1.8]" aria-hidden="true" />
            </span>
            <span className="truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8A6833]">
              Quick Tour
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="text-[11px] font-medium tabular-nums text-[#716C62]">
              {currentStepIndex + 1} of {totalSteps}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guided tour"
              title="Close"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#716C62] transition-colors hover:bg-[#151614]/8 hover:text-[#151614] focus-visible:outline-2 focus-visible:outline-[#C8A46D]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Title & concise instructions */}
        <div className={isCompact ? 'mt-2' : 'mt-2.5'}>
          <h3
            className={`font-semibold tracking-[0.01em] text-[#151614] ${
              isCompact ? 'text-sm' : 'text-[15px]'
            }`}
          >
            {step.title}
          </h3>
          <p
            className={`mt-1 leading-relaxed text-[#716C62] ${
              isCompact ? 'text-xs' : 'text-[13px]'
            }`}
          >
            {step.description}
          </p>
        </div>

        {/* Segmented progress indicator */}
        <div
          role="progressbar"
          aria-label="Guided tour progress"
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={currentStepIndex + 1}
          className={`flex items-center gap-1 ${isCompact ? 'mt-3' : 'mt-3.5'}`}
        >
          {steps.map((item, idx) => (
            <span
              key={item.id}
              aria-hidden="true"
              className={`h-[3px] flex-1 rounded-full transition-colors duration-200 ${
                idx < currentStepIndex
                  ? 'bg-[#C8A46D]/75'
                  : idx === currentStepIndex
                    ? 'bg-[#C8A46D]'
                    : 'bg-[#151614]/12'
              }`}
            />
          ))}
        </div>

        {/* Footer controls: Skip tour, Back, champagne-gold Next / Finish */}
        <div
          className={`flex items-center justify-between gap-2 ${
            isCompact ? 'mt-3' : 'mt-3.5'
          }`}
        >
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex min-h-[36px] cursor-pointer items-center rounded-lg px-1.5 text-[11px] font-medium text-[#716C62] transition-colors hover:text-[#151614] focus-visible:outline-2 focus-visible:outline-[#C8A46D] sm:text-xs"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#151614]/16 bg-transparent px-2.5 text-xs font-medium text-[#151614] transition-colors hover:bg-[#151614]/6 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#C8A46D]"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={onNext}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl bg-[#C8A46D] px-3.5 text-xs font-semibold text-[#151614] shadow-[0_4px_14px_rgba(200,164,109,0.3)] transition hover:bg-[#D4B37E] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#151614]"
            >
              <span>{isLast ? 'Finish' : 'Next'}</span>
              {!isLast && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
