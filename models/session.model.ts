export interface SessionPaymentBreakdown {
  efectivoBs: number;
  efectivoUsd: number;
  divisaBs: number;
  divisaUsd: number;
  tarjetaBs: number;
  tarjetaUsd: number;
  pagoMovilBs: number;
  pagoMovilUsd: number;
  biopagoBs: number;
  biopagoUsd: number;
  transferenciaBs: number;
  otroBs: number;
}

export interface OperatorCashRegister {
  operatorId: string;
  operatorName: string;
  status: 'open' | 'closed';
  openedAt: string; // ISO timestamp
  initialCashBs: number;
  initialCashUsd: number;
  closedAt?: string; // ISO timestamp
  closingNotes?: string;
  totalSalesCount?: number;
  totalSalesBs?: number;
  totalSalesUsd?: number;
  grossProfitBs?: number;
  grossProfitUsd?: number;
  breakdown?: SessionPaymentBreakdown;
  expectedCashBs?: number;
  expectedCashUsd?: number;
  countedCashBs?: number;
  countedCashUsd?: number;
  differenceBs?: number;
  differenceUsd?: number;
}

export interface WorkDaySession {
  id: string;
  status: 'open' | 'closed';
  dateString: string; // YYYY-MM-DD
  openedAt: string; // ISO timestamp
  closedAt?: string; // ISO timestamp
  initialCashBs: number;
  initialCashUsd: number;
  cashRegisterOpened?: boolean;
  cashRegisterOpenedAt?: string;
  cashRegisterOpenedBy?: string;
  operatorRegisters?: Record<string, OperatorCashRegister>;
  closingNotes?: string;

  // Snapshot calculated upon closing the day
  totalSalesCount?: number;
  totalSalesBs?: number;
  totalSalesUsd?: number;
  grossProfitBs?: number;
  grossProfitUsd?: number;
  commissionBs?: number;
  commissionUsd?: number;
  
  // Breakdown by payment method at close (in Bs and USD)
  breakdown?: SessionPaymentBreakdown;

  // Expected register cash (initial + sales in cash)
  expectedCashBs?: number;
  expectedCashUsd?: number;
}
