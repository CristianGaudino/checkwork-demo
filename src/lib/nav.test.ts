import { describe, expect, it } from "vitest";
import { FOOTER_GROUPS, HEADER_LINKS, MENU_GROUPS, MENU_PRIMARY, PAGE, VEHICLE_TYPES } from "./nav";

describe("navigation", () => {
  it("keeps seven links at most at the top: the vehicle sections and the header links", () => {
    expect(VEHICLE_TYPES.length + HEADER_LINKS.length).toBeLessThanOrEqual(7);
  });
  it("puts every page in the menu once, apart from home and the legal pages", () => {
    const menu = [...MENU_PRIMARY, ...MENU_GROUPS.flatMap((g) => g.links)].map((l) => l.href);
    expect(new Set(menu).size).toBe(menu.length);
    const pages = Object.values(PAGE).map((l) => l.href).filter((h) => !["/", "/privacy", "/terms"].includes(h));
    for (const h of pages) expect(menu).toContain(h);
  });
  it("puts the desktop header links at the top of the phone menu, after the stock", () => {
    expect(MENU_PRIMARY.map((l) => l.href)).toEqual([...VEHICLE_TYPES.map((t) => t.href), ...HEADER_LINKS.map((l) => l.href)]);
  });
  it("puts every page in the footer once too, apart from home and the legal pages", () => {
    const footer = FOOTER_GROUPS.flatMap((g) => g.links).map((l) => l.href);
    expect(new Set(footer).size).toBe(footer.length);
    const menu = new Set([...MENU_PRIMARY, ...MENU_GROUPS.flatMap((g) => g.links)].map((l) => l.href));
    expect(new Set(footer)).toEqual(menu);
  });
});
