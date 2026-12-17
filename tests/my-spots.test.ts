import { describe, expect, it } from "vitest";
import { addMySpot, parseMySpots } from "@/lib/my-spots";

const A = "0035e51f-0259-4f1c-8217-5c60bef00806";
const B = "d973fad6-1808-463e-9257-75c476b0d3f4";

describe("remembering my spots on this device", () => {
  it("keeps one token per event, newest first", () => {
    let value = addMySpot(undefined, A, "tokA1");
    value = addMySpot(value, B, "tokB");
    value = addMySpot(value, A, "tokA2"); // signed up again after cancelling
    expect([...parseMySpots(value)]).toEqual([
      [A, "tokA2"],
      [B, "tokB"],
    ]);
  });

  it("ignores anything that is not an event id and a token", () => {
    expect(parseMySpots(`junk~${A}.ok_token~${B}.bad token~not-a-uuid.x`).size).toBe(1);
    expect(parseMySpots(undefined).size).toBe(0);
  });

  it("keeps at most 20 events", () => {
    let value: string | undefined;
    for (let i = 0; i < 25; i++)
      value = addMySpot(value, `00000000-0000-0000-0000-${String(i).padStart(12, "0")}`, `t${i}`);
    expect(parseMySpots(value).size).toBe(20);
  });
});
