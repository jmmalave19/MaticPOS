'use client';

import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sale, PaymentMethod, PAYMENT_METHOD_LABELS } from '../../models/sale.model';
import { Store } from '../../models/auth.model';
import { SaleDetailModal } from './SaleDetailModal';
import { ReceiptModal } from '../pos/ReceiptModal';
import { ConfirmationModal } from '../ui/ConfirmationModal';
import { useToast } from '../ui/ToastContext';
import {
  Calendar,
  Search,
  Filter,
  Eye,
  Printer,
  Trash2,
  Receipt,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  ShoppingBag,
} from 'lucide-react';

interface DailySalesViewProps {
  sales: Sale[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  formatBs: (amount: number) => string;
  formatUsd: (amount: number) => string;
  onCancelSale: (saleId: string) => void;
  canCancelSale?: boolean;
  activeStore?: Store | null;
}

export function DailySalesView({
  sales,
  selectedDate,
  onSelectDate,
  formatBs,
  formatUsd,
  onCancelSale,
  canCancelSale = true,
  activeStore = null,
}: DailySalesViewProps) {
  const navigate = useNavigate();
  const { success } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMethod, setSelectedMethod] = useState<string>('all');
  const [selectedSaleForDetail, setSelectedSaleForDetail] = useState<Sale | null>(null);
  const [selectedSaleForPrint, setSelectedSaleForPrint] = useState<Sale | null>(null);
  const [saleToCancelId, setSaleToCancelId] = useState<string | null>(null);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const isToday = selectedDate === todayStr;

  // Filter sales for the selected date
  const dateSales = useMemo(() => {
    return sales.filter((s) => (s?.timestamp ? s.timestamp.slice(0, 10) === selectedDate : false));
  }, [sales, selectedDate]);

  // Apply search and payment method filter
  const filteredSales = useMemo(() => {
    return dateSales.filter((sale) => {
      // Payment method filter
      if (selectedMethod !== 'all' && sale.paymentMethod !== selectedMethod) {
        return false;
      }

      // Search term filter (ticket number, customer name, items)
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const matchesReceipt = (sale?.receiptNumber || '').toLowerCase().includes(query);
        const matchesCustomer = (sale?.customerName || '').toLowerCase().includes(query);
        const matchesItems = Array.isArray(sale?.items)
          ? sale.items.some((i) => (i?.name || '').toLowerCase().includes(query))
          : false;
        return matchesReceipt || matchesCustomer || matchesItems;
      }

      return true;
    });
  }, [dateSales, selectedMethod, searchTerm]);

  // Daily statistics
  const stats = useMemo(() => {
    let totalBs = 0;
    let totalUsd = 0;
    let totalItems = 0;

    for (const s of dateSales) {
      totalBs += s.totalBs !== undefined ? s.totalBs : (s.totalBase || 0);
      totalUsd += s.totalUsd || 0;
      if (Array.isArray(s.items)) {
        for (const item of s.items) {
          totalItems += item.quantity || 0;
        }
      }
    }

    const count = dateSales.length;
    const avgBs = count > 0 ? totalBs / count : 0;
    const avgUsd = count > 0 ? totalUsd / count : 0;

    return {
      count,
      totalBs,
      totalUsd,
      totalItems,
      avgBs,
      avgUsd,
    };
  }, [dateSales]);

  // Date navigation helpers
  const handleStepDay = (days: number) => {
    const current = new Date(`${selectedDate}T12:00:00Z`);
    current.setUTCDate(current.getUTCDate() + days);
    onSelectDate(current.toISOString().slice(0, 10));
  };

  const handleExportCSV = () => {
    if (filteredSales.length === 0) return;

    const headers = ['Ticket', 'Fecha_Hora', 'Cliente', 'Metodo_Pago', 'Articulos_Cantidad', 'Total_Bs', 'Total_USD'];
    const rows = filteredSales.map((s) => [
      s.receiptNumber,
      `"${s.timestamp}"`,
      `"${s.customerName || 'Consumidor Final'}"`,
      PAYMENT_METHOD_LABELS[s.paymentMethod] || s.paymentMethod,
      s.items.reduce((acc, curr) => acc + curr.quantity, 0),
      s.totalBs.toFixed(2),
      s.totalUsd.toFixed(2),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ventas_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    success(`Ventas del ${selectedDate} exportadas.`);
  };

  // Formatted display date (e.g., "Viernes, 17 de Octubre de 2026")
  const formattedDateTitle = useMemo(() => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    if (!year || !month || !day) return selectedDate;
    const dateObj = new Date(year, month - 1, day);
    return dateObj.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [selectedDate]);

  return (
    <div className="max-w-4xl mx-auto pb-28 pt-2 space-y-4">
      {/* Top Header / Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/reportes')}
            className="p-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition-colors shadow-2xs"
            title="Volver a Reportes"
          >
            <ArrowLeft className="w-4 h-4 text-slate-700" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight capitalize">
              Ventas por Día
            </h1>
            <p className="text-xs text-slate-500 capitalize">
              {formattedDateTitle}
            </p>
          </div>
        </div>

        {/* Date Selector and Navigation */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => handleStepDay(-1)}
            className="p-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl transition-colors shadow-2xs"
            title="Día anterior"
          >
            <ChevronLeft className="w-4 h-4 text-slate-600" />
          </button>

          <button
            type="button"
            onClick={() => onSelectDate(todayStr)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all ${
              isToday
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Hoy
          </button>

          <div className="flex items-center gap-1.5 bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <input
              type="date"
              aria-label="Seleccionar fecha para ver ventas"
              value={selectedDate}
              onChange={(e) => onSelectDate(e.target.value)}
              className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => handleStepDay(1)}
            className="p-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl transition-colors shadow-2xs"
            title="Día siguiente"
          >
            <ChevronRight className="w-4 h-4 text-slate-600" />
          </button>

          {filteredSales.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition-colors shadow-2xs"
              title="Exportar a CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-700" />
              <span>CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards: Resumen de ventas del día */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Operaciones */}
        <div className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Ventas Realizadas
          </span>
          <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight block mt-1">
            {stats.count}
          </span>
          <span className="text-[11px] font-medium text-slate-500 block mt-0.5">
            {stats.totalItems} artículos en total
          </span>
        </div>

        {/* Total Facturado en Bs */}
        <div className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Total en Bolívares
          </span>
          <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight block mt-1">
            {formatBs(stats.totalBs)}
          </span>
          <span className="text-[11px] font-medium text-slate-500 block mt-0.5">
            Monto acumulado
          </span>
        </div>

        {/* Total en Dólares */}
        <div className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Total en Dólares
          </span>
          <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight block mt-1">
            {formatUsd(stats.totalUsd)}
          </span>
          <span className="text-[11px] font-medium text-slate-500 block mt-0.5">
            Equivalente en USD
          </span>
        </div>

        {/* Ticket Promedio */}
        <div className="p-3.5 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Ticket Promedio
          </span>
          <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight block mt-1">
            {formatBs(stats.avgBs)}
          </span>
          <span className="text-[11px] font-medium text-slate-500 block mt-0.5">
            {formatUsd(stats.avgUsd)} por venta
          </span>
        </div>
      </div>

      {/* Filtros y Buscador */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Buscador */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por ticket (#), cliente o producto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50/70 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800"
            />
          </div>

          {/* Selector de Método de Pago */}
          <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto pb-1 sm:pb-0">
            <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0 hidden sm:block" />
            <select
              aria-label="Filtrar por método de pago"
              value={selectedMethod}
              onChange={(e) => setSelectedMethod(e.target.value)}
              className="bg-slate-50/70 border border-slate-200 text-xs font-semibold text-slate-700 px-3 py-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 cursor-pointer"
            >
              <option value="all">Todos los métodos</option>
              <option value="efectivo">Efectivo</option>
              <option value="divisa">Divisa (USD)</option>
              <option value="tarjeta">Tarjeta / Punto</option>
              <option value="pago_movil">Pago Móvil</option>
              <option value="biopago">BioPago</option>
              <option value="transferencia">Transferencia</option>
              <option value="otro">Otro</option>
            </select>
          </div>
        </div>
      </div>

      {/* Lista de Ventas */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Listado de Ventas ({filteredSales.length})
          </h2>
          {dateSales.length > 0 && filteredSales.length < dateSales.length && (
            <span className="text-[11px] text-slate-500">
              Filtrando {filteredSales.length} de {dateSales.length}
            </span>
          )}
        </div>

        {filteredSales.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Receipt className="w-6 h-6 text-slate-400" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-700">
                {dateSales.length === 0
                  ? 'No hay ventas registradas para este día'
                  : 'No se encontraron ventas con los filtros aplicados'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {dateSales.length === 0
                  ? 'Las ventas generadas en la caja POS aparecerán reflejadas aquí automáticamente.'
                  : 'Intenta modificar el término de búsqueda o el método de pago.'}
              </p>
            </div>
            {dateSales.length === 0 && (
              <button
                type="button"
                onClick={() => navigate('/pos')}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors shadow-2xs"
              >
                <ShoppingBag className="w-4 h-4 text-white" />
                <span>Ir al Punto de Venta</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredSales.map((sale) => {
              const saleTime = new Date(sale.timestamp).toLocaleTimeString('es-ES', {
                hour: '2-digit',
                minute: '2-digit',
              });
              const itemCount = sale.items.reduce((acc, curr) => acc + curr.quantity, 0);
              const itemsPreview = sale.items
                .map((i) => `${i.name} (x${i.quantity})`)
                .join(', ');

              const methodLabel = PAYMENT_METHOD_LABELS[sale.paymentMethod] || sale.paymentMethod;

              return (
                <div
                  key={sale.id}
                  className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {/* Left: Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md">
                        {sale.receiptNumber}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {saleTime}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {methodLabel}
                      </span>
                    </div>

                    <div className="mt-1">
                      <span className="text-xs font-medium text-slate-800">
                        Cliente: <strong className="font-semibold">{sale.customerName || 'Consumidor Final'}</strong>
                      </span>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5" title={itemsPreview}>
                        {itemCount} {itemCount === 1 ? 'artículo' : 'artículos'}: {itemsPreview}
                      </p>
                    </div>
                  </div>

                  {/* Right: Amounts and Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="text-left sm:text-right">
                      <span className="text-sm sm:text-base font-black text-slate-900 block leading-tight">
                        {formatBs(sale.totalBs)}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 block">
                        {formatUsd(sale.totalUsd)}
                      </span>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedSaleForDetail(sale)}
                        className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
                        title="Ver detalle de la venta"
                      >
                        <Eye className="w-4 h-4 text-slate-600" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedSaleForPrint(sale)}
                        className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
                        title="Reimprimir ticket"
                      >
                        <Printer className="w-4 h-4 text-slate-600" />
                      </button>

                      {canCancelSale && (
                        <button
                          type="button"
                          onClick={() => setSaleToCancelId(sale.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                          title="Anular venta"
                        >
                          <Trash2 className="w-4 h-4 text-slate-400 hover:text-rose-600" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sale Detail Modal */}
      <SaleDetailModal
        isOpen={!!selectedSaleForDetail}
        onClose={() => setSelectedSaleForDetail(null)}
        sale={selectedSaleForDetail}
        baseCurrency={{ code: 'VES', symbol: 'Bs.', name: 'Bolívares', rateToBase: 1, isBase: true, decimalPlaces: 2 }}
        formatAmount={(amt) => formatBs(amt)}
        onPrint={(s) => {
          setSelectedSaleForDetail(null);
          setSelectedSaleForPrint(s);
        }}
        onCancelSale={
          canCancelSale
            ? (saleId) => {
                setSelectedSaleForDetail(null);
                setSaleToCancelId(saleId);
              }
            : undefined
        }
      />

      {/* Print receipt modal */}
      <ReceiptModal
        isOpen={!!selectedSaleForPrint}
        onClose={() => setSelectedSaleForPrint(null)}
        sale={selectedSaleForPrint}
        store={activeStore}
        isReprint
        baseCurrencyCode="Bs."
      />

      {/* Cancel Sale confirmation modal */}
      <ConfirmationModal
        isOpen={!!saleToCancelId}
        onClose={() => setSaleToCancelId(null)}
        onConfirm={() => {
          if (saleToCancelId) {
            onCancelSale(saleToCancelId);
            setSaleToCancelId(null);
            success('Venta anulada correctamente.');
          }
        }}
        title="Anular Venta"
        message="¿Estás seguro de que deseas anular esta venta? El registro será eliminado y los productos se reintegrarán al stock si aplica."
        confirmText="Anular Venta"
        isDestructive
      />
    </div>
  );
}
