-- 线下德州牌桌流程助手 · 房间快照表
-- 仅适用于朋友间娱乐工具：RLS 为公开读写，任何拿到房间号的人都可以访问该房间。
-- 在 Supabase Dashboard → SQL Editor 中整段执行一次即可。

create table if not exists public.rooms (
  id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  constraint rooms_id_format check (id ~ '^[A-Z0-9]{4}$')
);

comment on table public.rooms is '线下德州房间：单一 JSON 快照，state 内含玩家、座次、阶段、位置索引、行动状态与 version 等';
comment on column public.rooms.state is '完整房间状态快照，由客户端状态机计算后整包写入';

-- 自动维护 updated_at
create or replace function public.set_rooms_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_rooms_updated_at on public.rooms;
create trigger trg_rooms_updated_at
before insert or update on public.rooms
for each row execute function public.set_rooms_updated_at();

-- 公开读写 RLS：仅朋友娱乐用途，不存储敏感信息
alter table public.rooms enable row level security;

drop policy if exists "rooms_public_select" on public.rooms;
create policy "rooms_public_select"
on public.rooms for select
using (true);

drop policy if exists "rooms_public_insert" on public.rooms;
create policy "rooms_public_insert"
on public.rooms for insert
with check (true);

drop policy if exists "rooms_public_update" on public.rooms;
create policy "rooms_public_update"
on public.rooms for update
using (true)
with check (true);

drop policy if exists "rooms_public_delete" on public.rooms;
create policy "rooms_public_delete"
on public.rooms for delete
using (true);

grant select, insert, update, delete on table public.rooms to anon, authenticated;

-- 开启 Realtime 订阅（重复执行不报错）
do $$
begin
  alter publication supabase_realtime add table public.rooms;
exception
  when duplicate_object then null;
end
$$;
