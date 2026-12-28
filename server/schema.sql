create table if not exists companies(id uuid primary key,name text not null,active boolean default true,cap int default 500);
create table if not exists users(id uuid primary key,company uuid references companies,email text unique not null,name text,role text check(role in ('owner','admin','driver')),password text);
create table if not exists sessions(hash text primary key,uid uuid references users,expires timestamptz);
create table if not exists parcels(id uuid primary key, company uuid not null references companies, ref text, customer text, phone text,city text,amount int, status text default 'waiting',driver uuid references users,lat float8,lng float8,accuracy float8,note text,consent timestamptz,token text unique,expires timestamptz,created timestamptz default now(),reason text,paid boolean default false, unique(company,ref));
create index if not exists by_company on parcels(company,created desc);
create table if not exists events(id serial primary key,company uuid,actor uuid,parcel uuid,event text,created timestamptz default now());
create table if not exists leads(id serial primary key,name text,email text,created timestamptz default now());
