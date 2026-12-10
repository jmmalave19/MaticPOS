'use client';

import React, { useState } from 'react';
import { Store, StoreInput, StoreInvite } from '../../models/auth.model';
import { useToast } from '../ui/ToastContext';
import { Building2, LogOut, UserCheck, Plus, Loader2 } from 'lucide-react';

interface StoreOnboardingViewProps {
  userDisplayName: string;
  userEmail: string;
  pendingInvites: StoreInvite[];
  onCreateStore: (input: StoreInput) => Promise<{ success: boolean; store?: Store; error?: string }>;
  onAcceptInvite: (invite: StoreInvite) => Promise<{ success: boolean; error?: string }>;
  onSignOut: () => Promise<void>;
}

export function StoreOnboardingView({
  userDisplayName,
  userEmail,
  pendingInvites,
  onCreateStore,
  onAcceptInvite,
  onSignOut,
}: StoreOnboardingViewProps) {
  const { success, error: toastError } = useToast();
  const [name, setName] = useState('');
  const [rif, setRif] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [acceptingInviteId, setAcceptingInviteId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toastError('Ingresa el nombre de tu comercio.');
      return;
    }

    setIsSubmitting(true);
    const res = await onCreateStore({ name, rif, phone, address });
    setIsSubmitting(false);

    if (res.success) {
      success('Comercio configurado correctamente.');
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleAccept = async (invite: StoreInvite) => {
    setAcceptingInviteId(invite.id);
    const res = await onAcceptInvite(invite);
    setAcceptingInviteId(null);

    if (res.success) {
      success(`Acceso activado para ${invite.storeName}.`);
    } else if (res.error) {
      toastError(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/70 flex flex-col items-center justify-center px-4 py-8 text-slate-900">
      <div className="w-full max-w-lg space-y-5">
        {/* Cuenta activa */}
        <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-2xs">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">{userDisplayName}</p>
            <p className="text-[11px] text-slate-500 truncate">{userEmail}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-700" />
            <span>Salir</span>
          </button>
        </div>

        {/* Invitaciones pendientes como Operador */}
        {pendingInvites.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-slate-700" />
              <h2 className="text-sm font-bold text-slate-900">
                Invitaciones Pendientes como Operador
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Tienes acceso autorizado para operar ventas e inventario en los siguientes comercios:
            </p>
            <div className="space-y-2">
              {pendingInvites.map((invite) => (
                <div
                  key={invite.id}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {invite.storeName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Invitado por {invite.ownerEmail} • Rol: Operador (Ventas e Inventario)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAccept(invite)}
                    disabled={acceptingInviteId === invite.id}
                    className="px-3 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-xl transition-colors shrink-0 cursor-pointer flex items-center gap-1.5"
                  >
                    {acceptingInviteId === invite.id ? (
                      <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                    ) : (
                      <UserCheck className="w-3.5 h-3.5 text-white" />
                    )}
                    <span>Aceptar acceso</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Formulario para configurar primer comercio propio */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 tracking-tight">
                Configura tu Comercio
              </h1>
              <p className="text-xs text-slate-500">
                Registra tu negocio para comenzar a gestionar inventario, ventas y operadores.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nombre del Comercio <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Bodega Central o Tienda Principal"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  RIF / Identificación Fiscal
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={rif}
                  onChange={(e) => setRif(e.target.value)}
                  placeholder="Ej. J-12345678-9"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Teléfono
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej. 0414-0000000"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Dirección
              </label>
              <input
                type="text"
                maxLength={200}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ciudad, sector o local (opcional)"
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 text-white animate-spin" />
              ) : (
                <Plus className="w-4 h-4 text-white" />
              )}
              <span>Crear Comercio</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
