'use client';

import React, { useState } from 'react';
import { AppSettings, CommissionSettings, ExchangeRateMode, IvaSettings } from '../../models/settings.model';
import { PaymentMethod } from '../../models/sale.model';
import { useToast } from '../ui/ToastContext';
import { OperationsSettingsView } from './OperationsSettingsView';
import { Building2, SlidersHorizontal, LogOut, Loader2 } from 'lucide-react';

type SettingsSectionTab = 'operations' | 'stores';

interface SettingsViewProps {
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
  storesSection?: React.ReactNode;
  userDisplayName?: string;
  userEmail?: string;
  onSignOut?: () => Promise<void>;
  canManageSettings?: boolean;
  canManageStoresOrOperators?: boolean;
}

export function SettingsView({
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
  storesSection,
  userDisplayName,
  userEmail,
  onSignOut,
  canManageSettings = true,
  canManageStoresOrOperators = true,
}: SettingsViewProps) {
  const { error: toastError } = useToast();
  const [activeTab, setActiveTab] = useState<SettingsSectionTab>(
    canManageSettings ? 'operations' : 'stores'
  );
  const [isSigningOut, setIsSigningOut] = useState(false);

  const effectiveTab: SettingsSectionTab =
    activeTab === 'operations' && !canManageSettings
      ? 'stores'
      : activeTab === 'stores' && !canManageStoresOrOperators
      ? 'operations'
      : activeTab;
  const showTabSwitcher = canManageSettings && canManageStoresOrOperators;

  const handleSignOut = async () => {
    if (!onSignOut || isSigningOut) return;
    setIsSigningOut(true);
    try {
      await onSignOut();
    } catch {
      toastError('No se pudo cerrar la sesión. Intenta nuevamente.');
      setIsSigningOut(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto pb-28 pt-2 space-y-5">
      {/* Encabezado de Ajustes + Botón Cerrar Sesión */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Ajustes del Sistema
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {userDisplayName
              ? `Sesión activa: ${userDisplayName}${userEmail ? ` (${userEmail})` : ''}`
              : 'Configuración de comercios, operadores, inventario, ventas y clientes'}
          </p>
        </div>

        {onSignOut && (
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="self-start sm:self-auto px-3.5 py-2 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-xs font-semibold border border-slate-200 rounded-xl transition-colors shadow-2xs flex items-center gap-2 shrink-0 cursor-pointer"
          >
            {isSigningOut ? (
              <Loader2 className="w-4 h-4 text-slate-700 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4 text-slate-700" />
            )}
            <span>{isSigningOut ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
          </button>
        )}
      </div>

      {/* Selector de Vistas en Ajustes (solo si tiene ambos accesos) */}
      {showTabSwitcher && (
        <div
          role="tablist"
          aria-label="Vistas de configuración"
          className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'operations'}
            onClick={() => setActiveTab('operations')}
            className={`py-2.5 px-3 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
              effectiveTab === 'operations'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal
              className={`w-4 h-4 shrink-0 ${
                effectiveTab === 'operations' ? 'text-slate-900' : 'text-slate-700'
              }`}
            />
            <span className="truncate">Inventario, Ventas y Clientes</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'stores'}
            onClick={() => setActiveTab('stores')}
            className={`py-2.5 px-3 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
              effectiveTab === 'stores'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2
              className={`w-4 h-4 shrink-0 ${
                effectiveTab === 'stores' ? 'text-slate-900' : 'text-slate-700'
              }`}
            />
            <span className="truncate">Comercios y Operadores</span>
          </button>
        </div>
      )}

      {/* Vista 1: Inventario, Ventas y Clientes */}
      {effectiveTab === 'operations' && canManageSettings && (
        <OperationsSettingsView
          settings={settings}
          isSyncingRate={isSyncingRate}
          onUpdateExchangeRate={onUpdateExchangeRate}
          onSetExchangeRateMode={onSetExchangeRateMode}
          onSyncOfficialRate={onSyncOfficialRate}
          onUpdateCommission={onUpdateCommission}
          onUpdateIvaSettings={onUpdateIvaSettings}
          onUpdateCreditSettings={onUpdateCreditSettings}
          onUpdateEnabledPaymentMethods={onUpdateEnabledPaymentMethods}
          onDataRestored={onDataRestored}
          formatBs={formatBs}
        />
      )}

      {/* Vista 2: Comercios y Operadores */}
      {effectiveTab === 'stores' && canManageStoresOrOperators && (
        <div className="space-y-5">
          {storesSection}
        </div>
      )}
    </div>
  );
}
