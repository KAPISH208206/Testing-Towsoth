import { Suspense, useState } from "react";
import { AppProvider } from "./contexts/AppContext";
import { SectionErrorBoundary } from "./components/SectionErrorBoundary";
import { ToastContainer } from "./components/Toast";
import { TopBar } from "./components/TopBar";
import { IssuedCredentialsDialog } from "./components/IssuedCredentialsDialog";
import { Sidebar } from "./components/Sidebar";
import { SECTION_COMPONENTS } from "./navigation/sectionComponents";
import type { AppSectionId } from "./types/navigation";

const SECTION_LABELS: Record<AppSectionId, string> = {
  dashboard: "Dashboard",
  institutions: "Institutions",
  plans: "Plans",
  roles: "Roles",
  users: "Users",
  "ai-control": "AI Control",
  compliance: "Compliance",
  billing: "Billing",
  security: "Security",
  analytics: "Analytics",
  config: "System Configuration",
  governance: "Governance",
  logs: "System Logs",
  emergency: "Emergency Controls",
};

function AppContent() {
  const [activeSection, setActiveSection] = useState<AppSectionId>("dashboard");
  const ActiveSectionComponent = SECTION_COMPONENTS[activeSection];

  return (
    <div className="size-full flex flex-col bg-[#f5f6f8]">
      <TopBar onNavigate={setActiveSection} />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar activeSection={activeSection} onSectionChange={setActiveSection} />
        <SectionErrorBoundary key={activeSection} sectionName={SECTION_LABELS[activeSection]}>
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center bg-[#f5f6f8]">
                <div className="text-[13px] text-[#6b7280]">Loading section...</div>
              </div>
            }
          >
            <ActiveSectionComponent />
          </Suspense>
        </SectionErrorBoundary>
      </div>
      <ToastContainer />
      <IssuedCredentialsDialog />
    </div>
  );
}

/**
 * SuperAdminApp — mounted at /super-admin/* by the unified root router.
 * Auth/session is handled once at the root level; this component
 * receives no auth props and renders only super-admin content,
 * wrapped in [data-app="superadmin"] for CSS isolation.
 *
 * Navigation within is internal section-key based (no nested
 * react-router routes), so no path-prefix concerns.
 */
export default function SuperAdminApp() {
  return (
    <div data-app="superadmin" className="h-full w-full">
      <AppProvider>
        <AppContent />
      </AppProvider>
    </div>
  );
}
