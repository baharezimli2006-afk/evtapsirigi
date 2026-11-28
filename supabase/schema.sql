-- ============================================================================
-- EduTrack — Supabase PostgreSQL Schema, Triggers, Secure RPCs & RLS Policies
-- Bu faylı Supabase Dashboard -> SQL Editor bölməsində icra edin.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  avatar_url text,
  role text not null default 'STUDENT' check (role in ('TEACHER', 'STUDENT', 'PARENT')),
  role_selected boolean not null default false,
  subject text,
  grade_level text,
  student_link_code text unique,
  linked_student_id uuid references public.profiles(id) on delete set null,
  linked_student_name text,
  notifications_enabled boolean not null default true,
  dark_mode_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_profiles_email_unique on public.profiles (lower(email));

-- ----------------------------------------------------------------------------
-- 2. TEACHER INVITE CODES (Yalnız server tərəfli SECURITY DEFINER RPC görür)
-- ----------------------------------------------------------------------------
create table if not exists public.teacher_invite_codes (
  code text primary key,
  label text,
  active boolean not null default true,
  max_uses integer,
  uses_count integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.teacher_invite_codes (code, label, active)
values ('EDU-2026', 'Məktəb Müəllim Təsdiq Kodu', true)
on conflict (code) do nothing;

-- ----------------------------------------------------------------------------
-- 3. STUDENT LINKS (Valideyn-Şagird əlaqələndirmə reyestri)
-- ----------------------------------------------------------------------------
create table if not exists public.student_links (
  link_code text primary key,
  student_id uuid unique not null references public.profiles(id) on delete cascade,
  student_name text not null,
  grade_level text not null default '',
  parent_ids uuid[] not null default '{}',
  class_ids text[] not null default '{}',
  submission_ids text[] not null default '{}',
  attempt_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. CLASSROOMS
-- ----------------------------------------------------------------------------
create table if not exists public.classrooms (
  id text primary key,
  name text not null,
  grade_level text not null,
  subject text not null,
  join_code text unique not null,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  teacher_name text not null,
  lesson_count integer not null default 0,
  student_ids uuid[] not null default '{}',
  parent_ids uuid[] not null default '{}',
  member_uids uuid[] not null default '{}',
  student_names jsonb not null default '{}'::jsonb,
  assignment_ids text[] not null default '{}',
  quiz_ids text[] not null default '{}',
  lesson_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_classrooms_member_uids on public.classrooms using gin (member_uids);
create index if not exists idx_classrooms_teacher_id on public.classrooms (teacher_id);

-- ----------------------------------------------------------------------------
-- 4B. CLASSROOM JOIN REQUESTS (Şagird 5 simvollu kodla istək göndərir, müəllim təsdiqləyir)
-- ----------------------------------------------------------------------------
create table if not exists public.classroom_join_requests (
  id text primary key,
  class_id text not null references public.classrooms(id) on delete cascade,
  class_name text not null,
  subject text not null,
  grade_level text not null,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  student_name text not null,
  student_email text not null default '',
  student_grade_level text not null default '',
  student_link_code text,
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  created_at_millis bigint not null,
  responded_at_millis bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, student_id)
);

create index if not exists idx_join_requests_teacher_status on public.classroom_join_requests (teacher_id, status);
create index if not exists idx_join_requests_student_id on public.classroom_join_requests (student_id);

-- ----------------------------------------------------------------------------
-- 5. LESSONS (5 dərs dövrü)
-- ----------------------------------------------------------------------------
create table if not exists public.lessons (
  id text primary key,
  class_id text not null references public.classrooms(id) on delete cascade,
  class_name text not null,
  subject text not null,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  lesson_number integer not null check (lesson_number >= 1),
  title text not null,
  topic text not null,
  notes text not null default '',
  member_uids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lessons_member_uids on public.lessons using gin (member_uids);

-- ----------------------------------------------------------------------------
-- 6. ASSIGNMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.assignments (
  id text primary key,
  title text not null,
  subject text not null,
  class_id text not null references public.classrooms(id) on delete cascade,
  class_name text not null,
  topic text not null,
  description text not null,
  assignment_type text not null check (assignment_type in ('WRITTEN', 'RESEARCH', 'PROJECT', 'PRESENTATION', 'PRACTICAL')),
  due_at_millis bigint not null,
  max_score integer not null check (max_score between 1 and 1000),
  rubric text not null default '',
  allow_late_submission boolean not null default true,
  attachment_name text,
  attachment_summary text,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  teacher_name text not null,
  member_uids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assignments_member_uids on public.assignments using gin (member_uids);

-- ----------------------------------------------------------------------------
-- 7. SUBMISSIONS
-- ----------------------------------------------------------------------------
create table if not exists public.submissions (
  id text primary key,
  assignment_id text not null references public.assignments(id) on delete cascade,
  assignment_title text not null,
  subject text not null,
  class_id text not null references public.classrooms(id) on delete cascade,
  class_name text not null,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  student_name text not null,
  parent_ids uuid[] not null default '{}',
  text_answer text not null default '',
  attachment_name text,
  attachment_mime_type text,
  attachment_size_bytes integer,
  attachment_preview text,
  status text not null default 'SUBMITTED' check (status in ('SUBMITTED', 'GRADED', 'RETURNED', 'RESUBMITTED')),
  late boolean not null default false,
  score integer,
  max_score integer not null check (max_score between 1 and 1000),
  feedback text,
  revision_history jsonb not null default '[]'::jsonb,
  submitted_at_millis bigint not null,
  graded_at_millis bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_submissions_student_id on public.submissions (student_id);
create index if not exists idx_submissions_teacher_id on public.submissions (teacher_id);
create index if not exists idx_submissions_parent_ids on public.submissions using gin (parent_ids);

-- ----------------------------------------------------------------------------
-- 8. QUIZZES & PROTECTED QUIZ KEYS & QUIZ ATTEMPTS
-- ----------------------------------------------------------------------------
create table if not exists public.quizzes (
  id text primary key,
  title text not null,
  subject text not null,
  class_id text not null references public.classrooms(id) on delete cascade,
  class_name text not null,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  teacher_name text not null,
  lesson_range text not null,
  time_limit_minutes integer not null check (time_limit_minutes between 1 and 180),
  max_score integer not null check (max_score between 1 and 1000),
  start_at_millis bigint not null,
  end_at_millis bigint not null,
  show_results_mode text not null check (show_results_mode in ('IMMEDIATE', 'AFTER_CLOSE')),
  published boolean not null default true,
  questions jsonb not null default '[]'::jsonb,
  member_uids uuid[] not null default '{}',
  allowed_retry_student_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_quizzes_member_uids on public.quizzes using gin (member_uids);

create table if not exists public.quiz_keys (
  quiz_id text primary key references public.quizzes(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  id text primary key,
  quiz_id text not null references public.quizzes(id) on delete cascade,
  quiz_title text not null,
  subject text not null,
  class_id text not null references public.classrooms(id) on delete cascade,
  class_name text not null,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  student_name text not null,
  parent_ids uuid[] not null default '{}',
  answers jsonb not null default '[]'::jsonb,
  topic_scores jsonb not null default '{}'::jsonb,
  auto_score integer not null default 0,
  open_score integer not null default 0,
  total_score integer not null default 0,
  max_score integer not null check (max_score between 1 and 1000),
  percentage integer not null default 0,
  status text not null default 'SUBMITTED' check (status in ('SUBMITTED', 'AUTO_GRADED', 'PENDING_OPEN_GRADE', 'FULLY_GRADED')),
  attempt_number integer not null default 1,
  started_at_millis bigint not null,
  submitted_at_millis bigint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_attempts_student_id on public.quiz_attempts (student_id);
create index if not exists idx_attempts_teacher_id on public.quiz_attempts (teacher_id);
create index if not exists idx_attempts_parent_ids on public.quiz_attempts using gin (parent_ids);

-- ----------------------------------------------------------------------------
-- 9. NOTIFICATIONS
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id text primary key,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null check (type in ('ASSIGNMENT', 'DEADLINE', 'SUBMISSION', 'GRADE', 'QUIZ', 'QUIZ_RESULT', 'CLASSROOM')),
  related_id text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient_id on public.notifications (recipient_id);

-- ----------------------------------------------------------------------------
-- 10. TRIGGERS: İlk Google girişində avtomatik profil + Rol qorunması
-- ----------------------------------------------------------------------------
create or replace function public.generate_student_link_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate text;
begin
  loop
    candidate := 'ST' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    exit when not exists (select 1 from public.student_links where link_code = candidate)
          and not exists (select 1 from public.profiles where student_link_code = candidate);
  end loop;
  return candidate;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_avatar text;
  v_email text;
  v_link_code text;
begin
  v_email := coalesce(new.email, new.id::text || '@edutrack.az');
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(v_email, '@', 1)
  );
  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );
  v_link_code := public.generate_student_link_code();

  insert into public.profiles (
    id, full_name, email, avatar_url, role, role_selected, student_link_code
  )
  values (
    new.id, left(v_name, 80), left(v_email, 120), v_avatar, 'STUDENT', false, v_link_code
  )
  on conflict (id) do nothing;

  insert into public.student_links (
    link_code, student_id, student_name, grade_level
  )
  values (
    v_link_code, new.id, left(v_name, 80), ''
  )
  on conflict (student_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.role_selected is distinct from old.role_selected) then
    if coalesce(current_setting('app.allow_role_mutation', true), '') <> 'on' then
      raise exception 'Rol dəyişdirilməsi yalnız təhlükəsiz server yoxlaması ilə mümkündür.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ----------------------------------------------------------------------------
-- 11. SECURE SERVER RPC FUNCTIONS (SECURITY DEFINER)
-- ----------------------------------------------------------------------------

-- A) Şəxsi kabinetin ilk rol təyinatı (Müəllim kodu serverdə yoxlanılır)
create or replace function public.complete_role_setup(
  p_full_name text,
  p_role text,
  p_teacher_code text default null,
  p_subject text default null,
  p_grade_level text default null,
  p_parent_child_code text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_user_email text := '';
  v_is_exception boolean := false;
  v_clean_name text := left(trim(coalesce(p_full_name, '')), 80);
  v_role text := upper(trim(coalesce(p_role, '')));
  v_code text := upper(trim(coalesce(p_teacher_code, '')));
  v_invite_record public.teacher_invite_codes%rowtype;
  v_link_code text;
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Davam etmək üçün Google hesabı ilə daxil olun.';
  end if;
  if length(v_clean_name) < 2 then
    raise exception 'Ad və soyad ən azı 2 simvol olmalıdır.';
  end if;
  if v_role not in ('STUDENT', 'TEACHER', 'PARENT') then
    raise exception 'Etibarsız istifadəçi rolu seçildi.';
  end if;

  select lower(trim(coalesce(email, ''))) into v_user_email from auth.users where id = v_uid;
  v_is_exception := (v_user_email = 'baharezimli2006@gmail.com');

  select * into v_profile from public.profiles where id = v_uid;
  if coalesce(v_profile.role_selected, false) = true and not v_is_exception then
    raise exception 'Bu Google hesabı üçün rol artıq təyin edilib (%). Eyni e-poçtla eyni anda başqa rol yaratmaq mümkün deyil.', v_profile.role;
  end if;

  if v_role = 'TEACHER' then
    if not v_is_exception then
      if v_user_email !~ '^[^@[:space:]]+@([a-z0-9-]+\.)*edu(\.[a-z]{2,3})?$' then
        raise exception 'Müəllim qeydiyyatı yalnız .edu və ya .edu.az ilə bitən təhsil e-poçtları üçün mümkündür.';
      end if;

      select * into v_invite_record
      from public.teacher_invite_codes
      where code = v_code and active = true
        and (max_uses is null or uses_count < max_uses);

      if not found then
        raise exception 'Müəllim qeydiyyatı üçün etibarlı məktəb təsdiq kodu (EDU-2026) tələb olunur.';
      end if;

      update public.teacher_invite_codes
      set uses_count = uses_count + 1
      where code = v_invite_record.code;
    elsif length(v_code) > 0 then
      update public.teacher_invite_codes
      set uses_count = uses_count + 1
      where code = v_code and active = true;
    end if;
  end if;

  perform set_config('app.allow_role_mutation', 'on', true);

  if v_role = 'STUDENT' or v_is_exception then
    v_link_code := coalesce(v_profile.student_link_code, public.generate_student_link_code());
    insert into public.student_links (link_code, student_id, student_name, grade_level)
    values (
      v_link_code,
      v_uid,
      v_clean_name,
      left(trim(coalesce(p_grade_level, v_profile.grade_level, '')), 20)
    )
    on conflict (student_id) do update
      set student_name = excluded.student_name,
          grade_level = case
            when length(excluded.grade_level) > 0 then excluded.grade_level
            else public.student_links.grade_level
          end,
          updated_at = now()
    returning link_code into v_link_code;
  else
    v_link_code := null;
  end if;

  if v_profile.id is null then
    insert into public.profiles (
      id, full_name, email, avatar_url, role, role_selected, subject, grade_level, student_link_code
    )
    select
      u.id,
      v_clean_name,
      left(coalesce(u.email, u.id::text || '@edutrack.az'), 120),
      coalesce(nullif(trim(u.raw_user_meta_data ->> 'avatar_url'), ''), nullif(trim(u.raw_user_meta_data ->> 'picture'), '')),
      v_role,
      true,
      case when v_role = 'TEACHER' then coalesce(nullif(left(trim(coalesce(p_subject, '')), 60), ''), case when v_is_exception then 'Biologiya' else null end) else null end,
      case when v_role = 'STUDENT' then nullif(left(trim(coalesce(p_grade_level, '')), 20), '') else null end,
      v_link_code
    from auth.users u
    where u.id = v_uid
    on conflict (id) do update
      set full_name = excluded.full_name,
          role = excluded.role,
          role_selected = true,
          subject = excluded.subject,
          grade_level = excluded.grade_level,
          student_link_code = excluded.student_link_code,
          updated_at = now()
    returning * into v_profile;
  else
    update public.profiles
    set
      full_name = v_clean_name,
      role = v_role,
      role_selected = true,
      subject = case
        when v_role = 'TEACHER' then coalesce(nullif(left(trim(coalesce(p_subject, '')), 60), ''), nullif(trim(v_profile.subject), ''), case when v_is_exception then 'Biologiya' else null end)
        else case when v_is_exception then v_profile.subject else null end
      end,
      grade_level = case
        when v_role = 'STUDENT' then coalesce(nullif(left(trim(coalesce(p_grade_level, '')), 20), ''), v_profile.grade_level)
        else case when v_is_exception then v_profile.grade_level else null end
      end,
      student_link_code = v_link_code,
      updated_at = now()
    where id = v_uid
    returning * into v_profile;
  end if;

  if v_role = 'PARENT' and length(trim(coalesce(p_parent_child_code, ''))) > 0 then
    perform public.link_parent_to_student(p_parent_child_code);
    select * into v_profile from public.profiles where id = v_uid;
  end if;

  return v_profile;
end;
$$;

-- A2) İstisna hesabın (baharezimli2006@gmail.com) bütün 3 rol arasında keçidi
create or replace function public.switch_exception_role(p_role text)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_user_email text := '';
  v_role text := upper(trim(coalesce(p_role, '')));
  v_profile public.profiles%rowtype;
  v_clean_name text;
  v_link_code text;
begin
  if v_uid is null then
    raise exception 'Davam etmək üçün Google hesabı ilə daxil olun.';
  end if;

  select lower(trim(coalesce(email, ''))) into v_user_email from auth.users where id = v_uid;
  if v_user_email <> 'baharezimli2006@gmail.com' then
    raise exception 'Bu hesab üçün rol dəyişdirmə istisnası aktiv deyil. Hər e-poçt yalnız 1 rola bağlıdır.';
  end if;

  if v_role not in ('STUDENT', 'TEACHER', 'PARENT') then
    raise exception 'Etibarsız istifadəçi rolu seçildi.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  v_clean_name := coalesce(nullif(trim(v_profile.full_name), ''), 'Bahar Əzimli');
  v_link_code := coalesce(v_profile.student_link_code, public.generate_student_link_code());

  insert into public.student_links (link_code, student_id, student_name, grade_level)
  values (v_link_code, v_uid, v_clean_name, coalesce(v_profile.grade_level, ''))
  on conflict (student_id) do update
    set student_name = excluded.student_name,
        updated_at = now()
  returning link_code into v_link_code;

  perform set_config('app.allow_role_mutation', 'on', true);

  if v_profile.id is null then
    insert into public.profiles (
      id, full_name, email, avatar_url, role, role_selected, subject, student_link_code
    )
    select
      u.id,
      left(coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(u.raw_user_meta_data ->> 'name'), ''), v_clean_name), 80),
      left(coalesce(u.email, 'baharezimli2006@gmail.com'), 120),
      coalesce(nullif(trim(u.raw_user_meta_data ->> 'avatar_url'), ''), nullif(trim(u.raw_user_meta_data ->> 'picture'), '')),
      v_role,
      true,
      case when v_role = 'TEACHER' then 'Biologiya' else null end,
      v_link_code
    from auth.users u
    where u.id = v_uid
    returning * into v_profile;
  else
    update public.profiles
    set
      role = v_role,
      role_selected = true,
      subject = case when v_role = 'TEACHER' then coalesce(nullif(trim(v_profile.subject), ''), 'Biologiya') else v_profile.subject end,
      student_link_code = v_link_code,
      updated_at = now()
    where id = v_uid
    returning * into v_profile;
  end if;

  return v_profile;
end;
$$;

-- B) Valideyni şagirdin əlaqə kodu ilə bağla (bütün sinif/tapşırıq/testlərə icazə verir)
create or replace function public.link_parent_to_student(p_link_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_link_code, '')));
  v_link public.student_links%rowtype;
  v_caller_role text;
begin
  if v_uid is null then
    raise exception 'Giriş tələb olunur.';
  end if;
  select role into v_caller_role from public.profiles where id = v_uid;
  if v_caller_role <> 'PARENT' then
    raise exception 'Yalnız valideyn hesabları şagirdə bağlana bilər.';
  end if;

  select * into v_link from public.student_links where link_code = v_code;
  if not found then
    raise exception 'Bu kodla (%) şagird tapılmadı.', v_code;
  end if;

  update public.profiles
  set linked_student_id = v_link.student_id,
      linked_student_name = v_link.student_name,
      updated_at = now()
  where id = v_uid;

  update public.student_links
  set parent_ids = (select array_agg(distinct x) from unnest(parent_ids || array[v_uid]) as x),
      updated_at = now()
  where link_code = v_code;

  update public.classrooms
  set parent_ids = (select array_agg(distinct x) from unnest(parent_ids || array[v_uid]) as x),
      member_uids = (select array_agg(distinct x) from unnest(member_uids || array[v_uid]) as x),
      updated_at = now()
  where v_link.student_id = any(student_ids);

  update public.assignments
  set member_uids = (select array_agg(distinct x) from unnest(member_uids || array[v_uid]) as x),
      updated_at = now()
  where class_id in (select id from public.classrooms where v_link.student_id = any(student_ids));

  update public.lessons
  set member_uids = (select array_agg(distinct x) from unnest(member_uids || array[v_uid]) as x),
      updated_at = now()
  where class_id in (select id from public.classrooms where v_link.student_id = any(student_ids));

  update public.quizzes
  set member_uids = (select array_agg(distinct x) from unnest(member_uids || array[v_uid]) as x),
      updated_at = now()
  where class_id in (select id from public.classrooms where v_link.student_id = any(student_ids));

  update public.submissions
  set parent_ids = (select array_agg(distinct x) from unnest(parent_ids || array[v_uid]) as x),
      updated_at = now()
  where student_id = v_link.student_id;

  update public.quiz_attempts
  set parent_ids = (select array_agg(distinct x) from unnest(parent_ids || array[v_uid]) as x),
      updated_at = now()
  where student_id = v_link.student_id;

  return v_link.student_name;
end;
$$;

-- C) Şagirdin 5 simvollu sinif kodu ilə qoşulma istəyi göndərməsi (Müəllimin icazəsi tələb olunur)
create or replace function public.request_join_classroom(p_join_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_join_code, '')));
  v_prof public.profiles%rowtype;
  v_cls public.classrooms%rowtype;
  v_existing public.classroom_join_requests%rowtype;
  v_now_millis bigint := (extract(epoch from now()) * 1000)::bigint;
  v_req_id text;
begin
  if v_uid is null then
    raise exception 'Giriş tələb olunur.';
  end if;
  select * into v_prof from public.profiles where id = v_uid;
  if not found or v_prof.role <> 'STUDENT' then
    raise exception 'Sinif kodu ilə yalnız şagirdlər qoşulma istəyi göndərə bilər.';
  end if;
  if v_code !~ '^[A-Z0-9]{5,10}$' then
    raise exception 'Sinif kodu 5 simvoldan ibarət olmalıdır (məs: B8A4K).';
  end if;

  select * into v_cls from public.classrooms where upper(join_code) = v_code;
  if not found then
    raise exception 'Bu sinif kodu (%) ilə sinif tapılmadı.', v_code;
  end if;

  if v_uid = any(v_cls.student_ids) then
    raise exception 'Siz artıq % (%) sinfinin üzvüsünüz.', v_cls.name, v_cls.subject;
  end if;

  select * into v_existing
  from public.classroom_join_requests
  where class_id = v_cls.id and student_id = v_uid;

  if found then
    if v_existing.status = 'PENDING' then
      raise exception '% (%) sinfinə qoşulma istəyiniz artıq göndərilib. Müəllimin icazəsi gözlənilir.', v_cls.name, v_cls.subject;
    end if;
    v_req_id := v_existing.id;
    update public.classroom_join_requests
    set status = 'PENDING',
        student_name = v_prof.full_name,
        student_email = v_prof.email,
        student_grade_level = coalesce(v_prof.grade_level, ''),
        student_link_code = v_prof.student_link_code,
        created_at_millis = v_now_millis,
        responded_at_millis = null,
        updated_at = now()
    where id = v_req_id;
  else
    v_req_id := 'req_' || replace(gen_random_uuid()::text, '-', '');
    insert into public.classroom_join_requests (
      id, class_id, class_name, subject, grade_level, teacher_id,
      student_id, student_name, student_email, student_grade_level, student_link_code,
      status, created_at_millis
    )
    values (
      v_req_id, v_cls.id, v_cls.name, v_cls.subject, v_cls.grade_level, v_cls.teacher_id,
      v_uid, v_prof.full_name, v_prof.email, coalesce(v_prof.grade_level, ''), v_prof.student_link_code,
      'PENDING', v_now_millis
    );
  end if;

  insert into public.notifications (id, recipient_id, sender_id, title, message, type, related_id)
  values (
    'ntf_' || replace(gen_random_uuid()::text, '-', ''),
    v_cls.teacher_id,
    v_uid,
    'Yeni sinfə qoşulma istəyi',
    v_prof.full_name || ' ' || v_cls.name || ' (' || v_cls.subject || ') sinfinə daxil olmaq üçün icazə istəyir.',
    'CLASSROOM',
    v_req_id
  );

  return v_cls.name || ' (' || v_cls.subject || ')';
end;
$$;

-- Köhnə RPC adı ilə geriyə uyğunluq (birbaşa istək göndərməyə yönləndirir)
create or replace function public.join_classroom_by_code(p_join_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.request_join_classroom(p_join_code);
end;
$$;

-- C2) Müəllimin şagirdin sinfə qoşulma istəyini təsdiqləməsi və ya rədd etməsi
create or replace function public.respond_to_join_request(p_request_id text, p_approve boolean)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.classroom_join_requests%rowtype;
  v_cls public.classrooms%rowtype;
  v_parents uuid[] := '{}';
  v_new_members uuid[];
  v_now_millis bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if v_uid is null then
    raise exception 'Giriş tələb olunur.';
  end if;

  select * into v_req from public.classroom_join_requests where id = p_request_id;
  if not found then
    raise exception 'Qoşulma istəyi tapılmadı.';
  end if;
  if v_req.teacher_id <> v_uid then
    raise exception 'Yalnız sinfin müəllimi qoşulma istəyinə icazə verə bilər.';
  end if;
  if v_req.status <> 'PENDING' then
    raise exception 'Bu qoşulma istəyi artıq cavablandırılıb.';
  end if;

  select * into v_cls from public.classrooms where id = v_req.class_id;
  if not found then
    raise exception 'Sinif tapılmadı.';
  end if;

  if p_approve then
    select coalesce(parent_ids, '{}') into v_parents
    from public.student_links
    where student_id = v_req.student_id;

    v_new_members := (
      select array_agg(distinct x)
      from unnest(array[v_req.student_id] || coalesce(v_parents, '{}')) as x
    );

    update public.classrooms
    set student_ids = (select array_agg(distinct x) from unnest(student_ids || array[v_req.student_id]) as x),
        parent_ids = (select array_agg(distinct x) from unnest(parent_ids || coalesce(v_parents, '{}')) as x),
        member_uids = (select array_agg(distinct x) from unnest(member_uids || v_new_members) as x),
        student_names = student_names || jsonb_build_object(v_req.student_id::text, v_req.student_name),
        updated_at = now()
    where id = v_cls.id;

    update public.assignments
    set member_uids = (select array_agg(distinct x) from unnest(member_uids || v_new_members) as x),
        updated_at = now()
    where class_id = v_cls.id;

    update public.lessons
    set member_uids = (select array_agg(distinct x) from unnest(member_uids || v_new_members) as x),
        updated_at = now()
    where class_id = v_cls.id;

    update public.quizzes
    set member_uids = (select array_agg(distinct x) from unnest(member_uids || v_new_members) as x),
        updated_at = now()
    where class_id = v_cls.id;

    update public.student_links
    set class_ids = (select array_agg(distinct x) from unnest(class_ids || array[v_cls.id]) as x),
        updated_at = now()
    where student_id = v_req.student_id;

    update public.classroom_join_requests
    set status = 'APPROVED',
        responded_at_millis = v_now_millis,
        updated_at = now()
    where id = v_req.id;

    insert into public.notifications (id, recipient_id, sender_id, title, message, type, related_id)
    values (
      'ntf_' || replace(gen_random_uuid()::text, '-', ''),
      v_req.student_id,
      v_uid,
      'Sinfə qoşulma təsdiqləndi',
      v_cls.teacher_name || ' sizi ' || v_cls.name || ' (' || v_cls.subject || ') sinfinə qəbul etdi.',
      'CLASSROOM',
      v_cls.id
    );

    return v_req.student_name || ' sinfə qəbul edildi';
  else
    update public.classroom_join_requests
    set status = 'REJECTED',
        responded_at_millis = v_now_millis,
        updated_at = now()
    where id = v_req.id;

    insert into public.notifications (id, recipient_id, sender_id, title, message, type, related_id)
    values (
      'ntf_' || replace(gen_random_uuid()::text, '-', ''),
      v_req.student_id,
      v_uid,
      'Sinif istəyi rədd edildi',
      v_cls.name || ' (' || v_cls.subject || ') sinfinə qoşulma istəyiniz müəllim tərəfindən rədd edildi.',
      'CLASSROOM',
      v_req.id
    );

    return v_req.student_name || ' üzrə istək rədd edildi';
  end if;
end;
$$;

-- D) Müəllimin şagirdi əlaqə kodu ilə sinfə əlavə etməsi
create or replace function public.add_student_by_link_code(p_class_id text, p_student_link_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_student_link_code, '')));
  v_cls public.classrooms%rowtype;
  v_link public.student_links%rowtype;
  v_new_members uuid[];
begin
  if v_uid is null then
    raise exception 'Giriş tələb olunur.';
  end if;
  select * into v_cls from public.classrooms where id = p_class_id;
  if not found or v_cls.teacher_id <> v_uid then
    raise exception 'Yalnız sinfin müəllimi şagird əlavə edə bilər.';
  end if;

  select * into v_link from public.student_links where link_code = v_code;
  if not found then
    raise exception 'Bu şagird kodu (%) tapılmadı.', v_code;
  end if;

  v_new_members := (select array_agg(distinct x) from unnest(array[v_link.student_id] || coalesce(v_link.parent_ids, '{}')) as x);

  update public.classrooms
  set student_ids = (select array_agg(distinct x) from unnest(student_ids || array[v_link.student_id]) as x),
      parent_ids = (select array_agg(distinct x) from unnest(parent_ids || coalesce(v_link.parent_ids, '{}')) as x),
      member_uids = (select array_agg(distinct x) from unnest(member_uids || v_new_members) as x),
      student_names = student_names || jsonb_build_object(v_link.student_id::text, v_link.student_name),
      updated_at = now()
  where id = v_cls.id;

  update public.assignments
  set member_uids = (select array_agg(distinct x) from unnest(member_uids || v_new_members) as x),
      updated_at = now()
  where class_id = v_cls.id;

  update public.lessons
  set member_uids = (select array_agg(distinct x) from unnest(member_uids || v_new_members) as x),
      updated_at = now()
  where class_id = v_cls.id;

  update public.quizzes
  set member_uids = (select array_agg(distinct x) from unnest(member_uids || v_new_members) as x),
      updated_at = now()
  where class_id = v_cls.id;

  update public.student_links
  set class_ids = (select array_agg(distinct x) from unnest(class_ids || array[v_cls.id]) as x),
      updated_at = now()
  where link_code = v_code;

  insert into public.notifications (id, recipient_id, sender_id, title, message, type, related_id)
  values (
    'ntf_' || replace(gen_random_uuid()::text, '-', ''),
    v_link.student_id,
    v_uid,
    'Yeni sinfə əlavə olundunuz',
    v_cls.teacher_name || ' sizi ' || v_cls.name || ' (' || v_cls.subject || ') sinfinə əlavə etdi.',
    'CLASSROOM',
    v_cls.id
  );

  return v_link.student_name;
end;
$$;

-- E) Testi serverdə avtomatik qiymətləndir (Cavab açarları şagirdə sızmadan!)
create or replace function public.submit_and_grade_quiz(
  p_quiz_id text,
  p_draft_answers jsonb,
  p_started_at_millis bigint
)
returns public.quiz_attempts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_prof public.profiles%rowtype;
  v_quiz public.quizzes%rowtype;
  v_key public.quiz_keys%rowtype;
  v_existing public.quiz_attempts%rowtype;
  v_attempt_id text;
  v_parents uuid[] := '{}';
  v_now_millis bigint := (extract(epoch from now()) * 1000)::bigint;
  v_q jsonb;
  v_k jsonb;
  v_ans jsonb;
  v_q_id text;
  v_q_type text;
  v_q_points integer;
  v_q_topic text;
  v_sel integer[];
  v_exp integer[];
  v_txt text;
  v_exp_txt text;
  v_match jsonb;
  v_exp_match jsonb;
  v_is_correct boolean;
  v_earned integer;
  v_auto_score integer := 0;
  v_has_open boolean := false;
  v_graded_answers jsonb := '[]'::jsonb;
  v_topic_earned jsonb := '{}'::jsonb;
  v_topic_possible jsonb := '{}'::jsonb;
  v_topic_scores jsonb := '{}'::jsonb;
  v_t_key text;
  v_t_max integer;
  v_t_got integer;
  v_pct integer;
  v_status text;
  v_attempt_num integer := 1;
  v_result public.quiz_attempts%rowtype;
  v_p uuid;
begin
  if v_uid is null then
    raise exception 'Giriş tələb olunur.';
  end if;

  select * into v_prof from public.profiles where id = v_uid;
  select * into v_quiz from public.quizzes where id = p_quiz_id;
  if not found or not v_quiz.published then
    raise exception 'Test tapılmadı və ya dərc edilməyib.';
  end if;
  if not (v_uid = any(v_quiz.member_uids)) then
    raise exception 'Bu testə giriş icazəniz yoxdur.';
  end if;

  v_attempt_id := p_quiz_id || '_' || v_uid::text;
  select * into v_existing from public.quiz_attempts where id = v_attempt_id;
  if found then
    if not (v_uid = any(v_quiz.allowed_retry_student_ids)) then
      raise exception 'Bu testə ikinci dəfə daxil olmaq üçün müəllimin icazəsi tələb olunur.';
    end if;
    v_attempt_num := v_existing.attempt_number + 1;
  end if;

  select * into v_key from public.quiz_keys where quiz_id = p_quiz_id;
  if not found then
    raise exception 'Testin cavab açarı tapılmadı.';
  end if;

  select coalesce(parent_ids, '{}') into v_parents
  from public.student_links where student_id = v_uid;

  for v_q in select value from jsonb_array_elements(v_quiz.questions)
  loop
    v_q_id := v_q ->> 'id';
    v_q_type := v_q ->> 'type';
    v_q_points := coalesce((v_q ->> 'points')::integer, 5);
    v_q_topic := coalesce(nullif(trim(v_q ->> 'topic'), ''), v_quiz.subject);
    v_ans := coalesce(p_draft_answers -> v_q_id, '{}'::jsonb);

    select elem into v_k
    from jsonb_array_elements(v_key.answers) as elem
    where elem ->> 'questionId' = v_q_id
    limit 1;

    v_topic_possible := jsonb_set(
      v_topic_possible,
      array[v_q_topic],
      to_jsonb(coalesce((v_topic_possible ->> v_q_topic)::integer, 0) + v_q_points)
    );

    v_sel := coalesce(
      (select array_agg(x::integer order by x::integer) from jsonb_array_elements_text(coalesce(v_ans -> 'selectedIndices', '[]'::jsonb)) as x),
      '{}'
    );
    v_exp := coalesce(
      (select array_agg(x::integer order by x::integer) from jsonb_array_elements_text(coalesce(v_k -> 'correctIndices', '[]'::jsonb)) as x),
      '{}'
    );
    v_txt := trim(coalesce(v_ans ->> 'textAnswer', ''));
    v_exp_txt := trim(coalesce(v_k ->> 'correctText', ''));
    v_match := coalesce(v_ans -> 'matchingAnswers', '{}'::jsonb);
    v_exp_match := coalesce(v_k -> 'matchingPairs', '{}'::jsonb);

    v_is_correct := false;
    v_earned := 0;

    if v_q_type in ('SINGLE_CHOICE', 'TRUE_FALSE') then
      v_is_correct := array_length(v_exp, 1) > 0 and array_length(v_sel, 1) > 0 and v_sel[1] = v_exp[1];
      if v_is_correct then v_earned := v_q_points; end if;
    elsif v_q_type = 'MULTI_CHOICE' then
      v_is_correct := array_length(v_exp, 1) > 0 and v_sel = v_exp;
      if v_is_correct then v_earned := v_q_points; end if;
    elsif v_q_type = 'FILL_BLANK' then
      v_is_correct := length(v_exp_txt) > 0 and lower(v_txt) = lower(v_exp_txt);
      if v_is_correct then v_earned := v_q_points; end if;
    elsif v_q_type = 'MATCHING' then
      v_is_correct := (select count(*) from jsonb_each_text(v_exp_match)) > 0
        and not exists (
          select 1 from jsonb_each_text(v_exp_match) as e(k, v)
          where lower(trim(coalesce(v_match ->> e.k, ''))) <> lower(trim(e.v))
        );
      if v_is_correct then v_earned := v_q_points; end if;
    elsif v_q_type = 'OPEN_ENDED' then
      v_has_open := true;
    end if;

    v_auto_score := v_auto_score + v_earned;
    v_topic_earned := jsonb_set(
      v_topic_earned,
      array[v_q_topic],
      to_jsonb(coalesce((v_topic_earned ->> v_q_topic)::integer, 0) + v_earned)
    );

    v_graded_answers := v_graded_answers || jsonb_build_array(
      jsonb_build_object(
        'questionId', v_q_id,
        'selectedIndices', coalesce(v_ans -> 'selectedIndices', '[]'::jsonb),
        'textAnswer', v_txt,
        'matchingAnswers', v_match,
        'earnedPoints', v_earned,
        'maxPoints', v_q_points,
        'correct', v_is_correct
      )
    );
  end loop;

  for v_t_key, v_t_max in select key, value::integer from jsonb_each_text(v_topic_possible)
  loop
    v_t_got := coalesce((v_topic_earned ->> v_t_key)::integer, 0);
    v_topic_scores := jsonb_set(
      v_topic_scores,
      array[v_t_key],
      to_jsonb(case when v_t_max <= 0 then 0 else round((v_t_got * 100.0) / v_t_max)::integer end)
    );
  end loop;

  v_pct := case when v_quiz.max_score <= 0 then 0 else round((v_auto_score * 100.0) / v_quiz.max_score)::integer end;
  v_status := case when v_has_open then 'PENDING_OPEN_GRADE' else 'AUTO_GRADED' end;

  insert into public.quiz_attempts (
    id, quiz_id, quiz_title, subject, class_id, class_name, teacher_id, student_id, student_name,
    parent_ids, answers, topic_scores, auto_score, open_score, total_score, max_score, percentage,
    status, attempt_number, started_at_millis, submitted_at_millis
  )
  values (
    v_attempt_id, v_quiz.id, v_quiz.title, v_quiz.subject, v_quiz.class_id, v_quiz.class_name,
    v_quiz.teacher_id, v_uid, v_prof.full_name, coalesce(v_parents, '{}'),
    v_graded_answers, v_topic_scores, v_auto_score, 0, v_auto_score, v_quiz.max_score, v_pct,
    v_status, v_attempt_num, p_started_at_millis, greatest(p_started_at_millis, v_now_millis)
  )
  on conflict (id) do update set
    answers = excluded.answers,
    topic_scores = excluded.topic_scores,
    auto_score = excluded.auto_score,
    open_score = 0,
    total_score = excluded.total_score,
    percentage = excluded.percentage,
    status = excluded.status,
    attempt_number = excluded.attempt_number,
    started_at_millis = excluded.started_at_millis,
    submitted_at_millis = excluded.submitted_at_millis,
    parent_ids = excluded.parent_ids,
    updated_at = now()
  returning * into v_result;

  update public.quizzes
  set allowed_retry_student_ids = array_remove(allowed_retry_student_ids, v_uid),
      updated_at = now()
  where id = v_quiz.id;

  update public.student_links
  set attempt_ids = (select array_agg(distinct x) from unnest(attempt_ids || array[v_attempt_id]) as x),
      updated_at = now()
  where student_id = v_uid;

  foreach v_p in array coalesce(v_parents, '{}')
  loop
    insert into public.notifications (id, recipient_id, sender_id, title, message, type, related_id)
    values (
      'ntf_' || replace(gen_random_uuid()::text, '-', ''),
      v_p,
      v_uid,
      'Test nəticəsi açıqlandı',
      v_prof.full_name || ' ''' || v_quiz.title || ''' testindən ' || v_auto_score || '/' || v_quiz.max_score || ' (' || v_pct || '%) topladı.',
      'QUIZ_RESULT',
      v_attempt_id
    );
  end loop;

  return v_result;
end;
$$;

-- F) Cavab açarının vaxtından əvvəl açılmasının qarşısını alan funksiya
create or replace function public.get_quiz_key_for_display(p_quiz_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_quiz public.quizzes%rowtype;
  v_key public.quiz_keys%rowtype;
  v_has_attempt boolean;
  v_now_millis bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if v_uid is null then
    return null;
  end if;

  select * into v_quiz from public.quizzes where id = p_quiz_id;
  if not found then
    return null;
  end if;

  select * into v_key from public.quiz_keys where quiz_id = p_quiz_id;
  if not found then
    return null;
  end if;

  if v_quiz.teacher_id = v_uid then
    return jsonb_build_object(
      'id', v_key.quiz_id,
      'quizId', v_key.quiz_id,
      'teacherId', v_key.teacher_id,
      'answers', v_key.answers
    );
  end if;

  select exists(
    select 1 from public.quiz_attempts where quiz_id = p_quiz_id and student_id = v_uid
  ) into v_has_attempt;

  if v_has_attempt
     and not (v_uid = any(v_quiz.allowed_retry_student_ids))
     and (v_quiz.show_results_mode = 'IMMEDIATE' or v_now_millis >= v_quiz.end_at_millis) then
    return jsonb_build_object(
      'id', v_key.quiz_id,
      'quizId', v_key.quiz_id,
      'teacherId', v_key.teacher_id,
      'answers', v_key.answers
    );
  end if;

  return null;
end;
$$;

-- ----------------------------------------------------------------------------
-- 12. ROW LEVEL SECURITY (RLS) SİYASƏTLƏRİ
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.teacher_invite_codes enable row level security;
alter table public.student_links enable row level security;
alter table public.classrooms enable row level security;
alter table public.classroom_join_requests enable row level security;
alter table public.lessons enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.notifications enable row level security;

-- PROFILES
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists "profiles_insert_own_student_only" on public.profiles;
create policy "profiles_insert_own_student_only" on public.profiles
  for insert to authenticated with check (auth.uid() = id and role = 'STUDENT' and role_selected = false);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- TEACHER_INVITE_CODES: heç bir client policy yoxdur (tam məxfi)

-- STUDENT_LINKS
drop policy if exists "student_links_select" on public.student_links;
create policy "student_links_select" on public.student_links
  for select to authenticated using (auth.uid() = student_id or auth.uid() = any(parent_ids));

drop policy if exists "student_links_update_own" on public.student_links;
create policy "student_links_update_own" on public.student_links
  for update to authenticated using (auth.uid() = student_id) with check (auth.uid() = student_id);

-- CLASSROOMS
drop policy if exists "classrooms_select_member" on public.classrooms;
create policy "classrooms_select_member" on public.classrooms
  for select to authenticated using (auth.uid() = teacher_id or auth.uid() = any(member_uids));

drop policy if exists "classrooms_insert_teacher" on public.classrooms;
create policy "classrooms_insert_teacher" on public.classrooms
  for insert to authenticated with check (
    auth.uid() = teacher_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'TEACHER')
  );

drop policy if exists "classrooms_update_teacher" on public.classrooms;
create policy "classrooms_update_teacher" on public.classrooms
  for update to authenticated using (auth.uid() = teacher_id) with check (auth.uid() = teacher_id);

drop policy if exists "classrooms_delete_teacher" on public.classrooms;
create policy "classrooms_delete_teacher" on public.classrooms
  for delete to authenticated using (auth.uid() = teacher_id);

-- CLASSROOM_JOIN_REQUESTS
drop policy if exists "join_requests_select_teacher_or_student" on public.classroom_join_requests;
create policy "join_requests_select_teacher_or_student" on public.classroom_join_requests
  for select to authenticated using (auth.uid() = teacher_id or auth.uid() = student_id);

-- LESSONS
drop policy if exists "lessons_select_member" on public.lessons;
create policy "lessons_select_member" on public.lessons
  for select to authenticated using (auth.uid() = teacher_id or auth.uid() = any(member_uids));

drop policy if exists "lessons_insert_teacher" on public.lessons;
create policy "lessons_insert_teacher" on public.lessons
  for insert to authenticated with check (
    auth.uid() = teacher_id
    and exists (select 1 from public.classrooms c where c.id = class_id and c.teacher_id = auth.uid())
  );

drop policy if exists "lessons_update_teacher" on public.lessons;
create policy "lessons_update_teacher" on public.lessons
  for update to authenticated using (auth.uid() = teacher_id) with check (auth.uid() = teacher_id);

drop policy if exists "lessons_delete_teacher" on public.lessons;
create policy "lessons_delete_teacher" on public.lessons
  for delete to authenticated using (auth.uid() = teacher_id);

-- ASSIGNMENTS
drop policy if exists "assignments_select_member" on public.assignments;
create policy "assignments_select_member" on public.assignments
  for select to authenticated using (auth.uid() = teacher_id or auth.uid() = any(member_uids));

drop policy if exists "assignments_insert_teacher" on public.assignments;
create policy "assignments_insert_teacher" on public.assignments
  for insert to authenticated with check (
    auth.uid() = teacher_id
    and exists (select 1 from public.classrooms c where c.id = class_id and c.teacher_id = auth.uid())
  );

drop policy if exists "assignments_update_teacher" on public.assignments;
create policy "assignments_update_teacher" on public.assignments
  for update to authenticated using (auth.uid() = teacher_id) with check (auth.uid() = teacher_id);

drop policy if exists "assignments_delete_teacher" on public.assignments;
create policy "assignments_delete_teacher" on public.assignments
  for delete to authenticated using (auth.uid() = teacher_id);

-- SUBMISSIONS
drop policy if exists "submissions_select_family_teacher" on public.submissions;
create policy "submissions_select_family_teacher" on public.submissions
  for select to authenticated using (
    auth.uid() = student_id or auth.uid() = teacher_id or auth.uid() = any(parent_ids)
  );

drop policy if exists "submissions_insert_student" on public.submissions;
create policy "submissions_insert_student" on public.submissions
  for insert to authenticated with check (
    auth.uid() = student_id
    and status = 'SUBMITTED'
    and score is null
    and exists (select 1 from public.classrooms c where c.id = class_id and auth.uid() = any(c.student_ids))
  );

drop policy if exists "submissions_update_student_or_teacher" on public.submissions;
create policy "submissions_update_student_or_teacher" on public.submissions
  for update to authenticated
  using (auth.uid() = student_id or auth.uid() = teacher_id)
  with check (auth.uid() = student_id or auth.uid() = teacher_id);

-- QUIZZES
drop policy if exists "quizzes_select_member" on public.quizzes;
create policy "quizzes_select_member" on public.quizzes
  for select to authenticated using (auth.uid() = teacher_id or auth.uid() = any(member_uids));

drop policy if exists "quizzes_insert_teacher" on public.quizzes;
create policy "quizzes_insert_teacher" on public.quizzes
  for insert to authenticated with check (
    auth.uid() = teacher_id
    and exists (select 1 from public.classrooms c where c.id = class_id and c.teacher_id = auth.uid())
  );

drop policy if exists "quizzes_update_teacher" on public.quizzes;
create policy "quizzes_update_teacher" on public.quizzes
  for update to authenticated using (auth.uid() = teacher_id) with check (auth.uid() = teacher_id);

drop policy if exists "quizzes_delete_teacher" on public.quizzes;
create policy "quizzes_delete_teacher" on public.quizzes
  for delete to authenticated using (auth.uid() = teacher_id);

-- QUIZ_KEYS (Yalnız müəllim birbaşa oxuyur/yazır; şagirdlər get_quiz_key_for_display RPC ilə yoxlayır)
drop policy if exists "quiz_keys_teacher_only" on public.quiz_keys;
create policy "quiz_keys_teacher_only" on public.quiz_keys
  for all to authenticated using (auth.uid() = teacher_id) with check (auth.uid() = teacher_id);

-- QUIZ_ATTEMPTS
drop policy if exists "quiz_attempts_select_family_teacher" on public.quiz_attempts;
create policy "quiz_attempts_select_family_teacher" on public.quiz_attempts
  for select to authenticated using (
    auth.uid() = student_id or auth.uid() = teacher_id or auth.uid() = any(parent_ids)
  );

drop policy if exists "quiz_attempts_update_teacher" on public.quiz_attempts;
create policy "quiz_attempts_update_teacher" on public.quiz_attempts
  for update to authenticated using (auth.uid() = teacher_id) with check (auth.uid() = teacher_id);

-- NOTIFICATIONS
drop policy if exists "notifications_select_recipient" on public.notifications;
create policy "notifications_select_recipient" on public.notifications
  for select to authenticated using (auth.uid() = recipient_id);

drop policy if exists "notifications_insert_sender" on public.notifications;
create policy "notifications_insert_sender" on public.notifications
  for insert to authenticated with check (auth.uid() = sender_id);

drop policy if exists "notifications_update_recipient" on public.notifications;
create policy "notifications_update_recipient" on public.notifications
  for update to authenticated using (auth.uid() = recipient_id) with check (auth.uid() = recipient_id);

drop policy if exists "notifications_delete_recipient" on public.notifications;
create policy "notifications_delete_recipient" on public.notifications
  for delete to authenticated using (auth.uid() = recipient_id);

-- ----------------------------------------------------------------------------
-- 13. REALTIME PUBLICATION (canlı yenilənmə üçün)
-- ----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table
    public.profiles,
    public.classrooms,
    public.classroom_join_requests,
    public.lessons,
    public.assignments,
    public.submissions,
    public.quizzes,
    public.quiz_attempts,
    public.notifications;
exception when others then
  null;
end $$;

-- ----------------------------------------------------------------------------
-- 14. EXPLICIT GRANTS FOR AUTHENTICATED ROLE
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, update on public.student_links to authenticated;
grant select, insert, update, delete on public.classrooms to authenticated;
grant select on public.classroom_join_requests to authenticated;
grant select, insert, update, delete on public.lessons to authenticated;
grant select, insert, update, delete on public.assignments to authenticated;
grant select, insert, update on public.submissions to authenticated;
grant select, insert, update, delete on public.quizzes to authenticated;
grant select, insert, update, delete on public.quiz_keys to authenticated;
grant select, update on public.quiz_attempts to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;

revoke all on public.teacher_invite_codes from anon, authenticated;
revoke all on public.quiz_keys from anon;

grant execute on function public.complete_role_setup(text, text, text, text, text, text) to authenticated;
grant execute on function public.switch_exception_role(text) to authenticated;
grant execute on function public.link_parent_to_student(text) to authenticated;
grant execute on function public.request_join_classroom(text) to authenticated;
grant execute on function public.join_classroom_by_code(text) to authenticated;
grant execute on function public.respond_to_join_request(text, boolean) to authenticated;
grant execute on function public.add_student_by_link_code(text, text) to authenticated;
grant execute on function public.submit_and_grade_quiz(text, jsonb, bigint) to authenticated;
grant execute on function public.get_quiz_key_for_display(text) to authenticated;

-- ----------------------------------------------------------------------------
-- 15. BACKFILL EXISTING AUTH USERS & RELOAD SCHEMA CACHE
-- ----------------------------------------------------------------------------
insert into public.profiles (id, full_name, email, avatar_url, role, role_selected, student_link_code)
select
  u.id,
  left(coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(u.raw_user_meta_data ->> 'name'), ''), split_part(coalesce(u.email, u.id::text), '@', 1)), 80),
  left(coalesce(u.email, u.id::text || '@edutrack.az'), 120),
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'avatar_url'), ''), nullif(trim(u.raw_user_meta_data ->> 'picture'), '')),
  'STUDENT',
  false,
  public.generate_student_link_code()
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

insert into public.student_links (link_code, student_id, student_name, grade_level)
select
  coalesce(p.student_link_code, public.generate_student_link_code()),
  p.id,
  p.full_name,
  coalesce(p.grade_level, '')
from public.profiles p
where p.role = 'STUDENT'
  and not exists (select 1 from public.student_links sl where sl.student_id = p.id)
on conflict (student_id) do nothing;

notify pgrst, 'reload schema';
