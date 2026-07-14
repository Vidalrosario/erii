import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { getBackend } from '@/services'
import { useAuth } from '@/app/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input, Label, FieldError } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'

const schema = z.object({
  email: z.string().email('Escribe un correo válido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  fullName: z.string().optional(),
})
type Form = z.infer<typeof schema>

type Mode = 'login' | 'signup' | 'reset'

export function LoginScreen() {
  const [mode, setMode] = useState<Mode>('login')
  const [busy, setBusy] = useState(false)
  const { refresh } = useAuth()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    formState: { errors },
    getValues,
  } = useForm<Form>({ resolver: zodResolver(schema) })

  const submit = handleSubmit(async (data) => {
    setBusy(true)
    try {
      const b = await getBackend()
      if (mode === 'login') {
        await b.signIn(data.email, data.password)
        await refresh()
        toast.success('Buenas, bienvenido de nuevo')
      } else if (mode === 'signup') {
        const { needsEmailConfirm } = await b.signUp(data.email, data.password, data.fullName ?? '')
        if (needsEmailConfirm) {
          toast.info('Revisa tu correo', 'Te enviamos un enlace para confirmar la cuenta.')
        } else {
          await refresh()
          toast.success('Cuenta creada')
        }
      }
    } catch (e) {
      toast.error('No se pudo iniciar sesión', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  })

  const sendReset = async () => {
    const email = getValues('email')
    if (!email) {
      toast.warning('Escribe tu correo primero')
      return
    }
    setBusy(true)
    try {
      const b = await getBackend()
      await b.resetPassword(email)
      toast.success('Correo enviado', 'Sigue el enlace para crear una contraseña nueva.')
      setMode('login')
    } catch (e) {
      toast.error('No se pudo enviar el correo', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center px-6 pb-safe pt-safe">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 0.8, 0.36, 1] }}
        className="mx-auto w-full max-w-sm"
      >
        <div className="mb-10">
          <span className="gradient-accent mb-5 flex size-14 items-center justify-center rounded-2xl text-2xl font-black text-white">
            O
          </span>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight">
            OTHER<span className="text-gradient-accent">LEVEL</span>
          </h1>
          <p className="mt-2 text-[15px] text-muted">
            {mode === 'login' && 'El centro de control de tu negocio.'}
            {mode === 'signup' && 'Crea tu acceso. La primera cuenta será la administradora.'}
            {mode === 'reset' && 'Te enviaremos un enlace para recuperar tu acceso.'}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === 'signup' && (
            <label className="block">
              <Label>Tu nombre</Label>
              <Input placeholder="¿Cómo te llamamos?" autoComplete="name" {...register('fullName')} />
            </label>
          )}
          <label className="block">
            <Label>Correo electrónico</Label>
            <Input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="tucorreo@ejemplo.com"
              {...register('email')}
            />
            <FieldError>{errors.email?.message}</FieldError>
          </label>
          {mode !== 'reset' && (
            <label className="block">
              <Label>Contraseña</Label>
              <Input
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                {...register('password')}
              />
              <FieldError>{errors.password?.message}</FieldError>
            </label>
          )}

          {mode === 'reset' ? (
            <Button type="button" variant="primary" size="lg" className="w-full" loading={busy} onClick={sendReset}>
              Enviar enlace de recuperación
            </Button>
          ) : (
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>
              {mode === 'login' ? 'Entrar al panel' : 'Crear mi acceso'}
            </Button>
          )}
        </form>

        <div className="mt-6 space-y-2 text-center text-[14px] text-muted">
          {mode === 'login' && (
            <>
              <button className="block w-full py-1" onClick={() => setMode('reset')}>
                ¿Olvidaste tu contraseña?
              </button>
              <button className="block w-full py-1" onClick={() => setMode('signup')}>
                Crear mi acceso por primera vez
              </button>
            </>
          )}
          {mode !== 'login' && (
            <button className="block w-full py-1" onClick={() => setMode('login')}>
              Ya tengo una cuenta — volver
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}
