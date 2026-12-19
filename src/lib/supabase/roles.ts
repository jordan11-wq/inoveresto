import type { StaffRole } from "@/lib/domain/types";

export const ROLE_HOME: Record<StaffRole, string> = {
  owner: "/gerant",
  manager: "/gerant",
  waiter: "/serveur",
  kitchen: "/cuisine",
  cashier: "/caisse",
};

export function getAllowedRolesForPath(pathname: string): StaffRole[] | null {
  if (pathname.startsWith("/gerant")) return ["owner", "manager"];
  if (pathname.startsWith("/serveur")) return ["waiter", "manager", "owner"];
  if (pathname.startsWith("/cuisine")) return ["kitchen", "manager", "owner"];
  if (pathname.startsWith("/caisse")) return ["cashier", "manager", "owner"];
  return null;
}

export function canRoleAccessPath(role: StaffRole, pathname: string): boolean {
  const allowed = getAllowedRolesForPath(pathname);
  if (!allowed) return true;
  return allowed.includes(role);
}
