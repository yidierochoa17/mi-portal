import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { loginAccount, registerAccount } from '../services/api';
import { ApiRequestError, type AuthSessionResponse, type FieldErrors } from '../types/portal';

type AuthMode = 'login' | 'register';

interface AuthViewProps {
  onSuccess: (session: AuthSessionResponse, action: AuthMode) => void;
}

const HERO_IMAGE_SRC = '/src/assets/images/portal_architecture_light_1797183777482.jpg';

export function AuthView({ onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setGeneralError(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (generalError) {
      setGeneralError(null);
    }
  };

  const validateClient = (): boolean => {
    const errors: FieldErrors = {};
    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    if (mode === 'register') {
      const trimmedName = name.trim();
      if (!trimmedName) {
        errors.name = 'Ingresa tu nombre completo.';
      } else if (trimmedName.length < 2) {
        errors.name = 'El nombre debe tener al menos 2 caracteres.';
      }
    }

    if (!trimmedEmail) {
      errors.email = 'Ingresa tu correo electrónico.';
    } else if (!emailRegex.test(trimmedEmail)) {
      errors.email = 'El formato del correo electrónico no es válido.';
    }

    if (!password) {
      errors.password = 'Ingresa tu contraseña.';
    } else if (mode === 'register' && password.length < 8) {
      errors.password = 'La contraseña debe tener al menos 8 caracteres.';
    }

    if (mode === 'register') {
      if (!confirmPassword) {
        errors.confirmPassword = 'Confirma tu contraseña.';
      } else if (password !== confirmPassword) {
        errors.confirmPassword = 'Las contraseñas no coinciden.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setGeneralError(null);

    if (!validateClient()) {
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const session = await loginAccount({
          email: email.trim().toLowerCase(),
          password,
        });
        onSuccess(session, 'login');
      } else {
        const session = await registerAccount({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        onSuccess(session, 'register');
      }
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setGeneralError(error.message);
        if (error.fieldErrors) {
          setFieldErrors(error.fieldErrors);
        }
      } else {
        setGeneralError('No pudimos conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 grid lg:grid-cols-12">
      {/* Columna editorial izquierda en escritorio */}
      <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-slate-900 text-white flex-col justify-between p-10">
        {!imageFailed ? (
          <img
            src={HERO_IMAGE_SRC}
            alt="Atrio arquitectónico moderno con luz natural"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-800 flex items-center justify-center"
          >
            <ShieldCheck className="w-24 h-24 text-white/15" />
          </div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/30"
        />

        <div className="relative z-10">
          <span className="font-display text-xl font-bold tracking-tight text-white">
            Mi Portal
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="font-display text-3xl xl:text-4xl font-semibold leading-tight tracking-tight text-white [text-wrap:balance]">
            Tu espacio privado, ordenado y siempre disponible.
          </h1>
          <p className="text-sm xl:text-base text-slate-200 leading-relaxed">
            Accede con tus credenciales verificadas para consultar tu panel personal y el registro histórico de tus ingresos.
          </p>
          <div className="pt-4 border-t border-white/20 flex items-center gap-3 text-xs text-slate-200">
            <span>Acceso autenticado</span>
            <span aria-hidden="true">·</span>
            <span>Registro de sesiones</span>
            <span aria-hidden="true">·</span>
            <span>Historial en PostgreSQL</span>
          </div>
        </div>
      </aside>

      {/* Columna derecha de acceso y registro */}
      <main className="lg:col-span-7 flex flex-col justify-between px-4 py-8 sm:px-8 lg:px-12">
        <header className="lg:hidden flex items-center justify-between pb-6 border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            Mi Portal
          </span>
          <span className="text-xs text-slate-500">Acceso privado</span>
        </header>

        <div className="my-auto py-6 sm:py-10 w-full max-w-[440px] mx-auto">
          <div className="mb-8 space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              {mode === 'login' ? 'Bienvenido de nuevo' : 'Crea tu cuenta en Mi Portal'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {mode === 'login'
                ? 'Ingresa tu correo electrónico y contraseña para entrar a tu panel privado.'
                : 'Completa tus datos para registrar tu cuenta y acceder inmediatamente.'}
            </p>
          </div>

          {/* Selector de modo */}
          <div
            role="tablist"
            aria-label="Opciones de acceso"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-xl mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-[42px] px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`min-h-[42px] px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          {/* Tarjeta de formulario */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            {generalError && (
              <div
                role="alert"
                className="mb-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{generalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {mode === 'register' && (
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Nombre completo
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      clearFieldError('name');
                    }}
                    placeholder="Ej. Laura Martínez"
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'name-error' : undefined}
                    className={`w-full min-h-[44px] rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${
                      fieldErrors.name
                        ? 'border-red-500 focus-visible:outline-red-600'
                        : 'border-slate-300 hover:border-slate-400 focus-visible:outline-blue-700 focus-visible:border-blue-700'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p id="name-error" className="mt-1.5 text-xs font-medium text-red-700">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Correo electrónico
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError('email');
                  }}
                  placeholder="nombre@correo.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                  className={`w-full min-h-[44px] rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${
                    fieldErrors.email
                      ? 'border-red-500 focus-visible:outline-red-600'
                      : 'border-slate-300 hover:border-slate-400 focus-visible:outline-blue-700 focus-visible:border-blue-700'
                  }`}
                />
                {fieldErrors.email && (
                  <p id="email-error" className="mt-1.5 text-xs font-medium text-red-700">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                    }}
                    placeholder={mode === 'register' ? 'Mínimo 8 caracteres' : 'Ingresa tu contraseña'}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                    className={`w-full min-h-[44px] rounded-lg border bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${
                      fieldErrors.password
                        ? 'border-red-500 focus-visible:outline-red-600'
                        : 'border-slate-300 hover:border-slate-400 focus-visible:outline-blue-700 focus-visible:border-blue-700'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p id="password-error" className="mt-1.5 text-xs font-medium text-red-700">
                    {fieldErrors.password}
                  </p>
                ) : mode === 'register' ? (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Usa al menos 8 caracteres combinando letras y números.
                  </p>
                ) : null}
              </div>

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Confirmar contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                      placeholder="Repite tu contraseña"
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      aria-describedby={fieldErrors.confirmPassword ? 'confirm-error' : undefined}
                      className={`w-full min-h-[44px] rounded-lg border bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${
                        fieldErrors.confirmPassword
                          ? 'border-red-500 focus-visible:outline-red-600'
                          : 'border-slate-300 hover:border-slate-400 focus-visible:outline-blue-700 focus-visible:border-blue-700'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Ocultar confirmación' : 'Mostrar confirmación'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-700"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p id="confirm-error" className="mt-1.5 text-xs font-medium text-red-700">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{mode === 'login' ? 'Verificando acceso...' : 'Creando cuenta...'}</span>
                  </>
                ) : (
                  <>
                    <span>{mode === 'login' ? 'Ingresar a Mi Portal' : 'Crear cuenta e ingresar'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </section>
        </div>

        <footer className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Mi Portal</span>
          <span>Autenticación segura en servidor</span>
        </footer>
      </main>
    </div>
  );
}
