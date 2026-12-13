import express, { type NextFunction, type Request, type Response } from 'express';
import {
  buildSessionCookieHeader,
  hashPassword,
  isHttpsRequest,
  parseCookies,
  SESSION_COOKIE_NAME,
  signSessionToken,
  validateLoginInput,
  validateRegistrationInput,
  verifyCsrfProtection,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './auth.ts';
import {
  createUser,
  findUserByEmail,
  findUserById,
  getLoginStatsForUser,
  recordLogin,
} from './db.ts';

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

function getClientIp(req: Request): string | null {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return req.ip ? req.ip.slice(0, 64) : null;
}

function getUserAgent(req: Request): string | null {
  const ua = req.headers['user-agent'];
  return typeof ua === 'string' && ua.trim() ? ua.slice(0, 220) : null;
}

function requireSession(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';

  const token = cookieToken || bearerToken;
  if (!token) {
    res.status(401).json({ error: 'Tu sesión no es válida o ha expirado. Inicia sesión nuevamente.' });
    return;
  }

  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Tu sesión ha expirado. Inicia sesión nuevamente.' });
    return;
  }

  req.session = session;
  next();
}

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      if (!verifyCsrfProtection(req)) {
        res.status(403).json({ error: 'Solicitud no autorizada.' });
        return;
      }

      const validation = validateRegistrationInput(req.body ?? {});
      if (!validation.valid || !validation.data) {
        res.status(400).json({
          error: 'Revisa los datos ingresados antes de continuar.',
          fieldErrors: validation.errors,
        });
        return;
      }

      const { name, email, password } = validation.data;
      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({
          error: 'Ya existe una cuenta registrada con este correo electrónico.',
          fieldErrors: { email: 'Este correo ya está en uso. Prueba iniciar sesión.' },
        });
        return;
      }

      const passwordHash = await hashPassword(password);
      const user = await createUser({ name, email, passwordHash });

      const currentLogin = await recordLogin({
        userId: user.id,
        userEmail: user.email,
        userName: user.name,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
      });

      const stats = await getLoginStatsForUser(user, 10);
      const token = signSessionToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        loginId: currentLogin.id,
      });

      res.setHeader(
        'Set-Cookie',
        buildSessionCookieHeader({ value: token, isHttps: isHttpsRequest(req) }),
      );

      res.status(201).json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
        currentLogin,
        recentLogins: stats.recentLogins,
        totalLogins: stats.totalLogins,
      });
    } catch (error: unknown) {
      const pgCode = (error as { code?: string })?.code;
      if (pgCode === '23505') {
        res.status(409).json({
          error: 'Ya existe una cuenta registrada con este correo electrónico.',
          fieldErrors: { email: 'Este correo ya está en uso. Prueba iniciar sesión.' },
        });
        return;
      }
      console.error('Error en registro:', error);
      res.status(500).json({
        error: 'No pudimos completar el registro en este momento. Intenta de nuevo en unos segundos.',
      });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      if (!verifyCsrfProtection(req)) {
        res.status(403).json({ error: 'Solicitud no autorizada.' });
        return;
      }

      const validation = validateLoginInput(req.body ?? {});
      if (!validation.valid || !validation.data) {
        res.status(400).json({
          error: 'Revisa los datos ingresados antes de continuar.',
          fieldErrors: validation.errors,
        });
        return;
      }

      const { email, password } = validation.data;
      const user = await findUserByEmail(email);
      const passwordMatches = user ? await verifyPassword(password, user.passwordHash) : false;
      if (!user || !passwordMatches) {
        res.status(401).json({
          error: 'El correo o la contraseña son incorrectos. Verifica tus datos e inténtalo de nuevo.',
        });
        return;
      }

      const currentLogin = await recordLogin({
        userId: user.id,
        userEmail: user.email,
        userName: user.name,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
      });

      const stats = await getLoginStatsForUser(user, 10);
      const token = signSessionToken({
        userId: user.id,
        email: user.email,
        name: user.name,
        loginId: currentLogin.id,
      });

      res.setHeader(
        'Set-Cookie',
        buildSessionCookieHeader({ value: token, isHttps: isHttpsRequest(req) }),
      );

      res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
        currentLogin,
        recentLogins: stats.recentLogins,
        totalLogins: stats.totalLogins,
      });
    } catch (error) {
      console.error('Error en inicio de sesión:', error);
      res.status(500).json({
        error: 'Ocurrió un problema al verificar tus credenciales. Intenta nuevamente.',
      });
    }
  });

  app.get('/api/portal/me', requireSession, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const session = req.session!;
      const user = await findUserById(session.userId);
      if (!user) {
        res.setHeader(
          'Set-Cookie',
          buildSessionCookieHeader({ value: '', isHttps: isHttpsRequest(req), clear: true }),
        );
        res.status(401).json({ error: 'Tu cuenta ya no está disponible. Inicia sesión nuevamente.' });
        return;
      }

      const stats = await getLoginStatsForUser(user, 10);
      const currentLogin =
        stats.recentLogins.find((log) => log.id === session.loginId) ?? stats.recentLogins[0] ?? null;

      res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
        currentLogin,
        recentLogins: stats.recentLogins,
        totalLogins: stats.totalLogins,
      });
    } catch (error) {
      console.error('Error cargando sesión:', error);
      res.status(500).json({ error: 'No se pudo cargar tu información en este momento.' });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!verifyCsrfProtection(req)) {
      res.status(403).json({ error: 'Solicitud no autorizada.' });
      return;
    }

    res.setHeader(
      'Set-Cookie',
      buildSessionCookieHeader({ value: '', isHttps: isHttpsRequest(req), clear: true }),
    );
    res.json({ ok: true });
  });

  return app;
}
