'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Store, StoreInvite, StoreMembership, StoreRole } from '../../models/auth.model';
import { useToast } from '../ui/ToastContext';
import { Store as StoreIcon, ChevronDown, Lock, Check, UserCheck } from 'lucide-react';

interface AccountStoreBarProps {
  userDisplayName: string;
  userEmail: string;
  activeStore: Store | null;
  activeRole: StoreRole | null;
  memberships: StoreMembership[];
  pendingInvites: StoreInvite[];
  canSwitchStore?: boolean;
  onSelectStore: (storeId: string) => void;
  onAcceptInvite: (invite: StoreInvite) => Promise<{ success: boolean; error?: string }>;
  onLockSystem: () => void;
}

export function AccountStoreBar({
  userDisplayName,
  userEmail,
  activeStore,
  activeRole,
  memberships,
  pendingInvites,
  canSwitchStore = true,
  onSelectStore,
  onAcceptInvite,
  onLockSystem,
}: AccountStoreBarProps) {
  const { success, error: toastError } = useToast();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSelect = (store: Store) => {
    onSelectStore(store.id);
    setIsMenuOpen(false);
    success(`Comercio activo: ${store.name}`);
  };

  const handleAccept = async (invite: StoreInvite) => {
    const res = await onAcceptInvite(invite);
    setIsMenuOpen(false);
    if (res.success) {
      success(`Acceso activado para ${invite.storeName}.`);
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const showStoreDropdown = canSwitchStore && (memberships.length > 1 || pendingInvites.length > 0);

  return (
    <div className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-6 py-2">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Selector de comercio activo */}
        <div ref={menuRef} className="relative min-w-0">
          <button
            type="button"
            onClick={() => {
              if (showStoreDropdown) {
                setIsMenuOpen((prev) => !prev);
              }
            }}
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-colors max-w-[240px] sm:max-w-xs ${
              showStoreDropdown ? 'hover:bg-slate-100 cursor-pointer' : 'cursor-default'
            }`}
          >
            <StoreIcon className="w-4 h-4 text-slate-700 shrink-0" />
            <div className="min-w-0 text-left">
              <span className="text-xs font-bold text-slate-900 truncate block leading-tight">
                {activeStore?.name || 'Comercio'}
              </span>
              <span className="text-[10px] font-medium text-slate-500 block leading-tight">
                {activeRole === 'owner' ? 'Propietario' : 'Operador'}
              </span>
            </div>
            {showStoreDropdown && (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            )}
          </button>

          {isMenuOpen && showStoreDropdown && (
            <div className="absolute left-0 top-full mt-1.5 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden divide-y divide-slate-100">
              <div className="p-2 space-y-1">
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Comercios disponibles
                </p>
                {memberships.map(({ store, member }) => {
                  const isCurrent = store.id === activeStore?.id;
                  return (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => handleSelect(store)}
                      className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isCurrent ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate block">
                          {store.name}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          {member.role === 'owner' ? 'Propietario' : 'Operador'}
                        </span>
                      </div>
                      {isCurrent && <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {pendingInvites.length > 0 && (
                <div className="p-2 space-y-1.5 bg-slate-50/70">
                  <p className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Invitaciones pendientes
                  </p>
                  {pendingInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="p-2 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate block">
                          {inv.storeName}
                        </span>
                        <span className="text-[10px] text-slate-500 truncate block">
                          Operador
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAccept(inv)}
                        className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-semibold rounded-lg flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <UserCheck className="w-3 h-3 text-white" />
                        <span>Aceptar</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Usuario actual + Bloquear sistema */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:block text-right">
            <span className="text-xs font-semibold text-slate-800 block leading-tight">
              {userDisplayName}
            </span>
            {userEmail && (
              <span className="text-[10px] text-slate-500 block leading-tight">
                {userEmail}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onLockSystem}
            title="Bloquear sistema"
            aria-label="Bloquear sistema"
            className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-slate-700" />
            <span className="hidden xs:inline sm:inline">Salir</span>
          </button>
        </div>
      </div>
    </div>
  );
}
