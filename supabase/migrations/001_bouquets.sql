create table bouquets (
  id text primary key, sender_id text not null, recipe jsonb not null,
  seed bigint not null check(seed between 0 and 4294967295),
  fingerprint text not null unique,
  status text not null default 'draft' check(status in ('draft','ready','shared')),
  created_at timestamptz not null default now()
);
create table cards (
  bouquet_id text primary key references bouquets on delete cascade,
  to_name text not null, from_name text not null, message text not null check(length(message)<=280),
  theme text not null check(theme in ('hand','serif','sans'))
);
create table photos (
  id uuid primary key default gen_random_uuid(),
  bouquet_id text not null references bouquets on delete cascade,
  slot text not null check(slot in ('tag','wrap')), storage_path text not null,
  consent_at timestamptz not null default now(), unique(bouquet_id,slot)
);
create table assets (
  bouquet_id text references bouquets on delete cascade,
  kind text check(kind in ('sticker_webp','static_webp','og_png')),
  storage_path text not null, bytes integer not null, primary key(bouquet_id,kind)
);
create table share_events (
  bouquet_id text not null references bouquets on delete cascade,
  channel text not null check(channel in ('native','whatsapp','sms','copy')),
  created_at timestamptz not null default now()
);
create table orders (
  id text primary key, user_id text not null, sku text not null default 'single',
  amount_minor integer not null, currency text not null default 'USD', provider text not null,
  status text not null check(status in ('pending','paid','fulfilled')), provider_ref text not null unique
);
create table credits (user_id text primary key, balance integer not null default 0 check(balance>=0));
alter table bouquets enable row level security;
alter table cards enable row level security;
alter table photos enable row level security;
alter table assets enable row level security;
alter table share_events enable row level security;
alter table orders enable row level security;
alter table credits enable row level security;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('bouquets','bouquets',false,4000000,array['image/webp','image/jpeg','image/png']);

create function save_gift(bid text, owner_id text, design jsonb, digest text, note jsonb)
returns boolean language plpgsql security invoker set search_path=public as $$
begin
  if not exists(select from orders where id=bid and user_id=owner_id and status='paid')
    then raise exception 'Order not paid'; end if;
  insert into bouquets(id,sender_id,recipe,seed,fingerprint)
    values(bid,owner_id,design,(design->>'seed')::bigint,digest)
    on conflict(fingerprint) do nothing;
  if not found then return false; end if;
  insert into cards values(bid,note->>'to',note->>'from',note->>'message',note->>'theme');
  return true;
end $$;

create function finish_gift(bid text, files jsonb)
returns void language plpgsql security invoker set search_path=public as $$
begin
  update orders set status='fulfilled' where id=bid and status='paid';
  if not found then raise exception 'Not paid'; end if;
  insert into assets select bid, f->>'kind', f->>'storage_path', (f->>'bytes')::integer
    from jsonb_array_elements(files) f;
  update bouquets set status='ready' where id=bid;
end $$;
revoke execute on function save_gift(text,text,jsonb,text,jsonb), finish_gift(text,jsonb) from public,anon,authenticated;
grant execute on function save_gift(text,text,jsonb,text,jsonb), finish_gift(text,jsonb) to service_role;
