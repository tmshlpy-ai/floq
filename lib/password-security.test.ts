import { afterEach, describe, expect, it, vi } from "vitest";
import { isLeakedPassword, passwordIsStrong } from "./password-security";

afterEach(() => vi.unstubAllGlobals());

describe("FLOQ password security", () => {
  it("rejects a password found in the Pwned Passwords range response", async () => {
    const leakedHashSuffix = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";
    const fetchMock = vi.fn().mockResolvedValue(new Response(`${leakedHashSuffix}:500\r\nFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:0\r\n`, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(isLeakedPassword("password")).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.pwnedpasswords.com/range/5BAA6");
    expect(fetchMock.mock.calls[0][1].headers["Add-Padding"]).toBe("true");
  });

  it("accepts a password absent from the range response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:0\r\n", { status: 200 })));
    await expect(isLeakedPassword("unique-example-2026!")).resolves.toBe(false);
  });

  it("fails closed when the privacy-preserving range check is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503 })));
    await expect(isLeakedPassword("UniqueExample!2026")).rejects.toThrow("PASSWORD_CHECK_UNAVAILABLE");
  });

  it("requires length, mixed case, a number, and a symbol", () => {
    expect(passwordIsStrong("UniqueExample!2026")).toBe(true);
    expect(passwordIsStrong("password")).toBe(false);
  });
});
