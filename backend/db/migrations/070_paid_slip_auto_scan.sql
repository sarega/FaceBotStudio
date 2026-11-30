CREATE TABLE IF NOT EXISTS paid_slip_scans (
  attempt_id TEXT PRIMARY KEY REFERENCES paid_proofs(attempt_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('queued','running','done','failed')),
  updated_ms BIGINT NOT NULL,
  lease_token TEXT,
  amount_minor BIGINT CHECK (amount_minor > 0),
  payer_name TEXT,
  transfer_ms BIGINT
);

CREATE INDEX IF NOT EXISTS idx_paid_slip_scan_work
  ON paid_slip_scans (status,updated_ms);
