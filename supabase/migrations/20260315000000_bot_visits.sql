-- bot_visits: records each visit by a known AI crawler to a user's domain.
-- bot_name is the normalised canonical name (e.g. "GPTBot"), not the raw UA.
-- Raw UA is stored in user_agent for audit purposes only.

CREATE TABLE IF NOT EXISTS bot_visits (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  domain_id   uuid        NOT NULL REFERENCES domains(id) ON DELETE CASCADE,
  bot_name    text        NOT NULL,
  visited_at  timestamptz NOT NULL DEFAULT now(),
  path        text,
  user_agent  text
);

-- Primary query: latest visit per bot for a domain (dashboard load)
CREATE INDEX bot_visits_domain_bot_time_idx
  ON bot_visits (domain_id, bot_name, visited_at DESC);

-- Secondary: future retention/pruning job (90-day TTL, not implemented in v1)
CREATE INDEX bot_visits_visited_at_idx
  ON bot_visits (visited_at);

-- RLS: users can only read bot_visits for domains they own.
-- The ingest endpoint uses service-role and bypasses this policy.
ALTER TABLE bot_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users can read own domain bot visits"
  ON bot_visits FOR SELECT
  USING (
    domain_id IN (
      SELECT id FROM domains WHERE user_id = auth.uid()
    )
  );
