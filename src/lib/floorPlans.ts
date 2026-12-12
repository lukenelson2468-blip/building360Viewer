const floorPlanModules = import.meta.glob<string>(
  '../assets/FloorPlans/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  { eager: true, import: 'default' }
);

const floorPlanMap: Record<string, string> = Object.entries(floorPlanModules).reduce<
  Record<string, string>
>((acc, [filePath, url]) => {
  const filename = filePath.split('/').pop();
  if (filename && typeof url === 'string') {
    acc[filename] = url;
  }
  return acc;
}, {});

/**
 * Returns the Vite-resolved asset URL for a discovered floor-plan filename,
 * or undefined if the asset does not exist.
 */
export function getFloorPlan(filename: string): string | undefined {
  if (!filename) return undefined;
  return floorPlanMap[filename];
}

/**
 * Returns all discovered floor-plan filenames sorted naturally.
 */
export function listFloorPlanFilenames(): string[] {
  return Object.keys(floorPlanMap).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
}
