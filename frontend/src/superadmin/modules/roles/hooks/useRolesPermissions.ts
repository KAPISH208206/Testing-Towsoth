import { useMemo, useState } from "react";
import { useApp } from "../../../contexts/AppContext";

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
}

// The four real roles this app actually has (see backend userRole
// values throughout: student/faculty/admin/super_admin). Descriptions
// reflect what each role's real, hardcoded middleware (requireStudent/
// requireFaculty/requireAdmin) actually allows — not a configurable
// permission matrix, because no such system exists in this backend.
export const ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    id: "super_admin",
    name: "Super Admin",
    description: "Full platform access: manages institutions, plans, platform-wide users, and security settings across every institution.",
  },
  {
    id: "admin",
    name: "Institution Admin",
    description: "Manages one institution: students, faculty, staff, academic structure, and institution-level analytics. Cannot see other institutions' data.",
  },
  {
    id: "faculty",
    name: "Faculty",
    description: "Manages their own assigned subjects and batches: attendance, assessments, grading, and messaging with their own students.",
  },
  {
    id: "student",
    name: "Student",
    description: "Views their own academic progress, takes tests, messages their own teachers, and participates in community features.",
  },
];

export function useRolesPermissions() {
  const { users } = useApp();
  const [selectedRoleId, setSelectedRoleId] = useState(ROLE_DEFINITIONS[0].id);

  const selectedRole = useMemo(
    () => ROLE_DEFINITIONS.find((r) => r.id === selectedRoleId) ?? ROLE_DEFINITIONS[0],
    [selectedRoleId]
  );

  // Real user counts per role, from the same real platform-wide users
  // list already used by the Users section.
  const userCountByRole = useMemo(() => {
    const counts = new Map<string, number>();
    for (const u of users) counts.set(u.role, (counts.get(u.role) || 0) + 1);
    return counts;
  }, [users]);

  return {
    roles: ROLE_DEFINITIONS,
    selectedRole,
    setSelectedRoleId,
    userCountByRole,
  };
}
