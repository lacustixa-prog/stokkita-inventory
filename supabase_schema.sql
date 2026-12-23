-- StokKita: jalankan seluruh SQL ini di Supabase > SQL Editor.
-- Semua tabel dibatasi per user. Untuk penggunaan satu admin, buat satu akun saja.

create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  sku text not null,
  barcode text,
  category text,
  unit text not null default 'pcs',
  stock integer not null default 0 check (stock >= 0),
  min_stock integer not null default 5 check (min_stock >= 0),
  cost_price numeric(14,2) not null default 0 check (cost_price >= 0),
  selling_price numeric(14,2) not null default 0 check (selling_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, sku),
  unique(user_id, barcode)
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  kind text not null check (kind in ('in','out')),
  quantity integer not null check (quantity > 0),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists products_user_idx on public.products(user_id);
create index if not exists movements_user_date_idx on public.stock_movements(user_id, created_at desc);

alter table public.products enable row level security;
alter table public.stock_movements enable row level security;

drop policy if exists "products owner select" on public.products;
create policy "products owner select" on public.products for select to authenticated using (auth.uid() = user_id);
drop policy if exists "products owner insert" on public.products;
create policy "products owner insert" on public.products for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "products owner update" on public.products;
create policy "products owner update" on public.products for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "products owner delete" on public.products;
create policy "products owner delete" on public.products for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "movements owner select" on public.stock_movements;
create policy "movements owner select" on public.stock_movements for select to authenticated using (auth.uid() = user_id);
drop policy if exists "movements owner insert" on public.stock_movements;
create policy "movements owner insert" on public.stock_movements for insert to authenticated with check (auth.uid() = user_id);

-- Fungsi transaksi atomik: update stok + catat riwayat dalam satu transaksi.
create or replace function public.record_stock_movement(
  p_product_id uuid,
  p_kind text,
  p_quantity integer,
  p_note text default null
) returns json
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_product public.products%rowtype;
begin
  if p_kind not in ('in','out') or p_quantity is null or p_quantity <= 0 then
    raise exception 'Jenis transaksi atau jumlah tidak valid';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id and user_id = auth.uid()
  for update;

  if not found then raise exception 'Produk tidak ditemukan'; end if;
  if p_kind = 'out' and v_product.stock < p_quantity then
    raise exception 'Stok tidak mencukupi. Stok tersedia: %', v_product.stock;
  end if;

  update public.products
  set stock = case when p_kind = 'in' then stock + p_quantity else stock - p_quantity end,
      updated_at = now()
  where id = p_product_id and user_id = auth.uid();

  insert into public.stock_movements(user_id, product_id, kind, quantity, note)
  values(auth.uid(), p_product_id, p_kind, p_quantity, p_note);

  return json_build_object('success', true);
end;
$$;

revoke all on function public.record_stock_movement(uuid,text,integer,text) from public;
grant execute on function public.record_stock_movement(uuid,text,integer,text) to authenticated;
