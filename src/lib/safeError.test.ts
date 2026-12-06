import { describe, expect, it } from "vitest";
import { safeMessage } from "./safeError";

describe("safeMessage", () => {
  it("lets our own Spanish messages through", () => {
    expect(safeMessage(new Error("Ya tienes el máximo de 10 archivos."), "x")).toBe("Ya tienes el máximo de 10 archivos.");
    expect(safeMessage(new Error("(#131030) Recipient phone number not in allowed list"), "x")).toBe("(#131030) Recipient phone number not in allowed list");
  });
  it("hides database, stack and token text", () => {
    expect(safeMessage(new Error("\nInvalid `prisma.user.create()` invocation in /app/src/lib/x.ts:5"), "fallo")).toBe("fallo");
    expect(safeMessage(new Error("Unique constraint failed on the fields: (`email`)"), "fallo")).toBe("fallo");
    expect(safeMessage(new Error("connect ECONNREFUSED 10.0.0.1:5432"), "fallo")).toBe("fallo");
    expect(safeMessage(new Error("Token EAAGm0PX4ZCpsBAKkQXyZBzF3o9wq1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z"), "fallo")).toBe("fallo");
    expect(safeMessage(new Error("a".repeat(400)), "fallo")).toBe("fallo");
  });
  it("uses the fallback for things that are not errors", () => {
    expect(safeMessage("boom", "fallo")).toBe("fallo");
    expect(safeMessage(new Error("   "), "fallo")).toBe("fallo");
  });
});
