import heroBuildingUrl from '../3DFiles/HeroBuilding.glb?url';
import type { Branding } from '../types/branding';
import type { Building } from '../types/building';
import type { Developer } from '../types/developer';
import type { Project } from '../types/project';
import { getAllApartments, getApartmentTypeCards } from '../utils/apartmentInventory';

const DEMO_DEVELOPER_ID = 'dev-demo-properties';
export const DEMO_PROJECT_ID = 'proj-horizon-residences';
const DEMO_BUILDING_ID = 'bldg-hero-tower';

// Building inventory derives from Creasent_Apartments.csv via apartmentInventory.js.
// Floor-plan media is mapped separately by apartment type (2BHK, 3BHK, 4BHK).
const creasentApartments = getAllApartments();
const creasentTypeCards = getApartmentTypeCards(creasentApartments, DEMO_BUILDING_ID);

const demoBuilding: Building = {
  id: DEMO_BUILDING_ID,
  projectId: DEMO_PROJECT_ID,
  name: 'Hero Tower',
  description: 'Primary residential tower with CSV-backed apartment inventory.',
  inventorySource: 'creasent-csv',
  model: {
    id: 'media-model-hero-building',
    type: 'model',
    name: 'HeroBuilding.glb',
    url: heroBuildingUrl,
    mimeType: 'model/gltf-binary'
  },
  apartments: creasentTypeCards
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
