export const MIN_ZOOM = 1.0;
export const MAX_ZOOM = 1.7;
export const ZOOM_STEP = 0.1;

export const DEFAULT_ZOOM_STATE = Object.freeze({
  scale: MIN_ZOOM,
  offsetX: 0,
  offsetY: 0
});

export function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function roundZoomScale(scale) {
  return Math.round(clampNumber(scale, MIN_ZOOM, MAX_ZOOM) * 1000) / 1000;
}

/**
 * Compute the unzoomed `object-contain` image dimensions inside a container.
 */
export function computeContainedImageSize(containerWidth, containerHeight, imageWidth, imageHeight) {
  const cW = Math.max(0, containerWidth || 0);
  const cH = Math.max(0, containerHeight || 0);
  if (cW <= 0 || cH <= 0) {
    return { baseWidth: 0, baseHeight: 0 };
  }

  const imgW = imageWidth > 0 ? imageWidth : cW;
  const imgH = imageHeight > 0 ? imageHeight : cH;
  const fitScale = Math.min(cW / imgW, cH / imgH);

  return {
    baseWidth: imgW * fitScale,
    baseHeight: imgH * fitScale
  };
}

/**
 * Clamp scale and offsets so zoomed edges never expose unwanted blank space
 * beyond the contained image boundaries.
 */
export function clampZoomState(state, containerSize, imageDimensions) {
  const rawScale = Number.isFinite(state?.scale) ? state.scale : MIN_ZOOM;
  const scale = roundZoomScale(rawScale);

  if (scale <= MIN_ZOOM + 1e-4) {
    return DEFAULT_ZOOM_STATE;
  }

  const cW = Math.max(0, containerSize?.width || 0);
  const cH = Math.max(0, containerSize?.height || 0);
  if (cW <= 0 || cH <= 0) {
    return {
      scale,
      offsetX: Number.isFinite(state?.offsetX) ? state.offsetX : 0,
      offsetY: Number.isFinite(state?.offsetY) ? state.offsetY : 0
    };
  }

  const { baseWidth, baseHeight } = computeContainedImageSize(
    cW,
    cH,
    imageDimensions?.width,
    imageDimensions?.height
  );

  const maxOffsetX = Math.max(0, (baseWidth * scale - cW) / 2);
  const maxOffsetY = Math.max(0, (baseHeight * scale - cH) / 2);

  const rawX = Number.isFinite(state?.offsetX) ? state.offsetX : 0;
  const rawY = Number.isFinite(state?.offsetY) ? state.offsetY : 0;

  return {
    scale,
    offsetX: clampNumber(rawX, -maxOffsetX, maxOffsetX),
    offsetY: clampNumber(rawY, -maxOffsetY, maxOffsetY)
  };
}

/**
 * Compute the exact screen-space bounding rect of an `object-contain` image
 * transformed by `translate3d(offsetX, offsetY, 0) scale(scale)` with
 * `transform-origin: center center`.
 */
export function computeDisplayedImageRect(
  containerWidth,
  containerHeight,
  imageWidth,
  imageHeight,
  zoomState = DEFAULT_ZOOM_STATE
) {
  const { baseWidth, baseHeight } = computeContainedImageSize(
    containerWidth,
    containerHeight,
    imageWidth,
    imageHeight
  );
  const clamped = clampZoomState(
    zoomState,
    { width: containerWidth, height: containerHeight },
    { width: imageWidth, height: imageHeight }
  );

  const width = baseWidth * clamped.scale;
  const height = baseHeight * clamped.scale;
  const left = (containerWidth - width) / 2 + clamped.offsetX;
  const top = (containerHeight - height) / 2 + clamped.offsetY;

  return {
    left,
    top,
    width,
    height,
    scale: clamped.scale,
    offsetX: clamped.offsetX,
    offsetY: clamped.offsetY
  };
}

/**
 * Compute the next zoom state when scaling to `targetScale` around an optional
 * container-relative focal point `{ x, y }` (or viewport center if omitted).
 */
export function computeZoomAroundPoint(
  currentState,
  targetScale,
  containerSize,
  imageDimensions,
  focalPoint = null
) {
  const prev = clampZoomState(currentState, containerSize, imageDimensions);
  const nextScale = roundZoomScale(targetScale);

  if (nextScale <= MIN_ZOOM + 1e-4) {
    return DEFAULT_ZOOM_STATE;
  }

  const cW = Math.max(0, containerSize?.width || 0);
  const cH = Math.max(0, containerSize?.height || 0);
  const ratio = nextScale / prev.scale;

  let dx = 0;
  let dy = 0;
  if (focalPoint && cW > 0 && cH > 0) {
    dx = focalPoint.x - cW / 2;
    dy = focalPoint.y - cH / 2;
  }

  const nextOffsetX = prev.offsetX * ratio + dx * (1 - ratio);
  const nextOffsetY = prev.offsetY * ratio + dy * (1 - ratio);

  return clampZoomState(
    { scale: nextScale, offsetX: nextOffsetX, offsetY: nextOffsetY },
    containerSize,
    imageDimensions
  );
}
