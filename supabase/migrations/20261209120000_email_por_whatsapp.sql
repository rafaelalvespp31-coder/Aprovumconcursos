-- Entrar com o WhatsApp cadastrado (página inicial: "Assinar agora" para quem já tem conta).
-- Devolve o e-mail da conta SÓ quando o número identifica exatamente uma conta; nunca expõe a lista.
-- Só o servidor (service_role) chama; a ação aplica limite de tentativas e responde sempre com mensagem genérica.
create or replace function public.email_por_whatsapp(p_whatsapp text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when count(*) = 1 then min(email) else null end
  from auth.users
  where raw_user_meta_data ->> 'whatsapp' = p_whatsapp
$$;

revoke all on function public.email_por_whatsapp(text) from public, anon, authenticated;
grant execute on function public.email_por_whatsapp(text) to service_role;
