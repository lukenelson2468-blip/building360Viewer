import {
  Bath,
  BedDouble,
  DoorOpen,
  Eye,
  MapPin,
  Sofa,
  Sparkles,
  Trees,
  Utensils
} from 'lucide-react';
import raw2BhkPins from '../data/2BHK_pins.json';
import raw3BhkPins from '../data/3BHK_pins.json';
import raw4BhkPins from '../data/4bhk_pins.json';
import { getPanoramaConfig, getPanoramaForApartmentPin } from './panoramaAssets';

/**
 * Centralized registry of raw feature pin JSON files keyed by apartment type.
 * Uses exact on-disk filenames (case-sensitive for Linux/Vercel production builds).
 */
const RAW_FEATURE_DATASETS_BY_TYPE = {
  '2BHK': raw2BhkPins,
  '3BHK': raw3BhkPins,
  '4BHK': raw4BhkPins
};

/**
 * Optional per-pin UI metadata kept separate from Blender's exported coordinate JSON
 * so re-exporting coordinates never overwrites labels or interaction settings.
 * Panorama assets are resolved centrally via APARTMENT_PANORAMA_PINS in panoramaAssets.js.
 */
const APARTMENT_FEATURE_METADATA = {
  '2BHK': {
    POI_LivingRoom: {
      label: 'Living Room',
      clickable: true
    }
  },
  '3BHK': {
    POI_Entrance: {
      label: 'Entrance',
      clickable: false,
      tone: 'red'
    },
    POI_View: {
      label: 'Living Room',
      clickable: true
    }
  },
  '4BHK': {
    POI_MasterBedRoom: {
      label: 'Master Bedroom',
      clickable: true
    }
  }
};

function sanitizeFeatureFrame(frame, renderWidth, renderHeight) {
  if (!frame || typeof frame !== 'object') {
    return { x: -1, y: -1, visible: false, occluded: false };
  }

  let x = typeof frame.x === 'number' && Number.isFinite(frame.x) ? frame.x : -1;
  let y = typeof frame.y === 'number' && Number.isFinite(frame.y) ? frame.y : -1;
  const occluded = frame.occluded === true;

  if (frame.visible === false || occluded) {
    return { x, y, visible: false, occluded };
  }

  // Support pixel-based exports if original render dimensions are provided and values exceed 1
  if (renderWidth > 0 && renderHeight > 0 && (Math.abs(x) > 1.5 || Math.abs(y) > 1.5)) {
    x /= renderWidth;
    y /= renderHeight;
  }

  const inBounds = x >= 0 && x <= 1 && y >= 0 && y <= 1;
  const visible = !occluded && inBounds;

  return { x, y, visible, occluded };
}

/**
 * Parse and validate an apartment feature pins JSON dataset into a consistent
 * 0-based frame-indexed structure without modifying or inventing coordinates.
 */
export function parseApartmentFeatureDataset(raw, metadataOverrides = {}, apartmentType = null) {
  if (!raw || typeof raw !== 'object') return null;

  const frameStart =
    typeof raw.frame_start === 'number' && Number.isFinite(raw.frame_start)
      ? raw.frame_start
      : typeof raw.frameStart === 'number' && Number.isFinite(raw.frameStart)
        ? raw.frameStart
        : 1;

  const frameEnd =
    typeof raw.frame_end === 'number' && Number.isFinite(raw.frame_end)
      ? raw.frame_end
      : typeof raw.frameEnd === 'number' && Number.isFinite(raw.frameEnd)
        ? raw.frameEnd
        : 0;

  const declaredCount =
    typeof raw.total_frames === 'number' && raw.total_frames > 0
      ? raw.total_frames
      : typeof raw.totalFrames === 'number' && raw.totalFrames > 0
        ? raw.totalFrames
        : typeof raw.frameCount === 'number' && raw.frameCount > 0
          ? raw.frameCount
          : frameEnd >= frameStart
            ? frameEnd - frameStart + 1
            : 0;

  const imageWidth =
    typeof raw.imageWidth === 'number' && raw.imageWidth > 0
      ? raw.imageWidth
      : typeof raw.image_width === 'number' && raw.image_width > 0
        ? raw.image_width
        : 0;

  const imageHeight =
    typeof raw.imageHeight === 'number' && raw.imageHeight > 0
      ? raw.imageHeight
      : typeof raw.image_height === 'number' && raw.image_height > 0
        ? raw.image_height
        : 0;

  const rawPins = Array.isArray(raw.pins)
    ? raw.pins
    : Array.isArray(raw.features)
      ? raw.features
      : [];

  let inferredCount = declaredCount;
  for (const item of rawPins) {
    if (item && Array.isArray(item.frames) && item.frames.length > inferredCount) {
      inferredCount = item.frames.length;
    }
  }

  const pins = [];
  for (const item of rawPins) {
    if (!item || typeof item !== 'object') continue;
    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    if (!rawId) continue;

    const override = metadataOverrides[rawId] ?? {};

    const rawLabel =
      typeof item.label === 'string' && item.label.trim()
        ? item.label.trim()
        : typeof item.name === 'string' && item.name.trim()
          ? item.name.trim()
          : rawId;
    const label =
      typeof override.label === 'string' && override.label.trim()
        ? override.label.trim()
        : rawLabel;

    const description =
      typeof override.description === 'string' && override.description.trim()
        ? override.description.trim()
        : typeof item.description === 'string' && item.description.trim()
          ? item.description.trim()
          : undefined;

    const rawBullets = Array.isArray(override.bulletPoints)
      ? override.bulletPoints
      : Array.isArray(item.bulletPoints)
        ? item.bulletPoints
        : undefined;
    const bulletPoints = rawBullets
      ? rawBullets
          .filter((entry) => typeof entry === 'string' && entry.trim().length > 0)
          .map((entry) => entry.trim())
      : undefined;

    const category =
      typeof override.category === 'string' && override.category.trim()
        ? override.category.trim().toLowerCase()
        : typeof item.category === 'string' && item.category.trim()
          ? item.category.trim().toLowerCase()
          : undefined;

    const clickable =
      override.clickable !== undefined ? Boolean(override.clickable) : item.clickable !== false;
    const tone =
      typeof override.tone === 'string'
        ? override.tone
        : typeof item.tone === 'string'
          ? item.tone
          : 'default';

    const panoramaId =
      typeof override.panoramaId === 'string'
        ? override.panoramaId
        : typeof item.panoramaId === 'string'
          ? item.panoramaId
          : null;
    const basePanorama = panoramaId
      ? getPanoramaConfig(panoramaId)
      : getPanoramaForApartmentPin(apartmentType, rawId);
    const inlinePanorama =
      override.panorama && typeof override.panorama === 'object'
        ? override.panorama
        : item.panorama && typeof item.panorama === 'object'
          ? item.panorama
          : null;
    const panorama = basePanorama || inlinePanorama
      ? {
          ...(basePanorama || {}),
          ...(inlinePanorama || {}),
          roomName:
            inlinePanorama?.roomName || basePanorama?.roomName || label
        }
      : null;

    const enabled = override.enabled !== undefined ? Boolean(override.enabled) : item.enabled !== false;
    const rawFrames = Array.isArray(item.frames) ? item.frames : [];

    // Normalize both dense frame arrays and sparse `{ frame: N, x, y, visible }` records
    const hasExplicitFrameNumbers =
      rawFrames.length > 0 &&
      rawFrames.some((f) => f && typeof f.frame === 'number' && Number.isFinite(f.frame));

    let frames;
    if (hasExplicitFrameNumbers && inferredCount > 0) {
      frames = Array.from({ length: inferredCount }, () => ({
        x: -1,
        y: -1,
        visible: false,
        occluded: false
      }));
      for (const f of rawFrames) {
        if (!f || typeof f.frame !== 'number' || !Number.isFinite(f.frame)) continue;
        const idx = Math.round(f.frame - frameStart);
        if (idx >= 0 && idx < inferredCount) {
          frames[idx] = sanitizeFeatureFrame(f, imageWidth, imageHeight);
        }
      }
    } else {
      frames = rawFrames.map((f) => sanitizeFeatureFrame(f, imageWidth, imageHeight));
    }

    if (!enabled || frames.length === 0) continue;

    pins.push({
      id: rawId,
      label,
      category,
      description,
      bulletPoints: bulletPoints && bulletPoints.length > 0 ? bulletPoints : undefined,
      clickable,
      tone,
      panorama,
      enabled,
      hasVisibleFrames: frames.some((f) => f.visible),
      frames
    });
  }

  if (pins.length === 0 || inferredCount <= 0) {
    return null;
  }

  return {
    frameStart,
    frameEnd: frameEnd || frameStart + inferredCount - 1,
    frameCount: inferredCount,
    imageWidth: imageWidth || null,
    imageHeight: imageHeight || null,
    pins
  };
}

const PARSED_DATASETS_BY_TYPE = Object.fromEntries(
  Object.entries(RAW_FEATURE_DATASETS_BY_TYPE)
    .map(([aptType, raw]) => [
      aptType,
      parseApartmentFeatureDataset(raw, APARTMENT_FEATURE_METADATA[aptType] ?? {}, aptType)
    ])
    .filter(([, parsed]) => Boolean(parsed))
);

/**
 * Retrieve the validated feature pin dataset for an apartment type (e.g. '2BHK', '3BHK', '4BHK'),
 * or `null` if none is configured.
 */
export function getApartmentFeatureDataset(apartmentType) {
  if (!apartmentType || typeof apartmentType !== 'string') return null;
  return PARSED_DATASETS_BY_TYPE[apartmentType] ?? null;
}

/**
 * Whether an apartment type has a valid feature pin dataset available.
 */
export function hasApartmentFeatureData(apartmentType) {
  return Boolean(getApartmentFeatureDataset(apartmentType));
}

/**
 * Determine a consistent, fitting Lucide icon from the feature's JSON fields.
 */
export function getFeatureIcon(feature) {
  const token = `${feature?.category ?? ''} ${feature?.id ?? ''} ${feature?.label ?? ''}`.toLowerCase();

  if (token.includes('entrance') || token.includes('entry') || token.includes('door') || token.includes('foyer')) {
    return DoorOpen;
  }
  if (token.includes('living') || token.includes('lounge') || token.includes('hall')) {
    return Sofa;
  }
  if (token.includes('bed') || token.includes('master')) {
    return BedDouble;
  }
  if (token.includes('kitchen') || token.includes('dining')) {
    return Utensils;
  }
  if (token.includes('bath') || token.includes('powder') || token.includes('wash')) {
    return Bath;
  }
  if (token.includes('view') || token.includes('vista') || token.includes('balcony') || token.includes('window')) {
    return Eye;
  }
  if (token.includes('garden') || token.includes('terrace') || token.includes('deck')) {
    return Trees;
  }
  if (token.includes('feature') || token.includes('highlight')) {
    return Sparkles;
  }
  return MapPin;
}
