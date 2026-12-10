'use client';

import React, { useState } from 'react';
import {
  AppSettings,
  CommissionSettings,
  ExchangeRateMode,
  IvaSettings,
  TaxRate,
  DEFAULT_TAX_RATES,
} from '../../models/settings.model';
import { PaymentMethod } from '../../models/sale.model';
import { StorageService } from '../../services/storage.service';
import { useToast } from '../ui/ToastContext';
import {
  Percent,
  Coins,
  Download,
  Upload,
  Check,
  RefreshCw,
  CreditCard,
  Banknote,
  Smartphone,
  ArrowRightLeft,
  Fingerprint,
  ShoppingBag,
  Clock,
  Receipt,
  Plus,
  Trash2,
} from 'lucide-react';
import { PWAInstallButton } from '../ui/PWAInstallButton';

interface OperationsSettingsViewProps {
  settings: AppSettings;
  isSyncingRate?: boolean;
  onUpdateExchangeRate: (rate: number) => void;
  onSetExchangeRateMode?: (mode: ExchangeRateMode, manualRate?: number) => Promise<void> | void;
  onSyncOfficialRate?: () => Promise<{ success: boolean; rate?: number; error?: string }>;
  onUpdateCommission: (commission: CommissionSettings) => void;
  onUpdateIvaSettings?: (iva: IvaSettings) => void;
  onUpdateCreditSettings?: (allowCreditSales: boolean) => void;
  onUpdateEnabledPaymentMethods?: (methods: PaymentMethod[]) => void;
  onDataRestored?: () => void;
  formatBs: (amount: number) => string;
}

function formatSyncDate(isoString?: string): string {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return isoString;
  }
}

export function OperationsSettingsView({
  settings,
  isSyncingRate = false,
  onUpdateExchangeRate,
  onSetExchangeRateMode,
  onSyncOfficialRate,
  onUpdateCommission,
  onUpdateIvaSettings,
  onUpdateCreditSettings,
  onUpdateEnabledPaymentMethods,
  onDataRestored,
  formatBs,
}: OperationsSettingsViewProps) {
  const { success, error: toastError } = useToast();

  // Local states for settings fields
  const [rateMode, setRateMode] = useState<ExchangeRateMode>(settings.exchangeRateMode || 'manual');
  const [rateInput, setRateInput] = useState<string>(settings.exchangeRateUsdToBs.toString());
  const [commissionEnabled, setCommissionEnabled] = useState<boolean>(settings.commission.enabled);
  const [commissionRate, setCommissionRate] = useState<string>(settings.commission.ratePercent.toString());
  const [commissionTarget, setCommissionTarget] = useState<'total_sales' | 'gross_profit'>(settings.commission.target);
  const [ivaEnabled, setIvaEnabled] = useState<boolean>(settings.iva?.enabled ?? true);
  const [ivaDefaultRate, setIvaDefaultRate] = useState<string>((settings.iva?.defaultRatePercent ?? 16).toString());
  const [pricesIncludeIva, setPricesIncludeIva] = useState<boolean>(settings.iva?.pricesIncludeIva ?? true);
  const [taxRates, setTaxRates] = useState<TaxRate[]>(
    settings.iva?.rates && settings.iva.rates.length > 0
      ? settings.iva.rates
      : DEFAULT_TAX_RATES
  );
  const [newTaxName, setNewTaxName] = useState<string>('');
  const [newTaxRateStr, setNewTaxRateStr] = useState<string>('');
  const [creditSalesEnabled, setCreditSalesEnabled] = useState<boolean>(settings.allowCreditSales ?? false);
  const [enabledMethods, setEnabledMethods] = useState<PaymentMethod[]>(
    settings.enabledPaymentMethods && settings.enabledPaymentMethods.length > 0
      ? settings.enabledPaymentMethods
      : ['efectivo', 'divisa', 'tarjeta', 'pago_movil', 'biopago', 'transferencia', 'cashea']
  );

  // Track previous settings prop to adjust local state on external changes during render
  const [prevSettings, setPrevSettings] = useState(settings);
  if (prevSettings !== settings) {
    setPrevSettings(settings);
    setRateInput(settings.exchangeRateUsdToBs.toString());
    setRateMode(settings.exchangeRateMode || 'manual');
    setCreditSalesEnabled(settings.allowCreditSales ?? false);
    if (settings.enabledPaymentMethods && settings.enabledPaymentMethods.length > 0) {
      setEnabledMethods(settings.enabledPaymentMethods);
    }
    setCommissionEnabled(settings.commission.enabled);
    setCommissionRate(settings.commission.ratePercent.toString());
    setCommissionTarget(settings.commission.target);
    setIvaEnabled(settings.iva?.enabled ?? true);
    setIvaDefaultRate((settings.iva?.defaultRatePercent ?? 16).toString());
    setPricesIncludeIva(settings.iva?.pricesIncludeIva ?? true);
    if (settings.iva?.rates && settings.iva.rates.length > 0) {
      setTaxRates(settings.iva.rates);
    }
  }

  const persistIvaConfig = (
    enabledVal: boolean,
    defaultRateVal: number,
    includeIvaVal: boolean,
    ratesVal: TaxRate[]
  ) => {
    const updated: IvaSettings = {
      enabled: enabledVal,
      defaultRatePercent: defaultRateVal,
      pricesIncludeIva: includeIvaVal,
      rates: ratesVal,
    };
    if (onUpdateIvaSettings) {
      onUpdateIvaSettings(updated);
    }
  };

  const handleToggleIva = (enabled: boolean) => {
    setIvaEnabled(enabled);
    const rateVal = parseFloat(ivaDefaultRate) || 0;
    persistIvaConfig(enabled, rateVal, pricesIncludeIva, taxRates);
    if (enabled) {
      success('Cálculo de IVA activado.');
    } else {
      success('Cálculo de IVA desactivado.');
    }
  };

  const handleAddTaxRate = () => {
    const cleanName = newTaxName.trim();
    const rateNum = parseFloat(newTaxRateStr);
    if (!cleanName) {
      toastError('Ingresa un nombre para el impuesto (ej. IVA Especial).');
      return;
    }
    if (isNaN(rateNum) || rateNum < 0 || rateNum > 100) {
      toastError('El porcentaje del impuesto debe estar entre 0 y 100%.');
      return;
    }

    const newRate: TaxRate = {
      id: `tax_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: `${cleanName} (${rateNum}%)`,
      ratePercent: rateNum,
      isDefault: false,
    };

    const nextRates = [...taxRates, newRate];
    setTaxRates(nextRates);
    setNewTaxName('');
    setNewTaxRateStr('');
    persistIvaConfig(ivaEnabled, parseFloat(ivaDefaultRate) || 16, pricesIncludeIva, nextRates);
    success(`Impuesto "${newRate.name}" agregado.`);
  };

  const handleSetDefaultTaxRate = (taxId: string) => {
    const target = taxRates.find((t) => t.id === taxId);
    if (!target) return;
    const nextRates = taxRates.map((t) => ({
      ...t,
      isDefault: t.id === taxId,
    }));
    setTaxRates(nextRates);
    setIvaDefaultRate(String(target.ratePercent));
    persistIvaConfig(ivaEnabled, target.ratePercent, pricesIncludeIva, nextRates);
    success(`"${target.name}" establecido como impuesto predeterminado.`);
  };

  const handleRemoveTaxRate = (taxId: string) => {
    if (taxRates.length <= 1) {
      toastError('Debe haber al menos un impuesto configurado.');
      return;
    }
    const target = taxRates.find((t) => t.id === taxId);
    let nextRates = taxRates.filter((t) => t.id !== taxId);
    let nextDefaultRate = parseFloat(ivaDefaultRate) || 16;

    if (target?.isDefault && nextRates.length > 0) {
      nextRates = nextRates.map((t, idx) => ({
        ...t,
        isDefault: idx === 0,
      }));
      nextDefaultRate = nextRates[0].ratePercent;
      setIvaDefaultRate(String(nextDefaultRate));
    }

    setTaxRates(nextRates);
    persistIvaConfig(ivaEnabled, nextDefaultRate, pricesIncludeIva, nextRates);
    success('Impuesto eliminado.');
  };

  const handleSaveIva = (e: React.FormEvent) => {
    e.preventDefault();
    const rateVal = parseFloat(ivaDefaultRate) || 0;
    if (rateVal < 0 || rateVal > 100) {
      toastError('La tasa de IVA debe estar entre 0 y 100%.');
      return;
    }
    persistIvaConfig(ivaEnabled, rateVal, pricesIncludeIva, taxRates);
    success('Configuración de IVA guardada.');
  };

  const handleToggleCreditSales = (enabled: boolean) => {
    setCreditSalesEnabled(enabled);
    if (onUpdateCreditSettings) {
      onUpdateCreditSettings(enabled);
    }
    if (enabled) {
      success('Ventas a crédito activadas. Ahora podrás registrar compras a crédito en el punto de venta.');
    } else {
      success('Ventas a crédito desactivadas.');
    }
  };

  const handleTogglePaymentMethod = (method: PaymentMethod) => {
    let nextMethods: PaymentMethod[];
    if (enabledMethods.includes(method)) {
      if (enabledMethods.length <= 1) {
        toastError('Debe existir al menos un método de pago habilitado.');
        return;
      }
      nextMethods = enabledMethods.filter((m) => m !== method);
    } else {
      nextMethods = [...enabledMethods, method];
    }
    setEnabledMethods(nextMethods);
    if (onUpdateEnabledPaymentMethods) {
      onUpdateEnabledPaymentMethods(nextMethods);
    }
    success('Métodos de pago actualizados.');
  };

  const handleModeChange = async (newMode: ExchangeRateMode) => {
    setRateMode(newMode);
    if (onSetExchangeRateMode) {
      if (newMode === 'manual') {
        const parsed = parseFloat(rateInput);
        await onSetExchangeRateMode('manual', !isNaN(parsed) && parsed > 0 ? parsed : undefined);
      } else {
        await onSetExchangeRateMode('auto');
        if (onSyncOfficialRate) {
          const res = await onSyncOfficialRate();
          if (res.success && res.rate) {
            success(`Tasa oficial sincronizada: 1 USD = ${formatBs(res.rate)}.`);
          } else if (res.error) {
            toastError(res.error);
          }
        }
      }
    }
  };

  const handleSaveManualRate = (e: React.FormEvent) => {
    e.preventDefault();
    const rate = parseFloat(rateInput);
    if (isNaN(rate) || rate <= 0) {
      toastError('La tasa de cambio debe ser un número positivo.');
      return;
    }
    onUpdateExchangeRate(rate);
    success(`Tasa del día actualizada: 1 USD = ${formatBs(rate)}.`);
  };

  const handleTriggerSync = async () => {
    if (!onSyncOfficialRate) return;
    const res = await onSyncOfficialRate();
    if (res.success && res.rate) {
      success(`Tasa oficial actualizada: 1 USD = ${formatBs(res.rate)}.`);
    } else {
      toastError(res.error || 'No se pudo actualizar la tasa oficial.');
    }
  };

  const handleSaveCommission = (e: React.FormEvent) => {
    e.preventDefault();
    const rateVal = parseFloat(commissionRate) || 0;
    if (rateVal < 0 || rateVal > 100) {
      toastError('El porcentaje de comisión debe estar entre 0 y 100%.');
      return;
    }

    const updated: CommissionSettings = {
      enabled: commissionEnabled,
      ratePercent: rateVal,
      target: commissionTarget,
    };
    onUpdateCommission(updated);
    success('Configuración de comisiones guardada.');
  };

  const handleExportBackup = () => {
    const json = StorageService.exportFullBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Respaldo_StockVenta_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    success('Copia de seguridad descargada.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = StorageService.importFullBackup(content);
      if (res.success) {
        success(res.message);
        if (onDataRestored) onDataRestored();
      } else {
        toastError(res.message);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      {/* 1. Tasa de Cambio del Día (USD a Bs) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2">
          <Coins className="w-4 h-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            Tasa de Cambio (USD a Bs)
          </h2>
        </div>

        <p className="text-xs text-slate-500">
          La moneda base del sistema es el Bolívar (Bs.). Selecciona cómo deseas fijar la tasa de cambio para calcular los precios del catálogo y del punto de venta.
        </p>

        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => handleModeChange('manual')}
            className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              rateMode === 'manual'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Manual
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('auto')}
            className={`py-2 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              rateMode === 'auto'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Automática (Dólar Oficial)
          </button>
        </div>

        {rateMode === 'manual' ? (
          <form onSubmit={handleSaveManualRate} className="flex gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                1 USD =
              </span>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                placeholder="0.00"
                className="w-full pl-16 pr-12 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-bold text-slate-900"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                Bs.
              </span>
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-white" />
              <span>Guardar Tasa</span>
            </button>
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="font-bold text-slate-900">
                1 USD = {formatBs(settings.exchangeRateUsdToBs)}
              </span>
              <span className="text-slate-400">•</span>
              <span className="text-slate-600">Dólar Oficial (BCV)</span>
              {settings.exchangeRateLastSync && (
                <>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-500">
                    Sincronizado: {formatSyncDate(settings.exchangeRateLastSync)}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleTriggerSync}
              disabled={isSyncingRate}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-white ${isSyncingRate ? 'animate-spin' : ''}`} />
              <span>{isSyncingRate ? 'Consultando...' : 'Actualizar ahora'}</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Impuesto al Valor Agregado (IVA) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Impuesto al Valor Agregado (IVA)
            </h2>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <span className="text-xs font-semibold text-slate-700">
              {ivaEnabled ? 'Habilitado' : 'Deshabilitado'}
            </span>
            <div className="relative inline-flex items-center">
              <input
                type="checkbox"
                role="switch"
                aria-checked={ivaEnabled}
                checked={ivaEnabled}
                onChange={(e) => handleToggleIva(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-slate-900 transition-colors" />
            </div>
          </label>
        </div>

        <p className="text-xs text-slate-500">
          Controla la tasa impositiva predeterminada para inventario y define si los precios registrados incluyen el IVA o se calculan al cobrar.
        </p>

        {ivaEnabled && (
          <form onSubmit={handleSaveIva} className="space-y-4 pt-1 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tasa General de IVA (%)
              </label>
              <div className="relative w-40">
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  required
                  value={ivaDefaultRate}
                  onChange={(e) => setIvaDefaultRate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-bold text-slate-900"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                  %
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Tasa estándar para productos gravables (en Venezuela 16%). Puedes fijar tasas individuales por producto.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Modalidad de Precios de Venta:
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label
                  className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                    pricesIncludeIva
                      ? 'border-slate-800 bg-slate-50/80 shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="pricesIncludeIva"
                    checked={pricesIncludeIva}
                    onChange={() => setPricesIncludeIva(true)}
                    className="mt-0.5 text-slate-900 focus:ring-slate-800"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Precios con IVA incluido (Bruto)
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      El precio fijado al producto es el valor final a pagar. El sistema desglosa automáticamente la base imponible y el IVA.
                    </span>
                  </div>
                </label>

                <label
                  className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                    !pricesIncludeIva
                      ? 'border-slate-800 bg-slate-50/80 shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="pricesIncludeIva"
                    checked={!pricesIncludeIva}
                    onChange={() => setPricesIncludeIva(false)}
                    className="mt-0.5 text-slate-900 focus:ring-slate-800"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Precios netos (IVA agregado)
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      El precio fijado no contiene impuesto; el IVA se sumará como un recargo adicional sobre el total en la factura/ticket.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">
                  Impuestos / Alícuotas Configuradas
                </label>
                <span className="text-[11px] text-slate-500">
                  Disponibles en formulario de productos
                </span>
              </div>

              <div className="space-y-1.5">
                {taxRates.map((tr) => (
                  <div
                    key={tr.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all ${
                      tr.isDefault
                        ? 'border-slate-800 bg-slate-50/80'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-bold text-slate-900 bg-slate-200/70 px-2 py-0.5 rounded-md shrink-0">
                        {tr.ratePercent}%
                      </span>
                      <span className="text-xs font-semibold text-slate-800 truncate">
                        {tr.name}
                      </span>
                      {tr.isDefault && (
                        <span className="text-[10px] font-bold text-slate-700 bg-slate-200/80 px-1.5 py-0.5 rounded shrink-0">
                          Predeterminado
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!tr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultTaxRate(tr.id)}
                          className="px-2 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                        >
                          Predeterminar
                        </button>
                      )}
                      {taxRates.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTaxRate(tr.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Eliminar impuesto"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-slate-700" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  value={newTaxName}
                  onChange={(e) => setNewTaxName(e.target.value)}
                  placeholder="Nombre (ej. IVA Especial)"
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                />
                <div className="flex gap-2">
                  <div className="relative w-24">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      max="100"
                      value={newTaxRateStr}
                      onChange={(e) => setNewTaxRateStr(e.target.value)}
                      placeholder="%"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-bold text-slate-900"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500">
                      %
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddTaxRate}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl border border-slate-200 transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-slate-700" />
                    <span>Agregar</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer"
              >
                Guardar Configuración de IVA
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 3. Configuración de Comisión */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Percent className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Cálculo de Comisión
            </h2>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <span className="text-xs font-semibold text-slate-700">
              {commissionEnabled ? 'Activada' : 'Desactivada'}
            </span>
            <div className="relative inline-flex items-center">
              <input
                type="checkbox"
                role="switch"
                aria-checked={commissionEnabled}
                checked={commissionEnabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setCommissionEnabled(checked);
                  if (!checked) {
                    const rateVal = parseFloat(commissionRate) || 0;
                    onUpdateCommission({
                      enabled: false,
                      ratePercent: rateVal,
                      target: commissionTarget,
                    });
                    success('Cálculo de comisión desactivado.');
                  }
                }}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-slate-900 transition-colors" />
            </div>
          </label>
        </div>

        <p className="text-xs text-slate-500">
          Permite calcular automáticamente la comisión correspondiente en los reportes diarios y cierre de jornada.
        </p>

        {commissionEnabled && (
          <form onSubmit={handleSaveCommission} className="space-y-4 pt-1 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Porcentaje de Comisión (%)
              </label>
              <div className="relative w-40">
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  required
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-bold text-slate-900"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                  %
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Base de Aplicación de la Comisión:
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label
                  className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                    commissionTarget === 'total_sales'
                      ? 'border-slate-800 bg-slate-50/80 shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="commissionTarget"
                    value="total_sales"
                    checked={commissionTarget === 'total_sales'}
                    onChange={() => setCommissionTarget('total_sales')}
                    className="mt-0.5 text-slate-900 focus:ring-slate-800"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Total en Ventas Brutas
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Aplica el {commissionRate}% sobre el monto total facturado en el día.
                    </span>
                  </div>
                </label>

                <label
                  className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                    commissionTarget === 'gross_profit'
                      ? 'border-slate-800 bg-slate-50/80 shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="commissionTarget"
                    value="gross_profit"
                    checked={commissionTarget === 'gross_profit'}
                    onChange={() => setCommissionTarget('gross_profit')}
                    className="mt-0.5 text-slate-900 focus:ring-slate-800"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Ganancias de Ventas (Utilidad)
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Aplica el {commissionRate}% sobre el margen de ganancia (Venta menos Costo).
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer"
              >
                Guardar Comisión
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 4. Ventas a Crédito (Clientes / Cuentas Corrientes) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Ventas a Crédito (Clientes y Cuentas Corrientes)
            </h2>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <span className="text-xs font-semibold text-slate-700">
              {creditSalesEnabled ? 'Habilitadas' : 'Deshabilitadas'}
            </span>
            <div className="relative inline-flex items-center">
              <input
                type="checkbox"
                role="switch"
                aria-checked={creditSalesEnabled}
                checked={creditSalesEnabled}
                onChange={(e) => handleToggleCreditSales(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-slate-900 transition-colors" />
            </div>
          </label>
        </div>

        <p className="text-xs text-slate-500">
          Permite que los clientes identificados puedan comprar a crédito, registrando el monto en su saldo deudor para su posterior cobro.
        </p>

        {creditSalesEnabled && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 flex items-start gap-2">
            <span className="font-medium block">
              Las ventas a crédito quedan vinculadas obligatoriamente al documento del cliente y acumulan saldo deudor en su ficha.
            </span>
          </div>
        )}
      </div>

      {/* 5. Métodos de Pago Habilitados */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">
            Métodos de Pago Habilitados
          </h2>
        </div>

        <p className="text-xs text-slate-500">
          Activa o desactiva las formas de pago que tu negocio acepta en la ventana de cobro del punto de venta (POS).
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {[
            { id: 'efectivo' as PaymentMethod, name: 'Efectivo (Bs.)', desc: 'Moneda nacional en efectivo', icon: Banknote },
            { id: 'divisa' as PaymentMethod, name: 'Divisa ($ USD)', desc: 'Dólares estadounidenses en efectivo', icon: Coins },
            { id: 'pago_movil' as PaymentMethod, name: 'Pago Móvil', desc: 'Transferencia interbancaria inmediata C2P / P2P', icon: Smartphone },
            { id: 'tarjeta' as PaymentMethod, name: 'Tarjeta / Punto de Venta', desc: 'Tarjetas de débito y crédito por terminal POS', icon: CreditCard },
            { id: 'biopago' as PaymentMethod, name: 'BioPago', desc: 'Autenticación huella dactilar BDV', icon: Fingerprint },
            { id: 'transferencia' as PaymentMethod, name: 'Transferencia Bancaria', desc: 'Depósitos y transferencias a cuentas de empresa', icon: ArrowRightLeft },
            { id: 'cashea' as PaymentMethod, name: 'Cashea', desc: 'Compra ahora y paga en cuotas sin interés', icon: ShoppingBag },
            { id: 'credito' as PaymentMethod, name: 'Crédito (Cuenta Corriente)', desc: 'Cargado al saldo pendiente del cliente', icon: Clock },
          ].map((item) => {
            const isEnabled = enabledMethods.includes(item.id);
            const IconComp = item.icon;
            const isCreditDisabledByMaster = item.id === 'credito' && !creditSalesEnabled;

            return (
              <div
                key={item.id}
                onClick={() => {
                  if (isCreditDisabledByMaster) {
                    toastError('Primero debes habilitar las ventas a crédito en la sección superior.');
                    return;
                  }
                  handleTogglePaymentMethod(item.id);
                }}
                className={`p-3 rounded-xl border flex items-start justify-between gap-3 cursor-pointer transition-all ${
                  isEnabled && !isCreditDisabledByMaster
                    ? 'border-slate-800 bg-slate-50/70 shadow-2xs'
                    : 'border-slate-200 bg-white opacity-60 hover:opacity-100 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <IconComp className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block leading-tight">
                      {item.name}
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5 leading-snug">
                      {item.desc}
                    </span>
                    {isCreditDisabledByMaster && (
                      <span className="text-[10px] text-amber-700 font-semibold block mt-1">
                        (Requiere activar crédito arriba)
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative inline-flex items-center shrink-0">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-checked={isEnabled && !isCreditDisabledByMaster}
                    checked={isEnabled && !isCreditDisabledByMaster}
                    readOnly
                    className="sr-only"
                  />
                  <div
                    className={`w-8 h-4.5 rounded-full transition-colors relative ${
                      isEnabled && !isCreditDisabledByMaster ? 'bg-slate-900' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`w-3.5 h-3.5 bg-white rounded-full absolute top-[2px] transition-transform ${
                        isEnabled && !isCreditDisabledByMaster ? 'right-[2px]' : 'left-[2px]'
                      }`}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Respaldo y Restauración de Datos */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          Copia de Seguridad y Restauración
        </h2>
        <p className="text-xs text-slate-500">
          Descarga un archivo JSON con tus productos, clientes, ventas y configuraciones del comercio activo, o restáuralo en cualquier momento.
        </p>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl border border-slate-200 transition-colors shadow-2xs cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-700" />
            <span>Exportar Copia de Seguridad</span>
          </button>

          <label className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl border border-slate-200 transition-colors shadow-2xs cursor-pointer">
            <Upload className="w-4 h-4 text-slate-700" />
            <span>Restaurar Copia de Seguridad</span>
            <input
              type="file"
              accept=".json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* 7. Aplicación Web Progresiva (PWA) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          Instalación de la App (PWA)
        </h2>
        <p className="text-xs text-slate-500">
          Instala StockVenta en tu dispositivo móvil o computadora para abrirla como una aplicación nativa en pantalla completa.
        </p>

        <div className="pt-1">
          <PWAInstallButton variant="settings" />
        </div>
      </div>
    </div>
  );
}
