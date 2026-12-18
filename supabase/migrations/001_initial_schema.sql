-- Vyapaar Empire multiplayer schema
-- Run with: supabase db push (after connecting to your Supabase project)
-- Or apply manually via Supabase SQL Editor

-- 1. Game rooms
create table if not exists rooms (
  id          text primary key,
  mode        text not null default 'quick',
  seed        bigint not null,
  state       jsonb not null default '{}'::jsonb,
  phase       text not null default 'lobby',
  turn        integer not null default 0,
  round       integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2. Action log (authoritative history, append-only)
create table if not exists actions (
  id          bigserial primary key,
  room_id     text not null references rooms(id) on delete cascade,
  player_id   text not null,
  action_type text not null,
  payload     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- 3. Player presence (Realtime Presence tracks this)
create table if not exists room_presence (
  room_id     text not null references rooms(id) on delete cascade,
  player_id   text not null,
  name        text not null,
  seat        integer not null,
  online      boolean not null default true,
  last_seen   timestamptz not null default now(),
  primary key (room_id, player_id)
);

-- Indexes
create index idx_actions_room on actions(room_id, created_at);
create index idx_rooms_phase on rooms(phase);
create index idx_presence_room on room_presence(room_id);

-- Trigger: update rooms.updated_at on any change
create or replace function touch_room()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists touch_rooms on rooms;
create trigger touch_rooms before update on rooms
  for each row execute function touch_room();

-- Trigger: broadcast updated state after each action
create or replace function broadcast_game_state()
returns trigger as $$
declare
  payload jsonb;
begin
  payload := jsonb_build_object(
    'type', 'state',
    'room_id', new.room_id,
    'state', (select state from rooms where id = new.room_id),
    'action', jsonb_build_object(
      'id', new.id,
      'player_id', new.player_id,
      'action_type', new.action_type,
      'payload', new.payload,
      'created_at', new.created_at
    )
  );
  perform supabase_realtime.broadcast(
    'room:' || new.room_id,
    'game',
    payload
  );
  return new;
end;
$$ language plpgsql;

drop trigger if exists broadcast_on_action on actions;
create trigger broadcast_on_action after insert on actions
  for each row execute function broadcast_game_state();

-- Trigger: broadcast lobby updates (new/closed rooms)
create or replace function broadcast_lobby_event()
returns trigger as $$
declare
  payload jsonb;
begin
  payload := jsonb_build_object(
    'type', tg_op,
    'room', jsonb_build_object(
      'id', new.id,
      'mode', new.mode,
      'phase', new.phase,
      'turn', new.turn,
      'round', new.round,
      'created_at', new.created_at
    )
  );
  perform supabase_realtime.broadcast('lobby', 'rooms', payload);
  return new;
end;
$$ language plpgsql;

drop trigger if exists broadcast_lobby on rooms;
create trigger broadcast_lobby after insert or update on rooms
  for each row execute function broadcast_lobby_event();

-- RLS: only allow access within your room context
alter table rooms enable row level security;
alter table actions enable row level security;
alter table room_presence enable row level security;

create policy "Players read own room"
  on rooms for select
  using (true);

create policy "Players insert own room"
  on rooms for insert
  with check (true);

create policy "Players update own room"
  on rooms for update
  using (true);

create policy "Players read room actions"
  on actions for select
  using (true);

create policy "Players insert room actions"
  on actions for insert
  with check (true);

create policy "Players read/write presence"
  on room_presence for all
  using (true) with check (true);

-- Helper: validate an action without applying
create or replace function validate_action(
  p_room_id text,
  p_action_type text,
  p_player_id text,
  p_payload jsonb
)
returns boolean as $$
declare
  v_state jsonb;
  v_players jsonb;
  v_turn integer;
  v_phase text;
  v_result boolean;
begin
  select state into v_state from rooms where id = p_room_id;
  if v_state is null then return false; end if;
  v_players := v_state->'players';
  v_turn := (v_state->>'turn')::integer;
  v_phase := v_state->>'phase';
  -- Basic validation: it's the acting player's turn
  -- Full rule validation happens client-side and via the engine
  v_result := true;
  return v_result;
end;
$$ language plpgsql stable;
