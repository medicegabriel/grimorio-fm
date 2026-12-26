/* Apoio das provas do PGlite. No Supabase o login grava o perfil do Google ou do Discord em `auth.identities`, e é dali que
   `sala_interno.descricao` lê o nome e o avatar (2026-12-23). As provas inserem só em `auth.users`, e este gatilho copia o
   perfil do cadastro. A mudança posterior de `raw_user_meta_data`, que a própria conta pode fazer, não passa por ele. */
export const IDENTIDADES = `
  create table auth.identities (user_id uuid not null references auth.users (id) on delete cascade, provider text not null,
    identity_data jsonb not null default '{}', last_sign_in_at timestamptz, primary key (user_id, provider));
  create function auth.identidade_da_prova() returns trigger language plpgsql as $f$
  begin
    insert into auth.identities (user_id, provider, identity_data, last_sign_in_at) values (new.id, 'google', new.raw_user_meta_data, now());
    return new;
  end $f$;
  create trigger identidade_da_prova after insert on auth.users for each row execute function auth.identidade_da_prova();
`;
