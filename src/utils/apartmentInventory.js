import Papa from 'papaparse';
import csvRaw from '../data/Creasent_Apartments.csv?raw';
import { getFloorPlan } from '../lib/floorPlans';

const REQUIRED_HEADERS = [
  'apartment_id',
  'floor_number',
  'bedrooms',
  'bathrooms',
  'powder_rooms',
  'square_feet',
  'availability'
];

const VALID_AVAILABILITIES = new Set(['available', 'reserved', 'sold']);

// Separate floor-plan mapping keyed by apartment type so CSV stays purely data-driven.
export const APARTMENT_TYPE_MEDIA = {
  '2BHK': { filename: '2BHK.png', description: 'Two-bedroom residence' },
  '3BHK': { filename: '3BHK.png', description: 'Three-bedroom residence' },
  '4BHK': { filename: '4BHK.png', description: 'Four-bedroom exclusive sky residence' }
};

function createTypeFloorPlanMedia(type) {
  const mapping = APARTMENT_TYPE_MEDIA[type];
  const filename = mapping?.filename || `${type}.png`;
  const url = getFloorPlan(filename);
  if (!url) return [];
  const ext = filename.split('.').pop()?.toLowerCase();
  const mimeType =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  return [
    {
      id: `media-fp-${type}`,
      type: 'floor-plan',
      name: `${type} Floor Plan (${filename})`,
      url,
      mimeType
    }
  ];
}

function parseStrictNumber(value) {
  if (typeof value !== 'string') {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function normalizeAvailability(raw) {
  if (typeof raw !== 'string') return 'unknown';
  const normalized = raw.trim().toLowerCase();
  return VALID_AVAILABILITIES.has(normalized) ? normalized : 'unknown';
}

/**
 * Parse and validate an apartment inventory CSV string into normalized records.
 */
export function parseApartmentInventoryCsv(rawCsvText) {
  const errors = [];
  if (typeof rawCsvText !== 'string' || !rawCsvText.trim()) {
    return { apartments: [], errors: ['Apartment CSV content is empty or unavailable.'] };
  }

  const parsed = Papa.parse(rawCsvText, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
    transformHeader: (header) => (typeof header === 'string' ? header.trim() : '')
  });

  if (Array.isArray(parsed.errors) && parsed.errors.length > 0) {
    for (const err of parsed.errors) {
      errors.push(`CSV parse error (row ${err.row ?? '?'}): ${err.message}`);
    }
  }

  const headers = Array.isArray(parsed.meta?.fields) ? parsed.meta.fields : [];
  const missingHeaders = REQUIRED_HEADERS.filter((h) => !headers.includes(h));
  if (missingHeaders.length > 0) {
    errors.push(`Missing required CSV headers: ${missingHeaders.join(', ')}`);
    return { apartments: [], errors };
  }

  const seenIds = new Set();
  const apartments = [];

  for (let i = 0; i < (parsed.data?.length ?? 0); i += 1) {
    const row = parsed.data[i];
    if (!row || typeof row !== 'object') continue;

    const id = typeof row.apartment_id === 'string' ? row.apartment_id.trim() : '';
    if (!id) {
      errors.push(`Row ${i + 2}: missing apartment_id.`);
      continue;
    }

    if (seenIds.has(id)) {
      errors.push(`Row ${i + 2}: duplicate apartment_id "${id}".`);
      continue;
    }
    seenIds.add(id);

    const floor = parseStrictNumber(row.floor_number);
    const bedrooms = parseStrictNumber(row.bedrooms);
    const bathrooms = parseStrictNumber(row.bathrooms);
    const powderRooms = parseStrictNumber(row.powder_rooms);
    const area = parseStrictNumber(row.square_feet);

    if (
      floor === null ||
      !Number.isInteger(floor) ||
      bedrooms === null ||
      !Number.isInteger(bedrooms) ||
      bedrooms <= 0 ||
      bathrooms === null ||
      bathrooms < 0 ||
      powderRooms === null ||
      powderRooms < 0 ||
      area === null ||
      area <= 0
    ) {
      errors.push(`Row ${i + 2} (${id}): invalid numeric field.`);
      continue;
    }

    const availability = normalizeAvailability(row.availability);
    if (availability === 'unknown') {
      errors.push(
        `Row ${i + 2} (${id}): unrecognized availability "${String(row.availability ?? '').trim()}".`
      );
    }

    const type = `${bedrooms}BHK`;

    apartments.push({
      id,
      floor,
      bedrooms,
      bathrooms,
      powderRooms,
      area,
      areaUnit: 'sqft',
      availability,
      type
    });
  }

  // Deterministic ordering independent of CSV row order
  apartments.sort((a, b) => {
    if (a.floor !== b.floor) return a.floor - b.floor;
    return a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' });
  });

  return { apartments, errors };
}

// Parse CSV once at module initialization
export const creasentInventoryResult = parseApartmentInventoryCsv(csvRaw);

if (import.meta.env.DEV && creasentInventoryResult.errors.length > 0) {
  console.warn('[apartmentInventory] CSV warnings:', creasentInventoryResult.errors);
}

/**
 * @typedef {import('../types/apartment').ApartmentAvailability} ApartmentAvailability
 * @typedef {import('../types/apartment').AreaUnit} AreaUnit
 * @typedef {import('../types/apartment').Apartment} Apartment
 *
 * @typedef {Object} CsvApartmentRecord
 * @property {string} id
 * @property {number} floor
 * @property {number} bedrooms
 * @property {number} bathrooms
 * @property {number} powderRooms
 * @property {number} area
 * @property {AreaUnit} areaUnit
 * @property {ApartmentAvailability} availability
 * @property {string} type
 */

/**
 * Return all normalized apartment records from inventory.
 * @returns {CsvApartmentRecord[]}
 */
export function getAllApartments(apartments = creasentInventoryResult.apartments) {
  return apartments;
}

/**
 * Group normalized apartments by apartment type (e.g. "2BHK", "3BHK", "4BHK").
 */
export function groupApartmentsByType(apartments = creasentInventoryResult.apartments) {
  const grouped = {};
  for (const apt of apartments) {
    if (!grouped[apt.type]) {
      grouped[apt.type] = [];
    }
    grouped[apt.type].push(apt);
  }
  return grouped;
}

/**
 * Return all apartments on a given physical floor number.
 */
export function getApartmentsByFloor(
  floorNumber,
  apartments = creasentInventoryResult.apartments
) {
  return apartments.filter((apt) => apt.floor === floorNumber);
}

/**
 * Return all apartments with an exact bedroom count.
 */
export function getApartmentsByBedrooms(
  bedrooms,
  apartments = creasentInventoryResult.apartments
) {
  return apartments.filter((apt) => apt.bedrooms === bedrooms);
}

/**
 * Compute dynamic availability counts per apartment type across all records.
 */
export function getAvailabilityCountsByType(
  apartments = creasentInventoryResult.apartments
) {
  const counts = {};
  for (const apt of apartments) {
    if (!counts[apt.type]) {
      counts[apt.type] = {
        total: 0,
        available: 0,
        reserved: 0,
        sold: 0,
        unknown: 0
      };
    }
    counts[apt.type].total += 1;
    if (apt.availability === 'available') {
      counts[apt.type].available += 1;
    } else if (apt.availability === 'reserved') {
      counts[apt.type].reserved += 1;
    } else if (apt.availability === 'sold') {
      counts[apt.type].sold += 1;
    } else {
      counts[apt.type].unknown += 1;
    }
  }
  return counts;
}

/**
 * Return the apartment matching both floor number and apartment type (e.g. 12, "3BHK").
 */
export function getApartmentByFloorAndType(
  floorNumber,
  type,
  apartments = creasentInventoryResult.apartments
) {
  if (!type) return null;
  return (
    apartments.find((apt) => apt.floor === floorNumber && apt.type === type) ?? null
  );
}

/**
 * Build the type-level carousel cards dynamically by grouping CSV inventory
 * according to bedroom count (yielding 2BHK, 3BHK, 4BHK cards).
 * @param {CsvApartmentRecord[]} [apartments]
 * @param {string} [buildingId]
 * @returns {Apartment[]}
 */
export function getApartmentTypeCards(
  apartments = creasentInventoryResult.apartments,
  buildingId = 'bldg-hero-tower'
) {
  const byBedrooms = new Map();
  for (const apt of apartments) {
    if (!byBedrooms.has(apt.bedrooms)) {
      byBedrooms.set(apt.bedrooms, []);
    }
    byBedrooms.get(apt.bedrooms).push(apt);
  }

  const sortedBedroomCounts = Array.from(byBedrooms.keys()).sort((a, b) => a - b);

  return sortedBedroomCounts.map((bedrooms) => {
    const group = byBedrooms.get(bedrooms);
    const type = `${bedrooms}BHK`;

    let availableCount = 0;
    let reservedCount = 0;
    let soldCount = 0;
    let minArea = Infinity;
    let maxArea = -Infinity;

    for (const apt of group) {
      if (apt.availability === 'available') availableCount += 1;
      else if (apt.availability === 'reserved') reservedCount += 1;
      else if (apt.availability === 'sold') soldCount += 1;

      if (apt.area < minArea) minArea = apt.area;
      if (apt.area > maxArea) maxArea = apt.area;
    }

    const totalCount = group.length;
    const representative = group[0];

    /** @type {ApartmentAvailability} */
    let availability = 'unknown';
    if (availableCount > 0) availability = 'available';
    else if (reservedCount > 0) availability = 'reserved';
    else if (soldCount > 0) availability = 'sold';

    return {
      id: type,
      type,
      name: type,
      buildingId,
      floor: null,
      area: Number.isFinite(minArea) ? minArea : 0,
      areaMin: Number.isFinite(minArea) ? minArea : 0,
      areaMax: Number.isFinite(maxArea) ? maxArea : 0,
      areaUnit: /** @type {AreaUnit} */ (representative?.areaUnit || 'sqft'),
      bedrooms,
      bathrooms: representative?.bathrooms ?? 0,
      powderRooms: representative?.powderRooms ?? 0,
      availableCount,
      reservedCount,
      soldCount,
      totalCount,
      availability,
      media: {
        floorPlans: createTypeFloorPlanMedia(type)
      }
    };
  });
}
