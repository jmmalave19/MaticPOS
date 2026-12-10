import { createBrowserRouter, RouterProvider, Navigate, useRouteError, isRouteErrorResponse } from 'react-router-dom';
import { ToastProvider } from '../components/ui/ToastContext';
import { AppProvider } from './context/AppContext';
import { RootLayout } from './routes/RootLayout';
import { POSRoute } from './routes/POSRoute';
import { InventoryRoute } from './routes/InventoryRoute';
import { AddProductRoute } from './routes/AddProductRoute';
import { ReportsRoute } from './routes/ReportsRoute';
import { DailySalesRoute } from './routes/DailySalesRoute';
import { SettingsRoute } from './routes/SettingsRoute';

function RouteErrorFallback() {
  const error = useRouteError();
  let message = 'Error inesperado al cargar la vista.';
  if (isRouteErrorResponse(error)) {
    message = `${error.status} ${error.statusText || ''}`.trim();
  } else if (error instanceof Error) {
    message = error.message;
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-4">
        <h2 className="text-lg font-bold text-rose-400">No se pudo cargar la pantalla</h2>
        <p className="text-xs text-slate-300 font-mono bg-slate-900 p-3 rounded-lg overflow-auto max-h-32 text-left">
          {message}
        </p>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.clear();
            } catch {
              // Ignore storage errors
            }
            window.location.href = '/pos';
          }}
          className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
        >
          Recargar aplicación
        </button>
      </div>
    </div>
  );
}

function LayoutWrapper() {
  return (
    <ToastProvider>
      <AppProvider>
        <RootLayout />
      </AppProvider>
    </ToastProvider>
  );
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <LayoutWrapper />,
    errorElement: <RouteErrorFallback />,
    children: [
      { index: true, element: <Navigate to="/pos" replace /> },
      { path: 'pos', element: <POSRoute /> },
      { path: 'inventario', element: <InventoryRoute /> },
      { path: 'agregar-producto', element: <AddProductRoute /> },
      { path: 'reportes', element: <ReportsRoute /> },
      { path: 'ventas-del-dia', element: <DailySalesRoute /> },
      { path: 'ventas', element: <Navigate to="/ventas-del-dia" replace /> },
      { path: 'ajustes', element: <SettingsRoute /> },
      { path: '*', element: <Navigate to="/pos" replace /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
