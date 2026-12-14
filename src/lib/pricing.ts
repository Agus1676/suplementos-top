export const DEFAULT_TRANSFER_DISCOUNT_PERCENT = 10;

/**
 * In Suplementos Top, stored catalog prices (`priceInCents`) are the
 * Transferencia / Efectivo prices (already discounted).
 * List / Mercado Pago prices are derived as `transferPrice / (1 - discountRate)`.
 */
export function getListPriceFromTransfer(
  transferPriceInCents: number,
  discountPercent = DEFAULT_TRANSFER_DISCOUNT_PERCENT
): number {
  const safeTransfer = Math.max(0, Math.round(Number(transferPriceInCents || 0)));
  const clampedPct = Math.max(0, Math.min(50, Number(discountPercent ?? DEFAULT_TRANSFER_DISCOUNT_PERCENT)));
  const factor = 1 - clampedPct / 100;
  if (factor <= 0) return safeTransfer;
  return Math.round(safeTransfer / factor);
}
