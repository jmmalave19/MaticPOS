export type StoreRole = 'owner' | 'operator';

export type OperatorPrivilege =
  | 'manage_settings'
  | 'manage_products'
  | 'manage_operators'
  | 'view_reports'
  | 'adjust_inventory';

export type StorePermission = 'sales' | 'inventory' | OperatorPrivilege;

export const OPERATOR_PRIVILEGE_OPTIONS: ReadonlyArray<{
  key: OperatorPrivilege;
  label: string;
  description: string;
}> = [
  {
    key: 'manage_settings',
    label: 'Ajustes del sistema',
    description: 'Tasa, IVA, comisiones, crédito y métodos de pago',
  },
  {
    key: 'manage_products',
    label: 'Agregar, editar y eliminar productos',
    description: 'Crear productos, editar catálogo y eliminarlos',
  },
  {
    key: 'manage_operators',
    label: 'Agregar operadores',
    description: 'Crear, editar y eliminar perfiles de operadores',
  },
  {
    key: 'view_reports',
    label: 'Reportes',
    description: 'Ver resumen del día, ventas y cierres de jornada',
  },
  {
    key: 'adjust_inventory',
    label: 'Ajustar inventario',
    description: 'Registrar entradas y salidas manuales de existencias',
  },
];

const VALID_OPERATOR_PRIVILEGES = new Set<string>(
  OPERATOR_PRIVILEGE_OPTIONS.map((opt) => opt.key)
);

export function normalizeOperatorPermissions(raw?: unknown): StorePermission[] {
  const result: StorePermission[] = ['sales', 'inventory'];
  if (!Array.isArray(raw)) return result;

  for (const item of raw) {
    if (
      typeof item === 'string' &&
      VALID_OPERATOR_PRIVILEGES.has(item) &&
      !result.includes(item as StorePermission)
    ) {
      result.push(item as StorePermission);
    }
  }
  return result;
}

export function extractSelectablePrivileges(permissions?: StorePermission[]): OperatorPrivilege[] {
  if (!Array.isArray(permissions)) return [];
  return permissions.filter((p): p is OperatorPrivilege =>
    VALID_OPERATOR_PRIVILEGES.has(p)
  );
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Store {
  id: string;
  name: string;
  rif?: string;
  address?: string;
  phone?: string;
  ownerId: string;
  ownerEmail: string;
  ownerPasscodeHash?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoreInput {
  name: string;
  rif?: string;
  address?: string;
  phone?: string;
}

export interface StoreOperator {
  id: string;
  storeId: string;
  ownerId: string;
  name: string;
  passcodeHash: string;
  role: 'operator';
  permissions: StorePermission[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreMember {
  uid: string;
  storeId: string;
  storeName: string;
  ownerId: string;
  email: string;
  displayName: string;
  role: StoreRole;
  permissions: StorePermission[];
  inviteId?: string;
  createdAt: string;
  updatedAt: string;
}

export type StoreInviteStatus = 'pending' | 'accepted';

export interface StoreInvite {
  id: string;
  storeId: string;
  storeName: string;
  ownerId: string;
  ownerEmail: string;
  email: string; // normalized lowercase
  name: string;
  role: 'operator';
  permissions: StorePermission[];
  status: StoreInviteStatus;
  acceptedByUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoreMembership {
  store: Store;
  member: StoreMember;
}

export interface TerminalOperatorOption {
  id: string;
  displayName: string;
  email?: string;
  role: StoreRole;
  requiresPasscode: boolean;
  passcodeHash?: string;
  permissions?: StorePermission[];
}


