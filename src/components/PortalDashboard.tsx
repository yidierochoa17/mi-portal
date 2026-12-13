import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  LogOut,
  RefreshCw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import type { LoginRecord, PortalUser } from '../types/portal';

type DashboardTab = 'overview' | 'history' | 'account';

interface PortalDashboardProps {
  user: PortalUser;
  currentLogin: LoginRecord | null;
  recentLogins: LoginRecord[];
  totalLogins: number;
  justAuthenticatedAction: 'login' | 'register' | null;
  refreshing: boolean;
  onRefresh: () => void;
  onLogout: () => void;
}

function getGreetingPrefix(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function formatFullDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Registro reciente';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'long',
    timeStyle: 'medium',
  }).format(date);
}

function formatCompactDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function summarizeUserAgent(ua: string | null): string {
  if (!ua) return 'Navegador web';
  if (ua.includes('Edg/')) return 'Microsoft Edge';
  if (ua.includes('Chrome/') && !ua.includes('Edg/')) return 'Google Chrome';
  if (ua.includes('Firefox/')) return 'Mozilla Firefox';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Apple Safari';
  return 'Cliente web';
}

export function PortalDashboard({
  user,
  currentLogin,
  recentLogins,
  totalLogins,
  justAuthenticatedAction,
  refreshing,
  onRefresh,
  onLogout,
}: PortalDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [showWelcomeNotice, setShowWelcomeNotice] = useState(Boolean(justAuthenticatedAction));
  const [searchTerm, setSearchTerm] = useState('');

  const greeting = useMemo(() => getGreetingPrefix(), []);
  const loginDateIso = currentLogin?.loggedInAt ?? recentLogins[0]?.loggedInAt ?? user.createdAt;

  const filteredLogins = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return recentLogins;
    return recentLogins.filter((entry) => {
      const formatted = formatCompactDateTime(entry.loggedInAt).toLowerCase();
      const browser = summarizeUserAgent(entry.userAgent).toLowerCase();
      const ip = (entry.ipAddress ?? '').toLowerCase();
      return formatted.includes(query) || browser.includes(query) || ip.includes(query);
    });
  }, [recentLogins, searchTerm]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Barra superior de 3 zonas */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <a
            href="#resumen"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Mi Portal
          </a>

          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
                activeTab === 'overview'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Resumen
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
                activeTab === 'history'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Historial de accesos
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 ${
                activeTab === 'account'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Mi cuenta
            </button>
          </nav>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <LogOut className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>

        {/* Navegación secundaria compacta para móvil */}
        <div className="md:hidden border-t border-slate-100 px-4 py-1.5 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Resumen
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
              activeTab === 'history'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Historial de accesos
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
              activeTab === 'account'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Mi cuenta
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Mensaje de confirmación tras iniciar sesión o crear cuenta */}
        {showWelcomeNotice && (
          <div
            role="status"
            className="flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 text-sm text-emerald-950"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                {justAuthenticatedAction === 'register' ? (
                  <>
                    ¡Cuenta creada con éxito, <strong>{user.name}</strong>! Tu primer ingreso quedó registrado el{' '}
                    <span className="font-mono tabular-nums">{formatCompactDateTime(loginDateIso)}</span>.
                  </>
                ) : (
                  <>
                    Bienvenido de nuevo, <strong>{user.name}</strong>. Acceso registrado correctamente el{' '}
                    <span className="font-mono tabular-nums">{formatCompactDateTime(loginDateIso)}</span>.
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowWelcomeNotice(false)}
              aria-label="Cerrar aviso"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-emerald-800 hover:bg-emerald-100 shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Encabezado de saludo privado */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              {greeting}, {user.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span>Sesión autenticada</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-xs sm:text-sm text-slate-700">
                {formatFullDateTime(loginDateIso)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{refreshing ? 'Actualizando...' : 'Actualizar datos'}</span>
          </button>
        </section>

        {/* Tira de métricas principales en contenedor único dividido por líneas finas */}
        <section
          aria-label="Resumen de acceso"
          className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
        >
          <div className="p-6 space-y-1.5">
            <p className="text-xs font-medium text-slate-500">Fecha de ingreso</p>
            <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-slate-900">
              {formatCompactDateTime(loginDateIso)}
            </p>
            <p className="text-xs text-slate-500">Última entrada registrada</p>
          </div>

          <div className="p-6 space-y-1.5">
            <p className="text-xs font-medium text-slate-500">Accesos registrados</p>
            <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-slate-900">
              {totalLogins}
            </p>
            <p className="text-xs text-slate-500">Inicios de sesión en tu cuenta</p>
          </div>

          <div className="p-6 space-y-1.5">
            <p className="text-xs font-medium text-slate-500">Miembro desde</p>
            <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-slate-900">
              {formatShortDate(user.createdAt)}
            </p>
            <p className="text-xs text-slate-500">Cuenta verificada</p>
          </div>
        </section>

        {/* Contenido principal por pestaña */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Tarjeta de información del usuario */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Información de tu cuenta
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Datos asociados a tu perfil autenticado.
                  </p>
                </div>
                <UserCheck className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
              </div>

              <dl className="divide-y divide-slate-100 text-sm">
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Nombre</dt>
                  <dd className="font-medium text-slate-900 text-right">{user.name}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Correo electrónico</dt>
                  <dd className="font-medium text-slate-900 text-right break-all">{user.email}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Ingreso actual</dt>
                  <dd className="font-mono tabular-nums text-xs sm:text-sm text-slate-900 text-right">
                    {formatCompactDateTime(loginDateIso)}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Identificador</dt>
                  <dd className="font-mono tabular-nums text-slate-700">#{user.id}</dd>
                </div>
              </dl>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
                <span>Acceso privado activo</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Ver historial completo
                </button>
              </div>
            </section>

            {/* Tabla resumida de últimos accesos */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    Accesos recientes
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Registro cronológico de tus entradas a Mi Portal.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
                  <Calendar className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span className="font-mono tabular-nums">Últimos {recentLogins.length}</span>
                </div>
              </div>

              <LoginHistoryTable logins={recentLogins.slice(0, 6)} />
            </section>
          </div>
        )}

        {activeTab === 'history' && (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Historial de accesos
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Consulta la fecha, navegador e IP de tus últimos ingresos registrados.
                </p>
              </div>

              <div className="relative w-full sm:w-72">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por fecha o navegador"
                  aria-label="Filtrar historial de accesos"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-blue-700 focus-visible:border-blue-700"
                />
              </div>
            </div>

            <LoginHistoryTable logins={filteredLogins} emptyQuery={searchTerm} />
          </section>
        )}

        {activeTab === 'account' && (
          <section className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Detalles de mi cuenta
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Información general y estado de tu sesión actual en Mi Portal.
              </p>
            </div>

            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-slate-500">Nombre completo</dt>
                <dd className="font-medium text-slate-900">{user.name}</dd>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-slate-500">Correo electrónico</dt>
                <dd className="font-medium text-slate-900 break-all">{user.email}</dd>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-slate-500">Fecha de registro</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {formatFullDateTime(user.createdAt)}
                </dd>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-slate-500">Último acceso registrado</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {formatFullDateTime(loginDateIso)}
                </dd>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <dt className="text-slate-500">Total de ingresos</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">{totalLogins}</dd>
              </div>
            </dl>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-500">
                Tu sesión se valida en el servidor mediante token firmado.
              </p>
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function LoginHistoryTable({
  logins,
  emptyQuery,
}: {
  logins: LoginRecord[];
  emptyQuery?: string;
}) {
  if (logins.length === 0) {
    return (
      <div className="p-10 text-center text-sm text-slate-500">
        {emptyQuery?.trim()
          ? 'No se encontraron accesos que coincidan con tu búsqueda.'
          : 'Aún no hay registros de acceso disponibles.'}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
            <th className="py-3 px-4 sm:px-6">Fecha y hora</th>
            <th className="py-3 px-4">Navegador</th>
            <th className="py-3 px-4 sm:px-6 text-right">Registro</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {logins.map((entry) => (
            <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
              <td className="py-3 px-4 sm:px-6 font-mono tabular-nums text-xs sm:text-sm text-slate-900 whitespace-nowrap">
                {formatCompactDateTime(entry.loggedInAt)}
              </td>
              <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                {summarizeUserAgent(entry.userAgent)}
              </td>
              <td className="py-3 px-4 sm:px-6 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                #{entry.id}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
