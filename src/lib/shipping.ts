export type ShippingZoneId = 'caba' | 'gba1' | 'gba2' | 'gba3' | 'interior';

export interface DetectedZoneInfo {
  zoneId: ShippingZoneId;
  label: string;
  partidosHint: string;
}

/**
 * Detects Argentine AMBA / Interior shipping zone from a 4-digit postal code
 * (or 8-char CPA like C1425ABC).
 */
export function detectShippingZoneByPostalCode(rawPostalCode: string): DetectedZoneInfo | null {
  const digitsMatch = String(rawPostalCode || '').match(/\d{4}/);
  if (!digitsMatch) return null;
  const cp = Number(digitsMatch[0]);
  if (!Number.isFinite(cp) || cp < 1000 || cp > 9999) return null;

  // CABA: 1000 - 1499
  if (cp >= 1000 && cp <= 1499) {
    return {
      zoneId: 'caba',
      label: 'CABA (Capital Federal)',
      partidosHint: 'Entrega en el día / 24 hs',
    };
  }

  // GBA 3 / La Plata (Escobar, Pilar, La Plata, Berisso, Ensenada, Campana, Zárate)
  if (
    (cp >= 1625 && cp <= 1635) ||
    (cp >= 1894 && cp <= 1925) ||
    cp === 1629 ||
    cp === 1631
  ) {
    return {
      zoneId: 'gba3',
      label: 'GBA 3 / La Plata (Tercer Cordón)',
      partidosHint: 'Pilar, Escobar, La Plata, Berisso, Ensenada',
    };
  }

  // GBA 1 (Primer Cordón: Vte. López, San Isidro, San Martín, Tres de Febrero, Morón, Lanús, Avellaneda, Lomas)
  if (
    (cp >= 1600 && cp <= 1646 && cp !== 1625 && cp !== 1629 && cp !== 1631 && cp !== 1635) ||
    (cp >= 1650 && cp <= 1678) ||
    (cp >= 1700 && cp <= 1712) ||
    (cp >= 1751 && cp <= 1754) ||
    (cp >= 1820 && cp <= 1875)
  ) {
    return {
      zoneId: 'gba1',
      label: 'GBA 1 (Primer Cordón)',
      partidosHint: 'Vte. López, San Isidro, San Martín, Morón, Lanús, Avellaneda',
    };
  }

  // GBA 2 (Segundo Cordón: Tigre, San Fernando, San Miguel, Malvinas, Moreno, Merlo, Ezeiza, Quilmes, Florencio Varela, Berazategui)
  if (
    (cp >= 1648 && cp <= 1699) ||
    (cp >= 1714 && cp <= 1816) ||
    (cp >= 1876 && cp <= 1893)
  ) {
    return {
      zoneId: 'gba2',
      label: 'GBA 2 (Segundo Cordón)',
      partidosHint: 'Tigre, Quilmes, San Miguel, Moreno, Merlo, Ezeiza, Berazategui',
    };
  }

  // Resto del país
  return {
    zoneId: 'interior',
    label: 'Resto del País (Interior)',
    partidosHint: 'Correo Express con seguimiento a todo el país',
  };
}
