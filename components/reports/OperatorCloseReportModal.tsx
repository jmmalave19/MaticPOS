'use client';

import React from 'react';
import { Modal } from '../ui/Modal';
import { OperatorCashRegister } from '../../models/session.model';
import { Printer } from 'lucide-react';

interface OperatorCloseReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  register: OperatorCashRegister | null;
  formatBs: (amount: number) => string;
  formatUsd: (amount: number) => string;
}

export function OperatorCloseReportModal({
  isOpen,
  onClose,
  register,
  formatBs,
  formatUsd,
}: OperatorCloseReportModalProps) {
  if (!register) return null;

  const openedDate = new Date(register.openedAt);
  const closedDate = register.closedAt ? new Date(register.closedAt) : new Date();

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Comprobante de Cuadre de Caja"
      subtitle={`Operador: ${register.operatorName}`}
      maxWidth="md"
    >
      <div className="space-y-4">
        <div
          id="printable-operator-close"
          className="p-5 bg-white border border-slate-200 rounded-2xl font-mono text-xs text-slate-800 shadow-2xs space-y-4"
        >
          {/* Header */}
          <div className="text-center border-b border-dashed border-slate-300 pb-3">
            <h3 className="font-bold text-base tracking-tight font-sans text-slate-900">
              CUADRE DE CAJA POR OPERADOR
            </h3>
            <p className="text-xs font-sans text-slate-600 font-semibold">
              {register.operatorName}
            </p>
            <div className="text-[11px] text-slate-500 mt-1.5 flex justify-between px-1">
              <span>
                Apertura:{' '}
                {openedDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span>
                Cierre:{' '}
                {closedDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>

          {/* 1. Fondo Inicial */}
          <div className="p-3 bg-slate-50 rounded-xl space-y-1">
            <span className="font-bold text-[10px] text-slate-400 uppercase block tracking-wider font-sans">
              1. Fondo Inicial de Caja
            </span>
            <div className="flex justify-between">
              <span>Inicial en Bs:</span>
              <strong className="text-slate-900">{formatBs(register.initialCashBs)}</strong>
            </div>
            <div className="flex justify-between">
              <span>Inicial en $:</span>
              <strong className="text-slate-900">{formatUsd(register.initialCashUsd)}</strong>
            </div>
          </div>

          {/* 2. Ventas */}
          <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-3">
            <span className="font-bold text-[10px] text-slate-400 uppercase block tracking-wider font-sans">
              2. Ventas del Operador ({register.totalSalesCount || 0} tickets)
            </span>
            <div className="flex justify-between text-sm font-bold text-slate-900">
              <span>Total Ventas (Bs.):</span>
              <span>{formatBs(register.totalSalesBs || 0)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Total Ventas ($):</span>
              <span>{formatUsd(register.totalSalesUsd || 0)}</span>
            </div>
          </div>

          {/* 3. Desglose */}
          {register.breakdown && (
            <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-3 text-[11px]">
              <span className="font-bold text-[10px] text-slate-400 uppercase block tracking-wider font-sans">
                3. Cobros por Medio de Pago
              </span>
              <div className="flex justify-between">
                <span>Efectivo (Bs.):</span>
                <span className="font-semibold">{formatBs(register.breakdown.efectivoBs)}</span>
              </div>
              <div className="flex justify-between">
                <span>Divisas ($):</span>
                <span className="font-semibold">{formatUsd(register.breakdown.divisaUsd)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tarjeta / Punto:</span>
                <span className="font-semibold">{formatBs(register.breakdown.tarjetaBs)}</span>
              </div>
              <div className="flex justify-between">
                <span>Pago Móvil:</span>
                <span className="font-semibold">{formatBs(register.breakdown.pagoMovilBs)}</span>
              </div>
              <div className="flex justify-between">
                <span>BioPago:</span>
                <span className="font-semibold">{formatBs(register.breakdown.biopagoBs)}</span>
              </div>
              {register.breakdown.transferenciaBs > 0 && (
                <div className="flex justify-between">
                  <span>Transferencia:</span>
                  <span className="font-semibold">
                    {formatBs(register.breakdown.transferenciaBs)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 4. Efectivo Esperado y Arqueo */}
          <div className="p-3 bg-slate-900 text-white rounded-xl space-y-1.5">
            <span className="font-bold text-[10px] text-slate-400 uppercase block tracking-wider font-sans">
              4. Efectivo Esperado en Caja
            </span>
            <div className="flex justify-between text-xs">
              <span>Esperado (Bs.):</span>
              <strong className="text-white text-sm">
                {formatBs(register.expectedCashBs || 0)}
              </strong>
            </div>
            <div className="flex justify-between text-xs">
              <span>Esperado ($):</span>
              <strong className="text-white text-sm">
                {formatUsd(register.expectedCashUsd || 0)}
              </strong>
            </div>

            {(register.countedCashBs !== undefined || register.countedCashUsd !== undefined) && (
              <div className="border-t border-slate-700 pt-1.5 mt-1.5 space-y-1 text-[11px]">
                {register.countedCashBs !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-slate-300">Contado Bs.:</span>
                    <span>
                      {formatBs(register.countedCashBs)} (Dif:{' '}
                      {register.differenceBs && register.differenceBs > 0 ? '+' : ''}
                      {formatBs(register.differenceBs || 0)})
                    </span>
                  </div>
                )}
                {register.countedCashUsd !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-slate-300">Contado $:</span>
                    <span>
                      {formatUsd(register.countedCashUsd)} (Dif:{' '}
                      {register.differenceUsd && register.differenceUsd > 0 ? '+' : ''}
                      {formatUsd(register.differenceUsd || 0)})
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {register.closingNotes && (
            <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 font-sans">
              <strong>Observaciones:</strong> {register.closingNotes}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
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
            className="flex items-center justify-center gap-1.5 px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer"
          >
            <Printer className="w-4 h-4 text-white" />
            <span>Imprimir Cuadre</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
