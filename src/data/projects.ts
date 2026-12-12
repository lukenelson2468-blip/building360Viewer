import { DEMO_PROJECT_ID, demoDeveloper, demoProject } from './demoProject';
import type { Developer } from '../types/developer';
import type { Project } from '../types/project';

export { DEMO_PROJECT_ID };

export const developerRegistry: Developer[] = [demoDeveloper];

export const projectRegistry: Project[] = [demoProject];

export function findProjectById(projectId: string): Project | undefined {
  return projectRegistry.find((project) => project.id === projectId);
}

export function findProjectsByDeveloperId(developerId: string): Project[] {
  return projectRegistry.filter((project) => project.developerId === developerId);
}

export function findDeveloperById(developerId: string): Developer | undefined {
  return developerRegistry.find((developer) => developer.id === developerId);
}
