import { PaymentMethod } from './sale.model';

export type CommissionTarget = 'total_sales' | 'gross_profit';

export interface CommissionSettings {
  enabled: boolean;
  ratePercent: number; // e.g. 5 for 5%
  target: CommissionTarget; // 'total_sales' (Total en ventas) | 'gross_profit' (Ganancias de ventas)
}

export type ExchangeRateMode = 'manual' | 'auto';

export interface TaxRate {
  id: string;
  name: string; // ej. "IVA General (16%)", "IVA Reducido (8%)", "Exento (0%)", "IVA Adicional (31%)"
  ratePercent: number; // Porcentaje numérico (ej. 16, 8, 0, 31)
  isDefault?: boolean;
}

export const DEFAULT_TAX_RATES: TaxRate[] = [
  { id: 'exento', name: 'Exento (0%)', ratePercent: 0 },
  { id: 'general', name: 'IVA General (16%)', ratePercent: 16, isDefault: true },
  { id: 'reducido', name: 'IVA Reducido (8%)', ratePercent: 8 },
  { id: 'adicional', name: 'IVA Adicional (31%)', ratePercent: 31 },
];

export interface IvaSettings {
  enabled: boolean; // Si el IVA está habilitado globalmente
  defaultRatePercent: number; // Tasa de IVA estándar por defecto (ej. 16)
  pricesIncludeIva: boolean; // Si los precios registrados ya incluyen IVA
  rates?: TaxRate[]; // Listado de impuestos / alícuotas configuradas en el sistema
}

export interface AppSettings {
  exchangeRateUsdToBs: number; // 1 USD = X Bs.
  exchangeRateMode: ExchangeRateMode; // 'manual' | 'auto'
  exchangeRateLastSync?: string; // Fecha y hora ISO de la última sincronización
  exchangeRateSourceDate?: string; // Fecha de actualización devuelta por la API
  commission: CommissionSettings;
  allowCreditSales: boolean; // Habilitar ventas a crédito / cuentas corrientes
  enabledPaymentMethods: PaymentMethod[]; // Métodos de pago activos para cobrar
  iva: IvaSettings; // Configuración general de IVA
}

export const ALL_PAYMENT_METHODS: PaymentMethod[] = [
  'efectivo',
  'divisa',
  'tarjeta',
  'pago_movil',
  'biopago',
  'transferencia',
  'cashea',
  'credito',
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  exchangeRateUsdToBs: 36.5,
  exchangeRateMode: 'manual',
  commission: {
    enabled: false,
    ratePercent: 5,
    target: 'total_sales',
  },
  allowCreditSales: false,
  enabledPaymentMethods: [
    'efectivo',
    'divisa',
    'tarjeta',
    'pago_movil',
    'biopago',
    'transferencia',
    'cashea',
  ],
  iva: {
    enabled: true,
    defaultRatePercent: 16,
    pricesIncludeIva: true,
    rates: DEFAULT_TAX_RATES,
  },
};
