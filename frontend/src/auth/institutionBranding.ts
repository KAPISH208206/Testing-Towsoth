import { api } from "../services/apiClient";

export interface InstitutionBranding {
  name: string;
  tagline: string;
  branding: { primaryColor?: string; secondaryColor?: string; logoUrl?: string };
}

/** Institution slug carried by activation/reset links (?institution=<slug>). */
export const institutionSlugFromUrl = () =>
  new URLSearchParams(window.location.search).get("institution");

/** Public branding for an institution, or null when the slug is unknown. */
export const fetchInstitutionBranding = async (slug?: string | null): Promise<InstitutionBranding | null> => {
  if (!slug) return null;
  try {
    const res = await api.get<{ data: { institution: InstitutionBranding } }>(
      `/public/institutions/${encodeURIComponent(slug)}`
    );
    return res.data.institution;
  } catch {
    return null;
  }
};
