import { afterEach, expect, test, vi } from "vitest";
import { isProduction } from "@/lib/site";
import { FINANCE, depositError, financeNotice, pcpEstimate, pcpFinalEur, startTerm } from "./finance.config";

afterEach(() => vi.unstubAllEnvs());

// D-16: placeholder figures must never go live. deploy.yml runs npm test with its job APP_ENV, so this fails the deploy
// once APP_ENV is production until the dealer's terms replace the placeholder.
const guard = (config: { placeholder: boolean }) => {
  if (isProduction()) expect(config.placeholder, "finance.config.ts still holds placeholder figures").toBe(false);
};

test("the live config is not a placeholder in production, PCP included", () => {
  guard(FINANCE);
  if (FINANCE.pcp) guard(FINANCE.pcp); // the demo's made-up PCP terms never reach a client site: its lender's, or PCP off
});

test("the guard fails a placeholder config in production and lets it through elsewhere", () => {
  vi.stubEnv("APP_ENV", "production");
  expect(() => guard({ placeholder: true })).toThrow();
  expect(() => guard({ placeholder: false })).not.toThrow();
  vi.stubEnv("APP_ENV", "demo");
  expect(() => guard({ placeholder: true })).not.toThrow();
});

test("the representative example is worked out on the car's own price, and on the default without one", () => {
  expect(FINANCE.notice).toContain("cash price €15,000.00, deposit €3,000.00, amount of credit €12,000.00");
  expect(financeNotice(17950)).toContain("cash price €17,950.00, deposit €3,000.00, amount of credit €14,950.00");
  expect(financeNotice(2500)).toContain("cash price €2,500.00, deposit €0.00, amount of credit €2,500.00");
  expect(financeNotice(999999)).toBe(FINANCE.notice); // a price the lender would not finance
});

test("the PCP example states its final payment, mileage and figures from the same sums as the calculator", () => {
  const pcp = FINANCE.pcp!;
  const final = pcpFinalEur(17950, pcp.termMonths)!;
  const q = pcpEstimate(17950, 3000, pcp.termMonths)!;
  expect(final).toBe(Math.round((17950 * pcp.gmfvPct[pcp.termMonths]) / 100) + pcp.purchaseFeeEur);
  const n = financeNotice(17950, "pcp");
  const money = (e: number) => `€${e.toLocaleString("en-IE", { minimumFractionDigits: 2 })}`;
  expect(n).toContain(`cash price €17,950.00, deposit €3,000.00, amount of credit €14,950.00, ${pcp.termMonths} monthly payments of ${money(q.monthlyEur)}, optional final payment ${money(final)}`);
  expect(n).toContain(`Total amount payable ${money(q.totalEur + 3000)}`);
  expect(n).toContain(`${pcp.kmPerYear.toLocaleString("en-IE")} km a year`);
  expect(n).toContain("Personal contract plan, subject to status.");
  expect(pcpFinalEur(17950, 60)).toBeUndefined(); // a term PCP does not offer
});

test("a cheap car's PCP example stays on its own price, without the deposit, rather than another car's", () => {
  const n = financeNotice(3500, "pcp"); // €3,000 down leaves less to borrow than the final payment
  expect(n).toContain("cash price €3,500.00, deposit €0.00, amount of credit €3,500.00");
});

test("switching product starts at that product's own term, so the calculator and the example show the same monthly figure", () => {
  const pcp = FINANCE.pcp!;
  expect(startTerm("hp")).toBe(FINANCE.defaults.termMonths);
  expect(startTerm("pcp")).toBe(pcp.termMonths);
  expect(pcp.terms).toContain(FINANCE.defaults.termMonths); // the case that went wrong: PCP offers HP's 48 months, yet its example is on 36
  const money = (e: number) => `€${e.toLocaleString("en-IE", { minimumFractionDigits: 2 })}`;
  const q = pcpEstimate(17950, 3000, startTerm("pcp"))!;
  expect(financeNotice(17950, "pcp")).toContain(`${startTerm("pcp")} monthly payments of ${money(q.monthlyEur)}`);
});

test("a deposit at or over the price, or too big for PCP, is an error; a workable one is not", () => {
  expect(depositError(10000, 10000, 48, "hp")).toBe("Deposit must be less than the price.");
  expect(depositError(10000, 12000, 36, "pcp")).toBe("Deposit must be less than the price.");
  expect(depositError(10000, 7000, 36, "pcp")).toMatch(/^Deposit is too high for PCP/); // leaves less to borrow than the final payment
  expect(depositError(10000, 7000, 48, "hp")).toBeUndefined();
  expect(depositError(10000, 0, 36, "pcp")).toBeUndefined();
});
