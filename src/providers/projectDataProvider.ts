import {
  DEMO_PROJECT_ID,
  findDeveloperById,
  findProjectById,
  findProjectsByDeveloperId
} from '../data/projects';
import type { Developer } from '../types/developer';
import type { Project } from '../types/project';

export interface ProjectDataProvider {
  getDefaultProjectId(): string;
  getProjectById(projectId: string): Promise<Project | null>;
  getProjectsByDeveloperId(developerId: string): Promise<Project[]>;
  getDeveloperById(developerId: string): Promise<Developer | null>;
}

export const localProjectDataProvider: ProjectDataProvider = {
  getDefaultProjectId() {
    return DEMO_PROJECT_ID;
  },

  async getProjectById(projectId: string): Promise<Project | null> {
    if (!projectId) return null;
    return findProjectById(projectId) ?? null;
  },

  async getProjectsByDeveloperId(developerId: string): Promise<Project[]> {
    if (!developerId) return [];
    return findProjectsByDeveloperId(developerId);
  },

  async getDeveloperById(developerId: string): Promise<Developer | null> {
    if (!developerId) return null;
    return findDeveloperById(developerId) ?? null;
  }
};
