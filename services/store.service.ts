import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  auth,
  db,
  handleFirestoreError,
  isFirestorePermissionError,
  OperationType,
} from '../lib/firebase';
import {
  Store,
  StoreInput,
  StoreMember,
  StoreInvite,
  StoreMembership,
  StoreOperator,
  StorePermission,
  normalizeOperatorPermissions,
} from '../models/auth.model';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

function mapStoreDoc(data: Record<string, unknown>): Store {
  return {
    id: String(data.id || ''),
    name: String(data.name || ''),
    rif: data.rif ? String(data.rif) : undefined,
    address: data.address ? String(data.address) : undefined,
    phone: data.phone ? String(data.phone) : undefined,
    ownerId: String(data.ownerId || ''),
    ownerEmail: String(data.ownerEmail || ''),
    ownerPasscodeHash: data.ownerPasscodeHash ? String(data.ownerPasscodeHash) : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapOperatorDoc(data: Record<string, unknown>): StoreOperator {
  return {
    id: String(data.id || ''),
    storeId: String(data.storeId || ''),
    ownerId: String(data.ownerId || ''),
    name: String(data.name || ''),
    passcodeHash: String(data.passcodeHash || ''),
    role: 'operator',
    permissions: normalizeOperatorPermissions(data.permissions),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapMemberDoc(data: Record<string, unknown>): StoreMember {
  return {
    uid: String(data.uid || ''),
    storeId: String(data.storeId || ''),
    storeName: String(data.storeName || ''),
    ownerId: String(data.ownerId || ''),
    email: String(data.email || ''),
    displayName: String(data.displayName || ''),
    role: data.role === 'owner' ? 'owner' : 'operator',
    permissions: Array.isArray(data.permissions)
      ? (data.permissions.filter((p) => p === 'sales' || p === 'inventory') as ('sales' | 'inventory')[])
      : ['sales', 'inventory'],
    inviteId: data.inviteId ? String(data.inviteId) : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapInviteDoc(data: Record<string, unknown>): StoreInvite {
  return {
    id: String(data.id || ''),
    storeId: String(data.storeId || ''),
    storeName: String(data.storeName || ''),
    ownerId: String(data.ownerId || ''),
    ownerEmail: String(data.ownerEmail || ''),
    email: String(data.email || ''),
    name: String(data.name || ''),
    role: 'operator',
    permissions: ['sales', 'inventory'],
    status: data.status === 'accepted' ? 'accepted' : 'pending',
    acceptedByUid: data.acceptedByUid ? String(data.acceptedByUid) : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export class StoreService {
  /**
   * Suscribe a todas las membresías (comercios propios o donde es operador) del usuario autenticado.
   */
  static subscribeToUserMemberships(
    uid: string,
    onData: (memberships: StoreMembership[]) => void,
    onError?: (err: Error) => void
  ) {
    if (!uid || !auth.currentUser) return () => {};
    const groupPath = 'members';
    let fallbackUnsub: (() => void) | null = null;
    let cancelled = false;

    const startDirectFallback = () => {
      if (cancelled || fallbackUnsub) return;
      const currentUser = auth.currentUser;
      if (!currentUser) return;

      const ownedMap = new Map<string, StoreMembership>();
      const operatorMap = new Map<string, StoreMembership>();

      const emitCombined = () => {
        const combined = new Map<string, StoreMembership>();
        operatorMap.forEach((m, id) => combined.set(id, m));
        ownedMap.forEach((m, id) => combined.set(id, m));
        const list = Array.from(combined.values()).sort((a, b) =>
          a.store.name.localeCompare(b.store.name)
        );
        onData(list);
      };

      const ownedQuery = query(
        collection(db, 'stores'),
        where('ownerId', '==', uid),
        limit(50)
      );
      const unsubOwned = onSnapshot(
        ownedQuery,
        (snapshot) => {
          ownedMap.clear();
          snapshot.forEach((docSnap) => {
            const store = mapStoreDoc(docSnap.data() as Record<string, unknown>);
            if (store.id) {
              ownedMap.set(store.id, {
                store,
                member: {
                  uid,
                  storeId: store.id,
                  storeName: store.name,
                  ownerId: store.ownerId,
                  email: store.ownerEmail,
                  displayName: currentUser.displayName || store.ownerEmail || 'Propietario',
                  role: 'owner',
                  permissions: ['sales', 'inventory'],
                  createdAt: store.createdAt,
                  updatedAt: store.updatedAt,
                },
              });
            }
          });
          emitCombined();
        },
        (err) => {
          if (onError && err instanceof Error) onError(err);
        }
      );

      let unsubAccepted: (() => void) | null = null;
      const cleanEmail = (currentUser.email || '').trim().toLowerCase();
      if (cleanEmail && currentUser.emailVerified) {
        const acceptedQuery = query(
          collection(db, 'storeInvites'),
          where('email', '==', cleanEmail),
          limit(50)
        );
        unsubAccepted = onSnapshot(
          acceptedQuery,
          async (snapshot) => {
            const invites: StoreInvite[] = [];
            snapshot.forEach((docSnap) => {
              const inv = mapInviteDoc(docSnap.data() as Record<string, unknown>);
              if (inv.status === 'accepted') {
                invites.push(inv);
              }
            });
            operatorMap.clear();
            await Promise.all(
              invites.map(async (inv) => {
                try {
                  const storeSnap = await getDoc(doc(db, 'stores', inv.storeId));
                  if (storeSnap.exists()) {
                    const store = mapStoreDoc(storeSnap.data() as Record<string, unknown>);
                    operatorMap.set(store.id, {
                      store,
                      member: {
                        uid,
                        storeId: store.id,
                        storeName: store.name,
                        ownerId: store.ownerId,
                        email: cleanEmail,
                        displayName: currentUser.displayName || inv.name || 'Operador',
                        role: 'operator',
                        permissions: ['sales', 'inventory'],
                        inviteId: inv.id,
                        createdAt: inv.createdAt,
                        updatedAt: inv.updatedAt,
                      },
                    });
                  }
                } catch {
                  // Ignore revoked store membership
                }
              })
            );
            emitCombined();
          },
          () => {
            emitCombined();
          }
        );
      }

      fallbackUnsub = () => {
        unsubOwned();
        if (unsubAccepted) unsubAccepted();
      };
    };

    try {
      const q = query(
        collectionGroup(db, 'members'),
        where('uid', '==', uid),
        limit(50)
      );

      const unsubGroup = onSnapshot(
        q,
        async (snapshot) => {
          const members: StoreMember[] = [];
          snapshot.forEach((docSnap) => {
            const m = mapMemberDoc(docSnap.data() as Record<string, unknown>);
            if (m.storeId && m.uid === uid) {
              members.push(m);
            }
          });

          const memberships: StoreMembership[] = [];
          await Promise.all(
            members.map(async (member) => {
              const storePath = `stores/${member.storeId}`;
              try {
                const storeSnap = await getDoc(doc(db, 'stores', member.storeId));
                if (storeSnap.exists()) {
                  const store = mapStoreDoc(storeSnap.data() as Record<string, unknown>);
                  memberships.push({ store, member });
                }
              } catch (err) {
                console.warn(`No se pudo cargar comercio ${storePath}:`, err);
              }
            })
          );

          memberships.sort((a, b) => a.store.name.localeCompare(b.store.name));
          onData(memberships);
        },
        (error) => {
          console.warn(`Fallback en ${groupPath} por error de consulta:`, error);
          startDirectFallback();
        }
      );

      return () => {
        cancelled = true;
        unsubGroup();
        if (fallbackUnsub) fallbackUnsub();
      };
    } catch (error) {
      if (onError && error instanceof Error) onError(error);
      startDirectFallback();
      return () => {
        cancelled = true;
        if (fallbackUnsub) fallbackUnsub();
      };
    }
  }

  /**
   * Suscribe a invitaciones pendientes dirigidas al correo verificado del usuario.
   */
  static subscribeToPendingInvitesForEmail(
    email: string,
    onData: (invites: StoreInvite[]) => void,
    onError?: (err: Error) => void
  ) {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !auth.currentUser) return () => {};
    const colPath = 'storeInvites';
    try {
      const q = query(
        collection(db, colPath),
        where('email', '==', cleanEmail),
        limit(50)
      );

      return onSnapshot(
        q,
        (snapshot) => {
          const list: StoreInvite[] = [];
          snapshot.forEach((docSnap) => {
            const inv = mapInviteDoc(docSnap.data() as Record<string, unknown>);
            if (inv.status === 'pending') {
              list.push(inv);
            }
          });
          onData(list);
        },
        (error) => {
          if (onError && error instanceof Error) onError(error);
          if (isFirestorePermissionError(error)) {
            handleFirestoreError(error, OperationType.LIST, colPath);
          } else {
            console.warn(`[Firestore offline fallback] ${colPath}:`, error);
          }
        }
      );
    } catch (error) {
      if (onError && error instanceof Error) onError(error);
      if (isFirestorePermissionError(error)) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } else {
        console.warn(`[Firestore offline fallback] ${colPath}:`, error);
        return () => {};
      }
    }
  }

  /**
   * Suscribe a los miembros activos (dueño y operadores) de un comercio específico.
   */
  static subscribeToStoreMembers(
    storeId: string,
    onData: (members: StoreMember[]) => void,
    onError?: (err: Error) => void
  ) {
    if (!storeId || !auth.currentUser) return () => {};
    const colPath = `stores/${storeId}/members`;
    try {
      const q = query(collection(db, 'stores', storeId, 'members'), limit(50));
      return onSnapshot(
        q,
        (snapshot) => {
          const list: StoreMember[] = [];
          snapshot.forEach((docSnap) => {
            list.push(mapMemberDoc(docSnap.data() as Record<string, unknown>));
          });
          list.sort((a, b) => {
            if (a.role !== b.role) return a.role === 'owner' ? -1 : 1;
            return a.displayName.localeCompare(b.displayName);
          });
          onData(list);
        },
        (error) => {
          if (onError && error instanceof Error) onError(error);
          if (isFirestorePermissionError(error)) {
            handleFirestoreError(error, OperationType.LIST, colPath);
          } else {
            console.warn(`[Firestore offline fallback] ${colPath}:`, error);
          }
        }
      );
    } catch (error) {
      if (onError && error instanceof Error) onError(error);
      if (isFirestorePermissionError(error)) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } else {
        console.warn(`[Firestore offline fallback] ${colPath}:`, error);
        return () => {};
      }
    }
  }

  /**
   * Suscribe a las invitaciones enviadas por el dueño para un comercio.
   */
  static subscribeToStoreInvites(
    storeId: string,
    ownerId: string,
    onData: (invites: StoreInvite[]) => void,
    onError?: (err: Error) => void
  ) {
    if (!storeId || !ownerId || !auth.currentUser) return () => {};
    const colPath = 'storeInvites';
    try {
      const q = query(
        collection(db, colPath),
        where('ownerId', '==', ownerId),
        limit(100)
      );
      return onSnapshot(
        q,
        (snapshot) => {
          const list: StoreInvite[] = [];
          snapshot.forEach((docSnap) => {
            const inv = mapInviteDoc(docSnap.data() as Record<string, unknown>);
            if (inv.storeId === storeId) {
              list.push(inv);
            }
          });
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          onData(list);
        },
        (error) => {
          if (onError && error instanceof Error) onError(error);
          if (isFirestorePermissionError(error)) {
            handleFirestoreError(error, OperationType.LIST, colPath);
          } else {
            console.warn(`[Firestore offline fallback] ${colPath}:`, error);
          }
        }
      );
    } catch (error) {
      if (onError && error instanceof Error) onError(error);
      if (isFirestorePermissionError(error)) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } else {
        console.warn(`[Firestore offline fallback] ${colPath}:`, error);
        return () => {};
      }
    }
  }

  /**
   * Crea un nuevo comercio y registra atómicamente al usuario creador como propietario ('owner').
   */
  static async createStore(user: User, input: StoreInput): Promise<Store> {
    const cleanName = input.name.trim();
    const storeId = `store_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const storePath = `stores/${storeId}`;
    const ownerEmail = (user.email || '').trim().toLowerCase();
    const displayName = (user.displayName || ownerEmail.split('@')[0] || 'Propietario').trim();

    const storePayload: Record<string, unknown> = {
      id: storeId,
      name: cleanName,
      ownerId: user.uid,
      ownerEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.rif?.trim()) storePayload.rif = input.rif.trim();
    if (input.address?.trim()) storePayload.address = input.address.trim();
    if (input.phone?.trim()) storePayload.phone = input.phone.trim();

    const memberPayload: Record<string, unknown> = {
      uid: user.uid,
      storeId,
      storeName: cleanName,
      ownerId: user.uid,
      email: ownerEmail,
      displayName,
      role: 'owner',
      permissions: ['sales', 'inventory'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'stores', storeId), storePayload);
      batch.set(doc(db, 'stores', storeId, 'members', user.uid), memberPayload);
      await batch.commit();

      const now = new Date().toISOString();
      return {
        id: storeId,
        name: cleanName,
        rif: input.rif?.trim() || undefined,
        address: input.address?.trim() || undefined,
        phone: input.phone?.trim() || undefined,
        ownerId: user.uid,
        ownerEmail,
        createdAt: now,
        updatedAt: now,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, storePath);
    }
  }

  /**
   * Actualiza los datos básicos de un comercio (solo dueño).
   */
  static async updateStore(storeId: string, input: StoreInput): Promise<void> {
    const storePath = `stores/${storeId}`;
    const payload: Record<string, unknown> = {
      name: input.name.trim(),
      rif: input.rif?.trim() || '',
      address: input.address?.trim() || '',
      phone: input.phone?.trim() || '',
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'stores', storeId), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, storePath);
    }
  }

  /**
   * Crea una invitación para que un operador maneje únicamente ventas e inventario del comercio.
   */
  static async inviteOperator(
    store: Store,
    ownerUser: User,
    operatorEmail: string,
    operatorName: string
  ): Promise<StoreInvite> {
    const cleanEmail = operatorEmail.trim().toLowerCase();
    const cleanName = operatorName.trim();
    const inviteId = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const invitePath = `storeInvites/${inviteId}`;
    const ownerEmail = (ownerUser.email || store.ownerEmail || '').trim().toLowerCase();

    const payload = {
      id: inviteId,
      storeId: store.id,
      storeName: store.name,
      ownerId: ownerUser.uid,
      ownerEmail,
      email: cleanEmail,
      name: cleanName,
      role: 'operator' as const,
      permissions: ['sales', 'inventory'],
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'storeInvites', inviteId), payload);
      const now = new Date().toISOString();
      return {
        ...payload,
        permissions: ['sales', 'inventory'],
        createdAt: now,
        updatedAt: now,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, invitePath);
    }
  }

  /**
   * Acepta una invitación pendiente creando atómicamente el registro de operador en el comercio.
   */
  static async acceptInvite(invite: StoreInvite, user: User): Promise<void> {
    const memberPath = `stores/${invite.storeId}/members/${user.uid}`;
    const userEmail = (user.email || '').trim().toLowerCase();
    const displayName = (user.displayName || invite.name || userEmail.split('@')[0] || 'Operador').trim();

    const memberPayload = {
      uid: user.uid,
      storeId: invite.storeId,
      storeName: invite.storeName,
      ownerId: invite.ownerId,
      email: userEmail,
      displayName,
      role: 'operator',
      permissions: ['sales', 'inventory'],
      inviteId: invite.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'stores', invite.storeId, 'members', user.uid), memberPayload);
      batch.update(doc(db, 'storeInvites', invite.id), {
        status: 'accepted',
        acceptedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, memberPath);
    }
  }

  /**
   * Revoca el acceso de un operador eliminando su membresía (y opcionalmente su invitación).
   */
  static async removeOperator(
    storeId: string,
    memberUid: string,
    inviteId?: string
  ): Promise<void> {
    const memberPath = `stores/${storeId}/members/${memberUid}`;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'stores', storeId, 'members', memberUid));
      if (inviteId) {
        batch.delete(doc(db, 'storeInvites', inviteId));
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, memberPath);
    }
  }

  /**
   * Elimina o revoca una invitación de operador.
   */
  static async deleteInvite(inviteId: string): Promise<void> {
    const invitePath = `storeInvites/${inviteId}`;
    try {
      await deleteDoc(doc(db, 'storeInvites', inviteId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, invitePath);
    }
  }

  /**
   * Suscribe a los perfiles de operadores configurados por el propietario en un comercio.
   */
  static subscribeToStoreOperators(
    storeId: string,
    onData: (operators: StoreOperator[]) => void,
    onError?: (err: Error) => void
  ) {
    if (!storeId || !auth.currentUser) return () => {};
    const colPath = `stores/${storeId}/operators`;
    try {
      const q = query(collection(db, 'stores', storeId, 'operators'), limit(50));
      return onSnapshot(
        q,
        (snapshot) => {
          const list: StoreOperator[] = [];
          snapshot.forEach((docSnap) => {
            const op = mapOperatorDoc(docSnap.data() as Record<string, unknown>);
            if (op.id) list.push(op);
          });
          list.sort((a, b) => a.name.localeCompare(b.name));
          onData(list);
        },
        (error) => {
          if (onError && error instanceof Error) onError(error);
          if (isFirestorePermissionError(error)) {
            handleFirestoreError(error, OperationType.LIST, colPath);
          } else {
            console.warn(`[Firestore offline fallback] ${colPath}:`, error);
          }
        }
      );
    } catch (error) {
      if (onError && error instanceof Error) onError(error);
      if (isFirestorePermissionError(error)) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } else {
        console.warn(`[Firestore offline fallback] ${colPath}:`, error);
        return () => {};
      }
    }
  }

  /**
   * Crea un perfil de operador (sin correo) con clave de desbloqueo y privilegios asignados.
   */
  static async createStoreOperator(
    store: Store,
    ownerUser: User,
    name: string,
    passcodeHash: string,
    permissions?: StorePermission[]
  ): Promise<StoreOperator> {
    const cleanName = name.trim().slice(0, 80);
    const operatorId = `op_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const opPath = `stores/${store.id}/operators/${operatorId}`;
    const normalizedPermissions = normalizeOperatorPermissions(permissions);

    const payload = {
      id: operatorId,
      storeId: store.id,
      ownerId: ownerUser.uid,
      name: cleanName,
      passcodeHash,
      role: 'operator' as const,
      permissions: normalizedPermissions,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'stores', store.id, 'operators', operatorId), payload);
      const now = new Date().toISOString();
      return {
        id: operatorId,
        storeId: store.id,
        ownerId: ownerUser.uid,
        name: cleanName,
        passcodeHash,
        role: 'operator',
        permissions: normalizedPermissions,
        createdAt: now,
        updatedAt: now,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, opPath);
    }
  }

  /**
   * Actualiza nombre, privilegios y opcionalmente clave de un perfil de operador.
   */
  static async updateStoreOperator(
    storeId: string,
    operatorId: string,
    name: string,
    passcodeHash?: string,
    permissions?: StorePermission[]
  ): Promise<void> {
    const opPath = `stores/${storeId}/operators/${operatorId}`;
    const payload: Record<string, unknown> = {
      name: name.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    };
    if (passcodeHash) {
      payload.passcodeHash = passcodeHash;
    }
    if (permissions !== undefined) {
      payload.permissions = normalizeOperatorPermissions(permissions);
    }

    try {
      await setDoc(doc(db, 'stores', storeId, 'operators', operatorId), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, opPath);
    }
  }

  /**
   * Elimina un perfil de operador del comercio.
   */
  static async deleteStoreOperator(storeId: string, operatorId: string): Promise<void> {
    const opPath = `stores/${storeId}/operators/${operatorId}`;
    try {
      await deleteDoc(doc(db, 'stores', storeId, 'operators', operatorId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, opPath);
    }
  }

  /**
   * Configura o limpia la clave opcional del propietario para desbloquear el terminal.
   */
  static async updateStoreOwnerPasscode(storeId: string, ownerPasscodeHash: string): Promise<void> {
    const storePath = `stores/${storeId}`;
    try {
      await setDoc(
        doc(db, 'stores', storeId),
        {
          ownerPasscodeHash: ownerPasscodeHash || '',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, storePath);
    }
  }
}
