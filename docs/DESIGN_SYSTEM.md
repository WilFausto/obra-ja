# Design system do Obra Já

O público inclui muita gente com pouca familiaridade com tecnologia: pedreiros,
pintores, clientes mais velhos, quem usa um celular simples com a tela trincada
no sol da obra. Por isso o padrão é este:

- **Texto grande:** o texto normal tem 18px e nada fica abaixo de 16px.
- **Alto contraste:** todo texto atinge WCAG AA (4,5:1). Bordas de campos e
  marcadores de estado atingem 3:1.
- **Toque fácil:** botões e campos têm 56px de altura e links, abas e opções
  têm no mínimo 48px.
- **Ícone sempre com texto:** nenhum ícone aparece sozinho como única
  informação.
- **Um caminho por tela:** um botão principal por tela ou cartão, com
  linguagem simples.
- **Celular primeiro:** a tela é pensada para 360px e cresce até o computador.
  No celular, o menu fica numa barra fixa embaixo, como num aplicativo.

Os tokens ficam em [`src/app/globals.css`](../src/app/globals.css). As classes
prontas ficam em [`src/components/ui.ts`](../src/components/ui.ts). O teste
[`design-system.test.ts`](../src/components/design-system.test.ts) confere o
contraste e reprova classes fora do padrão.

## Cores

As paletas padrão do Tailwind (`teal`, `zinc`, `red`...) foram **removidas** do
tema. Só existem os tokens abaixo. Para mudar a cor da marca, basta trocar a
escala `brand` no `globals.css`.

| Token | Uso |
| --- | --- |
| `brand-50` … `brand-950` | Marca (verde-petróleo). `brand-700` nos botões, `brand-800` nos links, `brand-50` nos destaques |
| `ink` | Títulos e texto principal |
| `ink-soft` | Texto de apoio (descrições, corpo de cartões) |
| `ink-muted` | Informação secundária (cidade, data). É o tom mais claro permitido para texto |
| `placeholder` | Exemplo dentro de campos |
| `canvas` | Fundo da página |
| `surface` / `surface-muted` / `surface-sunken` | Cartões e campos / blocos neutros / trilho das abas |
| `line` | Borda decorativa de cartões e divisórias |
| `line-strong` | Borda de campos e opções (3:1) |
| `success-*`, `warning-*`, `danger-*` | Disponível, agenda cheia e erros |

## Tipografia

Fonte Geist. Os tamanhos de título usam `clamp()`, então crescem sozinhos do
celular ao computador, sem precisar de `sm:`.

| Classe | Tamanho | Uso |
| --- | --- | --- |
| `text-caption` | 16px | O menor tamanho: dicas, datas, etiquetas |
| `text-body` | 18px | Padrão do `<body>`, campos e botões |
| `text-lead` | 20px | Títulos de cartão, introdução da página |
| `text-title` | 22–26px | Títulos de seção (`<h2>`) e preço |
| `text-headline` | 30–40px | Título da página (`<h1>`) |
| `text-display` | 34–52px | Só a capa |
| `text-nav` | 14px | **Exceção:** rótulos da barra do celular, sempre abaixo de um ícone de 24px |

`text-xs`, `text-sm`, `text-base`, `text-lg` e `text-xl` não existem.

## Medidas

| Token | Valor | Uso |
| --- | --- | --- |
| `min-h-touch` | 48px | Links, abas, opções, caixas de seleção |
| `min-h-touch-lg` | 56px | Botões e campos |
| `h-nav` | 76px | Barra do celular (mais a área do gesto do iPhone) |
| `max-w-page` | 1024px | Largura máxima do conteúdo |
| `max-w-reading` | 768px | Coluna de formulários e detalhes |
| `rounded-control` / `rounded-card` | 12px / 16px | Controles / cartões |

O espaçamento segue a grade de 4px do Tailwind. Entre seções use `gap-6`
(celular) e `gap-8` (computador), como o `Page` já faz.

## Componentes

| Onde | O quê |
| --- | --- |
| `components/page.tsx` | `Page` (largura e margens), `PageHeader` (voltar, categoria, título, descrição), `HireModeTabs`, `SectionTitle`, `Loading` |
| `components/ui.ts` | `btnPrimary`, `btnSecondary`, `btnLink`, `btnBlock`, `textLink`, `input`, `textarea`, `label`, `hint`, `choiceBox`, `checkbox`, `checkRow`, `card`, `cardLink`, `cardGrid`, `cardTitle`, `cardAction`, `eyebrow`, `meta`, `price`, `badge.*`, `notice.*` |
| `components/form.tsx` | `Field` (rótulo + dica + campo + erro), `FieldError` (erro com ícone), `Notice` (aviso de informação, atenção ou erro) |
| `components/icons.tsx` | `Icon`: ícones em linha (desenhos do Lucide, licença ISC), sem biblioteca extra |
| `components/nav.tsx` | `TopNav` (computador) e `BottomNav` (celular e tablet, até 1024px) |
| `components/provider-badges.tsx` | `AvailabilityBadge`, `VerifiedBadge`, `Rating` |

## Regras para telas novas

1. Comece pela tela de 360px. Teste também em 768px e 1280px. Nada pode gerar
   rolagem horizontal.
2. Use `Page` e `PageHeader`. Não crie outro cabeçalho de página.
3. No celular, o botão principal ocupa a largura toda (`btnBlock`).
4. Campo de formulário sempre com `Field`. Se for opcional, use `optional` em
   vez de escrever "(opcional)" no rótulo. O erro aparece em texto, com ícone,
   e não só pela cor vermelha.
5. Ícone sempre acompanhado de texto visível. Use `aria-hidden`, que o `Icon`
   já aplica.
6. O foco do teclado é global (contorno de 3px). Não use `outline-none` sem
   colocar outro indicador no lugar.
7. Precisa de uma cor nova? Crie o token no `globals.css` e coloque o par
   texto/fundo no teste de contraste.
8. Escreva como se fala: "Pedir orçamento", "Agenda cheia", "Voltar". Evite
   termos técnicos ("submeter", "status", "dashboard").
