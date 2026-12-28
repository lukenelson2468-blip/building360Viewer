import { useEffect, useState } from 'react';
import type { Branding } from '../types/branding';

interface BrandingBadgeProps {
  branding: Branding;
  projectName?: string;
  compact?: boolean;
}

export function BrandingBadge({ branding, projectName, compact = false }: BrandingBadgeProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const logoUrl = branding.logo?.url;

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  const nameParts = branding.developerName.trim().split(/\s+/).filter(Boolean);
  const brandPrimaryWord = nameParts[0] || branding.developerName;
  const brandSecondaryWords = nameParts.slice(1).join(' ');

  return (
    <div
      className={`glass-surface pointer-events-auto hidden items-center rounded-[18px] md:flex ${
        compact
          ? 'max-w-[205px] gap-2 px-2.5 py-1'
          : 'max-w-[196px] gap-2 px-2.5 py-1.5 lg:max-w-[250px] lg:gap-2.5 lg:px-3'
      }`}
    >
      {logoUrl && !logoFailed ? (
        <img
          src={logoUrl}
          alt={`${branding.developerName} logo`}
          onError={() => setLogoFailed(true)}
          className={`shrink-0 object-contain ${
            compact ? 'h-7 w-7' : 'h-7 w-7 lg:h-9 lg:w-9'
          }`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`flex shrink-0 items-center justify-center rounded-xl border border-[var(--glass-border)] bg-[var(--brand-charcoal)] text-xs font-semibold tracking-wider text-[var(--brand-gold)] ${
            compact ? 'h-7 w-7' : 'h-7 w-7 lg:h-8 lg:w-8'
          }`}
        >
          {branding.developerName.slice(0, 1).toUpperCase()}
        </span>
      )}

      <span
        aria-hidden="true"
        className={`w-px shrink-0 bg-[var(--glass-divider)] ${
          compact ? 'h-6' : 'h-7 lg:h-8'
        }`}
      />

      <div className="min-w-0">
        <div className="min-w-0 leading-none">
          <p
            className={`brand-heading truncate font-semibold uppercase text-[var(--brand-ivory)] ${
              compact
                ? 'text-[10px] tracking-[0.18em]'
                : 'text-[10px] tracking-[0.18em] lg:text-[11px] lg:tracking-[0.22em]'
            }`}
          >
            {brandPrimaryWord}
          </p>
          {brandSecondaryWords && (
            <p
              className={`mt-[2px] truncate font-medium uppercase text-[var(--brand-muted)] ${
                compact
                  ? 'text-[7px] tracking-[0.2em]'
                  : 'text-[7px] tracking-[0.2em] lg:mt-[3px] lg:text-[8px] lg:tracking-[0.24em]'
              }`}
            >
              {brandSecondaryWords}
            </p>
          )}
        </div>

        {projectName && (
          <>
            <span
              aria-hidden="true"
              className={`block h-px w-full bg-[var(--glass-divider)] ${
                compact ? 'my-[3px]' : 'my-[3px] lg:my-[4px]'
              }`}
            />
            <p
              className={`truncate font-medium tracking-[0.03em] text-[var(--brand-ivory)]/95 leading-none ${
                compact ? 'text-[10px]' : 'text-[10px] lg:text-[11px] lg:tracking-[0.04em]'
              }`}
            >
              {projectName}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
