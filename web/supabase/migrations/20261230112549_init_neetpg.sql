-- NEET PG Priorities: initial schema.
-- Content tables are readable only by the server (service_role). Signed-in
-- users can reach their own rows in the user tables, and nothing else.

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- Questions
-- ---------------------------------------------------------------------------
create table public.questions (
  qid text primary key,
  question_number text,
  year int,
  exam text,
  shift text,
  source text,
  subject text,
  subject_clean text,
  topic text,
  topic_clean text,
  topics text[] not null default '{}',
  secondary_subjects text[] not null default '{}',
  subtopic text,
  concept text,
  ask_type text,
  label_source text,
  question_text text not null default '',
  option_1 text,
  option_2 text,
  option_3 text,
  option_4 text,
  answer_key text,
  answer_note text,
  has_image_ref boolean not null default false,
  images text[] not null default '{}',
  image_status text,
  -- Half precision keeps vectors and their index inside the free tier.
  embedding extensions.halfvec(1536),
  -- Same wording, ignoring case and punctuation; used to collapse repeats.
  stem_key text generated always as (
    md5(regexp_replace(lower(question_text), '[^a-z0-9]+', '', 'g'))
  ) stored,
  search_tsv tsvector generated always as (
    setweight(to_tsvector('english'::regconfig,
      coalesce(topic_clean, '') || ' ' || coalesce(concept, '') || ' ' || coalesce(subject_clean, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, question_text), 'B') ||
    setweight(to_tsvector('english'::regconfig,
      coalesce(option_1, '') || ' ' || coalesce(option_2, '') || ' ' ||
      coalesce(option_3, '') || ' ' || coalesce(option_4, '')), 'C')
  ) stored,
  created_at timestamptz not null default now()
);

create index questions_subject_clean_idx on public.questions (subject_clean);
create index questions_topic_clean_idx on public.questions (topic_clean);
create index questions_year_idx on public.questions (year);
create index questions_search_tsv_idx on public.questions using gin (search_tsv);
create index questions_embedding_idx on public.questions
  using hnsw (embedding extensions.halfvec_cosine_ops);

-- How many questions contain each word, so rare words count for more.
create materialized view public.search_terms as
  select word, ndoc from ts_stat('select search_tsv from public.questions');
create unique index search_terms_word_idx on public.search_terms (word);

create function public.refresh_search_terms()
returns void
language sql
security definer
set search_path = ''
as $$ refresh materialized view public.search_terms; $$;

-- ---------------------------------------------------------------------------
-- Statistics and packs
-- ---------------------------------------------------------------------------
create table public.topic_stats (
  topic text not null,
  primary_subject text not null,
  question_count int,
  years_seen int,
  year_list text,
  recurrence float,
  recent_count int,
  years_since_last int,
  due_for_return boolean,
  importance_score float,
  priority_band text,
  primary key (topic, primary_subject)
);

create table public.topic_overlaps (
  id bigint generated always as identity primary key,
  item_a text not null,
  item_b text not null,
  co_occurrence int not null,
  unique (item_a, item_b)
);

create table public.topic_drift (
  topic text primary key,
  recent_count float,
  older_count float,
  recent_share float,
  older_share float,
  delta_share float
);

create table public.ask_type_stats (
  id bigint generated always as identity primary key,
  subject text not null,
  ask_type text not null,
  count int not null,
  unique (subject, ask_type)
);

create table public.priority_snapshots (
  id bigint generated always as identity primary key,
  as_of_date date not null unique default current_date,
  disclaimer text,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table public.subject_packs (
  subject_slug text primary key,
  subject_name text not null,
  markdown text not null,
  question_count int,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.saved_topics (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  topic text not null,
  primary_subject text not null,
  created_at timestamptz not null default now(),
  unique (user_id, topic, primary_subject)
);

create table public.pack_downloads (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_slug text not null,
  created_at timestamptz not null default now()
);
create index pack_downloads_user_idx on public.pack_downloads (user_id);

create table public.explore_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  qid text,
  query_text text,
  result_count int,
  created_at timestamptz not null default now()
);
create index explore_events_user_idx on public.explore_events (user_id);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- AI limits: a daily count per user and a daily spend for the whole site.
-- Days follow India time. The limits themselves are passed in by the server.
-- ---------------------------------------------------------------------------
create table public.ai_usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null,
  requests int not null default 0,
  primary key (user_id, day, kind)
);

create table public.ai_spend_daily (
  day date primary key,
  spent_usd numeric(12, 6) not null default 0
);

-- Call before an AI request. Returns 'ok', 'user_limit' or 'daily_budget'.
create function public.ai_reserve(
  p_user_id uuid,
  p_kind text,
  p_user_limit int,
  p_estimate_usd numeric,
  p_daily_budget_usd numeric
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Asia/Kolkata')::date;
  v_spent numeric;
  v_requests int;
begin
  insert into public.ai_spend_daily (day) values (v_day) on conflict do nothing;
  -- The row lock makes concurrent requests queue, so the cap cannot be raced.
  select spent_usd into v_spent
    from public.ai_spend_daily where day = v_day for update;
  if v_spent + p_estimate_usd > p_daily_budget_usd then
    return 'daily_budget';
  end if;

  insert into public.ai_usage_daily as u (user_id, day, kind)
    values (p_user_id, v_day, p_kind) on conflict do nothing;
  update public.ai_usage_daily
    set requests = requests + 1
    where user_id = p_user_id and day = v_day and kind = p_kind
      and requests < p_user_limit
    returning requests into v_requests;
  if v_requests is null then
    return 'user_limit';
  end if;

  update public.ai_spend_daily
    set spent_usd = spent_usd + p_estimate_usd where day = v_day;
  return 'ok';
end;
$$;

-- Call after the request to replace the estimate with the real cost.
create function public.ai_settle(p_estimate_usd numeric, p_actual_usd numeric)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_spend_daily as s (day, spent_usd)
  values ((now() at time zone 'Asia/Kolkata')::date, greatest(p_actual_usd, 0))
  on conflict (day) do update
    set spent_usd = greatest(s.spent_usd + p_actual_usd - p_estimate_usd, 0);
$$;

-- ---------------------------------------------------------------------------
-- Hybrid search: vector similarity and keywords, merged by rank.
-- Pass source_qid to find questions like an existing one (its stored vector
-- and text are used), or query_text with query_embedding for a typed query.
-- ---------------------------------------------------------------------------
create function public.match_questions_hybrid(
  query_text text default null,
  query_embedding extensions.halfvec(1536) default null,
  source_qid text default null,
  match_count int default 10,
  filter_subject text default null,
  year_min int default null,
  year_max int default null,
  rrf_k int default 60,
  candidate_n int default 60
)
returns table (
  qid text,
  year int,
  exam text,
  subject_clean text,
  topic_clean text,
  concept text,
  ask_type text,
  question_text text,
  option_1 text,
  option_2 text,
  option_3 text,
  option_4 text,
  answer_key text,
  has_image_ref boolean,
  images text[],
  topics text[],
  rrf_score float,
  dense_rank int,
  sparse_rank int,
  same_topic boolean
)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_embedding extensions.halfvec(1536) := query_embedding;
  v_tsv tsvector := to_tsvector('english'::regconfig, coalesce(query_text, ''));
  v_topic text;
  v_stem text;
  v_year int;
  v_total float;
  v_terms text[];
  v_weights float[];
  v_query tsquery;
begin
  if source_qid is not null then
    select coalesce(v_embedding, s.embedding),
           case when coalesce(query_text, '') = '' then s.search_tsv else v_tsv end,
           s.topic_clean, s.stem_key, s.year
      into v_embedding, v_tsv, v_topic, v_stem, v_year
      from public.questions s where s.qid = source_qid;
  end if;

  -- Match any of the 16 rarest words, not all words.
  select greatest(count(*), 1) into v_total from public.questions;
  select array_agg(t.word), array_agg(ln(1 + v_total / t.ndoc))
    into v_terms, v_weights
    from (
      select st.word, st.ndoc
      from unnest(tsvector_to_array(v_tsv)) as w(word)
      join public.search_terms st on st.word = w.word
      order by st.ndoc
      limit 16
    ) t;
  select string_agg(quote_literal(w.word), ' | ')::tsquery
    into v_query from unnest(v_terms) as w(word);

  -- Keep scanning the vector index when filters remove candidates.
  perform set_config('hnsw.iterative_scan', 'strict_order', true);
  perform set_config('hnsw.ef_search', '100', true);

  return query
  with dense as (
    select d.qid, row_number() over (order by d.distance) as rnk
    from (
      select q.qid, q.embedding operator(extensions.<=>) v_embedding as distance
      from public.questions q
      where v_embedding is not null
        and q.embedding is not null
        and (source_qid is null or q.qid <> source_qid)
        and (filter_subject is null or q.subject_clean = filter_subject)
        and (year_min is null or q.year >= year_min)
        and (year_max is null or q.year <= year_max)
      order by q.embedding operator(extensions.<=>) v_embedding
      limit greatest(candidate_n, match_count)
    ) d
  ),
  sparse as (
    select k.qid, row_number() over (order by k.score desc, k.qid) as rnk
    from (
      select q.qid,
        (select sum(t.weight)
           from unnest(v_terms, v_weights) as t(word, weight)
           where q.search_tsv @@ quote_literal(t.word)::tsquery) as score
      from public.questions q
      where q.search_tsv @@ v_query
        and (source_qid is null or q.qid <> source_qid)
        and (filter_subject is null or q.subject_clean = filter_subject)
        and (year_min is null or q.year >= year_min)
        and (year_max is null or q.year <= year_max)
      order by score desc, q.qid
      limit greatest(candidate_n, match_count)
    ) k
  ),
  fused as (
    select coalesce(d.qid, s.qid) as qid,
      coalesce(1.0 / (rrf_k + d.rnk), 0) + coalesce(1.0 / (rrf_k + s.rnk), 0) as score,
      d.rnk as dense_rnk,
      s.rnk as sparse_rnk
    from dense d
    full outer join sparse s on d.qid = s.qid
  ),
  -- One row per wording. A repeat from another year is kept, since that is
  -- useful to a student; a copy from the same year is not.
  deduped as (
    select distinct on (q.stem_key) f.*
    from fused f
    join public.questions q on q.qid = f.qid
    where v_stem is null
      or q.stem_key <> v_stem
      or q.year is distinct from v_year
    order by q.stem_key, f.score desc, f.qid
  )
  select q.qid, q.year, q.exam, q.subject_clean, q.topic_clean, q.concept,
    q.ask_type, q.question_text, q.option_1, q.option_2, q.option_3, q.option_4,
    q.answer_key, q.has_image_ref, q.images, q.topics,
    f.score::float, f.dense_rnk::int, f.sparse_rnk::int,
    coalesce(q.topic_clean = v_topic, false)
  from deduped f
  join public.questions q on q.qid = f.qid
  order by f.score desc, q.qid
  limit match_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Access. Row level security is on everywhere; tables with no policy are
-- closed to every role except service_role, which bypasses it.
-- ---------------------------------------------------------------------------
alter table public.questions enable row level security;
alter table public.topic_stats enable row level security;
alter table public.topic_overlaps enable row level security;
alter table public.topic_drift enable row level security;
alter table public.ask_type_stats enable row level security;
alter table public.priority_snapshots enable row level security;
alter table public.subject_packs enable row level security;
alter table public.profiles enable row level security;
alter table public.saved_topics enable row level security;
alter table public.pack_downloads enable row level security;
alter table public.explore_events enable row level security;
alter table public.ai_usage_daily enable row level security;
alter table public.ai_spend_daily enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.saved_topics to authenticated;
grant select, insert on public.pack_downloads to authenticated;
grant select on public.explore_events to authenticated;
grant select on public.ai_usage_daily to authenticated;

create policy "Users read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Users update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Users manage own saved topics" on public.saved_topics
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users read own downloads" on public.pack_downloads
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add own downloads" on public.pack_downloads
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users read own searches" on public.explore_events
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read own AI usage" on public.ai_usage_daily
  for select to authenticated using ((select auth.uid()) = user_id);
