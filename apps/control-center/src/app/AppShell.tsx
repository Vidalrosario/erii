import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  Home,
  Shirt,
  Plus,
  ClipboardList,
  User,
  Boxes,
  FolderPlus,
  ScanBarcode,
  ShoppingBag,
  Camera,
  WifiOff,
  History,
  Settings,
  Users,
} from 'lucide-react'
import { useOnline } from '@/hooks/useOnline'
import { backendMode } from '@/services'
import { useAuth } from './AuthContext'
import { Sheet } from '@/components/ui/Sheet'

const TABS = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/productos', label: 'Productos', icon: Shirt },
  { to: '/pedidos', label: 'Pedidos', icon: ClipboardList },
  { to: '/perfil', label: 'Perfil', icon: User },
] as const

const DESKTOP_EXTRA = [
  { to: '/inventario', label: 'Inventario', icon: Boxes },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/auditoria', label: 'Actividad', icon: History },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
] as const

export function AppShell() {
  const online = useOnline()
  const [quickOpen, setQuickOpen] = useState(false)
  const { pathname } = useLocation()

  return (
    <div className="mx-auto flex min-h-dvh w-full">
      {/* ---------- Sidebar escritorio ---------- */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-ink-2/60 px-4 py-6 lg:flex">
        <div className="mb-8 flex items-center gap-2.5 px-2">
          <span className="gradient-accent flex size-9 items-center justify-center rounded-xl text-base font-black text-white">
            O
          </span>
          <div className="leading-tight">
            <p className="font-display text-[15px] font-bold tracking-wide">OTHERLEVEL</p>
            <p className="text-[11px] text-muted">Control Center</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          {[...TABS.slice(0, 2), ...DESKTOP_EXTRA.slice(0, 1), TABS[2], ...DESKTOP_EXTRA.slice(1), TABS[3]].map(
            ({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex h-11 items-center gap-3 rounded-full px-4 text-[14px] transition-colors
                 ${isActive ? 'bg-surface text-paper' : 'text-muted hover:text-paper'}`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ),
          )}
        </nav>
        <button
          onClick={() => setQuickOpen(true)}
          className="gradient-accent press mt-6 flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-white"
        >
          <Plus size={18} /> Acción rápida
        </button>
      </aside>

      {/* ---------- Contenido ---------- */}
      <div className="relative min-w-0 flex-1">
        {backendMode === 'demo' && (
          <div className="glass sticky top-0 z-40 px-4 py-1.5 text-center text-[12px] text-warn">
            MODO DEMO local — sin conexión a Supabase. Los datos no son reales.
          </div>
        )}
        {!online && (
          <div className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-warn/15 px-4 py-1.5 text-[12px] text-warn">
            <WifiOff size={13} /> Sin conexión — mostrando datos guardados; tus borradores se conservan.
          </div>
        )}
        <main className="pb-nav lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* ---------- Barra inferior flotante (móvil) ---------- */}
      <nav
        aria-label="Navegación principal"
        className="glass-strong fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-40 mx-auto flex h-[68px] max-w-md items-center justify-between rounded-full px-3 shadow-float lg:hidden"
      >
        {TABS.slice(0, 2).map((t) => (
          <TabButton key={t.to} {...t} active={isActive(pathname, t.to)} />
        ))}

        {/* Botón central protagonista */}
        <button
          aria-label="Acciones rápidas"
          onClick={() => {
            if (navigator.vibrate) navigator.vibrate(8)
            setQuickOpen(true)
          }}
          className="gradient-accent press relative -mt-7 flex size-16 items-center justify-center rounded-full text-white shadow-[0_10px_30px_rgba(255,90,31,0.45)]"
        >
          <motion.span animate={{ rotate: quickOpen ? 45 : 0 }} transition={{ type: 'spring', damping: 18 }}>
            <Plus size={28} strokeWidth={2.5} />
          </motion.span>
        </button>

        {TABS.slice(2).map((t) => (
          <TabButton key={t.to} {...t} active={isActive(pathname, t.to)} />
        ))}
      </nav>

      <QuickMenu open={quickOpen} onClose={() => setQuickOpen(false)} />
    </div>
  )
}

function isActive(pathname: string, to: string) {
  return to === '/' ? pathname === '/' : pathname.startsWith(to)
}

function TabButton({
  to,
  label,
  icon: Icon,
  active,
}: {
  to: string
  label: string
  icon: typeof Home
  active: boolean
}) {
  const reduced = useReducedMotion()
  return (
    <NavLink
      to={to}
      aria-label={label}
      className="touch-target relative flex w-14 flex-col items-center justify-center gap-0.5"
    >
      <Icon size={22} className={active ? 'text-paper' : 'text-muted'} />
      <span className={`text-[10px] leading-none ${active ? 'text-paper' : 'text-muted'}`}>{label}</span>
      {active && (
        <motion.span
          layoutId={reduced ? undefined : 'tab-indicator'}
          className="gradient-accent absolute -bottom-1 h-1 w-6 rounded-full"
        />
      )}
    </NavLink>
  )
}

function QuickMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const { can } = useAuth()

  const items = [
    { icon: Camera, label: 'Agregar producto', to: '/productos/nuevo', show: can('products.write') },
    { icon: ShoppingBag, label: 'Registrar pedido', to: '/pedidos?nuevo=1', show: can('orders.write') },
    { icon: Boxes, label: 'Ajustar inventario', to: '/inventario?ajustar=1', show: can('inventory.adjust') || can('inventory.sell') },
    { icon: FolderPlus, label: 'Crear categoría', to: '/productos?categoria=nueva', show: can('products.write') },
    { icon: ScanBarcode, label: 'Escanear código', to: '/inventario?escanear=1', show: can('inventory.read') },
  ].filter((i) => i.show)

  return (
    <Sheet open={open} onClose={onClose} title="¿Qué quieres hacer?">
      <div className="grid gap-2">
        <AnimatePresence>
          {items.map(({ icon: Icon, label, to }, i) => (
            <motion.button
              key={to}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.035 }}
              onClick={() => {
                onClose()
                navigate(to)
              }}
              className="press flex h-14 items-center gap-4 rounded-2xl border border-line bg-surface px-4 text-left"
            >
              <span className="gradient-accent flex size-9 items-center justify-center rounded-full text-white">
                <Icon size={17} />
              </span>
              <span className="text-[15px] font-medium">{label}</span>
            </motion.button>
          ))}
        </AnimatePresence>
        {!items.length && (
          <p className="py-6 text-center text-[14px] text-muted">
            Tu rol actual solo permite consultar información.
          </p>
        )}
      </div>
    </Sheet>
  )
}
