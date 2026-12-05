import { BuildingProvider } from './context/BuildingContext';
import { Header } from './components/Header';
import { BuildingScrubber } from './components/BuildingScrubber';

export default function App() {
  return (
    <BuildingProvider>
      <div className="flex h-dvh w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
        <Header />
        <BuildingScrubber />
      </div>
    </BuildingProvider>
  );
}
