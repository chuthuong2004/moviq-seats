import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import vi from "../messages/vi.json";
import { localeFromAcceptLanguage, resolveLocale } from "@/i18n/config";
import type { ErrorKey } from "@/lib/validation";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("translations", () => {
  it("has the same keys in English and Vietnamese, so no screen shows a missing key", () => {
    expect(keys(vi).sort()).toEqual(keys(en).sort());
  });

  it("has a message for every validation error the schemas can produce", () => {
    const errorKeys: ErrorKey[] = [
      "titleRequired",
      "titleTooLong",
      "invalidChar",
      "startsAtRequired",
      "startsAtPast",
      "capacityNumber",
      "capacityWhole",
      "capacityMin",
      "capacityMax",
      "nameRequired",
      "nameTooLong",
      "emailInvalid",
      "emailTooLong",
    ];
    for (const key of errorKeys) {
      expect(en.errors).toHaveProperty(key);
      expect(vi.errors).toHaveProperty(key);
    }
  });

  it("picks the browser's preferred supported language", () => {
    expect(localeFromAcceptLanguage("vi-VN,vi;q=0.9,en;q=0.8")).toBe("vi");
    expect(localeFromAcceptLanguage("fr-FR,en;q=0.5,vi;q=0.4")).toBe("en");
    expect(localeFromAcceptLanguage("ja,fr")).toBeNull();
    expect(localeFromAcceptLanguage(null)).toBeNull();
  });
});

describe("choosing the language", () => {
  const never = async (): Promise<never> => {
    throw new Error("must not read the request");
  };

  it("uses an explicit locale from the caller without reading the visitor's cookie", async () => {
    // Regression: the promotion email went out in the canceller's language because the
    // request config ignored the locale that getTranslations({ locale }) passed in.
    await expect(resolveLocale("vi", never, never)).resolves.toBe("vi");
    await expect(resolveLocale("en", never, never)).resolves.toBe("en");
  });

  it("falls back to the cookie, then the browser language, then English", async () => {
    await expect(resolveLocale(undefined, async () => "vi", never)).resolves.toBe("vi");
    await expect(
      resolveLocale(
        undefined,
        async () => "xx",
        async () => "vi-VN,vi;q=0.9",
      ),
    ).resolves.toBe("vi");
    await expect(
      resolveLocale(
        undefined,
        async () => undefined,
        async () => null,
      ),
    ).resolves.toBe("en");
  });
});
