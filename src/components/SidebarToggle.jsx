import { ChevronLeft, ChevronRight } from 'lucide-react';

export function SidebarToggle({ isOpen, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isOpen ? 'Collapse apartments sidebar' : 'Expand apartments sidebar'}
      aria-expanded={isOpen}
      title={isOpen ? 'Collapse apartments' : 'Show apartments'}
      className="pointer-events-auto absolute -left-8 top-1/2 z-30 flex h-12 w-8 -translate-y-1/2 items-center justify-center rounded-l-xl border border-r-0 border-black/10 bg-white text-[#292B2E] shadow-[-4px_2px_14px_rgba(0,0,0,0.1)] transition hover:bg-neutral-50 active:scale-95"
    >
      {isOpen ? (
        <ChevronRight className="h-4 w-4" />
      ) : (
        <ChevronLeft className="h-4 w-4" />
      )}
    </button>
  );
}
