import { describe, expect, it } from "vitest";
import { isValidEmail, normalizePhone, validateColombianMobile } from "./phone";

describe("normalizePhone", () => {
  it("keeps a full international number as bare digits", () => {
    expect(normalizePhone("+57 300 123 4567")).toBe("573001234567");
    expect(normalizePhone("573001234567")).toBe("573001234567");
    expect(normalizePhone("0057 300-123-4567")).toBe("573001234567");
  });

  it("adds the default country code to a national number", () => {
    expect(normalizePhone("300 123 4567")).toBe("573001234567");
    expect(normalizePhone("(300) 123-4567", "52")).toBe("523001234567");
  });

  it("rejects values that can't be a phone", () => {
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
    expect(normalizePhone("+1234")).toBeNull();
    expect(normalizePhone("+1234567890123456")).toBeNull();
  });
});

describe("isValidEmail", () => {
  it("accepts normal addresses and rejects junk", () => {
    expect(isValidEmail("ana@empresa.co")).toBe(true);
    expect(isValidEmail("ana@empresa")).toBe(false);
    expect(isValidEmail("ana empresa.co")).toBe(false);
  });
});

describe("validateColombianMobile", () => {
  it("accepts a Colombian mobile with its country code in any shape", () => {
    for (const raw of ["+57 300 123 4567", "573001234567", "0057 300-123-4567", " +57(300)1234567 "]) {
      expect(validateColombianMobile(raw)).toEqual({ ok: true, phone: "573001234567" });
    }
  });

  it("asks for the country code instead of guessing it", () => {
    expect(validateColombianMobile("300 123 4567")).toEqual({ ok: false, reason: "Falta el indicativo +57" });
    expect(validateColombianMobile("3001234567")).toEqual({ ok: false, reason: "Falta el indicativo +57" });
  });

  it("refuses other countries, landlines and wrong lengths", () => {
    expect(validateColombianMobile("+1 305 123 4567")).toEqual({ ok: false, reason: "No es de Colombia (+57)" });
    expect(validateColombianMobile("+52 55 1234 5678")).toEqual({ ok: false, reason: "No es de Colombia (+57)" });
    expect(validateColombianMobile("+57 601 234 5678")).toEqual({ ok: false, reason: "No es un celular (WhatsApp)" });
    expect(validateColombianMobile("+57 300 123 456")).toMatchObject({ ok: false });
    expect(validateColombianMobile("+57 300 123 45678")).toMatchObject({ ok: false });
  });

  it("explains empty and tiny values", () => {
    expect(validateColombianMobile("")).toEqual({ ok: false, reason: "Sin teléfono" });
    expect(validateColombianMobile("123")).toEqual({ ok: false, reason: "Teléfono incompleto" });
  });
});
