import { Product } from './product.model';

export type PaymentMethod =
  | 'efectivo'
  | 'divisa'
  | 'tarjeta'
  | 'pago_movil'
  | 'biopago'
  | 'transferencia'
  | 'cashea'
  | 'credito'
  | 'otro';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo (Bs.)',
  divisa: 'Divisa ($ USD)',
  tarjeta: 'Tarjeta / Punto de Venta',
  pago_movil: 'Pago Móvil',
  biopago: 'BioPago',
  transferencia: 'Transferencia Bancaria',
  cashea: 'Cashea',
  credito: 'Crédito (Cuenta Corriente)',
  otro: 'Otro Método',
};

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface TaxBreakdownLine {
  ratePercent: number;
  tag: 'E' | 'G' | 'R' | 'A';
  label: string;
  taxableBaseBs: number;
  taxAmountBs: number;
}

export interface SaleItem {
  productId: string;
  name: string;
  barcode: string;
  quantity: number;
  unitPriceBs: number;
  unitPriceUsd: number;
  totalBs: number;
  totalUsd: number;
  unitCostBs: number;
  unitCostUsd: number;

  // Fiscal / IVA metadata per item (SENIAT)
  appliesIva?: boolean;
  ivaRate?: number;
  taxTag?: 'E' | 'G' | 'R' | 'A';
  baseAmountBs?: number;
  taxAmountBs?: number;

  // Backwards compatibility
  unitPriceBase: number;
  totalBase: number;
  unitCostBase: number;
}

export interface Sale {
  id: string;
  receiptNumber: string;
  invoiceNumber?: string; // Consecutivo N° de Factura SENIAT (ej. 00000001)
  controlNumber?: string; // N° de Control SENIAT (ej. 00-00000001)
  sessionId?: string; // ID of the active work day session
  items: SaleItem[];
  subtotalBs: number;
  discountBs: number;
  exemptAmountBs?: number; // Monto exento (E)
  taxableBaseBs?: number; // Base imponible gravada
  taxAmountBs?: number; // Total IVA
  taxBreakdown?: TaxBreakdownLine[]; // Desglose por alícuota
  ivaEnabled?: boolean;
  pricesIncludeIva?: boolean;
  totalBs: number; // Primary currency
  totalUsd: number; // Secondary currency
  exchangeRateAtSale: number; // Bs per USD

  // Backwards compatibility fields
  subtotalBase: number;
  discountBase: number;
  totalBase: number;
  currencyCode: string;
  currencySymbol: string;
  totalInCurrency: number;

  paymentMethod: PaymentMethod;
  amountTenderedInCurrency: number;
  changeGivenInCurrency: number;

  // Customer tracking
  customerId?: string;
  customerName?: string;
  customerDoc?: string;
  customerPhone?: string;
  customerAddress?: string;
  operatorId?: string;
  operatorName?: string;

  // Cashea details if applicable
  casheaInitialBs?: number;
  casheaInitialUsd?: number;
  casheaInstallments?: number;

  // Credit sale flag & down payment details
  isCreditSale?: boolean;
  creditDownPaymentBs?: number;
  creditDownPaymentUsd?: number;
  creditDownPaymentMethod?: PaymentMethod;
  creditDownPaymentRef?: string;

  notes?: string;
  timestamp: string; // ISO string
}
