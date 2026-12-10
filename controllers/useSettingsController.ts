'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { AppSettings, CommissionSettings, ExchangeRateMode, IvaSettings, DEFAULT_APP_SETTINGS } from '../models/settings.model';
import { PaymentMethod } from '../models/sale.model';
import { StoreRole } from '../models/auth.model';
import { StorageService } from '../services/storage.service';
import { FirestoreService } from '../services/firestore.service';
import { DolarApiService } from '../services/dolarApi.service';

export function useSettingsController(
  storeId: string | null,
  roleOrPermission: StoreRole | boolean | null
) {
  const [settings, setSettings] = useState<AppSettings>(() =>
    storeId ? StorageService.getSettings(storeId) : DEFAULT_APP_SETTINGS
  );
  const [isSyncingRate, setIsSyncingRate] = useState<boolean>(false);
  const lastAutoSyncedStoreRef = useRef<string | null>(null);
  const [prevStoreId, setPrevStoreId] = useState<string | null>(storeId);

  const canModifySettings =
    typeof roleOrPermission === 'boolean' ? roleOrPermission : roleOrPermission === 'owner';

  if (storeId !== prevStoreId) {
    setPrevStoreId(storeId);
    setSettings(storeId ? StorageService.getSettings(storeId) : DEFAULT_APP_SETTINGS);
  }

  // Real-time Firestore sync scoped by storeId
  useEffect(() => {
    if (!storeId) return;

    const unsub = FirestoreService.subscribeToSettings(
      storeId,
      (remoteSettings) => {
        setSettings((prev) => ({
          ...prev,
          ...remoteSettings,
          exchangeRateMode: remoteSettings.exchangeRateMode || prev.exchangeRateMode || 'manual',
          commission: {
            ...prev.commission,
            ...(remoteSettings.commission || {}),
          },
          iva: {
            ...prev.iva,
            ...(remoteSettings.iva || {}),
            rates:
              Array.isArray(remoteSettings.iva?.rates) && remoteSettings.iva.rates.length > 0
                ? remoteSettings.iva.rates
                : prev.iva?.rates || DEFAULT_APP_SETTINGS.iva.rates,
          },
        }));
      },
      (err) => {
        console.warn('Firestore settings fallback:', err);
      }
    );
    return () => {
      if (unsub) unsub();
    };
  }, [storeId]);

  const updateExchangeRate = useCallback(
    (rate: number) => {
      if (rate <= 0 || !storeId || !canModifySettings) return;
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          exchangeRateUsdToBs: rate,
          exchangeRateMode: 'manual',
        };
        StorageService.saveSettings(next, storeId);
        FirestoreService.saveSettings(storeId, next).catch((err) => {
          console.error('Error guardando tasa en Firestore', err);
        });
        return next;
      });
    },
    [storeId, canModifySettings]
  );

  const syncOfficialRate = useCallback(async (): Promise<{
    success: boolean;
    rate?: number;
    error?: string;
  }> => {
    if (!storeId || !canModifySettings) {
      return { success: false, error: 'No tienes permiso para modificar los ajustes del sistema.' };
    }
    setIsSyncingRate(true);
    try {
      const result = await DolarApiService.fetchOfficialRate();
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          exchangeRateUsdToBs: result.rate,
          exchangeRateMode: 'auto',
          exchangeRateLastSync: result.updatedAt,
          exchangeRateSourceDate: result.sourceDate,
        };
        StorageService.saveSettings(next, storeId);
        FirestoreService.saveSettings(storeId, next).catch((err) => {
          console.error('Error sincronizando tasa en Firestore', err);
        });
        return next;
      });
      return { success: true, rate: result.rate };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Error desconocido de conexión';
      return { success: false, error: errorMsg };
    } finally {
      setIsSyncingRate(false);
    }
  }, [storeId, canModifySettings]);

  const setExchangeRateMode = useCallback(
    async (mode: ExchangeRateMode, manualRate?: number) => {
      if (!storeId || !canModifySettings) return;
      if (mode === 'manual') {
        setSettings((prev) => {
          const rateToUse = manualRate && manualRate > 0 ? manualRate : prev.exchangeRateUsdToBs;
          const next: AppSettings = {
            ...prev,
            exchangeRateMode: 'manual',
            exchangeRateUsdToBs: rateToUse,
          };
          StorageService.saveSettings(next, storeId);
          FirestoreService.saveSettings(storeId, next).catch((err) => {
            console.error('Error guardando modo manual en Firestore', err);
          });
          return next;
        });
      } else {
        await syncOfficialRate();
      }
    },
    [storeId, canModifySettings, syncOfficialRate]
  );

  // Auto-sync for owners if mode is 'auto' and last sync is older than 30 minutes
  useEffect(() => {
    if (!storeId || !canModifySettings) return;
    if (lastAutoSyncedStoreRef.current === storeId) return;

    if (settings.exchangeRateMode === 'auto') {
      lastAutoSyncedStoreRef.current = storeId;
      const lastSync = settings.exchangeRateLastSync ? new Date(settings.exchangeRateLastSync).getTime() : 0;
      const thirtyMinutesAgo = Date.now() - 30 * 60 * 1000;
      if (lastSync < thirtyMinutesAgo) {
        const timer = setTimeout(() => {
          syncOfficialRate().catch((err) => {
            console.warn('Auto-sync on mount failed:', err);
          });
        }, 150);
        return () => clearTimeout(timer);
      }
    }
  }, [storeId, canModifySettings, settings.exchangeRateMode, settings.exchangeRateLastSync, syncOfficialRate]);

  const updateCommission = useCallback(
    (commission: CommissionSettings) => {
      if (!storeId || !canModifySettings) return;
      setSettings((prev) => {
        const next = { ...prev, commission };
        StorageService.saveSettings(next, storeId);
        FirestoreService.saveSettings(storeId, next).catch((err) => {
          console.error('Error guardando comisión en Firestore', err);
        });
        return next;
      });
    },
    [storeId, canModifySettings]
  );

  const updateCreditSettings = useCallback(
    (allowCreditSales: boolean) => {
      if (!storeId || !canModifySettings) return;
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          allowCreditSales,
        };
        StorageService.saveSettings(next, storeId);
        FirestoreService.saveSettings(storeId, next).catch((err) => {
          console.error('Error guardando configuración de crédito en Firestore', err);
        });
        return next;
      });
    },
    [storeId, canModifySettings]
  );

  const updateEnabledPaymentMethods = useCallback(
    (enabledPaymentMethods: PaymentMethod[]) => {
      if (!storeId || !canModifySettings) return;
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          enabledPaymentMethods,
        };
        StorageService.saveSettings(next, storeId);
        FirestoreService.saveSettings(storeId, next).catch((err) => {
          console.error('Error guardando métodos de pago en Firestore', err);
        });
        return next;
      });
    },
    [storeId, canModifySettings]
  );

  const updateIvaSettings = useCallback(
    (iva: IvaSettings) => {
      if (!storeId || !canModifySettings) return;
      setSettings((prev) => {
        const next: AppSettings = {
          ...prev,
          iva,
        };
        StorageService.saveSettings(next, storeId);
        FirestoreService.saveSettings(storeId, next).catch((err) => {
          console.error('Error guardando configuración de IVA en Firestore', err);
        });
        return next;
      });
    },
    [storeId, canModifySettings]
  );

  const reloadSettings = useCallback(() => {
    if (!storeId) return;
    setSettings(StorageService.getSettings(storeId));
  }, [storeId]);

  const formatBs = useCallback((amount: number): string => {
    const formatted = new Intl.NumberFormat('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    }).format(amount);
    return `Bs. ${formatted}`;
  }, []);

  const formatUsd = useCallback((amount: number): string => {
    const formatted = new Intl.NumberFormat('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return `$ ${formatted}`;
  }, []);

  const usdToBs = useCallback(
    (amountUsd: number): number => {
      return Number((amountUsd * settings.exchangeRateUsdToBs).toFixed(2));
    },
    [settings.exchangeRateUsdToBs]
  );

  const bsToUsd = useCallback(
    (amountBs: number): number => {
      if (settings.exchangeRateUsdToBs <= 0) return 0;
      return Number((amountBs / settings.exchangeRateUsdToBs).toFixed(2));
    },
    [settings.exchangeRateUsdToBs]
  );

  return {
    settings,
    isSyncingRate,
    canModifySettings,
    updateExchangeRate,
    setExchangeRateMode,
    syncOfficialRate,
    updateCommission,
    updateCreditSettings,
    updateEnabledPaymentMethods,
    updateIvaSettings,
    reloadSettings,
    formatBs,
    formatUsd,
    usdToBs,
    bsToUsd,
  };
}
