'use client';

import { useState, useEffect, useCallback } from 'react';
import { WorkDaySession } from '../models/session.model';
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

export function useSessionController(storeId: string | null, settings: AppSettings) {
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

  const openDay = useCallback(
    (initialCashBs: number = 0, initialCashUsd: number = 0): { success: boolean; session?: WorkDaySession; error?: string } => {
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

  const closeDay = useCallback(
    (params: { sales: Sale[]; closingNotes?: string }): { success: boolean; closedSession?: WorkDaySession; error?: string } => {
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

      let totalSalesBs = 0;
      let totalSalesUsd = 0;
      let totalCostBs = 0;
      let totalCostUsd = 0;

      const breakdown = {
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

      for (const sale of sessionSales) {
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

      let commissionBs = 0;
      let commissionUsd = 0;
      if (settings.commission.enabled && settings.commission.ratePercent > 0) {
        const factor = settings.commission.ratePercent / 100;
        if (settings.commission.target === 'total_sales') {
          commissionBs = Number((totalSalesBs * factor).toFixed(2));
          commissionUsd = Number((totalSalesUsd * factor).toFixed(2));
        } else {
          commissionBs = Number((grossProfitBs * factor).toFixed(2));
          commissionUsd = Number((grossProfitUsd * factor).toFixed(2));
        }
      }

      const closedSession: WorkDaySession = {
        ...activeSession,
        status: 'closed',
        closedAt: new Date().toISOString(),
        closingNotes: closingNotes?.trim() ? closingNotes.trim() : '',
        totalSalesCount: sessionSales.length,
        totalSalesBs,
        totalSalesUsd,
        grossProfitBs,
        grossProfitUsd,
        commissionBs,
        commissionUsd,
        breakdown,
        expectedCashBs: activeSession.initialCashBs + breakdown.efectivoBs,
        expectedCashUsd: activeSession.initialCashUsd + breakdown.efectivoUsd,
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
    isDayOpen: !!activeSession && activeSession.status === 'open',
    hasSessionClosedToday,
    sessions,
    openDay,
    closeDay,
    reloadSessions,
  };
}
