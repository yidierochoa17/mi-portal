-- Esquema PostgreSQL para Mi Portal en Neon

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  correo TEXT NOT NULL UNIQUE,
  contrasena_hash TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inicios_sesion (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  fecha_hora TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_origen TEXT,
  navegador TEXT
);

CREATE INDEX IF NOT EXISTS idx_inicios_sesion_usuario_fecha
  ON inicios_sesion (usuario_id, fecha_hora DESC);
