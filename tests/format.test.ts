import { describe, expect, it } from "vitest";
import { dateParts, formatEventTime, todayInZone, zonedDateTime } from "@/lib/format";

describe("event time display", () => {
  const at19InHcmc = new Date("2026-12-20T12:00:00Z");

  it("shows day, date, time and zone in the app time zone, in English", () => {
    expect(formatEventTime(at19InHcmc, "en")).toBe("Sun 20 Dec 2026, 19:00 (GMT+7)");
  });

  it("uses Vietnamese conventions in Vietnamese", () => {
    expect(formatEventTime(at19InHcmc, "vi")).toBe("CN, 20/12/2026, 19:00 (GMT+7)");
    // A weekday where Node and Chrome ICU differ ("Th 5" / "Thứ 5"): always the calendar form.
    expect(formatEventTime(new Date("2026-12-24T13:30:00Z"), "vi")).toBe("T5, 24/12/2026, 20:30 (GMT+7)");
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

describe("zonedDateTime", () => {
  it("reads a wall-clock time in the app zone, not the computer's", () => {
    expect(zonedDateTime("2026-12-20", "19:00", "Asia/Ho_Chi_Minh")?.toISOString()).toBe("2026-12-20T12:00:00.000Z");
    expect(zonedDateTime("2026-12-20", "00:30", "Asia/Ho_Chi_Minh")?.toISOString()).toBe("2026-12-19T17:30:00.000Z");
  });

  it("handles zones with daylight saving", () => {
    expect(zonedDateTime("2026-07-01", "09:00", "Europe/Berlin")?.toISOString()).toBe("2026-07-01T07:00:00.000Z");
    expect(zonedDateTime("2026-01-15", "09:00", "Europe/Berlin")?.toISOString()).toBe("2026-01-15T08:00:00.000Z");
  });

  it("rejects malformed input", () => {
    expect(zonedDateTime("20-12-2026", "19:00")).toBeNull();
    expect(zonedDateTime("2026-12-20", "7pm")).toBeNull();
  });

  it("gives today's date in the app zone", () => {
    // 18:30 UTC on 19 Dec is already 01:30 on 20 Dec in Ho Chi Minh City.
    expect(todayInZone(new Date("2026-12-19T18:30:00Z"), "Asia/Ho_Chi_Minh")).toBe("2026-12-20");
  });
});
