import type { Branding } from './branding';
import type { Building } from './building';
import type { MediaAsset } from './media';

export type ProjectStatus = 'draft' | 'published' | 'unpublished';

export type ViewerMode = 'landscape' | 'building';

export interface ViewerSettings {
  defaultMode: ViewerMode;
  enableLandscape: boolean;
  enableBuilding: boolean;
  enableApartments: boolean;
  enableFullscreen: boolean;
  enable360: boolean;
  imageSequence?: MediaAsset;
}

export interface Project {
  id: string;
  developerId: string;
  name: string;
  description?: string;
  location: string;
  status: ProjectStatus;
  buildings: Building[];
  branding: Branding;
  viewerSettings: ViewerSettings;
}
