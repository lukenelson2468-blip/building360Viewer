import type { MediaAsset } from './media';

export type AreaUnit = 'sqm' | 'sqft';

export type ApartmentAvailability = 'available' | 'reserved' | 'sold' | 'unknown';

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
  type?: string;
  floor?: number | string | null;
  area: number;
  areaMin?: number;
  areaMax?: number;
  areaUnit: AreaUnit;
  bedrooms: number;
  bathrooms: number;
  powderRooms?: number;
  availableCount?: number;
  reservedCount?: number;
  soldCount?: number;
  totalCount?: number;
  price?: number;
  currency?: string;
  availability: ApartmentAvailability;
  description?: string;
  features?: string[];
  media: ApartmentMedia;
}
