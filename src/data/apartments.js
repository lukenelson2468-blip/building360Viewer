const floorPlanModules = import.meta.glob(
  '../assets/FloorPlans/*.{png,jpg,jpeg,webp,avif,PNG,JPG,JPEG,WEBP,AVIF}',
  { eager: true, import: 'default' }
);

const PLACEHOLDER_AREAS = [71, 84, 65, 108, 92];

export function loadApartments() {
  return Object.entries(floorPlanModules)
    .sort(([pathA], [pathB]) => {
      const nameA = pathA.split('/').pop() || pathA;
      const nameB = pathB.split('/').pop() || pathB;
      return nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' });
    })
    .map(([filePath, imageSrc], index) => {
      const filename = filePath.split('/').pop() || `floorplan-${index + 1}`;
      const num = String(index + 1).padStart(2, '0');
      const areaSqm = PLACEHOLDER_AREAS[index] ?? 70 + index * 8;

      return {
        id: filename,
        name: `Apartment ${num}`,
        areaSqm,
        status: 'Available',
        imageSrc
      };
    });
}
