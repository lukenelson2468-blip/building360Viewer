import { ChevronLeft, ChevronRight } from 'lucide-react';

export function SidebarToggle({ isOpen, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isOpen ? 'Close apartments carousel' : 'Open apartments carousel'}
      aria-expanded={isOpen}
      title={isOpen ? 'Close apartments' : 'Show apartments'}
      className="pointer-events-auto absolute -left-8 top-1/2 z-40 flex h-12 w-8 -translate-y-1/2 items-center justify-center rounded-l-xl border border-r-0 border-black/10 bg-white/95 text-[#292B2E] shadow-[-4px_2px_14px_rgba(0,0,0,0.12)] backdrop-blur-md transition hover:bg-white active:scale-95"
    >
      {isOpen ? (
        <ChevronRight className="h-4 w-4" />
      ) : (
        <ChevronLeft className="h-4 w-4" />
      )}
    </button>
  );
}
