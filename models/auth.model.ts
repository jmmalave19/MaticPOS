export type StoreRole = 'owner' | 'operator';

export type OperatorPrivilegeCategory =
  | 'sales_pos'
  | 'workday_cash'
  | 'inventory_products'
  | 'administration';

export type OperatorPrivilege =
  | 'sales'
  | 'modify_invoice'
  | 'process_returns'
  | 'manage_workday'
  | 'view_other_reconciliations'
  | 'view_reports'
  | 'manage_products'
  | 'adjust_inventory'
  | 'manage_operators'
  | 'manage_settings';

export type StorePermission = 'inventory' | OperatorPrivilege;

export const OPERATOR_PRIVILEGE_CATEGORIES: ReadonlyArray<{
  id: OperatorPrivilegeCategory;
  label: string;
}> = [
  { id: 'sales_pos', label: 'Ventas y Facturación' },
  { id: 'workday_cash', label: 'Jornada, Caja y Reportes' },
  { id: 'inventory_products', label: 'Inventario y Productos' },
  { id: 'administration', label: 'Administración' },
];

export const OPERATOR_PRIVILEGE_OPTIONS: ReadonlyArray<{
  key: OperatorPrivilege;
  category: OperatorPrivilegeCategory;
  label: string;
  description: string;
}> = [
  {
    key: 'sales',
    category: 'sales_pos',
    label: 'Vender (POS)',
    description: 'Iniciar caja, registrar cobros y emitir tickets de venta',
  },
  {
    key: 'modify_invoice',
    category: 'sales_pos',
    label: 'Eliminar productos / modificar cantidades de factura',
    description: 'Quitar artículos o cambiar cantidades en la factura del POS',
  },
  {
    key: 'process_returns',
    category: 'sales_pos',
    label: 'Realizar devoluciones',
    description: 'Anular ventas y reintegrar productos al inventario',
  },
  {
    key: 'manage_workday',
    category: 'workday_cash',
    label: 'Iniciar / finalizar día',
    description: 'Habilitar la jornada laboral y ejecutar el cierre del día',
  },
  {
    key: 'view_other_reconciliations',
    category: 'workday_cash',
    label: 'Ver cuadres de caja de otros operadores',
    description: 'Consultar y cuadrar cajas de otros operadores en Reportes',
  },
  {
    key: 'view_reports',
    category: 'workday_cash',
    label: 'Reportes',
    description: 'Ver resumen del día, ventas y cierres de jornada',
  },
  {
    key: 'manage_products',
    category: 'inventory_products',
    label: 'Agregar, editar y eliminar productos',
    description: 'Crear productos, editar catálogo y eliminarlos',
  },
  {
    key: 'adjust_inventory',
    category: 'inventory_products',
    label: 'Ajustar inventario',
    description: 'Registrar entradas y salidas manuales de existencias',
  },
  {
    key: 'manage_operators',
    category: 'administration',
    label: 'Agregar operadores',
    description: 'Crear, editar y eliminar perfiles de operadores',
  },
  {
    key: 'manage_settings',
    category: 'administration',
    label: 'Ajustes del sistema',
    description: 'Tasa, IVA, comisiones, crédito y métodos de pago',
  },
];

const VALID_OPERATOR_PRIVILEGES = new Set<string>(
  OPERATOR_PRIVILEGE_OPTIONS.map((opt) => opt.key)
);

export function normalizeOperatorPermissions(raw?: unknown): StorePermission[] {
  const result: StorePermission[] = ['inventory'];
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


