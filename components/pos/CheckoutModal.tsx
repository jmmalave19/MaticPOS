'use client';

import React, { useState, useMemo } from 'react';
import { Modal } from '../ui/Modal';
import { Currency } from '../../models/currency.model';
import { PaymentMethod, PAYMENT_METHOD_LABELS } from '../../models/sale.model';
import { Customer, normalizeCustomerDoc } from '../../models/customer.model';
import { AppSettings, DEFAULT_APP_SETTINGS } from '../../models/settings.model';
import { StorageService } from '../../services/storage.service';
import { useToast } from '../ui/ToastContext';
import {
  CreditCard,
  Banknote,
  Smartphone,
  ArrowRightLeft,
  Fingerprint,
  Coins,
  ShoppingBag,
  Clock,
  User,
  Search,
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  ChevronDown,
  ChevronUp,
  Calendar,
  FileText,
  Building2,
} from 'lucide-react';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalBase: number; // Monto total en Bolívares (moneda base)
  currencies: Currency[];
  baseCurrency: Currency;
  activeDisplayCurrency: Currency;
  formatAmount: (amount: number, code?: string) => string;
  formatBs: (amount: number) => string;
  formatUsd: (amount: number) => string;
  exchangeRateUsdToBs: number;
  customers: Customer[];
  onSaveCustomer: (data: {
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
  onConfirmSale: (params: {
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
  }) => { success: boolean; error?: string } | void;
}

const paymentIcons: Record<PaymentMethod, React.ComponentType<{ className?: string }>> = {
  efectivo: Banknote,
  divisa: Coins,
  tarjeta: CreditCard,
  pago_movil: Smartphone,
  biopago: Fingerprint,
  transferencia: ArrowRightLeft,
  cashea: ShoppingBag,
  credito: Clock,
  otro: CircleDot,
};

// Métodos habilitados para el abono inicial de una factura a crédito
const DOWN_PAYMENT_METHODS: PaymentMethod[] = [
  'efectivo',
  'divisa',
  'pago_movil',
  'tarjeta',
  'transferencia',
  'biopago',
  'otro',
];

function isPersonaJuridica(docId?: string): boolean {
  if (!docId) return false;
  const clean = docId.trim().toUpperCase();
  return clean.startsWith('J') || clean.startsWith('G');
}

function CheckoutFormContent({
  totalBase,
  currencies,
  baseCurrency,
  formatBs,
  formatUsd,
  exchangeRateUsdToBs,
  customers,
  onSaveCustomer,
  settings,
  onClose,
  onConfirmSale,
}: {
  totalBase: number;
  currencies: Currency[];
  baseCurrency: Currency;
  formatAmount: (amount: number, code?: string) => string;
  formatBs: (amount: number) => string;
  formatUsd: (amount: number) => string;
  exchangeRateUsdToBs: number;
  customers: Customer[];
  onSaveCustomer: (data: {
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
  onClose: () => void;
  onConfirmSale: (params: {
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
  }) => { success: boolean; error?: string } | void;
}) {
  const { error: toastError, success: toastSuccess } = useToast();

  // 1. Verificación de si los créditos están habilitados en ajustes
  const isCreditAllowed = !!settings?.allowCreditSales;

  // Modalidad de cobro: Pestaña Contado vs Crédito (por defecto contado)
  const [paymentType, setPaymentType] = useState<'contado' | 'credito'>('contado');

  // Step 1: Customer identification
  // Step 2: Payment method & finalization
  const [currentStep, setCurrentStep] = useState<'customer' | 'payment'>('customer');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Custom-select [V, J] and customer search state
  const [docType, setDocType] = useState<'V' | 'J'>('V');
  const [docSearchNumber, setDocSearchNumber] = useState<string>('');
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [isRegisteringNew, setIsRegisteringNew] = useState<boolean>(false);

  // Detalle de facturas pendientes desplegable
  const [showPendingInvoices, setShowPendingInvoices] = useState<boolean>(false);

  // New customer form state:
  // documento, nombre, teléfono, dirección, correo, persona natural/jurídica
  const [newPersonType, setNewPersonType] = useState<'natural' | 'juridica'>('natural');
  const [newCustomerDocType, setNewCustomerDocType] = useState<'V' | 'J'>('V');
  const [newCustomerDocNumber, setNewCustomerDocNumber] = useState<string>('');
  const [newCustomerName, setNewCustomerName] = useState<string>('');
  const [newCustomerPhone, setNewCustomerPhone] = useState<string>('');
  const [newCustomerAddress, setNewCustomerAddress] = useState<string>('');
  const [newCustomerEmail, setNewCustomerEmail] = useState<string>('');

  // Total in USD
  const totalUsd = useMemo(() => {
    if (exchangeRateUsdToBs <= 0) return 0;
    return Number((totalBase / exchangeRateUsdToBs).toFixed(2));
  }, [totalBase, exchangeRateUsdToBs]);

  // Available payment methods for CONTADO (excluding 'credito' which has its own tab)
  const contadoPaymentMethods = useMemo(() => {
    const list = settings?.enabledPaymentMethods && settings.enabledPaymentMethods.length > 0
      ? settings.enabledPaymentMethods
      : DEFAULT_APP_SETTINGS.enabledPaymentMethods;

    return list.filter((method) => method !== 'credito');
  }, [settings]);

  // Selected payment method for Contado
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => {
    return contadoPaymentMethods[0] || 'efectivo';
  });

  // Tendered amount for cash
  const [amountTenderedBs, setAmountTenderedBs] = useState<number>(totalBase);
  const [amountTenderedUsd, setAmountTenderedUsd] = useState<number>(totalUsd);

  // Cashea configuration: default 50% initial
  const [casheaInitialPercent, setCasheaInitialPercent] = useState<number>(50);

  // Cashea breakdown
  const casheaInitialBs = useMemo(() => {
    return Number(((totalBase * casheaInitialPercent) / 100).toFixed(2));
  }, [totalBase, casheaInitialPercent]);

  const casheaInitialUsd = useMemo(() => {
    if (exchangeRateUsdToBs <= 0) return 0;
    return Number((casheaInitialBs / exchangeRateUsdToBs).toFixed(2));
  }, [casheaInitialBs, exchangeRateUsdToBs]);

  const casheaRemainingBs = useMemo(() => {
    return Math.max(0, Number((totalBase - casheaInitialBs).toFixed(2)));
  }, [totalBase, casheaInitialBs]);

  const casheaInstallmentAmountBs = useMemo(() => {
    return Number((casheaRemainingBs / 3).toFixed(2));
  }, [casheaRemainingBs]);

  // Credit sale configuration (Pestaña Crédito)
  const [creditDays, setCreditDays] = useState<number>(15);
  const [hasCreditDownPayment, setHasCreditDownPayment] = useState<boolean>(false);
  const [creditDownPaymentBs, setCreditDownPaymentBs] = useState<number>(0);
  const [creditDownPaymentMethod, setCreditDownPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [creditDownPaymentRef, setCreditDownPaymentRef] = useState<string>('');

  // Facturas a crédito pendientes del cliente seleccionado
  const pendingCustomerInvoices = useMemo(() => {
    if (!selectedCustomer) return [];
    const targetDoc = normalizeCustomerDoc(selectedCustomer.docId);
    const allSales = StorageService.getSales();
    return allSales.filter((s) => {
      const isTargetCust = s.customerId === selectedCustomer.id ||
        (s.customerDoc && normalizeCustomerDoc(s.customerDoc) === targetDoc);
      const isCredit = s.isCreditSale || s.paymentMethod === 'credito';
      return isTargetCust && isCredit;
    });
  }, [selectedCustomer]);

  // Calculated credit due date
  const creditDueDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + creditDays);
    return d.toLocaleDateString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }, [creditDays]);

  // Net financed debt in Bs
  const netDebtAmountBs = useMemo(() => {
    if (!hasCreditDownPayment) return totalBase;
    return Math.max(0, Number((totalBase - creditDownPaymentBs).toFixed(2)));
  }, [totalBase, hasCreditDownPayment, creditDownPaymentBs]);

  // Net financed debt in USD
  const netDebtAmountUsd = useMemo(() => {
    if (exchangeRateUsdToBs <= 0) return 0;
    return Number((netDebtAmountBs / exchangeRateUsdToBs).toFixed(2));
  }, [netDebtAmountBs, exchangeRateUsdToBs]);

  // Notes
  const [notes, setNotes] = useState<string>('');

  // Switch between tabs: Contado vs Crédito
  const handleSelectPaymentType = (type: 'contado' | 'credito') => {
    if (type === 'credito' && !isCreditAllowed) {
      toastError('Las ventas a crédito no están habilitadas en Ajustes.');
      return;
    }
    setPaymentType(type);
    if (type === 'credito') {
      setPaymentMethod('credito');
    } else {
      if (paymentMethod === 'credito') {
        const firstContado = contadoPaymentMethods[0] || 'efectivo';
        setPaymentMethod(firstContado);
        if (firstContado === 'efectivo') setAmountTenderedBs(totalBase);
        if (firstContado === 'divisa') setAmountTenderedUsd(totalUsd);
      }
    }
  };

  // Detección automática de Persona Natural vs Jurídica al escribir en el buscador
  const handleDocInputChange = (inputVal: string) => {
    setDocSearchNumber(inputVal);
    if (hasSearched) setHasSearched(false);

    const trimmed = inputVal.trim().toUpperCase();
    if (trimmed.startsWith('J') || trimmed.startsWith('G')) {
      setDocType('J');
      setNewPersonType('juridica');
      setNewCustomerDocType('J');
    } else if (trimmed.startsWith('V') || trimmed.startsWith('E')) {
      setDocType('V');
      setNewPersonType('natural');
      setNewCustomerDocType('V');
    }
  };

  const handleDocTypeChange = (val: 'V' | 'J') => {
    setDocType(val);
    setNewPersonType(val === 'J' ? 'juridica' : 'natural');
    setNewCustomerDocType(val);
  };

  // Search customer handler: Al encontrar al cliente va inmediatamente a la vista de pagar
  const handleSearchCustomer = (overrideNumber?: string) => {
    let rawNumber = (overrideNumber !== undefined ? overrideNumber : docSearchNumber).trim();
    if (!rawNumber) {
      toastError('Por favor ingresa el documento del cliente.');
      return;
    }

    // Auto-detect if user typed prefix V or J in the input
    let searchType = docType;
    const prefixMatch = rawNumber.match(/^([VJEGP])[-.\s]*(.+)$/i);
    if (prefixMatch) {
      const p = prefixMatch[1].toUpperCase();
      searchType = (p === 'J' || p === 'G') ? 'J' : 'V';
      rawNumber = prefixMatch[2].trim();
      setDocType(searchType);
      setDocSearchNumber(rawNumber);
      setNewPersonType(searchType === 'J' ? 'juridica' : 'natural');
    }

    const cleanDigits = rawNumber.replace(/[\s.]/g, '');
    const fullDoc = `${searchType}-${cleanDigits}`;
    const normalized = normalizeCustomerDoc(fullDoc);

    const found = customers.find((c) => {
      const cNorm = normalizeCustomerDoc(c.docId);
      return (
        cNorm === normalized ||
        cNorm === `${searchType}-${cleanDigits}` ||
        c.docId.replace(/[\s.-]/g, '').toUpperCase() === `${searchType}${cleanDigits}`.toUpperCase()
      );
    });

    setHasSearched(true);
    if (found) {
      // INMEDIATAMENTE A LA VISTA DE PAGAR AL ENCONTRARLO
      setSelectedCustomer(found);
      setIsRegisteringNew(false);
      setCurrentStep('payment');
      toastSuccess(`Cliente ${found.name} seleccionado.`);
    } else {
      setIsRegisteringNew(true);
      const isJ = searchType === 'J';
      setNewPersonType(isJ ? 'juridica' : 'natural');
      setNewCustomerDocType(searchType);
      setNewCustomerDocNumber(cleanDigits);
      setNewCustomerName('');
      setNewCustomerPhone('');
      setNewCustomerAddress('');
      setNewCustomerEmail('');
    }
  };

  // Select existing customer: INMEDIATAMENTE A LA VISTA DE PAGAR
  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setCurrentStep('payment');
  };

  // Register and select new customer: INMEDIATAMENTE A LA VISTA DE PAGAR AL CREARLO
  const handleSaveNewCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNumber = newCustomerDocNumber.trim().replace(/[\s.]/g, '');
    if (!cleanNumber) {
      toastError('El documento del cliente es requerido.');
      return;
    }

    const fullDoc = `${newCustomerDocType}-${cleanNumber}`;
    const docClean = normalizeCustomerDoc(fullDoc);
    const nameClean = newCustomerName.trim();

    if (!nameClean) {
      toastError('El nombre o razón social es requerido.');
      return;
    }

    const saved = onSaveCustomer({
      docId: docClean,
      name: nameClean,
      phone: newCustomerPhone.trim() || undefined,
      address: newCustomerAddress.trim() || undefined,
      email: newCustomerEmail.trim() || undefined,
    });

    toastSuccess(`Cliente ${saved.name} registrado.`);
    setSelectedCustomer(saved);
    setIsRegisteringNew(false);
    setCurrentStep('payment');
  };

  // Change selected customer
  const handleChangeCustomer = () => {
    setSelectedCustomer(null);
    setCurrentStep('customer');
    setHasSearched(false);
    setIsRegisteringNew(false);
    setShowPendingInvoices(false);
  };

  // Payment validations
  const isCashBs = paymentType === 'contado' && paymentMethod === 'efectivo';
  const isCashUsd = paymentType === 'contado' && paymentMethod === 'divisa';
  const changeDueBs = isCashBs ? Math.max(0, Number((amountTenderedBs - totalBase).toFixed(2))) : 0;
  const changeDueUsd = isCashUsd ? Math.max(0, Number((amountTenderedUsd - totalUsd).toFixed(2))) : 0;

  const isExactOrSufficient = useMemo(() => {
    if (paymentType === 'credito') {
      if (hasCreditDownPayment && creditDownPaymentBs > totalBase) return false;
      return true;
    }
    if (isCashBs) return amountTenderedBs >= totalBase;
    if (isCashUsd) return amountTenderedUsd >= totalUsd;
    return true;
  }, [paymentType, hasCreditDownPayment, creditDownPaymentBs, totalBase, isCashBs, isCashUsd, amountTenderedBs, amountTenderedUsd, totalUsd]);

  // Submit sale
  const handleSubmitSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) {
      toastError('Debes seleccionar o registrar un cliente antes de facturar.');
      setCurrentStep('customer');
      return;
    }
    if (!isExactOrSufficient) {
      if (paymentType === 'credito' && hasCreditDownPayment && creditDownPaymentBs > totalBase) {
        toastError('El abono inicial no puede ser mayor al total de la factura.');
      } else {
        toastError('El monto entregado es insuficiente para cubrir la venta.');
      }
      return;
    }

    // Proceso para Crédito con especificación detallada del abono
    if (paymentType === 'credito') {
      const downPaymentMethodLabel = PAYMENT_METHOD_LABELS[creditDownPaymentMethod] || creditDownPaymentMethod;
      const creditNoteParts = [
        notes.trim(),
        `Venta a Crédito (${creditDays} días - Vence: ${creditDueDate})`,
        hasCreditDownPayment && creditDownPaymentBs > 0
          ? `Abono inicial: ${formatBs(creditDownPaymentBs)} pagado con ${downPaymentMethodLabel} ${creditDownPaymentRef.trim() ? `(Ref: ${creditDownPaymentRef.trim()})` : ''} • Restante a crédito: ${formatBs(netDebtAmountBs)}`
          : '100% Financiado a Crédito',
      ].filter(Boolean);

      onConfirmSale({
        paymentCurrency: baseCurrency,
        paymentMethod: 'credito',
        amountTenderedInCurrency: hasCreditDownPayment ? creditDownPaymentBs : 0,
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        customerDoc: selectedCustomer.docId,
        customerPhone: selectedCustomer.phone,
        customerAddress: selectedCustomer.address,
        isCreditSale: true,
        creditDownPaymentBs: hasCreditDownPayment ? creditDownPaymentBs : 0,
        creditDownPaymentUsd: hasCreditDownPayment
          ? (exchangeRateUsdToBs > 0 ? Number((creditDownPaymentBs / exchangeRateUsdToBs).toFixed(2)) : 0)
          : 0,
        creditDownPaymentMethod: hasCreditDownPayment ? creditDownPaymentMethod : undefined,
        creditDownPaymentRef: hasCreditDownPayment && creditDownPaymentRef.trim() ? creditDownPaymentRef.trim() : undefined,
        notes: creditNoteParts.join(' • '),
      });
      return;
    }

    // Proceso para Contado
    const usdCurrency = currencies.find((c) => c.code === 'USD') || {
      code: 'USD',
      symbol: '$',
      rateToBase: exchangeRateUsdToBs > 0 ? 1 / exchangeRateUsdToBs : 0,
      isBase: false,
      decimalPlaces: 2,
    };

    const paymentCurrency = isCashUsd ? (usdCurrency as Currency) : baseCurrency;
    const tendered = isCashBs
      ? amountTenderedBs
      : isCashUsd
      ? amountTenderedUsd
      : totalBase;

    onConfirmSale({
      paymentCurrency,
      paymentMethod,
      amountTenderedInCurrency: tendered,
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      customerDoc: selectedCustomer.docId,
      customerPhone: selectedCustomer.phone,
      customerAddress: selectedCustomer.address,
      casheaInitialBs: paymentMethod === 'cashea' ? casheaInitialBs : undefined,
      casheaInitialUsd: paymentMethod === 'cashea' ? casheaInitialUsd : undefined,
      casheaInstallments: paymentMethod === 'cashea' ? 3 : undefined,
      isCreditSale: false,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Hero Banner: Total a Cobrar */}
      <div className="p-4 bg-slate-900 text-white rounded-2xl flex flex-col items-center justify-center text-center shadow-xs">
        <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
          Total de la Venta
        </span>
        <span className="text-3xl font-extrabold tracking-tight mt-0.5">
          {formatBs(totalBase)}
        </span>
        <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
          <span className="font-semibold text-slate-300">
            {formatUsd(totalUsd)} USD
          </span>
          {exchangeRateUsdToBs > 0 && (
            <>
              <span>•</span>
              <span className="text-[11px]">
                Tasa: 1 USD = {formatBs(exchangeRateUsdToBs)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* 1. Pestaña de Cobro: Contado o Crédito (SOLO APARECE SI LOS CRÉDITOS ESTÁN HABILITADOS) */}
      {isCreditAllowed && (
        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => handleSelectPaymentType('contado')}
            className={`py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
              paymentType === 'contado'
                ? 'bg-white text-slate-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Banknote className="w-3.5 h-3.5 text-slate-700" />
            <span>Contado</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectPaymentType('credito')}
            className={`py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
              paymentType === 'credito'
                ? 'bg-white text-slate-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-slate-700" />
            <span>Crédito</span>
          </button>
        </div>
      )}

      {/* AVISO DE IDENTIFICACIÓN PARA CRÉDITO SI AÚN NO SE HA SELECCIONADO CLIENTE */}
      {isCreditAllowed && paymentType === 'credito' && !selectedCustomer && (
        <div className="px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2.5 text-xs text-amber-900">
          <Clock className="w-4 h-4 text-amber-700 shrink-0" />
          <span className="font-medium">
            Para facturar a <strong>crédito</strong>, selecciona o registra el cliente al que se cargará la cuenta corriente.
          </span>
        </div>
      )}

      {/* STEP 1: Selección de Cliente Requerida */}
      {currentStep === 'customer' && !selectedCustomer && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-slate-700" />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Identificación del Cliente
              </h3>
            </div>
            {/* Indicador de persona detectada automáticamente */}
            <span className="text-[11px] font-semibold text-slate-500">
              {docType === 'J' ? 'Persona Jurídica' : 'Persona Natural'}
            </span>
          </div>

          {/* Buscador de Cliente con Label "Cliente", sin pistas, con custom-select [V, J] y detección automática */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1.5">
              Cliente
            </label>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center border border-slate-200 rounded-xl bg-slate-50 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-800 focus-within:border-transparent transition-all overflow-hidden">
                {/* Custom-Select [V, J] integrado en el input */}
                <div className="relative border-r border-slate-200 bg-slate-100/70 shrink-0">
                  <select
                    value={docType}
                    onChange={(e) => handleDocTypeChange(e.target.value as 'V' | 'J')}
                    className="appearance-none bg-transparent pl-3 pr-6 py-2 text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                  >
                    <option value="V">V</option>
                    <option value="J">J</option>
                  </select>
                  <ChevronDown className="w-3 h-3 text-slate-500 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Input sin pistas (sin placeholder ni helper text) con auto-detección */}
                <input
                  type="text"
                  autoFocus
                  value={docSearchNumber}
                  onChange={(e) => handleDocInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSearchCustomer();
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-bold bg-transparent text-slate-900 focus:outline-none uppercase"
                />
              </div>

              <button
                type="button"
                onClick={() => handleSearchCustomer()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shrink-0 shadow-2xs cursor-pointer"
              >
                Buscar
              </button>
            </div>
          </div>

          {/* Formulario de Registro si no fue encontrado */}
          {isRegisteringNew && (
            <form onSubmit={handleSaveNewCustomer} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-bold text-slate-900">
                  Registrar Nuevo Cliente
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  Completa los 6 datos requeridos
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Persona Natural / Jurídica (detectada automáticamente) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Tipo de Persona <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={newPersonType}
                    onChange={(e) => {
                      const val = e.target.value as 'natural' | 'juridica';
                      setNewPersonType(val);
                      setNewCustomerDocType(val === 'juridica' ? 'J' : 'V');
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800"
                  >
                    <option value="natural">Persona Natural (V)</option>
                    <option value="juridica">Persona Jurídica (J)</option>
                  </select>
                </div>

                {/* 2. Documento con selector [V, J] */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Documento <span className="text-rose-600">*</span>
                  </label>
                  <div className="flex items-center border border-slate-200 rounded-xl bg-white focus-within:ring-2 focus-within:ring-slate-800 focus-within:border-transparent transition-all overflow-hidden">
                    <div className="relative border-r border-slate-200 bg-slate-100/70 shrink-0">
                      <select
                        value={newCustomerDocType}
                        onChange={(e) => {
                          const val = e.target.value as 'V' | 'J';
                          setNewCustomerDocType(val);
                          setNewPersonType(val === 'J' ? 'juridica' : 'natural');
                        }}
                        className="appearance-none bg-transparent pl-2.5 pr-5 py-2 text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                      >
                        <option value="V">V</option>
                        <option value="J">J</option>
                      </select>
                      <ChevronDown className="w-3 h-3 text-slate-500 absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    <input
                      type="text"
                      required
                      value={newCustomerDocNumber}
                      onChange={(e) => setNewCustomerDocNumber(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-bold bg-transparent text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                {/* 3. Nombre o Razón Social */}
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nombre o Razón Social <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800"
                  />
                </div>

                {/* 4. Teléfono */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    value={newCustomerPhone}
                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800"
                  />
                </div>

                {/* 5. Correo */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Correo
                  </label>
                  <input
                    type="email"
                    value={newCustomerEmail}
                    onChange={(e) => setNewCustomerEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800"
                  />
                </div>

                {/* 6. Dirección */}
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Dirección
                  </label>
                  <input
                    type="text"
                    value={newCustomerAddress}
                    onChange={(e) => setNewCustomerAddress(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisteringNew(false);
                    setHasSearched(false);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer"
                >
                  Guardar e ir a Pagar
                </button>
              </div>
            </form>
          )}

          {/* Listado de clientes recientes si no se ha buscado aún */}
          {!hasSearched && !isRegisteringNew && customers.length > 0 && (
            <div className="pt-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                Clientes Recientes ({customers.slice(0, 4).length})
              </span>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {customers.slice(0, 4).map((c) => {
                  const isJur = isPersonaJuridica(c.docId);
                  return (
                    <div
                      key={c.id}
                      onClick={() => handleSelectCustomer(c)}
                      className="p-2.5 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900 block leading-tight">
                            {c.name}
                          </span>
                          <span className="text-[9px] font-semibold text-slate-500 bg-slate-200/70 px-1.5 py-0.2 rounded">
                            {isJur ? 'Jurídica' : 'Natural'}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 block">
                          Doc: {c.docId}
                        </span>
                      </div>

                      <div className="text-right">
                        {(c.creditBalanceBs > 0 || c.creditBalanceUsd > 0) ? (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-md inline-block">
                            Deuda: {formatBs(c.creditBalanceBs)}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-emerald-700">
                            Al día
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Cliente Seleccionado y Opciones de Cobro (VISTA DE PAGAR DIRECTA) */}
      {selectedCustomer && (
        <form onSubmit={handleSubmitSale} className="space-y-4">
          {/* Tarjeta de cliente seleccionado con detección de persona y facturas pendientes */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {isPersonaJuridica(selectedCustomer.docId) ? (
                  <Building2 className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                ) : (
                  <User className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                      Cliente Seleccionado
                    </span>
                    <span className="text-[9px] font-bold text-slate-600 bg-slate-200/80 px-1.5 py-0.2 rounded">
                      {isPersonaJuridica(selectedCustomer.docId) ? 'Persona Jurídica' : 'Persona Natural'}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-900 block leading-tight mt-0.5">
                    {selectedCustomer.name}
                  </span>
                  <span className="text-[11px] text-slate-600 block mt-0.5">
                    Doc: {selectedCustomer.docId} {selectedCustomer.phone && `• Tlf: ${selectedCustomer.phone}`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleChangeCustomer}
                className="text-[11px] text-slate-600 hover:text-slate-900 font-semibold px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
              >
                Cambiar
              </button>
            </div>

            {/* 3. Búsqueda y visualización de facturas pendientes y saldo deudor */}
            <div className="pt-2 border-t border-slate-200/70 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-700" />
                  <span className="text-[11px] font-semibold text-slate-600">
                    Facturas Pendientes:
                  </span>
                  {pendingCustomerInvoices.length > 0 ? (
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                      {pendingCustomerInvoices.length} {pendingCustomerInvoices.length === 1 ? 'factura pendiente' : 'facturas pendientes'}
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium text-emerald-700">
                      Sin facturas pendientes (Al día)
                    </span>
                  )}
                </div>

                {/* Cuenta Vieja / Deuda Total */}
                {(selectedCustomer.creditBalanceBs > 0 || selectedCustomer.creditBalanceUsd > 0) && (
                  <span className="text-[10px] font-bold text-amber-900">
                    Deuda: {formatBs(selectedCustomer.creditBalanceBs)}
                  </span>
                )}
              </div>

              {/* Botón para desplegar historial de facturas a crédito si existen */}
              {pendingCustomerInvoices.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowPendingInvoices(!showPendingInvoices)}
                    className="text-[10px] font-bold text-slate-700 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <span>{showPendingInvoices ? 'Ocultar facturas pendientes' : 'Ver detalle de facturas pendientes'}</span>
                    {showPendingInvoices ? (
                      <ChevronUp className="w-3 h-3 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-3 h-3 text-slate-500" />
                    )}
                  </button>

                  {showPendingInvoices && (
                    <div className="mt-1.5 space-y-1 max-h-32 overflow-y-auto pr-1 bg-white p-2 rounded-xl border border-slate-200">
                      {pendingCustomerInvoices.map((inv) => (
                        <div
                          key={inv.id}
                          className="p-1.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between text-[11px]"
                        >
                          <div>
                            <span className="font-bold text-slate-900 block leading-tight">
                              {inv.receiptNumber}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {new Date(inv.timestamp).toLocaleDateString('es-VE')} {inv.notes ? `• ${inv.notes}` : ''}
                            </span>
                          </div>
                          <span className="font-bold text-slate-800">
                            {formatBs(inv.totalBs)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* VISTA SEGÚN PESTAÑA: CONTADO O CRÉDITO */}
          {paymentType === 'contado' ? (
            /* --- PESTAÑA DE COBRO DE CONTADO --- */
            <div className="space-y-4">
              {/* Selección de Método de Pago de Contado */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Método de Pago (Contado)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {contadoPaymentMethods.map((method) => {
                    const isSelected = paymentMethod === method;
                    const IconComp = paymentIcons[method] || CircleDot;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(method);
                          if (method === 'efectivo') setAmountTenderedBs(totalBase);
                          if (method === 'divisa') setAmountTenderedUsd(totalUsd);
                        }}
                        className={`p-2.5 rounded-xl text-left border flex items-center gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <IconComp className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-slate-700'}`} />
                        <span className="text-xs font-semibold truncate">
                          {PAYMENT_METHOD_LABELS[method]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 1. Cashea */}
              {paymentMethod === 'cashea' && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-slate-700" />
                      <span className="text-xs font-bold text-slate-900">
                        Plan de Cuotas Cashea
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-md">
                      Sin interés
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Porcentaje de Cuota Inicial:
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[40, 50, 60].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setCasheaInitialPercent(pct)}
                          className={`py-1.5 text-xs font-bold rounded-xl border transition-all ${
                            casheaInitialPercent === pct
                              ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {pct}% Inicial
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 bg-white p-3 rounded-xl border border-slate-200 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 font-medium">Cuota Inicial a pagar hoy:</span>
                      <span className="font-bold text-slate-900">
                        {formatBs(casheaInitialBs)}
                        {casheaInitialUsd > 0 && ` (${formatUsd(casheaInitialUsd)})`}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-slate-500 pt-1 border-t border-slate-100">
                      <span>Monto restante financiado:</span>
                      <span className="font-semibold text-slate-700">
                        {formatBs(casheaRemainingBs)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-slate-500 text-[11px]">
                      <span>Cuotas diferidas:</span>
                      <span className="font-semibold text-slate-700">
                        3 cuotas de {formatBs(casheaInstallmentAmountBs)} cada 14 días
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Efectivo en Bolívares */}
              {isCashBs && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">
                      Monto Recibido en Bs.
                    </label>
                    <button
                      type="button"
                      onClick={() => setAmountTenderedBs(totalBase)}
                      className="text-[11px] text-slate-700 font-semibold hover:underline cursor-pointer"
                    >
                      Monto Exacto
                    </button>
                  </div>

                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={amountTenderedBs || ''}
                    onChange={(e) => setAmountTenderedBs(parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2.5 text-base font-bold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800"
                  />

                  {/* Botones de montos sugeridos */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAmountTenderedBs(totalBase)}
                      className="px-2.5 py-1 text-[11px] font-bold bg-white border border-slate-300 rounded-lg hover:bg-slate-100 text-slate-800 shadow-2xs cursor-pointer"
                    >
                      Exacto ({formatBs(totalBase)})
                    </button>
                    {[
                      Math.ceil(totalBase / 10) * 10,
                      Math.ceil(totalBase / 50) * 50,
                      Math.ceil(totalBase / 100) * 100,
                      Math.ceil(totalBase / 500) * 500,
                    ]
                      .filter((denom, idx, arr) => denom > totalBase && arr.indexOf(denom) === idx)
                      .slice(0, 3)
                      .map((denom) => (
                        <button
                          key={denom}
                          type="button"
                          onClick={() => setAmountTenderedBs(denom)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          {formatBs(denom)}
                        </button>
                      ))}
                  </div>

                  {/* Cambio / Vuelto */}
                  <div className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-600">Cambio / Vuelto:</span>
                    <span
                      className={`text-sm font-bold ${
                        amountTenderedBs >= totalBase ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {amountTenderedBs >= totalBase
                        ? formatBs(changeDueBs)
                        : `Faltan ${formatBs(totalBase - amountTenderedBs)}`}
                    </span>
                  </div>
                </div>
              )}

              {/* 3. Divisa en Efectivo ($ USD) */}
              {isCashUsd && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">
                      Monto Recibido en Dólares ($ USD)
                    </label>
                    <button
                      type="button"
                      onClick={() => setAmountTenderedUsd(totalUsd)}
                      className="text-[11px] text-slate-700 font-semibold hover:underline cursor-pointer"
                    >
                      Monto Exacto (${totalUsd.toFixed(2)})
                    </button>
                  </div>

                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={amountTenderedUsd || ''}
                    onChange={(e) => setAmountTenderedUsd(parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2.5 text-base font-bold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800"
                  />

                  {/* Billetes rápidos USD */}
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 5, 10, 20, 50, 100]
                      .filter((b) => b >= totalUsd || b === 10 || b === 20 || b === 50)
                      .slice(0, 4)
                      .map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setAmountTenderedUsd(b)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          ${b}
                        </button>
                      ))}
                  </div>

                  {/* Cambio / Vuelto USD */}
                  <div className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200">
                    <span className="text-xs font-semibold text-slate-600">Cambio / Vuelto ($ USD):</span>
                    <span
                      className={`text-sm font-bold ${
                        amountTenderedUsd >= totalUsd ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {amountTenderedUsd >= totalUsd
                        ? `$ ${changeDueUsd.toFixed(2)}`
                        : `Faltan $ ${(totalUsd - amountTenderedUsd).toFixed(2)}`}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* --- PESTAÑA DE COBRO A CRÉDITO --- */
            <div className="space-y-3.5">
              <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-amber-950 font-bold text-xs">
                    <Clock className="w-4 h-4 text-amber-700" />
                    <span>Condiciones de Venta a Crédito</span>
                  </div>
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-md border border-amber-200">
                    Cuenta Corriente
                  </span>
                </div>

                {/* Desglose de Estado de Cuenta y saldo deudor */}
                <div className="bg-white p-3 rounded-xl border border-amber-200 text-xs space-y-2">
                  <div className="flex justify-between text-slate-600">
                    <span>Saldo actual deudor (Cuenta vieja):</span>
                    <span className="font-semibold text-slate-900">
                      {formatBs(selectedCustomer.creditBalanceBs || 0)}
                      {(selectedCustomer.creditBalanceUsd || 0) > 0 && ` (${formatUsd(selectedCustomer.creditBalanceUsd || 0)})`}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Monto de esta factura:</span>
                    <span className="font-bold text-slate-900">
                      +{formatBs(totalBase)} ({formatUsd(totalUsd)} USD)
                    </span>
                  </div>

                  {hasCreditDownPayment && creditDownPaymentBs > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>(-) Abono inicial ({PAYMENT_METHOD_LABELS[creditDownPaymentMethod]}):</span>
                      <span>-{formatBs(creditDownPaymentBs)}</span>
                    </div>
                  )}

                  <div className="flex justify-between font-bold text-amber-950 pt-2 border-t border-slate-100 text-sm">
                    <span>Nuevo Saldo Deudor Total:</span>
                    <span>
                      {formatBs((selectedCustomer.creditBalanceBs || 0) + netDebtAmountBs)}
                    </span>
                  </div>
                </div>

                {/* Selector de Plazo de Crédito */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-700" />
                      Plazo de Crédito
                    </label>
                    <span className="text-[11px] font-semibold text-slate-600">
                      Vence: <strong className="text-slate-900">{creditDueDate}</strong>
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[7, 15, 30, 45].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setCreditDays(days)}
                        className={`py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                          creditDays === days
                            ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {days} días
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Modalidad de Abono Inicial y Especificación de método/vía del abono */}
                <div className="pt-1">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      Abono Inicial / Anticipo:
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const nextState = !hasCreditDownPayment;
                        setHasCreditDownPayment(nextState);
                        if (!nextState) {
                          setCreditDownPaymentBs(0);
                          setCreditDownPaymentRef('');
                        }
                      }}
                      className="text-[10px] font-bold text-slate-700 hover:underline cursor-pointer"
                    >
                      {hasCreditDownPayment ? 'Quitar abono (100% crédito)' : '+ Registrar abono inicial'}
                    </button>
                  </div>

                  {hasCreditDownPayment && (
                    <div className="space-y-3 bg-white p-3 rounded-xl border border-slate-200">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Monto del Abono en Bs.
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            max={totalBase}
                            value={creditDownPaymentBs || ''}
                            onChange={(e) => setCreditDownPaymentBs(parseFloat(e.target.value) || 0)}
                            placeholder="0.00"
                            className="flex-1 px-3 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-800"
                          />
                          <button
                            type="button"
                            onClick={() => setCreditDownPaymentBs(Number((totalBase * 0.3).toFixed(2)))}
                            className="px-2.5 py-1.5 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
                          >
                            30%
                          </button>
                          <button
                            type="button"
                            onClick={() => setCreditDownPaymentBs(Number((totalBase * 0.5).toFixed(2)))}
                            className="px-2.5 py-1.5 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer"
                          >
                            50%
                          </button>
                        </div>
                      </div>

                      {/* Especificación de por dónde se hizo el abono */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          ¿Por dónde se hizo el abono? (Método de Pago)
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {DOWN_PAYMENT_METHODS.map((method) => {
                            const isSelected = creditDownPaymentMethod === method;
                            const IconComp = paymentIcons[method] || CircleDot;
                            return (
                              <button
                                key={method}
                                type="button"
                                onClick={() => setCreditDownPaymentMethod(method)}
                                className={`px-2 py-1.5 rounded-lg border text-left flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-slate-900 border-slate-900 text-white shadow-2xs'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <IconComp className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-slate-700'}`} />
                                <span className="truncate text-[11px]">
                                  {PAYMENT_METHOD_LABELS[method]}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Referencia del abono */}
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                          N° de Referencia / Comprobante del Abono (Opcional)
                        </label>
                        <input
                          type="text"
                          value={creditDownPaymentRef}
                          onChange={(e) => setCreditDownPaymentRef(e.target.value)}
                          placeholder="Ej: Ref. Bancaria 492104"
                          className="w-full px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-800"
                        />
                      </div>

                      <div className="text-[10px] text-slate-500 flex justify-between border-t border-slate-100 pt-1.5">
                        <span>Restante financiado en cuenta corriente:</span>
                        <strong className="text-slate-800">{formatBs(netDebtAmountBs)} ({formatUsd(netDebtAmountUsd)} USD)</strong>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Observaciones / Notas */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Observaciones / Referencia (Opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Referencia bancaria, orden de compra, acuerdo de pago..."
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800"
            />
          </div>

          {/* Botones de acción: Botón "Facturar" y "Cancelar" */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!isExactOrSufficient}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <span>Facturar</span>
              {paymentType === 'credito' && (
                <span className="text-[10px] font-medium text-slate-300">
                  (a Crédito)
                </span>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function CheckoutModal({
  isOpen,
  onClose,
  totalBase,
  currencies,
  baseCurrency,
  activeDisplayCurrency,
  formatAmount,
  formatBs,
  formatUsd,
  exchangeRateUsdToBs,
  customers,
  onSaveCustomer,
  settings,
  onConfirmSale,
}: CheckoutModalProps) {
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Cobrar factura"
      maxWidth="md"
    >
      <CheckoutFormContent
        key={`${totalBase}_${customers.length}_${settings?.allowCreditSales}`}
        totalBase={totalBase}
        currencies={currencies}
        baseCurrency={baseCurrency}
        formatAmount={formatAmount}
        formatBs={formatBs}
        formatUsd={formatUsd}
        exchangeRateUsdToBs={exchangeRateUsdToBs}
        customers={customers}
        onSaveCustomer={onSaveCustomer}
        settings={settings}
        onClose={onClose}
        onConfirmSale={onConfirmSale}
      />
    </Modal>
  );
}
