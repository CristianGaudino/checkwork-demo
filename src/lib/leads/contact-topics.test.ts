import { describe, expect, it } from "vitest";
import { callbackTimes, nctDueOk, nctLabel, nctOptions, readable } from "./contact-topics";

describe("callbackTimes", () => {
  const values = (hours: { closes?: string }[]) => callbackTimes(hours).map((o) => o.value);
  it("offers Evening only when some day closes after 6pm", () => {
    expect(values([{ closes: "18:00" }, { closes: "16:00" }, {}])).toEqual(["morning", "afternoon"]);
    expect(values([{ closes: "18:00" }, { closes: "20:00" }])).toEqual(["morning", "afternoon", "evening"]);
  });
});

describe("the NCT due answer (#306)", () => {
  const now = Date.UTC(2026, 11, 31, 23, 30); // 31 Dec 2026, 23:30 in Dublin: still December
  it("offers the three words, then this month and the 23 after it, in Irish time", () => {
    const o = nctOptions(now);
    expect(o.slice(0, 4).map((x) => x.label)).toEqual(["Not sure", "No NCT yet", "Expired", "Dec 2026"]);
    expect(o).toHaveLength(27);
    expect(o.at(-1)).toEqual({ value: "2028-11", label: "Nov 2028" });
  });
  it("the server takes a word, or a month from last month to 25 months ahead", () => {
    for (const v of ["unsure", "none", "expired", "2026-11", "2026-12", "2029-01"]) expect(nctDueOk(v, now), v).toBe(true);
    for (const v of ["2026-10", "2029-02", "2027-13", "2027-00", "2027-3", "March", ""]) expect(nctDueOk(v, now), v).toBe(false);
  });
  it("reads as Mar 2027, or the word", () => {
    expect(nctLabel("2027-03")).toBe("Mar 2027");
    expect(readable("nctDue", "none")).toBe("No NCT yet");
    expect(readable("owners", "4")).toBe("4 or more");
  });
});
