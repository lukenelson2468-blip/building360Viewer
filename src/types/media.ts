export type MediaType =
  | 'floor-plan'
  | 'render'
  | 'model'
  | 'panorama'
  | 'image-sequence'
  | 'gallery-image'
  | 'logo';

export interface MediaAsset {
  id: string;
  type: MediaType;
  name: string;
  url: string;
  mimeType?: string;
}
