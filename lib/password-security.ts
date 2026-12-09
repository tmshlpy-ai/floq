export async function isLeakedPassword(value: string): Promise<boolean> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(value));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
    method: "GET",
    headers: { "Add-Padding": "true" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("PASSWORD_CHECK_UNAVAILABLE");
  const suffix = hash.slice(5);
  const lines = (await response.text()).split(/\r?\n/);
  return lines.some(line => {
    const [candidate, count] = line.trim().split(":");
    return candidate?.toUpperCase() === suffix && Number(count) > 0;
  });
}

export function passwordIsStrong(value: string): boolean {
  return value.length >= 8 && value.length <= 72 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value);
}

export function passwordIsWithinSupabaseLimit(value: string): boolean {
  return new TextEncoder().encode(value).length <= 72;
}
