# ADR 0002: regras críticas e permissões no banco

- **Status:** aceito (14/12/2026)

## Contexto

O app web, o futuro app mobile e o painel admin acessam os mesmos dados. Erros de
tela não podem vazar telefone, endereço ou documento, nem permitir avaliações
falsas.

## Decisão

1. **Row Level Security** em todas as tabelas. Cada usuário só lê o que lhe diz
   respeito; o catálogo e os perfis públicos são legíveis por todos.
2. **Privilégios por coluna** para dados pessoais: `phone`, `email` e
   `document_number` não são legíveis por consulta direta. O próprio usuário usa
   `get_my_profile()`; a outra parte só recebe o contato via
   `get_counterpart_contact(job_id)`, depois do aceite.
3. **Regras de negócio em funções e gatilhos**, com `security definer` e
   `search_path` vazio:
   - distribuição do pedido para prestadores compatíveis (especialidade, cidade
     ou raio via PostGIS) e **disponíveis**; convite direto vai só ao convidado;
   - proposta só de quem recebeu o pedido, com limite por solicitação;
   - `accept_proposal` cria a contratação e recusa as outras propostas;
   - `advance_job` é a máquina de estados do andamento (espelhada em
     `src/lib/domain/job-status.ts` para a interface);
   - avaliação só com contratação concluída, uma por direção, e as duas ficam
     visíveis juntas (ou 14 dias após a conclusão);
   - selo de verificação só pode ser dado pela equipe.
4. **Questionários no banco e versionados**, para o admin ajustar perguntas sem
   deploy; a solicitação guarda a versão respondida.
5. **Testes do banco com PGlite** (Postgres + PostGIS em WebAssembly), que roda
   no CI sem Docker. Um pequeno "shim" recria `auth.uid()` e os papéis do Supabase.

## Consequências

- A segurança não depende do frontend; o app mobile herda as mesmas regras.
- Mudanças de regra exigem migração SQL e testes do banco.
- Tarefas periódicas (`expire_requests`, `auto_confirm_jobs`) precisam ser
  agendadas com pg_cron no Supabase.
