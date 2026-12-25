import { useEffect, useRef, useState } from 'react';
import { getFloorPlan } from './floorPlans';

export const HIGH_SENSITIVITY_PX_PER_TURN = 180;

export interface SequenceFrame {
  id: string;
  name: string;
  src: string;
}

export interface ApartmentMediaEntry {
  sequenceKey: string;
  frames: SequenceFrame[];
  has3DSequence: boolean;
  floorPlanUrl?: string;
  features?: string[] | null;
}

export interface HdriAsset {
  url: string;
  extension: string;
  name: string;
}

const IMAGE_GLOB_PATTERN = '*.{png,jpg,jpeg,webp,avif,gif,svg,PNG,JPG,JPEG,WEBP,AVIF,GIF,SVG}';

// Case-exact directory globs matching src/images/* for Vercel (case-sensitive Linux)
const landscapeModules = import.meta.glob<string>(
  '../images/Landscape_Images/*.{png,jpg,jpeg,webp,avif,gif,svg,PNG,JPG,JPEG,WEBP,AVIF,GIF,SVG}',
  { eager: true, import: 'default' }
);

const seq2BhkModules = import.meta.glob<string>(
  '../images/2BHK_Images/*.{png,jpg,jpeg,webp,avif,gif,svg,PNG,JPG,JPEG,WEBP,AVIF,GIF,SVG}',
  { eager: true, import: 'default' }
);

const seq3BhkModules = import.meta.glob<string>(
  '../images/3BHK_Images/*.{png,jpg,jpeg,webp,avif,gif,svg,PNG,JPG,JPEG,WEBP,AVIF,GIF,SVG}',
  { eager: true, import: 'default' }
);

const seq4BhkModules = import.meta.glob<string>(
  '../images/4BHK_Images/*.{png,jpg,jpeg,webp,avif,gif,svg,PNG,JPG,JPEG,WEBP,AVIF,GIF,SVG}',
  { eager: true, import: 'default' }
);

const hdriModules = import.meta.glob<string>(
  '../HDRI/*.{exr,hdr,EXR,HDR}',
  { eager: true, query: '?url', import: 'default' }
);

void IMAGE_GLOB_PATTERN;

function extractFrameOrder(filename: string): number {
  const match = filename.match(/\((\d+)\)|(?:^|[^\d])(\d+)(?=\.[^.]+$)/);
  if (!match) return 0; // Unnumbered base render (e.g. Creasent_2bhk.webp) precedes (1)
  return Number(match[1] ?? match[2] ?? 0);
}

export function sortSequenceEntries(modules: Record<string, string>): SequenceFrame[] {
  return Object.entries(modules)
    .map(([filePath, src]) => {
      const filename = filePath.split('/').pop() || filePath;
      return {
        id: filename,
        name: filename,
        src
      };
    })
    .sort((a, b) => {
      const orderA = extractFrameOrder(a.name);
      const orderB = extractFrameOrder(b.name);
      if (orderA !== orderB) return orderA - orderB;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });
}

export const LANDSCAPE_SEQUENCE_FRAMES: SequenceFrame[] = sortSequenceEntries(landscapeModules);

export const BUILDING_HDRI_ASSET: HdriAsset | null = (() => {
  const entries = Object.entries(hdriModules).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return null;
  const [filePath, url] = entries[0];
  const name = filePath.split('/').pop() || filePath;
  const extension = name.split('.').pop()?.toLowerCase() || '';
  return { url, extension, name };
})();

/**
 * Centralized apartment media registry keyed by normalized apartment type.
 */
export const APARTMENT_MEDIA_CONFIG: Record<
  string,
  {
    sequenceKey: string;
    frames: SequenceFrame[];
    floorPlanFilename: string;
    features: string[] | null;
  }
> = {
  '2BHK': {
    sequenceKey: '2BHK',
    frames: sortSequenceEntries(seq2BhkModules),
    floorPlanFilename: '2BHK.png',
    features: null
  },
  '3BHK': {
    sequenceKey: '3BHK',
    frames: sortSequenceEntries(seq3BhkModules),
    floorPlanFilename: '3BHK.png',
    features: null
  },
  '4BHK': {
    sequenceKey: '4BHK',
    frames: sortSequenceEntries(seq4BhkModules),
    floorPlanFilename: '4BHK.png',
    features: null
  }
};

export function getApartmentMedia(apartmentType?: string | null): ApartmentMediaEntry {
  const key = apartmentType || 'unknown';
  const entry = apartmentType ? APARTMENT_MEDIA_CONFIG[apartmentType] : undefined;
  const frames = entry?.frames ?? [];
  const floorPlanUrl = entry?.floorPlanFilename
    ? getFloorPlan(entry.floorPlanFilename)
    : undefined;

  return {
    sequenceKey: entry?.sequenceKey ?? key,
    frames,
    has3DSequence: frames.length > 0,
    floorPlanUrl,
    features: entry?.features ?? null
  };
}

// Bounded LRU image cache so active sequence frames stay smooth across floor changes
// while older sequences can be garbage-collected on memory-constrained mobile devices.
const MAX_RETAINED_IMAGES = 150;
const retainedImages = new Map<string, HTMLImageElement>();
const loadedSrcSet = new Set<string>();
const failedSrcSet = new Set<string>();

function retainDecodedImage(src: string, img: HTMLImageElement) {
  loadedSrcSet.add(src);
  if (retainedImages.has(src)) {
    retainedImages.delete(src);
  }
  retainedImages.set(src, img);

  while (retainedImages.size > MAX_RETAINED_IMAGES) {
    const oldestKey = retainedImages.keys().next().value;
    if (!oldestKey) break;
    retainedImages.delete(oldestKey);
    loadedSrcSet.delete(oldestKey);
  }
}

export function isFrameCached(src: string): boolean {
  return loadedSrcSet.has(src);
}

/**
 * Prioritize anchor frame (and frame 0), then fan outward symmetrically clockwise & anticlockwise.
 */
function buildPriorityOrder(total: number, anchorIndex: number): number[] {
  const order: number[] = [];
  const seen = new Set<number>();

  const push = (idx: number) => {
    const normalized = ((idx % total) + total) % total;
    if (!seen.has(normalized)) {
      seen.add(normalized);
      order.push(normalized);
    }
  };

  push(0);
  push(anchorIndex);

  for (let offset = 1; offset <= Math.ceil(total / 2); offset += 1) {
    push(anchorIndex + offset);
    push(anchorIndex - offset);
  }

  return order;
}

/**
 * Progressively preloads a multi-frame image sequence with bounded concurrency
 * and LRU caching so unrelated apartment sequences are never fetched upfront.
 */
export function useSequencePreloader(
  frames: SequenceFrame[],
  focusIndex: number,
  enabled: boolean
) {
  const [stats, setStats] = useState(() => ({
    loadedCount: 0,
    failedCount: 0,
    totalCount: frames.length,
    isAnchorReady: frames.length > 0 && loadedSrcSet.has(frames[Math.max(0, focusIndex)]?.src)
  }));

  const focusRef = useRef(focusIndex);
  focusRef.current = focusIndex;

  useEffect(() => {
    if (!enabled || frames.length === 0) {
      setStats({
        loadedCount: frames.filter((f) => loadedSrcSet.has(f.src)).length,
        failedCount: frames.filter((f) => failedSrcSet.has(f.src)).length,
        totalCount: frames.length,
        isAnchorReady:
          frames.length > 0 && loadedSrcSet.has(frames[Math.max(0, focusRef.current)]?.src)
      });
      return undefined;
    }

    let cancelled = false;
    const total = frames.length;
    const queue = buildPriorityOrder(total, Math.max(0, focusRef.current));
    let cursor = 0;
    let activeWorkers = 0;
    const MAX_CONCURRENCY = 4;

    const syncStats = () => {
      if (cancelled) return;
      let loadedCount = 0;
      let failedCount = 0;
      for (let i = 0; i < frames.length; i += 1) {
        const src = frames[i].src;
        if (loadedSrcSet.has(src)) loadedCount += 1;
        else if (failedSrcSet.has(src)) failedCount += 1;
      }
      const anchorSrc = frames[Math.max(0, focusRef.current)]?.src;
      const isAnchorReady = anchorSrc ? loadedSrcSet.has(anchorSrc) : true;
      setStats({
        loadedCount,
        failedCount,
        totalCount: total,
        isAnchorReady
      });
    };

    syncStats();

    const pump = () => {
      if (cancelled) return;

      while (activeWorkers < MAX_CONCURRENCY && cursor < queue.length) {
        const frameIdx = queue[cursor];
        cursor += 1;
        const frame = frames[frameIdx];
        if (!frame?.src) continue;

        if (loadedSrcSet.has(frame.src) || failedSrcSet.has(frame.src)) {
          continue;
        }

        activeWorkers += 1;
        const img = new window.Image();
        img.decoding = 'async';

        const finalize = (ok: boolean) => {
          img.onload = null;
          img.onerror = null;
          activeWorkers = Math.max(0, activeWorkers - 1);
          if (ok) {
            retainDecodedImage(frame.src, img);
          } else {
            failedSrcSet.add(frame.src);
          }
          if (!cancelled) {
            syncStats();
            pump();
          }
        };

        img.onload = () => finalize(true);
        img.onerror = () => finalize(false);
        img.src = frame.src;
      }
    };

    pump();

    return () => {
      cancelled = true;
    };
  }, [frames, enabled]);

  return stats;
}
