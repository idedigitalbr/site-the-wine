# Handoff: construtor visual de notificações EMAIL | Executor: modelo executor

Siga o escopo e as decisões documentadas. Se houver contradição real entre esta spec e o código atual, pare somente no ponto afetado, apresente a evidência e peça esclarecimento. Não redesenhe a solução por iniciativa própria. Execute no checkout existente da `main`, preservando alterações paralelas. Não faça commit, push, PR, troca de branch ou deploy.

## Objetivo e materiais

Substituir o conteúdo inicial de **Notificações EMAIL**, em `/admin/notificacoes`, por um construtor visual de e-mails em blocos, conforme a referência, com persistência de templates, upload, prévia e envio SMTP real. O editor fica dentro do tabpanel existente, nunca em modal, drawer ou outra rota. Preservar sidebar, cabeçalho, as quatro abas, seus estados acessíveis e o funcionamento de WhatsApp, Templates e Configurações.

Materiais canônicos, relativos à raiz do repositório:

- Imagem principal: `docs/superpowers/specs/assets/email-builder-admin-2026-10-27/referencia-desktop.png`, **1586 × 992 px**; composição desktop, sem navegador visível.
- Texto integral: `docs/superpowers/specs/assets/email-builder-admin-2026-10-27/requisitos-originais.txt`.
- Esclarecimento posterior do usuário: **enviar para todos os clientes compatíveis com as variáveis utilizadas na mensagem**. Não criar seleção manual como requisito nem enviar automaticamente só por abrir o editor.

Esta entrega é especificação: nenhum código funcional, migration ou teste foi executado para implementar este construtor durante sua preparação.

## Base confirmada

Todos os caminhos de código abaixo são relativos a `next-app/`, salvo indicação contrária. Caminhos explicitamente marcados como novos devem ser criados.

- `src/components/admin/AdminNotificationsView.tsx::AdminNotificationsView` contém as quatro abas e monta `AdminNotificationQueuePanel` para ambos os canais. O contêiner externo usa `max-w-7xl`. `src/app/admin/(protected)/notificacoes/page.tsx::AdminNotificationsPage` carrega filas e configurações no servidor.
- `src/components/admin/notifications/AdminEmailTemplatesPanel.tsx` reexporta `TemplatesPanel` de `src/components/admin/AdminSystemView.tsx`. Os cinco modelos existentes têm assunto/corpo de texto, variáveis, ativo/inativo e restauração. O endpoint de edição é `PATCH /api/admin/system/templates/[id]`.
- `src/components/admin/AdminSystemView.tsx::EmailMessagePreview` é apenas uma prévia JSX de texto com logo; não constitui um renderizador HTML compartilhado com o envio. Não chamar essa prévia antiga de representação exata do novo e-mail.
- `src/server/notifications/composition.ts` usa `MockEmailProvider` e `MockWhatsAppProvider`; as filas automáticas ainda têm processamento demonstrativo. Há outbox persistente, deduplicação e transições em `src/modules/notifications/`.
- Existe transporte SMTP real em `src/server/customer-auth/smtp-mailer.ts::sendSmtpMail`, utilizado pela recuperação de senha. Aceita `{to, subject, text, html}` e resolve configuração ativa via ambiente/banco. Reutilizá-lo, sem criar outro cliente SMTP.
- `database/migrations/008_create_system_settings_and_email_templates.sql` cria o catálogo de templates. `005_create_notification_outbox.sql` e `006_add_notification_dedupe_key.sql` estabelecem a outbox. A última migration observada foi `019_remove_waitlist_notification_template.sql`.
- As buscas no código não encontraram serviço de upload/storage nem biblioteca rich text instalada. React 19, Next 16, MySQL, Zod, Lucide e CSS/Tailwind estão disponíveis. Não adicionar dependências para esta implementação.
- Clientes e reservas já existem em `customers` e `reservations`. O telefone WhatsApp não participa do público EMAIL. Os tokens originais de portal são armazenados somente como hash e não podem ser reconstruídos.
- Usar os padrões de autorização de `src/app/api/admin/notifications/route.ts` e a verificação de origem `src/server/customer-auth/origin.ts::hasTrustedOrigin` nas novas mutações.
- Branch observada: `main`, com mudanças locais extensas incluindo notificações e mapa de salão. Não sobrescrever essas mudanças. A memória registra erro TypeScript anterior no mapa; reavaliar na execução e relatar separadamente caso ainda exista.

## Decisões de produto fechadas

1. **Substituição integral, conforme esclarecimento do usuário:** remover da aba EMAIL a tela anterior de outbox, tabela/listagem e suas ações Executar lembretes, Atualizar fila e Simular envio. Não preservar a tela antiga em disclosure, histórico, subaba, rota alternativa ou botão Voltar. A única interface dessa aba será o novo construtor e seus estados de teste, confirmação e progresso. WhatsApp continua com a composição e funcionalidades atuais.
2. **Cancelar** confirma o descarte se houver alterações e reinicia o construtor com documento vazio, permanecendo na aba EMAIL. Omitir o botão **Voltar** mostrado na referência: ele não tem destino válido após a substituição integral. Não criar uma tela intermediária nem redirecionar para a antiga fila. Cancelar o rascunho não cancela mensagens cujo envio já foi confirmado.
3. Estado do rascunho fica em React no componente pai montado. Alternar abas conserva o rascunho. Não salvar destinatários, links privados ou texto personalizado no localStorage. Ao sair/recarregar com alterações, usar `beforeunload`; não implementar autosave nesta etapa.
4. Um novo documento começa com nome/assunto vazios e um bloco de texto vazio. A referência preenchida é um estado de edição, não conteúdo que deva ser enviado por padrão. Após carregar “Confirmação de reserva”, inserir seu conteúdo real; a fotografia e a ordem de blocos da referência podem ser reproduzidas pelos controles.
5. Nome interno é opcional para enviar e obrigatório para salvar como template; limite 120 caracteres. Assunto obrigatório, entre 2 e 255 caracteres, sem CR/LF. Conteúdo precisa ter pelo menos um texto não vazio, imagem concluída ou botão válido; separador/espaçamento isolados não bastam.
6. **Usar template** abre um diálogo de seleção com modelos operacionais e modelos manuais salvos. Carregar gera uma cópia independente; edição/envio nunca altera o original. Confirmar substituição se o rascunho estiver alterado.
7. **Salvar como template** sempre cria novo modelo manual. Não sobrescrever modelos operacionais nem alterar seus eventos. O salvamento persiste blocos editáveis, não somente HTML.
8. **Enviar teste** abre diálogo com um endereço. Envia exatamente o documento atual com valores fictícios, prefixo `[TESTE]` no assunto e sem público real. O teste não altera o rascunho nem substitui seus tokens pelos exemplos.
9. **Enviar notificação** calcula o público compatível no servidor e abre confirmação com contagem, critérios e exclusões. Só após confirmar cria os envios. Zero compatíveis impede confirmação. O botão não permite introduzir uma lista manual nesta etapa.
10. O envio manual novo usa SMTP real. A geração automática de confirmação, pagamento pendente, cancelamento e lembretes continua com seu comportamento atual; não ativar envio real dessas filas como efeito colateral.
11. Diferenciar **Na fila**, **Em envio**, **Aceito pelo servidor de e-mail**, **Falhou** e **Resultado incerto**. SMTP aceito não significa entrega na caixa de entrada. Não mostrar sucesso de envio ao apenas enfileirar ou simular.

## Público: compatibilidade por variáveis

Implementar uma única função de aplicação `resolveCompatibleAudience(document, now)` no servidor; o cliente não fornece e-mails nem valores personalizados para o envio definitivo.

- Extrair a união de variáveis usadas em assunto, textos, links e texto de botão, ALT de imagem. Não considerar variáveis somente listadas na interface ou no metadado legado do template.
- Examinar todos os clientes cadastrados com e-mail válido. Não filtrar por WhatsApp, não criar requisito de segmento ou consentimento de marketing para esta ferramenta operacional. A ausência de variáveis significa todos os clientes com e-mail válido.
- `customer_name`: requer nome do cliente não vazio após trim.
- `reservation_code`, `reservation_date`, `reservation_time`, `guest_count`: requerem uma reserva do próprio cliente com o respectivo campo válido; `guest_count` precisa ser inteiro positivo.
- Se houver qualquer variável de reserva, escolher **uma única reserva por cliente**, para todas as substituições: primeiro a próxima reserva cujo início seja maior ou igual a `now`; se não existir, a reserva mais recente anterior a `now`. Considerar estados `pending`, `payment_pending`, `confirmed`, `seated`, `completed`, `cancelled`, `no_show`; excluir `draft`, `hold`, `expired`. Em empate por data/hora usar maior `id`. Essa regra de contexto não muda o status nem afirma que a reserva está confirmada; o funcionário é responsável pelo conteúdo escolhido.
- Se a reserva escolhida não possuir algum campo usado, excluir o cliente; não procurar campos em reservas distintas e não inserir exemplos no lugar de dados reais.
- `private_link`: além da reserva escolhida, requer `confirmation_token_hash` existente. Emitir um alias privado novo no momento de preparar a entrega, conforme seção de links. Não usar código público como credencial nem girar o token original.
- Deduplicar e-mail normalizado por trim + lowercase. Depois da compatibilidade, entre clientes compatíveis com o mesmo e-mail manter o menor `customer.id`; a confirmação informa a contagem de duplicados excluídos. Um cliente gera no máximo uma mensagem por disparo.
- Usar timezone do estabelecimento já adotado pelo código de reservas para comparação e formatação; apresentar `DD/MM/AAAA` e `HH:mm`. Não usar timezone implícito do navegador.
- A confirmação informa total analisado, total apto, reserva de referência usada por cliente e exclusões por motivo (`email_invalido`, `nome_ausente`, `reserva_ausente`, `dados_reserva_incompletos`, `link_privado_indisponivel`, `email_duplicado`). Listar destinatários em páginas de 50; não truncar o total nem enviar só os primeiros 100.
- Nunca mostrar dados de outro cliente no preview de um destinatário. Os valores João/TW-DEMO são exclusivos da prévia fictícia e do teste.

## UI Spec

### 1. Layout geral

Manter o shell existente. A imagem traz rail escuro de aproximadamente 75px; ele é referência de contexto, não autorização para redesenhar `AdminShell`. Respeitar o alinhamento e a largura atuais do contêiner, mesmo que a referência tenha área útil maior.

Dentro do tabpanel, usar: cabeçalho do editor → campos → grade de ferramentas/editor/prévia → barra de ações. Cabeçalho com título e descrição à esquerda, Usar template e Salvar como template à direita. Não renderizar Voltar nem histórico; essa é a diferença intencional em relação à referência após o esclarecimento do usuário. Os campos ficam em uma linha no desktop: nome ~42%, assunto e inserção de variável ~58%.

Grade a partir de 1280px de viewport: `minmax(180px,.62fr) minmax(360px,1.65fr) minmax(280px,1.1fr)`, gap 16px, filhos `min-width:0`. A imagem sugere ferramentas ~18%, conteúdo ~48%, prévia ~32%; essas proporções orientam, sem expandir o contêiner global. Entre 1024 e 1279px: ferramentas em uma faixa superior, editor/prévia em duas colunas `minmax(0,1.3fr) minmax(0,1fr)`. Abaixo de 1024px: campos, ferramentas compactas, editor e prévia empilhados, nessa ordem; variáveis em disclosure. Manter controles de prévia desktop/mobile em todas as larguras.

Barra inferior `position:sticky; bottom:0`, dentro da área de conteúdo, fundo marfim opaco, borda superior e z-index local. Teste à esquerda; Cancelar e Enviar à direita. Reservar espaço inferior para não cobrir o último bloco. No telefone, botões podem ocupar duas linhas com alvos de toque de 44px. Sem `zoom`, `transform:scale` ou ocultação global de overflow para simular encaixe.

### 2. Cores

| Papel | Valor | Aplicação |
|---|---|---|
| Canvas | token `--background`, atualmente `#F7F5F0` | área de trabalho |
| Superfície | `--surface`, `#FFFFFF` | cards/campos |
| Texto | `--foreground`, `#171512` | títulos/valores |
| Secundário | `--muted`, `#686158` | apoio |
| Dourado | `--primary`, `#A98445` | ícones/variáveis/aba selecionada |
| Vinho local | `#7B203D` aproximado | ação principal do construtor e botão do e-mail |
| Vinho hover | `#64182F` | hover local |
| Borda | `--border` | cards/divisórias |

Declarar vinho apenas no módulo do construtor e renderizador do e-mail. Não mudar `--primary` global nem cores da sidebar/outras abas. Radius 6–10px e sombra leve semelhantes à referência.

### 3. Tipografia

- Reutilizar Cormorant Garamond para títulos e Albert Sans para UI, já definidos em `src/styles/reservation-tokens.css`.
- Título do editor 32px/1.15 desktop e 26px mobile; texto auxiliar 14px/1.5; títulos de painéis 15px semibold; labels/controles 13–14px; descrições de variáveis 11–12px.
- No HTML enviado, usar pilhas seguras com fallback Arial/sans-serif no corpo e Georgia/serif nos títulos. Não depender do carregamento de webfonts em clientes de e-mail.

### 4. Espaçamentos

Ritmo 4/8px, margem superior do editor 24px, gap entre seções 16–20px, padding dos painéis 14–16px, gap dos cards 8px, inputs 40px no desktop. Sem altura fixa para conteúdo de texto. Imagem de bloco com largura integral e recorte amplo; não aplicar esse crop permanentemente a toda imagem enviada pelo usuário.

### 5. Inventário de componentes

1. Cabeçalho de edição com título, descrição e ações de template, sem Voltar.
2. Campos nome/assunto e menu de variáveis ligado ao assunto.
3. Painel **Adicionar bloco**: Texto, Imagem, Botão, Separador, Espaçamento.
4. Lista **Variáveis disponíveis** com token dourado, descrição menor e affordance clicável.
5. Editor **Conteúdo do e-mail** com cards e controles subir/descer/duplicar/excluir.
6. Texto com toolbar compacta; imagem com preview e ALT; botão com texto e link.
7. **Prévia do e-mail**, ícone Eye e seletor Monitor/Smartphone; logo em topo preto, corpo claro, CTA vinho e rodapé simples.
8. Barra Teste/Cancelar/Enviar e feedback de operações.
9. Diálogos auxiliares de templates, teste, confirmação e descarte; progresso do disparo atual integrado ao construtor, sem histórico antigo.

### 6. Interações e acessibilidade

Usar ícones Lucide já instalados: ArrowLeft, Type, Image, Link, Minus, MoveVertical, ArrowUp, ArrowDown, Copy, Trash2, Braces, Eye, Monitor, Smartphone, Send, Save, FileText, LoaderCircle e ícones de formatação. Tamanho 16–20px explícito. Não exibir grip de arraste se não houver drag and drop: nesta etapa a reordenação é pelos botões e teclado, sem biblioteca de drag.

Cada controle de bloco tem nome acessível incluindo sua posição; desabilitar subir no primeiro e descer no último. Após excluir, focar o bloco vizinho ou Adicionar bloco; após duplicar, focar a cópia com novo UUID. Diálogos permitem Escape, retêm foco e o devolvem ao disparador. Status em `role=status`, erros em `role=alert`, labels vinculadas aos campos. Toolbar quebra em linhas em vez de criar rolagem horizontal.

### 7. Incertezas resolvidas

Só há referência desktop; adaptação mobile é inferida pelos breakpoints acima. Valores cromáticos vinho são aproximações locais. A foto da referência não foi fornecida separadamente: reutilizar a foto real existente `public/assets/Rodape/foto-rodape-banner.webp`, inspecionada, em vez de extrair a imagem da screenshot ou gerar outra. Logo: `siteConfig.logo` de `src/config/site.ts`. Rodapé usa nome e links reais de `src/config/social.ts`; omitir um ícone cujo destino real não exista, sem inventar rede social.

## Documento editável e renderização

Criar em `src/modules/notifications/domain/email-document.ts` os tipos discriminados e o catálogo de seis variáveis. Usar `version:1`, `blocks` (1–100), UUID por bloco e os campos a seguir:

```ts
type InlineRun = { text: string; bold?: boolean; italic?: boolean; underline?: boolean; href?: string };
type TextPart = {
  kind: 'paragraph' | 'heading' | 'bulletList' | 'orderedList';
  align: 'left' | 'center' | 'right';
  // paragraph/heading: exatamente um item; listas: um item por linha.
  items: InlineRun[][];
};
type EmailBlock =
  | { id: string; type: 'text'; parts: TextPart[] }
  | { id: string; type: 'image'; source: { kind: 'asset'; id: string } | { kind: 'restaurantBanner' }; alt: string }
  | { id: string; type: 'button'; label: string; href: string }
  | { id: string; type: 'divider' }
  | { id: string; type: 'spacer'; size: 8 | 16 | 24 | 32 };
type EmailDocument = { version: 1; blocks: EmailBlock[] };
type EmailDraft = { name: string; subject: string; document: EmailDocument };
```

- Catálogo central: nomes, tokens, labels, descrições e exemplos para `customer_name`, `reservation_code`, `reservation_date`, `reservation_time`, `guest_count`, `private_link`. Os exemplos são João, TW-DEMO-2026, 30/10/2026, 20:00, 4 e `https://example.com/minha-reserva/preview`.
- Salvar literalmente `{{nome}}`. Detectar desconhecidas e delimitadores de token incompletos em todos os campos editáveis pertinentes. Apresentar erro no campo e impedir salvar/testar/enviar até corrigir. `{{private_link}}` é a única variável aceita como URL inteira; outras variáveis podem aparecer em texto, assunto, ALT e label, não como destino de link.
- URLs de links de texto/botão: aceitar URL absoluta HTTP/HTTPS ou `{{private_link}}` sozinho. Proibir `javascript:`, `data:`, URL relativa, usuário/senha embutidos, caracteres de controle e token misturado em URL. Link inválido não chega ao envio. Imagens não aceitam URL arbitrária nem base64 persistido.
- Limites: documento JSON até 256KiB UTF-8, texto total até 50.000 caracteres, texto de botão até 120, ALT até 255 e URL até 2048. Validar no cliente por usabilidade e novamente no servidor com schema Zod estrito, inclusive tipos/enum/UUID/limites de arrays e atributos.
- Editor de texto nativo `contentEditable`, encapsulado em componente próprio. Toolbar oferece parágrafo/título simples (um nível h2), bold, italic, underline, alinhamento, listas e link. Implementar transformações DOM/Selection/Range e serialização explícita para o modelo acima; não utilizar `document.execCommand` nem salvar `innerHTML`.
- Serializador DOM aceita só p/h2/ul/ol/li/strong/b/em/i/u/a/br e wrappers de alinhamento gerados pelo próprio editor. Converter div de Enter em parágrafo. Colagem usa `text/plain`, descartando formatação externa. Nós script/style/iframe/object são descartados integralmente. Formatação não autorizada não entra no documento.
- Inserção de variável conserva a última seleção válida do assunto, texto, label/ALT ou link de botão, mesmo ao abrir o menu. Inserir no cursor, substituindo seleção; restaurar foco. Se não houver alvo anterior, inserir ao final do último bloco de texto; se não existir, criar um. No campo de link, só oferecer private_link. Tokens são texto comum editável, não chips que se convertem em exemplos salvos.
- Criar um único `renderEmailDocument(draft, values, assets, publicOrigin)` retornando `{subject, html, text}`. Ele deve construir HTML por allowlist a partir do modelo validado e escapar textos, atributos e valores substituídos. Não interpolar HTML do browser, não usar sanitização por regex. A geração restrita e o escaping constituem a sanitização do HTML final; rejeitar propriedades extras e links inválidos antes da renderização.
- E-mail HTML com tabela de apresentação de até 600px, largura 100%, estilos inline, imagens `display:block; max-width:100%; height:auto`, botão vinho e rodapé fixo. Logo e banner usam URLs absolutas. Separador com borda discreta, espaçamentos conforme enum. Gerar alternativa plain text legível com links.
- Prévia usa o mesmo HTML em iframe `srcDoc` sandbox, sem scripts/formulários/navegação externa, title acessível. Desktop usa largura fluida até 600px; Mobile 320px limitada à largura disponível. Não reduzir por transform. Usar fonte segura no iframe para refletir o envio; frontend continua com as fontes do admin.
- `publicOrigin`: usar `PUBLIC_APP_URL`, validado como origem absoluta, e fallback para origem de `siteConfig.canonical`. HTTP só em localhost/loopback no desenvolvimento. No envio real, sinalizar quando a origem for local: links/imagens não serão acessíveis fora dessa máquina. Não prometer disponibilidade pública de upload local.

## Persistência e compatibilidade

Criar migration **`database/migrations/020_create_email_builder.sql`**. Se esse número já estiver ocupado quando executar, usar o primeiro número livre seguinte mantendo o sufixo; não editar migrations históricas.

1. `system_email_templates`: adicionar `editor_document JSON NULL` e `template_scope VARCHAR(16) NOT NULL DEFAULT 'operational'`, CHECK com operational/manual. Modelos legados permanecem operational e com editor_document nulo; não transformar nem regravar seus corpos em massa.
2. Modelos manuais usam a mesma tabela: key `manual_` + UUID sem hífen, name informado, description `Modelo criado no construtor de e-mails.`, subject, body plain text, default_subject/default_body equivalentes à versão inicial, variables com apenas as efetivamente usadas, active=1, sort_order=1000, documento JSON. Não criar uma segunda tabela de templates.
3. `notification_email_assets`: id CHAR(36) PK, mime_type VARCHAR(32), content MEDIUMBLOB, byte_size INT UNSIGNED, original_name VARCHAR(255), created_at TIMESTAMP. UUID aleatório é identificador público opaco de imagem, sem informações de cliente.
4. `notification_email_messages`: id CHAR(36) PK, name VARCHAR(120), subject VARCHAR(255), document JSON, audience_snapshot JSON, audience_hash CHAR(64), created_by VARCHAR(254), confirmed_at DATETIME NULL, confirmation_expires_at DATETIME, created_at/updated_at TIMESTAMP. audience_snapshot contém IDs de cliente/reserva e e-mail escolhido; não contém tokens privados. Preparações expiram em 10 minutos. Após confirmar, o documento e público desse registro são imutáveis.
5. `notification_email_delivery_content`: outbox_id BIGINT UNSIGNED PK/FK para notification_outbox, subject VARCHAR(255), html MEDIUMTEXT, text MEDIUMTEXT, created_at TIMESTAMP. Guarda snapshot por destinatário para envio/retry consistente. Criptografar com AES-256-GCM o HTML/texto que contenha capability privada, usando o mecanismo de chave de replay existente; acrescentar campos nonce/auth_tag e flag encrypted. Não guardar token puro em JSON, logs ou resposta admin.
6. `notification_email_portal_links`: token_hash CHAR(64) PK, reservation_id BIGINT UNSIGNED FK, expires_at DATETIME, created_at TIMESTAMP; índice reservation_id. Não armazenar raw token.

O catálogo retornado por `/api/admin/system` ganha `scope` e `editorDocument` nullable em `SystemEmailTemplate`; manter o restante do contrato. `TemplatesPanel` mantém os cinco modelos operacionais no mesmo formato e acrescenta uma seção “Templates de mensagem” só se houver manuais. Para manuais, oferecer **Usar no construtor**; não alimentar o antigo textarea com JSON. Essa ação seleciona EMAIL e carrega uma cópia. Badge passa a contar o catálogo completo, sem hardcode de cinco.

`Usar template` no construtor: documentos estruturados são clonados com novos UUIDs; modelo legado vira um bloco text com parágrafos seguros a partir de body (normalizar CRLF e sequências literais de quebra já utilizadas no código). Não interpretar HTML no texto legado. Preservar subject e variáveis reais. Modelos inativos podem ser carregados manualmente com rótulo Inativo; isso não os reativa automaticamente.

`PATCH`/restauração de operational continuam iguais. Restringir `listActiveEmailTemplateKeys` a `template_scope='operational'`; salvar manual nunca cria evento automático ou reativa lista de espera. Não trazer `waitlist_available` de volta.

### Upload fechado

- Novo adapter de storage MySQL porque não há storage existente. Usar stream/leitura limitada antes de persistir; limite por imagem 2MiB, JPEG/PNG/WebP, conferir magic bytes e MIME. Rejeitar SVG, GIF, HTML e arquivos cujo conteúdo não corresponda ao formato. Limitar dimensões válidas a 8000×8000; decodificar cabeçalhos de formato no servidor sem executar conteúdo e rejeitar arquivos inconsistentes.
- Upload multipart campo `file`, até 8 uploads por documento, um por vez. Abort/substituição não podem aplicar resposta antiga ao bloco novo. Duplicar bloco reutiliza o asset, sem duplicar bytes.
- Guardar no documento só `{kind:'asset',id}`. No browser, blob URL é temporária e revogada ao desmontar/substituir. A URL pública é `/api/email-assets/[id]`, GET sem sessão, UUID estrito, Content-Type detectado, Content-Length, `X-Content-Type-Options:nosniff`, CSP sem scripts e cache immutable. Nunca servir arquivos por caminho fornecido pelo usuário.
- Remover bloco limpa referência, não apaga globalmente uma imagem que outro template ou envio ainda utiliza. Sem coletor destrutivo de arquivos nesta etapa. Aplicar limite de 20 uploads/hora por sessão admin, persistido em verificação de contagem no banco por `created_by` (adicionar coluna correspondente à tabela de assets).

### Links privados reais

Gerar alias com `randomBytes(32).toString('base64url')`, salvar apenas SHA-256 e reservation_id, expiração de 30 dias. URL `${publicOrigin}/minha-reserva/${rawToken}`. O raw token só existe em memória durante renderização e no snapshot criptografado da entrega. Em `src/server/reservations/portal.ts`, resolver o hash recebido primeiro como token original; se não existir, procurar alias válido, obter o hash original da reserva e continuar pelas funções existentes. Aplicar essa resolução em leitura e cancelamento; não enfraquecer validações/transições nem invalidar links antigos. Alias expirado/inválido responde como link inexistente. Não expor hashes originais ao cliente.

## Envio, outbox e contratos HTTP

Reutilizar `notification_outbox` para as mensagens manuais. Adicionar `manual_email` a `NotificationTemplate` e label **Mensagem personalizada** à fila. Payload manual continua compatível com o formato plano existente: `{messageId, customerId, reservationId, deliveryMode:'smtp'}` com reservationId nullable. Não incluir documento inteiro ou token ali.

Criar `SmtpEmailProvider` apenas como adapter para `sendSmtpMail`, sem cliente SMTP duplicado. No processamento, distinguir `manual_email` de modelos automáticos: manuais usam conteúdo persistido e transporte real; modelos existentes continuam com mock. `simulateNotificationDelivery` deve recusar manual_email, nunca marcar um envio real como “simulado”. O progresso do disparo atual oferece **Continuar envio** para pendentes e **Tentar novamente** para falhas, usando processamento real e confirmação específica para resultado incerto; não reutilizar a antiga tela de fila para essas ações. Envio não muda status de reserva nem dispara WhatsApp.

Remover a montagem EMAIL de `AdminNotificationQueuePanel`, a prop `initialEmailNotifications` e o carregamento `listNotifications(100, 'email')` da página/contêiner. Remover handlers e código mortos que sejam exclusivos dessa tela anterior. O painel compartilhado permanece em uso apenas por WhatsApp, sem redesenho. A substituição não apaga registros históricos do banco nem remove serviços de eventos automáticos, catálogo de templates, transporte ou outbox que o novo construtor ou outros fluxos ainda utilizam. Não criar uma segunda interface para manter as funcionalidades antigas de EMAIL.

Novos endpoints sob `/api/admin/notifications/email` (todos com sessão; mutações também origem confiável, JSON limitado e `Cache-Control:private,no-store`):

| Endpoint | Entrada | Resultado |
|---|---|---|
| `POST /preview` | `{draft}` | `{subject,html,text,usedVariables}` fictícios, sem persistência |
| `POST /templates` | `{draft}` | 201 com template manual persistido; refresh do catálogo |
| `POST /assets` | multipart file | 201 `{id,url,mimeType,byteSize}` |
| `POST /test` | `{draft,to,requestId}` | SMTP real para endereço validado; `{status:'accepted'}` só após aceitação |
| `POST /prepare` | `{draft,requestId}` | valida e congela candidato por 10min; `{messageId,audienceHash,counts,expiresAt}` |
| `GET /messages/[id]/audience?page=1` | — | confirmação paginada 50 itens, motivos e contagens do snapshot |
| `POST /messages/[id]/send` | `{audienceHash}` | 202 `{messageId,queued,total}`; confirmação explícita/idempotente |
| `GET /messages/[id]` | — | contagens pendentes/em processamento/aceitas/falhas/incertas |
| `POST /messages/[id]/process` | `{limit:1}` | processa uma pendente manual desse disparo, retorna status/contagens |

Prefixos da tabela são relativos a `/api/admin/notifications/email`; a rota pública de assets está na seção Upload. Usar schemas compartilhados e erros consistentes: 400 entrada inválida + fields; 401 sessão; 403 origem; 404 recurso; 409 público mudou/expirou ou operação incompatível; 413 limite de tamanho; 422 zero compatíveis; 503 SMTP/storage indisponível. Não devolver credenciais nem mensagens SMTP brutas ao browser.

- `requestId` UUID nas preparações/testes, exclusivo por operação e escopo de admin; persistir ledger de teste na mesma tabela de messages com `kind` (`test`/`broadcast`), `request_id` unique, `test_recipient` nullable. Repetir mesma chave com mesmo hash de documento não cria nova operação; conteúdo diferente retorna 409. Teste usa outbox manual e conteúdo sample, não muda audience real.
- Em `send`, transação faz lock do message, verifica TTL/confirmed_at/hash e recalcula público. Se qualquer ID/email/reserva/contexto usado mudar desde prepare, retornar 409 exigindo nova confirmação. Hash inclui draft e valores resolvidos, não só contagem. Repetir send de mensagem já confirmada retorna seus IDs/contagens, sem duplicar.
- Criar uma outbox por destinatário com dedupe `manual-email:${messageId}:${customerId}` e conteúdo renderizado com dados do snapshot confirmado. Inserções em lotes de 100 dentro da mesma transação, sem limite arbitrário para o público total; não enviar SMTP enquanto a transação estiver aberta.
- Após 202, o browser inicia chamadas `process` com concorrência máxima 2 e mostra progresso no construtor. Cada chamada reivindica atomicamente uma outbox, reutilizando a transição existente, antes de enviar. Ao trocar aba, processamento pode continuar enquanto o componente pai estiver montado; ao fechar o browser, pendentes ficam persistidas e são retomadas pelo job. Não depender da tela antiga nem implementar histórico adicional para retomar envios.
- Criar entrada interna `POST /api/internal/jobs/notifications/email-deliveries`, com o mesmo header `x-notification-job-secret` e comparação constante da rota de lembretes, processando somente manual_email, até 20 pendentes por execução com concorrência 2. Criar `scripts/run-email-deliveries.mjs` pelo padrão de `run-reminders.mjs` e script npm `jobs:email-deliveries`. Não criar agendamento no SO ou produção sem pedido; documentar que esse comando é a opção de drenagem sem browser.
- Cada chamada SMTP tem timeout existente. Falha conclusiva vira failed, erro público amigável. Processo interrompido ou conexão perdida após possível aceitação gera resultado incerto (armazenar código `delivery_uncertain` em last_error e status failed); não fazer retry automático nesse caso. Após 5min em processing, recuperação marca incerto, nunca pending. Avisar risco de duplicação antes de retry manual de resultado incerto. SMTP não fornece exatamente uma entrega; não prometer isso.
- Para distinguir essa falha sem inferência no browser, estender `src/server/customer-auth/smtp-mailer.ts` com erro tipado que indique a fase (`connect`, `auth`, `envelope`, `data`, `accepted`). Preservar a assinatura de entrada e o comportamento da recuperação de senha. Resposta negativa explícita de DATA é falha conclusiva; perda de conexão depois de transmitir DATA e antes da resposta é incerta. O adapter manual mapeia isso para erro público, sem expor o diálogo SMTP.
- Para `POST /test`, processar a única outbox imediatamente com o mesmo adapter; retry da mesma requestId devolve status persistido. Aplicar máximo 5 testes por minuto/admin usando ledger e 429. Sucesso do teste não dispara o público.

## Módulos e arquivos

Criar arquivos por responsabilidade; nomes abaixo são decisões, não estruturas preexistentes:

| Arquivo/módulo | Responsabilidade e entradas |
|---|---|
| `src/modules/notifications/domain/email-document.ts` **novo** | tipos, constantes de blocos e catálogo único das seis variáveis |
| `src/modules/notifications/domain/email-renderer.ts` **novo** | renderEmailDocument, escaping, plain text e shell compartilhado; sem imports React/Next/DB |
| `src/modules/notifications/schemas/email-builder-schema.ts` **novo** | schemas/limites/token/link compartilhados |
| `src/modules/notifications/application/email-builder-ports.ts` **novo** | interfaces de templates, assets, audiência e mensagens; separar de implementações SQL |
| `src/modules/notifications/application/resolve-email-audience.ts` **novo** | resolveCompatibleAudience com regra fechada desta spec, recebendo repositório e relógio |
| `src/modules/notifications/application/manage-email-message.ts` **novo** | preparar, confirmar/idempotência, salvar template e teste; injetar adapters |
| `src/modules/notifications/infrastructure/mysql-email-builder-repository.ts` **novo** | persistência/catalogação/ledger/transações; dividir em assets/audience/messages se exceder limites de complexidade |
| `src/modules/notifications/infrastructure/smtp-email-provider.ts` **novo** | adapter fino de transporte; receber função sendMail injetada pela composição, sem importar server dentro do domínio |
| `src/server/customer-auth/smtp-mailer.ts` **existente** | classificar fase/resultado SMTP em erro tipado para o adapter; preservar recuperação de senha |
| `src/server/notifications/email-builder.ts` **novo** | composição SQL/SMTP/relógio/origem e wrappers chamados pelas rotas |
| `src/server/notifications/email-assets.ts` **novo** | validação binária limitada e adapter MySQL de upload/consulta |
| `src/server/notifications/email-private-links.ts` **novo** | geração/lookup de aliases e criptografia de conteúdo sensível |
| `src/components/admin/notifications/EmailBuilderPanel.tsx` **novo** | estado do documento, async actions, progresso do disparo atual e composição; props templates e onTemplateSaved; sem initialNotifications/onShowHistory |
| `EmailBuilderHeader.tsx`, `EmailBlockPalette.tsx`, `EmailBlockList.tsx`, `EmailBlockCard.tsx` **novos no mesmo diretório** | cabeçalho/campos, catálogo/variáveis, lista/reordenação e card; callbacks explícitos para reducer |
| `EmailRichTextEditor.tsx`, `email-editor-dom.ts` **novos no mesmo diretório** | DOM/Selection/Range e conversão bidirecional AST; não misturar chamadas de rede |
| `EmailBlockFields.tsx` **novo no mesmo diretório** | formulários de image/button/divider/spacer, upload e ALT |
| `EmailBuilderPreview.tsx` **novo no mesmo diretório** | preview 250ms debounce, AbortController e descarte de resposta antiga; preserve último resultado válido com erro do rascunho visível |
| `EmailBuilderDialogs.tsx`, `EmailAudienceConfirmation.tsx` **novos no mesmo diretório** | diálogos auxiliares e confirmação/progresso; resumo real do público |
| `EmailBuilder.module.css` **novo no mesmo diretório** | layout e tokens locais da UI Spec; nenhum seletor global genérico |
| `AdminNotificationsView.tsx` e `src/app/admin/(protected)/notificacoes/page.tsx` **existentes** | substituir integralmente composição EMAIL, remover initialEmailNotifications e sua consulta, conservar estado rascunho/navegação e refresh de templates |
| `AdminSystemView.tsx`, `modules/system/application/ports.ts`, `infrastructure/mysql-system-repository.ts`, `schemas/system-schema.ts` **existentes** | campos opcionais/scope, catálogo unificado e pequeno ramo para manuais; preservar edição/restauração operational |
| `modules/notifications/application/ports.ts`, `domain/notification.ts`, `application/process-notification.ts`, `server/notifications/composition.ts` **existentes** | extensão manual isolada e discriminada, claims/retry existentes e labels por modo |
| `AdminNotificationQueuePanel.tsx` **existente** | conservar apenas o uso atual de WhatsApp; retirar lógica exclusiva da montagem EMAIL que ficar morta, sem adicionar histórico manual |
| `server/reservations/portal.ts` **existente** | lookup de alias antes de reutilizar leitura/cancelamento existentes, mantendo tokens antigos |
| Rotas novas da tabela HTTP | `src/app/api/admin/notifications/email/.../route.ts`, runtime nodejs, auth/schema/composição/respostas, sem SQL na rota |
| Rotas novas pública/interna | `src/app/api/email-assets/[id]/route.ts` e `src/app/api/internal/jobs/notifications/email-deliveries/route.ts` |
| Migration e script novos | arquivo 020 descrito acima, `scripts/run-email-deliveries.mjs`, entrada npm jobs:email-deliveries |

Não gerar um componente monolítico. No reducer, operações insert/update/move/duplicate/remove geram estado imutável; duplicação clona conteúdo e recria id. Abrir menu não marca rascunho como alterado; editar assunto/nome/blocos marca. Durante upload, salvar/testar/enviar ficam bloqueados; reordenar não cancela upload por identidade de bloco. Em falha de rede, preservar documento inteiro e oferecer nova tentativa.

## Ordem de execução

1. Sincronizar CodeGraph/memória exigidos pelo projeto e confirmar que os símbolos Base continuam válidos. Inspecionar novas alterações locais sem descartá-las. Ler referência e requisitos canônicos.
2. Criar tipos, schemas, catálogo, renderer e adapter de conversão legado. Pronto quando documento round-trip preserva tokens/formatação e HTML produzido não aceita conteúdo arbitrário.
3. Criar migration e adapters de templates/assets/audiência/mensagens. Aplicar migration somente no ambiente autorizado e verificar permissões; não substituir credenciais nem fingir que foi aplicada quando falhar. Os cinco templates existentes devem permanecer íntegros.
4. Implementar público compatível, snapshot, confirmação, conteúdo personalizado, alias e integração de portal. Pronto quando dois clientes nunca compartilham valores/links e repetição de confirmação não duplica outbox.
5. Ligar adapter SMTP real somente a manual_email, teste e job; verificar com transporte substituto antes de qualquer envio externo. Não mandar e-mails reais durante desenvolvimento sem destinatário de teste explicitamente autorizado.
6. Implementar módulos de UI em lotes: cabeçalho/ferramentas → cards/rich text/uploads → preview → templates → confirmação/envio/progresso. Remover a composição e ações da tela EMAIL antiga. Reusar componentes e tokens existentes.
7. Integrar ao tabpanel EMAIL, pequenas extensões necessárias de Templates e contagem, sem alterar as outras abas visualmente. Conferir todos os estados de loading, upload/erro, salvando/salvo, testando/aceito, público vazio, confirmando, fila/progresso, parcial, falha e incerto.
8. Realizar aceite funcional/visual abaixo. Registrar limitações e evidências e atualizar memória com o estado realmente entregue.

## Aceite e verificação na implementação

Esta spec não autoriza envio real de massa durante validação. Usar adapter SMTP substituto e banco isolado para exercitar disparos; um envio real de teste só para endereço autorizado pelo usuário. Não modificar reservas/clientes reais para simular compatibilidade.

- Ao abrir `/admin/notificacoes`, EMAIL está selecionada com o construtor embutido, cabeçalho e quatro abas preservados. Não existem nessa aba a antiga outbox/tabela, Histórico de envios, Executar lembretes, Atualizar fila ou Simular envio; não há botão para retornar à tela removida. Cancelar reinicia apenas o rascunho. WhatsApp mantém suas ações atuais.
- Texto aceita todos os formatos definidos; cursor/seleção sobrevivem ao menu de variáveis; tokens persistem literalmente após salvar/reabrir. Duplicar/reordenar/apagar funciona sem colidir IDs. Imagem pode ficar em qualquer posição; upload/substituição/ALT e falha de arquivo funcionam.
- Carregar modelo não muda original; salvar manual persiste JSON e reaparece no picker e na seção manual de Templates após recarga. Legados continuam editáveis/restauráveis, e ativo/inativo segue controlando os eventos existentes. Lista de espera continua removida.
- Prévia e HTML entregue são produzidos pelo mesmo renderer, com dimensões desktop/mobile verificáveis. Valores reais só aparecem no snapshot individual, nunca no template salvo.
- Sem variáveis: todos com e-mail válido, deduplicados. Só customer_name: excluir nome vazio. Variáveis de reserva: excluir ausência de contexto/campos e usar a regra única de seleção. private_link: excluir reserva sem credencial; alias válido abre o portal e expiração falha; links originais continuam válidos. Assunto também altera compatibilidade.
- Preparação mostra total correto além de 100 clientes; confirmação de público modificado exige recalcular. Zero compatíveis bloqueia. Repetição de send/test/requestId/claims simultâneos não cria envios adicionais. Aceitação parcial e falha SMTP têm contagens/status honestos; pending persiste após fechar o browser e job retoma somente manuais.
- Validar scripts/atributos/URLs perigosos, colagem HTML, schema adulterado, arquivos falsos, upload grande, token desconhecido, erro 401/403, origem inválida e tentativa de simular manual_email. Não retornar conteúdo privado pelas consultas de status, público ou APIs legadas de listagem.
- Rodar, a partir de `next-app/`, os comandos existentes: `npm run typecheck`, `npm run lint`, `npm test`, `npm run verify:architecture`, `npm run verify:complexity`, `npm run build`; executar `git diff --check` na raiz. Se houver falha alheia preexistente, citar arquivo/evidência e não declará-la aprovada. Não adicionar testes que apenas procurem strings de implementação; verificar comportamento real pelo nível disponível.
- Comparar screenshot da implementação em **1586×992** com a referência. Conferir também **1900×1000**, **1280×720**, **1024×768**, **390×844** e **360×640**. A referência é direcional quando conflitar com a largura/tokens existentes; registrar diferenças intencionais.
- Capturar e inspecionar crops da toolbar/cursor/variáveis, junção editor/prévia e ações inferiores, além de estado com texto longo, muitos blocos, diálogo aberto e upload/erro. Verificar foco, zoom de texto/viewport estreito, footer alcançável e ausência de overflow horizontal dentro dos painéis e na página. Não declarar screenshot/mobile verificados sem inspeção real.

**Pare se:** não for possível preservar os contratos atuais com as extensões aditivas descritas; autorização/permissões de migration impedirem a persistência; ou o código tiver um serviço de editor/storage já existente que contradiga a Base. Informe a evidência e a parte afetada, sem reescrever arquitetura ou inventar SMTP/storage externo.

**Relato final do executor:** arquivos/módulos entregues, migrations efetivamente aplicadas, comportamento de público e envio, comandos/resultados, screenshots/crops/estados realmente inspecionados e limitações. Distinguir conteúdo enfileirado, simulado e aceito por SMTP. Não declarar envio real se só usou adapter substituto. Registrar memória sem conteúdo de clientes, credenciais ou tokens.
