import { describe, expect, it } from "vitest";
import { dateParts, formatEventTime } from "@/lib/format";

describe("event time display", () => {
  const at19InHcmc = new Date("2026-12-20T12:00:00Z");

  it("shows day, date, time and zone in the app time zone, in English", () => {
    expect(formatEventTime(at19InHcmc, "en")).toBe("Sun 20 Dec 2026, 19:00 (GMT+7)");
  });

  it("uses Vietnamese conventions in Vietnamese", () => {
    expect(formatEventTime(at19InHcmc, "vi")).toBe("CN, 20/12/2026, 19:00 (GMT+7)");
  });

  it("splits the time into calendar-tile parts in both languages", () => {
    expect(dateParts(at19InHcmc, "en")).toEqual({
      day: "20",
      month: "Dec",
      weekday: "Sun",
      time: "19:00",
      zone: "GMT+7",
    });
    expect(dateParts(at19InHcmc, "vi")).toEqual({
      day: "20",
      month: "Thg 12",
      weekday: "CN",
      time: "19:00",
      zone: "GMT+7",
    });
  });
});
