'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  OperatorCashRegister,
  SessionPaymentBreakdown,
  WorkDaySession,
} from '../models/session.model';
import { Sale } from '../models/sale.model';
import { AppSettings } from '../models/settings.model';
import { StorageService } from '../services/storage.service';
import { FirestoreService } from '../services/firestore.service';

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function computeSalesMetrics(
  salesList: Sale[],
  initialCashBs: number,
  initialCashUsd: number
) {
  let totalSalesBs = 0;
  let totalSalesUsd = 0;
  let totalCostBs = 0;
  let totalCostUsd = 0;

  const breakdown: SessionPaymentBreakdown = {
    efectivoBs: 0,
    efectivoUsd: 0,
    divisaBs: 0,
    divisaUsd: 0,
    tarjetaBs: 0,
    tarjetaUsd: 0,
    pagoMovilBs: 0,
    pagoMovilUsd: 0,
    biopagoBs: 0,
    biopagoUsd: 0,
    transferenciaBs: 0,
    otroBs: 0,
  };

  for (const sale of salesList) {
    totalSalesBs += sale.totalBs;
    totalSalesUsd += sale.totalUsd;

    for (const item of sale.items) {
      totalCostBs += (item.unitCostBs || 0) * item.quantity;
      totalCostUsd += (item.unitCostUsd || 0) * item.quantity;
    }

    if (sale.paymentMethod === 'efectivo') {
      breakdown.efectivoBs += sale.totalBs;
      breakdown.efectivoUsd += sale.totalUsd;
    } else if (sale.paymentMethod === 'divisa') {
      breakdown.divisaBs += sale.totalBs;
      breakdown.divisaUsd += sale.totalUsd;
    } else if (sale.paymentMethod === 'pago_movil') {
      breakdown.pagoMovilBs += sale.totalBs;
      breakdown.pagoMovilUsd += sale.totalUsd;
    } else if (sale.paymentMethod === 'tarjeta') {
      breakdown.tarjetaBs += sale.totalBs;
      breakdown.tarjetaUsd += sale.totalUsd;
    } else if (sale.paymentMethod === 'biopago') {
      breakdown.biopagoBs += sale.totalBs;
      breakdown.biopagoUsd += sale.totalUsd;
    } else if (sale.paymentMethod === 'transferencia') {
      breakdown.transferenciaBs += sale.totalBs;
    } else {
      breakdown.otroBs += sale.totalBs;
    }
  }

  const grossProfitBs = Math.max(0, totalSalesBs - totalCostBs);
  const grossProfitUsd = Math.max(0, totalSalesUsd - totalCostUsd);

  return {
    totalSalesCount: salesList.length,
    totalSalesBs,
    totalSalesUsd,
    grossProfitBs,
    grossProfitUsd,
    breakdown,
    expectedCashBs: Number((initialCashBs + breakdown.efectivoBs).toFixed(2)),
    expectedCashUsd: Number((initialCashUsd + breakdown.divisaUsd).toFixed(2)),
  };
}

function filterOperatorSalesForSession(
  sales: Sale[],
  session: WorkDaySession,
  reg: OperatorCashRegister
): Sale[] {
  return sales.filter((s) => {
    const matchesSession =
      s.sessionId === session.id ||
      (!s.sessionId && s.timestamp >= session.openedAt);
    if (!matchesSession) return false;

    if (s.operatorId) {
      return s.operatorId === reg.operatorId;
    }
    if (s.operatorName) {
      return s.operatorName.trim().toLowerCase() === reg.operatorName.trim().toLowerCase();
    }
    return false;
  });
}

export function useSessionController(
  storeId: string | null,
  settings: AppSettings,
  activeOperatorId: string | null = null,
  activeOperatorName: string | null = null
) {
  const [activeSession, setActiveSession] = useState<WorkDaySession | null>(() =>
    storeId ? StorageService.getActiveSession(storeId) : null
  );
  const [sessions, setSessions] = useState<WorkDaySession[]>(() =>
    storeId ? StorageService.getSessions(storeId) : []
  );
  const [prevStoreId, setPrevStoreId] = useState<string | null>(storeId);

  if (storeId !== prevStoreId) {
    setPrevStoreId(storeId);
    setActiveSession(storeId ? StorageService.getActiveSession(storeId) : null);
    setSessions(storeId ? StorageService.getSessions(storeId) : []);
  }

  useEffect(() => {
    if (!storeId) return;

    const unsub = FirestoreService.subscribeToSessions(
      storeId,
      (remoteSessions) => {
        const unique = remoteSessions.filter(
          (s, idx, self) => idx === self.findIndex((t) => t.id === s.id)
        );
        setSessions(unique);
        const open = unique.find((s) => s.status === 'open') || null;
        setActiveSession(open);
        StorageService.saveActiveSession(open, storeId);
      },
      (err) => {
        console.warn('Firestore sessions fallback:', err);
      }
    );
    return () => {
      if (unsub) unsub();
    };
  }, [storeId]);

  const todayDateString = getLocalDateString();
  const hasSessionClosedToday = sessions.some((s) => {
    if (s.status !== 'closed') return false;
    if (s.dateString === todayDateString) return true;
    if (s.openedAt) {
      const openedDate = new Date(s.openedAt);
      if (!isNaN(openedDate.getTime()) && getLocalDateString(openedDate) === todayDateString) {
        return true;
      }
    }
    return false;
  });

  const isDayOpen = !!activeSession && activeSession.status === 'open';

  const currentOperatorRegister: OperatorCashRegister | null = useMemo(() => {
    if (!isDayOpen || !activeSession || !activeOperatorId) return null;

    const registers = activeSession.operatorRegisters;
    if (registers && registers[activeOperatorId]) {
      return registers[activeOperatorId];
    }

    // Backwards-compatibility only if legacy session opened cash register without operatorRegisters map
    const hasNoRegisterMap = !registers || Object.keys(registers).length === 0;
    if (
      hasNoRegisterMap &&
      activeSession.cashRegisterOpened &&
      (!activeSession.cashRegisterOpenedBy ||
        (activeOperatorName &&
          activeSession.cashRegisterOpenedBy.trim().toLowerCase() ===
            activeOperatorName.trim().toLowerCase()))
    ) {
      return {
        operatorId: activeOperatorId,
        operatorName: activeSession.cashRegisterOpenedBy || activeOperatorName || 'Operador',
        status: 'open',
        openedAt: activeSession.cashRegisterOpenedAt || activeSession.openedAt,
        initialCashBs: activeSession.initialCashBs || 0,
        initialCashUsd: activeSession.initialCashUsd || 0,
      };
    }

    return null;
  }, [isDayOpen, activeSession, activeOperatorId, activeOperatorName]);

  const isCashRegisterOpen =
    isDayOpen && !!currentOperatorRegister && currentOperatorRegister.status === 'open';

  const hasOperatorClosedRegisterToday =
    isDayOpen && !!currentOperatorRegister && currentOperatorRegister.status === 'closed';

  const openDay = useCallback(
    (
      initialCashBs: number = 0,
      initialCashUsd: number = 0
    ): { success: boolean; session?: WorkDaySession; error?: string } => {
      if (!storeId) {
        return { success: false, error: 'Selecciona un comercio activo.' };
      }
      if (activeSession && activeSession.status === 'open') {
        return { success: false, error: 'Ya existe una jornada iniciada actualmente.' };
      }

      const todayStr = getLocalDateString();
      const closedToday = sessions.some((s) => {
        if (s.status !== 'closed') return false;
        if (s.dateString === todayStr) return true;
        if (s.openedAt) {
          const openedDate = new Date(s.openedAt);
          if (!isNaN(openedDate.getTime()) && getLocalDateString(openedDate) === todayStr) {
            return true;
          }
        }
        return false;
      });

      if (closedToday) {
        return {
          success: false,
          error: 'La jornada de hoy ya fue cerrada. Podrás iniciar una nueva jornada el día de mañana.',
        };
      }

      const now = new Date();
      const newSession: WorkDaySession = {
        id: `session_${todayStr}`,
        status: 'open',
        dateString: todayStr,
        openedAt: now.toISOString(),
        initialCashBs: Math.max(0, initialCashBs),
        initialCashUsd: Math.max(0, initialCashUsd),
        cashRegisterOpened: false,
        operatorRegisters: {},
      };

      setActiveSession(newSession);
      StorageService.saveActiveSession(newSession, storeId);

      const nextSessions = [newSession, ...sessions.filter((s) => s.id !== newSession.id)];
      setSessions(nextSessions);
      StorageService.saveSessions(nextSessions, storeId);

      FirestoreService.saveSession(storeId, newSession).catch((err) => {
        console.error('Error guardando jornada en Firestore', err);
      });

      return { success: true, session: newSession };
    },
    [storeId, activeSession, sessions]
  );

  const openCashRegister = useCallback(
    (
      initialCashBs: number,
      initialCashUsd: number,
      openedByName?: string,
      operatorIdOverride?: string
    ): { success: boolean; session?: WorkDaySession; error?: string } => {
      if (!storeId) {
        return { success: false, error: 'Selecciona un comercio activo.' };
      }
      if (!activeSession || activeSession.status !== 'open') {
        return {
          success: false,
          error: 'El día no está iniciado. Debe habilitarse primero en Reportes.',
        };
      }

      const targetOperatorId = (operatorIdOverride || activeOperatorId || '').trim();
      if (!targetOperatorId) {
        return {
          success: false,
          error: 'No se pudo identificar al operador activo.',
        };
      }

      const existingRegisters: Record<string, OperatorCashRegister> = {
        ...(activeSession.operatorRegisters || {}),
      };

      if (existingRegisters[targetOperatorId]?.status === 'closed') {
        return {
          success: false,
          error: 'Ya realizaste tu cuadre de caja en la jornada de hoy.',
        };
      }

      const cleanBy = (openedByName || activeOperatorName || 'Operador').trim().slice(0, 120);
      const nowIso = new Date().toISOString();

      existingRegisters[targetOperatorId] = {
        operatorId: targetOperatorId,
        operatorName: cleanBy,
        status: 'open',
        openedAt: nowIso,
        initialCashBs: Math.max(0, initialCashBs),
        initialCashUsd: Math.max(0, initialCashUsd),
      };

      const registerValues = Object.values(existingRegisters);
      const totalInitialBs = registerValues.reduce((acc, r) => acc + (r.initialCashBs || 0), 0);
      const totalInitialUsd = registerValues.reduce((acc, r) => acc + (r.initialCashUsd || 0), 0);

      const updatedSession: WorkDaySession = {
        ...activeSession,
        initialCashBs: Number(totalInitialBs.toFixed(2)),
        initialCashUsd: Number(totalInitialUsd.toFixed(2)),
        cashRegisterOpened: true,
        cashRegisterOpenedAt: nowIso,
        cashRegisterOpenedBy: cleanBy,
        operatorRegisters: existingRegisters,
      };

      setActiveSession(updatedSession);
      StorageService.saveActiveSession(updatedSession, storeId);

      const nextSessions = [
        updatedSession,
        ...sessions.filter((s) => s.id !== updatedSession.id),
      ];
      setSessions(nextSessions);
      StorageService.saveSessions(nextSessions, storeId);

      FirestoreService.saveSession(storeId, updatedSession).catch((err) => {
        console.error('Error guardando apertura de caja en Firestore', err);
      });

      return { success: true, session: updatedSession };
    },
    [storeId, activeSession, sessions, activeOperatorId, activeOperatorName]
  );

  const getOperatorReconciliationPreview = useCallback(
    (sales: Sale[], operatorIdOverride?: string): OperatorCashRegister | null => {
      if (!activeSession || activeSession.status !== 'open') return null;
      const targetId = (operatorIdOverride || activeOperatorId || '').trim();
      if (!targetId) return null;

      const reg =
        activeSession.operatorRegisters?.[targetId] ||
        (currentOperatorRegister?.operatorId === targetId ? currentOperatorRegister : null);
      if (!reg) return null;

      if (reg.status === 'closed') return reg;

      const opSales = filterOperatorSalesForSession(sales, activeSession, reg);
      const metrics = computeSalesMetrics(opSales, reg.initialCashBs, reg.initialCashUsd);

      return {
        ...reg,
        ...metrics,
      };
    },
    [activeSession, activeOperatorId, currentOperatorRegister]
  );

  const closeOperatorCashRegister = useCallback(
    (params: {
      sales: Sale[];
      countedCashBs?: number;
      countedCashUsd?: number;
      closingNotes?: string;
      operatorId?: string;
    }): { success: boolean; closedRegister?: OperatorCashRegister; error?: string } => {
      if (!storeId) {
        return { success: false, error: 'Selecciona un comercio activo.' };
      }
      if (!activeSession || activeSession.status !== 'open') {
        return { success: false, error: 'No hay ninguna jornada activa para cuadrar caja.' };
      }

      const targetId = (params.operatorId || activeOperatorId || '').trim();
      if (!targetId) {
        return { success: false, error: 'No se pudo identificar al operador activo.' };
      }

      const existingRegisters: Record<string, OperatorCashRegister> = {
        ...(activeSession.operatorRegisters || {}),
      };

      const openReg =
        existingRegisters[targetId] ||
        (currentOperatorRegister?.operatorId === targetId ? currentOperatorRegister : null);

      if (!openReg) {
        return {
          success: false,
          error: 'No tienes una caja abierta en esta jornada. Debes iniciarla primero en el POS.',
        };
      }

      if (openReg.status === 'closed') {
        return {
          success: false,
          error: 'Tu caja ya fue cuadrada y cerrada en esta jornada.',
        };
      }

      const opSales = filterOperatorSalesForSession(params.sales, activeSession, openReg);
      const metrics = computeSalesMetrics(opSales, openReg.initialCashBs, openReg.initialCashUsd);

      const hasCountedBs =
        params.countedCashBs !== undefined && !isNaN(params.countedCashBs);
      const hasCountedUsd =
        params.countedCashUsd !== undefined && !isNaN(params.countedCashUsd);

      const countedBs = hasCountedBs ? Math.max(0, Number(params.countedCashBs)) : undefined;
      const countedUsd = hasCountedUsd ? Math.max(0, Number(params.countedCashUsd)) : undefined;

      const closedRegister: OperatorCashRegister = {
        ...openReg,
        status: 'closed',
        closedAt: new Date().toISOString(),
        closingNotes: params.closingNotes?.trim() ? params.closingNotes.trim().slice(0, 300) : '',
        ...metrics,
        ...(countedBs !== undefined
          ? {
              countedCashBs: countedBs,
              differenceBs: Number((countedBs - metrics.expectedCashBs).toFixed(2)),
            }
          : {}),
        ...(countedUsd !== undefined
          ? {
              countedCashUsd: countedUsd,
              differenceUsd: Number((countedUsd - metrics.expectedCashUsd).toFixed(2)),
            }
          : {}),
      };

      existingRegisters[targetId] = closedRegister;

      const updatedSession: WorkDaySession = {
        ...activeSession,
        operatorRegisters: existingRegisters,
      };

      setActiveSession(updatedSession);
      StorageService.saveActiveSession(updatedSession, storeId);

      const nextSessions = [
        updatedSession,
        ...sessions.filter((s) => s.id !== updatedSession.id),
      ];
      setSessions(nextSessions);
      StorageService.saveSessions(nextSessions, storeId);

      FirestoreService.saveSession(storeId, updatedSession).catch((err) => {
        console.error('Error guardando cuadre de caja en Firestore', err);
      });

      return { success: true, closedRegister };
    },
    [storeId, activeSession, sessions, activeOperatorId, currentOperatorRegister]
  );

  const closeDay = useCallback(
    (params: {
      sales: Sale[];
      closingNotes?: string;
    }): { success: boolean; closedSession?: WorkDaySession; error?: string } => {
      if (!storeId) {
        return { success: false, error: 'Selecciona un comercio activo.' };
      }
      if (!activeSession || activeSession.status !== 'open') {
        return { success: false, error: 'No hay ninguna jornada activa para finalizar.' };
      }

      const { sales, closingNotes } = params;

      const sessionSales = sales.filter(
        (s) =>
          s.sessionId === activeSession.id ||
          (s.timestamp >= activeSession.openedAt && (!s.sessionId || s.sessionId === activeSession.id))
      );

      // Finalize any still-open operator registers when closing the day
      const finalizedRegisters: Record<string, OperatorCashRegister> = {};
      const existingRegs = activeSession.operatorRegisters || {};
      const closeTimeIso = new Date().toISOString();

      for (const [opId, reg] of Object.entries(existingRegs)) {
        if (reg.status === 'closed') {
          finalizedRegisters[opId] = reg;
        } else {
          const opSales = filterOperatorSalesForSession(sales, activeSession, reg);
          const opMetrics = computeSalesMetrics(opSales, reg.initialCashBs, reg.initialCashUsd);
          finalizedRegisters[opId] = {
            ...reg,
            status: 'closed',
            closedAt: closeTimeIso,
            closingNotes: reg.closingNotes || 'Cerrada al finalizar jornada',
            ...opMetrics,
          };
        }
      }

      const metrics = computeSalesMetrics(
        sessionSales,
        activeSession.initialCashBs,
        activeSession.initialCashUsd
      );

      let commissionBs = 0;
      let commissionUsd = 0;
      if (settings.commission.enabled && settings.commission.ratePercent > 0) {
        const factor = settings.commission.ratePercent / 100;
        if (settings.commission.target === 'total_sales') {
          commissionBs = Number((metrics.totalSalesBs * factor).toFixed(2));
          commissionUsd = Number((metrics.totalSalesUsd * factor).toFixed(2));
        } else {
          commissionBs = Number((metrics.grossProfitBs * factor).toFixed(2));
          commissionUsd = Number((metrics.grossProfitUsd * factor).toFixed(2));
        }
      }

      const closedSession: WorkDaySession = {
        ...activeSession,
        status: 'closed',
        closedAt: closeTimeIso,
        closingNotes: closingNotes?.trim() ? closingNotes.trim() : '',
        operatorRegisters: finalizedRegisters,
        totalSalesCount: metrics.totalSalesCount,
        totalSalesBs: metrics.totalSalesBs,
        totalSalesUsd: metrics.totalSalesUsd,
        grossProfitBs: metrics.grossProfitBs,
        grossProfitUsd: metrics.grossProfitUsd,
        commissionBs,
        commissionUsd,
        breakdown: metrics.breakdown,
        expectedCashBs: metrics.expectedCashBs,
        expectedCashUsd: metrics.expectedCashUsd,
      };

      const nextSessions = [
        closedSession,
        ...sessions.filter((s) => s.id !== closedSession.id),
      ];
      setSessions(nextSessions);
      StorageService.saveSessions(nextSessions, storeId);

      setActiveSession(null);
      StorageService.saveActiveSession(null, storeId);

      FirestoreService.saveSession(storeId, closedSession).catch((err) => {
        console.error('Error guardando cierre en Firestore', err);
      });

      return { success: true, closedSession };
    },
    [storeId, activeSession, sessions, settings]
  );

  const reloadSessions = useCallback(() => {
    if (!storeId) return;
    setActiveSession(StorageService.getActiveSession(storeId));
    setSessions(StorageService.getSessions(storeId));
  }, [storeId]);

  return {
    activeSession,
    currentOperatorRegister,
    isDayOpen,
    isCashRegisterOpen,
    hasOperatorClosedRegisterToday,
    hasSessionClosedToday,
    sessions,
    openDay,
    openCashRegister,
    getOperatorReconciliationPreview,
    closeOperatorCashRegister,
    closeDay,
    reloadSessions,
  };
}
