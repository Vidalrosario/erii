import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { backendMode } from '@/services'
import { useAuth } from './AuthContext'
import { AppShell } from './AppShell'
import { LoginScreen } from '@/features/auth/LoginScreen'
import { SetupScreen } from '@/features/auth/SetupScreen'
import { NoRoleScreen } from '@/features/auth/NoRoleScreen'
import { HomeScreen } from '@/features/dashboard/HomeScreen'
import { ProductsScreen } from '@/features/products/ProductsScreen'
import { ProductWizard } from '@/features/products/ProductWizard'
import { ProductDetailScreen } from '@/features/products/ProductDetailScreen'
import { InventoryScreen } from '@/features/inventory/InventoryScreen'
import { OrdersScreen } from '@/features/orders/OrdersScreen'
import { OrderDetailScreen } from '@/features/orders/OrderDetailScreen'
import { CustomersScreen } from '@/features/customers/CustomersScreen'
import { AuditScreen } from '@/features/audit/AuditScreen'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { ProfileScreen } from '@/features/profile/ProfileScreen'
import { SkeletonBlock } from '@/components/ui/bits'

function Protected({ children }: { children: ReactNode }) {
  const { loading, user } = useAuth()
  if (backendMode === 'unconfigured') return <SetupScreen />
  if (loading) {
    return (
      <div className="space-y-4 px-5 pt-safe">
        <div className="h-6" />
        <SkeletonBlock className="h-10 w-1/2" />
        <SkeletonBlock className="h-40 w-full" />
        <SkeletonBlock className="h-40 w-full" />
      </div>
    )
  }
  if (!user) return <LoginScreen />
  if (!user.role) return <NoRoleScreen />
  return <>{children}</>
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        element={
          <Protected>
            <AppShell />
          </Protected>
        }
      >
        <Route index element={<HomeScreen />} />
        <Route path="/productos" element={<ProductsScreen />} />
        <Route path="/productos/nuevo" element={<ProductWizard />} />
        <Route path="/productos/:id" element={<ProductDetailScreen />} />
        <Route path="/productos/:id/editar" element={<ProductWizard />} />
        <Route path="/inventario" element={<InventoryScreen />} />
        <Route path="/pedidos" element={<OrdersScreen />} />
        <Route path="/pedidos/:id" element={<OrderDetailScreen />} />
        <Route path="/clientes" element={<CustomersScreen />} />
        <Route path="/auditoria" element={<AuditScreen />} />
        <Route path="/ajustes" element={<SettingsScreen />} />
        <Route path="/perfil" element={<ProfileScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
