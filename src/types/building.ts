import type { Apartment } from './apartment';
import type { MediaAsset } from './media';

export interface Building {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  inventorySource?: 'creasent-csv';
  model?: MediaAsset;
  floorModels?: Record<number, MediaAsset>;
  apartments: Apartment[];
}
