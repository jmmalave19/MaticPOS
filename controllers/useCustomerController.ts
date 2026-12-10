'use client';

import { useState, useEffect, useCallback } from 'react';
import { Customer, normalizeCustomerDoc } from '../models/customer.model';
import { StorageService } from '../services/storage.service';
import { FirestoreService } from '../services/firestore.service';

export function useCustomerController(storeId: string | null) {
  const [customers, setCustomers] = useState<Customer[]>(() =>
    storeId ? StorageService.getCustomers(storeId) : []
  );
  const [prevStoreId, setPrevStoreId] = useState<string | null>(storeId);

  if (storeId !== prevStoreId) {
    setPrevStoreId(storeId);
    setCustomers(storeId ? StorageService.getCustomers(storeId) : []);
  }

  useEffect(() => {
    if (!storeId) return;

    const unsub = FirestoreService.subscribeToCustomers(
      storeId,
      (remoteCustomers) => {
        setCustomers(remoteCustomers);
      },
      (err) => {
        console.warn('Firestore customers fallback:', err);
      }
    );
    return () => {
      if (unsub) unsub();
    };
  }, [storeId]);

  const findCustomerByDoc = useCallback(
    (docInput: string): Customer | undefined => {
      const target = normalizeCustomerDoc(docInput);
      if (!target) return undefined;
      return customers.find((c) => normalizeCustomerDoc(c.docId) === target);
    },
    [customers]
  );

  const saveCustomer = useCallback(
    (data: {
      id?: string;
      docId: string;
      name: string;
      phone?: string;
      address?: string;
      email?: string;
      creditBalanceBs?: number;
      creditBalanceUsd?: number;
      notes?: string;
    }): Customer => {
      const normalizedDoc = normalizeCustomerDoc(data.docId);
      const existing = customers.find(
        (c) => c.id === data.id || normalizeCustomerDoc(c.docId) === normalizedDoc
      );

      const customerToSave: Customer = {
        id: data.id || existing?.id || `cust_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        docId: normalizedDoc,
        name: data.name.trim(),
        phone: data.phone?.trim(),
        address: data.address?.trim(),
        email: data.email?.trim() || existing?.email,
        creditBalanceBs: data.creditBalanceBs !== undefined ? data.creditBalanceBs : (existing?.creditBalanceBs || 0),
        creditBalanceUsd: data.creditBalanceUsd !== undefined ? data.creditBalanceUsd : (existing?.creditBalanceUsd || 0),
        lastPurchaseDate: existing?.lastPurchaseDate,
        notes: data.notes?.trim(),
        createdAt: existing?.createdAt || new Date().toISOString(),
      };

      if (!storeId) {
        return customerToSave;
      }

      const saved = StorageService.saveCustomer(customerToSave, storeId);
      setCustomers((prev) => {
        const idx = prev.findIndex((c) => c.id === saved.id);
        if (idx > -1) {
          const updated = [...prev];
          updated[idx] = saved;
          return updated;
        }
        return [saved, ...prev];
      });

      FirestoreService.saveCustomer(storeId, saved).catch((err) => {
        console.error('Error guardando cliente en Firestore', err);
      });

      return saved;
    },
    [storeId, customers]
  );

  const addDebtToCustomer = useCallback(
    (customerId: string, deltaBs: number, deltaUsd: number) => {
      if (!storeId) return;
      const updated = StorageService.updateCustomerDebt(customerId, deltaBs, deltaUsd, storeId);
      if (updated) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === customerId ? updated : c))
        );
        FirestoreService.saveCustomer(storeId, updated).catch((err) => {
          console.error('Error actualizando deuda en Firestore', err);
        });
      }
    },
    [storeId]
  );

  return {
    customers,
    findCustomerByDoc,
    saveCustomer,
    addDebtToCustomer,
  };
}
