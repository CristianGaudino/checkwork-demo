import { describe, expect, it } from "vitest";
import { callbackTimes } from "./contact-topics";

describe("callbackTimes", () => {
  const values = (hours: { closes?: string }[]) => callbackTimes(hours).map((o) => o.value);
  it("offers Evening only when some day closes after 6pm", () => {
    expect(values([{ closes: "18:00" }, { closes: "16:00" }, {}])).toEqual(["morning", "afternoon"]);
    expect(values([{ closes: "18:00" }, { closes: "20:00" }])).toEqual(["morning", "afternoon", "evening"]);
  });
});
