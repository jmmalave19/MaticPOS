'use client';

import React, { useState } from 'react';
import { Store, TerminalOperatorOption, extractSelectablePrivileges } from '../../models/auth.model';
import { useToast } from '../ui/ToastContext';
import {
  Lock,
  Unlock,
  ShieldCheck,
  User,
  ChevronRight,
  Building2,
  LogOut,
  Loader2,
  Eye,
  EyeOff,
  ArrowLeft,
  KeyRound,
} from 'lucide-react';

interface TerminalLockViewProps {
  activeStore: Store;
  availableOperators: TerminalOperatorOption[];
  onUnlockOperator: (
    operator: TerminalOperatorOption,
    passcode?: string
  ) => Promise<{ success: boolean; error?: string }>;
  onSignOut: () => Promise<void>;
}

export function TerminalLockView({
  activeStore,
  availableOperators,
  onUnlockOperator,
  onSignOut,
}: TerminalLockViewProps) {
  const { success, error: toastError } = useToast();
  const [selectedOperator, setSelectedOperator] = useState<TerminalOperatorOption | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [inlineError, setInlineError] = useState('');
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSelectOperator = async (operator: TerminalOperatorOption) => {
    if (!operator.requiresPasscode) {
      setIsUnlocking(true);
      const res = await onUnlockOperator(operator);
      setIsUnlocking(false);
      if (res.success) {
        success(`Sistema desbloqueado: ${operator.displayName}`);
      } else if (res.error) {
        toastError(res.error);
      }
      return;
    }

    setSelectedOperator(operator);
    setPasscodeInput('');
    setShowPasscode(false);
    setInlineError('');
  };

  const handleSubmitPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOperator || isUnlocking) return;

    setInlineError('');
    setIsUnlocking(true);
    const res = await onUnlockOperator(selectedOperator, passcodeInput);
    setIsUnlocking(false);

    if (res.success) {
      success(`Sistema desbloqueado: ${selectedOperator.displayName}`);
    } else {
      const msg = res.error || 'Clave incorrecta.';
      setInlineError(msg);
      toastError(msg);
      setPasscodeInput('');
    }
  };

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await onSignOut();
    } catch {
      toastError('No se pudo cerrar la sesión. Intenta nuevamente.');
      setIsSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/70 flex flex-col items-center justify-center px-4 py-8 text-slate-900 font-sans antialiased">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        {/* Encabezado de bloqueo */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center shadow-xs">
            <Lock className="w-6 h-6 text-white" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Sistema Bloqueado
            </h1>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
              <Building2 className="w-3.5 h-3.5 text-slate-700" />
              <span>{activeStore.name}</span>
            </div>
            <p className="text-xs text-slate-500 pt-1">
              {selectedOperator
                ? `Ingresa la clave de acceso para ${selectedOperator.displayName}`
                : 'Selecciona un operador disponible para reanudar la jornada en este comercio.'}
            </p>
          </div>
        </div>

        {/* Paso 1: Lista de operadores disponibles | Paso 2: Ingreso de clave */}
        {!selectedOperator ? (
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
              Operadores disponibles ({availableOperators.length})
            </p>

            <div className="space-y-2">
              {availableOperators.map((operator) => {
                const isOwner = operator.role === 'owner';
                const extraPrivCount = extractSelectablePrivileges(operator.permissions).length;
                const operatorSubtitle =
                  extraPrivCount > 0
                    ? `Ventas e Inventario (+${extraPrivCount} ${extraPrivCount === 1 ? 'privilegio' : 'privilegios'}) • Requiere clave`
                    : 'Ventas e Inventario • Requiere clave';

                return (
                  <button
                    key={`${operator.role}-${operator.id}`}
                    type="button"
                    disabled={isUnlocking}
                    onClick={() => handleSelectOperator(operator)}
                    className="w-full p-3.5 bg-slate-50/70 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-xl flex items-center justify-between gap-3 transition-all text-left group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isOwner
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        {isOwner ? (
                          <ShieldCheck className="w-5 h-5 text-white" />
                        ) : (
                          <User className="w-5 h-5 text-slate-700" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {operator.displayName}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-700 bg-slate-200/80 px-1.5 py-0.5 rounded shrink-0">
                            {isOwner ? 'Propietario' : 'Operador'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {isOwner
                            ? operator.requiresPasscode
                              ? 'Acceso completo • Requiere clave'
                              : 'Acceso completo'
                            : operatorSubtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {operator.requiresPasscode && (
                        <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                );
              })}
            </div>

            {availableOperators.length === 1 && availableOperators[0]?.role === 'owner' && (
              <p className="text-[11px] text-center text-slate-400 pt-1">
                Puedes crear perfiles de operadores con clave en Ajustes &gt; Comercios y Operadores.
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitPasscode} className="space-y-4">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    selectedOperator.role === 'owner'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {selectedOperator.role === 'owner' ? (
                    <ShieldCheck className="w-4 h-4 text-white" />
                  ) : (
                    <User className="w-4 h-4 text-slate-700" />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 truncate block">
                    {selectedOperator.displayName}
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    {selectedOperator.role === 'owner' ? 'Propietario' : 'Operador'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedOperator(null);
                  setPasscodeInput('');
                  setInlineError('');
                }}
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-700" />
                <span>Cambiar</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Clave de Acceso
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPasscode ? 'text' : 'password'}
                  autoFocus
                  required
                  maxLength={32}
                  value={passcodeInput}
                  onChange={(e) => {
                    setPasscodeInput(e.target.value);
                    if (inlineError) setInlineError('');
                  }}
                  placeholder="Ingresa tu clave"
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-800 font-semibold text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  aria-label={showPasscode ? 'Ocultar clave' : 'Mostrar clave'}
                >
                  {showPasscode ? (
                    <EyeOff className="w-4 h-4 text-slate-500" />
                  ) : (
                    <Eye className="w-4 h-4 text-slate-500" />
                  )}
                </button>
              </div>
              {inlineError && (
                <p className="text-xs font-semibold text-rose-600 mt-1.5">
                  {inlineError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isUnlocking}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer"
            >
              {isUnlocking ? (
                <Loader2 className="w-4 h-4 text-white animate-spin" />
              ) : (
                <Unlock className="w-4 h-4 text-white" />
              )}
              <span>{isUnlocking ? 'Verificando...' : 'Desbloquear Sistema'}</span>
            </button>
          </form>
        )}

        {/* Acción secundaria para cambiar cuenta Google */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">
            ¿Cambiar de cuenta Google?
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-60 border border-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {isSigningOut ? (
              <Loader2 className="w-3.5 h-3.5 text-slate-700 animate-spin" />
            ) : (
              <LogOut className="w-3.5 h-3.5 text-slate-700" />
            )}
            <span>{isSigningOut ? 'Cerrando...' : 'Cerrar sesión'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
