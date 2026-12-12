import { useEffect, useState } from 'react';
import { localProjectDataProvider } from '../providers/projectDataProvider';
import type { Project } from '../types/project';

export interface UseProjectResult {
  project: Project | null;
  loading: boolean;
  error: string | null;
}

export function useProject(projectId?: string): UseProjectResult {
  const targetProjectId = projectId ?? localProjectDataProvider.getDefaultProjectId();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!targetProjectId) {
        if (!cancelled) {
          setProject(null);
          setError('No project ID provided.');
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const result = await localProjectDataProvider.getProjectById(targetProjectId);
        if (cancelled) return;

        if (!result) {
          setProject(null);
          setError(`Project "${targetProjectId}" was not found.`);
        } else {
          setProject(result);
          setError(null);
        }
      } catch (err) {
        if (cancelled) return;
        setProject(null);
        setError(err instanceof Error ? err.message : 'Failed to load project.');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [targetProjectId]);

  return { project, loading, error };
}
