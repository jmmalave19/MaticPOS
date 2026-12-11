'use client';

import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DailyReportSummary } from '../../models/report.model';
import { Sale, PaymentMethod, PAYMENT_METHOD_LABELS } from '../../models/sale.model';
import { StockAdjustment } from '../../models/product.model';
import { OperatorCashRegister, WorkDaySession } from '../../models/session.model';
import { DayCloseReportModal } from './DayCloseReportModal';
import { CashReconciliationModal } from './CashReconciliationModal';
import { OperatorCloseReportModal } from './OperatorCloseReportModal';
import { ConfirmationModal } from '../ui/ConfirmationModal';
import { useToast } from '../ui/ToastContext';
import {
  Calendar,
  DollarSign,
  TrendingUp,
  Receipt,
  FileSpreadsheet,
  Sun,
  Moon,
  Percent,
  Clock,
  Banknote,
  Coins,
  CreditCard,
  Smartphone,
  Fingerprint,
  ArrowRight,
  Eye,
  ShoppingBag,
  Calculator,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';

interface DailyReportsViewProps {
  dailySummary: DailyReportSummary;
  allSales?: Sale[];
  dailyAdjustments?: StockAdjustment[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  formatBs: (amount: number) => string;
  formatUsd: (amount: number) => string;
  onCancelSale: (saleId: string) => void;
  isOwner?: boolean;
  canSell?: boolean;
  canManageWorkday?: boolean;
  canViewOtherReconciliations?: boolean;
  activeOperatorId?: string | null;
  activeOperatorName?: string;
  isDayOpen: boolean;
  isCashRegisterOpen?: boolean;
  hasOperatorClosedRegisterToday?: boolean;
  currentOperatorRegister?: OperatorCashRegister | null;
  hasSessionClosedToday?: boolean;
  activeSession: WorkDaySession | null;
  sessions: WorkDaySession[];
  onOpenDay: (initialBs: number, initialUsd: number) => { success: boolean; session?: WorkDaySession; error?: string };
  onCloseDay: (params: { sales: Sale[]; closingNotes?: string }) => { success: boolean; closedSession?: WorkDaySession; error?: string };
  onGetReconciliationPreview?: (sales: Sale[], operatorIdOverride?: string) => OperatorCashRegister | null;
  onCloseOperatorRegister?: (params: {
    sales: Sale[];
    countedCashBs?: number;
    countedCashUsd?: number;
    closingNotes?: string;
    operatorId?: string;
  }) => { success: boolean; closedRegister?: OperatorCashRegister; error?: string };
}

export function DailyReportsView({
  dailySummary,
  allSales,
  dailyAdjustments,
  selectedDate,
  onSelectDate,
  formatBs,
  formatUsd,
  isOwner = false,
  canSell = true,
  canManageWorkday,
  canViewOtherReconciliations,
  activeOperatorName = 'Operador',
  isDayOpen,
  isCashRegisterOpen = false,
  hasOperatorClosedRegisterToday = false,
  currentOperatorRegister = null,
  hasSessionClosedToday = false,
  activeSession,
  sessions,
  onOpenDay,
  onCloseDay,
  onGetReconciliationPreview,
  onCloseOperatorRegister,
}: DailyReportsViewProps) {
  const allowManageWorkday = canManageWorkday ?? isOwner;
  const allowViewOthers = canViewOtherReconciliations ?? isOwner;
  const navigate = useNavigate();
  const { success, error: toastError } = useToast();

  const [isDayCloseConfirmVisible, setIsDayCloseConfirmVisible] = useState(false);
  const [closingNotes, setClosingNotes] = useState('');
  const [closedSessionReport, setClosedSessionReport] = useState<WorkDaySession | null>(null);
  const [reconciliationPreview, setReconciliationPreview] = useState<OperatorCashRegister | null>(null);
  const [operatorCloseReport, setOperatorCloseReport] = useState<OperatorCashRegister | null>(null);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const isToday = selectedDate === todayStr;

  const sessionSalesSource = allSales || dailySummary.sales;

  const operatorRegistersList = useMemo(() => {
    if (!activeSession?.operatorRegisters) return [];
    return Object.values(activeSession.operatorRegisters);
  }, [activeSession]);

  const handleOpenReconciliation = (operatorIdOverride?: string) => {
    if (!onGetReconciliationPreview) return;
    const preview = onGetReconciliationPreview(sessionSalesSource, operatorIdOverride);
    if (!preview) {
      toastError('No se encontró una caja abierta para realizar el cuadre.');
      return;
    }
    setReconciliationPreview(preview);
  };

  const handleConfirmReconciliation = (params: {
    countedCashBs?: number;
    countedCashUsd?: number;
    closingNotes?: string;
    operatorId?: string;
  }) => {
    if (!onCloseOperatorRegister) return;
    const res = onCloseOperatorRegister({
      sales: sessionSalesSource,
      countedCashBs: params.countedCashBs,
      countedCashUsd: params.countedCashUsd,
      closingNotes: params.closingNotes,
      operatorId: params.operatorId,
    });
    setReconciliationPreview(null);
    if (res.success && res.closedRegister) {
      success('Cuadre de caja realizado correctamente.');
      setOperatorCloseReport(res.closedRegister);
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleOpenDay = () => {
    const res = onOpenDay(0, 0);
    if (res.success) {
      success('Jornada iniciada. Sistema habilitado para ventas y cuadres de caja.');
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleConfirmCloseDay = () => {
    const res = onCloseDay({
      sales: dailySummary.sales,
      closingNotes,
    });
    setIsDayCloseConfirmVisible(false);
    setClosingNotes('');

    if (res.success && res.closedSession) {
      success('Jornada finalizada y reporte de cierre generado.');
      setClosedSessionReport(res.closedSession);
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleExportCSV = () => {
    if (dailySummary.sales.length === 0) return;

    const headers = ['Ticket', 'Fecha_Hora', 'Cliente', 'Metodo_Pago', 'Total_Bs', 'Total_USD'];
    const rows = dailySummary.sales.map((s) => [
      s.receiptNumber,
      `"${s.timestamp}"`,
      `"${s.customerName || 'Consumidor Final'}"`,
      PAYMENT_METHOD_LABELS[s.paymentMethod],
      s.totalBs.toFixed(2),
      s.totalUsd.toFixed(2),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Reporte_Ventas_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    success(`Reporte del ${selectedDate} descargado en CSV.`);
  };

  const paymentTotalsMap = useMemo(() => {
    const map: Record<string, { count: number; totalBs: number; totalUsd: number }> = {};
    for (const item of dailySummary.paymentMethodBreakdown) {
      map[item.method] = {
        count: item.count,
        totalBs: item.totalBs,
        totalUsd: item.totalUsd,
      };
    }
    return map;
  }, [dailySummary.paymentMethodBreakdown]);

  const adjustmentsList = useMemo(() => {
    return dailyAdjustments || dailySummary.adjustments || [];
  }, [dailyAdjustments, dailySummary.adjustments]);

  const adjustmentsSummary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const adj of adjustmentsList) {
      if (adj.type === 'in') {
        totalIn += adj.quantity;
      } else {
        totalOut += adj.quantity;
      }
    }
    return {
      totalCount: adjustmentsList.length,
      totalIn,
      totalOut,
    };
  }, [adjustmentsList]);

  const paymentMethodConfig: {
    method: PaymentMethod;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
  }[] = [
    { method: 'efectivo', label: 'Efectivo', icon: Banknote, badgeClass: 'bg-emerald-100 text-emerald-800' },
    { method: 'divisa', label: 'Divisa', icon: Coins, badgeClass: 'bg-blue-100 text-blue-800' },
    { method: 'tarjeta', label: 'Tarjeta', icon: CreditCard, badgeClass: 'bg-indigo-100 text-indigo-800' },
    { method: 'pago_movil', label: 'Pago Móvil', icon: Smartphone, badgeClass: 'bg-amber-100 text-amber-800' },
    { method: 'biopago', label: 'BioPago', icon: Fingerprint, badgeClass: 'bg-teal-100 text-teal-800' },
    { method: 'cashea', label: 'Cashea', icon: ShoppingBag, badgeClass: 'bg-purple-100 text-purple-800' },
    { method: 'credito', label: 'Crédito', icon: Clock, badgeClass: 'bg-orange-100 text-orange-800' },
  ];

  return (
    <div className="max-w-4xl mx-auto pb-28 pt-2 space-y-4">
      {/* 1. Banner de Jornada Compacto */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isDayOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {isDayOpen ? <Sun className="w-5 h-5 text-emerald-700" /> : <Moon className="w-5 h-5 text-slate-600" />}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {isDayOpen ? 'Jornada en Curso' : 'Jornada Cerrada'}
                </h2>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isDayOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isDayOpen ? 'ABIERTA' : 'CERRADA'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {isDayOpen && activeSession
                  ? operatorRegistersList.length > 0
                    ? `Jornada activa · ${operatorRegistersList.filter((r) => r.status === 'open').length} caja(s) abierta(s) · ${operatorRegistersList.filter((r) => r.status === 'closed').length} cuadrada(s)`
                    : 'Sistema habilitado para ventas y cuadres de caja. Pendiente iniciar caja en el POS.'
                  : hasSessionClosedToday
                  ? 'La jornada de hoy ya fue cerrada. Podrás iniciar una nueva jornada el día de mañana.'
                  : allowManageWorkday
                  ? 'Inicia el día para habilitar el sistema para las ventas y cuadres de caja.'
                  : 'Un usuario autorizado debe iniciar el día para habilitar las ventas y cuadres de caja.'}
              </p>
            </div>
          </div>

          {allowManageWorkday && (
            <div>
              {!isDayOpen ? (
                hasSessionClosedToday ? (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto px-4 py-2 bg-slate-100 text-slate-500 border border-slate-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <Moon className="w-4 h-4 text-slate-400" />
                    <span>Cerrada por hoy</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenDay}
                    className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sun className="w-4 h-4 text-white" />
                    <span>Iniciar Día</span>
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => setIsDayCloseConfirmVisible(true)}
                  className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Moon className="w-4 h-4 text-white" />
                  <span>Finalizar Jornada</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 1.5 Cuadre de Caja del Operador */}
      {isDayOpen && (canSell || !!currentOperatorRegister || (allowViewOthers && operatorRegistersList.length > 0)) && (
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-2xs space-y-3">
          {(canSell || !!currentOperatorRegister) && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isCashRegisterOpen
                      ? 'bg-emerald-100 text-emerald-700'
                      : hasOperatorClosedRegisterToday
                      ? 'bg-slate-100 text-slate-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {hasOperatorClosedRegisterToday ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  ) : (
                    <Calculator className="w-5 h-5 text-slate-700" />
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      Mi Caja · {activeOperatorName}
                    </h2>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isCashRegisterOpen
                          ? 'bg-emerald-100 text-emerald-800'
                          : hasOperatorClosedRegisterToday
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {isCashRegisterOpen
                        ? 'CAJA ABIERTA'
                        : hasOperatorClosedRegisterToday
                        ? 'CUADRE REALIZADO'
                        : 'SIN INICIAR'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isCashRegisterOpen && currentOperatorRegister
                      ? `Fondo inicial: ${formatBs(currentOperatorRegister.initialCashBs)} · ${formatUsd(currentOperatorRegister.initialCashUsd)}`
                      : hasOperatorClosedRegisterToday && currentOperatorRegister
                      ? `${currentOperatorRegister.totalSalesCount || 0} ventas · Esperado: ${formatBs(currentOperatorRegister.expectedCashBs || 0)} (${formatUsd(currentOperatorRegister.expectedCashUsd || 0)})`
                      : 'Inicia tu caja desde el POS para facturar y luego realizar tu cuadre aquí.'}
                  </p>
                </div>
              </div>

              <div>
                {isCashRegisterOpen && (
                  <button
                    type="button"
                    onClick={() => handleOpenReconciliation()}
                    className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Calculator className="w-4 h-4 text-white" />
                    <span>Hacer Cuadre de Caja</span>
                  </button>
                )}

                {hasOperatorClosedRegisterToday && currentOperatorRegister && (
                  <button
                    type="button"
                    onClick={() => setOperatorCloseReport(currentOperatorRegister)}
                    className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Eye className="w-4 h-4 text-slate-700" />
                    <span>Ver Cuadre</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {allowViewOthers && operatorRegistersList.length > 0 && (
            <div className={`${canSell || !!currentOperatorRegister ? 'pt-2.5 border-t border-slate-100 ' : ''}space-y-2`}>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                <span>Cajas de Operadores (Jornada Actual)</span>
              </div>
              <div className="divide-y divide-slate-100">
                {operatorRegistersList.map((reg) => (
                  <div
                    key={reg.operatorId}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 truncate">
                          {reg.operatorName}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            reg.status === 'open'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {reg.status === 'open' ? 'Abierta' : 'Cuadrada'}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        Inicial: {formatBs(reg.initialCashBs)} ({formatUsd(reg.initialCashUsd)})
                        {reg.status === 'closed' &&
                          ` · Ventas: ${reg.totalSalesCount || 0} (${formatBs(reg.totalSalesBs || 0)})`}
                      </span>
                    </div>

                    {reg.status === 'open' ? (
                      <button
                        type="button"
                        onClick={() => handleOpenReconciliation(reg.operatorId)}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
                      >
                        Cuadrar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setOperatorCloseReport(reg)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
                      >
                        Ver Cuadre
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Barra de Control y Acceso a Ventas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight">
            Resumen del Día
          </h1>
          <p className="text-xs text-slate-500">
            Métricas clave y desglose consolidado
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onSelectDate(todayStr)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all ${
              isToday ? 'bg-slate-900 text-white shadow-2xs' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Hoy
          </button>

          <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <input
              type="date"
              aria-label="Seleccionar fecha de reporte"
              value={selectedDate}
              onChange={(e) => onSelectDate(e.target.value)}
              className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => navigate('/ventas-del-dia')}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer"
            title="Ver listado detallado de ventas"
          >
            <Receipt className="w-3.5 h-3.5 text-white" />
            <span>Ver Ventas ({dailySummary.sales.length})</span>
          </button>

          {dailySummary.sales.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-colors shadow-2xs cursor-pointer"
              title="Descargar reporte en CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
              <span>CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Tarjetas KPI Simplificadas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Ingresos Totales */}
        <div className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Ingresos Totales
            </span>
            <DollarSign className="w-4 h-4 text-slate-500" />
          </div>
          <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight block">
            {formatBs(dailySummary.totalRevenueBs)}
          </span>
          <span className="text-[11px] font-semibold text-slate-500 mt-0.5 block">
            {formatUsd(dailySummary.totalRevenueUsd)}
          </span>
        </div>

        {/* Tickets Emitidos (Con enlace directo) */}
        <div
          onClick={() => navigate('/ventas-del-dia')}
          className="p-3.5 bg-white border border-slate-200 hover:border-slate-300 rounded-2xl shadow-2xs cursor-pointer transition-all group"
          title="Ver ventas realizadas"
        >
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider group-hover:text-slate-900 transition-colors">
              Tickets Emitidos
            </span>
            <Receipt className="w-4 h-4 text-slate-500 group-hover:text-slate-900 transition-colors" />
          </div>
          <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight block">
            {dailySummary.totalSalesCount}
          </span>
          <span className="text-[11px] text-slate-500 mt-0.5 block group-hover:underline flex items-center gap-1">
            <span>{dailySummary.totalItemsSold} artículos</span>
            <ArrowRight className="w-3 h-3 text-slate-400" />
          </span>
        </div>

        {/* Ganancia Bruta */}
        <div className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Ganancia Bruta
            </span>
            <TrendingUp className="w-4 h-4 text-slate-500" />
          </div>
          <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight block">
            {formatBs(dailySummary.grossProfitBs)}
          </span>
          <span className="text-[11px] font-medium text-slate-500 mt-0.5 block">
            Margen: {dailySummary.profitMarginPercent}%
          </span>
        </div>

        {/* Comisión */}
        <div className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Comisión {dailySummary.commissionEnabled ? `(${dailySummary.commissionPercent}%)` : ''}
            </span>
            <Percent className="w-4 h-4 text-slate-500" />
          </div>
          {dailySummary.commissionEnabled ? (
            <>
              <span className="text-xl sm:text-2xl font-black text-emerald-700 tracking-tight block">
                {formatBs(dailySummary.commissionBs)}
              </span>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                {dailySummary.commissionTarget === 'total_sales' ? 'Sobre ventas' : 'Sobre ganancias'}
              </span>
            </>
          ) : (
            <>
              <span className="text-sm font-semibold text-slate-400 block pt-1">
                Sin comisión
              </span>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Configurable en Ajustes
              </span>
            </>
          )}
        </div>
      </div>

      {/* 4. Totales por Medio de Pago Simplificado */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between pb-1 border-b border-slate-100">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Totales por Medio de Pago
          </h3>
          <span className="text-[11px] text-slate-500">
            {dailySummary.totalSalesCount} operaciones
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {paymentMethodConfig.map((item) => {
            const data = paymentTotalsMap[item.method] || { count: 0, totalBs: 0, totalUsd: 0 };
            const Icon = item.icon;

            return (
              <div
                key={item.method}
                className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${item.badgeClass}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-slate-800">{item.label}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-semibold">
                    {data.count}
                  </span>
                </div>

                <div>
                  <span className="text-xs sm:text-sm font-black text-slate-900 block leading-tight">
                    {formatBs(data.totalBs)}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {formatUsd(data.totalUsd)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Ajustes de Inventario Simplificados */}
      {adjustmentsList.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Ajustes de Inventario ({adjustmentsList.length})
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-emerald-700 font-bold">+{adjustmentsSummary.totalIn} entradas</span>
              <span className="text-rose-700 font-bold">-{adjustmentsSummary.totalOut} salidas</span>
            </div>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {adjustmentsList.slice(0, 4).map((adj) => {
              const time = new Date(adj.timestamp).toLocaleTimeString('es-ES', {
                hour: '2-digit',
                minute: '2-digit',
              });
              const isEntry = adj.type === 'in';

              return (
                <div key={adj.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-slate-800 block truncate">
                      {adj.productName}
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      {time} • {adj.reason || (isEntry ? 'Entrada' : 'Salida')}
                    </span>
                  </div>
                  <span
                    className={`font-black text-xs shrink-0 ${
                      isEntry ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {isEntry ? `+${adj.quantity}` : `-${adj.quantity}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. Historial de Jornadas Recientes */}
      {(() => {
        const closedSessions = sessions.filter((s) => s.status === 'closed');
        const uniqueClosedSessions = closedSessions.filter(
          (s, idx, self) => idx === self.findIndex((t) => t.id === s.id)
        );
        if (uniqueClosedSessions.length === 0) return null;

        return (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2.5">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-1 border-b border-slate-100">
              Jornadas Anteriores
            </h3>

            <div className="divide-y divide-slate-100 text-xs">
              {uniqueClosedSessions.slice(0, 3).map((sess, idx) => {
                const sessRegisters = allowViewOthers && sess.operatorRegisters
                  ? Object.values(sess.operatorRegisters)
                  : [];

                return (
                  <div key={sess.id || `session-${idx}`} className="py-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-bold text-slate-900">
                            Jornada {sess.dateString}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          {sess.totalSalesCount || 0} ventas • Total: {formatBs(sess.totalSalesBs || 0)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setClosedSessionReport(sess)}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-600" />
                        <span>Ver</span>
                      </button>
                    </div>

                    {sessRegisters.length > 0 && (
                      <div className="pl-5 flex flex-wrap gap-1.5">
                        {sessRegisters.map((reg) => (
                          <button
                            key={reg.operatorId}
                            type="button"
                            onClick={() => setOperatorCloseReport(reg)}
                            className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-700 transition-colors cursor-pointer"
                          >
                            Cuadre: {reg.operatorName}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Modales */}

      <ConfirmationModal
        isOpen={isDayCloseConfirmVisible}
        onClose={() => setIsDayCloseConfirmVisible(false)}
        onConfirm={handleConfirmCloseDay}
        title="Finalizar Jornada de Trabajo"
        message="¿Estás seguro de que deseas cerrar la jornada actual? Se generará el cuadre de caja del día."
        confirmText="Finalizar Jornada"
      />

      <DayCloseReportModal
        isOpen={!!closedSessionReport}
        onClose={() => setClosedSessionReport(null)}
        session={closedSessionReport}
        formatBs={formatBs}
        formatUsd={formatUsd}
      />

      <CashReconciliationModal
        isOpen={!!reconciliationPreview}
        onClose={() => setReconciliationPreview(null)}
        preview={reconciliationPreview}
        formatBs={formatBs}
        formatUsd={formatUsd}
        onConfirmReconciliation={handleConfirmReconciliation}
      />

      <OperatorCloseReportModal
        isOpen={!!operatorCloseReport}
        onClose={() => setOperatorCloseReport(null)}
        register={operatorCloseReport}
        formatBs={formatBs}
        formatUsd={formatUsd}
      />
    </div>
  );
}
