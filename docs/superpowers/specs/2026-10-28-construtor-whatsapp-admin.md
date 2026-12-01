# Handoff: construtor de mensagens na aba Notificações WhatsApp | Executor: modelo executor

Siga o escopo e as decisões deste documento. Se encontrar contradição real entre estes contratos e o código atual, pare apenas no ponto afetado, apresente a evidência e peça esclarecimento; não redesenhe a solução por conta própria. Esta é uma spec autossuficiente. A spec anterior de WhatsApp, datada de 2026-10-27, fica preservada como documento anterior e não deve orientar esta execução.

## Objetivo e escopo

Substituir integralmente o conteúdo atual do tabpanel `Notificações WhatsApp`, dentro de `/admin/notificacoes`, por um construtor funcional de mensagem com cabeçalho, corpo, rodapé, botões, variáveis, templates persistidos e prévia. A interface deve reproduzir a organização da referência visual e aproveitar a estrutura já implementada de Notificações EMAIL como referência adicional.

O editor funciona sem provedor. Nesta entrega não há envio externo, credenciais, configuração de WhatsApp, QR Code, webhook, aprovação de template, seleção de fornecedor nem integração com Meta/Twilio/Evolution/Z-API. Os nomes das categorias são internos ao The Wine. “Preparada” significa estrutura validada e persistida, nunca entrega realizada.

Preservar cabeçalho, sidebar e quatro abas. EMAIL, Templates e Configurações mantêm seus fluxos e aparência, exceto a extração estritamente necessária das variáveis e do serviço de imagens compartilhados. Não transformar o editor em página separada ou modal. Não adicionar o botão “Voltar” da imagem: não existe uma nova etapa de navegação. Cancelar reinicia o rascunho no mesmo tabpanel, mediante confirmação de descarte quando necessário.

Trabalhar no checkout local `main`, preservando o working tree sujo. Não criar branches/worktrees, commit, push ou PR. Não executar testes durante a leitura desta spec; os comandos abaixo são para a implementação.

## Referências e fatos confirmados em 2026-10-28

- Imagem principal: `docs/superpowers/specs/assets/whatsapp-builder-admin-2026-10-28/referencia-desktop.png`, desktop de 1586 × 992. Texto original integral: `docs/superpowers/specs/assets/whatsapp-builder-admin-2026-10-28/requisitos-originais.txt`.
- Referência de engenharia/UI existente: `next-app/src/components/admin/notifications/EmailBuilderPanel.tsx::EmailBuilderPanel`, com título, ações de template, ferramentas à esquerda, editor central, preview e ações inferiores. Reutilizar identidade e composição, não copiar o componente monolítico, seus comentários que desabilitam lint, fallback de persistência, modelo livre de blocos ou comportamento de envio.
- `next-app/src/components/admin/AdminNotificationsView.tsx::AdminNotificationsView` controla quatro abas e atualmente usa `AdminNotificationQueuePanel` para WhatsApp e `EmailBuilderPanel` para EMAIL. `refreshSystem` recarrega a configuração por `/api/admin/system`.
- `next-app/src/app/admin/(protected)/notificacoes/page.tsx` ainda carrega a fila WhatsApp. Esse carregamento/prop será removido da página e da view ao substituir o tabpanel; preservar os dados históricos e os serviços existentes.
- `next-app/src/modules/notifications/domain/email-document.ts` contém as seis `emailVariables` e `previewValues`. Os labels estão duplicados em `EmailBuilderPanel.tsx::variableLabels`. Centralizar metadados preservando os exports usados por EMAIL.
- O catálogo atual é `system_email_templates`, criado pela migration 008; a migration 020 acrescenta `editor_document` e `template_scope`. `SystemEmailTemplate` em `next-app/src/modules/system/application/ports.ts` possui `scope?` e `editorDocument?`. A tabela exige `subject`, `body`, `default_subject` e `default_body` não nulos.
- `next-app/src/modules/system/infrastructure/mysql-system-repository.ts::MysqlSystemRepository.getSystem` lê esse catálogo e possui fallback de consulta para schema antigo. Não usar esse fallback como autorização para esconder falha de migration do novo editor.
- Há upload real de JPEG/PNG/WebP em `next-app/src/app/api/admin/notifications/email/assets/route.ts`, armazenamento em `notification_email_assets` da migration 020 e leitura pública em `next-app/src/app/api/email-assets/[id]/route.ts`. O upload atual limita 2 MiB e verifica assinatura de arquivo. Não há suporte apropriado confirmado a vídeo/documento nessa infraestrutura de notificações. `floor_plan_assets` pertence ao mapa e não será usado pelo editor.
- `next-app/src/modules/notifications/application/ports.ts::WhatsAppProvider` recebe `WhatsAppNotification` de eventos; o único adapter encontrado é `next-app/src/modules/notifications/demo/mock-whatsapp-provider.ts::MockWhatsAppProvider`, que resolve sem envio. `process-notification.ts` pode marcar notificações como sent após esse mock. Não chamar esse caminho para mensagens do novo editor.
- Telefone: reutilizar `next-app/src/modules/notifications/domain/whatsapp-recipient.ts::resolveWhatsAppRecipient` e helpers de `next-app/src/modules/account-settings/domain/account-settings-schema.ts` (`formatWhatsAppPhoneInput`, `extractNationalPhoneDigits`, validação brasileira existente).
- Auth administrativa: `next-app/src/server/admin/auth.ts::requireAdminSession`, `AdminAuthError`. Validação de origem disponível em `next-app/src/server/customer-auth/origin.ts::hasTrustedOrigin`.
- Fontes/tokens: `next-app/src/styles/reservation-tokens.css`, Cormorant Garamond nos títulos, Albert Sans nos controles, fundo claro, cards brancos, bordas quentes e dourado `#A98445`. Ícones genéricos de `lucide-react`; marca WhatsApp em `next-app/src/components/icons/SocialIcons.tsx::WhatsAppIcon`.
- As migrations 020 e 021 já existem no checkout. Criar a nova como `022_create_whatsapp_builder.sql`; se esse número tiver sido ocupado até a execução, usar o próximo número livre sem alterar migrations existentes.

## Decisões de produto fechadas

1. Editor com uma única instância de cada seção na ordem cabeçalho → corpo → rodapé → botões. Corpo sempre presente. Cabeçalho, rodapé e botões opcionais. Os itens da paleta habilitam/rolam/focam sua seção; clicar novamente não duplica seções.
2. Rascunho inicial: nome vazio, categoria confirmação, cabeçalho sem mídia, corpo com o exemplo abaixo, rodapé habilitado com agradecimento e um botão URL “Ver minha reserva” com `{{private_link}}`. A imagem do restaurante poderá ser carregada pelo usuário; não apresentar um arquivo fictício como upload concluído.
3. Usar template abre um diálogo seletor apenas de templates WhatsApp. Carregar clona a estrutura; não altera o original. Se houver alterações locais, confirmar substituição. Salvar como template cria sempre uma nova linha com chave única; não sobrescreve todos os modelos sob uma única chave como `manual_whatsapp`.
4. Nome interno é opcional para preparar/testar; obrigatório com 2–120 caracteres para salvar template. Não aparece no preview da mensagem enviada. Categoria padrão `reservation_confirmation`, com cinco eventos existentes e `general_communication`.
5. Teste: validar localmente e no servidor, solicitar telefone em diálogo pequeno e retornar estado `provider_not_configured`; não persistir telefone, não acionar mock, não criar outbox e não afirmar envio. Manter o diálogo/serviço preparados para extensão futura.
6. Enviar notificação: validar e persistir uma preparação sem destinatários e sem enviar; retornar “Notificação preparada. Configure um provedor de WhatsApp antes de enviar notificações.” Não calcular audiência, criar tarefas de envio, enfileirar em `notification_outbox` ou resolver links privados reais nesta etapa. O pedido atual limita o trabalho à construção; a escolha de audiência do EMAIL não é transplantada para WhatsApp.
7. Repetir Enviar sem mudança reutiliza a mesma preparação da sessão via idempotency key. Após editar gera nova chave. Enquanto pendente desabilitar a ação. Salvar template e preparar são estados diferentes; nenhum deles é “enviado”.
8. Cancelar restaura o estado inicial, fecha diálogos, limpa feedback e seleção de template, e continua na aba WhatsApp. Confirmar descarte quando o draft difere do baseline. Cancelar o diálogo de confirmação preserva tudo. Templates carregados/salvos definem baseline; preparar não apaga as alterações nem o documento.
9. Mudança de aba preserva o rascunho em memória porque o componente permanece montado nos tabpanels existentes. Não implementar autosave ou armazenamento de dados em localStorage. Confirmar descarte em reload/saída de página por `beforeunload` quando dirty; não bloquear cliques internos sem necessidade.

Corpo inicial literal:

```text
Olá, {{customer_name}}!

Sua reserva no The Wine está confirmada para {{reservation_date}} às {{reservation_time}}.

Código da reserva: {{reservation_code}}
Pessoas: {{guest_count}}

Acesse o link para acompanhar os detalhes.
```

## Contratos de domínio

Criar tipos puros, sem React/Next/MySQL, em `src/modules/notifications/domain/whatsapp-document.ts`:

```ts
type WhatsAppCategory =
  | 'reservation_confirmation' | 'reservation_payment_pending'
  | 'reservation_reminder_24h' | 'reservation_reminder_3h'
  | 'reservation_cancellation' | 'general_communication';
type WhatsAppHeader =
  | { type: 'none' }
  | { type: 'image'; assetId: string | null }
  | { type: 'video'; assetId: string | null }
  | { type: 'document'; assetId: string | null };
type WhatsAppButton =
  | { id: string; type: 'url'; label: string; url: string }
  | { id: string; type: 'phone'; label: string; phone: string }
  | { id: string; type: 'quick_reply'; label: string };
type WhatsAppDocument = {
  version: 1; channel: 'whatsapp'; category: WhatsAppCategory;
  header: WhatsAppHeader; body: string; footer: string | null;
  buttons: WhatsAppButton[];
};
type WhatsAppDraft = { name: string; document: WhatsAppDocument };
type WhatsAppPreparedResult = {
  id: string; status: 'prepared'; providerStatus: 'not_configured';
  usedVariables: string[];
};
```

As categorias operacionais devem ser derivadas de `notificationTemplates` filtrando os cinco eventos de reserva, acrescentando apenas `general_communication` no catálogo do builder. Labels portugueses centralizados. Não adicionar `manual_whatsapp` ao enum de eventos nem modificar `WhatsAppProvider` existente: a preparação não é um evento processável da outbox.

Criar `notification-variables.ts` como fonte única: catálogo readonly com `key`, `label`, `description`, `previewValue`, `allowedFields`. Exports `notificationVariables`, `notificationVariableKeys`, `notificationPreviewValues`, `extractNotificationVariables(texts)` e `replaceNotificationVariables(text, values)`. Os seis tokens e amostras são: customer_name/João; reservation_code/TW-DEMO-2026; reservation_date/30/10/2026; reservation_time/20:00; guest_count/4; private_link/https://example.com/minha-reserva/demo. Amostras nunca são persistidas no lugar de tokens.

Campos compatíveis: body, footer e label aceitam os cinco tokens textuais; `private_link` também pode entrar no corpo/rodapé e é o único token permitido no campo URL. Nome interno, telefone, categoria e referência de mídia não aceitam tokens. Para impedir duplicação, `email-document.ts` importa/reexporta aliases `emailVariables`, `EmailVariable`, `previewValues` mantendo o contrato atual; `EmailBuilderPanel` troca apenas `variableLabels` pela fonte central. Não mudar a inserção/edição de EMAIL nesta tarefa.

### Limites internos e validação

Centralizar `whatsappEditorPolicy`: bodyMaxLength=4096, footerMaxLength=1024, maxButtons=3, buttonLabelMaxLength=60, nameMaxLength=120, urlMaxLength=2048, imageMaxBytes=2097152. São limites temporários da interface, não regras ou capacidades de qualquer fornecedor. Não espalhar números nos componentes. A política é argumento opcional da validação, permitindo substituição futura sem dependência de um SDK.

Usar Zod já instalado em `src/modules/notifications/schemas/whatsapp-builder-schema.ts`; schemas estritos do documento e de cada endpoint, discriminated unions e arrays limitados. Validar strings por comprimento incluindo tokens, normalizar CRLF para LF e preservar acentos, emojis e quebras. Corpo deve possuir conteúdo além de espaços; 20 caracteres é recomendação visual, não mínimo impeditivo. Rejeitar caracteres NUL e HTML inserido como conteúdo de editor; nunca interpretar strings como HTML.

Tokenizar `{{...}}` em todos os campos editáveis. Tokens desconhecidos, incompletos, campos incompatíveis e duplicação de IDs de botão retornam erro por path. Não apagar silenciosamente variáveis desconhecidas. `extractWhatsAppUsedVariables` deduplica e ordena pelo catálogo, varrendo corpo, rodapé e labels/URLs de botões; não varre JSON inteiro ou nome interno.

URLs: aceitar URL absoluta http/https sem usuário/senha ou exatamente `{{private_link}}`; rejeitar javascript/data/file, relativa, URL vazia e composição de variável com prefixo/sufixo. Não efetuar fetch da URL. Telefone: usar os validadores brasileiros existentes e armazenar formato canônico retornado por `resolveWhatsAppRecipient`; bloquear telefone vazio/inválido no botão telefonar e no diálogo de teste. Texto e campos obrigatórios dos botões devem estar preenchidos. Máximo de três botões é UX substituível, não aprovação externa.

Cabeçalho imagem exige assetId existente, JPEG/PNG/WebP válido e upload concluído. Cabeçalho none não mantém referência escondida; trocar/remover limpa referência no draft, sem apagar blob persistido ou arquivo de outro template. Vídeo/documento permanecem no tipo e na UI desabilitados com motivo acessível “Disponível quando houver suporte a esse arquivo”; servidor rejeita uso deles com `unsupported_media_type`, inclusive em template adulterado. Não criar suporte parcial por URL nem base64.

## UI e interação

Criar módulos pequenos sob `src/components/admin/notifications/whatsapp/`. Reutilizar classes e tokens do admin e componentes de diálogo existentes se houver; caso não haja, usar `<dialog>` com título acessível, focus inicial, Escape, foco preso e retorno ao acionador. Não adicionar biblioteca.

### Layout a partir da imagem e do EMAIL

- Manter o header da página e a tablist de `AdminNotificationsView`. A nova seção começa 24–28 px abaixo da borda das abas com título “Criar notificação por WhatsApp” (display 32–34 px) e descrição 14 px. Ações “Usar template” e “Salvar como template” à direita.
- Usar o espaço do container existente, sem modificar globalmente `max-w-7xl` da página ou expandir o EMAIL. Desktop >=1280: grid `minmax(180px,.7fr) minmax(360px,2fr) minmax(280px,1.1fr)`, gap 16–20 px e `min-width:0` em cada coluna. Campos nome/finalidade no topo da coluna central. A imagem usa aproximadamente 256/742/390 px no canvas amplo; preservar proporções na largura real disponível.
- De 1024 a 1279: paleta e variáveis numa faixa acima; abaixo editor e preview lado a lado (aproximadamente 60/40). Abaixo de 1024: paleta compacta, editor e preview nessa ordem. Em 360/390 px: botões/fields empilham, preview cabe em 100%, sem largura mínima rígida ou rolagem horizontal da página.
- Cards brancos, border 1 px do token, radius 6–10 px, padding 12–16 px, labels 12–14 px. Usar `font-display` em títulos e fonte do corpo do admin nos controles. Acento vinho local `#7B203D`/hover `#64182F` só no builder, dourado nos ícones e elementos secundários. Não alterar `--primary` global. Ícones 16–20 px, explicitamente dimensionados para evitar a regressão de ícone gigante ocorrida no admin.
- Coluna esquerda: card “Adicionar seção” com Cabeçalho, Texto (corpo), Rodapé, Botões; abaixo card “Variáveis disponíveis” com token dourado e descrição. Não criar lista livre de blocos, duplicação ou ordenação de seções.
- Centro: campos nome e categoria; card cabeçalho com tabs Nenhum/Imagem/Vídeo/Documento, file input, preview e nome/tamanho reais, substituir e remover; card corpo com toolbar, textarea e contador; rodapé opcional com remover e contador; botões opcionais com adicionar, tipo, label, alvo, mover acima/abaixo e remover. A ordem dos botões é a ordem persistida. O ícone de drag da imagem não deve sugerir arraste se apenas os botões de reordenação forem implementados.
- Barra sticky inferior dentro do painel, com área segura em mobile, fundo opaco claro e borda. “Enviar teste” à esquerda; Cancelar e Enviar notificação à direita. Reservar padding para não esconder o último campo. Aviso fino acima: “O envio ficará disponível após a configuração de um provedor de WhatsApp. Regras de templates podem variar conforme o serviço.” Não introduzir exigência de aprovação Meta como regra presente.

### Edição e variáveis

Textarea controlada, corpo salvo como texto com sintaxe de mensagem: `*negrito*`, `_itálico_`, `~tachado~`; toolbar envolve apenas a seleção, e sem seleção insere marcadores e posiciona caret entre eles. Listas prefixam linhas selecionadas com `- ` ou `1. ` sequencial; link solicita URL e insere texto/URL simples; emoji usa popover curto de opções locais (😊 🍷 ✅ 📅 ❤️) com teclado. Não salvar tags, HTML, nodes DOM ou payload de fornecedor.

Manter `fieldId`, selectionStart/selectionEnd e ref do último campo compatível. Preservar seleção ao clicar toolbar/paleta (`onPointerDown` evita perder foco quando apropriado). Inserir token substituindo seleção, restaurar foco/caret após atualização. Sem campo compatível focado, inserir no fim do corpo e focar corpo. Se campo era nome/telefone, usar corpo como fallback e explicar por texto discreto; URL oferece somente private_link. Rodapé desabilitado não é alvo de inserção.

“Adicionar seção → Rodapé” cria string vazia e foca; remover define null. Botões: primeira adição cria URL vazia; impedir quarta adição com explicação do limite de interface. Trocar tipo mantém id/label e descarta alvo incompatível. IDs gerados com `crypto.randomUUID` no cliente; nunca recalculados em render.

### Prévia

Criar `WhatsAppMessagePreview.tsx` sem iframe/HTML de e-mail. Default Celular; alternância Desktop acessível com aria-pressed. Moldura de celular por CSS, cantos arredondados, tela com header The Wine Experience/avatar existente, fundo bege com padrão CSS discreto, balão branco, mídia, corpo, rodapé cinza, horário fixo 09:41 e botões. Não criar selo de verificação como se fosse status real; o avatar/nome já identificam o negócio. Input de conversa decorativo deve ser desabilitado/inert e não parecer envio funcional.

Desktop troca para moldura de conversa mais larga, sem esticar o celular. Preview atualiza ao digitar usando valores do catálogo compartilhado, mantém documento original com tokens e renderiza negrito/itálico/tachado por parser simples produzindo nodes React, sem `dangerouslySetInnerHTML`. Texto não reconhecido permanece texto escapado. Links e botões são demonstração: não abrem link privado, fazem chamadas telefônicas ou disparam resposta; tooltips/labels deixam isso claro. Imagem de upload local pode usar object URL temporária, revogada ao substituir/unmount, e passa à URL de asset depois de concluído.

## Persistência e APIs

### Migration aditiva 022

Estender `system_email_templates`, não criar outro catálogo:

- `channel VARCHAR(16) NOT NULL DEFAULT 'email'`, índice `(channel,active,sort_order,id)` e CHECK email/whatsapp.
- Reutilizar `editor_document` JSON para `WhatsAppDocument`, `template_scope='manual'`, `variables` JSON para chaves detectadas. `subject`/`default_subject` vazios em WhatsApp; `body`/`default_body` recebem o texto real do corpo. Nome/descrição como nos campos existentes. Chave `whatsapp_` + UUID sem hífens (abaixo de 80 chars). Não alterar chaves/modelos operacionais, não migrar templates EMAIL para WhatsApp automaticamente e não inserir manual_whatsapp em eventos.
- Criar `notification_message_drafts` com `id CHAR(36) PRIMARY KEY`, `channel VARCHAR(16) NOT NULL`, `name VARCHAR(120) NOT NULL DEFAULT ''`, `document JSON NOT NULL`, `used_variables JSON NOT NULL`, `status VARCHAR(16) NOT NULL DEFAULT 'prepared'`, `request_key CHAR(36) NOT NULL UNIQUE`, `created_at`/`updated_at` TIMESTAMP, CHECK channel='whatsapp' e status='prepared'. Esta tabela armazena preparações sem destinatários; não tem `sent_at`, PII, token privado, conteúdo renderizado por cliente ou estado de entrega.

Aplicar via `next-app/scripts/migrate-local.mjs`/`npm run db:migrate:local` quando a credencial local tiver permissão. Nunca alterar .env ou tentar credenciais administrativas presumidas. Schema indisponível retorna erro amigável e preserva o rascunho. Não simular sucesso, gravar JSON em colunas inadequadas ou capturar qualquer exceção como fallback de schema.

### Separação dos canais

Em `MysqlSystemRepository.getSystem` e `listActiveEmailTemplateKeys`, filtrar channel=email após a migration; fallback legado permitido somente em `ER_BAD_FIELD_ERROR` comprovadamente relativo a `channel`/colunas da migration, retornando os registros legados como email. `updateEmailTemplate` e `restoreEmailTemplate` também devem restringir ao canal email para impedir que a API de EMAIL altere WhatsApp por ID. A aba Templates e seu contador continuam recebendo apenas templates EMAIL; o seletor WhatsApp consome sua API própria. Essa é a única adaptação necessária da listagem compartilhada, sem redesign da aba Templates.

Criar `WhatsappBuilderRepository` em `src/modules/notifications/application/whatsapp-builder-ports.ts`, com `listTemplates`, `findTemplate`, `createTemplate`, `savePreparation`, `findAsset`. Implementar SQL em `src/modules/notifications/infrastructure/mysql-whatsapp-builder-repository.ts`. A configuração das dependências e casos de uso fica em `src/server/notifications/whatsapp-builder.ts`; rotas não importam mysql/db e UI não importa implementação de repositório.

Rotas autenticadas abaixo de `/api/admin/notifications/whatsapp`, com `Cache-Control: no-store`. POSTs usam `hasTrustedOrigin` (403), `requireAdminSession` (401), schemas (400/422) e limite JSON de 32 KiB antes de parse. Erros de validação retornam `{error:'invalid_input',fields:[{path,message}]}`; falha de storage/schema `{error:'storage_unavailable'}` 503, exibida como “Não foi possível salvar agora. Suas alterações foram mantidas.” Sem stack/SQL no cliente.

| Rota | Entrada | Resposta/efeito |
| --- | --- | --- |
| GET `/templates` | nenhuma | `{templates:[{id,name,category,updatedAt}]}` só WhatsApp ativo; vazio com CTA salvar, sem modelos EMAIL |
| GET `/templates/[id]` | ID inteiro positivo | `{id,name,document,usedVariables,updatedAt}`; 404 se outro canal/inativo; schema validado ao carregar |
| POST `/templates` | `WhatsAppDraft` | 201 `{id,name,document,usedVariables}`; criação explícita, nunca upsert por chave fixa |
| POST `/test` | `{draft,phone}` | 200 `{status:'provider_not_configured'}` após validar draft/telefone/mídia; nenhum provider/outbox é chamado |
| POST `/prepare` | `{draft,requestKey:UUID}` | 201 `WhatsAppPreparedResult`; repetição mesmo requestKey+draft retorna o mesmo id (200); conteúdo divergente para mesma chave retorna 409 |
| POST `/assets` | multipart file | adapter de upload compartilhado, 201 `{id,url,filename,mimeType,byteSize}` |

O serviço de teste não recebe o mock de envio. Não criar endpoint `/send`, worker de disparo, API de audiência nem adaptador externo nesta entrega. Futuramente o provedor receberá um documento validado e contexto de destinatário por outro caso de uso; o contrato neutro da mensagem é suficiente agora.

### Upload compartilhado

Extrair a implementação do upload EMAIL para `src/server/notifications/message-assets.ts` com validação/repositório reutilizável, mantendo URL e resposta pública existentes compatíveis. WA ganha rota fina autenticada que delega ao mesmo serviço/tabela, sem segunda cópia de storage. Limite existente 2 MiB, formatos JPEG/PNG/WebP, magic bytes e decodificação/metadados que rejeitem imagem corrompida; verificar dimensões máximas 8000 × 8000 e preencher width/height. Usar recurso de imagem já disponível no runtime Next, sem baixar dependência por iniciativa própria. Verificar Content-Length quando presente e tamanho efetivo do arquivo; rejeitar SVG/GIF, tipo divergente, caminho de arquivo arbitrário e URL remota.

Preservar `/api/email-assets/[id]` como leitura existente, nosniff e MIME confiável; não é necessário renomear tabela/URLs para esta entrega. Buscar metadados por ID ao validar o draft, nunca aceitar MIME/size declarados pelo cliente como prova. Erros de upload 413/415/422/503, mensagem legível perto do campo, opção de repetir e texto anterior preservado. Arquivo só entra no documento após sucesso; revogar object URLs temporárias. Não apagar asset em remoção de seção porque outros templates podem referenciá-lo.

## Arquivos e responsabilidades

Todos os caminhos abaixo são relativos à raiz; arquivos novos são propostos por esta spec.

| Arquivo | Responsabilidade |
| --- | --- |
| `next-app/src/modules/notifications/domain/notification-variables.ts` (novo) | Catálogo/metadados/amostras e resolução de tokens compartilhados |
| `next-app/src/modules/notifications/domain/email-document.ts` | Reexportar aliases a partir do catálogo, preservando assinatura e comportamento de EMAIL |
| `next-app/src/components/admin/notifications/EmailBuilderPanel.tsx` | Consumir somente metadados compartilhados no lugar do dicionário local |
| `next-app/src/modules/notifications/domain/whatsapp-document.ts` (novo) | Tipos, categorias/política, inicialização, extração de variáveis e preview neutro |
| `next-app/src/modules/notifications/schemas/whatsapp-builder-schema.ts` (novo) | Schemas e erros por path, validação independente de provider |
| `next-app/src/modules/notifications/application/whatsapp-builder-ports.ts` (novo) | Port do repositório de templates/preparações/metadados de asset |
| `next-app/src/modules/notifications/infrastructure/mysql-whatsapp-builder-repository.ts` (novo) | SQL de catálogo por canal e preparação idempotente, com verificação de colisão de requestKey |
| `next-app/src/server/notifications/whatsapp-builder.ts` (novo) | Casos de uso de listagem, detalhe, salvar, validar teste e preparar; composição com repositório |
| `next-app/src/server/notifications/message-assets.ts` (novo) | Serviço compartilhado de upload/metadados, sem provider |
| `next-app/src/app/api/admin/notifications/email/assets/route.ts` | Delegar ao serviço extraído mantendo contrato EMAIL |
| `next-app/src/app/api/admin/notifications/whatsapp/{templates,templates/[id],test,prepare,assets}/route.ts` (novos) | Exatamente as cinco rotas da tabela, auth/origin/parse e delegação |
| `next-app/src/modules/system/infrastructure/mysql-system-repository.ts` | Isolamento do canal EMAIL nas consultas e mutações existentes |
| `database/migrations/022_create_whatsapp_builder.sql` (novo) | Extensão de catálogo e tabela de preparações conforme contrato acima |
| `next-app/src/components/admin/notifications/whatsapp/useWhatsAppBuilder.ts` (novo) | Estado draft/baseline, dirty, caret, template selecionado, requestKey, upload e feedback independente por ação |
| `.../whatsapp/WhatsAppBuilderPanel.tsx` (novo) | Composição do painel e ações; sem payload de provider ou SQL |
| `.../whatsapp/WhatsAppSectionPalette.tsx` (novo) | Ativação/foco de seções e variáveis do catálogo |
| `.../whatsapp/WhatsAppHeaderEditor.tsx` (novo) | Seleção tipo, upload, substituir/remover, arquivo real e estados |
| `.../whatsapp/WhatsAppTextEditor.tsx` (novo) | Corpo/rodapé, toolbar de texto, seleção/caret e contadores |
| `.../whatsapp/WhatsAppButtonsEditor.tsx` (novo) | Tipos de botão, campos específicos, adicionar/remover/reordenar |
| `.../whatsapp/WhatsAppMessagePreview.tsx` (novo) | Preview Celular/Desktop, parse de formatação para React seguro |
| `.../whatsapp/WhatsAppTemplatePicker.tsx` (novo) | Lista/detail WhatsApp, vazio/loading/falha e confirmação de substituição |
| `.../whatsapp/whatsapp-builder.module.css` (novo) | Layout responsive, smartphone, conversa e vinho local, sem regras globais |
| `next-app/src/components/admin/AdminNotificationsView.tsx` | Substituir queue WhatsApp pelo builder; manter tablist, foco por teclado e outros painéis |
| `next-app/src/app/admin/(protected)/notificacoes/page.tsx` | Remover consulta/prop da fila WhatsApp que deixou de ser exibida; carregar configuração como antes |
| `next-app/tests/whatsapp-builder.test.mjs` (novo) | Domínio/validação e contratos dos casos de uso, com doubles sem chamadas externas |

Não alterar `process-notification.ts`, `MockWhatsAppProvider`, os agendadores de lembrete, eventos de checkout ou templates operacionais. A fila antiga deixa de ser exibida no tabpanel, mas os dados/serviços compartilhados permanecem.

## Sequência de execução

1. Conferir estado local e sincronizar CodeGraph/memória conforme AGENTS.md. Ler imagem e os símbolos da base; abrir `/admin/notificacoes` para verificar shell atual. Registrar o estado de EMAIL como referência antes de mudanças compartilhadas. Não executar nem “corrigir” a spec de 2026-10-27.
2. Implementar catálogo compartilhado e aliases de EMAIL. Criar domínio/schemas WhatsApp com contratos desta spec. Pronto quando funções puras preservarem tokens e rejeitarem estrutura incompatível sem depender de provider.
3. Criar migration e repositório, isolamento de canal e preparações idempotentes. Extrair serviço de imagens e criar rotas finas. Pronto quando templates WhatsApp coexistirem no catálogo, não aparecerem em EMAIL e falha de storage não simular sucesso.
4. Criar preview, campos de seção, paleta e hook; compor painel. Integrar no tabpanel e retirar carregamento da fila substituída. Pronto quando edição/caret, upload, templates e confirmação de descarte forem funcionais.
5. Conectar ações às APIs. Teste apresenta provider ausente e não envia; preparar persiste uma única preparação por chave sem destinatários, outbox ou estado sent. Campos continuam editáveis após erro; não perder documento em falha de API.
6. Verificar domínio/serviços com doubles, migrations em banco isolado autorizado e comportamento no navegador. Comparar screenshot da implementação com referência, refinar apenas divergências visuais relevantes e repetir captura após ajustes. Não enviar mensagens reais na validação.

## Aceite e verificação

- `/admin/notificacoes` → WhatsApp mostra construtor embutido com a aba selecionada; sidebar, header, navegação por teclado e outras três abas funcionam. Queue/tabela, Executar lembretes, Atualizar fila e Simular envio antigos não aparecem nesse painel.
- Nome/categoria, quatro seções, seis variáveis, toolbar, contadores, campos de botões e prévia respondem à edição. Variáveis são inseridas no caret e os exemplos só aparecem no preview.
- Cabeçalho imagem tem upload válido, substituir, remover e nome/tamanho reais; rejeita mídia inválida/arquivo grande. Vídeo/documento apresentam motivo acessível de indisponibilidade. Upload pendente impede salvar/preparar.
- Carregar template preserva original e restaura seções completas; salvar duas vezes com nomes/conteúdos distintos cria dois modelos independentes. Nenhum WhatsApp é editável pelas rotas de EMAIL. Contador Templates e modelos operacionais mantêm semântica atual.
- Cancelar confirma descarte somente quando dirty. Mudar aba e voltar preserva a edição. Falhas de rede/storage preservam o draft e apresentam retry.
- Teste válido retorna estado provider_not_configured; inválido foca campo. Preparação válida é persistida e feedback distingue preparação de entrega. Repetição da requisição é idempotente; banco indisponível retorna 503 amigável. Não usar mock para afirmar sucesso, não gerar destinatários e não criar notificações enviadas.
- Segurança funcional: auth/origin são exigidas; payload inválido rejeitado por schema; preview renderiza texto com escape; javascript/data URLs rejeitadas; assets são referenciados por ID validado. Testar token desconhecido, corpo vazio, campo de botão faltante, URL inválida, telefone inválido, asset inexistente e ID de outro canal.
- Usar testes significativos de domínio/casos de uso: preservação de tokens, inserção no caret, categorias, formatação, canais, idempotência e ausência comprovada de chamadas ao provider/outbox. Não criar apenas testes de regex que espelhem nomes de componentes. Atualizar o teste antigo de integração de notificações que exigir a fila WhatsApp para exigir o novo painel, sem conservar uma consulta morta ou comentário apenas para satisfazer regex.
- Executar em `next-app/`: `npm run typecheck`, `npm run lint`, `npm test`, `npm run verify:architecture`, `npm run verify:complexity`, `npm run build`; na raiz `git diff --check`. Não desabilitar regras de complexidade/lint para obter aprovação; dividir funções/componentes. Se houver falha pré-existente, demonstrar e registrar sem atribuir aprovação global.
- Capturar a rota com WhatsApp selecionado em 1586×992, 1280×720, 1024×768 e 390×844; verificar adicionalmente 360 px sem overflow. Conferir topo, formulário e barra inferior, preview celular/desktop, template aberto, upload/erro e cancelamento. Comparar hierarquia, largura de colunas, tipografia, dimensões de ícones e recortes do preview. Usar screenshot real e registrar caminhos/estados verificados; não declarar fidelidade visual apenas por árvore de acessibilidade.

Pare se: a aplicação exigir migração destrutiva dos templates existentes, os contratos reais impedirem a separação por canal, ou não houver credencial autorizada para a etapa de banco. Nos dois primeiros casos explicar a contradição. No caso de banco, completar o trabalho local independente e relatar exatamente o que ficou sem validação; não inventar fallback de sucesso.

Relato final do executor: comportamento implementado, arquivos relevantes, verificações realmente executadas, evidências visuais e limitações. Informar explicitamente que o editor salva e prepara mensagens, mas o provedor de envio será implementado depois. Não alegar entrega de WhatsApp, build aprovado, migration aplicada ou screenshot conferida sem evidência.
