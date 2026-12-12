import type { MediaAsset } from './media';

export interface Branding {
  developerName: string;
  logo?: MediaAsset;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  brandAssets?: MediaAsset[];
}
