import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { safeRedirect, validateRedirect } from "@/lib/safe-redirect";

const ORIGINAL_DEFAULT = process.env.POST_LOGIN_DEFAULT_REDIRECT;

beforeEach(() => {
  process.env.POST_LOGIN_DEFAULT_REDIRECT = "https://www.sdfwa.org";
});

afterEach(() => {
  if (ORIGINAL_DEFAULT === undefined) {
    delete process.env.POST_LOGIN_DEFAULT_REDIRECT;
  } else {
    process.env.POST_LOGIN_DEFAULT_REDIRECT = ORIGINAL_DEFAULT;
  }
});

describe("safeRedirect", () => {
  test("falls back to default when raw is missing", () => {
    expect(safeRedirect(undefined)).toBe("https://www.sdfwa.org");
    expect(safeRedirect(null)).toBe("https://www.sdfwa.org");
    expect(safeRedirect("")).toBe("https://www.sdfwa.org");
  });

  test("allows a same-origin relative path", () => {
    expect(safeRedirect("/dashboard")).toBe("/dashboard");
    expect(safeRedirect("/a/b/c?x=1")).toBe("/a/b/c?x=1");
  });

  test("rejects protocol-relative URLs (// bypass)", () => {
    expect(safeRedirect("//evil.example/path")).toBe("https://www.sdfwa.org");
  });

  test("allows sdfwa.org and any subdomain", () => {
    expect(safeRedirect("https://www.sdfwa.org/members")).toBe(
      "https://www.sdfwa.org/members",
    );
    expect(safeRedirect("https://diw.sdfwa.org/register")).toBe(
      "https://diw.sdfwa.org/register",
    );
    expect(safeRedirect("https://sdfwa.org/")).toBe("https://sdfwa.org/");
  });

  test("allows localhost for dev", () => {
    expect(safeRedirect("http://localhost:3000/x")).toBe(
      "http://localhost:3000/x",
    );
    expect(safeRedirect("http://127.0.0.1:3001/")).toBe("http://127.0.0.1:3001/");
  });

  test("rejects off-domain URLs", () => {
    expect(safeRedirect("https://evil.example/login")).toBe(
      "https://www.sdfwa.org",
    );
    expect(safeRedirect("https://sdfwa.org.evil.example/")).toBe(
      "https://www.sdfwa.org",
    );
  });

  test("rejects non-http(s) schemes", () => {
    expect(safeRedirect("javascript:alert(1)")).toBe("https://www.sdfwa.org");
    expect(safeRedirect("data:text/html,<script>alert(1)</script>")).toBe(
      "https://www.sdfwa.org",
    );
  });

  test("rejects garbage", () => {
    expect(safeRedirect("not a url")).toBe("https://www.sdfwa.org");
  });

  test("rejects backslash and control-character host escapes", () => {
    // Each of these would land on evil.example once a browser / new URL()
    // resolves it against the auth origin.
    expect(safeRedirect("/\\evil.example")).toBe("https://www.sdfwa.org");
    expect(safeRedirect("/\\/evil.example")).toBe("https://www.sdfwa.org");
    expect(safeRedirect("/\t/evil.example")).toBe("https://www.sdfwa.org");
    expect(safeRedirect("/\n/evil.example")).toBe("https://www.sdfwa.org");
    expect(safeRedirect("https://www.sdfwa.org\\@evil.example/")).toBe(
      "https://www.sdfwa.org",
    );
  });

  test("rejects credentials in absolute URLs", () => {
    expect(safeRedirect("https://user:pw@diw.sdfwa.org/")).toBe(
      "https://www.sdfwa.org",
    );
  });

  test("normalizes relative paths without changing their meaning", () => {
    expect(safeRedirect("/a/../b?x=1#h")).toBe("/b?x=1#h");
  });
});

describe("validateRedirect", () => {
  test("returns null (no fallback) for missing or unsafe targets", () => {
    expect(validateRedirect(undefined)).toBeNull();
    expect(validateRedirect("")).toBeNull();
    expect(validateRedirect("https://evil.example/")).toBeNull();
    expect(validateRedirect("//evil.example")).toBeNull();
    expect(validateRedirect("/\\evil.example")).toBeNull();
  });

  test("returns safe targets unchanged", () => {
    expect(validateRedirect("https://volunteer.sdfwa.org/shifts?x=1")).toBe(
      "https://volunteer.sdfwa.org/shifts?x=1",
    );
    expect(validateRedirect("/whoami")).toBe("/whoami");
  });
});
