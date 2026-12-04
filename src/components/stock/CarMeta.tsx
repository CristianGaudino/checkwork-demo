import { formatKm } from "@/lib/stock/format";
import { knownKm } from "@/lib/stock/markers";
import { FUEL_LABELS, GEARBOX_LABELS, type Car } from "@/lib/stock/types";

// "2016 · 104,800 km · Diesel · Manual".
export function CarMeta({ car }: { car: Pick<Car, "year" | "mileageKm" | "condition" | "owners" | "fuel" | "gearbox"> }) {
  const km = knownKm(car);
  const parts: React.ReactNode[] = [
    car.year,
    km !== undefined && formatKm(km),
    car.fuel && FUEL_LABELS[car.fuel],
    car.gearbox && GEARBOX_LABELS[car.gearbox],
  ].filter(Boolean);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && " · "}
          {p}
        </span>
      ))}
    </>
  );
}
