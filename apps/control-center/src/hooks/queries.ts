import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useBackend } from '@/app/AuthContext'
import type { OrderFilters, ProductFilters } from '@/types/domain'

export function useStores() {
  const b = useBackend()
  return useQuery({ queryKey: ['stores'], queryFn: () => b.listStores(), staleTime: 5 * 60_000 })
}

export function useSettings() {
  const b = useBackend()
  return useQuery({ queryKey: ['settings'], queryFn: () => b.getSettings(), staleTime: 60_000 })
}

export function useDashboard(storeCode?: string) {
  const b = useBackend()
  return useQuery({
    queryKey: ['dashboard', storeCode ?? 'all'],
    queryFn: () => b.getDashboard(storeCode),
  })
}

export function useProducts(filters: ProductFilters) {
  const b = useBackend()
  return useQuery({
    queryKey: ['products', filters],
    queryFn: () => b.listProducts(filters),
    placeholderData: (prev) => prev,
  })
}

export function useProduct(id: string | undefined) {
  const b = useBackend()
  return useQuery({
    queryKey: ['product', id],
    queryFn: () => b.getProduct(id!),
    enabled: !!id,
  })
}

export function useCategories() {
  const b = useBackend()
  return useQuery({ queryKey: ['categories'], queryFn: () => b.listCategories(), staleTime: 5 * 60_000 })
}

export function useCollections() {
  const b = useBackend()
  return useQuery({ queryKey: ['collections'], queryFn: () => b.listCollections(), staleTime: 5 * 60_000 })
}

export function useOrders(filters: OrderFilters) {
  const b = useBackend()
  return useQuery({
    queryKey: ['orders', filters],
    queryFn: () => b.listOrders(filters),
    placeholderData: (prev) => prev,
  })
}

export function useOrder(id: string | undefined) {
  const b = useBackend()
  return useQuery({ queryKey: ['order', id], queryFn: () => b.getOrder(id!), enabled: !!id })
}

export function useMovements(productId?: string) {
  const b = useBackend()
  return useQuery({
    queryKey: ['movements', productId ?? 'all'],
    queryFn: () => b.listMovements({ productId }),
  })
}

export function useCustomers(search?: string) {
  const b = useBackend()
  return useQuery({ queryKey: ['customers', search ?? ''], queryFn: () => b.listCustomers(search) })
}

export function useAudit(entity?: string) {
  const b = useBackend()
  return useQuery({ queryKey: ['audit', entity ?? 'all'], queryFn: () => b.listAudit({ entity }) })
}

export function useTeam() {
  const b = useBackend()
  return useQuery({ queryKey: ['team'], queryFn: () => b.listTeam() })
}

export function useUsage() {
  const b = useBackend()
  return useQuery({ queryKey: ['usage'], queryFn: () => b.getUsage(), staleTime: 60_000 })
}

/** Invalidación agrupada tras mutaciones de catálogo/inventario/pedidos */
export function useInvalidate() {
  const qc = useQueryClient()
  return {
    products: () => {
      void qc.invalidateQueries({ queryKey: ['products'] })
      void qc.invalidateQueries({ queryKey: ['product'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
    inventory: () => {
      void qc.invalidateQueries({ queryKey: ['movements'] })
      void qc.invalidateQueries({ queryKey: ['products'] })
      void qc.invalidateQueries({ queryKey: ['product'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
    orders: () => {
      void qc.invalidateQueries({ queryKey: ['orders'] })
      void qc.invalidateQueries({ queryKey: ['order'] })
      void qc.invalidateQueries({ queryKey: ['movements'] })
      void qc.invalidateQueries({ queryKey: ['products'] })
      void qc.invalidateQueries({ queryKey: ['product'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void qc.invalidateQueries({ queryKey: ['customers'] })
    },
    settings: () => void qc.invalidateQueries({ queryKey: ['settings'] }),
    team: () => void qc.invalidateQueries({ queryKey: ['team'] }),
    all: () => void qc.invalidateQueries(),
  }
}

export function useMutationWithInvalidate<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  invalidate: () => void,
) {
  return useMutation({
    mutationFn: (args: TArgs) => fn(...args),
    onSuccess: invalidate,
  })
}
