import {
  Building2,
  Compass,
  HeartHandshake,
  Layers,
  LayoutGrid,
  MapPin,
  MoveHorizontal,
  Rotate3d,
  ScanEye,
  ZoomIn
} from 'lucide-react';

/**
 * Versioned sessionStorage keys so the guided tour appears in every fresh browser tab
 * while staying dismissed/completed across reloads within the same tab session.
 */
export const GUIDED_TOUR_VERSION = 1;
export const GUIDED_TOUR_STORAGE_KEY = `aatma_horizon_guided_tour_v${GUIDED_TOUR_VERSION}`;
export const PANORAMA_HINT_STORAGE_KEY = `aatma_horizon_panorama_hint_v${GUIDED_TOUR_VERSION}`;

export function readGuidedTourStatus() {
  try {
    const raw = window.sessionStorage.getItem(GUIDED_TOUR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.version === GUIDED_TOUR_VERSION &&
      (parsed.status === 'completed' || parsed.status === 'dismissed')
    ) {
      return parsed.status;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveGuidedTourStatus(status) {
  try {
    window.sessionStorage.setItem(
      GUIDED_TOUR_STORAGE_KEY,
      JSON.stringify({
        status,
        version: GUIDED_TOUR_VERSION,
        updatedAt: new Date().toISOString()
      })
    );
  } catch {
    // Ignore sessionStorage restrictions (e.g. private browsing)
  }
}

export function clearGuidedTourStatus() {
  try {
    window.sessionStorage.removeItem(GUIDED_TOUR_STORAGE_KEY);
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function readPanoramaHintSeen() {
  try {
    return window.sessionStorage.getItem(PANORAMA_HINT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function savePanoramaHintSeen() {
  try {
    window.sessionStorage.setItem(PANORAMA_HINT_STORAGE_KEY, '1');
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function clearPanoramaHintSeen() {
  try {
    window.sessionStorage.removeItem(PANORAMA_HINT_STORAGE_KEY);
  } catch {
    // Ignore sessionStorage restrictions
  }
}

/**
 * Centralized 10-step guided tour configuration for Horizon Residences by Aatma Developers.
 */
export const GUIDED_TOUR_STEPS = [
  {
    id: 'explore-property',
    title: 'Explore the property',
    description: 'Drag left or right to explore the property from every angle.',
    icon: MoveHorizontal,
    targetSelector: '[data-tour="landscape-scrubber"]',
    targetMode: 'canvas',
    preferredPlacement: 'bottom-left',
    spotlightPadding: 0
  },
  {
    id: 'zoom-controls',
    title: 'Get a closer look',
    description: 'Zoom in to take a closer look at the architecture and surroundings.',
    icon: ZoomIn,
    targetSelector: '[data-tour="zoom-controls"]',
    targetMode: 'element',
    preferredPlacement: 'top',
    spotlightPadding: 6
  },
  {
    id: 'location-pins',
    title: 'Discover your surroundings',
    description: 'Explore nearby landmarks, amenities and property features.',
    icon: MapPin,
    targetSelector: '[data-tour="location-pins-btn"]',
    targetMode: 'element',
    preferredPlacement: 'bottom',
    spotlightPadding: 5
  },
  {
    id: 'apartments-nav',
    title: 'Find your ideal apartment',
    description: 'Browse our 2BHK, 3BHK and 4BHK residences.',
    icon: LayoutGrid,
    targetSelector: '[data-tour="apartments-btn"]',
    targetMode: 'element',
    preferredPlacement: 'bottom',
    spotlightPadding: 5
  },
  {
    id: 'apartment-carousel',
    title: 'Explore the residences',
    description: 'Select an apartment configuration to discover available residences.',
    icon: Building2,
    targetSelector: '[data-tour="apartment-carousel"]',
    targetMode: 'element',
    preferredPlacement: 'left',
    spotlightPadding: 8
  },
  {
    id: 'floor-selector',
    title: 'Choose your floor',
    description:
      'Select a floor to view its apartment. Green indicates available, yellow indicates reserved and red indicates sold.',
    icon: Layers,
    targetSelector: '[data-tour="floor-selector"]',
    targetMode: 'floor-cluster',
    preferredPlacement: 'right',
    spotlightPadding: 10
  },
  {
    id: 'apartment-scrubber',
    title: 'Explore your floor plan',
    description:
      'Drag to rotate the furnished 3D floor plan and explore the apartment layout.',
    icon: Rotate3d,
    targetSelector: '[data-tour="apartment-scrubber"]',
    targetMode: 'element',
    preferredPlacement: 'left',
    spotlightPadding: 6
  },
  {
    id: 'view-toggle',
    title: 'Switch your perspective',
    description: 'Switch between an interactive 3D view and a traditional 2D floor plan.',
    icon: Compass,
    targetSelector: '[data-tour="floorplan-view-toggle"]',
    targetMode: 'element',
    preferredPlacement: 'left',
    spotlightPadding: 6
  },
  {
    id: 'explore-interior',
    title: 'Step inside',
    description:
      'Discover immersive 360° interior experiences by selecting a room marker.',
    icon: ScanEye,
    targetSelector: '[data-tour="explore-interior-btn"]',
    targetMode: 'element',
    preferredPlacement: 'left',
    spotlightPadding: 6
  },
  {
    id: 'express-interest',
    title: 'Express your interest',
    description: 'Found your ideal residence? Express your interest to take the next step.',
    icon: HeartHandshake,
    targetSelector: '[data-tour="express-interest-btn"]',
    targetMode: 'element',
    preferredPlacement: 'left',
    spotlightPadding: 6
  }
];
