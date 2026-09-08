import { useInstitutionBranding } from '../../contexts/InstitutionBrandingEngine';
import { BackgroundWatermark } from './BackgroundWatermark';
import { FooterBranding } from './FooterBranding';

// BrandingSettings.tsx lets an admin configure and "save" watermark/footer
// branding, but until now nothing ever mounted the components those
// settings control — the toggles had no visible effect anywhere in the
// app. This is that missing mount point: one small always-present
// component, rendered once inside InstitutionBrandingProvider (see
// AppProviders.tsx), that reads the persisted settings and renders (or
// doesn't) accordingly.
export function BrandingEffects() {
  const { getActiveBranding } = useInstitutionBranding();
  const branding = getActiveBranding();

  return (
    <>
      {branding.watermarkEnabled !== false && (
        <BackgroundWatermark
          position={branding.watermarkPosition || 'center'}
          opacity={branding.watermarkOpacity ?? 0.05}
        />
      )}
      {branding.footerEnabled !== false && (
        <FooterBranding
          showCopyright={branding.footerShowCopyright ?? true}
          showTagline={branding.footerShowTagline ?? false}
        />
      )}
    </>
  );
}
