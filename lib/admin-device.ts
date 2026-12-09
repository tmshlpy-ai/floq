import type { SupabaseClient } from "@supabase/supabase-js";

const DEVICE_STORAGE_KEY = "floq_owner_admin_device_v1";

export function getOwnerAdminDeviceToken(): string {
  if (typeof window === "undefined" || !window.crypto?.getRandomValues) {
    throw new Error("لا يتوفر تخزين آمن لمعرّف الجهاز في هذا المتصفح.");
  }

  let token = window.localStorage.getItem(DEVICE_STORAGE_KEY);
  if (!token) {
    const bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    token = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
    window.localStorage.setItem(DEVICE_STORAGE_KEY, token);
  }
  return token;
}

export async function verifyOwnerAdminDevice(client: SupabaseClient): Promise<{ ok: boolean; error: string | null }> {
  try {
    const { error } = await client.rpc("verify_admin_device", {
      p_device_token: getOwnerAdminDeviceToken(),
      p_device_label: typeof navigator === "undefined" ? "متصفح غير معروف" : navigator.userAgent,
    });
    return { ok: !error, error: error?.message ?? null };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "تعذر التحقق من الجهاز." };
  }
}
