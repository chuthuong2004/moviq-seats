import { describe, expect, it } from "vitest";
import { createEventSchema, signUpSchema } from "@/lib/validation";

const future = new Date(Date.now() + 86_400_000);

describe("create event input", () => {
  it("keeps the exact instant the organizer picked, whatever their time zone", () => {
    // 19:00 in Ho Chi Minh City (UTC+7), as the browser sends it.
    const startsAt = `${future.toISOString().slice(0, 10)}T19:00:00+07:00`;
    const parsed = createEventSchema.parse({ title: "Talk", startsAt, capacity: "10" });
    expect(parsed.startsAt.toISOString()).toBe(`${future.toISOString().slice(0, 10)}T12:00:00.000Z`);
  });

  it.each([
    ["0", "Capacity must be at least 1"],
    ["-3", "Capacity must be at least 1"],
    ["2.5", "Capacity must be a whole number"],
    ["abc", "Capacity must be a number"],
    ["10001", "Capacity can be at most 10000"],
  ])("rejects capacity %s", (capacity, message) => {
    const result = createEventSchema.safeParse({ title: "Talk", startsAt: future.toISOString(), capacity });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(message);
  });

  it("rejects events in the past and dates without a time zone", () => {
    const past = createEventSchema.safeParse({ title: "Talk", startsAt: "2020-01-01T10:00:00Z", capacity: 5 });
    expect(past.error?.issues[0].message).toBe("The event must start in the future");
    const noZone = createEventSchema.safeParse({ title: "Talk", startsAt: "2030-01-01T10:00", capacity: 5 });
    expect(noZone.success).toBe(false);
  });
});

describe("sign-up input", () => {
  it("trims the name and email and rejects a bad email", () => {
    expect(signUpSchema.parse({ name: "  Ann ", email: " ann@example.com " })).toEqual({
      name: "Ann",
      email: "ann@example.com",
    });
    expect(signUpSchema.safeParse({ name: "Ann", email: "not-an-email" }).success).toBe(false);
    expect(signUpSchema.safeParse({ name: "   ", email: "ann@example.com" }).success).toBe(false);
  });
});
