import heroBuildingUrl from '../3DFiles/HeroBuilding.glb?url';
import demoFloorModelUrl from '../3DFiles/Floors/porcheGLB.glb?url';
import { getFloorPlan } from '../lib/floorPlans';
import type { Apartment, ApartmentAvailability } from '../types/apartment';
import type { Branding } from '../types/branding';
import type { Building } from '../types/building';
import type { Developer } from '../types/developer';
import type { MediaAsset } from '../types/media';
import type { Project } from '../types/project';

const DEMO_DEVELOPER_ID = 'dev-demo-properties';
export const DEMO_PROJECT_ID = 'proj-horizon-residences';
const DEMO_BUILDING_ID = 'bldg-hero-tower';

function createFloorPlanMedia(id: string, filename: string, label: string): MediaAsset[] {
  const url = getFloorPlan(filename);
  if (!url) return [];
  const ext = filename.split('.').pop()?.toLowerCase();
  const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return [
    {
      id,
      type: 'floor-plan',
      name: `${label} Floor Plan (${filename})`,
      url,
      mimeType
    }
  ];
}

// Placeholder apartment specifications for demonstration purposes only.
// These values do not represent verified real-world property specifications.
interface PlaceholderApartmentSpec {
  id: string;
  name: string;
  floor: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  price?: number;
  currency?: string;
  availability: ApartmentAvailability;
  floorPlanFilename: string;
  description: string;
  features: string[];
}

const PLACEHOLDER_APARTMENT_SPECS: PlaceholderApartmentSpec[] = [
  {
    id: 'apt-demo-01',
    name: 'Apartment 01',
    floor: 2,
    area: 71,
    bedrooms: 1,
    bathrooms: 1,
    price: 385000,
    currency: 'EUR',
    availability: 'available',
    floorPlanFilename: 'Type-A.jpg',
    description: 'Demonstration Type A layout with open living area.',
    features: ['Balcony', 'Open Kitchen']
  },
  {
    id: 'apt-demo-02',
    name: 'Apartment 02',
    floor: 4,
    area: 84,
    bedrooms: 2,
    bathrooms: 1,
    price: 455000,
    currency: 'EUR',
    availability: 'available',
    floorPlanFilename: 'Type-B.jpg',
    description: 'Demonstration Type B layout with dual-aspect exposure.',
    features: ['Corner Balcony', 'Storage Room']
  },
  {
    id: 'apt-demo-03',
    name: 'Apartment 03',
    floor: 6,
    area: 65,
    bedrooms: 1,
    bathrooms: 1,
    price: 350000,
    currency: 'EUR',
    availability: 'reserved',
    floorPlanFilename: 'Type-C.jpg',
    description: 'Demonstration Type C compact one-bedroom layout.',
    features: ['Loggia', 'Built-in Wardrobes']
  },
  {
    id: 'apt-demo-04',
    name: 'Apartment 04',
    floor: 9,
    area: 108,
    bedrooms: 3,
    bathrooms: 2,
    price: 620000,
    currency: 'EUR',
    availability: 'available',
    floorPlanFilename: 'Type-D-large.jpg',
    description: 'Demonstration Type D large family residence layout.',
    features: ['Wrap-around Terrace', 'En-suite Primary']
  },
  {
    id: 'apt-demo-05',
    name: 'Apartment 05',
    floor: 12,
    area: 92,
    bedrooms: 2,
    bathrooms: 2,
    price: 530000,
    currency: 'EUR',
    availability: 'available',
    floorPlanFilename: 'Type-D.png',
    description: 'Demonstration Type D upper-level residence layout.',
    features: ['Panoramic View', 'Private Terrace']
  }
];

const demoApartments: Apartment[] = PLACEHOLDER_APARTMENT_SPECS.map((spec) => ({
  id: spec.id,
  buildingId: DEMO_BUILDING_ID,
  name: spec.name,
  floor: spec.floor,
  area: spec.area,
  areaUnit: 'sqm',
  bedrooms: spec.bedrooms,
  bathrooms: spec.bathrooms,
  price: spec.price,
  currency: spec.currency,
  availability: spec.availability,
  description: spec.description,
  features: spec.features,
  media: {
    floorPlans: createFloorPlanMedia(
      `media-fp-${spec.id}`,
      spec.floorPlanFilename,
      spec.name
    )
  }
}));

// Demonstration floor model shared across demo floor markers until individual floor GLBs exist.
const DEMO_FLOOR_COUNT = 17;
const demoFloorModelAsset: MediaAsset = {
  id: 'media-floor-demo-porche',
  type: 'model',
  name: 'porcheGLB.glb',
  url: demoFloorModelUrl,
  mimeType: 'model/gltf-binary'
};

const demoFloorModels: Record<number, MediaAsset> = Array.from(
  { length: DEMO_FLOOR_COUNT },
  (_, floorIndex) => floorIndex
).reduce<Record<number, MediaAsset>>((acc, floorIndex) => {
  acc[floorIndex] = demoFloorModelAsset;
  return acc;
}, {});

const demoBuilding: Building = {
  id: DEMO_BUILDING_ID,
  projectId: DEMO_PROJECT_ID,
  name: 'Hero Tower',
  description: 'Primary demonstration residential tower.',
  model: {
    id: 'media-model-hero-building',
    type: 'model',
    name: 'HeroBuilding.glb',
    url: heroBuildingUrl,
    mimeType: 'model/gltf-binary'
  },
  floorModels: demoFloorModels,
  apartments: demoApartments
};

export const demoBranding: Branding = {
  developerName: 'Demo Developments',
  primaryColor: '#292B2E',
  secondaryColor: '#FAFAF8',
  accentColor: '#F59E0B'
};

export const demoDeveloper: Developer = {
  id: DEMO_DEVELOPER_ID,
  name: 'Demo Developments',
  branding: demoBranding,
  projectIds: [DEMO_PROJECT_ID]
};

export const demoProject: Project = {
  id: DEMO_PROJECT_ID,
  developerId: DEMO_DEVELOPER_ID,
  name: 'Horizon Residences',
  description: 'Interactive 3D architectural presentation demo project.',
  location: 'Demonstration District',
  status: 'published',
  buildings: [demoBuilding],
  branding: demoBranding,
  viewerSettings: {
    defaultMode: 'landscape',
    enableLandscape: true,
    enableBuilding: true,
    enableApartments: true,
    enableFullscreen: true,
    enable360: true,
    imageSequence: {
      id: 'media-seq-exterior-360',
      type: 'image-sequence',
      name: 'Exterior 360 Sequence (120 frames)',
      url: 'src/images',
      mimeType: 'image/png'
    }
  }
};
