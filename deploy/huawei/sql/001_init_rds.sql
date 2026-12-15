-- ============================================================================
-- 智能无碍行 · 华为云 RDS (PostgreSQL 14+) 数据库初始化脚本
-- 适用于华为 ICT 大赛创新赛（赛题1 CodeArts + RDS/Redis & 赛题2 AgentArts）
-- ============================================================================

CREATE TABLE IF NOT EXISTS travel_rules (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  title TEXT NOT NULL,
  authority TEXT NOT NULL,
  source_url TEXT NOT NULL,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  body_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_travel_rules_mode ON travel_rules (mode);

CREATE TABLE IF NOT EXISTS verified_facilities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  door_width_cm INTEGER,
  has_ramp BOOLEAN,
  has_elevator BOOLEAN,
  has_accessible_toilet BOOLEAN,
  source_label TEXT NOT NULL DEFAULT 'user-verified',
  notes TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verified_facilities_geo ON verified_facilities (lat, lng);

CREATE TABLE IF NOT EXISTS agent_audit_runs (
  run_id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL,
  engine TEXT NOT NULL,
  disability_summary TEXT NOT NULL DEFAULT '',
  mcp_calls_count INTEGER NOT NULL DEFAULT 0,
  verifier_blocked_count INTEGER NOT NULL DEFAULT 0,
  completeness_ratio TEXT NOT NULL DEFAULT '',
  duration_ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_audit_runs_created ON agent_audit_runs (created_at DESC);

CREATE TABLE IF NOT EXISTS help_session_audit (
  session_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active',
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
