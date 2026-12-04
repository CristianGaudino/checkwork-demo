import { describe, expect, it } from "vitest";
import extra from "./demo-cars-extra.json";
import { createStockEngine } from "./engine";
import { DEFAULT_QUERY } from "./query";
import type { Car } from "./types";

const car = (id: string, o: Partial<Car> = {}): Car => ({ id, slug: `make-model-2020-${id}`, make: "Make", makeSlug: "make", model: "Model", modelSlug: "model", year: 2020, priceEur: 10000, photos: [], ...o });
const engine = createStockEngine([car("1"), car("2", { condition: "used" }), car("4", { condition: "commercial", vat: "ex" })]);
const ids = async (condition?: Car["condition"]) => (await engine.query({ ...DEFAULT_QUERY, condition })).cars.map((c) => c.id).sort();

describe("stock condition", () => {
  it("lists used cars by default, and commercial only when asked", async () => {
    expect(await ids()).toEqual(["1", "2"]);
    expect(await ids("commercial")).toEqual(["4"]);
  });
  it("drops a car of a kind the site no longer has, so its link is not found", async () => {
    const old = createStockEngine([car("1"), car("5", { condition: "new" as never })]);
    expect(await old.getBySlug("make-model-2020-5")).toBeNull();
    expect(await old.lookup("make-model-2020-5")).toBeNull();
    expect((await old.query(DEFAULT_QUERY)).cars.map((c) => c.id)).toEqual(["1"]);
  });
  it("keeps the feed's trust lines out of the equipment", async () => {
    const e = createStockEngine([car("6", { features: ["Bluetooth", "History Checked", "Finance Checked", "Trade in accepted"] })]);
    expect((await e.getBySlug("make-model-2020-6"))?.features).toEqual(["Bluetooth"]);
  });
  it("still opens any car by its link, whatever its kind", async () => {
    expect((await engine.getBySlug("make-model-2020-4"))?.id).toBe("4");
    expect((await engine.lookup("make-model-2020-4"))?.state).toBe("live");
  });
  it("keeps commercial out of the make and body lists the used pages use", async () => {
    const t = await engine.taxonomy();
    expect(t.makes).toHaveLength(1);
    const withVan = createStockEngine([car("1"), car("3", { condition: "commercial", make: "Kia", makeSlug: "kia" })]);
    expect((await withVan.taxonomy()).makes.map((m) => m.slug)).toEqual(["make"]);
  });
  it("facets on a kind count only that kind", async () => {
    const r = await engine.query({ ...DEFAULT_QUERY, condition: "commercial" });
    expect(r.facets.make.map((m) => [m.value, m.count])).toEqual([["make", 1]]);
  });
});

describe("the demo's vans", () => {
  const cars = extra as Car[];
  it("have unique digit ids and slugs that end in them", () => {
    expect(new Set(cars.map((c) => c.id)).size).toBe(cars.length);
    for (const c of cars) expect(c.slug.endsWith(`-${c.id}`) && /^\d+$/.test(c.id)).toBe(true);
  });
  it("say their kind, and every van says its price is without VAT", () => {
    const vans = cars.filter((c) => c.condition === "commercial");
    expect(vans).toHaveLength(6);
    expect(vans.every((v) => v.vat === "ex" && ["van", "pickup"].includes(v.bodySlug!))).toBe(true);
    expect(cars.filter((c) => c.wasPriceEur !== undefined).every((c) => c.wasPriceEur! > c.priceEur)).toBe(true);
  });
});
