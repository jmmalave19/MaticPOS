'use client';

import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import {
  OPERATOR_PRIVILEGE_CATEGORIES,
  OPERATOR_PRIVILEGE_OPTIONS,
  OperatorPrivilege,
  StoreOperator,
  StorePermission,
  extractSelectablePrivileges,
  normalizeOperatorPermissions,
} from '../../models/auth.model';
import { useToast } from '../ui/ToastContext';
import { KeyRound, Eye, EyeOff, UserPlus, Check, Loader2 } from 'lucide-react';

interface OperatorFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  operatorToEdit?: StoreOperator | null;
  onSubmitOperator: (
    name: string,
    passcode: string,
    permissions: StorePermission[]
  ) => Promise<{ success: boolean; error?: string }>;
  existingOperatorNames?: string[];
}

export function OperatorFormModal({
  isOpen,
  onClose,
  operatorToEdit,
  onSubmitOperator,
  existingOperatorNames = [],
}: OperatorFormModalProps) {
  const { error: toastError } = useToast();
  const [name, setName] = useState(operatorToEdit?.name || '');
  const [passcode, setPasscode] = useState('');
  const [privileges, setPrivileges] = useState<OperatorPrivilege[]>(
    operatorToEdit ? extractSelectablePrivileges(operatorToEdit.permissions) : ['sales']
  );
  const [showPasscode, setShowPasscode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditing = !!operatorToEdit;

  const togglePrivilege = (key: OperatorPrivilege) => {
    setPrivileges((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPasscode = passcode.trim();

    if (!cleanName) {
      toastError('El nombre del operador es obligatorio.');
      return;
    }

    if (!isEditing && (!cleanPasscode || cleanPasscode.length < 4)) {
      toastError('La clave de acceso debe tener al menos 4 caracteres.');
      return;
    }

    if (isEditing && cleanPasscode && cleanPasscode.length < 4) {
      toastError('La nueva clave debe tener al menos 4 caracteres.');
      return;
    }

    const nameLower = cleanName.toLowerCase();
    const nameExists = existingOperatorNames.some(
      (n) => n.toLowerCase() === nameLower && (!isEditing || n.toLowerCase() !== operatorToEdit?.name.toLowerCase())
    );
    if (nameExists) {
      toastError('Ya existe un operador con ese nombre.');
      return;
    }

    setIsSubmitting(true);
    const permissions = normalizeOperatorPermissions(privileges);
    const res = await onSubmitOperator(cleanName, cleanPasscode, permissions);
    setIsSubmitting(false);

    if (res.success) {
      onClose();
    } else if (res.error) {
      toastError(res.error);
    }
  };

  return (
    <Modal
      key={operatorToEdit ? `edit-${operatorToEdit.id}` : 'create-operator'}
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar Perfil de Operador' : 'Nuevo Perfil de Operador'}
      subtitle="Configura nombre, clave de desbloqueo y privilegios del perfil"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Nombre del Operador <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={80}
            defaultValue={operatorToEdit?.name || ''}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Juan Pérez"
            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            {isEditing ? 'Nueva Clave de Acceso (Opcional)' : 'Clave de Acceso (Mín. 4 caracteres)'}
            {!isEditing && <span className="text-rose-500"> *</span>}
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type={showPasscode ? 'text' : 'password'}
              required={!isEditing}
              minLength={4}
              maxLength={32}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={isEditing ? 'Dejar en blanco para mantener clave actual' : 'Ingresa clave de desbloqueo'}
              className="w-full pl-9 pr-9 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
            />
            <button
              type="button"
              onClick={() => setShowPasscode((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              {showPasscode ? (
                <EyeOff className="w-3.5 h-3.5 text-slate-500" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-slate-500" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <div>
            <p className="text-xs font-bold text-slate-800">
              Permisos del perfil por categoría
            </p>
            <p className="text-[11px] text-slate-500 leading-tight mt-0.5">
              Todos los perfiles tienen acceso de consulta a Inventario y Reportes propios. Activa los permisos que necesite este operador.
            </p>
          </div>

          <div className="space-y-3">
            {OPERATOR_PRIVILEGE_CATEGORIES.map((category) => {
              const items = OPERATOR_PRIVILEGE_OPTIONS.filter(
                (opt) => opt.category === category.id
              );
              if (items.length === 0) return null;

              return (
                <div key={category.id} className="space-y-1.5">
                  <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-1">
                    {category.label}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {items.map((priv) => {
                      const checked = privileges.includes(priv.key);
                      return (
                        <label
                          key={priv.key}
                          className={`p-2.5 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-white border-slate-900 shadow-2xs'
                              : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePrivilege(priv.key)}
                            className="mt-0.5 w-3.5 h-3.5 accent-slate-900 rounded cursor-pointer shrink-0"
                          />
                          <span className="min-w-0">
                            <span className="text-xs font-bold text-slate-900 block leading-tight">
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
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
            ) : isEditing ? (
              <Check className="w-3.5 h-3.5 text-white" />
            ) : (
              <UserPlus className="w-3.5 h-3.5 text-white" />
            )}
            <span>{isEditing ? 'Guardar Cambios' : 'Crear Operador'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
