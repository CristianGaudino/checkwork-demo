import { z } from "zod";
import { describe, expect, it } from "vitest";
import { CONTACT_ERROR, EMAIL_FOR_CONTACT_ERROR, LIMITS, PHONE_FOR_CONTACT_ERROR } from "./constants";
import { leadSchema } from "./schema";
import { nctOptions } from "./contact-topics";

const base = { type: "enquiry", carId: "123", clientRef: crypto.randomUUID(), sourcePath: "/used-cars/x", name: "Ann", phone: "087 123 4567", consent: "yes" };
const errors = (input: Record<string, unknown>) => {
  const r = leadSchema.safeParse(input);
  return r.success ? {} : (z.flattenError(r.error).fieldErrors as Record<string, string[]>);
};

describe("leadSchema error copy (UI-SPEC)", () => {
  it("asks for a name", () => {
    expect(errors({ ...base, name: "" }).name).toEqual(["Enter your name."]);
    expect(errors({ ...base, name: "   " }).name).toEqual(["Enter your name."]);
  });

  it("asks for a phone or an email, once, on the email field", () => {
    const e = errors({ ...base, phone: "", email: "" });
    expect(e.email).toEqual([CONTACT_ERROR]);
    expect(CONTACT_ERROR).toBe("Add a phone number or an email.");
    expect(e.phone).toBeUndefined();
  });

  it.each(["12-34", "-------", "(((((((", "call me", "087 123 456a"])("refuses the phone %s", (phone) => {
    expect(errors({ ...base, phone }).phone).toEqual(["Enter a phone number we can call."]);
  });

  it.each(["+353 12", "+353 1234", "+353 87 123 45678 9"])("refuses the Irish phone %s with an Irish message", (phone) => {
    expect(errors({ ...base, phone }).phone).toEqual(["Irish numbers have 7 to 9 digits after +353, like 87 123 4567."]);
  });

  it.each(["087 123 4567", "+353 87 123 4567", "(066) 712-3456"])("takes the phone %s", (phone) => {
    expect(errors({ ...base, phone })).toEqual({});
  });

  it.each(["Ann\nPhone: 999", "Ann\r\nConsent: forged", "Ann\u2028x"])("refuses a line break in the name %j", (name) => {
    expect(errors({ ...base, name }).name).toEqual(["Keep this to one line."]);
  });

  it("refuses a line break in the make", () => {
    expect(errors({ ...base, type: "sourcing", carId: undefined, message: "x", make: "Ford\nPhone: 1" }).make).toEqual(["Keep this to one line."]);
  });

  it("refuses a bad email", () => {
    expect(errors({ ...base, email: "name@" }).email).toEqual(["Enter an email like name@example.com."]);
  });

  it("needs the consent box", () => {
    expect(errors({ ...base, consent: undefined }).consent).toEqual(["Tick the box to send your request."]);
    expect(errors({ ...base, consent: "no" }).consent).toEqual(["Tick the box to send your request."]);
  });

  it("refuses over-long fields at the limits", () => {
    expect(errors({ ...base, name: "a".repeat(LIMITS.name) })).toEqual({});
    expect(errors({ ...base, name: "a".repeat(LIMITS.name + 1) }).name).toBeDefined();
    expect(errors({ ...base, phone: "1".repeat(LIMITS.phone + 1) }).phone).toBeDefined();
    expect(errors({ ...base, email: `${"a".repeat(LIMITS.email)}@example.com` }).email).toBeDefined();
    expect(errors({ ...base, message: "a".repeat(LIMITS.message) })).toEqual({});
    expect(errors({ ...base, message: "a".repeat(LIMITS.message + 1) }).message).toBeDefined();
  });

  it("takes an enquiry with only a phone, or only an email", () => {
    expect(errors(base)).toEqual({});
    expect(errors({ ...base, phone: undefined, email: "ann@example.com" })).toEqual({});
  });
});

describe("sourcing and general messages", () => {
  it("takes a sourcing request with no message, and a budget typed in whole euros", () => {
    const find = { ...base, type: "sourcing", make: "Toyota" };
    expect(errors({ ...find, message: " " })).toEqual({});
    expect(leadSchema.parse({ ...find, budgetMax: "", make: "", bodyType: "SUV" })).not.toHaveProperty("carId");
    expect(leadSchema.parse({ ...find, budgetMax: "20,000" })).toMatchObject({ budgetMax: 20000 });
    expect(leadSchema.parse({ ...find, budgetMax: "12345" })).toMatchObject({ budgetMax: 12345 });
    for (const bad of ["0", "-5", "20k", "12.50", "12345678"]) expect(errors({ ...find, budgetMax: bad }).budgetMax, bad).toEqual(["Enter your budget in euros, numbers only."]);
    expect(errors({ ...find, make: "a".repeat(61) }).make).toBeDefined();
  });

  it("needs at least one of make, model and type, and the type is from the list", () => {
    const find = { ...base, type: "sourcing", message: "Something small" };
    expect(errors(find).make).toEqual(["Add a make, a model or a type of car."]);
    expect(errors({ ...find, make: " " }).make).toBeDefined();
    for (const one of [{ make: "Ford" }, { model: "Focus" }, { bodyType: "SUV" }]) expect(errors({ ...find, ...one })).toEqual({});
    expect(errors({ ...find, bodyType: "Tractor" }).bodyType).toBeDefined();
  });

  it("needs a general message when there is no topic", () => {
    const hello = { ...base, type: "general", message: "Do you service Fords?", carId: undefined };
    expect(errors({ ...hello, message: " " }).message).toEqual(["Tell us how we can help."]);
    expect(errors({ ...hello, message: undefined }).message).toEqual(["Tell us how we can help."]);
    expect(errors(hello)).toEqual({});
  });
});

// The guided contact form (#176): a topic and tap answers, with the free-text path still valid.
describe("guided contact", () => {
  const hello = { ...base, type: "general", carId: undefined };
  const topic = (t: string, more: Record<string, unknown> = {}) => errors({ ...hello, topic: t, ...more });
  it("takes each topic with its answers and no message", () => {
    expect(topic("buying", { carId: "123", timing: "this-week", hasTradeIn: "yes" })).toEqual({});
    expect(topic("selling")).toEqual({});
    expect(topic("finance", { carId: "123" })).toEqual({});
    expect(topic("service", { serviceNeed: "warning-light", reg: "191-KY-1234", urgency: "this-week" })).toEqual({});
    expect(topic("bought", { reg: "191-KY-1234", boughtWhen: "month", concern: "fault", urgency: "cant-drive", contactVia: "whatsapp", contactWhen: "afternoon" })).toEqual({});
  });
  it("needs the message only for Something else", () => {
    expect(topic("other").message).toEqual(["Tell us how we can help."]);
    expect(topic("other", { message: "A question" })).toEqual({});
  });
  it("refuses values that are not options", () => {
    expect(topic("towing").topic).toBeDefined();
    expect(topic("buying", { timing: "tomorrow" }).timing).toBeDefined();
    expect(topic("service", { urgency: "asap" }).urgency).toBeDefined();
    expect(topic("service", { reg: "!!" }).reg).toBeDefined();
    expect(topic("buying", { carId: "abc" }).carId).toBeDefined();
    expect(topic("buying", { contactVia: "post" }).contactVia).toBeDefined();
  });
  it("needs a phone to call or WhatsApp, not to email", () => {
    const email = { phone: "", email: "ann@example.com" };
    expect(topic("service", { ...email, contactVia: "call" }).phone).toEqual([PHONE_FOR_CONTACT_ERROR]);
    expect(topic("service", { ...email, contactVia: "whatsapp" }).phone).toEqual([PHONE_FOR_CONTACT_ERROR]);
    expect(topic("service", { ...email, contactVia: "email" })).toEqual({});
    expect(topic("service", { contactVia: "call" })).toEqual({});
    expect(topic("service", { phone: "087 123 4567", email: "", contactVia: "email" }).email).toEqual([EMAIL_FOR_CONTACT_ERROR]);
    expect(topic("service", { phone: "", email: "", contactVia: "email" }).email).toEqual([EMAIL_FOR_CONTACT_ERROR, CONTACT_ERROR]); // the field shows the first
  });
  it("keeps the WhatsApp opt-in only as yes", () => {
    expect(topic("buying", { whatsappOptIn: "yes" })).toEqual({});
    expect(topic("buying", { whatsappOptIn: "maybe" }).whatsappOptIn).toBeDefined();
    expect(leadSchema.parse({ ...hello, topic: "buying", whatsappOptIn: "" }).whatsappOptIn).toBeUndefined();
  });
});

describe("trade-in (LED-04, D-14)", () => {
  const sell = { ...base, type: "trade_in", reg: "191-KY-1234", mileage: "120500" };
  const REG = ["Enter the registration as shown on the car."];
  const KM = ["Enter the mileage, numbers only."];
  const year = new Date().getUTCFullYear();

  it("stores the registration upper case and the mileage as a number; a car of ours is optional", () => {
    const { carId: _ignored, ...noCar } = { ...sell, carId: undefined };
    void _ignored;
    const r = leadSchema.parse({ ...noCar, reg: " 191-ky-1234 ", mileage: "120,500" });
    expect(r).toMatchObject({ reg: "191-KY-1234", mileage: 120500 });
    expect(r).not.toHaveProperty("carId");
    expect(leadSchema.parse({ ...sell, carId: "123", intent: "trade" })).toMatchObject({ carId: "123", intent: "trade" });
    expect(leadSchema.safeParse({ ...sell, intent: "steal" }).success).toBe(false);
  });

  it.each(["", "  ", "191-KY-123456", "191/KY/1234", "<b>"])("refuses the registration %j", (reg) => {
    expect(errors({ ...sell, reg }).reg).toEqual(REG);
  });

  it.each(["", "abc", "-5", "1,000,000", "12.5"])("refuses the mileage %j", (mileage) => {
    expect(errors({ ...sell, mileage }).mileage).toEqual(KM);
  });

  it("takes an optional year from 1900 to next year", () => {
    expect(errors({ ...sell, year: "" })).toEqual({});
    expect(leadSchema.parse({ ...sell, year: String(year) })).toMatchObject({ year });
    expect(errors({ ...sell, year: "1972" })).toEqual({});
    expect(errors({ ...sell, year: String(year + 1) })).toEqual({});
    expect(errors({ ...sell, year: "1899" }).year).toBeDefined();
    expect(errors({ ...sell, year: String(year + 2) }).year).toBeDefined();
    expect(errors({ ...sell, year: "19" }).year).toBeDefined();
  });

  it("takes an optional make and model up to 60 characters", () => {
    expect(errors({ ...sell, make: "Toyota", model: "a".repeat(60) })).toEqual({});
    expect(errors({ ...sell, model: "a".repeat(61) }).model).toBeDefined();
  });

  it("turns miles into km and keeps the miles typed; km is the default and is never stored as a unit (#304)", () => {
    expect(leadSchema.parse({ ...sell, mileage: "100,000", mileageUnit: "miles" })).toMatchObject({ mileage: 160934, miles: 100000 });
    for (const mileageUnit of [undefined, "", "km"]) {
      const r = leadSchema.parse({ ...sell, mileageUnit });
      expect(r, String(mileageUnit)).toMatchObject({ mileage: 120500 });
      expect(r).not.toHaveProperty("miles");
      expect(r).not.toHaveProperty("mileageUnit");
    }
    expect(errors({ ...sell, mileageUnit: "furlongs" }).mileageUnit).toBeDefined();
  });

  it("refuses miles that would not fit as km", () => {
    expect(errors({ ...sell, mileage: "621370", mileageUnit: "miles" })).toEqual({}); // 999,999 km
    expect(errors({ ...sell, mileage: "621371", mileageUnit: "miles" }).mileage).toEqual(KM);
  });

  it("takes the condition answers only from their lists, and none is required (#306)", () => {
    const answers = { condition: "needs-work", serviceHistory: "part", nctDue: nctOptions()[5].value, owners: "unsure", keys: "2" };
    expect(leadSchema.parse({ ...sell, ...answers })).toMatchObject(answers);
    expect(errors({ ...sell, condition: "", keys: "" })).toEqual({});
    for (const [k, v] of [["condition", "poor"], ["serviceHistory", "lost"], ["nctDue", "2027-13"], ["nctDue", "2000-01"], ["owners", "5"], ["keys", "9"]]) expect(errors({ ...sell, [k]: v })[k], k).toBeDefined();
    expect(leadSchema.parse({ ...sell, warningLights: "engine", damage: "repaired" })).not.toHaveProperty("warningLights"); // the dropped questions are not stored
  });
});

describe("finance application (FIN-03, D-17)", () => {
  const { carId, ...noCar } = base;
  const apply = { ...noCar, type: "finance", deposit: "4,000", term: "36", employment: "self_employed" };

  it("takes deposit, term and employment, with or without a car", () => {
    expect(leadSchema.parse(apply)).toMatchObject({ type: "finance", deposit: 4000, term: 36, employment: "self_employed" });
    expect(leadSchema.parse(apply)).not.toHaveProperty("carId");
    expect(leadSchema.parse({ ...apply, carId })).toMatchObject({ carId });
    expect(leadSchema.parse({ ...apply, carId: "" })).toMatchObject({ carId: undefined });
    expect(errors({ ...apply, carId: "../1" }).carId).toBeDefined();
  });

  it("needs an employment status from the list", () => {
    expect(errors({ ...apply, employment: undefined }).employment).toEqual(["Choose an employment status."]);
    expect(errors({ ...apply, employment: "" }).employment).toEqual(["Choose an employment status."]);
    expect(errors({ ...apply, employment: "unemployed" }).employment).toEqual(["Choose an employment status."]);
  });

  it("takes only a term from the list and a whole deposit from 0 to 250,000", () => {
    expect(errors({ ...apply, term: "30" }).term).toEqual(["Choose a term from the list."]);
    expect(errors({ ...apply, term: "" }).term).toEqual(["Choose a term from the list."]);
    expect(errors({ ...apply, deposit: "0" })).toEqual({});
    expect(errors({ ...apply, deposit: "250000" })).toEqual({});
    for (const deposit of ["250001", "12.5", "-1", "", "abc"]) expect(errors({ ...apply, deposit }).deposit).toEqual(["Enter the deposit in euros, numbers only."]);
  });

  it("carries the type of finance, and a PCP term must be one PCP offers", () => {
    expect(leadSchema.parse({ ...apply, product: "pcp" })).toMatchObject({ product: "pcp", term: 36 });
    expect(leadSchema.parse({ ...apply, product: "" })).toMatchObject({ product: undefined }); // none is hire purchase
    expect(errors({ ...apply, product: "lease" }).product).toEqual(["Choose a type of finance."]);
    expect(errors({ ...apply, product: "pcp", term: "60" }).term).toEqual(["Choose a term from the list."]);
    expect(errors({ ...apply, product: "hp", term: "60" })).toEqual({});
  });

  it("drops income, date of birth and bank details", () => {
    const r = leadSchema.parse({ ...apply, income: "50000", dateOfBirth: "1990-01-01", iban: "IE00BANK" });
    expect(Object.keys(r).sort()).toEqual(["clientRef", "consent", "deposit", "employment", "name", "phone", "sourcePath", "term", "type"]);
  });
});

describe("the channel a visit came from", () => {
  it("is stored as its label, and an unknown one is dropped without failing the form", () => {
    const ok = leadSchema.safeParse({ ...base, channel: "facebook" });
    expect(ok.success && ok.data.channel).toBe("Facebook");
    const odd = leadSchema.safeParse({ ...base, channel: "<script>" });
    expect(odd.success).toBe(true);
    expect(odd.success && odd.data.channel).toBeUndefined();
  });
});
