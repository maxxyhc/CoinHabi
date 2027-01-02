import { getHoldingUnits } from "@/lib/calculations";
import type { Currency, Holding } from "@/lib/types";

type Position = Pick<Holding, "asset_type" | "quantity" | "average_cost" | "break_even_price" | "gain_calculation_mode" | "lot_size" | "cost_known">;

const isStock = (assetType: Holding["asset_type"]) => assetType !== "crypto";

/** The manual position a purchase will be merged into. Mirrors the lookup done when saving. */
export function findPosition<T extends Pick<Holding, "asset_type" | "symbol" | "cost_currency" | "source_kind">>(
  holdings: T[],
  symbol: string,
  assetType: Holding["asset_type"],
  currency?: Currency,
) {
  const wanted = symbol.toUpperCase().trim();
  return holdings.find((holding) =>
    holding.source_kind !== "wallet" &&
    holding.symbol.toUpperCase() === wanted &&
    isStock(holding.asset_type) === isStock(assetType) &&
    (!currency || holding.cost_currency === currency));
}

/** What the position becomes after a purchase. A null cost means the average can't be known. */
export function previewPurchase(position: Position | undefined, quantity: number, cost: number | null) {
  const held = position?.quantity ?? 0;
  const total = held + quantity;
  const heldCost = !position ? 0 : position.cost_known === false ? null : position.average_cost;
  return {
    quantity: total,
    averageCost: cost === null || heldCost === null ? null : (held * heldCost + quantity * cost) / total,
  };
}

/** Same basis the database uses when it records the sale. */
export function previewSale(position: Position, quantity: number, price: number, fees: number) {
  const units = getHoldingUnits({ asset_type: position.asset_type, quantity, lot_size: position.lot_size });
  const basis = position.gain_calculation_mode === "break_even" && position.break_even_price
    ? position.break_even_price
    : position.average_cost;
  return {
    gain: position.cost_known === false ? null : units * price - fees - units * basis,
    remaining: position.quantity - quantity,
  };
}
