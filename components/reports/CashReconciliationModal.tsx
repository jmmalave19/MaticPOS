'use client';

import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { OperatorCashRegister } from '../../models/session.model';
import { Calculator, CheckCircle2, AlertTriangle } from 'lucide-react';

interface CashReconciliationModalProps {
  isOpen: boolean;
  onClose: () => void;
  preview: OperatorCashRegister | null;
  formatBs: (amount: number) => string;
  formatUsd: (amount: number) => string;
  onConfirmReconciliation: (params: {
    countedCashBs?: number;
    countedCashUsd?: number;
    closingNotes?: string;
    operatorId?: string;
  }) => void;
}

export function CashReconciliationModal({
  isOpen,
  onClose,
  preview,
  formatBs,
  formatUsd,
  onConfirmReconciliation,
}: CashReconciliationModalProps) {
  const [countedBsInput, setCountedBsInput] = useState('');
  const [countedUsdInput, setCountedUsdInput] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  const modalKey = isOpen && preview ? `${preview.operatorId}:${preview.openedAt}` : '';
  const [prevModalKey, setPrevModalKey] = useState(modalKey);
  if (modalKey !== prevModalKey) {
    setPrevModalKey(modalKey);
    setCountedBsInput('');
    setCountedUsdInput('');
    setClosingNotes('');
  }

  if (!preview) return null;

  const expectedBs = preview.expectedCashBs ?? preview.initialCashBs ?? 0;
  const expectedUsd = preview.expectedCashUsd ?? preview.initialCashUsd ?? 0;
  const breakdown = preview.breakdown;

  const parsedBs = countedBsInput.trim() !== '' ? parseFloat(countedBsInput) : undefined;
  const parsedUsd = countedUsdInput.trim() !== '' ? parseFloat(countedUsdInput) : undefined;
  const validBs = parsedBs !== undefined && !isNaN(parsedBs) ? Math.max(0, parsedBs) : undefined;
  const validUsd = parsedUsd !== undefined && !isNaN(parsedUsd) ? Math.max(0, parsedUsd) : undefined;

  const diffBs = validBs !== undefined ? Number((validBs - expectedBs).toFixed(2)) : null;
  const diffUsd = validUsd !== undefined ? Number((validUsd - expectedUsd).toFixed(2)) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmReconciliation({
      countedCashBs: validBs,
      countedCashUsd: validUsd,
      closingNotes: closingNotes.trim() || undefined,
      operatorId: preview.operatorId,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Cuadre de Caja del Operador"
      subtitle={`Operador: ${preview.operatorName}`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Base Inicial & Ventas */}
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Fondo Inicial (Bs.):</span>
            <span className="font-bold text-slate-900">{formatBs(preview.initialCashBs)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Fondo Inicial ($):</span>
            <span className="font-bold text-slate-900">{formatUsd(preview.initialCashUsd)}</span>
          </div>
          <div className="border-t border-slate-200 pt-2 flex items-center justify-between">
            <span className="text-slate-600 font-semibold">
              Ventas del Operador ({preview.totalSalesCount || 0} tickets):
            </span>
            <div className="text-right">
              <span className="font-black text-slate-900 block">
                {formatBs(preview.totalSalesBs || 0)}
              </span>
              <span className="text-[11px] text-slate-500">
                {formatUsd(preview.totalSalesUsd || 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Desglose de Cobros */}
        {breakdown && (
          <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-1.5 text-xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block pb-1 border-b border-slate-100">
              Cobros Registrados por Medio de Pago
            </span>
            <div className="flex justify-between">
              <span className="text-slate-600">Efectivo (Bs.):</span>
              <span className="font-semibold text-slate-900">{formatBs(breakdown.efectivoBs)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Divisas ($):</span>
              <span className="font-semibold text-slate-900">{formatUsd(breakdown.divisaUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Tarjeta / Punto:</span>
              <span className="font-semibold text-slate-900">{formatBs(breakdown.tarjetaBs)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Pago Móvil:</span>
              <span className="font-semibold text-slate-900">{formatBs(breakdown.pagoMovilBs)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">BioPago:</span>
              <span className="font-semibold text-slate-900">{formatBs(breakdown.biopagoBs)}</span>
            </div>
            {breakdown.transferenciaBs > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Transferencia:</span>
                <span className="font-semibold text-slate-900">{formatBs(breakdown.transferenciaBs)}</span>
              </div>
            )}
          </div>
        )}

        {/* Efectivo Esperado */}
        <div className="p-3.5 bg-slate-900 text-white rounded-xl space-y-1.5 text-xs">
          <div className="flex items-center gap-1.5 text-slate-300 text-[10px] font-bold uppercase tracking-wider">
            <Calculator className="w-3.5 h-3.5 text-emerald-400" />
            <span>Efectivo Físico Esperado en Caja</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-300">Efectivo Esperado (Bs.):</span>
            <strong className="text-sm text-white">{formatBs(expectedBs)}</strong>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-300">Efectivo Esperado ($):</span>
            <strong className="text-sm text-white">{formatUsd(expectedUsd)}</strong>
          </div>
        </div>

        {/* Arqueo / Conteo físico opcional */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Efectivo Contado (Bs.)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder={expectedBs.toFixed(2)}
              value={countedBsInput}
              onChange={(e) => setCountedBsInput(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
            {diffBs !== null && (
              <div
                className={`mt-1 flex items-center gap-1 text-[11px] font-semibold ${
                  Math.abs(diffBs) < 0.01
                    ? 'text-emerald-700'
                    : diffBs > 0
                    ? 'text-amber-700'
                    : 'text-rose-700'
                }`}
              >
                {Math.abs(diffBs) < 0.01 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Cuadrado</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {diffBs > 0 ? `Sobrante: +${formatBs(diffBs)}` : `Faltante: ${formatBs(diffBs)}`}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Efectivo Contado ($ USD)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder={expectedUsd.toFixed(2)}
              value={countedUsdInput}
              onChange={(e) => setCountedUsdInput(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
            {diffUsd !== null && (
              <div
                className={`mt-1 flex items-center gap-1 text-[11px] font-semibold ${
                  Math.abs(diffUsd) < 0.01
                    ? 'text-emerald-700'
                    : diffUsd > 0
                    ? 'text-amber-700'
                    : 'text-rose-700'
                }`}
              >
                {Math.abs(diffUsd) < 0.01 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Cuadrado</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {diffUsd > 0 ? `Sobrante: +${formatUsd(diffUsd)}` : `Faltante: ${formatUsd(diffUsd)}`}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Observaciones */}
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Observaciones (opcional)
          </label>
          <textarea
            rows={2}
            maxLength={300}
            placeholder="Notas del cuadre o novedades del turno..."
            value={closingNotes}
            onChange={(e) => setClosingNotes(e.target.value)}
            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 resize-none"
          />
        </div>

        <p className="text-[11px] text-slate-500">
          Al confirmar, tu caja quedará cerrada para el resto de la jornada actual.
        </p>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="flex-1 px-4 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors shadow-2xs cursor-pointer"
          >
            Cerrar Caja y Generar Cuadre
          </button>
        </div>
      </form>
    </Modal>
  );
}
