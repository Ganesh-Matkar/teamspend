import { describe, expect, it } from "vitest";
import { PERMISSIONS, can } from "../src/lib/roles.js";

describe("permission table", () => {
  it("gives admins every permission", () => {
    for (const p of Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]) expect(can("admin", p)).toBe(true);
  });
  it("keeps members to creating and reading their own data", () => {
    expect(can("member", "expenses:create")).toBe(true);
    expect(can("member", "expenses:review")).toBe(false);
    expect(can("member", "expenses:read:all")).toBe(false);
    expect(can("member", "members:manage")).toBe(false);
  });
  it("lets managers review but not manage the workspace", () => {
    expect(can("manager", "expenses:review")).toBe(true);
    expect(can("manager", "members:manage")).toBe(false);
    expect(can("manager", "workspace:delete")).toBe(false);
  });
});
