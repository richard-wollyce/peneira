-- Pesquisa direcionada: pedidos pagos por Pix e rodadas privadas.
ALTER TABLE runs ADD COLUMN tipo TEXT NOT NULL DEFAULT 'diaria';
ALTER TABLE runs ADD COLUMN token TEXT;
ALTER TABLE runs ADD COLUMN trava TEXT;
CREATE TABLE IF NOT EXISTS pedidos (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  foco TEXT NOT NULL,
  email TEXT,
  status TEXT NOT NULL,           -- aguardando | pago | expirado | cortesia
  valor REAL NOT NULL,
  mp_id TEXT,
  run_id TEXT,
  criado TEXT NOT NULL,
  pago_em TEXT,
  aviso_confirmacao TEXT,
  aviso_resultado TEXT
);
CREATE INDEX IF NOT EXISTS pedidos_status ON pedidos (status);
