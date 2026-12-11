import React, { useMemo } from 'react';
import { ShoppingBag, Layers, PlusCircle, BarChart3, Settings } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { StoreRole } from '../../models/auth.model';

export type AppModule = 'pos' | 'inventory' | 'add-product' | 'reports' | 'settings';

interface BottomNavProps {
  activeModule?: AppModule;
  onSelectModule?: (module: AppModule) => void;
  cartCount: number;
  unsyncedCount?: number;
  lowStockCount?: number;
  isDayOpen: boolean;
  userRole?: StoreRole | null;
  canAccessPos?: boolean;
  canAccessAddProduct?: boolean;
  canAccessReports?: boolean;
  canAccessSettings?: boolean;
}

const GRID_COLS_BY_COUNT: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

const TAB_ROUTES: Record<AppModule, string> = {
  pos: '/pos',
  inventory: '/inventario',
  'add-product': '/agregar-producto',
  reports: '/reportes',
  settings: '/ajustes',
};

export function BottomNav({
  activeModule: propActiveModule,
  onSelectModule,
  cartCount,
  unsyncedCount = 0,
  isDayOpen,
  userRole = 'owner',
  canAccessPos,
  canAccessAddProduct,
  canAccessReports,
  canAccessSettings,
}: BottomNavProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const getActiveModule = (): AppModule => {
    if (propActiveModule) return propActiveModule;
    const path = location.pathname;
    if (path.startsWith('/inventario')) return 'inventory';
    if (path.startsWith('/agregar-producto')) return 'add-product';
    if (path.startsWith('/reportes') || path.startsWith('/ventas-del-dia') || path.startsWith('/ventas')) return 'reports';
    if (path.startsWith('/ajustes')) return 'settings';
    return 'pos';
  };

  const activeModule = getActiveModule();

  const handleNav = (mod: AppModule) => {
    onSelectModule?.(mod);
    navigate(TAB_ROUTES[mod]);
  };

  const allowPos = canAccessPos ?? true;
  const allowAddProduct = canAccessAddProduct ?? true;
  const allowReports = canAccessReports ?? true;
  const allowSettings = canAccessSettings ?? userRole !== 'operator';

  const navItems = useMemo(() => {
    const allItems = [
      {
        id: 'inventory' as AppModule,
        label: 'Inventario',
        icon: Layers,
        badge: unsyncedCount > 0 ? unsyncedCount : null,
        badgeColor: 'bg-amber-500 text-white',
        visible: true,
      },
      {
        id: 'add-product' as AppModule,
        label: 'Producto',
        icon: PlusCircle,
        badge: null,
        visible: allowAddProduct,
      },
      {
        id: 'pos' as AppModule,
        label: 'POS',
        icon: ShoppingBag,
        badge: cartCount > 0 ? cartCount : null,
        badgeColor: 'bg-emerald-500 text-white',
        visible: allowPos,
      },
      {
        id: 'reports' as AppModule,
        label: 'Reportes',
        icon: BarChart3,
        badge: isDayOpen ? 'dot' : null,
        badgeColor: 'bg-emerald-500',
        visible: allowReports,
      },
      {
        id: 'settings' as AppModule,
        label: 'Ajustes',
        icon: Settings,
        badge: null,
        visible: allowSettings,
      },
    ];

    return allItems.filter((item) => item.visible);
  }, [cartCount, unsyncedCount, isDayOpen, allowPos, allowAddProduct, allowReports, allowSettings]);

  const gridColsClass = GRID_COLS_BY_COUNT[navItems.length] || 'grid-cols-5';

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-3 sm:bottom-4 left-3 right-3 sm:left-4 sm:right-4 z-40 max-w-md mx-auto select-none"
    >
      <div
        className={`bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.5)] p-1.5 grid ${gridColsClass} gap-1 items-center`}
      >
        {navItems.map((item) => {
          const isActive = item.id === activeModule;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-all duration-200 relative group cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={`w-5 h-5 transition-transform duration-200 ${
                    isActive ? 'stroke-[2.2] scale-105' : 'stroke-[1.8] group-hover:scale-105'
                  }`}
                />

                {/* Badge de cantidad (ej. no sincronizados o carrito) */}
                {item.badge !== null && item.badge !== 'dot' && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 text-[9px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center shadow-xs ring-2 ${
                      isActive
                        ? 'ring-slate-900 dark:ring-white ' + (item.badgeColor || 'bg-amber-500 text-white')
                        : 'ring-white dark:ring-slate-900 ' + (item.badgeColor || 'bg-amber-500 text-white')
                    }`}
                  >
                    {item.badge}
                  </span>
                )}

                {/* Badge de punto de estado (ej. jornada iniciada) */}
                {item.badge === 'dot' && (
                  <span
                    className={`absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ${
                      isActive ? 'ring-slate-900 dark:ring-white' : 'ring-white dark:ring-slate-900'
                    }`}
                  />
                )}
              </div>

              <span
                className={`text-[10px] mt-1 tracking-tight leading-none ${
                  isActive ? 'font-bold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
