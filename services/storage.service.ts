import { Product, StockAdjustment } from '../models/product.model';
import { Sale } from '../models/sale.model';
import { AppSettings, DEFAULT_APP_SETTINGS } from '../models/settings.model';
import { WorkDaySession } from '../models/session.model';
import { CurrencyConfig, DEFAULT_CURRENCIES } from '../models/currency.model';
import { Customer, normalizeCustomerDoc } from '../models/customer.model';

const STORAGE_KEYS = {
  PRODUCTS: 'stockventa_products_v2',
  SALES: 'stockventa_sales_v2',
  ADJUSTMENTS: 'stockventa_adjustments_v2',
  SETTINGS: 'stockventa_settings_v2',
  SESSIONS: 'stockventa_sessions_v2',
  ACTIVE_SESSION: 'stockventa_active_session_v2',
  CURRENCY_CONFIG: 'stockventa_currency_config_v2',
  CUSTOMERS: 'stockventa_customers_v2',
  PENDING_SYNC_PRODUCTS: 'stockventa_pending_sync_products_v1',
  ACTIVE_STORE_PREFIX: 'stockventa_active_store_uid_',
} as const;

export class StorageService {
  private static activeStoreId: string | null = null;

  private static isBrowser(): boolean {
    return typeof window !== 'undefined';
  }

  static setActiveStoreId(storeId: string | null): void {
    this.activeStoreId = storeId;
  }

  static getActiveStoreId(): string | null {
    return this.activeStoreId;
  }

  private static scopedKey(baseKey: string, storeId?: string | null): string | null {
    const resolvedStoreId = storeId !== undefined ? storeId : this.activeStoreId;
    if (!resolvedStoreId) return null;
    return `${baseKey}__store_${resolvedStoreId}`;
  }

  static getUserLastStoreId(uid: string): string | null {
    if (!this.isBrowser() || !uid) return null;
    try {
      return localStorage.getItem(`${STORAGE_KEYS.ACTIVE_STORE_PREFIX}${uid}`);
    } catch {
      return null;
    }
  }

  static saveUserLastStoreId(uid: string, storeId: string | null): void {
    if (!this.isBrowser() || !uid) return;
    try {
      const key = `${STORAGE_KEYS.ACTIVE_STORE_PREFIX}${uid}`;
      if (storeId) {
        localStorage.setItem(key, storeId);
      } else {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.error('Error guardando comercio activo del usuario', e);
    }
  }

  // --- PENDING SYNC PRODUCTS ---
  static getPendingSyncProductIds(storeId?: string | null): string[] {
    if (!this.isBrowser()) return [];
    const key = this.scopedKey(STORAGE_KEYS.PENDING_SYNC_PRODUCTS, storeId);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  static savePendingSyncProductIds(ids: string[], storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.PENDING_SYNC_PRODUCTS, storeId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(ids));
    } catch (e) {
      console.error('Error guardando IDs pendientes de sincronización', e);
    }
  }

  // --- PRODUCTS ---
  static getProducts(storeId?: string | null): Product[] {
    if (!this.isBrowser()) return [];
    const key = this.scopedKey(STORAGE_KEYS.PRODUCTS, storeId);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error cargando productos', e);
      return [];
    }
  }

  static saveProducts(products: Product[], storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.PRODUCTS, storeId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(products));
    } catch (e) {
      console.error('Error guardando productos', e);
    }
  }

  // --- SALES ---
  static getSales(storeId?: string | null): Sale[] {
    if (!this.isBrowser()) return [];
    const key = this.scopedKey(STORAGE_KEYS.SALES, storeId);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error cargando ventas', e);
      return [];
    }
  }

  static saveSales(sales: Sale[], storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.SALES, storeId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(sales));
    } catch (e) {
      console.error('Error guardando ventas', e);
    }
  }

  // --- ADJUSTMENTS ---
  static getAdjustments(storeId?: string | null): StockAdjustment[] {
    if (!this.isBrowser()) return [];
    const key = this.scopedKey(STORAGE_KEYS.ADJUSTMENTS, storeId);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error cargando ajustes', e);
      return [];
    }
  }

  static saveAdjustments(adjustments: StockAdjustment[], storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.ADJUSTMENTS, storeId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(adjustments));
    } catch (e) {
      console.error('Error guardando ajustes', e);
    }
  }

  // --- CUSTOMERS ---
  static getCustomers(storeId?: string | null): Customer[] {
    if (!this.isBrowser()) return [];
    const key = this.scopedKey(STORAGE_KEYS.CUSTOMERS, storeId);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error cargando clientes', e);
      return [];
    }
  }

  static saveCustomers(customers: Customer[], storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.CUSTOMERS, storeId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(customers));
    } catch (e) {
      console.error('Error guardando clientes', e);
    }
  }

  static saveCustomer(customer: Customer, storeId?: string | null): Customer {
    const list = this.getCustomers(storeId);
    const normalizedDoc = normalizeCustomerDoc(customer.docId);
    const existingIdx = list.findIndex(
      (c) => c.id === customer.id || normalizeCustomerDoc(c.docId) === normalizedDoc
    );

    const toSave: Customer = {
      ...customer,
      docId: normalizedDoc,
    };

    if (existingIdx > -1) {
      list[existingIdx] = {
        ...list[existingIdx],
        ...toSave,
      };
    } else {
      list.unshift(toSave);
    }

    this.saveCustomers(list, storeId);
    return toSave;
  }

  static findCustomerByDoc(docInput: string, storeId?: string | null): Customer | undefined {
    const target = normalizeCustomerDoc(docInput);
    if (!target) return undefined;
    const list = this.getCustomers(storeId);
    return list.find((c) => normalizeCustomerDoc(c.docId) === target);
  }

  static updateCustomerDebt(
    customerId: string,
    deltaBs: number,
    deltaUsd: number,
    storeId?: string | null
  ): Customer | undefined {
    const list = this.getCustomers(storeId);
    const idx = list.findIndex((c) => c.id === customerId);
    if (idx === -1) return undefined;

    const current = list[idx];
    const updated: Customer = {
      ...current,
      creditBalanceBs: Math.max(0, Number(((current.creditBalanceBs || 0) + deltaBs).toFixed(2))),
      creditBalanceUsd: Math.max(0, Number(((current.creditBalanceUsd || 0) + deltaUsd).toFixed(2))),
      lastPurchaseDate: new Date().toISOString(),
    };

    list[idx] = updated;
    this.saveCustomers(list, storeId);
    return updated;
  }

  // --- APP SETTINGS (Exchange rate, commission, payment methods & credit) ---
  static getSettings(storeId?: string | null): AppSettings {
    if (!this.isBrowser()) return DEFAULT_APP_SETTINGS;
    const key = this.scopedKey(STORAGE_KEYS.SETTINGS, storeId);
    if (!key) return DEFAULT_APP_SETTINGS;
    try {
      const data = localStorage.getItem(key);
      if (!data) return DEFAULT_APP_SETTINGS;
      const parsed = JSON.parse(data);
      return {
        ...DEFAULT_APP_SETTINGS,
        ...parsed,
        commission: {
          ...DEFAULT_APP_SETTINGS.commission,
          ...(parsed.commission || {}),
        },
        allowCreditSales: parsed.allowCreditSales ?? DEFAULT_APP_SETTINGS.allowCreditSales,
        enabledPaymentMethods:
          Array.isArray(parsed.enabledPaymentMethods) && parsed.enabledPaymentMethods.length > 0
            ? parsed.enabledPaymentMethods
            : DEFAULT_APP_SETTINGS.enabledPaymentMethods,
        iva: {
          ...DEFAULT_APP_SETTINGS.iva,
          ...(parsed.iva || {}),
          rates:
            Array.isArray(parsed.iva?.rates) && parsed.iva.rates.length > 0
              ? parsed.iva.rates
              : DEFAULT_APP_SETTINGS.iva.rates,
        },
      };
    } catch (e) {
      console.error('Error cargando ajustes', e);
      return DEFAULT_APP_SETTINGS;
    }
  }

  static saveSettings(settings: AppSettings, storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.SETTINGS, storeId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(settings));
    } catch (e) {
      console.error('Error guardando ajustes', e);
    }
  }

  // --- CURRENCY CONFIG (Multicurrency) ---
  static getCurrencyConfig(storeId?: string | null): CurrencyConfig {
    const defaultConfig: CurrencyConfig = {
      baseCurrencyCode: 'VES',
      activeDisplayCurrencyCode: 'VES',
      currencies: DEFAULT_CURRENCIES,
      lastUpdated: new Date().toISOString(),
    };

    if (!this.isBrowser()) return defaultConfig;
    const key = this.scopedKey(STORAGE_KEYS.CURRENCY_CONFIG, storeId);
    if (!key) return defaultConfig;
    try {
      const data = localStorage.getItem(key);
      if (!data) return defaultConfig;
      const parsed = JSON.parse(data);
      return {
        ...defaultConfig,
        ...parsed,
        currencies: parsed.currencies || DEFAULT_CURRENCIES,
      };
    } catch (e) {
      console.error('Error cargando configuración de moneda', e);
      return defaultConfig;
    }
  }

  static saveCurrencyConfig(config: CurrencyConfig, storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.CURRENCY_CONFIG, storeId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(config));
    } catch (e) {
      console.error('Error guardando configuración de moneda', e);
    }
  }

  // --- SESSIONS ---
  static getSessions(storeId?: string | null): WorkDaySession[] {
    if (!this.isBrowser()) return [];
    const key = this.scopedKey(STORAGE_KEYS.SESSIONS, storeId);
    if (!key) return [];
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error cargando sesiones', e);
      return [];
    }
  }

  static saveSessions(sessions: WorkDaySession[], storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.SESSIONS, storeId);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(sessions));
    } catch (e) {
      console.error('Error guardando sesiones', e);
    }
  }

  static getActiveSession(storeId?: string | null): WorkDaySession | null {
    if (!this.isBrowser()) return null;
    const key = this.scopedKey(STORAGE_KEYS.ACTIVE_SESSION, storeId);
    if (!key) return null;
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Error cargando sesión activa', e);
      return null;
    }
  }

  static saveActiveSession(session: WorkDaySession | null, storeId?: string | null): void {
    if (!this.isBrowser()) return;
    const key = this.scopedKey(STORAGE_KEYS.ACTIVE_SESSION, storeId);
    if (!key) return;
    try {
      if (session) {
        localStorage.setItem(key, JSON.stringify(session));
      } else {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.error('Error guardando sesión activa', e);
    }
  }

  // --- EXPORT & IMPORT BACKUP (scoped to active store) ---
  static exportFullBackup(storeId?: string | null): string {
    const backup = {
      version: '2.2',
      storeId: storeId ?? this.activeStoreId,
      exportedAt: new Date().toISOString(),
      products: this.getProducts(storeId),
      sales: this.getSales(storeId),
      customers: this.getCustomers(storeId),
      adjustments: this.getAdjustments(storeId),
      settings: this.getSettings(storeId),
      sessions: this.getSessions(storeId),
      activeSession: this.getActiveSession(storeId),
    };
    return JSON.stringify(backup, null, 2);
  }

  static importFullBackup(jsonContent: string, storeId?: string | null): { success: boolean; message: string } {
    try {
      const data = JSON.parse(jsonContent);
      if (!data || typeof data !== 'object') {
        return { success: false, message: 'El archivo JSON no tiene un formato válido.' };
      }

      if (Array.isArray(data.products)) this.saveProducts(data.products, storeId);
      if (Array.isArray(data.sales)) this.saveSales(data.sales, storeId);
      if (Array.isArray(data.customers)) this.saveCustomers(data.customers, storeId);
      if (Array.isArray(data.adjustments)) this.saveAdjustments(data.adjustments, storeId);
      if (data.settings) this.saveSettings(data.settings, storeId);
      if (Array.isArray(data.sessions)) this.saveSessions(data.sessions, storeId);
      if (data.activeSession !== undefined) this.saveActiveSession(data.activeSession, storeId);

      return { success: true, message: 'Copia de seguridad restaurada correctamente.' };
    } catch {
      return { success: false, message: 'Error al procesar la copia de seguridad.' };
    }
  }
}
