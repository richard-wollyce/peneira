CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  data_dia TEXT NOT NULL,
  status TEXT NOT NULL,
  etapa TEXT NOT NULL,
  motor TEXT NOT NULL,
  data TEXT NOT NULL,
  atualizado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS runs_dia ON runs (data_dia);
