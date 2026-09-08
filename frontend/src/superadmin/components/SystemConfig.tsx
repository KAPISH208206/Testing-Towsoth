import { Settings, Save, Building2, Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { superAdminApi } from "../services/apiClient";

interface ApiResponse<T> { success: boolean; data: T }
interface PlatformSettings {
  newInstitutionSignupsEnabled: boolean;
  maintenanceBannerMessage: string;
  defaultTrialDays: number;
}

export function SystemConfig() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    superAdminApi
      .get<ApiResponse<PlatformSettings>>("/system/settings")
      .then((res) => setSettings(res.data))
      .finally(() => setIsLoading(false));
  }, []);

  const handleSave = async () => {
    if (!settings) return;
    setIsSaving(true);
    setSaveMessage(null);
    try {
      const res = await superAdminApi.put<ApiResponse<PlatformSettings>>("/system/settings", settings);
      setSettings(res.data);
      setSaveMessage("Saved.");
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8]">
      <div className="p-6 border-b border-[#e8eaed] bg-white">
        <div className="max-w-[1200px] mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[#1f2937] mb-1">System Configuration</h1>
              <p className="text-[13px] text-[#6b7280]">Real, runtime-configurable platform settings</p>
            </div>
            <button
              onClick={handleSave}
              disabled={isSaving || !settings}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#1e40af] rounded text-[12px] text-white hover:bg-[#1e3a8a] transition-colors font-medium disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {isSaving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-[1200px] mx-auto space-y-5">
          {isLoading ? (
            <p className="text-[13px] text-[#6b7280] text-center py-8">Loading real settings…</p>
          ) : !settings ? (
            <p className="text-[13px] text-red-600 text-center py-8">Couldn't load settings.</p>
          ) : (
            <>
              {saveMessage && (
                <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded p-3 text-[13px] text-[#1e40af]">{saveMessage}</div>
              )}

              <div className="bg-white border border-[#e8eaed] rounded p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Building2 className="w-4 h-4 text-[#1e40af]" />
                  <h2 className="text-[#1f2937]">Institution Onboarding</h2>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[13px] text-[#1f2937] font-medium">Allow New Institution Signups</p>
                      <p className="text-[12px] text-[#6b7280]">When off, new institutions can't be created platform-wide</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={settings.newInstitutionSignupsEnabled}
                        onChange={(e) => setSettings({ ...settings, newInstitutionSignupsEnabled: e.target.checked })}
                      />
                      <div className="w-9 h-5 bg-[#d1d5db] peer-checked:bg-emerald-600 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" />
                    </label>
                  </div>

                  <div>
                    <label className="text-[13px] text-[#1f2937] font-medium block mb-1.5">Default Trial Period (days)</label>
                    <input
                      type="number"
                      min={0}
                      value={settings.defaultTrialDays}
                      onChange={(e) => setSettings({ ...settings, defaultTrialDays: Number(e.target.value) })}
                      className="w-32 px-3 py-2 border border-[#d8dce2] rounded text-[13px]"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#e8eaed] rounded p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Bell className="w-4 h-4 text-[#1e40af]" />
                  <h2 className="text-[#1f2937]">Maintenance Banner</h2>
                </div>
                <label className="text-[13px] text-[#1f2937] font-medium block mb-1.5">
                  Message shown platform-wide (leave blank to hide)
                </label>
                <textarea
                  value={settings.maintenanceBannerMessage}
                  onChange={(e) => setSettings({ ...settings, maintenanceBannerMessage: e.target.value })}
                  rows={2}
                  placeholder="e.g. Scheduled maintenance Sunday 2-4 AM UTC"
                  className="w-full px-3 py-2 border border-[#d8dce2] rounded text-[13px]"
                />
              </div>

              <div className="bg-[#fef3c7] border border-[#fcd34d] rounded p-4">
                <div className="flex items-center gap-2 mb-1.5">
                  <Settings className="w-4 h-4 text-[#92400e]" />
                  <p className="text-[13px] text-[#92400e] font-medium">Not configurable here</p>
                </div>
                <p className="text-[13px] text-[#92400e]">
                  Email/SMTP credentials, storage limits, and regional/timezone defaults are set through environment
                  variables at deploy time, not through this UI — there's no database-backed configuration for
                  those yet. Notification preferences and security defaults (password policy, session length) also
                  aren't independently configurable — they're fixed in the application code.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
