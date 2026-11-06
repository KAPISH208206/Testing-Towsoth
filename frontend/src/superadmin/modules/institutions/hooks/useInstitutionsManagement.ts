import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../../contexts/AppContext";
import { INSTITUTION_FEATURES, filterInstitutions } from "../services/institutionsService";
import type { InstitutionsTab, InstitutionsTabId } from "../types";
import { useEscapeKey } from "../../../hooks/useEscapeKey";

const TABS: InstitutionsTab[] = [
  { id: "overview", label: "Overview" },
  { id: "billing", label: "Plan & Billing" },
  { id: "features", label: "Feature Access" },
  { id: "structure", label: "Structure" },
  { id: "users", label: "Users" },
  { id: "logs", label: "Activity Logs" },
];

export function useInstitutionsManagement() {
  const {
    institutions,
    plans,
    suspendInstitution,
    resumeInstitution,
    archiveInstitution,
    changeInstitutionPlan,
    toggleInstitutionFeature,
    resendInstitutionInvitation,
    resetInstitutionActivation,
    replacePrimaryAdmin,
  } = useApp();

  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string | null>(institutions[0]?.id ?? null);
  const [activeTab, setActiveTab] = useState<InstitutionsTabId>("overview");
  const [searchTerm, setSearchTerm] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showPlanChangeModal, setShowPlanChangeModal] = useState(false);
  useEscapeKey(showPlanChangeModal, () => setShowPlanChangeModal(false));
  const [showAddWizard, setShowAddWizard] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  useEffect(() => {
    if (institutions.length === 0) {
      setSelectedInstitutionId(null);
      return;
    }

    const selectedExists = selectedInstitutionId !== null && institutions.some((institution) => institution.id === selectedInstitutionId);
    if (!selectedExists) {
      setSelectedInstitutionId(institutions[0].id);
    }
  }, [institutions, selectedInstitutionId]);

  const filteredInstitutions = useMemo(() => {
    return filterInstitutions(institutions, searchTerm, planFilter);
  }, [institutions, planFilter, searchTerm]);

  const currentInstitution = useMemo(() => {
    if (selectedInstitutionId === null) {
      return null;
    }

    return institutions.find((institution) => institution.id === selectedInstitutionId) ?? institutions[0] ?? null;
  }, [institutions, selectedInstitutionId]);

  const handleSuspend = async () => {
    if (!currentInstitution) return;
    await suspendInstitution(currentInstitution.id, "Suspended by Super Admin");
  };

  const handleResume = async () => {
    if (!currentInstitution) return;
    await resumeInstitution(currentInstitution.id);
  };

  const handleArchive = async () => {
    if (!currentInstitution) return;
    await archiveInstitution(currentInstitution.id);
  };

  const handlePlanChange = async () => {
    if (!currentInstitution || !selectedPlanId) return;

    await changeInstitutionPlan(currentInstitution.id, selectedPlanId);
    setSelectedPlanId(null);
  };

  const handleFeatureToggle = async (feature: string) => {
    if (!currentInstitution) return;
    await toggleInstitutionFeature(currentInstitution.id, feature);
  };

  return {
    plans,
    institutions,
    filteredInstitutions,
    currentInstitution,
    activeTab,
    searchTerm,
    planFilter,
    selectedPlanId,
    showSuspendModal,
    showResumeModal,
    showArchiveModal,
    showPlanChangeModal,
    showAddWizard,
    tabs: TABS,
    allFeatures: INSTITUTION_FEATURES,
    setSelectedInstitutionId,
    setActiveTab,
    setSearchTerm,
    setPlanFilter,
    setShowSuspendModal,
    setShowResumeModal,
    setShowArchiveModal,
    setShowPlanChangeModal,
    setShowAddWizard,
    setSelectedPlanId,
    handleSuspend,
    handleResume,
    handleArchive,
    handlePlanChange,
    handleFeatureToggle,
    handleResendInvitation: () => currentInstitution ? resendInstitutionInvitation(currentInstitution.id) : Promise.resolve(),
    handleResetActivation: () => currentInstitution ? resetInstitutionActivation(currentInstitution.id) : Promise.resolve(),
    handleReplaceAdmin: (name: string, email: string) => currentInstitution ? replacePrimaryAdmin(currentInstitution.id, name, email) : Promise.resolve(),
  };
}
