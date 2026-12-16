export const DEFAULT_TRANSFER_DISCOUNT_PERCENT = 20;
export const LIST_PRICE_MARKUP_PERCENT = 23.5;

/**
 * In Suplementos Top, stored catalog prices (`priceInCents`) are the
 * Transferencia / Efectivo prices (already discounted).
 * List / Mercado Pago prices add a real +23.50% markup on top of the
 * Transferencia / Efectivo price, while storefront badges advertise 20% OFF.
 */
export function getListPriceFromTransfer(
  transferPriceInCents: number,
  markupPercent = LIST_PRICE_MARKUP_PERCENT
): number {
  const safeTransfer = Math.max(0, Math.round(Number(transferPriceInCents || 0)));
  const safeMarkup = Math.max(0, Math.min(100, Number(markupPercent ?? LIST_PRICE_MARKUP_PERCENT)));
  return Math.round(safeTransfer * (1 + safeMarkup / 100));
}
