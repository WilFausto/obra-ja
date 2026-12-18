# Changelog

Mudanças relevantes do Obra Já, da mais recente para a mais antiga.

## 18/12/2026: design system acessível

- Tokens de cor, tipografia e medidas em `src/app/globals.css`. As paletas e os
  tamanhos padrão do Tailwind foram removidos para garantir o padrão.
- Texto base de 18px (mínimo de 16px), títulos fluidos (`clamp`), botões e
  campos de 56px e áreas de toque de 48px.
- Celular e tablet: barra de navegação fixa embaixo, com ícone e rótulo
  (Início, Pedir orçamento, Profissionais, Entrar / Meus pedidos / Painel). O
  cabeçalho do computador ganhou links com ícone e indicação da página atual.
- Ícones em linha (`components/icons.tsx`), sem biblioteca nova.
- Formulários padronizados com `Field`, `FieldError` (erro com ícone, não só
  cor) e `Notice`. Três cópias de `choiceBox` foram unificadas.
- Foco de teclado único e visível, link "Pular para o conteúdo", zoom
  liberado e respeito a "reduzir movimento".
- Cartões com chamada de ação explícita ("Ver perfil", "Ver pedido"), notas
  com estrela e texto, etiquetas de status padronizadas.
- Teste `design-system.test.ts`: confere o contraste AA dos pares de cores e
  reprova classes fora do padrão.
- `getCurrentUser` com `cache` do React (uma consulta por requisição).

## 17/12/2026

- PR 6 (em revisão): mesmo molde de página em todas as telas.
- PR 5: propostas (enviar, comparar, aceitar e liberar o contato).
- PR 3: busca de profissionais, perfil público e pedido de orçamento direto.

## 14/12/2026

- PR 2: primeiras telas (pedido guiado, login por código, cadastro e painel do
  profissional).
- PR 1: base do projeto e banco de dados do MVP.
