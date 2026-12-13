import { neon } from '@neondatabase/serverless';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface PortalUser {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface LoginRecord {
  id: number;
  userId: number;
  userEmail: string;
  userName: string;
  ipAddress: string | null;
  userAgent: string | null;
  loggedInAt: string;
}

interface LocalStoreData {
  nextUserId: number;
  nextLoginId: number;
  users: PortalUser[];
  loginLogs: LoginRecord[];
}

const LOCAL_DATA_DIR = path.resolve(process.cwd(), 'data');
const LOCAL_DATA_FILE = path.join(LOCAL_DATA_DIR, 'portal-local.json');

let schemaReadyPromise: Promise<void> | null = null;
let memoryFallback: LocalStoreData = {
  nextUserId: 1,
  nextLoginId: 1,
  users: [],
  loginLogs: [],
};

function getDatabaseUrl(): string | null {
  let raw = process.env.DATABASE_URL?.trim();
  if (!raw || raw === 'YOUR_NEON_DATABASE_URL') {
    return null;
  }
  if (raw.startsWith('psql ')) {
    raw = raw.slice('psql '.length).trim();
  }
  if (
    (raw.startsWith("'") && raw.endsWith("'")) ||
    (raw.startsWith('"') && raw.endsWith('"'))
  ) {
    raw = raw.slice(1, -1).trim();
  }
  if (!raw.startsWith('postgres://') && !raw.startsWith('postgresql://')) {
    return null;
  }
  return raw;
}

function getSqlClient() {
  const url = getDatabaseUrl();
  if (!url) {
    return null;
  }
  return neon(url);
}

async function ensureNeonSchema(): Promise<void> {
  const sql = getSqlClient();
  if (!sql) return;

  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS usuarios (
          id SERIAL PRIMARY KEY,
          nombre TEXT NOT NULL,
          correo TEXT NOT NULL UNIQUE,
          contrasena_hash TEXT NOT NULL,
          creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS inicios_sesion (
          id SERIAL PRIMARY KEY,
          usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
          fecha_hora TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          ip_origen TEXT,
          navegador TEXT
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_inicios_sesion_usuario_fecha
        ON inicios_sesion (usuario_id, fecha_hora DESC)
      `;
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }

  return schemaReadyPromise;
}

async function readLocalStore(): Promise<LocalStoreData> {
  try {
    const raw = await fs.readFile(LOCAL_DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as LocalStoreData;
    memoryFallback = parsed;
    return parsed;
  } catch {
    return memoryFallback;
  }
}

async function writeLocalStore(data: LocalStoreData): Promise<void> {
  memoryFallback = data;
  try {
    await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
    await fs.writeFile(LOCAL_DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // Si el sistema de archivos es de solo lectura, conserva los datos en memoria
  }
}

export async function findUserByEmail(email: string): Promise<PortalUser | null> {
  const sql = getSqlClient();
  if (sql) {
    await ensureNeonSchema();
    const rows = await sql`
      SELECT id, nombre, correo, contrasena_hash, creado_en
      FROM usuarios
      WHERE correo = ${email}
      LIMIT 1
    `;
    const row = rows[0] as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: Number(row.id),
      name: String(row.nombre),
      email: String(row.correo),
      passwordHash: String(row.contrasena_hash),
      createdAt: new Date(String(row.creado_en)).toISOString(),
    };
  }

  const store = await readLocalStore();
  return store.users.find((u) => u.email === email) ?? null;
}

export async function findUserById(userId: number): Promise<PortalUser | null> {
  const sql = getSqlClient();
  if (sql) {
    await ensureNeonSchema();
    const rows = await sql`
      SELECT id, nombre, correo, contrasena_hash, creado_en
      FROM usuarios
      WHERE id = ${userId}
      LIMIT 1
    `;
    const row = rows[0] as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: Number(row.id),
      name: String(row.nombre),
      email: String(row.correo),
      passwordHash: String(row.contrasena_hash),
      createdAt: new Date(String(row.creado_en)).toISOString(),
    };
  }

  const store = await readLocalStore();
  return store.users.find((u) => u.id === userId) ?? null;
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<PortalUser> {
  const sql = getSqlClient();
  if (sql) {
    await ensureNeonSchema();
    const rows = await sql`
      INSERT INTO usuarios (nombre, correo, contrasena_hash)
      VALUES (${input.name}, ${input.email}, ${input.passwordHash})
      RETURNING id, nombre, correo, contrasena_hash, creado_en
    `;
    const row = rows[0] as Record<string, unknown>;
    return {
      id: Number(row.id),
      name: String(row.nombre),
      email: String(row.correo),
      passwordHash: String(row.contrasena_hash),
      createdAt: new Date(String(row.creado_en)).toISOString(),
    };
  }

  const store = await readLocalStore();
  const existing = store.users.find((u) => u.email === input.email);
  if (existing) {
    const err = new Error('Unique violation');
    (err as Error & { code?: string }).code = '23505';
    throw err;
  }

  const user: PortalUser = {
    id: store.nextUserId++,
    name: input.name,
    email: input.email,
    passwordHash: input.passwordHash,
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  await writeLocalStore(store);
  return user;
}

export async function recordLogin(input: {
  userId: number;
  userEmail: string;
  userName: string;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<LoginRecord> {
  const sql = getSqlClient();
  if (sql) {
    await ensureNeonSchema();
    const rows = await sql`
      INSERT INTO inicios_sesion (usuario_id, fecha_hora, ip_origen, navegador)
      VALUES (${input.userId}, NOW(), ${input.ipAddress}, ${input.userAgent})
      RETURNING id, usuario_id, fecha_hora, ip_origen, navegador
    `;
    const row = rows[0] as Record<string, unknown>;
    return {
      id: Number(row.id),
      userId: Number(row.usuario_id),
      userEmail: input.userEmail,
      userName: input.userName,
      ipAddress: row.ip_origen ? String(row.ip_origen) : null,
      userAgent: row.navegador ? String(row.navegador) : null,
      loggedInAt: new Date(String(row.fecha_hora)).toISOString(),
    };
  }

  const store = await readLocalStore();
  const record: LoginRecord = {
    id: store.nextLoginId++,
    userId: input.userId,
    userEmail: input.userEmail,
    userName: input.userName,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    loggedInAt: new Date().toISOString(),
  };
  store.loginLogs.unshift(record);
  await writeLocalStore(store);
  return record;
}

export async function getLoginStatsForUser(
  user: PortalUser,
  limit = 10,
): Promise<{ recentLogins: LoginRecord[]; totalLogins: number }> {
  const sql = getSqlClient();
  if (sql) {
    await ensureNeonSchema();
    const [logsRows, countRows] = await Promise.all([
      sql`
        SELECT id, usuario_id, fecha_hora, ip_origen, navegador
        FROM inicios_sesion
        WHERE usuario_id = ${user.id}
        ORDER BY fecha_hora DESC
        LIMIT ${limit}
      `,
      sql`
        SELECT COUNT(*)::int AS total
        FROM inicios_sesion
        WHERE usuario_id = ${user.id}
      `,
    ]);

    const recentLogins = (logsRows as Array<Record<string, unknown>>).map((row) => ({
      id: Number(row.id),
      userId: Number(row.usuario_id),
      userEmail: user.email,
      userName: user.name,
      ipAddress: row.ip_origen ? String(row.ip_origen) : null,
      userAgent: row.navegador ? String(row.navegador) : null,
      loggedInAt: new Date(String(row.fecha_hora)).toISOString(),
    }));
    const totalLogins = Number(
      (countRows[0] as Record<string, unknown> | undefined)?.total ?? recentLogins.length,
    );

    return { recentLogins, totalLogins };
  }

  const store = await readLocalStore();
  const userLogs = store.loginLogs
    .filter((log) => log.userId === user.id)
    .sort((a, b) => new Date(b.loggedInAt).getTime() - new Date(a.loggedInAt).getTime());

  return {
    recentLogins: userLogs.slice(0, limit),
    totalLogins: userLogs.length,
  };
}
