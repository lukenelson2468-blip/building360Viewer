import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  HIGH_SENSITIVITY_PX_PER_TURN,
  LANDSCAPE_SEQUENCE_FRAMES
} from '../lib/imageSequences';

// Configurable compass calibration for the landscape orbit sequence:
// Index 0 faces East (90°), and increasing frame indices orbit counterclockwise
// (East 90° -> North 0° -> West 270° -> South 180°).
export const LANDSCAPE_START_HEADING = 90;
export const LANDSCAPE_HEADING_DIRECTION = -1; // -1 = counterclockwise, +1 = clockwise
export const DRAG_PROMPT_DISMISSED_KEY = 'landscape_drag_prompt_dismissed';

function readDragPromptDismissed() {
  try {
    return sessionStorage.getItem(DRAG_PROMPT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

const BuildingContext = createContext(null);

export function BuildingProvider({ children }) {
  const images = LANDSCAPE_SEQUENCE_FRAMES;

  // Frame progress angle in [0, 360) degrees mapped directly to frame indices 0..(count - 1).
  // Kept independent of LANDSCAPE_START_HEADING so initial frame 0 and location pins stay exact.
  const [frameAngleDeg, setFrameAngleDeg] = useState(0);
  const [hasInteracted, setHasInteractedState] = useState(readDragPromptDismissed);

  const setHasInteracted = useCallback((nextValue) => {
    setHasInteractedState((prev) => {
      const resolved = typeof nextValue === 'function' ? nextValue(prev) : Boolean(nextValue);
      if (resolved) {
        try {
          sessionStorage.setItem(DRAG_PROMPT_DISMISSED_KEY, '1');
        } catch {
          // Ignore sessionStorage restrictions
        }
      }
      return resolved;
    });
  }, []);

  useEffect(() => {
    setFrameAngleDeg(0);
  }, [images.length]);

  const normalizedFrameAngle = ((frameAngleDeg % 360) + 360) % 360;

  const activeIndex = useMemo(() => {
    const count = images.length;
    if (count === 0) return -1;
    if (count === 1) return 0;
    return Math.round((normalizedFrameAngle / 360) * count) % count;
  }, [images.length, normalizedFrameAngle]);

  const activeImage = activeIndex >= 0 ? images[activeIndex] : null;

  // Compass heading derived from active frame + LANDSCAPE_START_HEADING & direction
  const normalizedAngle = useMemo(() => {
    const count = images.length;
    const frameSweep = count > 0 ? (activeIndex / count) * 360 : 0;
    const heading = LANDSCAPE_START_HEADING + LANDSCAPE_HEADING_DIRECTION * frameSweep;
    return ((heading % 360) + 360) % 360;
  }, [images.length, activeIndex]);

  const scrubByPixels = useCallback(
    (deltaX) => {
      if (images.length === 0) return;
      const deltaDegrees = (deltaX / HIGH_SENSITIVITY_PX_PER_TURN) * 360;
      setFrameAngleDeg((prev) => prev + deltaDegrees);
    },
    [images.length]
  );

  // Reset to actual geographic North (0° heading), snapping to the corresponding frame
  const resetToNorth = useCallback(() => {
    const count = images.length;
    if (count <= 1) {
      setFrameAngleDeg(0);
      return;
    }
    const targetFrameAngle =
      (((-LANDSCAPE_START_HEADING * LANDSCAPE_HEADING_DIRECTION) % 360) + 360) % 360;
    const northIndex = Math.round((targetFrameAngle / 360) * count) % count;
    setFrameAngleDeg((northIndex / count) * 360);
  }, [images.length]);

  const value = {
    images,
    normalizedAngle,
    activeIndex,
    activeImage,
    hasInteracted,
    setHasInteracted,
    scrubByPixels,
    resetToNorth
  };

  return <BuildingContext.Provider value={value}>{children}</BuildingContext.Provider>;
}

export function useBuilding() {
  const ctx = useContext(BuildingContext);
  if (!ctx) {
    throw new Error('useBuilding must be used inside a BuildingProvider');
  }
  return ctx;
}
