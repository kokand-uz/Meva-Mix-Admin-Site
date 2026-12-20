# MEVA MIX — Admin Site

Bu admin panel alohida statik sayt sifatida ishlaydi. U `Meva-Mix` asosiy sayti bilan **bir xil Supabase loyihasi va `products` jadvali** orqali bog‘lanadi.

## 1. Fayllar
- `index.html` — admin sahifasi
- `style.css` — dizayn
- `admin.js` — login, mahsulotlarni boshqarish
- `config.js` — Supabase ulanish ma’lumotlari

## 2. Supabase sozlash
1. Supabase loyihangizni oching.
2. **Project Settings → API** bo‘limidan Project URL va `anon/public` key ni oling.
3. `config.js` ichidagi `SUPABASE_URL` va `SUPABASE_ANON_KEY` qiymatlarini almashtiring.
4. Asosiy Meva-Mix saytingiz ham aynan shu Supabase loyihasiga ulangan bo‘lishi kerak.

`service_role` keyni hech qachon bu faylga yozmang.

## 3. SQL (Supabase → SQL Editor)
Quyidagi SQL yangi loyiha uchun boshlang‘ich jadval va xavfsizlik qoidalarini yaratadi. Agar `products` jadvali allaqachon mavjud bo‘lsa, avval uning ustunlarini tekshiring; mavjud jadvalni ko‘r-ko‘rona qayta yaratmang.

```sql
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  price numeric not null default 0,
  unit text default 'kg',
  category text not null default 'mevalar',
  image_url text,
  model_url text,
  status text not null default 'available'
    check (status in ('available','sold_out','unavailable')),
  is_new boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;

-- Admin user IDs jadvali: faqat qo‘lda qo‘shilgan foydalanuvchilar admin bo‘ladi.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admin_users enable row level security;

-- Har bir admin o‘zining admin ro‘yxatidagi yozuvini ko‘ra oladi.
create policy "admin can read own admin record"
on public.admin_users for select to authenticated
using (user_id = auth.uid());

-- Saytga tashrif buyurganlar mahsulotlarni o‘qiy oladi.
create policy "public can read products"
on public.products for select to anon, authenticated
using (true);

-- Faqat admin_users jadvalida bor akkauntlar mahsulotlarni boshqaradi.
create policy "admins can insert products"
on public.products for insert to authenticated
with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

create policy "admins can update products"
on public.products for update to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

create policy "admins can delete products"
on public.products for delete to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

-- Storage bucketlar: rasmlar va 3D modellar uchun.
insert into storage.buckets (id, name, public)
values ('product-images','product-images',true),
       ('product-models','product-models',true)
on conflict (id) do update set public = true;

create policy "public can view product media"
on storage.objects for select to anon, authenticated
using (bucket_id in ('product-images','product-models'));

create policy "admins can upload product media"
on storage.objects for insert to authenticated
with check (
  bucket_id in ('product-images','product-models')
  and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);

create policy "admins can update product media"
on storage.objects for update to authenticated
using (
  bucket_id in ('product-images','product-models')
  and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
)
with check (
  bucket_id in ('product-images','product-models')
  and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);

create policy "admins can delete product media"
on storage.objects for delete to authenticated
using (
  bucket_id in ('product-images','product-models')
  and exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
```

## 4. Admin akkauntini tayyorlash
1. Supabase → Authentication → Users → Add user orqali admin email va parolini yarating.
2. Yaratilgan user UUID sini nusxalang.
3. SQL Editor’da quyidagini UUID bilan almashtirib ishga tushiring:
```sql
insert into public.admin_users (user_id)
values ('ADMIN_USER_UUID');
```
Bu akkauntgina mahsulot qo‘sha, o‘zgartira va o‘chira oladi. Admin parolini boshqalarga bermang.

## 5. GitHub Pages’ga joylash
1. GitHub’da `Meva-Mix-Admin-Site` nomli yangi repository yarating.
2. ZIP ichidagi fayllarni oching. `index.html`, `style.css`, `admin.js`, `config.js`, `README.md` fayllarini repository bosh sahifasiga (root) yuklang. ZIP faylning o‘zini yuklamang.
3. Repository → Settings → Pages → Deploy from a branch → `main` / `/(root)` → Save.
4. Bir necha daqiqadan keyin GitHub Pages bergan URL’ni oching.

## 6. Asosiy sayt bilan bog‘lanishi
Asosiy `Meva-Mix` saytingiz ham shu Supabase URL va anon key’dan foydalanishi va `products` jadvalidan o‘qishi kerak. Asosiy sayt jadvaldan `name`, `price`, `unit`, `category`, `image_url`, `model_url`, `status`, `is_new` ustunlarini o‘qishi mumkin.

Agar asosiy sayt boshqa jadval nomi yoki ustunlardan foydalansa, admin kodidagi `products` jadvali/ustunlarini moslashtirish kerak bo‘ladi.

## Muammo bo‘lsa
- `404`: GitHub Pages root ichida `index.html` borligini va Pages yoqilganini tekshiring.
- `Invalid API key`: `config.js` dagi URL/key noto‘g‘ri.
- `new row violates row-level security`: admin UUID `admin_users` jadvaliga qo‘shilmagan yoki RLS policy yo‘q.
- Rasm yuklanmasa: Storage bucket va storage policy’larni tekshiring.
