import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useInstitutionProfile, type InstitutionTemplate } from '../../services/institutionProfile';

/**
 * Renders a page only when the institution's template has the feature on
 * (e.g. rankings); otherwise sends the student to the dashboard. The server
 * enforces the same rule — this just avoids showing a page that can't load.
 */
export function RequireFeature({ feature, children }: { feature: keyof InstitutionTemplate['features']; children: ReactNode }) {
  const { profile, loaded, error } = useInstitutionProfile();
  if (!loaded && !error) {
    return <div className="p-6 text-sm" style={{ color: 'var(--text-tertiary)' }} role="status">Loading…</div>;
  }
  if (loaded && !profile.template.features[feature]) return <Navigate to="/student/dashboard" replace />;
  return <>{children}</>;
}
