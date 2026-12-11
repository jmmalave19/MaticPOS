'use client';

import React, { useState } from 'react';
import { Product } from '../../models/product.model';
import { Currency } from '../../models/currency.model';
import { CartItem, PaymentMethod, Sale } from '../../models/sale.model';
import { Customer } from '../../models/customer.model';
import { AppSettings } from '../../models/settings.model';
import { CheckoutModal } from './CheckoutModal';
import { ReceiptModal } from './ReceiptModal';
import { CashRegisterOpenModal } from './CashRegisterOpenModal';
import { ConfirmationModal } from '../ui/ConfirmationModal';
import { useToast } from '../ui/ToastContext';
import { CartItemCard } from './CartItemCard';
import { OperatorCashRegister, WorkDaySession } from '../../models/session.model';
import { Store } from '../../models/auth.model';
import {
  Barcode,
  Percent,
  CreditCard,
  RotateCcw,
  Wallet,
  Lock
} from 'lucide-react';

interface POSViewProps {
  products: Product[];
  categories: string[];
  cart: CartItem[];
  subtotalBs: number;
  discountPercent: number;
  discountAmountBs: number;
  taxAmountBs?: number;
  totalBs: number;
  totalUsd: number;
  totalItemsCount: number;
  onAddToCart: (product: Product, quantity?: number) => { success: boolean; message?: string };
  onUpdateQuantity: (productId: string, qty: number) => void;
  onRemoveFromCart: (productId: string) => void;
  onClearCart: () => void;
  onSetDiscountPercent: (percent: number) => void;
  onCompleteSale: (params: {
    paymentCurrency: Currency;
    paymentMethod: PaymentMethod;
    amountTenderedInCurrency: number;
    customerId?: string;
    customerName?: string;
    customerDoc?: string;
    customerPhone?: string;
    customerAddress?: string;
    casheaInitialBs?: number;
    casheaInitialUsd?: number;
    casheaInstallments?: number;
    isCreditSale?: boolean;
    creditDownPaymentBs?: number;
    creditDownPaymentUsd?: number;
    creditDownPaymentMethod?: PaymentMethod;
    creditDownPaymentRef?: string;
    notes?: string;
  }) => { success: boolean; sale?: Sale; error?: string };
  lastCompletedSale: Sale | null;
  onCloseReceipt: () => void;
  baseCurrency: Currency;
  activeDisplayCurrency: Currency;
  currencies: Currency[];
  formatAmount: (amount: number, code?: string) => string;
  convertFromBase: (amount: number, code?: string) => number;
  formatBs: (amount: number) => string;
  formatUsd: (amount: number) => string;
  onNavigateToInventory: () => void;
  onNavigateToAddProduct: () => void;
  isDayOpen: boolean;
  isCashRegisterOpen: boolean;
  hasOperatorClosedRegisterToday?: boolean;
  hasSessionClosedToday?: boolean;
  activeSession?: WorkDaySession | null;
  currentOperatorRegister?: OperatorCashRegister | null;
  activeStore?: Store | null;
  operatorName?: string | null;
  onOpenCashRegister: (initialBs: number, initialUsd: number) => { success: boolean; error?: string };
  exchangeRateUsdToBs: number;
  customers?: Customer[];
  onSaveCustomer?: (data: {
    docId: string;
    name: string;
    phone?: string;
    address?: string;
    email?: string;
    creditBalanceBs?: number;
    creditBalanceUsd?: number;
    notes?: string;
  }) => Customer;
  settings?: AppSettings;
  searchTerm?: string;
  onSearchChange?: (term: string) => void;
  canModifyInvoice?: boolean;
}

export function POSView({
  cart,
  subtotalBs,
  discountPercent,
  discountAmountBs,
  taxAmountBs = 0,
  totalBs,
  totalUsd,
  totalItemsCount,
  onAddToCart,
  onUpdateQuantity,
  onRemoveFromCart,
  onClearCart,
  onSetDiscountPercent,
  onCompleteSale,
  lastCompletedSale,
  onCloseReceipt,
  baseCurrency,
  activeDisplayCurrency,
  currencies,
  formatAmount,
  formatBs,
  formatUsd,
  isDayOpen,
  isCashRegisterOpen,
  hasOperatorClosedRegisterToday = false,
  hasSessionClosedToday = false,
  activeSession = null,
  currentOperatorRegister = null,
  activeStore = null,
  operatorName = null,
  onOpenCashRegister,
  exchangeRateUsdToBs,
  customers = [],
  onSaveCustomer,
  settings,
  canModifyInvoice = true,
}: POSViewProps) {
  const { success, error: toastError, info } = useToast();

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [isDiscountPromptOpen, setIsDiscountPromptOpen] = useState(false);
  const [isCashOpenModalVisible, setIsCashOpenModalVisible] = useState(false);
  const [customDiscount, setCustomDiscount] = useState<number>(discountPercent);

  const canSell = isDayOpen && isCashRegisterOpen;

  const handleConfirmOpenCash = (initialBs: number, initialUsd: number) => {
    const res = onOpenCashRegister(initialBs, initialUsd);
    if (res.success) {
      success('Caja iniciada. Ya puedes registrar ventas.');
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleApplyDiscount = () => {
    const safeDisc = Math.min(100, Math.max(0, customDiscount));
    onSetDiscountPercent(safeDisc);
    setIsDiscountPromptOpen(false);
    if (safeDisc > 0) {
      info(`Descuento de ${safeDisc}% aplicado.`);
    } else {
      info('Descuento removido.');
    }
  };

  return (
    <div className={`flex flex-col gap-4 min-h-[calc(100vh-120px)] max-w-5xl mx-auto ${canSell && cart.length > 0 ? 'pb-64 sm:pb-60' : 'pb-24'}`}>
      {/* Contenedor Principal: Lista minimalista de productos en la venta */}
      <div className="flex-1 bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden flex flex-col">
        {/* Encabezado limpio de la lista de productos seleccionados */}
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full inline-block ${canSell ? 'bg-emerald-600' : 'bg-slate-400'}`} />
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
              Productos en Venta ({totalItemsCount})
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {canSell && (currentOperatorRegister || activeSession) && (
              <span className="hidden sm:inline text-[11px] font-medium text-slate-500">
                Fondo caja: {formatBs(currentOperatorRegister?.initialCashBs ?? activeSession?.initialCashBs ?? 0)} ·{' '}
                {formatUsd(currentOperatorRegister?.initialCashUsd ?? activeSession?.initialCashUsd ?? 0)}
              </span>
            )}
            {canSell && canModifyInvoice && cart.length > 0 && (
              <button
                type="button"
                onClick={() => setIsClearConfirmOpen(true)}
                className="text-xs text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                <span>Vaciar Venta</span>
              </button>
            )}
          </div>
        </div>

        {/* Contenido: Bloqueo por estado de caja o lista de productos */}
        {!isDayOpen ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 text-center text-slate-400 my-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
              <Lock className="w-6 h-6 text-slate-500" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 mb-1">
              {hasSessionClosedToday ? 'Caja cerrada por hoy' : 'Ventas no habilitadas'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
              {hasSessionClosedToday
                ? 'La jornada de hoy ha finalizado. Podrás iniciar caja nuevamente el día de mañana.'
                : 'El sistema de ventas aún no está habilitado para la jornada de hoy.'}
            </p>
          </div>
        ) : hasOperatorClosedRegisterToday ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 text-center text-slate-400 my-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
              <Lock className="w-6 h-6 text-slate-500" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 mb-1">
              Cuadre de caja realizado
            </h3>
            <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
              {operatorName ? `${operatorName}, tu caja` : 'Tu caja'} fue cerrada tras realizar el cuadre de caja en Reportes.
            </p>
          </div>
        ) : !isCashRegisterOpen ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 text-center my-auto space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
              <Wallet className="w-7 h-7 text-slate-700" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">
                Iniciar caja para vender
              </h3>
              <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                Indica los fondos iniciales disponibles en caja (Bs. y $) para comenzar a registrar ventas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsCashOpenModalVisible(true)}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs flex items-center gap-2 cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-white" />
              <span>Iniciar Caja</span>
            </button>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 text-center text-slate-400 my-auto">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
              <Barcode className="w-7 h-7 text-slate-500" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 mb-1">
              Caja lista para vender
            </h3>
            <p className="text-xs text-slate-500 max-w-sm">
              Escanea un código de barras con el lector superior o ingresa el código/nombre arriba para agregar productos a esta venta.
            </p>
          </div>
        ) : (
          <div className="p-3 sm:p-4 space-y-2.5 overflow-y-auto">
            {cart.map((item) => (
              <CartItemCard
                key={item.product.id}
                item={item}
                formatBs={formatBs}
                formatUsd={formatUsd}
                exchangeRateUsdToBs={exchangeRateUsdToBs}
                onUpdateQuantity={onUpdateQuantity}
                onAddToCart={onAddToCart}
                onRemoveFromCart={onRemoveFromCart}
                onStockError={(msg) => toastError(msg)}
                canModifyInvoice={canModifyInvoice}
              />
            ))}
          </div>
        )}
      </div>

      {/* Tarjeta fija en pantalla con los totales y el botón de cobrar (Ubicada por encima de la barra de navegación: bottom-[96px]) */}
      {canSell && cart.length > 0 && (
        <div className="fixed bottom-[96px] sm:bottom-[96px] left-0 right-0 z-30 px-3 pb-1 pointer-events-none">
          <div className="max-w-5xl mx-auto pointer-events-auto">
            <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.12)] p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                {/* Desglose de totales y descuento */}
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="text-slate-500">Subtotal:</span>
                    <span className="font-semibold text-slate-800">{formatBs(subtotalBs)}</span>

                    <button
                      type="button"
                      onClick={() => {
                        setCustomDiscount(discountPercent);
                        setIsDiscountPromptOpen(true);
                      }}
                      className="text-slate-600 hover:text-slate-900 hover:underline flex items-center gap-1 cursor-pointer font-medium ml-1"
                    >
                      <Percent className="w-3 h-3 text-slate-600" />
                      <span>Desc ({discountPercent}%):</span>
                    </button>
                    {discountAmountBs > 0 && (
                      <span className="text-emerald-600 font-bold">
                        -{formatBs(discountAmountBs)}
                      </span>
                    )}
                    {settings?.iva?.enabled && !settings?.iva?.pricesIncludeIva && taxAmountBs > 0 && (
                      <span className="text-slate-600 font-semibold">
                        +IVA {formatBs(taxAmountBs)}
                      </span>
                    )}
                  </div>

                  {exchangeRateUsdToBs > 0 && (
                    <div className="text-[11px] text-slate-400">
                      Tasa: {formatBs(exchangeRateUsdToBs)}/USD
                    </div>
                  )}
                </div>

                {/* Total destacado */}
                <div className="text-right shrink-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Total
                  </span>
                  <span className="text-xl sm:text-2xl font-black text-slate-900 block leading-tight">
                    {formatBs(totalBs)}
                  </span>
                  <span className="text-xs text-slate-500 font-semibold block">
                    {formatUsd(totalUsd)}
                  </span>
                </div>
              </div>

              {/* Botón de cobrar fijo */}
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(true)}
                className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-4 h-4 text-white" />
                <span>Cobrar Venta ({formatBs(totalBs)})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Cobro y Facturación */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        totalBase={totalBs}
        currencies={currencies}
        baseCurrency={baseCurrency}
        activeDisplayCurrency={activeDisplayCurrency}
        formatAmount={formatAmount}
        formatBs={formatBs}
        formatUsd={formatUsd}
        exchangeRateUsdToBs={exchangeRateUsdToBs}
        customers={customers}
        onSaveCustomer={onSaveCustomer || (() => ({} as Customer))}
        settings={settings}
        onConfirmSale={(params) => {
          const res = onCompleteSale(params);
          if (res.success) {
            setIsCheckoutOpen(false);
            success('Venta facturada correctamente.');
          } else if (res.error) {
            toastError(res.error);
          }
          return res;
        }}
      />

      {/* Modal de Apertura de Caja (Fondos Iniciales) */}
      <CashRegisterOpenModal
        isOpen={isCashOpenModalVisible}
        onClose={() => setIsCashOpenModalVisible(false)}
        onConfirmOpen={handleConfirmOpenCash}
        operatorName={operatorName}
      />

      {/* Modal de Recibo / Ticket de Venta */}
      <ReceiptModal
        isOpen={!!lastCompletedSale}
        sale={lastCompletedSale}
        store={activeStore}
        onClose={onCloseReceipt}
        baseCurrencyCode={baseCurrency?.symbol || 'Bs.'}
      />

      {/* Modal de confirmación para vaciar la venta */}
      <ConfirmationModal
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        onConfirm={() => {
          onClearCart();
          setIsClearConfirmOpen(false);
          info('Venta vaciada.');
        }}
        title="Vaciar Productos Seleccionados"
        message="¿Estás seguro de que deseas quitar todos los productos de esta venta?"
        confirmText="Vaciar"
        isDestructive
      />

      {/* Modal de configuración de descuento */}
      {isDiscountPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Aplicar Descuento a la Venta
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Ingresa el porcentaje de descuento global (0% a 100%).
            </p>

            <div className="flex items-center gap-2 mb-4">
              <input
                type="number"
                min="0"
                max="100"
                value={customDiscount}
                onChange={(e) => setCustomDiscount(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-bold text-slate-900"
              />
              <span className="text-sm font-bold text-slate-500">%</span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsDiscountPromptOpen(false)}
                className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleApplyDiscount}
                className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                Aplicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
