import { describe, expect, it } from "vitest";
import { appointmentLabel } from "./appointmentLabel";

const TZ = "America/Bogota";
const now = new Date("2026-12-24T23:30:00-05:00");
const at = (iso: string) => appointmentLabel(new Date(iso), now, TZ);

describe("appointmentLabel", () => {
  it("says today, tomorrow and yesterday by calendar day, not by 24 hours", () => {
    expect(at("2026-12-24T23:45:00-05:00")).toMatchObject({ day: "Hoy", past: false });
    expect(at("2026-12-25T08:00:00-05:00")).toMatchObject({ day: "Mañana", past: false });
    expect(at("2026-12-23T08:00:00-05:00")).toMatchObject({ day: "Ayer", past: true });
  });
  it("names the weekday within the week and the date after it", () => {
    expect(at("2026-12-28T15:00:00-05:00").day).toMatch(/^Lunes/);
    expect(at("2027-01-20T15:00:00-05:00").day).toMatch(/20 de enero de 2027/);
  });
  it("gives the hour in the reader's zone", () => {
    expect(at("2026-12-25T15:00:00-05:00").time).toMatch(/^3:00/);
    expect(appointmentLabel(new Date("2026-12-25T15:00:00-05:00"), now, "America/Mexico_City").time).toMatch(/^2:00/);
  });
});
