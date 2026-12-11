'use client';

import React from 'react';
import { Modal } from '../ui/Modal';
import { Sale, PAYMENT_METHOD_LABELS } from '../../models/sale.model';
import { Store } from '../../models/auth.model';
import { Printer, AlertCircle } from 'lucide-react';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: Sale | null;
  store?: Store | null;
  isReprint?: boolean;
  baseCurrencyCode: string;
}

function formatVE(amount: number): string {
  return (amount || 0).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function ReceiptModal({
  isOpen,
  onClose,
  sale,
  store = null,
  isReprint = false,
  baseCurrencyCode,
}: ReceiptModalProps) {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const saleDate = new Date(sale.timestamp);
  const formattedDate = saleDate.toLocaleDateString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const formattedTime = saleDate.toLocaleTimeString('es-VE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const subtotalBs = sale.subtotalBs ?? sale.subtotalBase ?? 0;
  const discountBs = sale.discountBs ?? sale.discountBase ?? 0;
  const totalBs = sale.totalBs ?? sale.totalBase ?? 0;

  const invoiceNumber =
    sale.invoiceNumber ||
    sale.receiptNumber.replace(/[^0-9]/g, '').slice(-8).padStart(8, '0');
  const controlNumber = sale.controlNumber || `00-${invoiceNumber}`;

  const hasFiscalBreakdown =
    sale.exemptAmountBs !== undefined ||
    sale.taxableBaseBs !== undefined ||
    Array.isArray(sale.taxBreakdown);

  const exemptAmountBs = sale.exemptAmountBs ?? 0;
  const taxBreakdown = sale.taxBreakdown || [];
  const isCredit = !!sale.isCreditSale || sale.paymentMethod === 'credito';
  const missingStoreFiscal = !store?.rif?.trim() || !store?.address?.trim();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Factura / Comprobante Fiscal"
      subtitle={`Factura N° ${invoiceNumber} • Control ${controlNumber}`}
      maxWidth="sm"
    >
      <div className="flex flex-col gap-3.5">
        {missingStoreFiscal && (
          <div className="print:hidden flex items-start gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Completa el <strong>RIF</strong> y <strong>domicilio fiscal</strong> del comercio en <em>Ajustes &gt; Comercios</em> para emitir el encabezado SENIAT completo.
            </span>
          </div>
        )}

        {/* Printable SENIAT Fiscal Ticket */}
        <div
          id="printable-receipt"
          className="p-4 bg-white border border-slate-200 rounded-xl font-mono text-[11px] leading-snug text-slate-900 shadow-2xs space-y-2.5 max-h-[66vh] overflow-y-auto"
        >
          {/* 1. Datos del Emisor */}
          <div className="text-center border-b border-dashed border-slate-300 pb-2.5 space-y-0.5">
            <p className="text-[10px] font-bold tracking-widest uppercase text-slate-600">
              SENIAT
            </p>
            <h4 className="font-bold text-xs uppercase tracking-tight text-slate-950">
              {store?.name || 'Comercio'}
            </h4>
            <p className="text-[10px] font-semibold text-slate-800">
              RIF: {store?.rif?.trim() || 'No configurado'}
            </p>
            {store?.address?.trim() && (
              <p className="text-[10px] text-slate-600 break-words">
                {store.address.trim()}
              </p>
            )}
            {store?.phone?.trim() && (
              <p className="text-[10px] text-slate-600">
                Tlf: {store.phone.trim()}
              </p>
            )}
          </div>

          {/* 2. Identificación del Documento Fiscal */}
          <div className="border-b border-dashed border-slate-300 pb-2.5 space-y-0.5">
            <div className="text-center pb-1">
              <span className="font-bold text-xs tracking-widest uppercase text-slate-950 block">
                FACTURA
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                {isReprint ? 'COPIA / REIMPRESIÓN' : 'ORIGINAL'}
              </span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-600">FACTURA N°:</span>
              <span className="font-bold text-slate-950">{invoiceNumber}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-600">N° DE CONTROL:</span>
              <span className="font-bold text-slate-950">{controlNumber}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-slate-600">FECHA: {formattedDate}</span>
              <span className="text-slate-600">HORA: {formattedTime}</span>
            </div>
          </div>

          {/* 3. Datos del Adquirente / Cliente */}
          <div className="border-b border-dashed border-slate-300 pb-2.5 space-y-0.5 text-[10px]">
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 shrink-0">RAZÓN SOCIAL:</span>
              <span className="font-semibold text-right text-slate-950 break-words">
                {sale.customerName || 'Consumidor Final'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 shrink-0">C.I. / RIF:</span>
              <span className="font-semibold text-right text-slate-950">
                {sale.customerDoc || 'No indicado'}
              </span>
            </div>
            {sale.customerAddress && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 shrink-0">DIRECCIÓN:</span>
                <span className="text-right text-slate-800 break-words">
                  {sale.customerAddress}
                </span>
              </div>
            )}
            {sale.customerPhone && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 shrink-0">TELÉFONO:</span>
                <span className="text-right text-slate-800">
                  {sale.customerPhone}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-slate-600 shrink-0">CONDICIÓN:</span>
              <span className="font-semibold text-right text-slate-900">
                {isCredit ? 'CRÉDITO' : 'CONTADO'}
              </span>
            </div>
            {sale.operatorName && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-600 shrink-0">CAJERO:</span>
                <span className="text-right text-slate-800">
                  {sale.operatorName}
                </span>
              </div>
            )}
          </div>

          {/* 4. Detalle de Artículos */}
          <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2.5">
            <div className="flex justify-between font-bold text-[10px] text-slate-600 uppercase">
              <span>CANT. / DESCRIPCIÓN</span>
              <span>TOTAL ({baseCurrencyCode})</span>
            </div>
            {sale.items.map((item, idx) => {
              const unitBs = item.unitPriceBs ?? item.unitPriceBase ?? 0;
              const lineBs = item.totalBs ?? item.totalBase ?? 0;
              const tag =
                item.taxTag ||
                (item.appliesIva === false || item.ivaRate === 0 ? 'E' : 'G');

              return (
                <div key={idx} className="space-y-0.5 text-[10px]">
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-semibold text-slate-900 break-words">
                      {item.quantity} x {item.name}
                    </span>
                    <span className="font-bold text-slate-950 shrink-0">
                      {formatVE(lineBs)} ({tag})
                    </span>
                  </div>
                  <div className="flex justify-between text-[9px] text-slate-500 pl-2">
                    <span>
                      P/U: {baseCurrencyCode} {formatVE(unitBs)}
                      {item.barcode ? ` • Cód: ${item.barcode}` : ''}
                    </span>
                    {tag !== 'E' && item.ivaRate !== undefined && (
                      <span>IVA {item.ivaRate}%</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 5. Desglose Fiscal SENIAT (Bases Imponibles, Exento e IVA en Bs.) */}
          <div className="space-y-1 text-[10px] border-b border-dashed border-slate-300 pb-2.5">
            <div className="flex justify-between text-slate-600">
              <span>SUBTOTAL:</span>
              <span>
                {baseCurrencyCode} {formatVE(subtotalBs)}
              </span>
            </div>

            {discountBs > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>DESCUENTO:</span>
                <span>
                  -{baseCurrencyCode} {formatVE(discountBs)}
                </span>
              </div>
            )}

            {hasFiscalBreakdown ? (
              <>
                <div className="flex justify-between text-slate-700">
                  <span>EXENTO (E):</span>
                  <span>
                    {baseCurrencyCode} {formatVE(exemptAmountBs)}
                  </span>
                </div>

                {taxBreakdown.map((tax) => (
                  <React.Fragment key={`${tax.tag}_${tax.ratePercent}`}>
                    <div className="flex justify-between text-slate-700">
                      <span>
                        BI {tax.tag} ({tax.ratePercent}%):
                      </span>
                      <span>
                        {baseCurrencyCode} {formatVE(tax.taxableBaseBs)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>
                        IVA {tax.tag} ({tax.ratePercent}%):
                      </span>
                      <span>
                        {baseCurrencyCode} {formatVE(tax.taxAmountBs)}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </>
            ) : (
              <div className="flex justify-between text-slate-600">
                <span>MONTO EXENTO (E):</span>
                <span>
                  {baseCurrencyCode} {formatVE(totalBs)}
                </span>
              </div>
            )}

            <div className="flex justify-between font-bold text-slate-950 pt-1.5 border-t border-slate-200 text-xs">
              <span>TOTAL A PAGAR ({baseCurrencyCode}):</span>
              <span>
                {baseCurrencyCode} {formatVE(totalBs)}
              </span>
            </div>

            {sale.exchangeRateAtSale > 0 && (
              <div className="pt-1 space-y-0.5 text-[10px] text-slate-600">
                <div className="flex justify-between">
                  <span>TASA REF. BCV:</span>
                  <span>
                    1 USD = {baseCurrencyCode} {formatVE(sale.exchangeRateAtSale)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>EQUIVALENTE DIVISA:</span>
                  <span>$ {formatVE(sale.totalUsd)} USD</span>
                </div>
              </div>
            )}
          </div>

          {/* 6. Forma de Pago */}
          <div className="text-[10px] space-y-0.5 text-slate-700 border-b border-dashed border-slate-300 pb-2.5">
            <div className="flex justify-between">
              <span>MÉTODO DE PAGO:</span>
              <span className="font-bold text-slate-950">
                {PAYMENT_METHOD_LABELS[sale.paymentMethod] || sale.paymentMethod}
              </span>
            </div>
            {sale.paymentMethod === 'efectivo' && (
              <>
                <div className="flex justify-between">
                  <span>RECIBIDO ({baseCurrencyCode}):</span>
                  <span>
                    {baseCurrencyCode} {formatVE(sale.amountTenderedInCurrency)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-slate-950">
                  <span>VUELTO ({baseCurrencyCode}):</span>
                  <span>
                    {baseCurrencyCode} {formatVE(sale.changeGivenInCurrency)}
                  </span>
                </div>
              </>
            )}
            {sale.paymentMethod === 'divisa' && (
              <>
                <div className="flex justify-between">
                  <span>RECIBIDO ($ USD):</span>
                  <span>$ {formatVE(sale.amountTenderedInCurrency)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-950">
                  <span>VUELTO ($ USD):</span>
                  <span>$ {formatVE(sale.changeGivenInCurrency)}</span>
                </div>
              </>
            )}
            {sale.paymentMethod === 'cashea' && sale.casheaInitialBs !== undefined && (
              <>
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>INICIAL CASHEA:</span>
                  <span>
                    {baseCurrencyCode} {formatVE(sale.casheaInitialBs)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500 text-[9px]">
                  <span>FINANCIAMIENTO:</span>
                  <span>3 cuotas c/14 días</span>
                </div>
              </>
            )}
            {isCredit && sale.creditDownPaymentBs !== undefined && sale.creditDownPaymentBs > 0 && (
              <>
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>
                    ABONO ({PAYMENT_METHOD_LABELS[sale.creditDownPaymentMethod || 'efectivo']}):
                  </span>
                  <span>
                    {baseCurrencyCode} {formatVE(sale.creditDownPaymentBs)}
                  </span>
                </div>
                {sale.creditDownPaymentRef && (
                  <div className="flex justify-between text-slate-500 text-[9px]">
                    <span>REF. ABONO:</span>
                    <span>{sale.creditDownPaymentRef}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 7. Pie Normativo */}
          <div className="text-center pt-1 space-y-0.5 text-[9px] text-slate-500">
            <p className="font-semibold text-slate-700">¡Gracias por su compra!</p>
            <p>Emitido conforme a Providencia SNAT/2011/0071</p>
            <p>
              MaticPOS • Ref: {sale.receiptNumber}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="print:hidden flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-white" />
            <span>Imprimir Factura</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
