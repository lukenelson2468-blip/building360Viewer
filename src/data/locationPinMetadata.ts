export type PinCategory =
  | 'building'
  | 'hospital'
  | 'school'
  | 'shopping'
  | 'restaurant'
  | 'cafe'
  | 'transport'
  | 'railway'
  | 'airport'
  | 'park'
  | 'entrance'
  | 'general';

export interface PinMetadataOverride {
  label?: string;
  category?: PinCategory;
  description?: string;
  distance?: string;
  buildingId?: string;
  enabled?: boolean;
}

/**
 * Optional metadata enrichment kept separate from Blender's exported
 * `location-pins.json` coordinates so regenerating coordinates never overwrites UI metadata.
 */
export const LOCATION_PIN_METADATA: Record<string, PinMetadataOverride> = {
  POI_Hospital: {
    label: 'City Hospital',
    category: 'hospital',
    description: '24/7 emergency care and outpatient medical services.',
    distance: '450 m'
  },
  POI_Library: {
    label: 'Central Library',
    category: 'general',
    description: 'Public library, study rooms, and community media hub.',
    distance: '510 m'
  },
  POI_Park: {
    label: 'Riverside Park',
    category: 'park',
    description: 'Landscaped waterfront park with walking and cycling paths.',
    distance: '180 m'
  },
  POI_Supermarket: {
    label: 'FreshMart Supermarket',
    category: 'shopping',
    description: 'Full-service grocery market, bakery, and pharmacy.',
    distance: '260 m'
  },
  POI_school: {
    label: 'Oakridge School',
    category: 'school',
    description: 'K-12 academy with athletic fields and auditorium.',
    distance: '320 m'
  }
};
