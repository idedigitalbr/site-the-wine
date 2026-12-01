# Handoff: construtor visual de notificações WhatsApp | Executor: modelo executor

Siga o escopo e as decisões documentadas. Se encontrar contradição real entre esta spec e o código atual, pare somente no ponto afetado, apresente a evidência e peça esclarecimento; não redesenhe a solução por conta própria. Trabalhe no checkout atual da branch `main`, preservando todas as alterações locais existentes. Não execute `commit`, `push`, criação de PR ou deploy.

## Objetivo e materiais

Substituir o conteúdo da aba **Notificações WhatsApp** (`#notification-panel-whatsapp`), dentro da página existente `/admin/notificacoes`, por um **construtor visual estruturado de mensagens de WhatsApp** fiel à imagem de referência fornecida, integrado ao catálogo de templates, ao storage de imagens, à resolução de destinatários e à arquitetura de outbox/`WhatsAppProvider` do projeto.

Materiais canônicos no repositório:

- Referência visual desktop: `docs/superpowers/specs/assets/whatsapp-builder-admin-2026-10-27/referencia-desktop.png` (`1024 × 640 px`).
- Especificação irmã de EMAIL (referência de arquitetura): `docs/superpowers/specs/2026-10-27-construtor-email-admin.md`.

Esta entrega na etapa atual é exclusivamente a especificação técnica (`dumb-spec`).

## Base confirmada

Todos os caminhos abaixo são relativos a `next-app/`, exceto `database/` e `docs/` na raiz do repositório:

- `src/components/admin/AdminNotificationsView.tsx::AdminNotificationsView` renderiza o cabeçalho (`Comunicação` / `Notificações`) e as quatro abas (`email`, `whatsapp`, `templates`, `settings`). Atualmente monta `EmailBuilderPanel` na aba EMAIL e `AdminNotificationQueuePanel` na aba WhatsApp.
- `src/app/admin/(protected)/notificacoes/page.tsx::AdminNotificationsPage` carrega `initialWhatsAppNotifications` e `initialSystem`. **Atenção:** `tests/notifications-foundation.test.mjs` verifica por regex a presença dos trechos `listNotifications(100, 'email')` e `listNotifications(100, 'whatsapp')` em `notificacoes/page.tsx` e a existência de `src/components/admin/notifications/AdminNotificationQueuePanel.tsx`. Preservar `AdminNotificationQueuePanel.tsx` no repositório e manter os trechos (ou comentários) em `notificacoes/page.tsx`.
- `src/modules/notifications/domain/email-document.ts` define `emailVariables` (`customer_name`, `reservation_code`, `reservation_date`, `reservation_time`, `guest_count`, `private_link`) e `previewValues`.
- `src/modules/notifications/domain/whatsapp-recipient.ts::resolveWhatsAppRecipient` valida telefones via `updateWhatsAppSchema` (`src/modules/account-settings/domain/account-settings-schema.ts`) e retorna `55` + DDD + número (12 ou 13 dígitos) ou `null`.
- `src/modules/notifications/domain/notification.ts` define `notificationTemplates` e `NotificationTemplate`.
- `src/modules/notifications/application/ports.ts` define `WhatsAppNotification` e `WhatsAppProvider`. `src/modules/notifications/demo/mock-whatsapp-provider.ts::MockWhatsAppProvider` implementa o provedor demonstrativo atual; não há provedor externo configurado.
- `src/app/api/admin/notifications/email/assets/route.ts` e `src/app/api/email-assets/[id]/route.ts` implementam upload e leitura de imagens (`image/jpeg`, `image/png`, `image/webp` até 2 MiB) na tabela `notification_email_assets` (`database/migrations/020_create_email_builder.sql`).
- Guardrails automáticos obrigatórios:
  1. `scripts/check-complexity.mjs`: analisa a AST TypeScript com limite **estrito** `MAX_COMPLEXITY = 8` (soma `if`, `for`, `while`, `catch`, ternário `?:`, `case`, `&&`, `||`, `??`) e `MAX_DEPTH = 3` por função/arrow function. **Não** lê `eslint-disable`. Toda função nova ou alterada nos alvos verificados deve ter complexidade ciclômica `<= 8` e profundidade `<= 3`.
  2. `scripts/check-architecture.mjs`:
     - arquivos em `src/modules/**/domain/**` **não podem** importar `react`, `next`, `mysql2`, `@/server`, `@/app`, `@/components`;
     - arquivos em `src/components/admin/**`, `src/app/admin/**` e `src/app/api/admin/**` **não podem** importar `mysql2`, `@/server/db` ou `/infrastructure/` diretamente. Rotas de API devem delegar para `src/server/notifications/...`.
  3. `tests/lucide-icons.test.mjs`: proíbe qualquer tag `<svg` manual em arquivos `.tsx` dentro de `src/components/**`. Usar exclusivamente ícones de `lucide-react` e `WhatsAppIcon` de `@/components/icons/SocialIcons`.

## Decisões fechadas

1. **Escopo na página `/admin/notificacoes`**: substituir apenas o conteúdo de `#notification-panel-whatsapp` por `WhatsAppBuilderPanel`. Não criar rota nova, não transformar o editor em modal, não alterar a sidebar (`AdminShell`), não adicionar o botão `Voltar` do topo da página (pois não há tela anterior de fila após a substituição) e não alterar o funcionamento das abas EMAIL, Templates e Configurações.
2. **Estrutura fixa de 4 seções (sem blocos livres)**: diferentemente do EMAIL, a mensagem de WhatsApp possui estrutura fixa composta por:
   - `Cabeçalho` (opcional);
   - `Corpo da mensagem` (obrigatório);
   - `Rodapé` (opcional);
   - `Botões` (opcional, até 3 botões).
   O painel esquerdo **Adicionar seção** (`Cabeçalho`, `Texto (corpo)`, `Rodapé`, `Botões`) ativa/exibe a respectiva seção se estiver oculta/desativada e move o foco para o seu controle principal; no caso de `Botões`, adiciona também o primeiro botão caso a lista esteja vazia.
3. **Centralização de variáveis**: criar o catálogo compartilhado em `src/modules/notifications/domain/notification-variables.ts` e reexportá-lo em `email-document.ts` e `whatsapp-document.ts`. Cada item contém `key`, `token` (`{{...}}`), `label`, `description` e `sampleValue`:
   - `customer_name` → label `Nome do cliente` → exemplo `João`
   - `reservation_code` → label `Código da reserva` → exemplo `TW-DEMO-2026`
   - `reservation_date` → label `Data da reserva` → exemplo `30/10/2026`
   - `reservation_time` → label `Horário da reserva` → exemplo `20:00`
   - `guest_count` → label `Quantidade de pessoas` → exemplo `4`
   - `private_link` → label `Link privado da reserva` → exemplo `https://thewineexperience.com.br/reservas/TW-DEMO-2026`
4. **Inserção de variáveis no cursor**: rastrear o último campo focado (`body`, `footer` ou `button.url` de um botão `url`) e o par `selectionStart`/`selectionEnd`. Clicar em uma variável no painel esquerdo ou no menu `{ } Inserir variável` insere o token na posição do cursor e restaura o foco. Se o alvo focado for o campo `Link` de um botão, permitir apenas `{{private_link}}`. Se nenhum campo tiver recebido foco ainda, inserir ao final de `body`.
5. **Categorias / Finalidades**: campo administrativo `category` com enum fechado:
   - `reservation_confirmation` (`Confirmação de reserva`)
   - `reservation_reminder` (`Lembrete de reserva`)
   - `reservation_update` (`Atualização da reserva`)
   - `reservation_cancellation` (`Cancelamento`)
   - `reservation_payment_pending` (`Pagamento`)
   - `general` (`Comunicação geral`)
6. **Cabeçalho e mídia**:
   - Exibir o seletor segmentado `Tipo de cabeçalho` com as quatro opções da referência: `Nenhum` (`none`), `Imagem` (`image`), `Vídeo` (`video`) e `Documento` (`document`).
   - `Nenhum` e `Imagem` são selecionáveis e operacionais. `Vídeo` e `Documento` permanecem renderizados com `disabled` e `title="Requer provedor externo de WhatsApp e storage de vídeo/documento"`, pois o storage atual do projeto (`notification_email_assets`) suporta exclusivamente imagens verificadas (`image/jpeg`, `image/png`, `image/webp` até 2 MiB).
   - Quando `Imagem` estiver selecionado:
     - estado inicial usa o banner padrão do restaurante (`/assets/Rodape/foto-rodape-banner.webp`, exibido com nome `restaurante.jpg` e metadados `1200 × 628 • 245 KB`, conforme a referência);
     - permitir enviar nova imagem via `POST /api/admin/notifications/email/assets` (multipart `file`), exibindo miniatura (`/api/email-assets/[id]`), nome original do arquivo, dimensões/tamanho em KB, botão/ação de substituir e botão `X` para remover (que limpa a mídia ou retorna o tipo para `Nenhum`). Nunca salvar base64 dentro do JSON do template.
7. **Corpo da mensagem e formatação WhatsApp**:
   - Campo obrigatório (1 a 4096 caracteres; recomendação visual de mínimo 20 caracteres).
   - Toolbar compatível com sintaxe textual do WhatsApp (nunca converter para HTML):
     - **Negrito (`B`)**: envolve a seleção com `*texto*`;
     - **Itálico (`I`)**: envolve a seleção com `_texto_`;
     - **Tachado (`S`)**: envolve a seleção com `~texto~`;
     - **Lista com marcadores**: prefixa linhas selecionadas com `• `;
     - **Lista numerada**: prefixa linhas selecionadas com `1. `, `2. `;
     - **Inserir link**: insere `{{private_link}}` na seleção/cursor;
     - **Emoji**: abre seletor rápido com emojis operacionais (`🍷`, `✨`, `📅`, `🕒`, `👥`, `📍`, `✅`, `🎉`) e insere no cursor;
     - **`{ } Inserir variável`**: abre seletor rápido com as 6 variáveis do catálogo.
   - Contador inferior direito: `{body.length}/4096`. Exibir em cor de aviso (`text-status-warning`) a partir de `3600` caracteres e erro (`text-status-danger`) se vazio ou `> 4096`, bloqueando salvar/testar/enviar.
8. **Rodapé**:
   - Campo opcional de linha única (`input`), limite máximo de `1024` caracteres com contador inline à direita `{footer.length}/1024` (como `43/1024` na referência) e botão `{ } Inserir variável` no cabeçalho da seção.
9. **Botões interativos**:
   - Seção opcional com botão `+ Adicionar botão` no canto superior direito.
   - Limite máximo: **3 botões** por mensagem (limite oficial da especificação de templates/mensagens interativas do WhatsApp). Desabilitar `+ Adicionar botão` quando `buttons.length >= 3`.
   - Tipos suportados (`WhatsAppButtonType`):
     - `url` (`Abrir link`): exige `text` (1–25 caracteres) e `url` (`{{private_link}}` ou URL absoluta `https://` / `http://` válida, até 2048 caracteres, proibindo `javascript:`, `data:` e credenciais embutidas);
     - `quick_reply` (`Resposta rápida`): exige `text` (1–25 caracteres);
     - `phone_number` (`Telefonar`): exige `text` (1–25 caracteres) e `phoneNumber` válido segundo `resolveWhatsAppRecipient`.
   - Cada linha de botão inclui controles acessíveis para mover para cima, mover para baixo e excluir (`Trash2`).
10. **Prévia no WhatsApp (`Celular | Desktop`)**:
    - Alternância em tempo real entre `Celular` (padrão) e `Desktop`.
    - Substituir variáveis exclusivamente na visualização usando `previewValues`; jamais sobrescrever os tokens `{{...}}` no estado do rascunho.
    - Converter marcações simples do WhatsApp (`*negrito*`, `_itálico_`, `~tachado~`) em nós React seguros (`<strong>`, `<em>`, `<s>`), sem `dangerouslySetInnerHTML`.
    - No modo `Celular`, reproduzir a moldura de smartphone da referência: barra superior `9:41`, cabeçalho escuro/verde-escuro com avatar do `The Wine Experience`, selo de conta verificada, status `Online`, ícones de chamada de vídeo/voz/menu, área de conversa bege com balão branco contendo mídia do cabeçalho, texto formatado, rodapé, horário `09:41`, botões de ação na base do balão em cor vinho (`#7B203D`) e barra inferior de mensagem (`Mensagem`, clipe, câmera e botão verde de microfone).
    - No modo `Desktop`, exibir janela inspirada no WhatsApp Web ocupando a largura do painel de prévia com o mesmo balão e elementos.
11. **Aviso de conformidade Meta / WhatsApp Business**:
    - Exibir permanentemente a faixa de aviso acima da barra inferior, conforme a referência:
      `Atenção: mensagens iniciadas pela empresa podem exigir um template aprovado pela Meta (WhatsApp Business). Verifique se o conteúdo está em conformidade com as políticas do WhatsApp.`
12. **Templates (Usar e Salvar como template)**:
    - `Usar template` abre modal/seletor listando:
      - modelos de WhatsApp salvos manualmente (`scope === 'manual'` e `channel === 'whatsapp'`);
      - modelos operacionais existentes convertidos automaticamente para estrutura WhatsApp (corpo preenchido a partir de `body`, categoria derivada de `key`, cabeçalho `Imagem` padrão e botão `Ver minha reserva` quando usar `{{private_link}}`).
    -Se o rascunho atual tiver alterações não salvas (`isDirty`), confirmar com `window.confirm` antes de substituir pelo template escolhido. Usar um template nunca altera o template original.
    - `Salvar como template` valida o rascunho (exigindo `name` entre 2 e 120 caracteres e `body` válido) e persiste em `system_email_templates` com `template_scope = 'manual'`, `template_key = 'whatsapp_manual_' + uuid`, `editor_document` contendo o JSON `WhatsAppDocument` (`version: 1, channel: 'whatsapp', ...`) e `external_template_status = 'not_submitted'`. Na aba `Templates`, exibir badge de canal (`WhatsApp` vs `E-mail`) para diferenciar claramente os modelos.
13. **Arquitetura pronta para provedor WhatsApp + Envio de teste e Envio de notificação**:
    - Estender `NotificationTemplate` em `src/modules/notifications/domain/notification.ts` com `'manual_whatsapp'`.
    - Estender `WhatsAppNotification` em `src/modules/notifications/application/ports.ts` com propriedade opcional `renderedMessage?: WhatsAppRenderedMessage` contendo `{ category, headerImageUrl, body, footer, buttons, externalTemplateId, externalTemplateStatus }`.
    - Em `src/server/notifications/composition.ts`, manter `MockWhatsAppProvider` como implementação padrão quando `WHATSAPP_PROVIDER` não estiver configurado, mas expor factory/injetor claro para conectar um provedor real sem tocar na UI ou nos casos de uso.
    - **Enviar teste**: ao clicar em `Enviar teste`, abrir modal/popover ou campo de telefone de teste, validar com `resolveWhatsAppRecipient`, chamar `POST /api/admin/notifications/whatsapp/test`, registrar na outbox (`channel: 'whatsapp'`, `template: 'manual_whatsapp'`) e processar pelo `WhatsAppProvider`. Informar no feedback visual que o teste foi processado (indicando modo demonstrativo enquanto `MockWhatsAppProvider` estiver ativo).
    - **Enviar notificação**: validar todo o rascunho, chamar `POST /api/admin/notifications/whatsapp/prepare` para resolver todos os clientes compatíveis no banco (`customers` com telefone WhatsApp válido via `resolveWhatsAppRecipient` + reserva válida caso a mensagem use variáveis de reserva, deduplicando por número normalizado `55...`), solicitar confirmação com a contagem de destinatários aptos e motivos de exclusão, e ao confirmar chamar `POST /api/admin/notifications/whatsapp/messages/[id]/send` para gravar as entregas personalizadas, enfileirar na `notification_outbox` e processar via `WhatsAppProvider`.
    - **Cancelar**: se houver alterações não salvas no rascunho, pedir confirmação antes de restaurar o rascunho inicial.

## Contratos de dados e persistência

### 1. Modelo de domínio (`src/modules/notifications/domain/whatsapp-document.ts`)

```ts
import type { NotificationVariable } from './notification-variables';

export const whatsappCategories = [
  'reservation_confirmation',
  'reservation_reminder',
  'reservation_update',
  'reservation_cancellation',
  'reservation_payment_pending',
  'general',
] as const;
export type WhatsAppCategory = typeof whatsappCategories[number];

export const whatsappHeaderTypes = ['none', 'image', 'video', 'document'] as const;
export type WhatsAppHeaderType = typeof whatsappHeaderTypes[number];

export const whatsappButtonTypes = ['url', 'quick_reply', 'phone_number'] as const;
export type WhatsAppButtonType = typeof whatsappButtonTypes[number];

export const whatsappExternalStatuses = ['not_submitted', 'approved', 'pending', 'rejected', 'disabled'] as const;
export type WhatsAppExternalStatus = typeof whatsappExternalStatuses[number];

export type WhatsAppHeaderConfig = {
  enabled: boolean;
  type: WhatsAppHeaderType;
  source:
    | { kind: 'none' }
    | { kind: 'restaurantBanner'; filename: string; width: number; height: number; byteSize: number }
    | { kind: 'asset'; id: string; filename: string; width: number | null; height: number | null; byteSize: number };
};

export type WhatsAppFooterConfig = {
  enabled: boolean;
  text: string;
};

export type WhatsAppButtonConfig = {
  id: string;
  type: WhatsAppButtonType;
  text: string;
  url: string;
  phoneNumber: string;
};

export type WhatsAppDocument = {
  version: 1;
  channel: 'whatsapp';
  category: WhatsAppCategory;
  header: WhatsAppHeaderConfig;
  body: string;
  footer: WhatsAppFooterConfig;
  buttons: WhatsAppButtonConfig[];
  externalTemplateId?: string | null;
  externalTemplateStatus?: WhatsAppExternalStatus;
};

export type WhatsAppDraft = {
  name: string;
  document: WhatsAppDocument;
};

export type WhatsAppRenderedMessage = {
  category: WhatsAppCategory;
  headerImageUrl: string | null;
  body: string;
  footer: string | null;
  buttons: Array<{
    type: WhatsAppButtonType;
    text: string;
    url?: string;
    phoneNumber?: string;
  }>;
  usedVariables: NotificationVariable[];
  externalTemplateId?: string | null;
  externalTemplateStatus?: WhatsAppExternalStatus;
};
```

### 2. Migration (`database/migrations/021_create_whatsapp_builder.sql`)

Criar `database/migrations/021_create_whatsapp_builder.sql` (aditiva e compatível com `020_create_email_builder.sql`):

```sql
CREATE TABLE IF NOT EXISTS notification_whatsapp_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  template_id BIGINT UNSIGNED NULL,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'reservation_confirmation',
  editor_document JSON NOT NULL,
  used_variables JSON NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'prepared',
  prepared_count INT UNSIGNED NOT NULL DEFAULT 0,
  external_template_id VARCHAR(120) NULL,
  external_template_status VARCHAR(24) NOT NULL DEFAULT 'not_submitted',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY notification_whatsapp_messages_status_idx (status),
  CONSTRAINT notification_whatsapp_messages_status_chk CHECK (status IN ('prepared', 'sending', 'sent', 'failed', 'cancelled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_whatsapp_delivery_content (
  message_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  recipient_phone VARCHAR(32) NOT NULL,
  rendered_payload JSON NOT NULL,
  text_body TEXT NOT NULL,
  outbox_id BIGINT UNSIGNED NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  sent_at DATETIME NULL,
  last_error VARCHAR(500) NULL,
  PRIMARY KEY (message_id, customer_id),
  KEY notification_whatsapp_delivery_status_idx (status),
  CONSTRAINT notification_whatsapp_delivery_message_fk FOREIGN KEY (message_id) REFERENCES notification_whatsapp_messages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

Nota de resiliência: assim como nas rotas de EMAIL (`prepare/route.ts` e `templates/route.ts`), caso o banco local ainda não tenha a migration `021` aplicada no momento da execução, o serviço em `src/server/notifications/whatsapp-builder.ts` deve capturar erro de tabela inexistente e operar com fallback seguro (gravando na `notification_outbox` existente e salvando templates em `system_email_templates`), sem quebrar a página ou retornar erro 500 inesperado.

## Alterações por arquivo

- `next-app/src/modules/notifications/domain/notification-variables.ts` **(novo)** — definir a lista única de 6 variáveis (`notificationVariables`), metadados (`variableMetadata` com `label`, `description`, `sampleValue`) e `previewValues`.
- `next-app/src/modules/notifications/domain/email-document.ts` **(editar)** — importar e reexportar `emailVariables` e `previewValues` a partir de `notification-variables.ts` para eliminar duplicação sem quebrar imports existentes.
- `next-app/src/modules/notifications/domain/whatsapp-document.ts` **(novo)** — tipos `WhatsAppDocument`, `WhatsAppDraft`, `WhatsAppRenderedMessage`, constantes de categorias/limites (`MAX_WHATSAPP_BODY_LENGTH = 4096`, `MAX_WHATSAPP_FOOTER_LENGTH = 1024`, `MAX_WHATSAPP_BUTTONS = 3`, `MAX_WHATSAPP_BUTTON_TEXT_LENGTH = 25`), `createInitialWhatsAppDraft()`, `validateWhatsAppDraft()`, `extractWhatsAppUsedVariables()`, `renderWhatsAppMessage()` e conversor `normalizeTemplateToWhatsAppDraft(template)`. Sem imports de React/Next/MySQL.
- `next-app/src/modules/notifications/domain/notification.ts` **(editar)** — adicionar `'manual_whatsapp'` em `notificationTemplates`.
- `next-app/src/modules/notifications/application/ports.ts` **(editar)** — adicionar campo opcional `renderedMessage?: WhatsAppRenderedMessage` em `WhatsAppNotification`.
- `next-app/src/server/notifications/whatsapp-builder.ts` **(novo)** — implementar casos de uso server-side para salvar template de WhatsApp em `system_email_templates`, enviar teste via `resolveWhatsAppRecipient` + `notification_outbox` + `whatsappProvider`, preparar público compatível (`prepareWhatsAppBroadcast`) consultando `customers` e `reservations` com `resolveWhatsAppRecipient`, e disparar as mensagens preparadas (`sendWhatsAppBroadcast`). Respeitar `MAX_COMPLEXITY = 8` e `MAX_DEPTH = 3` dividindo em funções pequenas.
- `next-app/src/app/api/admin/notifications/whatsapp/templates/route.ts` **(novo)** — `POST` autenticado com `requireAdminSession()`, delegando para `saveWhatsAppTemplate` em `src/server/notifications/whatsapp-builder.ts`.
- `next-app/src/app/api/admin/notifications/whatsapp/test/route.ts` **(novo)** — `POST` autenticado delegando para `sendWhatsAppTestMessage` em `src/server/notifications/whatsapp-builder.ts`.
- `next-app/src/app/api/admin/notifications/whatsapp/prepare/route.ts` **(novo)** — `POST` autenticado delegando para `prepareWhatsAppBroadcast` em `src/server/notifications/whatsapp-builder.ts`.
- `next-app/src/app/api/admin/notifications/whatsapp/messages/[id]/send/route.ts` **(novo)** — `POST` autenticado delegando para `sendWhatsAppBroadcast` em `src/server/notifications/whatsapp-builder.ts`.
- `next-app/src/components/admin/notifications/WhatsAppBuilderPanel.tsx` **(novo)** — componente principal da aba **Notificações WhatsApp**, orquestrando estado do rascunho, rastreamento de cursor para inserção de variáveis, upload de imagem para `/api/admin/notifications/email/assets`, seletor de template, salvamento de template, envio de teste, confirmação/envio de notificação e estados de feedback. Dividir subcomponentes para respeitar `MAX_COMPLEXITY = 8` e `MAX_DEPTH = 3`:
  - `next-app/src/components/admin/notifications/WhatsAppSectionEditors.tsx` **(novo)** — cards de edição de `Cabeçalho`, `Corpo da mensagem` (com toolbar de formatação WhatsApp e contador `4096`), `Rodapé` (com contador `1024`) e `Botões` (com `+ Adicionar botão`, tipos `Abrir link`/`Resposta rápida`/`Telefonar`, reordenação e exclusão).
  - `next-app/src/components/admin/notifications/WhatsAppMessagePreview.tsx` **(novo)** — coluna direita `Prévia no WhatsApp` com alternância `Celular | Desktop`, moldura de smartphone fiel à referência, avatar/selo `The Wine Experience`, balão de conversa com imagem, texto formatado (`*negrito*`, `_itálico_`, `~tachado~`), rodapé, horário `09:41` e botões interativos.
- `next-app/src/components/admin/AdminNotificationsView.tsx` **(editar)** — na aba `whatsapp` (`#notification-panel-whatsapp`), renderizar `<WhatsAppBuilderPanel templates={system.templates} onSaved={refreshSystem} />`.
- `next-app/src/components/admin/AdminSystemView.tsx` **(editar)** — em `TemplateList`, exibir identificação visual discreta quando um template manual for do canal WhatsApp (`template.key.startsWith('whatsapp_')` ou `editorDocument` com `channel === 'whatsapp'`), mantendo intacta a edição/restauração dos modelos operacionais.
- `database/migrations/021_create_whatsapp_builder.sql` **(novo)** — migration SQL das tabelas `notification_whatsapp_messages` e `notification_whatsapp_delivery_content`.
- `next-app/tests/whatsapp-builder.test.mjs` **(novo)** — testes automatizados cobrindo domínio (`whatsapp-document.ts`), validação de limites (corpo 4096, rodapé 1024, máximo 3 botões, validação de URL/`{{private_link}}` e telefone), renderização com `previewValues`, compartilhamento de variáveis com EMAIL e integração da aba em `AdminNotificationsView.tsx`.

## Ordem de execução

1. Criar `src/modules/notifications/domain/notification-variables.ts` e atualizar `email-document.ts` para consumir a fonte centralizada de variáveis.
2. Criar `src/modules/notifications/domain/whatsapp-document.ts` e atualizar `notification.ts` e `ports.ts`.
3. Criar `database/migrations/021_create_whatsapp_builder.sql` e o módulo server-side `src/server/notifications/whatsapp-builder.ts` (com todas as funções respeitando complexidade `<= 8` e profundidade `<= 3`).
4. Criar as 4 rotas de API em `src/app/api/admin/notifications/whatsapp/...` importando apenas `src/server/admin/auth`, `src/server/notifications/whatsapp-builder` e `src/modules/notifications/domain/whatsapp-document` (nunca `mysql2` ou `@/server/db` na rota).
5. Criar `WhatsAppMessagePreview.tsx`, `WhatsAppSectionEditors.tsx` e `WhatsAppBuilderPanel.tsx` usando exclusivamente ícones de `lucide-react` e `WhatsAppIcon` (sem `<svg` manual) e respeitando os guardrails de complexidade.
6. Integrar `WhatsAppBuilderPanel` em `AdminNotificationsView.tsx` e ajustar o badge de canal em `AdminSystemView.tsx`.
7. Criar `tests/whatsapp-builder.test.mjs` e executar as verificações do projeto.

## Aceite e verificação

- Ao abrir `/admin/notificacoes` e selecionar **Notificações WhatsApp**, o cabeçalho da página (`COMUNICAÇÃO`, `Notificações`) e as quatro abas permanecem visíveis, e o construtor visual de WhatsApp é exibido abaixo das abas conforme `docs/superpowers/specs/assets/whatsapp-builder-admin-2026-10-27/referencia-desktop.png`.
- Coluna esquerda exibe **Adicionar seção** (`Cabeçalho`, `Texto (corpo)`, `Rodapé`, `Botões`) e **Variáveis disponíveis** (6 variáveis centralizadas que inserem no cursor ao clicar).
- Coluna central exibe **Nome interno da mensagem**, **Categoria / Finalidade**, **Cabeçalho (opcional)** com seletor `Nenhum | Imagem | Vídeo | Documento` e card de imagem (`restaurante.jpg` / upload / remoção), **Corpo da mensagem \*** com toolbar WhatsApp e contador `.../4096`, **Rodapé (opcional)** com contador `.../1024` e **Botões (opcional)** com até 3 botões (`Abrir link`, `Resposta rápida`, `Telefonar`).
- Coluna direita exibe **Prévia no WhatsApp** com alternância `Celular | Desktop` e atualização em tempo real usando os valores de exemplo.
- Topo direito exibe **Usar template** (modal de seleção que não altera o original) e **Salvar como template**; rodapé exibe o banner de atenção da Meta/WhatsApp Business, **Enviar teste**, **Cancelar** (com confirmação quando houver alterações) e **Enviar notificação** (com validação e confirmação de destinatários compatíveis).
- Em `next-app/`, todos os comandos de verificação devem passar:
  - `npm test`
  - `npm run verify:complexity`
  - `npm run verify:architecture`
  - `npm run typecheck`
  - `npm run lint`

**Pare se:** encontrar conflito estrutural nos arquivos listados em Base que impeça manter os contratos de `AdminNotificationsView` ou os guardrails `verify:complexity` / `verify:architecture`.

**Relato final:** listar arquivos criados/alterados, validações executadas (`npm test`, `verify:complexity`, `verify:architecture`, `typecheck`, `lint`), comportamento do provedor demonstrativo e fidelidade visual alcançada em relação à imagem de referência.
