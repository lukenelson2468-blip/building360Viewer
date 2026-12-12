import type { Branding } from './branding';

export interface Developer {
  id: string;
  name: string;
  email?: string;
  branding: Branding;
  projectIds: string[];
}
