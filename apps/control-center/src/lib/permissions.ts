import type { AppRole } from '@/types/domain'

// La aplicación refleja aquí lo que la base impone con RLS.
// Ocultar un botón NO es el mecanismo de seguridad: es cortesía de UX.

export type Ability =
  | 'products.read'
  | 'products.write'
  | 'products.delete'
  | 'inventory.read'
  | 'inventory.adjust' // entradas, daños, correcciones
  | 'inventory.sell' // ventas, reservas, devoluciones
  | 'orders.read'
  | 'orders.write'
  | 'customers.read'
  | 'customers.write'
  | 'audit.read'
  | 'settings.write'
  | 'users.manage'

const MATRIX: Record<AppRole, Ability[]> = {
  superadmin: [
    'products.read', 'products.write', 'products.delete',
    'inventory.read', 'inventory.adjust', 'inventory.sell',
    'orders.read', 'orders.write',
    'customers.read', 'customers.write',
    'audit.read', 'settings.write', 'users.manage',
  ],
  admin: [
    'products.read', 'products.write',
    'inventory.read', 'inventory.adjust', 'inventory.sell',
    'orders.read', 'orders.write',
    'customers.read', 'customers.write',
    'audit.read', 'settings.write',
  ],
  editor: ['products.read', 'products.write', 'inventory.read', 'orders.read', 'customers.read'],
  vendedor: ['products.read', 'inventory.read', 'inventory.sell', 'orders.read', 'orders.write', 'customers.read', 'customers.write'],
  lectura: ['products.read', 'inventory.read', 'orders.read', 'customers.read'],
}

export function can(role: AppRole | null | undefined, ability: Ability): boolean {
  if (!role) return false
  return MATRIX[role].includes(ability)
}
