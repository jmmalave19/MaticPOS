import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  limit,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Product } from '../models/product.model';
import { Sale } from '../models/sale.model';
import { WorkDaySession } from '../models/session.model';
import { AppSettings } from '../models/settings.model';
import { Customer } from '../models/customer.model';
import { StorageService } from './storage.service';

/**
 * Sanitiza recursivamente cualquier objeto para Firestore, eliminando valores `undefined`
 * que de lo contrario causan "Unsupported field value: undefined" en Firestore.
 */
function cleanForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }
  if (Array.isArray(data)) {
    return data
      .filter((item) => item !== undefined)
      .map((item) => cleanForFirestore(item)) as unknown as T;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(data)) {
      if (val !== undefined) {
        cleaned[key] = cleanForFirestore(val);
      }
    }
    return cleaned as T;
  }
  return data;
}

function isPermissionError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = String((err as { code: unknown }).code);
    return code.includes('permission-denied') || code.includes('unauthenticated');
  }
  return false;
}

function processSnapshotError(error: unknown, path: string, onError?: (err: Error) => void) {
  if (onError && error instanceof Error) onError(error);
  if (isPermissionError(error)) {
    handleFirestoreError(error, OperationType.GET, path);
  } else {
    console.warn(`[Firestore offline fallback] ${path}:`, error);
  }
}

export class FirestoreService {
  // --- PRODUCTS (scoped to stores/{storeId}/products) ---
  static subscribeToProducts(
    storeId: string,
    onData: (products: Product[], pendingWriteIds?: string[], fromCache?: boolean) => void,
    onError?: (err: Error) => void
  ) {
    if (!storeId || !auth.currentUser) return () => {};
    const colPath = `stores/${storeId}/products`;
    try {
      const q = query(collection(db, 'stores', storeId, 'products'), limit(500));
      return onSnapshot(
        q,
        { includeMetadataChanges: true },
        (snapshot) => {
          const list: Product[] = [];
          const pendingWriteIds: string[] = [];
          const seen = new Set<string>();
          snapshot.forEach((docSnap) => {
            const p = docSnap.data() as Product;
            if (p && p.id && !seen.has(p.id)) {
              seen.add(p.id);
              list.push(p);
              if (docSnap.metadata.hasPendingWrites) {
                pendingWriteIds.push(p.id);
              }
            }
          });
          StorageService.saveProducts(list, storeId);
          onData(list, pendingWriteIds, snapshot.metadata.fromCache);
        },
        (error) => {
          processSnapshotError(error, colPath, onError);
        }
      );
    } catch (error) {
      processSnapshotError(error, colPath, onError);
      return () => {};
    }
  }

  static async saveProduct(storeId: string, product: Product): Promise<void> {
    if (!storeId || !auth.currentUser) return;
    const docPath = `stores/${storeId}/products/${product.id}`;
    try {
      const docRef = doc(db, 'stores', storeId, 'products', product.id);
      await setDoc(docRef, cleanForFirestore(product), { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }

  static async deleteProduct(storeId: string, productId: string): Promise<void> {
    if (!storeId || !auth.currentUser) return;
    const docPath = `stores/${storeId}/products/${productId}`;
    try {
      const docRef = doc(db, 'stores', storeId, 'products', productId);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  }

  // --- SALES (scoped to stores/{storeId}/sales) ---
  static subscribeToSales(
    storeId: string,
    onData: (sales: Sale[]) => void,
    onError?: (err: Error) => void
  ) {
    if (!storeId || !auth.currentUser) return () => {};
    const colPath = `stores/${storeId}/sales`;
    try {
      const q = query(collection(db, 'stores', storeId, 'sales'), limit(500));
      return onSnapshot(
        q,
        (snapshot) => {
          const list: Sale[] = [];
          const seen = new Set<string>();
          snapshot.forEach((docSnap) => {
            const s = docSnap.data() as Sale;
            if (s && s.id && !seen.has(s.id)) {
              seen.add(s.id);
              list.push(s);
            }
          });
          list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          StorageService.saveSales(list, storeId);
          onData(list);
        },
        (error) => {
          processSnapshotError(error, colPath, onError);
        }
      );
    } catch (error) {
      processSnapshotError(error, colPath, onError);
      return () => {};
    }
  }

  static async saveSale(storeId: string, sale: Sale): Promise<void> {
    if (!storeId || !auth.currentUser) return;
    const docPath = `stores/${storeId}/sales/${sale.id}`;
    try {
      const docRef = doc(db, 'stores', storeId, 'sales', sale.id);
      await setDoc(docRef, cleanForFirestore(sale));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }

  static async deleteSale(storeId: string, saleId: string): Promise<void> {
    if (!storeId || !auth.currentUser) return;
    const docPath = `stores/${storeId}/sales/${saleId}`;
    try {
      const docRef = doc(db, 'stores', storeId, 'sales', saleId);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  }

  // --- SESSIONS (scoped to stores/{storeId}/sessions) ---
  static subscribeToSessions(
    storeId: string,
    onData: (sessions: WorkDaySession[]) => void,
    onError?: (err: Error) => void
  ) {
    if (!storeId || !auth.currentUser) return () => {};
    const colPath = `stores/${storeId}/sessions`;
    try {
      const q = query(collection(db, 'stores', storeId, 'sessions'), limit(200));
      return onSnapshot(
        q,
        (snapshot) => {
          const list: WorkDaySession[] = [];
          const seen = new Set<string>();
          snapshot.forEach((docSnap) => {
            const sess = docSnap.data() as WorkDaySession;
            if (sess && sess.id && !seen.has(sess.id)) {
              seen.add(sess.id);
              list.push(sess);
            }
          });
          list.sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
          StorageService.saveSessions(list, storeId);
          onData(list);
        },
        (error) => {
          processSnapshotError(error, colPath, onError);
        }
      );
    } catch (error) {
      processSnapshotError(error, colPath, onError);
      return () => {};
    }
  }

  static async saveSession(storeId: string, session: WorkDaySession): Promise<void> {
    if (!storeId || !auth.currentUser) return;
    const docPath = `stores/${storeId}/sessions/${session.id}`;
    try {
      const docRef = doc(db, 'stores', storeId, 'sessions', session.id);
      await setDoc(docRef, cleanForFirestore(session), { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }

  // --- SETTINGS (scoped to stores/{storeId}/settings/app_settings) ---
  static subscribeToSettings(
    storeId: string,
    onData: (settings: AppSettings) => void,
    onError?: (err: Error) => void
  ) {
    if (!storeId || !auth.currentUser) return () => {};
    const docPath = `stores/${storeId}/settings/app_settings`;
    try {
      const docRef = doc(db, 'stores', storeId, 'settings', 'app_settings');
      return onSnapshot(
        docRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data() as AppSettings;
            StorageService.saveSettings(data, storeId);
            onData(data);
          }
        },
        (error) => {
          processSnapshotError(error, docPath, onError);
        }
      );
    } catch (error) {
      processSnapshotError(error, docPath, onError);
      return () => {};
    }
  }

  static async saveSettings(storeId: string, settings: AppSettings): Promise<void> {
    if (!storeId || !auth.currentUser) return;
    const docPath = `stores/${storeId}/settings/app_settings`;
    try {
      const docRef = doc(db, 'stores', storeId, 'settings', 'app_settings');
      await setDoc(docRef, cleanForFirestore(settings), { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }

  // --- CUSTOMERS (scoped to stores/{storeId}/customers) ---
  static subscribeToCustomers(
    storeId: string,
    onData: (customers: Customer[]) => void,
    onError?: (err: Error) => void
  ) {
    if (!storeId || !auth.currentUser) return () => {};
    const colPath = `stores/${storeId}/customers`;
    try {
      const q = query(collection(db, 'stores', storeId, 'customers'), limit(500));
      return onSnapshot(
        q,
        (snapshot) => {
          const list: Customer[] = [];
          const seen = new Set<string>();
          snapshot.forEach((docSnap) => {
            const c = docSnap.data() as Customer;
            if (c && c.id && !seen.has(c.id)) {
              seen.add(c.id);
              list.push(c);
            }
          });
          StorageService.saveCustomers(list, storeId);
          onData(list);
        },
        (error) => {
          processSnapshotError(error, colPath, onError);
        }
      );
    } catch (error) {
      processSnapshotError(error, colPath, onError);
      return () => {};
    }
  }

  static async saveCustomer(storeId: string, customer: Customer): Promise<void> {
    if (!storeId || !auth.currentUser) return;
    const docPath = `stores/${storeId}/customers/${customer.id}`;
    try {
      const docRef = doc(db, 'stores', storeId, 'customers', customer.id);
      await setDoc(docRef, cleanForFirestore(customer), { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  }
}
