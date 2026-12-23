CREATE TABLE users (
  id            text PRIMARY KEY,
  name          text NOT NULL CHECK (name <> ''),
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('participant', 'organizer')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE events (
  id           text PRIMARY KEY,
  organizer_id text NOT NULL REFERENCES users,
  name         text NOT NULL CHECK (name <> ''),
  starts_at    timestamptz NOT NULL,
  venue        text NOT NULL CHECK (venue <> ''),
  capacity     integer NOT NULL CHECK (capacity >= 1),
  price_cents  integer NOT NULL CHECK (price_cents > 0),
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_organizer_idx ON events (organizer_id, starts_at);

CREATE TABLE tickets (
  id            text PRIMARY KEY,
  code          text NOT NULL UNIQUE,
  event_id      text NOT NULL REFERENCES events,
  -- Nulo nas compras pela API, que não ficam vinculadas a contas.
  buyer_id      text REFERENCES users,
  buyer_email   text NOT NULL,
  price_cents   integer NOT NULL CHECK (price_cents > 0),
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  checked_in_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- Só um ingresso que chegou a confirmado pode ter check-in.
  CHECK (checked_in_at IS NULL OR status IN ('confirmed', 'refunded'))
);
CREATE INDEX tickets_event_idx ON tickets (event_id, status);
CREATE INDEX tickets_buyer_idx ON tickets (buyer_id);

CREATE TABLE gateway_responses (
  ticket_id    text PRIMARY KEY REFERENCES tickets,
  outcome      text NOT NULL CHECK (outcome IN ('approved', 'declined')),
  respond_at   timestamptz NOT NULL,
  processed_at timestamptz
);
CREATE INDEX gateway_responses_due_idx ON gateway_responses (respond_at) WHERE processed_at IS NULL;
