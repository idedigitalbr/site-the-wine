# Handoff: central de notificações do admin | Executor: modelo executor

Siga o escopo e as decisões abaixo. Se houver contradição real com o código atual, pare no ponto afetado, apresente a evidência e peça esclarecimento. Não redesenhe a solução por conta própria.

## Objetivo

Concentrar em `/admin/notificacoes`, nesta ordem:

1. **Notificações EMAIL**
2. **Notificações WhatsApp**
3. **Templates**
4. **Configurações**

Reaproveitar a fila atual, o editor de templates e o formulário SMTP. Acrescentar uma fila funcional de WhatsApp com eventos de reserva, lembretes e simulação de envio usando o telefone cadastrado pelo cliente.

Esta entrega não inclui templates próprios de WhatsApp nem NPS.

## Base confirmada

Raiz: `C:\Users\Windows\Desktop\The Wine`.

Os caminhos seguintes são relativos a essa raiz. Arquivos indicados como **novos** são destinos definidos por esta spec.

- `next-app/src/components/admin/AdminNotificationsView.tsx`: fila, atualização, execução de lembretes e simulação.
- `next-app/src/components/admin/AdminSystemView.tsx`: contém `SmtpPanel`, `TemplatesPanel`, editor/prévia de templates e `ReservationChannelPanel`.
- `next-app/src/app/admin/(protected)/notificacoes/page.tsx`: carrega a fila.
- `next-app/src/app/admin/(protected)/sistema/page.tsx`: carrega a configuração do sistema.
- `next-app/src/server/notifications/composition.ts`: composição dos casos de uso de notificações.
- `next-app/src/modules/notifications/`: domínio, contratos, persistência, processamento e lembretes.
- `notification_outbox` já aceita `email`, `whatsapp` e `sms`; a deduplicação usa `dedupe_key` único.
- `processNotification` atualmente permite apenas e-mail e usa `MockEmailProvider`.
- O WhatsApp da conta é salvo em `customers.phone` e `customers.normalized_phone` por `updateCustomerWhatsAppInTransaction`, em `next-app/src/server/account-settings/repository.ts`.
- A criação pública atual gera `reservation_payment_pending`; o código explicitamente reserva a confirmação definitiva para o checkout. Não antecipar confirmação ao criar uma reserva.

**Premissa adotada:** “funcionar como e-mail” significa manter o funcionamento demonstrativo existente: persistência, eventos, lembretes e simulação. Não integrar um provedor real de WhatsApp nesta etapa.

## Decisões fechadas

### Organização

- `/admin/notificacoes` terá um único cabeçalho e quatro abas.
- Aba inicial: **Notificações EMAIL**.
- **Templates** é o nome definitivo da terceira aba em qualquer largura.
- Mover SMTP e templates de `/admin/sistema`; não manter cópias visíveis nessa página.
- `/admin/sistema` continuará com o **Canal de reservas do site**, incluindo ativação e número comercial de atendimento.
- Manter a entrada “Sistema” no menu porque essa configuração continua existindo.
- O número comercial de atendimento não é o destinatário das notificações aos clientes.
- Manter os endpoints `/api/admin/system/*`: a mudança é de organização da interface.
- Não alterar configuração operacional de mesas, turnos ou áreas em `/admin/configuracao`.

### Abas de e-mail e WhatsApp

Ambas terão:

- Aviso de modo demonstrativo.
- “Executar lembretes” e “Atualizar fila”.
- Lista de notificações com ID, agenda, evento, destinatário, status, tentativas e último erro.
- “Simular envio” para registros `pending` ou `failed`.
- Estados de carregamento, sucesso, erro e lista vazia.

Cada aba mostra somente seu canal, incluindo contador e respostas das ações. A simulação deve terminar como **“Simulado como enviado”**, sem comunicar entrega real.

SMS continua fora da interface e sem provedor habilitado.

### Templates e configurações

- Preservar todos os templates atuais, seleção, assunto, corpo, variáveis, ativação, salvamento, restauração e prévia.
- Identificar os modelos como de e-mail dentro do painel; não sugerir que já existem modelos de WhatsApp.
- Não criar seletor de canal, aba vazia ou editor fictício para WhatsApp.
- “Configurações” conterá o formulário SMTP atual, preservando proteção da senha, campos, teste demonstrativo e feedback.
- Não criar configurações de credenciais ou remetente WhatsApp.

## UI Spec

### 1. Overall layout

Manter `AdminShell` e o container atual `max-w-7xl`, com padding responsivo existente.

Ordem da página:

1. Marcador “Comunicação”.
2. Título “Notificações”.
3. Descrição: “Gerencie as notificações, os templates e as configurações de comunicação.”
4. Navegação por abas inspirada no campo 4.
5. Conteúdo da aba selecionada.

As ações de fila ficam dentro das abas de canal, sem aparecer em Templates ou Configurações.

### 2. Color palette

Usar os tokens existentes em `next-app/src/styles/reservation-tokens.css`.

| Papel | Valor existente |
|---|---|
| Fundo | `#F7F5F0` |
| Superfície | `#FFFFFF` |
| Superfície secundária | `#EFEAE0` |
| Texto principal | `#171512` |
| Texto secundário | `#686158` |
| Destaque | `#A98445` |
| Borda | `rgba(11, 10, 8, 0.14)` |

Preservar as cores semânticas existentes para sucesso, aviso e falha.

### 3. Typography scale

- Título: `font-display text-4xl`.
- Títulos de cards: `font-display text-2xl`.
- Corpo e abas: `text-sm`.
- Legendas: `text-xs`.
- Famílias existentes: Cormorant Garamond e Albert Sans.

### 4. Spacing system

Reutilizar espaçamento atual: container `px-5 sm:px-8 lg:px-10`, blocos com intervalos de 24–32 px e cards com padding de 20–28 px.

### 5. Component inventory

- Cabeçalho único.
- Tablist com quatro botões, ícones e destaque dourado na aba ativa.
- Painel compartilhado de fila parametrizado por canal.
- Painel de templates extraído.
- Painel SMTP extraído.

Reutilizar `admin-primary-button`, `admin-secondary-button`, `admin-input` e os ícones já disponíveis. Para WhatsApp, usar `WhatsAppIcon` de `next-app/src/components/icons/SocialIcons.tsx`.

### 6. Interaction hints

- Abas com `role="tablist"`, `role="tab"` e painéis associados por IDs.
- Implementar navegação por setas, Home e End, com foco visível.
- Manter os painéis montados e ocultar os inativos com `hidden`, preservando rascunhos ao trocar de aba.
- Desabilitar a ação correspondente enquanto estiver em andamento; impedir clique duplo na simulação.
- Usar `role="alert"` para erros e `role="status"` para resultados.
- Em largura estreita, permitir quebra dos botões de abas em linhas, sem cortar nomes.
- Para as filas, usar tabela a partir de `lg` e cards abaixo desse breakpoint, preservando todos os dados e ações.

### 7. Uncertainties

As imagens são referências da interface anterior, não um desenho completo da nova composição. O contexto informa viewport de `827 × 945`; as imagens anexas são recortes. Não reproduzir bordas azuis e marcadores de anotação.

## Alterações por módulo

### A. Extrair painéis existentes

Criar:

- `next-app/src/components/admin/notifications/AdminSmtpPanel.tsx`
- `next-app/src/components/admin/notifications/AdminEmailTemplatesPanel.tsx`
- `next-app/src/components/admin/notifications/AdminNotificationQueuePanel.tsx`

Responsabilidades:

- `AdminSmtpPanel`: mover `SmtpPanel` e seus auxiliares exclusivos. Props: `smtp: SystemSmtpSettings` e `onSaved: () => Promise<void>`.
- `AdminEmailTemplatesPanel`: mover `TemplatesPanel`, editor, lista, prévia, ações e auxiliares exclusivos. Props: `templates: SystemEmailTemplate[]` e `onSaved: () => Promise<void>`.
- `AdminNotificationQueuePanel`: extrair fila e ações de `AdminNotificationsView`. Props: `channel: 'email' | 'whatsapp'` e `initialNotifications: NotificationOutboxEntry[]`.

Manter lógica de renderização de templates e proteção da senha; não duplicar implementações.

### B. Compor a central

Em `AdminNotificationsView.tsx`:

- Receber `initialEmailNotifications`, `initialWhatsAppNotifications` e `initialSystem`.
- Controlar as quatro abas.
- Manter `system` compartilhado pelos painéis SMTP e Templates.
- Recarregar `/api/admin/system` após salvamento e restauração; atualizar os dados sem desmontar os painéis.

Em `notificacoes/page.tsx`:

- Carregar, em paralelo, as filas de e-mail e WhatsApp e `loadSystemConfiguration()`.
- Passar os três resultados à view.
- Preservar a proteção administrativa existente.

Em `AdminSystemView.tsx`:

- Remover SMTP, templates e a antiga navegação de três abas.
- Manter `ReservationChannelPanel` e seus auxiliares.
- Ajustar a descrição para tratar apenas do canal público de reservas.
- Remover o aviso demonstrativo que tratava de SMTP/templates.

### C. Filtrar a fila antes do limite

Alterar:

- `next-app/src/modules/notifications/application/ports.ts::NotificationRepository.list`
- `next-app/src/modules/notifications/infrastructure/mysql-notification-repository.ts::list`
- `next-app/src/server/notifications/composition.ts::listNotifications`
- `next-app/src/app/api/admin/notifications/route.ts`

Contrato: acrescentar parâmetro opcional `channel: 'email' | 'whatsapp'`.

- Sem canal: manter o comportamento atual.
- Com canal: aplicar `WHERE channel = ?` antes de `ORDER BY` e `LIMIT`.
- Preservar limite máximo de 100 e ordenação atual.
- GET aceita `?channel=email` ou `?channel=whatsapp`; canal informado inválido retorna 400.
- Não buscar 100 registros misturados para depois filtrar no navegador.

O painel usa o canal correspondente ao atualizar a fila.

### D. Habilitar simulação de WhatsApp

Em `ports.ts`, acrescentar:

- `WhatsAppNotification`, com `recipient`, `template` e `payload`.
- `WhatsAppProvider`, com `send(notification): Promise<void>`.

Criar `next-app/src/modules/notifications/demo/mock-whatsapp-provider.ts`, espelhando o comportamento sem chamadas externas de `MockEmailProvider`.

Em `process-notification.ts` e na composição:

- Injetar os provedores dos dois canais.
- Selecionar o provedor pelo canal.
- Preservar validação de transição e aquisição atômica por `markProcessing`.
- Preservar incremento de tentativas, `markSent` e `markFailed`.
- Manter SMS recusado.
- Preservar o endpoint `/api/admin/notifications/[id]/simulate`.
- Mapear também “Notification is no longer available” para HTTP 409.

### E. Usar o telefone cadastrado nos eventos

Criar:

- `next-app/src/server/notifications/reservation-contact.ts`
- `next-app/src/modules/notifications/domain/whatsapp-recipient.ts`

`reservation-contact.ts` deve consultar o telefone atual com `reservations.customer_id → customers.id`, recebendo `reservationId` e retornando `normalized_phone` e `phone`. Não consultar o número comercial do sistema.

`whatsapp-recipient.ts` deve exportar `resolveWhatsAppRecipient(normalizedPhone, phone): string | null`:

1. Tentar o telefone normalizado; se inválido, tentar o formatado.
2. Validar cada candidato com `updateWhatsAppSchema.safeParse({ phone: candidato })`, definido em `next-app/src/modules/account-settings/domain/account-settings-schema.ts`.
3. Para válido, retornar `55` seguido de `parsed.data.phone.normalizedPhone`.
4. Se nenhum for válido, retornar `null`.

Em `composition.ts::queueReservationNotification`:

- Acrescentar `reservationId` obrigatório à entrada.
- Preservar o evento e o payload atuais.
- Enfileirar e-mail quando houver destinatário preenchido.
- Consultar o telefone e enfileirar WhatsApp quando válido.
- Retornar `Promise<void>`; os dois chamadores existentes não usam o ID retornado.
- Tentar os canais independentemente; falha de um não impede a tentativa do outro.
- Após as tentativas, propagar eventual falha para o tratamento já existente nos chamadores.
- Ausência de telefone não é erro.

Deduplicação:

- Preservar a chave atual do e-mail.
- Para WhatsApp: `${input.dedupeKey ?? `reservation:${input.reservationId}:${input.template}`}:whatsapp`.
- Não alterar registros históricos nem preencher retroativamente filas.

Atualizar os chamadores:

- `next-app/src/server/reservations/create-public-reservation.ts::queuePendingPaymentNotification`: passar `result.reservationId`.
- `next-app/src/server/reservations/portal.ts::cancelPublicReservation`: passar `reservation.id` e retirar a condição que exige e-mail para tentar notificações.

Preservar o sucesso da reserva/cancelamento quando o enfileiramento falhar, mantendo o tratamento existente.

Não criar novos gatilhos de confirmação de checkout ou disponibilidade de lista de espera nesta tarefa. A paridade cobre os eventos que o código já produz.

### F. Lembretes por canal

Alterar:

- `ports.ts::ReminderReservationCandidate`: acrescentar `whatsappRecipient: string | null`.
- `mysql-reservation-reminder-repository.ts`: selecionar os dois campos de telefone e usar o resolvedor acima.
- Retirar a exigência SQL de e-mail preenchido; preservar datas, estados de reserva e ordenação.
- `queue-due-reminders.ts`: acrescentar canal opcional, com padrão `email`.
- `composition.ts::runReservationReminderCycle`: preservar o primeiro argumento `now`; acrescentar canal opcional como segundo argumento.
- `next-app/src/app/api/admin/notifications/reminders/route.ts`: aceitar canal pela query string, com padrão `email`; inválido retorna 400.

Para cada reserva elegível:

- E-mail usa o endereço existente.
- WhatsApp usa `whatsappRecipient`.
- Sem destinatário do canal solicitado: ignorar.
- Preservar janelas de 24 h e 3 h.
- Preservar chave de e-mail `reservation:${id}:${template}`.
- WhatsApp usa `reservation:${id}:${template}:whatsapp`.

Manter `{ scanned, scheduled }`. `scheduled` representa tentativas de enfileiramento elegíveis do canal, conforme o comportamento atual; não apresentar esse número como mensagens entregues.

“Executar lembretes” deve enviar `?channel=` da aba ativa. O job existente continua usando e-mail por padrão.

## Ordem de execução

1. Conferir instruções do repositório, sincronizar CodeGraph e consultar memória. Trabalhar na `main` existente, preservando alterações locais.
2. Ler os guias locais de Next.js exigidos por `next-app/AGENTS.md` antes de editar.
3. Implementar contratos, filtragem por canal, resolvedor de telefone e provedor demonstrativo.
4. Integrar eventos e lembretes, preservando deduplicação e fluxo de reservas.
5. Extrair os painéis SMTP/templates e a fila compartilhada.
6. Montar as quatro abas e retirar SMTP/templates de Sistema.
7. Executar as verificações abaixo e corrigir apenas regressões desta tarefa.

Não adicionar dependências, migrations, branches, commits, push ou PR.

## Verificação e aceite

Durante a implementação, ampliar os testes existentes pertinentes, especialmente `next-app/tests/notifications-foundation.test.mjs` e `next-app/tests/system-settings.test.mjs`. Ajustar referências dos testes aos painéis extraídos, sem eliminar verificações de senha, prévia ou restauração.

Cobrir:

- Filtragem por canal antes do limite.
- Simulação WhatsApp e transições inválidas.
- Aquisição concorrente impedindo processamento duplicado.
- Telefone válido, ausente, inválido e alterado pelo cliente.
- E-mail preservado quando WhatsApp não for elegível.
- Mesmo evento nos dois canais com chaves distintas.
- Reexecução de lembretes sem registros duplicados.
- Falha de um canal sem impedir a tentativa do outro.
- SMTP e templates preservados após extração.

Em `next-app`, executar:

- `npm run typecheck`
- `npm test`
- `npm run lint`
- `npm run verify:complexity`
- `npm run verify:architecture`
- `npm run build`

Executar também `git diff --check`. Distinguir falhas preexistentes de regressões; não corrigir módulos alheios ao escopo.

Verificar visualmente:

- As quatro abas em `827 × 945`, `390 × 844` e aproximadamente `1900 × 1000`.
- Estados vazio, preenchido, erro e carregamento das filas.
- Troca de abas preservando rascunhos.
- SMTP completo e editor/prévia de template.
- Crops da navegação, ações das filas e editor.
- Ausência de cortes, sobreposição e rolagem horizontal acidental.
- `/admin/sistema` contendo apenas sua configuração remanescente.

**Concluído quando:** os quatro conteúdos estiverem centralizados, WhatsApp persistir e simular os eventos elegíveis com o telefone do cliente, os canais estiverem separados e os recursos existentes continuarem utilizáveis.

**Relato final do executor:** arquivos alterados, comportamento entregue, verificações executadas, screenshots/crops realmente inspecionados e limitações restantes.
