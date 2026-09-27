import { useState } from "react";
import { Lock, X, Plus } from "lucide-react";
import { PanelHeader } from "../../../components/shared/PanelHeader";
import { ENFORCED_FEATURE_IDS } from "../hooks/usePlansFeatures";
import type { Plan } from "../../../types/domain";
import { formatStorageMb } from "../../../utils/formatStorage";

interface PlansFeaturesViewProps {
  plans: Plan[];
  selectedPlan: Plan | null;
  editMode: boolean;
  setSelectedPlanId: (id: string) => void;
  setEditMode: (v: boolean) => void;
  createPlan: (plan: Omit<Plan, "id">) => Promise<void>;
  updatePlan: (id: string, updates: Partial<Plan>) => Promise<void>;
}

export function PlansFeaturesView({
  plans,
  selectedPlan,
  editMode,
  setSelectedPlanId,
  setEditMode,
  createPlan,
  updatePlan,
}: PlansFeaturesViewProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTier, setNewTier] = useState<Plan["tier"]>("starter");
  const [newPrice, setNewPrice] = useState("0");
  const [isCreating, setIsCreating] = useState(false);

  const [draftFeatures, setDraftFeatures] = useState<string[]>(selectedPlan?.features ?? []);
  const [newFeature, setNewFeature] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSelectPlan = (id: string) => {
    setSelectedPlanId(id);
    const plan = plans.find((p) => p.id === id);
    setDraftFeatures(plan?.features ?? []);
    setEditMode(false);
  };

  const handleCreatePlan = async () => {
    if (!newName.trim()) return;
    setIsCreating(true);
    try {
      await createPlan({
        name: newName.trim(),
        tier: newTier,
        price: Number(newPrice) || 0,
        userLimit: 50,
        storageLimit: 1024,
        features: [],
        status: "active",
      });
      setNewName("");
      setNewPrice("0");
      setShowCreateForm(false);
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleEdit = async () => {
    if (editMode && selectedPlan) {
      setIsSaving(true);
      try {
        await updatePlan(selectedPlan.id, { features: draftFeatures });
      } finally {
        setIsSaving(false);
      }
    } else if (selectedPlan) {
      setDraftFeatures(selectedPlan.features);
    }
    setEditMode(!editMode);
  };

  const handleAddFeature = () => {
    const value = newFeature.trim();
    if (!value || draftFeatures.includes(value)) return;
    setDraftFeatures([...draftFeatures, value]);
    setNewFeature("");
  };

  const handleRemoveFeature = (feature: string) => {
    setDraftFeatures(draftFeatures.filter((f) => f !== feature));
  };

  return (
    <div className="flex-1 overflow-hidden bg-[#f5f6f8] flex">
      <div className="w-72 border-r border-[#d8dce2] flex flex-col bg-white">
        <div className="p-4 border-b border-[#e8eaed]">
          <h2 className="text-[#1f2937] mb-1">Plans</h2>
          <p className="text-[12px] text-[#6b7280]">Manage real subscription tiers</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          {plans.length === 0 && <p className="p-4 text-[12px] text-[#9ca3af]">No plans yet.</p>}
          {plans.map((plan) => (
            <button
              key={plan.id}
              onClick={() => handleSelectPlan(plan.id)}
              className={`w-full p-4 border-b border-[#e8eaed] text-left hover:bg-[#f5f6f8] transition-colors ${
                selectedPlan?.id === plan.id ? "bg-[#f5f6f8] border-l-2 border-[#1e40af]" : ""
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-[13px] text-[#1f2937] font-medium">{plan.name}</h3>
                <span className="text-[12px] text-[#6b7280]">${plan.price}/mo</span>
              </div>
              <div className="text-[12px] text-[#6b7280]">{plan.userLimit.toLocaleString()} users · {formatStorageMb(plan.storageLimit)}</div>
            </button>
          ))}
        </div>
        <div className="p-3 border-t border-[#e8eaed]">
          {!showCreateForm ? (
            <button
              onClick={() => setShowCreateForm(true)}
              className="w-full py-2 bg-[#1e40af] rounded text-[12px] text-white hover:bg-[#1e3a8a] transition-colors font-medium"
            >
              Create New Plan
            </button>
          ) : (
            <div className="space-y-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Plan name"
                className="w-full px-2 py-1.5 border border-[#d8dce2] text-[12px] rounded"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newTier}
                  onChange={(e) => setNewTier(e.target.value as Plan["tier"])}
                  className="px-2 py-1.5 border border-[#d8dce2] text-[12px] rounded"
                >
                  <option value="starter">Starter</option>
                  <option value="pro">Pro</option>
                  <option value="enterprise">Enterprise</option>
                </select>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Price"
                  className="px-2 py-1.5 border border-[#d8dce2] text-[12px] rounded"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleCreatePlan}
                  disabled={isCreating || !newName.trim()}
                  className="flex-1 py-1.5 bg-[#1e40af] rounded text-[12px] text-white disabled:opacity-50"
                >
                  {isCreating ? "Creating…" : "Create"}
                </button>
                <button onClick={() => setShowCreateForm(false)} className="flex-1 py-1.5 border border-[#d8dce2] rounded text-[12px]">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <PanelHeader
          title="Plan Features"
          description="Only Attendance and AI Scoring are currently enforced by the system — other listed features are tracked for reference only"
          actions={
            selectedPlan && (
              <button
                onClick={handleToggleEdit}
                disabled={isSaving}
                className={`px-3 py-2 rounded text-[12px] transition-colors font-medium disabled:opacity-50 ${
                  editMode
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-white border border-[#d8dce2] text-[#1f2937] hover:bg-[#f5f6f8]"
                }`}
              >
                {isSaving ? "Saving…" : editMode ? "Save Changes" : "Edit Features"}
              </button>
            )
          }
        />

        <div className="flex-1 overflow-auto bg-[#f5f6f8]">
          <div className="p-6">
            {!selectedPlan ? (
              <p className="text-[13px] text-[#9ca3af]">Select a plan to view its features.</p>
            ) : (
              <div className="bg-white border border-[#e8eaed] rounded p-6">
                <div className="grid grid-cols-3 gap-4 mb-6 pb-6 border-b border-[#e8eaed]">
                  <div>
                    <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Price</p>
                    <p className="text-[20px] text-[#111827]">${selectedPlan.price}/mo</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">User Limit</p>
                    <p className="text-[20px] text-[#111827]">{selectedPlan.userLimit}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Storage</p>
                    <p className="text-[20px] text-[#111827]">{formatStorageMb(selectedPlan.storageLimit)}</p>
                  </div>
                </div>

                <h3 className="text-[13px] text-[#1f2937] font-medium mb-3">Included Features</h3>
                <div className="flex flex-wrap gap-2 mb-4">
                  {(editMode ? draftFeatures : selectedPlan.features).length === 0 && (
                    <p className="text-[12px] text-[#9ca3af]">No features listed for this plan yet.</p>
                  )}
                  {(editMode ? draftFeatures : selectedPlan.features).map((feature) => {
                    const isEnforced = ENFORCED_FEATURE_IDS.includes(feature);
                    return (
                      <span
                        key={feature}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] ${
                          isEnforced ? "bg-emerald-50 border border-emerald-300 text-emerald-800" : "bg-[#f3f4f6] border border-[#e5e7eb] text-[#374151]"
                        }`}
                      >
                        {isEnforced && <Lock className="w-3 h-3" />}
                        {feature}
                        {editMode && (
                          <button onClick={() => handleRemoveFeature(feature)}>
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>

                {editMode && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newFeature}
                      onChange={(e) => setNewFeature(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleAddFeature()}
                      placeholder="Add a feature identifier…"
                      className="flex-1 px-3 py-2 border border-[#d8dce2] text-[12px] rounded"
                    />
                    <button onClick={handleAddFeature} className="px-3 py-2 bg-[#1e40af] text-white rounded">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-[#9ca3af] mt-4">
                  <Lock className="w-3 h-3 inline mr-1" />
                  = actively enforced by the system for institutions on this plan. Unmarked features are recorded but not yet gated by any real check.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
