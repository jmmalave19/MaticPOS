export interface Customer {
  id: string;
  docId: string; // Cédula o RIF (e.g., V-12345678, J-12345678-0, E-12345678)
  name: string;
  phone?: string;
  address?: string;
  email?: string;
  creditBalanceBs: number; // Saldo deudor pendiente / cuenta vieja en Bs
  creditBalanceUsd: number; // Saldo deudor pendiente en USD
  lastPurchaseDate?: string;
  notes?: string;
  createdAt: string;
}

/**
 * Normaliza una cédula o RIF eliminando puntos, espacios y asegurando mayúsculas
 * Ejemplo: " v. 18.456.789 " -> "V-18456789"
 */
export function normalizeCustomerDoc(docInput: string): string {
  if (!docInput) return '';
  const clean = docInput.trim().toUpperCase().replace(/[\s.]/g, '');
  
  // Si empieza con letra (V, J, E, G, P) sin guion, añadir guion
  const match = clean.match(/^([VJEGP])[-]?(\d+)(?:[-]?(\d+))?$/);
  if (match) {
    const prefix = match[1];
    const number = match[2];
    const suffix = match[3] ? `-${match[3]}` : '';
    return `${prefix}-${number}${suffix}`;
  }
  
  return clean;
}
