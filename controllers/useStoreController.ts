'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  OPERATOR_PRIVILEGE_OPTIONS,
  Store,
  StoreInput,
  StoreInvite,
  StoreMember,
  StoreMembership,
  StoreOperator,
  StorePermission,
  StoreRole,
  TerminalOperatorOption,
  normalizeOperatorPermissions,
} from '../models/auth.model';
import { StoreService } from '../services/store.service';
import { StorageService } from '../services/storage.service';
import { hashPasscode, verifyPasscode } from '../lib/passcode';

const TERMINAL_SESSION_PREFIX = 'stockventa_terminal_session_';

interface StoredTerminalSession {
  isLocked: boolean;
  operator: TerminalOperatorOption | null;
}

function readTerminalSession(sessionKey: string): StoredTerminalSession {
  if (typeof window === 'undefined') return { isLocked: false, operator: null };
  try {
    const raw = window.sessionStorage.getItem(`${TERMINAL_SESSION_PREFIX}${sessionKey}`);
    if (!raw) return { isLocked: false, operator: null };
    const parsed = JSON.parse(raw) as Partial<StoredTerminalSession>;
    return {
      isLocked: !!parsed.isLocked,
      operator: parsed.operator && parsed.operator.id ? parsed.operator : null,
    };
  } catch {
    return { isLocked: false, operator: null };
  }
}

function writeTerminalSession(sessionKey: string, state: StoredTerminalSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`${TERMINAL_SESSION_PREFIX}${sessionKey}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function clearAllTerminalSessions(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(TERMINAL_SESSION_PREFIX)) {
        keysToDelete.push(k);
      }
    }
    keysToDelete.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

export function useStoreController(user: User | null, authReady: boolean) {
  const [memberships, setMemberships] = useState<StoreMembership[]>([]);
  const [membershipsLoaded, setMembershipsLoaded] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<StoreInvite[]>([]);
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null);
  const [storeMembers, setStoreMembers] = useState<StoreMember[]>([]);
  const [storeInvites, setStoreInvites] = useState<StoreInvite[]>([]);
  const [storeOperators, setStoreOperators] = useState<StoreOperator[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [activeOperatorProfile, setActiveOperatorProfile] = useState<TerminalOperatorOption | null>(null);

  const uid = user?.uid || null;
  const userEmail = user?.email ? user.email.toLowerCase() : null;
  const isEmailVerified = !!user?.emailVerified;

  const authKey = authReady && uid ? uid : null;
  const [prevAuthKey, setPrevAuthKey] = useState<string | null>(authKey);
  if (authKey !== prevAuthKey) {
    setPrevAuthKey(authKey);
    setMemberships([]);
    setMembershipsLoaded(false);
    setActiveStoreId(null);
    setIsLocked(false);
    setActiveOperatorProfile(null);
    if (!authKey) {
      clearAllTerminalSessions();
    }
  }

  const inviteKey = authReady && uid && userEmail && isEmailVerified ? `${uid}:${userEmail}` : null;
  const [prevInviteKey, setPrevInviteKey] = useState<string | null>(inviteKey);
  if (inviteKey !== prevInviteKey) {
    setPrevInviteKey(inviteKey);
    setPendingInvites([]);
  }

  const storeSessionKey = authReady && uid && activeStoreId ? `${uid}:${activeStoreId}` : null;
  const [prevStoreSessionKey, setPrevStoreSessionKey] = useState<string | null>(storeSessionKey);
  if (storeSessionKey !== prevStoreSessionKey) {
    setPrevStoreSessionKey(storeSessionKey);
    if (storeSessionKey) {
      const saved = readTerminalSession(storeSessionKey);
      setIsLocked(saved.isLocked);
      setActiveOperatorProfile(saved.operator);
    } else {
      setIsLocked(false);
      setActiveOperatorProfile(null);
    }
  }

  // Sincronizar StorageService.activeStoreId como efecto externo puro
  useEffect(() => {
    StorageService.setActiveStoreId(activeStoreId);
  }, [activeStoreId]);

  // Suscripción a todos los comercios donde el usuario es dueño u operador
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubscribe = StoreService.subscribeToUserMemberships(
      uid,
      (list) => {
        setMemberships(list);
        setMembershipsLoaded(true);

        setActiveStoreId((prevId) => {
          const validPrev = prevId && list.some((m) => m.store.id === prevId);
          if (validPrev) {
            StorageService.setActiveStoreId(prevId);
            return prevId;
          }
          const savedLastId = StorageService.getUserLastStoreId(uid);
          const validSaved = savedLastId && list.some((m) => m.store.id === savedLastId);
          const nextId = validSaved ? savedLastId : list[0]?.store.id || null;
          StorageService.setActiveStoreId(nextId);
          if (nextId) {
            StorageService.saveUserLastStoreId(uid, nextId);
          }
          return nextId;
        });
      },
      (err) => {
        console.error('Error cargando comercios del usuario:', err);
        setMembershipsLoaded(true);
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [authReady, uid]);

  // Suscripción a invitaciones pendientes dirigidas al usuario actual
  useEffect(() => {
    if (!authReady || !uid || !userEmail || !isEmailVerified) return;

    const unsubscribe = StoreService.subscribeToPendingInvitesForEmail(
      userEmail,
      (invites) => {
        setPendingInvites(invites);
      },
      (err) => {
        console.warn('Error cargando invitaciones pendientes:', err);
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [authReady, uid, userEmail, isEmailVerified]);

  const activeMembership = useMemo(() => {
    if (!activeStoreId) return null;
    return memberships.find((m) => m.store.id === activeStoreId) || null;
  }, [memberships, activeStoreId]);

  const activeStore: Store | null = activeMembership?.store || null;
  // Rol real de la cuenta Google en el comercio (usado para suscripciones Firestore)
  const accountRole: StoreRole | null = activeMembership?.member.role || null;
  const accountIsOwner = accountRole === 'owner';

  const memberKey = authReady && uid && activeStoreId && accountIsOwner ? `${uid}:${activeStoreId}` : null;
  const [prevMemberKey, setPrevMemberKey] = useState<string | null>(memberKey);
  if (memberKey !== prevMemberKey) {
    setPrevMemberKey(memberKey);
    setStoreMembers([]);
    setStoreInvites([]);
    setStoreOperators([]);
  }

  // Suscripción a miembros, operadores e invitaciones del comercio activo cuando la cuenta es propietaria
  useEffect(() => {
    if (!authReady || !uid || !activeStoreId || !accountIsOwner) return;

    const unsubMembers = StoreService.subscribeToStoreMembers(
      activeStoreId,
      (members) => setStoreMembers(members),
      (err) => console.warn('Error cargando miembros del comercio:', err)
    );

    const unsubInvites = StoreService.subscribeToStoreInvites(
      activeStoreId,
      uid,
      (invites) => setStoreInvites(invites),
      (err) => console.warn('Error cargando invitaciones del comercio:', err)
    );

    const unsubOperators = StoreService.subscribeToStoreOperators(
      activeStoreId,
      (operators) => setStoreOperators(operators),
      (err) => console.warn('Error cargando perfiles de operadores:', err)
    );

    return () => {
      if (unsubMembers) unsubMembers();
      if (unsubInvites) unsubInvites();
      if (unsubOperators) unsubOperators();
    };
  }, [authReady, uid, activeStoreId, accountIsOwner]);

  // Lista de operadores disponibles para desbloquear el sistema
  const availableOperators: TerminalOperatorOption[] = useMemo(() => {
    if (!activeMembership || !activeStore) return [];

    if (accountIsOwner) {
      const list: TerminalOperatorOption[] = [];

      const ownerMember = storeMembers.find((m) => m.role === 'owner');
      const ownerPasscodeHash = activeStore.ownerPasscodeHash || undefined;
      const ownerOption: TerminalOperatorOption = {
        id: ownerMember?.uid || activeMembership.member.uid,
        displayName: ownerMember?.displayName || activeMembership.member.displayName,
        email: ownerMember?.email || activeMembership.member.email,
        role: 'owner',
        requiresPasscode: !!ownerPasscodeHash,
        passcodeHash: ownerPasscodeHash,
        permissions: ['sales', 'inventory', ...OPERATOR_PRIVILEGE_OPTIONS.map((o) => o.key)],
      };
      list.push(ownerOption);

      storeOperators.forEach((op) => {
        list.push({
          id: op.id,
          displayName: op.name,
          role: 'operator',
          requiresPasscode: true,
          passcodeHash: op.passcodeHash,
          permissions: normalizeOperatorPermissions(op.permissions),
        });
      });

      return list;
    }

    return [
      {
        id: activeMembership.member.uid,
        displayName: activeMembership.member.displayName,
        email: activeMembership.member.email,
        role: 'operator',
        requiresPasscode: false,
        permissions: normalizeOperatorPermissions(activeMembership.member.permissions),
      },
    ];
  }, [activeMembership, activeStore, accountIsOwner, storeMembers, storeOperators]);

  // Si hay un operador seleccionado en el terminal, validar que siga existiendo cuando los perfiles cargaron
  const effectiveOperatorProfile = useMemo(() => {
    if (!activeOperatorProfile) return null;
    if (!accountIsOwner) {
      return availableOperators[0] || null;
    }
    if (storeMembers.length === 0 && storeOperators.length === 0) {
      return activeOperatorProfile;
    }
    return (
      availableOperators.find((op) => op.id === activeOperatorProfile.id) || null
    );
  }, [activeOperatorProfile, accountIsOwner, availableOperators, storeMembers.length, storeOperators.length]);

  // Rol efectivo activo en el terminal (respetando selección de operador en bloqueo)
  const activeRole: StoreRole | null = effectiveOperatorProfile
    ? effectiveOperatorProfile.role
    : accountRole;
  const isOwner = activeRole === 'owner';
  const isOperator = activeRole === 'operator';
  const isOperatorOverride = accountIsOwner && activeRole === 'operator';

  const activePermissions: StorePermission[] = useMemo(() => {
    if (isOwner) {
      return ['sales', 'inventory', ...OPERATOR_PRIVILEGE_OPTIONS.map((o) => o.key)];
    }
    if (effectiveOperatorProfile?.permissions) {
      return normalizeOperatorPermissions(effectiveOperatorProfile.permissions);
    }
    return normalizeOperatorPermissions(activeMembership?.member.permissions);
  }, [isOwner, effectiveOperatorProfile, activeMembership]);

  const canSell = isOwner || activePermissions.includes('sales');
  const canManageSettings = isOwner || activePermissions.includes('manage_settings');
  const canManageProducts = isOwner || activePermissions.includes('manage_products');
  const canManageOperators = isOwner || activePermissions.includes('manage_operators');
  const canViewReports = true;
  const canAdjustInventory = isOwner || activePermissions.includes('adjust_inventory');
  const canManageWorkday = isOwner || activePermissions.includes('manage_workday');
  const canModifyInvoice = isOwner || activePermissions.includes('modify_invoice');
  const canProcessReturns = isOwner || activePermissions.includes('process_returns');
  const canViewOtherReconciliations =
    isOwner || activePermissions.includes('view_other_reconciliations');

  const activeOperatorId =
    effectiveOperatorProfile?.id || activeMembership?.member.uid || uid || null;
  const activeOperatorName =
    effectiveOperatorProfile?.displayName || activeMembership?.member.displayName || null;
  const activeOperatorEmail =
    effectiveOperatorProfile
      ? effectiveOperatorProfile.email || ''
      : activeMembership?.member.email || '';

  const lockSystem = useCallback(() => {
    setIsLocked(true);
    if (storeSessionKey) {
      const sanitizedOp = effectiveOperatorProfile
        ? {
            id: effectiveOperatorProfile.id,
            displayName: effectiveOperatorProfile.displayName,
            email: effectiveOperatorProfile.email,
            role: effectiveOperatorProfile.role,
            requiresPasscode: effectiveOperatorProfile.requiresPasscode,
            permissions: effectiveOperatorProfile.permissions,
          }
        : null;
      writeTerminalSession(storeSessionKey, {
        isLocked: true,
        operator: sanitizedOp,
      });
    }
  }, [storeSessionKey, effectiveOperatorProfile]);

  const verifyAndUnlockOperator = useCallback(
    async (
      operator: TerminalOperatorOption,
      passcode?: string
    ): Promise<{ success: boolean; error?: string }> => {
      if (operator.requiresPasscode) {
        const cleanPasscode = (passcode || '').trim();
        if (!cleanPasscode) {
          return { success: false, error: 'Ingresa la clave de acceso para continuar.' };
        }
        const ok = await verifyPasscode(cleanPasscode, operator.passcodeHash || '');
        if (!ok) {
          return { success: false, error: 'Clave incorrecta. Verifica e intenta nuevamente.' };
        }
      }

      const sanitizedOp: TerminalOperatorOption = {
        id: operator.id,
        displayName: operator.displayName,
        email: operator.email,
        role: operator.role,
        requiresPasscode: operator.requiresPasscode,
        permissions: operator.permissions,
      };
      setActiveOperatorProfile(sanitizedOp);
      setIsLocked(false);
      if (storeSessionKey) {
        writeTerminalSession(storeSessionKey, {
          isLocked: false,
          operator: sanitizedOp,
        });
      }
      return { success: true };
    },
    [storeSessionKey]
  );

  const selectStore = useCallback(
    (storeId: string) => {
      StorageService.setActiveStoreId(storeId);
      setActiveStoreId(storeId);
      if (uid) {
        StorageService.saveUserLastStoreId(uid, storeId);
      }
    },
    [uid]
  );

  const createStore = useCallback(
    async (input: StoreInput): Promise<{ success: boolean; store?: Store; error?: string }> => {
      if (!user) return { success: false, error: 'Debes iniciar sesión.' };
      if (!input.name.trim()) {
        return { success: false, error: 'El nombre del comercio es obligatorio.' };
      }

      try {
        const created = await StoreService.createStore(user, input);
        StorageService.setActiveStoreId(created.id);
        setActiveStoreId(created.id);
        StorageService.saveUserLastStoreId(user.uid, created.id);
        return { success: true, store: created };
      } catch (err) {
        console.error('Error creando comercio:', err);
        return { success: false, error: 'No se pudo crear el comercio. Verifica tu conexión.' };
      }
    },
    [user]
  );

  const updateStore = useCallback(
    async (storeId: string, input: StoreInput): Promise<{ success: boolean; error?: string }> => {
      if (!user) return { success: false, error: 'Debes iniciar sesión.' };
      if (!input.name.trim()) {
        return { success: false, error: 'El nombre del comercio es obligatorio.' };
      }

      try {
        await StoreService.updateStore(storeId, input);
        setMemberships((prev) =>
          prev.map((m) =>
            m.store.id === storeId
              ? {
                  ...m,
                  store: {
                    ...m.store,
                    name: input.name.trim(),
                    rif: input.rif?.trim() || undefined,
                    address: input.address?.trim() || undefined,
                    phone: input.phone?.trim() || undefined,
                    updatedAt: new Date().toISOString(),
                  },
                }
              : m
          )
        );
        return { success: true };
      } catch (err) {
        console.error('Error actualizando comercio:', err);
        return { success: false, error: 'No se pudo actualizar el comercio.' };
      }
    },
    [user]
  );

  const inviteOperator = useCallback(
    async (
      targetStore: Store,
      operatorEmail: string,
      operatorName: string
    ): Promise<{ success: boolean; invite?: StoreInvite; error?: string }> => {
      if (!user) return { success: false, error: 'Debes iniciar sesión.' };
      const cleanEmail = operatorEmail.trim().toLowerCase();
      const cleanName = operatorName.trim();

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { success: false, error: 'Ingresa un correo electrónico válido.' };
      }
      if (!cleanName) {
        return { success: false, error: 'Ingresa el nombre del operador.' };
      }
      if (cleanEmail === (user.email || '').toLowerCase()) {
        return { success: false, error: 'No puedes agregarte a ti mismo como operador.' };
      }
      if (storeMembers.some((m) => m.email.toLowerCase() === cleanEmail)) {
        return { success: false, error: 'Este usuario ya tiene acceso a este comercio.' };
      }
      if (
        storeInvites.some(
          (inv) => inv.email.toLowerCase() === cleanEmail && inv.status === 'pending'
        )
      ) {
        return { success: false, error: 'Ya existe una invitación pendiente para ese correo.' };
      }

      try {
        const invite = await StoreService.inviteOperator(
          targetStore,
          user,
          cleanEmail,
          cleanName
        );
        return { success: true, invite };
      } catch (err) {
        console.error('Error invitando operador:', err);
        return { success: false, error: 'No se pudo registrar la invitación del operador.' };
      }
    },
    [user, storeMembers, storeInvites]
  );

  const acceptInvite = useCallback(
    async (invite: StoreInvite): Promise<{ success: boolean; error?: string }> => {
      if (!user) return { success: false, error: 'Debes iniciar sesión.' };
      try {
        await StoreService.acceptInvite(invite, user);
        StorageService.setActiveStoreId(invite.storeId);
        setActiveStoreId(invite.storeId);
        StorageService.saveUserLastStoreId(user.uid, invite.storeId);
        return { success: true };
      } catch (err) {
        console.error('Error aceptando invitación:', err);
        return { success: false, error: 'No se pudo aceptar la invitación al comercio.' };
      }
    },
    [user]
  );

  const removeOperator = useCallback(
    async (storeId: string, memberUid: string, inviteId?: string): Promise<{ success: boolean; error?: string }> => {
      if (!user || memberUid === user.uid) {
        return { success: false, error: 'No puedes revocar tu propio acceso como propietario.' };
      }
      try {
        await StoreService.removeOperator(storeId, memberUid, inviteId);
        return { success: true };
      } catch (err) {
        console.error('Error eliminando operador:', err);
        return { success: false, error: 'No se pudo eliminar al operador.' };
      }
    },
    [user]
  );

  const deleteInvite = useCallback(
    async (inviteId: string): Promise<{ success: boolean; error?: string }> => {
      try {
        await StoreService.deleteInvite(inviteId);
        return { success: true };
      } catch (err) {
        console.error('Error eliminando invitación:', err);
        return { success: false, error: 'No se pudo cancelar la invitación.' };
      }
    },
    []
  );

  const createOperator = useCallback(
    async (
      targetStore: Store,
      name: string,
      passcode: string,
      permissions?: StorePermission[]
    ): Promise<{ success: boolean; operator?: StoreOperator; error?: string }> => {
      if (!user) return { success: false, error: 'Debes iniciar sesión.' };
      const cleanName = name.trim();
      const cleanPasscode = passcode.trim();

      if (!cleanName) {
        return { success: false, error: 'Ingresa el nombre del operador.' };
      }
      if (cleanPasscode.length < 4) {
        return { success: false, error: 'La clave debe tener al menos 4 caracteres.' };
      }
      if (cleanPasscode.length > 32) {
        return { success: false, error: 'La clave no puede exceder 32 caracteres.' };
      }
      if (storeOperators.some((op) => op.name.toLowerCase() === cleanName.toLowerCase())) {
        return { success: false, error: 'Ya existe un operador con ese nombre en este comercio.' };
      }

      try {
        const passcodeHash = await hashPasscode(cleanPasscode);
        const operator = await StoreService.createStoreOperator(
          targetStore,
          user,
          cleanName,
          passcodeHash,
          permissions
        );
        return { success: true, operator };
      } catch (err) {
        console.error('Error creando perfil de operador:', err);
        return { success: false, error: 'No se pudo registrar el operador.' };
      }
    },
    [user, storeOperators]
  );

  const updateOperator = useCallback(
    async (
      storeId: string,
      operatorId: string,
      name: string,
      newPasscode?: string,
      permissions?: StorePermission[]
    ): Promise<{ success: boolean; error?: string }> => {
      if (!user) return { success: false, error: 'Debes iniciar sesión.' };
      const cleanName = name.trim();
      const cleanPasscode = (newPasscode || '').trim();

      if (!cleanName) {
        return { success: false, error: 'El nombre del operador es obligatorio.' };
      }
      if (cleanPasscode && cleanPasscode.length < 4) {
        return { success: false, error: 'La nueva clave debe tener al menos 4 caracteres.' };
      }
      if (cleanPasscode.length > 32) {
        return { success: false, error: 'La clave no puede exceder 32 caracteres.' };
      }
      if (
        storeOperators.some(
          (op) => op.id !== operatorId && op.name.toLowerCase() === cleanName.toLowerCase()
        )
      ) {
        return { success: false, error: 'Ya existe otro operador con ese nombre.' };
      }

      try {
        const passcodeHash = cleanPasscode ? await hashPasscode(cleanPasscode) : undefined;
        await StoreService.updateStoreOperator(
          storeId,
          operatorId,
          cleanName,
          passcodeHash,
          permissions
        );
        return { success: true };
      } catch (err) {
        console.error('Error actualizando operador:', err);
        return { success: false, error: 'No se pudo actualizar el operador.' };
      }
    },
    [user, storeOperators]
  );

  const deleteOperator = useCallback(
    async (storeId: string, operatorId: string): Promise<{ success: boolean; error?: string }> => {
      try {
        await StoreService.deleteStoreOperator(storeId, operatorId);
        return { success: true };
      } catch (err) {
        console.error('Error eliminando operador:', err);
        return { success: false, error: 'No se pudo eliminar el operador.' };
      }
    },
    []
  );

  const updateOwnerPasscode = useCallback(
    async (storeId: string, passcode: string): Promise<{ success: boolean; error?: string }> => {
      if (!user) return { success: false, error: 'Debes iniciar sesión.' };
      const cleanPasscode = passcode.trim();
      if (cleanPasscode && cleanPasscode.length < 4) {
        return { success: false, error: 'La clave debe tener al menos 4 caracteres.' };
      }
      if (cleanPasscode.length > 32) {
        return { success: false, error: 'La clave no puede exceder 32 caracteres.' };
      }

      try {
        const hash = cleanPasscode ? await hashPasscode(cleanPasscode) : '';
        await StoreService.updateStoreOwnerPasscode(storeId, hash);
        setMemberships((prev) =>
          prev.map((m) =>
            m.store.id === storeId
              ? {
                  ...m,
                  store: {
                    ...m.store,
                    ownerPasscodeHash: hash || undefined,
                  },
                }
              : m
          )
        );
        return { success: true };
      } catch (err) {
        console.error('Error configurando clave de propietario:', err);
        return { success: false, error: 'No se pudo guardar la clave del propietario.' };
      }
    },
    [user]
  );

  const ownedStores = useMemo(
    () => memberships.filter((m) => m.member.role === 'owner').map((m) => m.store),
    [memberships]
  );

  return {
    memberships,
    membershipsLoaded,
    ownedStores,
    pendingInvites,
    activeStoreId,
    activeStore,
    activeMembership,
    activeRole,
    activePermissions,
    canSell,
    canManageSettings,
    canManageProducts,
    canManageOperators,
    canViewReports,
    canAdjustInventory,
    canManageWorkday,
    canModifyInvoice,
    canProcessReturns,
    canViewOtherReconciliations,
    isOwner,
    isOperator,
    isOperatorOverride,
    isLocked,
    activeOperatorId,
    activeOperatorName,
    activeOperatorEmail,
    effectiveOperatorProfile,
    availableOperators,
    lockSystem,
    verifyAndUnlockOperator,
    storeOperators,
    storeMembers,
    storeInvites,
    selectStore,
    createStore,
    updateStore,
    createOperator,
    updateOperator,
    deleteOperator,
    updateOwnerPasscode,
    inviteOperator,
    acceptInvite,
    removeOperator,
    deleteInvite,
  };
}
