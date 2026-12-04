import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftOf, readDraft, readDraftStep, saveDraft } from "./draft";
import { TRADE_IN_STEPS } from "@/components/leads/TradeInFields";
import { resumeStep } from "@/components/leads/useSteps";

let data: Map<string, string>;
beforeEach(() => {
  data = new Map();
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

describe("lead form drafts", () => {
  it("never keeps the contact details or the consent, nor blanks or what the page filled in", () => {
    expect(draftOf({ name: "Ann", phone: "087", email: "a@b.ie", consent: "yes", message: "Hi", model: " ", make: "Audi", alertKind: "price-drop" }, { alertKind: "price-drop" })).toEqual({ message: "Hi", make: "Audi" });
  });

  it("round-trips, and a sent form (back to its prefill) removes the draft", () => {
    saveDraft("k", { message: "A red one", email: "a@b.ie" });
    expect(readDraft("k")).toEqual({ message: "A red one" });
    saveDraft("k", { alertKind: "x" }, { alertKind: "x" });
    expect(data.has("k")).toBe(false);
  });

  it("what was typed wins over the same prefill, and gives way when the page fills that field differently", () => {
    saveDraft("k", { make: "Audi", message: "Low miles" }, { make: "Volkswagen" });
    expect(readDraft("k", { make: "Volkswagen" })).toEqual({ make: "Audi", message: "Low miles" });
    expect(readDraft("k", { make: "BMW" })).toEqual({ message: "Low miles" });
    expect(readDraft("k")).toEqual({ message: "Low miles" });
  });

  it("starts empty on anything it did not write", () => {
    data.set("k", "not json");
    expect(readDraft("k")).toEqual({});
    data.set("k", JSON.stringify({ message: "old shape" }));
    expect(readDraft("k")).toEqual({});
    data.set("k", JSON.stringify({ for: [], values: { message: 5, email: "a@b.ie", model: "Golf" } }));
    expect(readDraft("k")).toEqual({ model: "Golf" });
  });

  it("keeps the step the form was on, and none once the form is sent or the draft is not ours (#292)", () => {
    saveDraft("k", { reg: "191-KY-1234" }, {}, 2);
    expect(readDraftStep("k")).toBe(2);
    expect(readDraft("k")).toEqual({ reg: "191-KY-1234" });
    saveDraft("k", {}, {}, 3); // sent: nothing to keep, so no step either
    expect(readDraftStep("k")).toBe(0);
    for (const step of [-1, 1.5, "2", null]) {
      data.set("k", JSON.stringify({ for: {}, values: { reg: "X" }, step }));
      expect(readDraftStep("k"), String(step)).toBe(0);
    }
    data.set("k", "not json");
    expect(readDraftStep("k")).toBe(0);
  });
});

describe("where a stepped form reopens", () => {
  const typed = { reg: "191-KY-1234", mileage: "120500" };
  it("at the step it was on, up to the photo step, since photos are never kept", () => {
    expect(resumeStep(1, TRADE_IN_STEPS, typed)).toBe(1);
    expect(resumeStep(3, TRADE_IN_STEPS, typed)).toBe(2);
  });
  it("past the photo step when the photos are coming on WhatsApp, and never past the last step", () => {
    expect(resumeStep(3, TRADE_IN_STEPS, { ...typed, photosLater: "yes" })).toBe(3);
    expect(resumeStep(9, TRADE_IN_STEPS, { ...typed, photosLater: "yes" })).toBe(3);
    expect(resumeStep(0, TRADE_IN_STEPS, typed)).toBe(0);
  });
});
