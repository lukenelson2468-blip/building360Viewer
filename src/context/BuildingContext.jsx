import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEYS = {
  SENSITIVITY: 'building_scrubber_sensitivity_v1'
};

export const SENSITIVITY_PRESETS = {
  low: { id: 'low', label: 'Low', pxPerTurn: 900 },
  medium: { id: 'medium', label: 'Medium', pxPerTurn: 520 },
  high: { id: 'high', label: 'High', pxPerTurn: 260 }
};

const folderImageModules = import.meta.glob(
  '../images/*.{png,jpg,jpeg,webp,avif,gif,svg,PNG,JPG,JPEG,WEBP,AVIF,GIF,SVG}',
  { eager: true, import: 'default' }
);

function loadFolderImages() {
  return Object.entries(folderImageModules)
    .map(([filePath, src]) => {
      const filename = filePath.split('/').pop() || filePath;
      return {
        id: filename,
        name: filename,
        src
      };
    })
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
    );
}

function readStoredSensitivity() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SENSITIVITY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (typeof parsed === 'number' && parsed >= 150 && parsed <= 1400) {
      return parsed;
    }
  } catch {
    // Ignore localStorage read errors
  }
  return SENSITIVITY_PRESETS.medium.pxPerTurn;
}

const BuildingContext = createContext(null);

export function BuildingProvider({ children }) {
  const images = useMemo(() => loadFolderImages(), []);

  const [sensitivityPx, setSensitivityPx] = useState(readStoredSensitivity);
  const [angleDeg, setAngleDeg] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.SENSITIVITY, JSON.stringify(sensitivityPx));
    } catch {
      // Ignore localStorage write errors
    }
  }, [sensitivityPx]);

  useEffect(() => {
    setAngleDeg(0);
    setHasInteracted(false);
  }, [images.length]);

  const normalizedAngle = ((angleDeg % 360) + 360) % 360;

  const activeIndex = useMemo(() => {
    const count = images.length;
    if (count === 0) return -1;
    if (count === 1) return 0;
    return Math.round((normalizedAngle / 360) * count) % count;
  }, [images.length, normalizedAngle]);

  const activeImage = activeIndex >= 0 ? images[activeIndex] : null;

  const scrubByPixels = useCallback(
    (deltaX) => {
      if (images.length === 0) return;
      const deltaDegrees = (deltaX / sensitivityPx) * 360;
      setAngleDeg((prev) => prev + deltaDegrees);
    },
    [images.length, sensitivityPx]
  );

  const resetToNorth = useCallback(() => {
    setAngleDeg(0);
  }, []);

  const value = {
    images,
    sensitivityPx,
    setSensitivityPx,
    normalizedAngle,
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
