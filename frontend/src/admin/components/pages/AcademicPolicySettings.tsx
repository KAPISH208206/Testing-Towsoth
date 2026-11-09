import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, BookOpenCheck, Loader2, Save } from "lucide-react";
import { api } from "../../../services/apiClient";
import { gradeRanges, type GradingScaleId } from "../../../services/grading";
import { useInstitutionProfile, type InstitutionProfile } from "../../../services/institutionProfile";
import { useToast } from "../../contexts/ToastContext";

interface PolicyForm {
  gradingScale: GradingScaleId;
  passPercentage: number;
  attendanceMinimum: number;
  showRankings: boolean;
}

const fromProfile = (profile: InstitutionProfile): PolicyForm => ({
  gradingScale: profile.academicPolicy.gradingScale,
  passPercentage: profile.academicPolicy.passPercentage,
  attendanceMinimum: profile.academicPolicy.attendanceMinimum,
  showRankings: profile.academicPolicy.showRankings,
});

/**
 * The institution admin's own academic rules. The institution type (set by
 * the Super Admin) selects the template; these four settings are the part the
 * institution controls. Every panel reads the result from /institution/profile,
 * so a change here applies immediately on the next load.
 */
export function AcademicPolicySettings() {
  const { profile, loaded, error, refresh, setProfile } = useInstitutionProfile();
  const { success, error: toastError } = useToast();
  const [form, setForm] = useState<PolicyForm>(() => fromProfile(profile));
  const [saving, setSaving] = useState(false);

  // Re-sync when the server profile arrives (or is refreshed elsewhere).
  useEffect(() => {
    if (!loaded) return;
    setForm(fromProfile(profile));
  }, [loaded, profile]);

  const scales = profile.gradingScales?.length ? profile.gradingScales : [profile.academicPolicy.scale];
  const selectedScale = scales.find((scale) => scale.id === form.gradingScale) ?? profile.academicPolicy.scale;
  const ranges = useMemo(
    () => gradeRanges(selectedScale, form.passPercentage),
    [selectedScale, form.passPercentage]
  );

  const set = <K extends keyof PolicyForm>(key: K, value: PolicyForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!Number.isInteger(form.passPercentage) || form.passPercentage < 0 || form.passPercentage > 100) {
      toastError("Pass mark must be a whole number from 0 to 100.");
      return;
    }
    if (!Number.isInteger(form.attendanceMinimum) || form.attendanceMinimum < 0 || form.attendanceMinimum > 100) {
      toastError("Minimum attendance must be a whole number from 0 to 100.");
      return;
    }
    setSaving(true);
    try {
      const res = await api.put<{ data: InstitutionProfile }>("/admin/institution/academic-policy", form);
      setProfile(res.data);
      success("Academic policy updated.");
    } catch (err) {
      toastError(err instanceof Error ? err.message : "Couldn't save the academic policy.");
    } finally {
      setSaving(false);
    }
  };

  if (!loaded && !error) {
    return (
      <div className="p-6 flex items-center gap-2 text-[13px] text-[#6b7280]" role="status">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading your institution's academic policy…
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-[20px] text-[#111827] mb-1">Academic Policy</h1>
        <p className="text-[13px] text-[#6b7280]">
          How {profile.template.name} assessment, grading, attendance and rankings work for your institution.
        </p>
      </div>

      {error && (
        <div className="bg-[#fef2f2] border-l-4 border-[#dc2626] p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#b91c1c] flex-shrink-0 mt-0.5" />
          <div className="text-[13px] text-[#991b1b]">
            <p>{error}</p>
            <button type="button" onClick={() => void refresh()} className="mt-2 underline font-semibold">
              Try again
            </button>
          </div>
        </div>
      )}

      <div className="bg-[#eff6ff] border border-[#bfdbfe] p-4 text-[12px] text-[#1e40af]">
        These settings are used across the admin, faculty and student apps. Changing the grading scale changes how
        existing marks are graded and how SGPA/CGPA are calculated; changing the pass mark changes which grades pass.
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white border border-[#e5e7eb] p-5 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-[#f3f4f6] flex items-center justify-center">
                <BookOpenCheck className="w-4 h-4 text-[#6b7280]" />
              </div>
              <div>
                <h2 className="text-[15px] text-[#111827]">Grading</h2>
                <p className="text-[12px] text-[#6b7280]">The scale and the mark that counts as a pass.</p>
              </div>
            </div>

            <div>
              <label htmlFor="grading-scale" className="block text-[13px] text-[#374151] mb-1.5">
                Grading scale
              </label>
              <select
                id="grading-scale"
                value={form.gradingScale}
                onChange={(e) => set("gradingScale", e.target.value as GradingScaleId)}
                className="w-full px-3 py-2.5 border border-[#d1d5db] text-[13px] bg-white focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary)] focus:border-[var(--brand-primary)]"
              >
                {scales.map((scale) => (
                  <option key={scale.id} value={scale.id}>
                    {scale.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#9ca3af] mt-1.5">
                {selectedScale.usesPoints
                  ? `Reported as ${selectedScale.short} on a ${selectedScale.maxPoints}-point scale.`
                  : "Reported as an overall percentage with letter grades."}
              </p>
            </div>

            <div>
              <label htmlFor="pass-mark" className="block text-[13px] text-[#374151] mb-1.5">
                Pass mark (%)
              </label>
              <input
                id="pass-mark"
                type="number"
                min={0}
                max={100}
                step={1}
                required
                value={form.passPercentage}
                onChange={(e) => set("passPercentage", Number(e.target.value))}
                className="w-40 px-3 py-2.5 border border-[#d1d5db] text-[13px] focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary)] focus:border-[var(--brand-primary)]"
              />
              <p className="text-[11px] text-[#9ca3af] mt-1.5">
                Anything below this mark is always graded {selectedScale.bands[selectedScale.bands.length - 1]?.grade ?? "F"}.
              </p>
            </div>
          </section>

          <section className="bg-white border border-[#e5e7eb] p-5 space-y-5">
            <div>
              <h2 className="text-[15px] text-[#111827]">Attendance &amp; rankings</h2>
              <p className="text-[12px] text-[#6b7280]">The minimum attendance rule and whether students see rankings.</p>
            </div>

            <div>
              <label htmlFor="attendance-minimum" className="block text-[13px] text-[#374151] mb-1.5">
                Minimum attendance (%)
              </label>
              <input
                id="attendance-minimum"
                type="number"
                min={0}
                max={100}
                step={1}
                required
                value={form.attendanceMinimum}
                onChange={(e) => set("attendanceMinimum", Number(e.target.value))}
                className="w-40 px-3 py-2.5 border border-[#d1d5db] text-[13px] focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary)] focus:border-[var(--brand-primary)]"
              />
              <p className="text-[11px] text-[#9ca3af] mt-1.5">
                Drives attendance alerts and the "classes you must attend" figure. Late counts as attended; excused
                absences count neither way.
              </p>
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showRankings}
                onChange={(e) => set("showRankings", e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[var(--brand-primary)]"
              />
              <span>
                <span className="block text-[13px] text-[#374151]">Show rankings to students</span>
                <span className="block text-[11px] text-[#9ca3af]">
                  Live and anonymous (a student only sees their own name). When off, no rank is calculated or shown
                  anywhere.
                </span>
              </span>
            </label>
          </section>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-[13px] font-semibold disabled:opacity-50"
          >
            <Save className="w-4 h-4" /> {saving ? "Saving…" : "Save academic policy"}
          </button>
        </div>

        <aside className="bg-white border border-[#e5e7eb] p-4 h-fit">
          <h3 className="text-[11px] text-[#9ca3af] uppercase tracking-wider mb-3">Grade bands in effect</h3>
          <table className="w-full text-[12px]">
            <thead>
              <tr className="text-left text-[#9ca3af] border-b border-[#e5e7eb]">
                <th className="py-1.5 font-medium">Grade</th>
                <th className="py-1.5 font-medium">Marks</th>
                <th className="py-1.5 font-medium text-right">Points</th>
              </tr>
            </thead>
            <tbody>
              {ranges.map((range) => (
                <tr key={range.grade} className={range.passed ? "" : "text-[#dc2626]"}>
                  <td className="py-1.5 font-semibold">{range.grade}</td>
                  <td className="py-1.5">
                    {range.to === null ? `${range.from}%+` : `${range.from}–${range.to - 1}%`}
                  </td>
                  <td className="py-1.5 text-right">{range.points ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[11px] text-[#9ca3af] mt-3">{selectedScale.name}. {selectedScale.bands.length} grade bands.</p>
        </aside>
      </form>
    </div>
  );
}
