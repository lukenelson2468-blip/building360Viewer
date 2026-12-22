import { useEffect, useState } from 'react';
import type { Branding } from '../types/branding';

interface BrandingBadgeProps {
  branding: Branding;
  projectName?: string;
}

export function BrandingBadge({ branding, projectName }: BrandingBadgeProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const logoUrl = branding.logo?.url;

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  return (
    <div className="glass-surface pointer-events-auto hidden max-w-[230px] items-center gap-2.5 rounded-[18px] px-3 py-2 md:flex">
      {logoUrl && !logoFailed ? (
        <img
          src={logoUrl}
          alt={`${branding.developerName} logo`}
          onError={() => setLogoFailed(true)}
          className="h-6 w-6 shrink-0 rounded-full bg-white/90 object-contain p-0.5"
        />
      ) : (
        <span
          aria-hidden="true"
          style={{ backgroundColor: 'var(--brand-primary, #292B2E)' }}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ring-1 ring-white/25"
        >
          {branding.developerName.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 leading-tight">
        <p className="truncate text-xs font-semibold text-white">
          {projectName || branding.developerName}
        </p>
        {projectName && (
          <p className="truncate text-[10px] text-white/75">
            {branding.developerName}
          </p>
        )}
      </div>
    </div>
  );
}
