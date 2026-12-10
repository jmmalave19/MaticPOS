'use client';

import React, { useState } from 'react';
import {
  OPERATOR_PRIVILEGE_OPTIONS,
  OperatorPrivilege,
  Store,
  StoreInput,
  StoreMembership,
  StoreOperator,
  StorePermission,
  extractSelectablePrivileges,
  normalizeOperatorPermissions,
} from '../../models/auth.model';
import { ConfirmationModal } from '../ui/ConfirmationModal';
import { useToast } from '../ui/ToastContext';
import {
  Building2,
  Plus,
  Users,
  Trash2,
  Edit3,
  Check,
  X,
  UserPlus,
  Loader2,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

interface StoresManagementSectionProps {
  memberships: StoreMembership[];
  activeStore: Store | null;
  storeOperators: StoreOperator[];
  canManageStores?: boolean;
  activeOperatorId?: string | null;
  onSelectStore: (storeId: string) => void;
  onCreateStore: (input: StoreInput) => Promise<{ success: boolean; store?: Store; error?: string }>;
  onUpdateStore: (storeId: string, input: StoreInput) => Promise<{ success: boolean; error?: string }>;
  onCreateOperator: (
    store: Store,
    name: string,
    passcode: string,
    permissions?: StorePermission[]
  ) => Promise<{ success: boolean; operator?: StoreOperator; error?: string }>;
  onUpdateOperator: (
    storeId: string,
    operatorId: string,
    name: string,
    newPasscode?: string,
    permissions?: StorePermission[]
  ) => Promise<{ success: boolean; error?: string }>;
  onDeleteOperator: (
    storeId: string,
    operatorId: string
  ) => Promise<{ success: boolean; error?: string }>;
  onUpdateOwnerPasscode: (
    storeId: string,
    passcode: string
  ) => Promise<{ success: boolean; error?: string }>;
}

export function StoresManagementSection({
  memberships,
  activeStore,
  storeOperators,
  canManageStores = true,
  activeOperatorId = null,
  onSelectStore,
  onCreateStore,
  onUpdateStore,
  onCreateOperator,
  onUpdateOperator,
  onDeleteOperator,
  onUpdateOwnerPasscode,
}: StoresManagementSectionProps) {
  const { success, error: toastError } = useToast();

  const [isCreatingStore, setIsCreatingStore] = useState(false);
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);

  // Store form fields
  const [storeName, setStoreName] = useState('');
  const [storeRif, setStoreRif] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [isSavingStore, setIsSavingStore] = useState(false);

  // Operator profile create form (name + passcode + privileges, NO email)
  const [operatorName, setOperatorName] = useState('');
  const [operatorPasscode, setOperatorPasscode] = useState('');
  const [operatorPrivileges, setOperatorPrivileges] = useState<OperatorPrivilege[]>([]);
  const [showNewPasscode, setShowNewPasscode] = useState(false);
  const [isCreatingOperator, setIsCreatingOperator] = useState(false);

  // Operator profile edit form
  const [editingOperator, setEditingOperator] = useState<StoreOperator | null>(null);
  const [editOperatorName, setEditOperatorName] = useState('');
  const [editOperatorPasscode, setEditOperatorPasscode] = useState('');
  const [editOperatorPrivileges, setEditOperatorPrivileges] = useState<OperatorPrivilege[]>([]);
  const [showEditPasscode, setShowEditPasscode] = useState(false);
  const [isUpdatingOperator, setIsUpdatingOperator] = useState(false);

  // Optional owner unlock passcode
  const [ownerPasscodeInput, setOwnerPasscodeInput] = useState('');
  const [showOwnerPasscode, setShowOwnerPasscode] = useState(false);
  const [isEditingOwnerPasscode, setIsEditingOwnerPasscode] = useState(false);
  const [isSavingOwnerPasscode, setIsSavingOwnerPasscode] = useState(false);

  // Confirmation modal for removing operator
  const [operatorToDelete, setOperatorToDelete] = useState<StoreOperator | null>(null);

  const ownedMemberships = memberships.filter((m) => m.member.role === 'owner');

  const resetStoreForm = () => {
    setStoreName('');
    setStoreRif('');
    setStorePhone('');
    setStoreAddress('');
    setIsCreatingStore(false);
    setEditingStoreId(null);
  };

  const handleStartEditStore = (store: Store) => {
    setIsCreatingStore(false);
    setEditingStoreId(store.id);
    setStoreName(store.name);
    setStoreRif(store.rif || '');
    setStorePhone(store.phone || '');
    setStoreAddress(store.address || '');
  };

  const handleSaveStoreForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim()) {
      toastError('El nombre del comercio es obligatorio.');
      return;
    }

    setIsSavingStore(true);
    if (editingStoreId) {
      const res = await onUpdateStore(editingStoreId, {
        name: storeName,
        rif: storeRif,
        phone: storePhone,
        address: storeAddress,
      });
      setIsSavingStore(false);
      if (res.success) {
        success('Datos del comercio actualizados.');
        resetStoreForm();
      } else if (res.error) {
        toastError(res.error);
      }
    } else {
      const res = await onCreateStore({
        name: storeName,
        rif: storeRif,
        phone: storePhone,
        address: storeAddress,
      });
      setIsSavingStore(false);
      if (res.success) {
        success(`Comercio "${storeName.trim()}" creado y seleccionado.`);
        resetStoreForm();
      } else if (res.error) {
        toastError(res.error);
      }
    }
  };

  const togglePrivilege = (
    list: OperatorPrivilege[],
    key: OperatorPrivilege
  ): OperatorPrivilege[] =>
    list.includes(key) ? list.filter((p) => p !== key) : [...list, key];

  const handleCreateOperatorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    setIsCreatingOperator(true);
    const permissions = normalizeOperatorPermissions(operatorPrivileges);
    const res = await onCreateOperator(
      activeStore,
      operatorName,
      operatorPasscode,
      permissions
    );
    setIsCreatingOperator(false);
    if (res.success) {
      success(`Operador "${operatorName.trim()}" agregado a ${activeStore.name}.`);
      setOperatorName('');
      setOperatorPasscode('');
      setOperatorPrivileges([]);
      setShowNewPasscode(false);
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleStartEditOperator = (op: StoreOperator) => {
    setEditingOperator(op);
    setEditOperatorName(op.name);
    setEditOperatorPasscode('');
    setEditOperatorPrivileges(extractSelectablePrivileges(op.permissions));
    setShowEditPasscode(false);
  };

  const handleSaveOperatorEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore || !editingOperator) return;
    setIsUpdatingOperator(true);
    const permissions = normalizeOperatorPermissions(editOperatorPrivileges);
    const res = await onUpdateOperator(
      activeStore.id,
      editingOperator.id,
      editOperatorName,
      editOperatorPasscode,
      permissions
    );
    setIsUpdatingOperator(false);
    if (res.success) {
      success('Perfil del operador actualizado.');
      setEditingOperator(null);
      setEditOperatorName('');
      setEditOperatorPasscode('');
      setEditOperatorPrivileges([]);
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleConfirmDeleteOperator = async () => {
    if (!operatorToDelete || !activeStore) return;
    const res = await onDeleteOperator(activeStore.id, operatorToDelete.id);
    setOperatorToDelete(null);
    if (res.success) {
      success('Operador eliminado del comercio.');
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleSaveOwnerPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    if (!ownerPasscodeInput.trim()) {
      toastError('Ingresa una clave de al menos 4 caracteres.');
      return;
    }
    setIsSavingOwnerPasscode(true);
    const res = await onUpdateOwnerPasscode(activeStore.id, ownerPasscodeInput);
    setIsSavingOwnerPasscode(false);
    if (res.success) {
      success('Clave de desbloqueo del propietario guardada.');
      setOwnerPasscodeInput('');
      setIsEditingOwnerPasscode(false);
      setShowOwnerPasscode(false);
    } else if (res.error) {
      toastError(res.error);
    }
  };

  const handleClearOwnerPasscode = async () => {
    if (!activeStore) return;
    setIsSavingOwnerPasscode(true);
    const res = await onUpdateOwnerPasscode(activeStore.id, '');
    setIsSavingOwnerPasscode(false);
    if (res.success) {
      success('Clave del propietario removida.');
      setOwnerPasscodeInput('');
      setIsEditingOwnerPasscode(false);
    } else if (res.error) {
      toastError(res.error);
    }
  };

  return (
    <div className="space-y-5">
      {/* Bloque 1: Comercios del Usuario (solo propietario) */}
      {canManageStores && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-700" />
              <h2 className="text-sm font-bold text-slate-900">
                Mis Comercios
              </h2>
            </div>

          {!isCreatingStore && !editingStoreId && (
            <button
              type="button"
              onClick={() => {
                resetStoreForm();
                setIsCreatingStore(true);
              }}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-white" />
              <span>Nuevo Comercio</span>
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500">
          Configura los comercios que posees. Cada comercio mantiene su propio inventario, ventas, caja y operadores de forma independiente.
        </p>

        {/* Lista de comercios */}
        <div className="space-y-2">
          {ownedMemberships.map(({ store }) => {
            const isSelected = activeStore?.id === store.id;
            return (
              <div
                key={store.id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/80 shadow-2xs'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {store.name}
                    </span>
                    {isSelected && (
                      <span className="text-[10px] font-semibold text-slate-700 bg-slate-200/80 px-1.5 py-0.5 rounded shrink-0">
                        Activo
                      </span>
                    )}
                  </div>
                  {(store.rif || store.phone || store.address) && (
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {[store.rif, store.phone, store.address].filter(Boolean).join(' • ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isSelected && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectStore(store.id);
                        success(`Cambiaste al comercio "${store.name}".`);
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      Usar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStartEditStore(store)}
                    title="Editar comercio"
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-slate-700" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Formulario crear / editar comercio */}
        {(isCreatingStore || editingStoreId) && (
          <form
            onSubmit={handleSaveStoreForm}
            className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">
                {editingStoreId ? 'Editar Comercio' : 'Registrar Nuevo Comercio'}
              </h3>
              <button
                type="button"
                onClick={resetStoreForm}
                className="p-1 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4 text-slate-700" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nombre del Comercio <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Ej. Sucursal Norte"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  RIF / Identificación
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={storeRif}
                  onChange={(e) => setStoreRif(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Teléfono
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={storePhone}
                  onChange={(e) => setStorePhone(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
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
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                placeholder="Opcional"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetStoreForm}
                className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSavingStore}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {isSavingStore ? (
                  <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-white" />
                )}
                <span>{editingStoreId ? 'Guardar Cambios' : 'Crear Comercio'}</span>
              </button>
            </div>
          </form>
        )}
        </div>
      )}

      {/* Bloque 2: Perfiles de Operadores del Comercio Activo */}
      {activeStore && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-700" />
              <h2 className="text-sm font-bold text-slate-900">
                Operadores de «{activeStore.name}»
              </h2>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Crea perfiles de operadores con clave de desbloqueo y selecciona los privilegios habilitados para cada perfil. Todos tienen acceso base a <span className="font-semibold text-slate-700">Ventas (POS)</span> y consulta de <span className="font-semibold text-slate-700">Inventario</span>.
          </p>

          {/* Clave opcional del Propietario para desbloquear (solo propietario) */}
          {canManageStores && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 block">
                    Clave del Propietario
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    {activeStore.ownerPasscodeHash
                      ? 'Protegido: solicita clave al cambiar al perfil Propietario'
                      : 'Sin clave: acceso directo al seleccionar Propietario'}
                  </span>
                </div>
              </div>

              {!isEditingOwnerPasscode && (
                <button
                  type="button"
                  onClick={() => {
                    setOwnerPasscodeInput('');
                    setShowOwnerPasscode(false);
                    setIsEditingOwnerPasscode(true);
                  }}
                  className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  {activeStore.ownerPasscodeHash ? 'Cambiar clave' : 'Configurar clave'}
                </button>
              )}
            </div>

            {isEditingOwnerPasscode && (
              <form onSubmit={handleSaveOwnerPasscode} className="flex flex-col sm:flex-row gap-2 pt-1">
                <div className="relative flex-1">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showOwnerPasscode ? 'text' : 'password'}
                    maxLength={32}
                    value={ownerPasscodeInput}
                    onChange={(e) => setOwnerPasscodeInput(e.target.value)}
                    placeholder="Nueva clave (mín. 4 caracteres)"
                    className="w-full pl-8 pr-9 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOwnerPasscode((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showOwnerPasscode ? (
                      <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <Eye className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="submit"
                    disabled={isSavingOwnerPasscode}
                    className="px-3 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Guardar
                  </button>
                  {activeStore.ownerPasscodeHash && (
                    <button
                      type="button"
                      disabled={isSavingOwnerPasscode}
                      onClick={handleClearOwnerPasscode}
                      className="px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                    >
                      Quitar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsEditingOwnerPasscode(false)}
                    className="p-2 text-slate-500 hover:text-slate-800 rounded-xl cursor-pointer"
                  >
                    <X className="w-4 h-4 text-slate-700" />
                  </button>
                </div>
              </form>
            )}
            </div>
          )}

          {/* Formulario para crear perfil de operador */}
          <form onSubmit={handleCreateOperatorSubmit} className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                required
                maxLength={80}
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                placeholder="Nombre del operador"
                className="sm:col-span-7 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
              />
              <div className="relative sm:col-span-5">
                <input
                  type={showNewPasscode ? 'text' : 'password'}
                  required
                  minLength={4}
                  maxLength={32}
                  value={operatorPasscode}
                  onChange={(e) => setOperatorPasscode(e.target.value)}
                  placeholder="Clave (mín. 4 car.)"
                  className="w-full pl-3 pr-9 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPasscode((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                  aria-label={showNewPasscode ? 'Ocultar clave' : 'Mostrar clave'}
                >
                  {showNewPasscode ? (
                    <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-slate-700">
                Privilegios elegibles (opcionales)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {OPERATOR_PRIVILEGE_OPTIONS.map((priv) => {
                  const checked = operatorPrivileges.includes(priv.key);
                  return (
                    <label
                      key={priv.key}
                      className={`p-2 rounded-lg border flex items-start gap-2 cursor-pointer transition-colors ${
                        checked
                          ? 'bg-white border-slate-800'
                          : 'bg-white/70 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setOperatorPrivileges((prev) => togglePrivilege(prev, priv.key))
                        }
                        className="mt-0.5 w-3.5 h-3.5 accent-slate-900 rounded cursor-pointer shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="text-xs font-semibold text-slate-900 block leading-tight">
                          {priv.label}
                        </span>
                        <span className="text-[10px] text-slate-500 block leading-snug mt-0.5">
                          {priv.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isCreatingOperator}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isCreatingOperator ? (
                  <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5 text-white" />
                )}
                <span>Agregar Operador</span>
              </button>
            </div>
          </form>

          {/* Lista de perfiles de operadores */}
          <div className="space-y-2 pt-1">
            {storeOperators.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl text-center text-xs text-slate-500">
                Aún no hay operadores registrados en este comercio.
              </div>
            ) : (
              storeOperators.map((op) => {
                const isEditing = editingOperator?.id === op.id;
                const isCurrentSessionOp = activeOperatorId === op.id;
                const extraPrivileges = extractSelectablePrivileges(op.permissions);
                const extraLabels = OPERATOR_PRIVILEGE_OPTIONS.filter((opt) =>
                  extraPrivileges.includes(opt.key)
                ).map((opt) => opt.label);

                if (isEditing) {
                  return (
                    <form
                      key={op.id}
                      onSubmit={handleSaveOperatorEdit}
                      className="p-3.5 bg-slate-50 border border-slate-300 rounded-xl space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={editOperatorName}
                          onChange={(e) => setEditOperatorName(e.target.value)}
                          placeholder="Nombre del operador"
                          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                        />
                        <div className="relative">
                          <input
                            type={showEditPasscode ? 'text' : 'password'}
                            maxLength={32}
                            value={editOperatorPasscode}
                            onChange={(e) => setEditOperatorPasscode(e.target.value)}
                            placeholder="Nueva clave (opcional)"
                            className="w-full pl-3 pr-9 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => setShowEditPasscode((prev) => !prev)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {showEditPasscode ? (
                              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                            ) : (
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold text-slate-700">
                          Privilegios del perfil
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {OPERATOR_PRIVILEGE_OPTIONS.map((priv) => {
                            const checked = editOperatorPrivileges.includes(priv.key);
                            return (
                              <label
                                key={priv.key}
                                className={`p-2 rounded-lg border flex items-start gap-2 cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-white border-slate-800'
                                    : 'bg-white/70 border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setEditOperatorPrivileges((prev) =>
                                      togglePrivilege(prev, priv.key)
                                    )
                                  }
                                  className="mt-0.5 w-3.5 h-3.5 accent-slate-900 rounded cursor-pointer shrink-0"
                                />
                                <span className="min-w-0">
                                  <span className="text-xs font-semibold text-slate-900 block leading-tight">
                                    {priv.label}
                                  </span>
                                  <span className="text-[10px] text-slate-500 block leading-snug mt-0.5">
                                    {priv.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingOperator(null)}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-lg cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={isUpdatingOperator}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          {isUpdatingOperator ? (
                            <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-white" />
                          )}
                          <span>Guardar</span>
                        </button>
                      </div>
                    </form>
                  );
                }

                return (
                  <div
                    key={op.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {op.name}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-700 bg-slate-200/80 px-1.5 py-0.5 rounded shrink-0">
                          {isCurrentSessionOp ? 'En sesión' : 'Operador'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-start gap-1.5">
                        <KeyRound className="w-3 h-3 text-slate-500 shrink-0 mt-0.5" />
                        <span className="leading-snug">
                          {extraLabels.length > 0
                            ? `POS e Inventario • ${extraLabels.join(' • ')}`
                            : 'Solo Ventas (POS) y consulta de Inventario'}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditOperator(op)}
                        title="Editar operador, clave o privilegios"
                        className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4 text-slate-700" />
                      </button>
                      {!isCurrentSessionOp && (
                        <button
                          type="button"
                          onClick={() => setOperatorToDelete(op)}
                          title="Eliminar operador"
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 text-slate-700" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={!!operatorToDelete}
        onClose={() => setOperatorToDelete(null)}
        onConfirm={handleConfirmDeleteOperator}
        title="Eliminar perfil de operador"
        message={`¿Seguro que deseas eliminar a "${operatorToDelete?.name || ''}" de "${activeStore?.name || ''}"? Ya no podrá desbloquear el sistema.`}
        confirmText="Eliminar operador"
        isDestructive
      />
    </div>
  );
}
