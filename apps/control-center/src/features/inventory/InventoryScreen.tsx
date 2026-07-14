import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Boxes, Download, ScanBarcode, Search } from 'lucide-react'
import { useMovements, useProducts, useSettings } from '@/hooks/queries'
import { money, shortDate, variantLabel } from '@/lib/format'
import { MOVEMENT_LABEL } from '@/lib/labels'
import { EmptyState, SkeletonBlock } from '@/components/ui/bits'
import { Input } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Sheet'
import { AdjustStockSheet } from './AdjustStockSheet'
import { availableStock } from '@/features/products/ProductsScreen'
import type { Product } from '@/types/domain'

export function InventoryScreen() {
  const [params] = useSearchParams()
  const [search, setSearch] = useState('')
  const [adjustFor, setAdjustFor] = useState<Product | null>(null)
  const [pickerOpen, setPickerOpen] = useState(params.get('ajustar') === '1')
  const [scanOpen, setScanOpen] = useState(params.get('escanear') === '1')
  const products = useProducts({ pageSize: 100 })
  const movements = useMovements()
  const settings = useSettings()
  const currency = (settings.data?.currency as string) ?? 'RD$'
  const threshold = Number(settings.data?.low_stock_threshold ?? 3)

  const lowStock = useMemo(
    () =>
      (products.data?.items ?? [])
        .flatMap((p) => (p.variants ?? []).filter((v) => v.is_active).map((v) => ({ p, v })))
        .filter(({ v }) => v.stock - v.reserved > 0 && v.stock - v.reserved <= threshold),
    [products.data, threshold],
  )

  const filteredProducts = useMemo(() => {
    const items = products.data?.items ?? []
    if (!search) return items
    const s = search.toLowerCase()
    return items.filter(
      (p) =>
        p.name.toLowerCase().includes(s) ||
        p.variants?.some((v) => v.sku?.toLowerCase().includes(s) || v.barcode?.includes(s)),
    )
  }, [products.data, search])

  const exportCsv = () => {
    const rows = [
      ['producto', 'variante', 'tipo', 'antes', 'despues', 'diferencia', 'motivo', 'nota', 'fecha'],
      ...(movements.data?.items ?? []).map((m) => [
        m.product_name ?? '',
        m.variant_label ?? '',
        MOVEMENT_LABEL[m.type],
        String(m.qty_before),
        String(m.qty_after),
        String(m.delta),
        m.reason,
        m.note ?? '',
        m.created_at,
      ]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(',')).join('\n')
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `inventario-otherlevel-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pt-safe">
      <header className="flex items-center justify-between pt-5">
        <h1 className="font-display text-[26px] font-bold tracking-tight">Inventario</h1>
        <div className="flex gap-2">
          <button onClick={() => setScanOpen(true)} aria-label="Escanear código" className="glass press flex size-11 items-center justify-center rounded-full">
            <ScanBarcode size={18} />
          </button>
          <button onClick={exportCsv} aria-label="Exportar CSV" className="glass press flex size-11 items-center justify-center rounded-full">
            <Download size={18} />
          </button>
        </div>
      </header>

      {/* alertas de poco inventario */}
      {lowStock.length > 0 && (
        <section className="mt-5">
          <h2 className="font-display mb-2.5 text-[16px] font-semibold text-warn">
            Poco inventario ({lowStock.length})
          </h2>
          <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5">
            {lowStock.map(({ p, v }) => (
              <button
                key={v.id}
                onClick={() => setAdjustFor(p)}
                className="press w-44 shrink-0 rounded-2xl border border-warn/25 bg-warn/8 p-3.5 text-left"
              >
                <p className="truncate text-[13px] font-medium">{p.name}</p>
                <p className="text-[12px] text-muted">{variantLabel(v.color, v.size)}</p>
                <p className="mt-1.5 text-[13px] font-semibold text-warn">
                  Solo quedan {v.stock - v.reserved} unidades
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* buscador + lista de productos */}
      <section className="mt-5">
        <label className="relative block">
          <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Producto, SKU o código de barra"
            className="pl-11"
          />
        </label>

        {products.isLoading ? (
          <div className="mt-4 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-16" />
            ))}
          </div>
        ) : filteredProducts.length ? (
          <div className="mt-4 space-y-2">
            {filteredProducts.map((p) => {
              const stock = availableStock(p)
              return (
                <button
                  key={p.id}
                  onClick={() => setAdjustFor(p)}
                  className="press flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium">{p.name}</span>
                    <span className="text-[12px] text-muted">
                      {(p.variants ?? []).filter((v) => v.is_active).length} variantes · {money(stock * p.price, currency)} en stock
                    </span>
                  </span>
                  <span className={`shrink-0 text-[14px] font-semibold ${stock <= 0 ? 'text-danger' : stock <= threshold ? 'text-warn' : 'text-ok'}`}>
                    {stock} u.
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <EmptyState icon={<Boxes size={40} />} title="Sin resultados" message="No hay productos que coincidan con la búsqueda." />
        )}
      </section>

      {/* historial de movimientos */}
      <section className="mt-7">
        <h2 className="font-display mb-2.5 text-[16px] font-semibold">Movimientos recientes</h2>
        {movements.isLoading ? (
          <SkeletonBlock className="h-40" />
        ) : movements.data?.items.length ? (
          <div className="space-y-2">
            {movements.data.items.slice(0, 30).map((m) => (
              <div key={m.id} className="rounded-2xl border border-line bg-surface px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium">{MOVEMENT_LABEL[m.type]}</span>
                  <span className={`text-[13px] font-semibold ${m.delta > 0 ? 'text-ok' : m.delta < 0 ? 'text-danger' : 'text-muted'}`}>
                    {m.delta > 0 ? '+' : ''}
                    {m.delta}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-muted">
                  {m.product_name} · {m.variant_label} · {m.qty_before} → {m.qty_after}
                </p>
                <p className="mt-0.5 text-[12px] text-muted/75">
                  “{m.reason}” · {shortDate(m.created_at)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Aún no hay movimientos"
            message="Cada entrada, venta o corrección quedará registrada aquí con su motivo."
          />
        )}
      </section>

      {/* selector para ajuste rápido (desde el botón +) */}
      <Sheet open={pickerOpen} onClose={() => setPickerOpen(false)} title="¿Qué producto vas a ajustar?" tall>
        <div className="space-y-2">
          {(products.data?.items ?? []).map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setPickerOpen(false)
                setAdjustFor(p)
              }}
              className="press flex w-full items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 text-left"
            >
              <span className="truncate text-[14px]">{p.name}</span>
              <span className="text-[13px] text-muted">{availableStock(p)} u.</span>
            </button>
          ))}
        </div>
      </Sheet>

      {/* escáner: usa el lector del sistema si existe */}
      <ScanSheet
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onFound={(code) => {
          setScanOpen(false)
          setSearch(code)
        }}
      />

      {adjustFor && <AdjustStockSheet open onClose={() => setAdjustFor(null)} product={adjustFor} />}
    </div>
  )
}

function ScanSheet({
  open,
  onClose,
  onFound,
}: {
  open: boolean
  onClose: () => void
  onFound: (code: string) => void
}) {
  const [manual, setManual] = useState('')
  const supported = 'BarcodeDetector' in window

  return (
    <Sheet open={open} onClose={onClose} title="Escanear código">
      <div className="space-y-4">
        {supported ? (
          <CameraScanner onFound={onFound} />
        ) : (
          <p className="rounded-2xl bg-warn/10 px-4 py-3 text-[13px] leading-relaxed text-warn">
            Este dispositivo no permite escanear con la cámara desde la app. Escribe el código
            manualmente:
          </p>
        )}
        <div className="flex gap-2">
          <Input
            placeholder="Código de barra"
            inputMode="numeric"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
          />
          <button
            onClick={() => manual && onFound(manual)}
            className="gradient-accent press h-12 shrink-0 rounded-2xl px-5 text-[14px] font-semibold text-white"
          >
            Buscar
          </button>
        </div>
      </div>
    </Sheet>
  )
}

function CameraScanner({ onFound }: { onFound: (code: string) => void }) {
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-ink-2">
      {error ? (
        <p className="px-4 py-6 text-center text-[13px] text-muted">{error}</p>
      ) : (
        <video
          className="aspect-[4/3] w-full object-cover"
          autoPlay
          playsInline
          muted
          ref={(video) => {
            if (!video || video.srcObject) return
            let raf = 0
            let stream: MediaStream | undefined
            void navigator.mediaDevices
              .getUserMedia({ video: { facingMode: 'environment' } })
              .then((s) => {
                stream = s
                video.srcObject = s
                // @ts-expect-error BarcodeDetector aún no está en lib.dom
                const detector = new window.BarcodeDetector({
                  formats: ['ean_13', 'ean_8', 'code_128', 'upc_a', 'qr_code'],
                })
                const tick = async () => {
                  try {
                    const codes = await detector.detect(video)
                    if (codes.length) {
                      stream?.getTracks().forEach((t) => t.stop())
                      onFound(codes[0].rawValue)
                      return
                    }
                  } catch {
                    /* frame sin decodificar */
                  }
                  raf = requestAnimationFrame(() => void tick())
                }
                raf = requestAnimationFrame(() => void tick())
              })
              .catch(() => setError('No se pudo acceder a la cámara. Revisa los permisos.'))
            video.addEventListener('emptied', () => {
              cancelAnimationFrame(raf)
              stream?.getTracks().forEach((t) => t.stop())
            })
          }}
        />
      )}
    </div>
  )
}

export { Link }
