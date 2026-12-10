'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Product, ProductInput, StockAdjustment } from '../models/product.model';
import { StorageService } from '../services/storage.service';
import { FirestoreService } from '../services/firestore.service';
import {
  findBestProductMatch,
  matchesProductCode,
} from '../lib/product-matcher';

export function useInventoryController(storeId: string | null) {
  const [products, setProducts] = useState<Product[]>(() =>
    storeId ? StorageService.getProducts(storeId) : []
  );
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>(() =>
    storeId ? StorageService.getAdjustments(storeId) : []
  );
  const [localPendingIds, setLocalPendingIds] = useState<string[]>(() =>
    storeId ? StorageService.getPendingSyncProductIds(storeId) : []
  );
  const [firestorePendingIds, setFirestorePendingIds] = useState<string[]>([]);
  const [isLoaded] = useState(true);

  const localPendingIdsRef = useRef<string[]>(localPendingIds);
  const productsRef = useRef<Product[]>(products);
  const storeIdRef = useRef<string | null>(storeId);

  useEffect(() => {
    localPendingIdsRef.current = localPendingIds;
  }, [localPendingIds]);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    storeIdRef.current = storeId;
  }, [storeId]);

  const markPendingSync = useCallback((ids: string[], targetStoreId?: string | null) => {
    const activeId = targetStoreId !== undefined ? targetStoreId : storeIdRef.current;
    if (ids.length === 0 || !activeId) return;
    setLocalPendingIds((prev) => {
      const next = Array.from(new Set([...prev, ...ids]));
      StorageService.savePendingSyncProductIds(next, activeId);
      return next;
    });
  }, []);

  const clearPendingSync = useCallback((ids: string[], targetStoreId?: string | null) => {
    const activeId = targetStoreId !== undefined ? targetStoreId : storeIdRef.current;
    if (ids.length === 0 || !activeId) return;
    const removeSet = new Set(ids);
    setLocalPendingIds((prev) => {
      const next = prev.filter((id) => !removeSet.has(id));
      if (next.length !== prev.length) {
        StorageService.savePendingSyncProductIds(next, activeId);
      }
      return next;
    });
  }, []);

  const [prevStoreId, setPrevStoreId] = useState<string | null>(storeId);
  if (storeId !== prevStoreId) {
    setPrevStoreId(storeId);
    setProducts(storeId ? StorageService.getProducts(storeId) : []);
    setAdjustments(storeId ? StorageService.getAdjustments(storeId) : []);
    setLocalPendingIds(storeId ? StorageService.getPendingSyncProductIds(storeId) : []);
    setFirestorePendingIds([]);
  }

  // Real-time Firestore sync scoped by active storeId
  useEffect(() => {
    if (!storeId) return;

    const unsub = FirestoreService.subscribeToProducts(
      storeId,
      (remoteProducts, pendingWriteIds = [], fromCache = false) => {
        setFirestorePendingIds(pendingWriteIds);

        const pendingWriteSet = new Set(pendingWriteIds);
        const currentLocalPending = new Set(localPendingIdsRef.current);
        const currentLocalMap = new Map(productsRef.current.map((p) => [p.id, p]));
        const remoteMap = new Map(remoteProducts.map((p) => [p.id, p]));

        if (!fromCache && currentLocalPending.size > 0) {
          const confirmedIds: string[] = [];
          remoteProducts.forEach((rp) => {
            if (currentLocalPending.has(rp.id) && !pendingWriteSet.has(rp.id)) {
              const lp = currentLocalMap.get(rp.id);
              if (!lp || rp.updatedAt === lp.updatedAt) {
                confirmedIds.push(rp.id);
              }
            }
          });
          if (confirmedIds.length > 0) {
            clearPendingSync(confirmedIds, storeId);
            confirmedIds.forEach((id) => currentLocalPending.delete(id));
          }
        }

        const mergedList = [...remoteProducts];
        currentLocalPending.forEach((pendingId) => {
          const localProd = currentLocalMap.get(pendingId);
          if (!localProd) return;
          const remoteProd = remoteMap.get(pendingId);
          if (!remoteProd) {
            mergedList.unshift(localProd);
          } else if (
            !pendingWriteSet.has(pendingId) &&
            new Date(localProd.updatedAt).getTime() > new Date(remoteProd.updatedAt).getTime()
          ) {
            const idx = mergedList.findIndex((p) => p.id === pendingId);
            if (idx > -1) mergedList[idx] = localProd;
          }
        });

        StorageService.saveProducts(mergedList, storeId);
        setProducts(mergedList);
      },
      (err) => {
        console.warn('Firestore fallback a local storage:', err);
      }
    );

    return () => {
      if (unsub) unsub();
    };
  }, [storeId, clearPendingSync]);

  // Sync products state with storage & Firestore
  const syncProducts = useCallback(
    (newProducts: Product[]) => {
      if (!storeId) return;
      const prevMap = new Map(productsRef.current.map((p) => [p.id, p]));
      const changedProducts = newProducts.filter((np) => {
        const prev = prevMap.get(np.id);
        return !prev || prev.updatedAt !== np.updatedAt || prev.stock !== np.stock;
      });

      setProducts(newProducts);
      StorageService.saveProducts(newProducts, storeId);

      if (changedProducts.length > 0) {
        markPendingSync(changedProducts.map((p) => p.id), storeId);
        changedProducts.forEach((prod) => {
          FirestoreService.saveProduct(storeId, prod)
            .then(() => {
              clearPendingSync([prod.id], storeId);
            })
            .catch((err) => {
              console.error('Error sincronizando producto en Firestore', err);
            });
        });
      }
    },
    [storeId, markPendingSync, clearPendingSync]
  );

  // Add new product
  const addProduct = useCallback(
    (input: ProductInput): { success: boolean; product?: Product; error?: string } => {
      if (!storeId) {
        return { success: false, error: 'Selecciona un comercio activo antes de registrar productos.' };
      }

      const cleanBarcode = input.barcode ? String(input.barcode).trim() : '';
      if (cleanBarcode) {
        const exists = products.some((p) => matchesProductCode(p, cleanBarcode));
        if (exists) {
          return { success: false, error: `Ya existe un producto con el código de barras "${cleanBarcode}"` };
        }
      }

      const now = new Date().toISOString();
      const priceUsd = Math.max(0, Number(input.priceUsd) || 0);
      const priceBs = Math.max(0, Number(input.priceBs) || (Number(input.sellingPrice) || 0));
      const costUsd = Math.max(0, Number(input.costUsd) || 0);
      const costBs = Math.max(0, Number(input.costBs) || (Number(input.costPrice) || 0));

      const newProduct: Product = {
        ...input,
        id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        barcode: cleanBarcode,
        name: input.name.trim(),
        category: input.category.trim() || 'General',
        priceCurrency: input.priceCurrency || 'USD',
        priceUsd,
        priceBs,
        costUsd,
        costBs,
        sellingPrice: priceBs,
        costPrice: costBs,
        stock: Math.max(0, Number(input.stock) || 0),
        minStockAlert: Math.max(0, Number(input.minStockAlert) || 0),
        allowSellWithoutStock: !!input.allowSellWithoutStock,
        pricingMethod: input.pricingMethod || 'manual',
        profitMarginPercent: input.profitMarginPercent !== undefined ? Number(input.profitMarginPercent) : undefined,
        appliesIva: input.appliesIva !== undefined ? !!input.appliesIva : true,
        ivaRate: input.ivaRate !== undefined ? Math.max(0, Number(input.ivaRate) || 0) : 16,
        taxRateId: input.taxRateId,
        createdAt: now,
        updatedAt: now,
      };

      const initialStockQty = Math.max(0, Number(input.stock) || 0);
      const initialAdjustment: StockAdjustment = {
        id: `adj_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        productId: newProduct.id,
        productName: newProduct.name,
        type: 'in',
        quantity: initialStockQty,
        reason: 'Nuevo registro',
        description: 'Registro inicial del producto',
        previousStock: 0,
        newStock: initialStockQty,
        timestamp: now,
      };

      newProduct.movements = [initialAdjustment];

      const nextList = [newProduct, ...products];
      setProducts(nextList);
      StorageService.saveProducts(nextList, storeId);

      const nextAdjustments = [initialAdjustment, ...adjustments];
      setAdjustments(nextAdjustments);
      StorageService.saveAdjustments(nextAdjustments, storeId);

      markPendingSync([newProduct.id], storeId);

      FirestoreService.saveProduct(storeId, newProduct)
        .then(() => {
          clearPendingSync([newProduct.id], storeId);
        })
        .catch((err) => {
          console.error('Error guardando producto en Firestore', err);
        });

      return { success: true, product: newProduct };
    },
    [storeId, products, adjustments, markPendingSync, clearPendingSync]
  );

  // Update existing product
  const updateProduct = useCallback(
    (id: string, input: ProductInput): { success: boolean; error?: string } => {
      if (!storeId) {
        return { success: false, error: 'Selecciona un comercio activo.' };
      }

      const cleanBarcode = input.barcode ? String(input.barcode).trim() : '';
      if (cleanBarcode) {
        const exists = products.some(
          (p) => p.id !== id && matchesProductCode(p, cleanBarcode)
        );
        if (exists) {
          return { success: false, error: `Ya existe otro producto con el código de barras "${cleanBarcode}"` };
        }
      }

      const now = new Date().toISOString();
      const priceUsd = Math.max(0, Number(input.priceUsd) || 0);
      const priceBs = Math.max(0, Number(input.priceBs) || (Number(input.sellingPrice) || 0));
      const costUsd = Math.max(0, Number(input.costUsd) || 0);
      const costBs = Math.max(0, Number(input.costBs) || (Number(input.costPrice) || 0));

      let updatedProduct: Product | undefined;

      const nextList = products.map((p) => {
        if (p.id === id) {
          updatedProduct = {
            ...p,
            ...input,
            barcode: cleanBarcode,
            name: input.name.trim(),
            category: input.category.trim() || 'General',
            priceCurrency: input.priceCurrency || p.priceCurrency || 'USD',
            priceUsd,
            priceBs,
            costUsd,
            costBs,
            sellingPrice: priceBs,
            costPrice: costBs,
            stock: p.stock,
            minStockAlert: Math.max(0, Number(input.minStockAlert) || 0),
            allowSellWithoutStock: input.allowSellWithoutStock !== undefined ? !!input.allowSellWithoutStock : !!p.allowSellWithoutStock,
            pricingMethod: input.pricingMethod || p.pricingMethod || 'manual',
            profitMarginPercent: input.profitMarginPercent !== undefined ? Number(input.profitMarginPercent) : p.profitMarginPercent,
            appliesIva: input.appliesIva !== undefined ? !!input.appliesIva : (p.appliesIva !== undefined ? p.appliesIva : true),
            ivaRate: input.ivaRate !== undefined ? Math.max(0, Number(input.ivaRate) || 0) : (p.ivaRate !== undefined ? p.ivaRate : 16),
            taxRateId: input.taxRateId !== undefined ? input.taxRateId : p.taxRateId,
            updatedAt: now,
          };
          return updatedProduct;
        }
        return p;
      });

      setProducts(nextList);
      StorageService.saveProducts(nextList, storeId);

      if (updatedProduct) {
        const targetId = updatedProduct.id;
        markPendingSync([targetId], storeId);
        FirestoreService.saveProduct(storeId, updatedProduct)
          .then(() => {
            clearPendingSync([targetId], storeId);
          })
          .catch((err) => {
            console.error('Error actualizando producto en Firestore', err);
          });
      }

      return { success: true };
    },
    [storeId, products, markPendingSync, clearPendingSync]
  );

  // Delete product
  const deleteProduct = useCallback(
    (id: string) => {
      if (!storeId) return;
      const nextList = products.filter((p) => p.id !== id);
      setProducts(nextList);
      StorageService.saveProducts(nextList, storeId);
      clearPendingSync([id], storeId);
      setFirestorePendingIds((prev) => prev.filter((item) => item !== id));

      FirestoreService.deleteProduct(storeId, id).catch((err) => {
        console.error('Error eliminando producto en Firestore', err);
      });
    },
    [storeId, products, clearPendingSync]
  );

  // Adjust stock
  const adjustStock = useCallback(
    (
      productId: string,
      type: 'in' | 'out',
      quantity: number,
      reason: string,
      description?: string
    ) => {
      if (!storeId) return;
      const target = products.find((p) => p.id === productId);
      if (!target) return;

      const prevStock = target.stock;
      let newStock = prevStock;

      if (type === 'in') {
        newStock = prevStock + Math.max(0, quantity);
      } else if (type === 'out') {
        newStock = Math.max(0, prevStock - Math.max(0, quantity));
      }

      const cleanReason = (reason || (type === 'in' ? 'Reposición' : 'Producto dañado / vencido')).replace(/\(\+\)\s*|\(-\)\s*/g, '').trim();

      const adjustment: StockAdjustment = {
        id: `adj_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        productId,
        productName: target.name,
        type,
        quantity,
        reason: cleanReason,
        description: description?.trim() || undefined,
        previousStock: prevStock,
        newStock,
        timestamp: new Date().toISOString(),
      };

      const updatedProd: Product = {
        ...target,
        stock: newStock,
        movements: [adjustment, ...(target.movements || [])],
        updatedAt: new Date().toISOString(),
      };

      const nextProducts = products.map((p) => (p.id === productId ? updatedProd : p));
      const nextAdjustments = [adjustment, ...adjustments];

      setProducts(nextProducts);
      StorageService.saveProducts(nextProducts, storeId);
      setAdjustments(nextAdjustments);
      StorageService.saveAdjustments(nextAdjustments, storeId);

      markPendingSync([productId], storeId);
      FirestoreService.saveProduct(storeId, updatedProd)
        .then(() => {
          clearPendingSync([productId], storeId);
        })
        .catch((err) => {
          console.error('Error actualizando stock en Firestore', err);
        });
    },
    [storeId, products, adjustments, markPendingSync, clearPendingSync]
  );

  const findProductByBarcode = useCallback(
    (barcode: string): Product | undefined => {
      return findBestProductMatch(products, barcode);
    },
    [products]
  );

  const categories = useMemo(() => {
    const catSet = new Set<string>();
    products.forEach((p) => {
      if (p.category) catSet.add(p.category);
    });
    return Array.from(catSet).sort();
  }, [products]);

  const lowStockProducts = useMemo(() => {
    return products.filter((p) => p.stock <= p.minStockAlert);
  }, [products]);

  const unsyncedProductIds = useMemo(() => {
    const existingIds = new Set(products.map((p) => p.id));
    const combined = new Set<string>();
    localPendingIds.forEach((id) => {
      if (existingIds.has(id)) combined.add(id);
    });
    firestorePendingIds.forEach((id) => {
      if (existingIds.has(id)) combined.add(id);
    });
    return Array.from(combined);
  }, [products, localPendingIds, firestorePendingIds]);

  const unsyncedProductsCount = unsyncedProductIds.length;

  const reloadFromStorage = useCallback(() => {
    if (!storeId) return;
    setProducts(StorageService.getProducts(storeId));
    setAdjustments(StorageService.getAdjustments(storeId));
    setLocalPendingIds(StorageService.getPendingSyncProductIds(storeId));
  }, [storeId]);

  return {
    products,
    adjustments,
    categories,
    lowStockProducts,
    unsyncedProductIds,
    unsyncedProductsCount,
    isLoaded,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    findProductByBarcode,
    syncProducts,
    reloadFromStorage,
  };
}
