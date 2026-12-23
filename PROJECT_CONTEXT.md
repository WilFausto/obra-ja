# Contexto do projeto (Obra Já, nome provisório)

Este arquivo é a fonte de verdade sobre o estado do projeto. Atualize-o a cada
etapa concluída. Não dependa do histórico de conversas.

_Última atualização: 18/12/2026_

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
| 18/12 | **Design system acessível** (pedido do Wil): texto base de 18px e nada abaixo de 16px, contraste WCAG AA, botões e campos de 56px, ícone sempre com rótulo, celular primeiro com barra de navegação fixa embaixo. Regras em [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) |
| 17/12 | **Sem calendário por enquanto:** disponibilidade é um status simples (Disponível / Agenda cheia + nota curta), com lembrete periódico para o profissional confirmar. Agenda detalhada só se os dados mostrarem necessidade |

## Funcionalidades existentes

No `main` (PRs 1, 2, 3 e 5):

- Banco completo: 33 tabelas, RLS, distribuição de pedidos, propostas,
  contratação, andamento, avaliações, denúncias, anúncios (desativados).
- Telas: início, escolha do serviço (`/solicitar`), questionário guiado
  (`/solicitar/[tipo]`), login por código (`/entrar`), cadastro e painel do
  profissional, busca de profissionais (`/profissionais`), perfil público com
  pedido direto (`/profissionais/[id]`), meus pedidos (`/pedidos`) e detalhe do
  pedido com envio, comparação e aceite de propostas (`/pedidos/[id]`).
- Seed: 14 cidades e 9 tipos de serviço com questionários.
- Testes do banco com PGlite (`tests/db`) e de domínio.

Em revisão:

- PR 6: mesmo molde de página em todas as telas.
- Design system acessível (branch `claude/project-thread-x8rgb2`, inclui os
  PRs 4 e 6): tokens de cor, fonte e medidas; barra de navegação no celular;
  ícones com rótulo; formulários padronizados (`Field`, `Notice`); teste
  automático de contraste e de classes fora do padrão.

## Funcionalidades pendentes

- Teste de ponta a ponta do PR 2 (cadastro do profissional → pedido do cliente →
  pedido aparece no painel).
- Andamento do serviço e avaliação depois da conclusão.
- Fotos (Supabase Storage) no pedido e no portfólio.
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
- As migrações 0500 (busca) e 0600 (aceite com contato) precisam estar
  aplicadas no Supabase de produção; conferir antes do teste de ponta a ponta.
- As telas que exigem login (painel, meus pedidos, detalhe do pedido) usam os
  componentes do design system, mas foram conferidas só no código e nos
  testes, não em captura de tela com dados reais.

## Próximas etapas

1. Revisar e fazer o merge do PR 6 e do design system; depois, teste de ponta
   a ponta no celular (cadastro do profissional → pedido → proposta → aceite).
2. Reforma da tela inicial no estilo de app de delivery (em andamento em outra
   frente), usando os tokens do design system.
3. Andamento, avaliação e fotos (Storage).
4. Lembrete de disponibilidade e agendamento das tarefas periódicas (pg_cron).
5. Termos de uso/privacidade (LGPD) e painel admin (selo de verificado).
