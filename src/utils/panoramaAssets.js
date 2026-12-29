// Lazy Vite asset discovery (non-eager) so panorama images are never fetched
// until a room panorama is actually opened by the user.
const panoramaAssetLoaders = import.meta.glob(
  '../images/Panorama/*.{webp,jpg,jpeg,png,avif,WEBP,JPG,JPEG,PNG,AVIF}',
  { import: 'default' }
);

const urlByStem = new Map();
for (const [assetPath, loader] of Object.entries(panoramaAssetLoaders)) {
  const filename = assetPath.split('/').pop() || '';
  const stem = filename.replace(/\.[^.]+$/, '');
  if (stem) {
    urlByStem.set(stem.toLowerCase(), loader);
  }
}

/**
 * Centralized registry mapping panorama IDs to lazy-loaded asset filename stems,
 * room header labels, and initial camera orientations.
 */
export const PANORAMA_CONFIG = {
  '2bhk-living': {
    id: '2bhk-living',
    apartmentType: '2BHK',
    pinId: 'POI_LivingRoom',
    assetStem: '2BHK_living',
    roomName: 'Living Room',
    initialDirection: { yawDeg: 0, pitchDeg: 0, fov: 75 }
  },
  '3bhk-living': {
    id: '3bhk-living',
    apartmentType: '3BHK',
    pinId: 'POI_View',
    assetStem: '3BHK_living',
    roomName: 'Living Room',
    initialDirection: { yawDeg: 0, pitchDeg: 0, fov: 75 }
  },
  '4bhk-master': {
    id: '4bhk-master',
    apartmentType: '4BHK',
    pinId: 'POI_MasterBedRoom',
    assetStem: '4BHK_master',
    roomName: 'Master Bedroom',
    initialDirection: { yawDeg: 0, pitchDeg: 0, fov: 75 }
  }
};

/**
 * Centralized lookup mapping apartment types and coordinate JSON feature pin IDs
 * to their respective panorama configuration IDs.
 */
export const APARTMENT_PANORAMA_PINS = {
  '2BHK': {
    POI_LivingRoom: '2bhk-living'
  },
  '3BHK': {
    POI_View: '3bhk-living'
  },
  '4BHK': {
    POI_MasterBedRoom: '4bhk-master'
  }
};

const resolvedUrlCache = new Map();
const decodedImageCache = new Map();
const inflightImageLoads = new Map();

/**
 * Resolve the Vite-hashed asset URL for a panorama stem lazily.
 */
export async function resolvePanoramaUrl(assetStem) {
  const key = String(assetStem || '').toLowerCase();
  if (!key) return null;

  if (resolvedUrlCache.has(key)) {
    return resolvedUrlCache.get(key);
  }

  const loader = urlByStem.get(key);
  if (typeof loader !== 'function') {
    return null;
  }

  const url = await loader();
  if (typeof url === 'string' && url) {
    resolvedUrlCache.set(key, url);
    return url;
  }
  return null;
}

/**
 * Retrieve an already-decoded cached panorama HTMLImageElement if available.
 */
export function getCachedPanoramaImage(cacheKey) {
  return decodedImageCache.get(cacheKey) ?? null;
}

/**
 * Lazily load and decode a panorama image once, caching the resulting HTMLImageElement
 * so subsequent openings are instant without re-downloading.
 */
export async function loadPanoramaImage({ src, assetStem }) {
  const resolvedSrc = src || (assetStem ? await resolvePanoramaUrl(assetStem) : null);
  if (!resolvedSrc) {
    throw new Error('Panorama image asset could not be found.');
  }

  const cached = decodedImageCache.get(resolvedSrc);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return { image: cached, url: resolvedSrc };
  }

  if (inflightImageLoads.has(resolvedSrc)) {
    return inflightImageLoads.get(resolvedSrc);
  }

  const loadPromise = new Promise((resolve, reject) => {
    const img = new window.Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Proceed with loaded image if decode() rejects on older browsers
      }
      decodedImageCache.set(resolvedSrc, img);
      inflightImageLoads.delete(resolvedSrc);
      resolve({ image: img, url: resolvedSrc });
    };
    img.onerror = () => {
      inflightImageLoads.delete(resolvedSrc);
      reject(new Error('Failed to load panorama image.'));
    };
    img.src = resolvedSrc;
  });

  inflightImageLoads.set(resolvedSrc, loadPromise);
  return loadPromise;
}

export function getPanoramaConfig(panoramaId) {
  if (!panoramaId) return null;
  return PANORAMA_CONFIG[panoramaId] ?? null;
}

/**
 * Resolve the panorama configuration for a given apartment type and feature pin ID.
 */
export function getPanoramaForApartmentPin(apartmentType, pinId) {
  if (!apartmentType || !pinId) return null;
  const panoramaId = APARTMENT_PANORAMA_PINS[apartmentType]?.[pinId];
  return panoramaId ? getPanoramaConfig(panoramaId) : null;
}
