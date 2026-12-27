import {
  Building2,
  Bus,
  Coffee,
  DoorOpen,
  GraduationCap,
  Home,
  Hospital,
  MapPin,
  Plane,
  ShieldCheck,
  ShoppingCart,
  TrainFront,
  Trees,
  Utensils,
  Waves,
  type LucideIcon
} from 'lucide-react';
import rawPinsData from '../data/location-pins.json';
import {
  LOCATION_PIN_METADATA,
  type PinCategory,
  type PinMetadataOverride
} from '../data/locationPinMetadata';

export interface RawPinFrame {
  x: number;
  y: number;
  visible: boolean;
  occluded?: boolean;
}

export interface NormalizedPin {
  id: string;
  label: string;
  category: PinCategory;
  description?: string;
  bulletPoints?: string[];
  distance?: string;
  buildingId?: string;
  enabled: boolean;
  frames: RawPinFrame[];
}

export interface ValidatedPinDataset {
  frameCount: number;
  frameNumbers: number[];
  imageWidth: number;
  imageHeight: number;
  pins: NormalizedPin[];
}

export const CATEGORY_CONFIG: Record<
  PinCategory,
  { label: string; icon: LucideIcon }
> = {
  building: { label: 'Building', icon: Building2 },
  security: { label: 'Security', icon: ShieldCheck },
  amenity: { label: 'Amenities', icon: Home },
  recreation: { label: 'Recreation', icon: Waves },
  hospital: { label: 'Hospital', icon: Hospital },
  school: { label: 'School', icon: GraduationCap },
  shopping: { label: 'Shopping', icon: ShoppingCart },
  restaurant: { label: 'Restaurant', icon: Utensils },
  cafe: { label: 'Cafe', icon: Coffee },
  transport: { label: 'Transport', icon: Bus },
  railway: { label: 'Railway station', icon: TrainFront },
  airport: { label: 'Airport', icon: Plane },
  park: { label: 'Park', icon: Trees },
  entrance: { label: 'Entrance', icon: DoorOpen },
  general: { label: 'General location', icon: MapPin }
};

function isValidCategory(value: unknown): value is PinCategory {
  return typeof value === 'string' && value in CATEGORY_CONFIG;
}

function sanitizeFrame(frame: unknown): RawPinFrame {
  if (!frame || typeof frame !== 'object') {
    return { x: -1, y: -1, visible: false };
  }
  const f = frame as Record<string, unknown>;
  const x = typeof f.x === 'number' && Number.isFinite(f.x) ? f.x : -1;
  const y = typeof f.y === 'number' && Number.isFinite(f.y) ? f.y : -1;
  const inBounds = x >= 0 && x <= 1 && y >= 0 && y <= 1;
  const occluded = f.occluded === true;
  const visible = f.visible === true && !occluded && inBounds;

  return { x, y, visible, occluded };
}

export function parseLocationPinsDataset(
  raw: unknown = rawPinsData,
  metadataOverrides: Record<string, PinMetadataOverride> = LOCATION_PIN_METADATA
): ValidatedPinDataset {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const imageWidth =
    typeof obj.imageWidth === 'number' && obj.imageWidth > 0 ? obj.imageWidth : 1920;
  const imageHeight =
    typeof obj.imageHeight === 'number' && obj.imageHeight > 0 ? obj.imageHeight : 1080;
  const frameCount =
    typeof obj.frameCount === 'number' && obj.frameCount > 0 ? obj.frameCount : 0;
  const frameNumbers = Array.isArray(obj.frameNumbers)
    ? obj.frameNumbers.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : [];

  const rawPins = Array.isArray(obj.pins) ? obj.pins : [];
  const pins: NormalizedPin[] = [];

  for (const item of rawPins) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (typeof p.id !== 'string' || !p.id.trim()) continue;

    const id = p.id.trim();
    const override = metadataOverrides[id] ?? {};
    const rawLabel = typeof p.label === 'string' && p.label.trim() ? p.label.trim() : id;
    const label = override.label?.trim() || rawLabel;

    let category: PinCategory = 'general';
    if (isValidCategory(override.category)) {
      category = override.category;
    } else if (isValidCategory(p.category)) {
      category = p.category;
    }

    const description =
      override.description ?? (typeof p.description === 'string' ? p.description : undefined);
    const rawBullets = override.bulletPoints ?? (Array.isArray(p.bulletPoints) ? p.bulletPoints : undefined);
    const bulletPoints = rawBullets
      ? rawBullets
          .filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
          .map((entry) => entry.trim())
      : undefined;
    const distance =
      override.distance ?? (typeof p.distance === 'string' ? p.distance : undefined);
    const buildingId =
      override.buildingId ?? (typeof p.buildingId === 'string' ? p.buildingId : undefined);
    const enabled = override.enabled !== undefined ? override.enabled : p.enabled !== false;

    const rawFrames = Array.isArray(p.frames) ? p.frames : [];
    const frames = rawFrames.map(sanitizeFrame);

    pins.push({
      id,
      label,
      category,
      description,
      bulletPoints: bulletPoints && bulletPoints.length > 0 ? bulletPoints : undefined,
      distance,
      buildingId,
      enabled,
      frames
    });
  }

  return {
    frameCount,
    frameNumbers,
    imageWidth,
    imageHeight,
    pins
  };
}

export const LOCATION_PINS_DATASET = parseLocationPinsDataset();
