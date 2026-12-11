'use client';

import React from 'react';
import { CartItem } from '../../models/sale.model';
import { Product } from '../../models/product.model';
import { Minus, Plus, Trash2 } from 'lucide-react';

interface CartItemCardProps {
  item: CartItem;
  formatBs: (amount: number) => string;
  formatUsd: (amount: number) => string;
  exchangeRateUsdToBs: number;
  onUpdateQuantity: (productId: string, qty: number) => void;
  onAddToCart: (product: Product, quantity?: number) => { success: boolean; message?: string };
  onRemoveFromCart: (productId: string) => void;
  onStockError?: (message: string) => void;
  canModifyInvoice?: boolean;
}

export function CartItemCard({
  item,
  formatBs,
  formatUsd,
  exchangeRateUsdToBs,
  onUpdateQuantity,
  onAddToCart,
  onRemoveFromCart,
  onStockError,
  canModifyInvoice = true,
}: CartItemCardProps) {
  const itemBs = item.product.priceBs || item.product.sellingPrice;
  const totalItemBs = itemBs * item.quantity;
  const itemUsd =
    item.product.priceUsd || (exchangeRateUsdToBs > 0 ? itemBs / exchangeRateUsdToBs : 0);
  const totalItemUsd = itemUsd * item.quantity;
  const code = item.product.barcode || (item.product as { code?: string }).code;
  const canSellWithoutStock = !!item.product.allowSellWithoutStock;
  const isAtMaxStock = !canSellWithoutStock && item.quantity >= item.product.stock;

  return (
    <div className="p-3 sm:p-3.5 bg-white border border-slate-200/80 rounded-xl hover:border-slate-300 shadow-2xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      {/* Información del producto: Nombre completo sin cortes y código */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start gap-2">
          {code && (
            <span className="font-mono text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
              {code}
            </span>
          )}
          {/* Nombre completo con break-words para que no se corte */}
          <h3 className="font-bold text-slate-900 text-xs sm:text-sm leading-snug break-words">
            {item.product.name}
          </h3>
        </div>

        <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-slate-700">{formatBs(itemBs)} c/u</span>
          {itemUsd > 0 && <span className="text-slate-400">({formatUsd(itemUsd)})</span>}
          {!canSellWithoutStock && (
            <span className="text-[10px] text-slate-400">
              • Disp: {item.product.stock}
            </span>
          )}
        </div>
      </div>

      {/* Controles de cantidad, subtotal y eliminar */}
      <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
        {/* Controles de cantidad */}
        {canModifyInvoice ? (
          <div className="flex items-center gap-1 bg-slate-100 border border-slate-200/80 rounded-lg p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
              className="w-7 h-7 flex items-center justify-center hover:bg-white text-slate-700 rounded transition-colors cursor-pointer"
              title="Restar 1"
              aria-label="Restar 1"
            >
              <Minus className="w-3.5 h-3.5 text-slate-700" />
            </button>

            <span className="w-8 text-center font-bold text-slate-900 text-xs sm:text-sm">
              {item.quantity}
            </span>

            <button
              type="button"
              disabled={isAtMaxStock}
              onClick={() => {
                const res = onAddToCart(item.product, 1);
                if (!res.success && res.message && onStockError) {
                  onStockError(res.message);
                }
              }}
              className="w-7 h-7 flex items-center justify-center hover:bg-white disabled:opacity-40 text-slate-700 rounded transition-colors cursor-pointer"
              title="Sumar 1"
              aria-label="Sumar 1"
            >
              <Plus className="w-3.5 h-3.5 text-slate-700" />
            </button>
          </div>
        ) : (
          <span className="px-2.5 py-1 bg-slate-100 border border-slate-200/80 rounded-lg text-xs font-bold text-slate-800 shrink-0">
            Cant: {item.quantity}
          </span>
        )}

        {/* Subtotal del item */}
        <div className="text-right min-w-[80px] sm:min-w-[95px] shrink-0">
          <span className="text-xs sm:text-sm font-black text-slate-900 block leading-tight">
            {formatBs(totalItemBs)}
          </span>
          <span className="text-[10px] sm:text-[11px] text-slate-400 block mt-0.5">
            {formatUsd(totalItemUsd)}
          </span>
        </div>

        {/* Eliminar producto */}
        {canModifyInvoice && (
          <button
            type="button"
            onClick={() => onRemoveFromCart(item.product.id)}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
            title="Eliminar de la venta"
            aria-label="Eliminar producto de la venta"
          >
            <Trash2 className="w-4 h-4 text-slate-400 hover:text-rose-600" />
          </button>
        )}
      </div>
    </div>
  );
}
