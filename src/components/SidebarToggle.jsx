import { ChevronLeft, ChevronRight } from 'lucide-react';

export function SidebarToggle({ isOpen, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isOpen ? 'Close apartments carousel' : 'Open apartments carousel'}
      aria-expanded={isOpen}
      title={isOpen ? 'Close apartments' : 'Show apartments'}
      className="glass-surface pointer-events-auto absolute -left-[44px] top-1/2 z-40 flex h-[48px] w-[44px] -translate-y-1/2 items-center justify-center rounded-l-[18px] border-r-0 text-[var(--brand-ivory)] transition duration-180 hover:bg-[var(--glass-background-elevated)] hover:text-[var(--brand-gold)] active:scale-95"
    >
      {isOpen ? (
        <ChevronRight className="h-5 w-5 text-current" aria-hidden="true" />
      ) : (
        <ChevronLeft className="h-5 w-5 text-current" aria-hidden="true" />
      )}
    </button>
  );
}
