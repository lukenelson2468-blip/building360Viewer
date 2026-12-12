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
    <div className="pointer-events-auto hidden max-w-[220px] items-center gap-2 rounded-full border border-black/10 bg-white/90 px-3 py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.08)] backdrop-blur-md md:flex">
      {logoUrl && !logoFailed ? (
        <img
          src={logoUrl}
          alt={`${branding.developerName} logo`}
          onError={() => setLogoFailed(true)}
          className="h-5 w-5 shrink-0 rounded-full object-contain"
        />
      ) : (
        <span
          aria-hidden="true"
          style={{ backgroundColor: 'var(--brand-primary, #292B2E)' }}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
        >
          {branding.developerName.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 leading-tight">
        <p className="truncate text-[11px] font-semibold text-[#292B2E]">
          {projectName || branding.developerName}
        </p>
        {projectName && (
          <p className="truncate text-[10px] text-neutral-500">
            {branding.developerName}
          </p>
        )}
      </div>
    </div>
  );
}
