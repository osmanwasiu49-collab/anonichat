create table if not exists users(id text primary key, email text unique not null, salt text not null, hash text not null,
 username text unique, name text, bio text default '', accepting integer default 1);
create table if not exists sessions(hash text primary key, user text not null references users on delete cascade, expires integer not null);
create table if not exists threads(id text primary key, owner text not null references users on delete cascade, token_hash text unique not null,
 ip_hash text, alias text not null, replied integer default 0, ended integer default 0, blocked integer default 0,
 archived integer default 0, reported integer default 0, unread integer default 1, last_at integer not null);
create table if not exists messages(id integer primary key autoincrement, thread text not null references threads on delete cascade,
 from_owner integer not null, body text not null, at integer not null);
create table if not exists tokens(hash text primary key, user text not null references users on delete cascade, kind text not null, expires integer not null);
create table if not exists verified(user text primary key references users on delete cascade);
create table if not exists seen(thread text not null references threads on delete cascade, side integer not null, at integer not null, primary key(thread,side));
create table if not exists push(endpoint text not null, target text not null, primary key(endpoint,target));
create table if not exists vapid(id integer primary key, jwk text not null);
create table if not exists hits(key text, at integer);
create index if not exists hits_i on hits(key,at);
create index if not exists threads_i on threads(owner);
create index if not exists messages_i on messages(thread);
create table if not exists banned(ip_hash text primary key);
create table if not exists replies(message integer primary key references messages on delete cascade, quote text not null);
