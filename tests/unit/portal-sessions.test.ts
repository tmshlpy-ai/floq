import { describe,expect,it } from "vitest";
import { portalAuthStorageKeys } from "../../lib/supabase";

describe("isolated FLOQ portal sessions",()=>{
 it("uses a different persistent auth storage key for each portal",()=>{
  const keys=Object.values(portalAuthStorageKeys);
  expect(keys).toEqual(["floq-student-auth-v1","floq-teacher-auth-v1","floq-admin-auth-v1","floq-parent-auth-v1","floq-recovery-auth-v1"]);
  expect(new Set(keys).size).toBe(4);
 });
});
