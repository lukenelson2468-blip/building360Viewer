import { BuildingProvider } from './context/BuildingContext';
import { ViewerLayout } from './components/ViewerLayout';

function getInitialProjectId() {
  if (typeof window === 'undefined') return undefined;
  const params = new URLSearchParams(window.location.search);
  return params.get('project') || undefined;
}

export default function App() {
  const projectId = getInitialProjectId();

  return (
    <BuildingProvider>
      <ViewerLayout projectId={projectId} />
    </BuildingProvider>
  );
}
