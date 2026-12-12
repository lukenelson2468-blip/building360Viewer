import type { MediaAsset } from './media';

export type AreaUnit = 'sqm' | 'sqft';

export type ApartmentAvailability = 'available' | 'reserved' | 'sold';

export interface ApartmentMedia {
  floorPlans?: MediaAsset[];
  interiorRenders?: MediaAsset[];
  exteriorRenders?: MediaAsset[];
  galleryImages?: MediaAsset[];
}

export interface Apartment {
  id: string;
  buildingId: string;
  name: string;
  floor: number | string;
  area: number;
  areaUnit: AreaUnit;
  bedrooms: number;
  bathrooms: number;
  price?: number;
  currency?: string;
  availability: ApartmentAvailability;
  description?: string;
  features?: string[];
  media: ApartmentMedia;
}
