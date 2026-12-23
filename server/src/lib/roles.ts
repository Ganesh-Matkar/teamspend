export const ROLES = ["admin", "manager", "member"] as const;
export type Role = (typeof ROLES)[number];

/**
 * Permissions are granted per workspace role. Keeping them in one table makes the
 * access rules easy to audit and to test.
 */
export const PERMISSIONS = {
  "workspace:update": ["admin"],
  "workspace:delete": ["admin"],
  "members:read": ["admin", "manager", "member"],
  "members:manage": ["admin"],
  "expenses:create": ["admin", "manager", "member"],
  "expenses:read:all": ["admin", "manager"],
  "expenses:review": ["admin", "manager"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}
