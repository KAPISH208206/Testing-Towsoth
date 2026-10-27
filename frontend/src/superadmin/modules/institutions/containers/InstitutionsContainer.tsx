import { InstitutionsView } from "../components/InstitutionsView";
import { useInstitutionsManagement } from "../hooks/useInstitutionsManagement";
import { AddInstitutionWizard } from "../../../components/AddInstitutionWizard";
import { Plus } from "lucide-react";

export function InstitutionsContainer() {
  const viewModel = useInstitutionsManagement();
  const currentInstitution = viewModel.currentInstitution;

  if (viewModel.institutions.length === 0) {
    return (
      <div className="flex-1 overflow-hidden bg-[#f5f6f8] flex flex-col">
        <div className="p-6 border-b border-[#e8eaed] bg-white flex items-center justify-between">
          <div>
            <h1 className="text-[#1f2937]">Institution Management</h1>
            <p className="text-[13px] text-[#6b7280] mt-1">Create and manage institutions on the platform.</p>
          </div>
          <button
            onClick={() => viewModel.setShowAddWizard(true)}
            className="px-3 py-2 bg-[#1e40af] rounded text-[12px] text-white hover:bg-[#1e3a8a] transition-colors font-medium flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
             Add Institution
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="text-[13px] text-[#6b7280]">No institutions are available.</div>
            <div className="text-[12px] text-[#9ca3af] mt-1">Use Add Institution to create the first one.</div>
          </div>
        </div>
        <AddInstitutionWizard isOpen={viewModel.showAddWizard} onClose={() => viewModel.setShowAddWizard(false)} />
      </div>
    );
  }

  if (!currentInstitution) {
    return (
      <div className="flex-1 overflow-hidden bg-[#f5f6f8] flex items-center justify-center">
        <div className="text-[13px] text-[#6b7280]">Loading institution data...</div>
      </div>
    );
  }

  return <InstitutionsView {...viewModel} currentInstitution={currentInstitution} />;
}
