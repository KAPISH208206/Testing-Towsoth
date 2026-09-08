import { Shield, Users } from "lucide-react";
import { PanelHeader } from "../../../components/shared/PanelHeader";
import type { RoleDefinition } from "../hooks/useRolesPermissions";

interface RolesPermissionsViewProps {
  roles: RoleDefinition[];
  selectedRole: RoleDefinition;
  setSelectedRoleId: (id: string) => void;
  userCountByRole: Map<string, number>;
}

export function RolesPermissionsView({ roles, selectedRole, setSelectedRoleId, userCountByRole }: RolesPermissionsViewProps) {
  return (
    <div className="flex-1 overflow-hidden bg-[#f5f6f8] flex">
      <div className="w-72 border-r border-[#d8dce2] flex flex-col bg-white">
        <div className="p-4 border-b border-[#e8eaed]">
          <h2 className="text-[#1f2937] mb-1">Roles</h2>
          <p className="text-[12px] text-[#6b7280]">The real roles this platform has</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          {roles.map((role) => (
            <button
              key={role.id}
              onClick={() => setSelectedRoleId(role.id)}
              className={`w-full p-4 border-b border-[#e8eaed] text-left hover:bg-[#f5f6f8] transition-colors ${
                selectedRole.id === role.id ? "bg-[#f5f6f8] border-l-2 border-[#1e40af]" : ""
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-[13px] text-[#1f2937] font-medium">{role.name}</h3>
              </div>
              <div className="text-[12px] text-[#6b7280]">{(userCountByRole.get(role.id) || 0).toLocaleString()} real users</div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <PanelHeader
          title={`${selectedRole.name} — What This Role Can Do`}
          description="Real, fixed capabilities enforced by this app's backend — not a configurable permission matrix"
        />

        <div className="flex-1 overflow-auto bg-[#f5f6f8]">
          <div className="p-6">
            <div className="bg-white border border-[#e8eaed] rounded p-6 mb-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-[#eff6ff] rounded flex items-center justify-center flex-shrink-0">
                  <Shield className="w-6 h-6 text-[#1e40af]" />
                </div>
                <div>
                  <h3 className="text-[15px] text-[#111827] mb-2">{selectedRole.name}</h3>
                  <p className="text-[13px] text-[#374151]">{selectedRole.description}</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#e8eaed] rounded p-6 mb-6">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-[#374151]" />
                <h3 className="text-[13px] text-[#1f2937] font-medium">Real Users in This Role</h3>
              </div>
              <p className="text-[32px] text-[#111827] leading-none mt-2">
                {(userCountByRole.get(selectedRole.id) || 0).toLocaleString()}
              </p>
            </div>

            <div className="bg-[#fef3c7] border border-[#fcd34d] p-4">
              <p className="text-[13px] text-[#92400e]">
                Custom, per-role permission editing isn't built yet — every user in a role currently has exactly
                the same access, enforced by fixed backend rules (not a database-configurable matrix). What's
                shown above reflects what each role's real code actually allows.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
