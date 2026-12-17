# Contexto do projeto (Obra Já, nome provisório)

Este arquivo é a fonte de verdade sobre o estado do projeto. Atualize-o a cada
etapa concluída. Não dependa do histórico de conversas.

_Última atualização: 17/12/2026_

## O que estamos construindo

Um marketplace regional (site responsivo/PWA; apps nativos depois) que conecta
quem precisa de serviços de obra e manutenção a profissionais do Vale do Itajaí
(SC): pedreiros, azulejistas, pintores, eletricistas, encanadores, montadores,
técnicos de ar-condicionado etc.

## Qual problema estamos resolvendo

- **Cliente:** não sabe em quem confiar, não consegue comparar orçamentos e
  perde tempo explicando o serviço várias vezes.
- **Profissional:** depende de indicação, recebe pedidos mal descritos e não tem
  onde construir reputação.

O cliente descreve o serviço uma vez, com perguntas guiadas, e recebe propostas
comparáveis. O profissional recebe pedidos bem descritos da sua região e ganha
avaliações reais.

## Decisões aprovadas

Detalhes em [docs/planejamento.md](docs/planejamento.md) e [docs/adr](docs/adr).

| Data | Decisão |
| --- | --- |
| 14/12 | Site responsivo (PWA) primeiro; apps nativos na Fase 3 |
| 14/12 | Stack: Next.js 16 + TypeScript + Tailwind 4; Supabase (Postgres/PostGIS, Auth, Storage) |
| 14/12 | Regras críticas e permissões no banco (RLS, funções, gatilhos) |
| 14/12 | Pedido vai a todos os prestadores compatíveis **e disponíveis**; o prestador liga e desliga "recebendo pedidos" |
| 14/12 | Telefone e endereço só aparecem depois do aceite de uma proposta |
| 14/12 | Prestador sem verificação pode receber pedidos, sem selo |
| 14/12 | Login: telefone com código como padrão, Google como opção |
| 14/12 | Gratuito no lançamento; anúncios e comissão de parceiros previstos no banco, desativados |
| 17/12 | **Fluxo híbrido:** a entrada principal é "Descreva o serviço e receba orçamentos"; a secundária é "Ver profissionais da região" (busca com filtros). No perfil, "Pedir orçamento a este profissional" usa o mesmo questionário como convite direto |
| 17/12 | **Sem calendário por enquanto:** disponibilidade é um status simples (Disponível / Agenda cheia + nota curta), com lembrete periódico para o profissional confirmar. Agenda detalhada só se os dados mostrarem necessidade |

## Funcionalidades existentes

Branch `fase2/telas-cliente` (PR 2, em teste):

- Banco completo: 33 tabelas, RLS, distribuição de pedidos, propostas,
  contratação, andamento, avaliações, denúncias, anúncios (desativados).
- Funções novas: `create_service_request` (pedido + respostas numa transação),
  `save_provider_profile`, `set_my_phone`.
- Telas: início, escolha do serviço (`/solicitar`), questionário guiado
  (`/solicitar/[tipo]`), login por código (`/entrar`), cadastro do profissional
  (`/profissional/cadastro`), painel do profissional (`/profissional/painel`),
  detalhe do pedido (`/pedidos/[id]`).
- Seed: 14 cidades e 9 tipos de serviço com questionários.
- Testes do banco com PGlite (`tests/db`).

Ambiente: projeto Supabase "WilFausto's Project" (West US/Oregon), com as 4
migrações aplicadas em 14/12.

## Funcionalidades pendentes

- Teste de ponta a ponta do PR 2 (cadastro do profissional → pedido do cliente →
  pedido aparece no painel).
- Envio e comparação de propostas pelo cliente; aceite; andamento; avaliação.
- Perfil público do profissional + busca com filtros (serviço, cidade,
  disponível agora, avaliação) + "Pedir orçamento a este profissional".
- Lembrete periódico de disponibilidade.
- Login por telefone (SMS) e Google. Hoje o código vai por **e-mail**: SMS tem
  custo recorrente e precisa de aprovação.
- Agendamento das tarefas periódicas (`expire_requests`, `auto_confirm_jobs`)
  com pg_cron.
- Painel admin; verificação de documentos; notificações.
- Deploy público (Vercel ou similar) e domínio.

## Tecnologias utilizadas

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Zod, Supabase
(PostgreSQL + PostGIS, Auth, Storage), Vitest + PGlite, pnpm 10.28.
Mobile previsto: React Native + Expo.

## Problemas conhecidos

- O e-mail embutido do Supabase no plano grátis envia poucos e-mails por hora.
  Para testes com vários usuários ou para lançar, é preciso SMTP próprio
  (ex.: Resend), o que pode ter custo.
- Os templates de e-mail "Magic Link" e "Confirm signup" precisam conter
  `{{ .Token }}` para o login por código funcionar.
- O projeto Supabase está em West US; para usuários no Brasil, São Paulo
  (sa-east-1) teria latência menor. Avaliar antes do lançamento.
- Nome "Obra Já" é provisório; CNPJ ainda não existe.

## Próximas etapas

1. Concluir o teste de ponta a ponta do PR 2 e fazer o merge.
2. Propostas: o profissional envia, o cliente compara e aceita (fecha o ciclo do pedido).
3. Perfil público + busca + convite direto (fluxo híbrido aprovado em 17/12).
4. Lembrete de disponibilidade e agendamento das tarefas periódicas.
5. Deploy de teste e primeiros profissionais reais em poucas cidades.
