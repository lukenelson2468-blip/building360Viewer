import { BuildingProvider } from './context/BuildingContext';
import { ViewerLayout } from './components/ViewerLayout';

export default function App() {
  return (
    <BuildingProvider>
      <ViewerLayout />
    </BuildingProvider>
  );
}
