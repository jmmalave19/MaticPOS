import { CartItem, Sale, TaxBreakdownLine } from '../models/sale.model';
import { DEFAULT_APP_SETTINGS, IvaSettings } from '../models/settings.model';

export function getSeniatTaxTag(ratePercent: number): 'E' | 'G' | 'R' | 'A' {
  if (ratePercent <= 0) return 'E';
  if (ratePercent === 8) return 'R';
  if (ratePercent >= 30) return 'A';
  return 'G';
}

export function getSeniatTaxLabel(tag: 'E' | 'G' | 'R' | 'A', ratePercent: number): string {
  switch (tag) {
    case 'E':
      return 'Exento (0%)';
    case 'R':
      return `IVA Reducido (${ratePercent}%)`;
    case 'A':
      return `IVA Adicional (${ratePercent}%)`;
    default:
      return `IVA General (${ratePercent}%)`;
  }
}

export function getNextSeniatFiscalNumbers(existingSales: Sale[]): {
  invoiceNumber: string;
  controlNumber: string;
  receiptNumber: string;
} {
  let maxSeq = 0;

  for (const s of existingSales) {
    if (s.invoiceNumber) {
      const parsed = parseInt(s.invoiceNumber.replace(/\D/g, ''), 10);
      if (!isNaN(parsed) && parsed > maxSeq) maxSeq = parsed;
    }
    if (s.controlNumber) {
      const parts = s.controlNumber.split('-');
      const tail = parts[parts.length - 1] || '';
      const parsed = parseInt(tail.replace(/\D/g, ''), 10);
      if (!isNaN(parsed) && parsed > maxSeq) maxSeq = parsed;
    }
  }

  // Fallback if legacy sales exist without invoiceNumber
  if (maxSeq === 0 && existingSales.length > 0) {
    maxSeq = existingSales.length;
  }

  const nextSeq = maxSeq + 1;
  const padded = String(nextSeq).padStart(8, '0');
  return {
    invoiceNumber: padded,
    controlNumber: `00-${padded}`,
    receiptNumber: `FAC-${padded}`,
  };
}

export interface CartFiscalComputation {
  subtotalBs: number;
  discountAmountBs: number;
  exemptAmountBs: number;
  taxableBaseBs: number;
  taxAmountBs: number;
  totalBs: number;
  taxBreakdown: TaxBreakdownLine[];
  itemFiscalMap: Record<
    string,
    {
      appliesIva: boolean;
      ivaRate: number;
      taxTag: 'E' | 'G' | 'R' | 'A';
      baseAmountBs: number;
      taxAmountBs: number;
      lineTotalBs: number;
    }
  >;
}

export function computeCartFiscalTotals(
  cart: CartItem[],
  discountPercent: number,
  ivaSettings?: IvaSettings
): CartFiscalComputation {
  const iva = ivaSettings || DEFAULT_APP_SETTINGS.iva;
  const ivaEnabled = !!iva.enabled;
  const pricesIncludeIva = iva.pricesIncludeIva ?? true;
  const defaultRate = iva.defaultRatePercent ?? 16;

  const safeDiscountPct = Math.min(100, Math.max(0, discountPercent || 0));
  const discountFactor = 1 - safeDiscountPct / 100;

  let subtotalBs = 0;
  let totalExemptRaw = 0;
  const rateBuckets = new Map<number, { baseRaw: number; taxRaw: number }>();
  const itemFiscalMap: CartFiscalComputation['itemFiscalMap'] = {};

  for (const item of cart) {
    const unitPriceBs = item.product.priceBs || item.product.sellingPrice || 0;
    const lineRaw = unitPriceBs * item.quantity;
    subtotalBs += lineRaw;

    const discountedLine = lineRaw * discountFactor;

    let effectiveRate = 0;
    if (ivaEnabled) {
      if (item.product.appliesIva === false || item.product.ivaRate === 0) {
        effectiveRate = 0;
      } else {
        effectiveRate =
          item.product.ivaRate !== undefined ? Math.max(0, item.product.ivaRate) : defaultRate;
      }
    }

    const appliesIva = ivaEnabled && effectiveRate > 0;
    const taxTag = getSeniatTaxTag(effectiveRate);

    let lineBase = 0;
    let lineTax = 0;
    let lineFinal = discountedLine;

    if (appliesIva) {
      if (pricesIncludeIva) {
        lineBase = discountedLine / (1 + effectiveRate / 100);
        lineTax = discountedLine - lineBase;
        lineFinal = discountedLine;
      } else {
        lineBase = discountedLine;
        lineTax = lineBase * (effectiveRate / 100);
        lineFinal = lineBase + lineTax;
      }

      const bucket = rateBuckets.get(effectiveRate) || { baseRaw: 0, taxRaw: 0 };
      bucket.baseRaw += lineBase;
      bucket.taxRaw += lineTax;
      rateBuckets.set(effectiveRate, bucket);
    } else {
      lineBase = discountedLine;
      lineTax = 0;
      totalExemptRaw += discountedLine;
    }

    itemFiscalMap[item.product.id] = {
      appliesIva,
      ivaRate: effectiveRate,
      taxTag,
      baseAmountBs: Number(lineBase.toFixed(2)),
      taxAmountBs: Number(lineTax.toFixed(2)),
      lineTotalBs: Number(lineFinal.toFixed(2)),
    };
  }

  subtotalBs = Number(subtotalBs.toFixed(2));
  const discountAmountBs =
    safeDiscountPct > 0 ? Number(((subtotalBs * safeDiscountPct) / 100).toFixed(2)) : 0;

  const taxBreakdown: TaxBreakdownLine[] = Array.from(rateBuckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([ratePercent, bucket]) => {
      const tag = getSeniatTaxTag(ratePercent);
      const taxableBaseBs = Number(bucket.baseRaw.toFixed(2));
      const taxAmountBs = Number(bucket.taxRaw.toFixed(2));
      return {
        ratePercent,
        tag,
        label: getSeniatTaxLabel(tag, ratePercent),
        taxableBaseBs,
        taxAmountBs,
      };
    });

  const exemptAmountBs = Number(totalExemptRaw.toFixed(2));
  const taxableBaseBs = Number(
    taxBreakdown.reduce((acc, row) => acc + row.taxableBaseBs, 0).toFixed(2)
  );
  const taxAmountBs = Number(
    taxBreakdown.reduce((acc, row) => acc + row.taxAmountBs, 0).toFixed(2)
  );

  const totalBs = pricesIncludeIva
    ? Math.max(0, Number((subtotalBs - discountAmountBs).toFixed(2)))
    : Math.max(0, Number((exemptAmountBs + taxableBaseBs + taxAmountBs).toFixed(2)));

  return {
    subtotalBs,
    discountAmountBs,
    exemptAmountBs,
    taxableBaseBs,
    taxAmountBs,
    totalBs,
    taxBreakdown,
    itemFiscalMap,
  };
}
