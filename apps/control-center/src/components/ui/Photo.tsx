import { useState } from 'react'
import { Shirt } from 'lucide-react'

/**
 * Imagen con fallback elegante: si la foto falta o falla la carga,
 * muestra un fondo editorial con resplandor de marca en vez de un
 * icono roto. La app nunca se ve rota por una imagen eliminada.
 */
export function Photo({
  src,
  alt = '',
  className = '',
  imgClassName = '',
  fallbackIcon,
  loading = 'lazy',
}: {
  src?: string | null
  alt?: string
  className?: string
  imgClassName?: string
  fallbackIcon?: React.ReactNode
  loading?: 'lazy' | 'eager'
}) {
  const [failed, setFailed] = useState(false)
  const showImg = src && !failed
  // Si quien llama posiciona el componente (absolute/fixed), no imponer relative:
  // ambas clases juntas dejarían el span sin tamaño y la foto invisible.
  const positioned = /\babsolute\b|\bfixed\b/.test(className)

  return (
    <span className={`block overflow-hidden ${positioned ? '' : 'relative'} ${className}`}>
      {showImg ? (
        <img
          src={src}
          alt={alt}
          loading={loading}
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`}
        />
      ) : (
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-center"
          style={{
            background:
              'radial-gradient(80% 60% at 70% 20%, rgba(255,90,31,0.12), transparent 65%),' +
              'radial-gradient(70% 55% at 15% 85%, rgba(233,223,207,0.07), transparent 65%),' +
              'linear-gradient(160deg, #1c1c1e 0%, #131315 60%, #0a0a0b 100%)',
          }}
        >
          {fallbackIcon ?? <Shirt className="size-[22%] max-h-12 min-h-5 text-paper/15" />}
        </span>
      )}
    </span>
  )
}
