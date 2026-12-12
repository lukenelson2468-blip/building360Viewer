export type MediaType =
  | 'floor-plan'
  | 'render'
  | 'model'
  | 'panorama'
  | 'image-sequence'
  | 'gallery-image';

export interface MediaAsset {
  id: string;
  type: MediaType;
  name: string;
  url: string;
  mimeType?: string;
}
