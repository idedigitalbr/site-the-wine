# Handoff: configurações gerais e encaixe na grade do Mapa do salão | Executor: modelo executor

Siga o escopo e as decisões deste documento. Se houver uma contradição real com o código atual, pare somente no ponto afetado, apresente a evidência e peça esclarecimento. Não redesenhe a solução por iniciativa própria.

## Objetivo e escopo

Adicionar, em `/admin/salao`, um bloco de configurações gerais logo abaixo do canvas, dentro da coluna central indicada na referência do usuário. Implementar exatamente as seis opções aprovadas, todas funcionais e inicialmente ativadas:

| Campo | Texto na interface | Descrição curta |
| --- | --- | --- |
| `snapToGrid` | Encaixar na grade | Alinha a posição e o tamanho dos elementos à grade. |
| `showGrid` | Mostrar grade | Exibe os pontos de referência da planta. |
| `zoomOnScroll` | Zoom com a roda do mouse | Aproxima ou afasta o mapa usando a roda do mouse. |
| `zoomOnPinch` | Zoom com pinça no trackpad | Permite aproximar ou afastar com o gesto de pinça. |
| `snapDoorsToWalls` | Encaixar portas nas paredes | Aproxima e alinha a porta a uma parede próxima. |
| `keepObjectsInBounds` | Manter objetos dentro da planta | Limita o posicionamento dos elementos à área da planta. |

Não adicionar controles de tamanho da grade, pan pelo fundo ou tecla Espaço. Preservar o pan pelo fundo já implementado, sem criar atalhos novos. Não adicionar guias de alinhamento, régua, seleção múltipla, junção efetiva de mesas ou mudanças na reserva pública. Não incluir novas dependências.

## Base confirmada

Repositório: `C:/Users/Windows/Desktop/The Wine`; aplicação em `next-app/`. Na preparação deste documento, checkout `main`, HEAD `8b3161c`, com alterações locais extensas, inclusive de notificações e do editor. Preservar essas alterações. Não criar branch, worktree, commit, push ou PR sem ordem explícita.

- `src/components/admin/FloorPlanEditorView.tsx::FloorPlanEditorView` compõe paleta, canvas e propriedades, cria elementos e salva por `PUT /api/admin/floor-plan`. A prévia também usa `FloorPlanCanvas`, com callbacks vazios.
- `src/components/admin/floor-plan/FloorPlanCanvas.tsx::FloorPlanCanvasInner` usa React Flow como câmera e SVG via `ViewportPortal`; eventos próprios implementam pan pelo fundo, movimento, tamanho e rotação. `panOnDrag` e `panOnScroll` estão desativados. Configurar `snapToGrid` do React Flow não afeta esses objetos SVG.
- `src/components/floor-plan/FloorPlanScene.tsx::FloorPlanScene` desenha um fundo SVG opaco; a grade do componente `Background` do React Flow pode ficar atrás desse fundo.
- `src/modules/floor-plan/domain/model.ts::FloorPlanDocument` contém `schemaVersion: 1`, `width`, `height`, `grid` e `elements`. A unidade espacial é centímetro e `DEFAULT_PLAN.grid` é 10.
- `src/modules/floor-plan/domain/normalize-document.ts::normalizeFloorPlanDocument` reconstrói explicitamente o documento, portanto descartará novos campos se não for atualizado.
- `src/modules/floor-plan/schemas/floor-plan-schema.ts::rawDocumentSchema` valida o payload antes da normalização. Novos campos precisam ser declarados aqui para sobreviver ao parsing Zod.
- `src/modules/floor-plan/domain/element-transforms.ts` oferece `snap`, `resizeBox`, `pointsBounds`, `areaBounds`, `movePoints` e `scalePoints`.
- `src/modules/floor-plan/domain/door-attachment.ts::snapDoorToWall` usa distância em pixels convertida pelo zoom: 14 px para encaixar, 28 px para desprender. Hoje retorna a porta original quando não há paredes, impedindo movimento nesse caso; corrigir esse caminho ao integrar a opção.
- `src/components/admin/floor-plan/useFloorPlanEditor.ts` gerencia documento, dirty, histórico e aplicação do estado salvo. `dirty` compara o documento com `state.draft`; a comparação deve usar a mesma normalização nos dois lados.
- O repositório MySQL salva documentos JSON; não é necessária migration para adicionar as preferências ao JSON.

Os caminhos `src/...` abaixo são relativos a `next-app/`. O comportamento de limites detalhado adiante é uma decisão desta spec, pois o pedido não estabeleceu o algoritmo geométrico.

## Contrato e persistência

Em `domain/model.ts`, exportar `FloorPlanEditorSettings` com os seis campos booleanos da tabela e `DEFAULT_EDITOR_SETTINGS`, contendo todos como `true`. Adicionar `editorSettings?: FloorPlanEditorSettings` a `FloorPlanDocument`. O campo é opcional no tipo de entrada para preservar os construtores e fixtures existentes; toda leitura operacional usa `getFloorPlanEditorSettings(document)` e toda normalização produz os seis campos completos.

Criar `src/modules/floor-plan/domain/editor-settings.ts` com `getFloorPlanEditorSettings(document)`: para cada campo, aceitar somente booleano; ausente ou inválido recebe `true`. Não usar coerção truthy/falsy. Devolver objeto novo para não compartilhar estado mutável. `DEFAULT_PLAN` deve conter cópia dos defaults.

Em `normalize-document.ts`, preservar e completar `editorSettings` usando o helper. Não modificar elementos, `grid` ou dimensões por causa da inicialização das preferências. Em `floor-plan-schema.ts`, aceitar `editorSettings` opcional com os seis booleanos opcionais; booleano explicitamente inválido no payload HTTP deve falhar na validação, enquanto JSON legado carregado diretamente pode receber defaults pela normalização. Manter `schemaVersion: 1` e os contratos de revisão/fingerprint.

Salvar as opções no rascunho e copiá-las na publicação pelo fluxo JSON atual, sem endpoint adicional, localStorage ou autosave. Alterar um checkbox marca o documento como alterado e registra uma ação desfazível. `Salvar rascunho`, recarga e confirmação devem preservar inclusive os valores `false`. Abrir documento antigo não deve marcar dirty somente pela inclusão dos defaults: normalizar o baseline e o documento de trabalho igualmente na inicialização e em `applyState`.

Mudar uma preferência não deve mover, redimensionar ou corrigir em lote os objetos existentes. As regras passam a valer na próxima edição do objeto. Pan e zoom não entram no documento nem no histórico. Durante um gesto ativo, usar uma cópia das preferências capturada no início; mudanças posteriores valem no gesto seguinte.

## Interface

Criar `src/components/admin/floor-plan/FloorPlanSettings.tsx`, componente controlado com `settings: FloorPlanEditorSettings`, `disabled?: boolean` e `onChange(patch: Partial<FloorPlanEditorSettings>): void`.

- Título `Configurações da planta`, seguido de `As opções são salvas com o rascunho do mapa.`
- Renderizar exatamente os seis checkboxes na ordem da tabela, com label clicável, descrição e foco visível. Reutilizar a aparência de `.floor-plan-toggle` de `FloorPlanProperties.tsx`; não copiar suas regras de estado.
- Integrar imediatamente depois de `FloorPlanCanvas`, dentro de `main.floor-plan-canvas-panel`, com margem superior de 16 px e separador. Duas colunas a partir de 768 px; uma coluna abaixo disso. Não posicionar por coordenadas absolutas ou altura fixa; o bloco cresce e o painel de propriedades continua independente.
- Desabilitar os checkboxes enquanto `saving` estiver ativo. Aplicar o patch por `editor.replaceDocument` sobre `editor.document.editorSettings`, mantendo os outros campos.
- Não renderizar esse bloco no modal de prévia.

## Comportamento geométrico

Criar `src/modules/floor-plan/domain/editor-constraints.ts` para funções puras, separando encaixe, limites e projeções. Manter componentes com responsabilidades de eventos, sem acumular toda a matemática em JSX. Os algoritmos abaixo se aplicam a mesas, itens, portas, janelas, áreas e paredes.

### Encaixe na grade

Usar `document.grid` existente, sem novo seletor. O espaçamento não depende do zoom. `snap(v, grid) = round(v / grid) * grid`.

1. Movimento: calcular o candidato sempre a partir do elemento original e do deslocamento total do gesto. Mesas/itens usam o centro `(x,y)` como âncora; áreas/paredes usam o primeiro ponto. Encaixar a âncora candidata e aplicar uma única translação a todos os pontos. Preservar distâncias internas, rotação e tamanho.
2. Redimensionamento: converter o deslocamento do ponteiro do mundo para os eixos locais da rotação do elemento antes de calcular largura/altura. Quantizar as dimensões controladas pela alça, com mínimo de uma unidade positiva. Quando a proporção estiver travada, quantizar apenas a dimensão principal: horizontal se a alça tiver componente leste/oeste, vertical nas alças norte/sul; derivar a outra pela proporção original, mesmo que ela não seja múltipla da grade. Preservar a âncora oposta. Áreas usam seu retângulo local; paredes usam seus pontos e não devem gerar divisão por zero em segmentos horizontais/verticais.
3. Campos numéricos das propriedades aceitam valores exatos digitados; não aplicar quantização da grade nesses campos. Aplicar somente a regra de limites abaixo. Criar novos elementos mantém os defaults existentes, encaixando sua âncora se a opção estiver ativa.
4. Rotação permanece livre, sem arredondamento angular ou encaixe de ângulo introduzido por esta funcionalidade.
5. Desativar `snapToGrid` elimina exclusivamente a quantização. Não elimina o encaixe de portas ou a restrição de limites.

Não acumular deltas já arredondados a cada evento; isso provoca deriva. Um gesto completo deve produzir uma única entrada de histórico.

### Manter objetos dentro da planta

Com a opção ativa, manter o contorno físico do objeto dentro de `[0,width] × [0,height]` quando ele couber. Desconsiderar texto, lápis e alças ao medir. Para áreas, rotacionar seus pontos ao redor do centro antes de medir. Para mesas e itens, usar os quatro cantos do retângulo rotacionado como limite conservador, inclusive redondos. Para paredes, incluir metade da espessura. Para portas, incluir a folha e o arco desenhados em `FloorPlanScene::drawDoor`, não apenas seu retângulo nominal.

- Calcular AABB em coordenadas do mundo depois da transformação proposta.
- Se a largura da AABB couber no documento, corrigir X pela translação mínima que deixe `minX >= 0` e `maxX <= width`; mesma regra para Y.
- Se a AABB for maior que a planta em algum eixo, centralizar somente esse eixo e permitir o excesso simétrico. Não reduzir automaticamente o elemento nem produzir salto entre bordas. Essa exceção deve ser determinística e coberta por verificação.
- Aplicar ao criar, arrastar, redimensionar, rotacionar e alterar dimensão/rotação nas propriedades. Preservar o tamanho solicitado, alterando somente a posição para conter o resultado. Ao desativar, coordenadas negativas e objetos fora da planta são permitidos.
- A restrição de limites vence o encaixe de grade perto das bordas; é aceitável a âncora ficar fora do múltiplo da grade para caber na planta.
- Não usar o viewport/câmera como limite: mover a visão ou dar zoom jamais move objetos.

### Encaixe de portas e prioridade

Ordem única para calcular o candidato: transformação livre → grade, se ativa → encaixe de porta, se ativo → limites, se ativos. O encaixe na parede pode sair da grade. Se a correção final de limites deslocar a porta para fora da posição calculada no segmento, remover `wallAttachment` para não persistir vínculo falso.

- Com `snapDoorsToWalls=false`, mover a porta livremente, preservando sua rotação; limpar o vínculo da porta somente quando ela for movida ou editada manualmente. Desmarcar o checkbox isoladamente não deve deslocar nem regravar todas as portas.
- Com a opção ativa, reaproveitar os limiares de 14/28 px. Usar a posição candidata do centro da porta, descontando o ponto onde o usuário segurou; não usar diretamente o ponteiro e fazer a porta saltar.
- Para desprendimento durante o mesmo arraste, usar o vínculo corrente da porta na escolha do limiar, mas a posição livre continua derivada da origem do gesto. Não usar sempre o vínculo inicial.
- Na ausência de parede/segmento válido, devolver a porta na posição candidata com vínculo nulo. Resolver empates por ID da parede e índice do segmento. Ignorar segmentos degenerados.
- Preservar portas simples/duplas e sentido de abertura. Não introduzir recorte automático nas paredes nesta tarefa.

## Grade e câmera

Em `FloorPlanScene`, desenhar a grade no próprio SVG, depois do fundo opaco e antes dos elementos, usando `<defs><pattern>` e retângulo com `pointerEvents="none"`. ID do pattern deve ser exclusivo por instância para o editor e a prévia não colidirem. Grade deve acompanhar coordenadas/zoom do mapa, com pontos discretos nas interseções espaçadas por `document.grid`. Não alterar a posição dos objetos ao ocultar a grade. Remover `Background` do canvas para não desenhar duas grades ou uma grade invisível atrás do SVG. SVG técnico da planta é permitido; não trocar ícones Lucide por desenhos manuais.

Em `FloorPlanCanvas`, derivar `zoomOnScroll` e `zoomOnPinch` das preferências efetivas. Passar explicitamente essas propriedades ao React Flow, manter `panOnScroll=false`, `panOnDrag=false`, `zoomOnDoubleClick=false`, limites de zoom existentes e pan próprio pelo fundo. Desativar a ativação por tecla alternativa de zoom (`zoomActivationKeyCode=null`) e o atalho nativo de pan (`panActivationKeyCode=null`), para não contornar os checkboxes nem criar gesto concorrente com o editor.

- Roda normal usa somente `zoomOnScroll`; gesto de pinça, inclusive eventos de trackpad equivalentes a Ctrl+wheel reconhecidos pelo React Flow, usa somente `zoomOnPinch`. Não bloquear Ctrl+wheel com listener genérico que desabilite a pinça sem respeitar a opção.
- Ambos ligados: permitir zoom sobre o mapa; ambos desligados: roda volta a rolar a página, sem travar a navegação. Usar a API da versão instalada para permitir propagação de scroll desabilitado; não instalar outra biblioteca. Se necessário para a distinção roda/pinça, criar um filtro de wheel limitado ao contêiner do canvas com remoção no cleanup.
- Botões `+`, `−` e enquadrar continuam funcionando independentemente dos checkboxes.
- Desabilitar zoom por scroll/pinça não muda o zoom atual. Alterar qualquer configuração não reinicializa o React Flow nem chama `fitBounds`.
- No modal de prévia, usar as preferências do documento efetivamente mostrado; não permitir mutação ou acionar snap/limites por navegação. Evitar exibir lápis/alças com callbacks vazios: adicionar `readOnly` explícito ao canvas/scene e usá-lo nessa prévia.

## Arquivos e sequência de execução

1. `domain/model.ts`, novo `domain/editor-settings.ts`, `domain/normalize-document.ts`, `schemas/floor-plan-schema.ts` — implementar o contrato e compatibilidade de JSON. Conferir `infrastructure/mysql-floor-plan-repository.ts` e ajustar somente se algum construtor explícito eliminar as opções.
2. Novo `domain/editor-constraints.ts`, `domain/element-transforms.ts` e `domain/door-attachment.ts` — implementar os cálculos fechados acima em funções pequenas. Preservar os contratos que já têm consumidores ou atualizar todos os consumidores identificados. Não aproveitar esta tarefa para corrigir indiscriminadamente outras falhas do editor.
3. `useFloorPlanEditor.ts` — normalizar baseline, encapsular atualização de opções e aplicar limites nos caminhos de edição por propriedades. Não duplicar entradas de histórico ao validar o candidato.
4. Novo `FloorPlanSettings.tsx`, `FloorPlanEditorView.tsx`, `src/app/globals.css` — criar/integrar bloco, estados controlados, estado disabled e layout responsivo. Reutilizar tokens do painel e manter as alterações locais de outros módulos.
5. `FloorPlanCanvas.tsx`, `FloorPlanScene.tsx` — aplicar regras nos gestos, grade no SVG, câmera e modo de prévia. Garantir término em `pointerup`, `pointercancel` e perda de foco para não continuar arrastando depois de soltar ou alternar janela. Alteração nas configurações não deve perder seleção/modo lápis.
6. Adicionar testes de domínio relevantes para normalização, geometria e prioridades em `next-app/tests/floor-plan-editor-settings.test.mjs`, seguindo o mecanismo de carregamento TypeScript já usado pelos testes do projeto. Verificar interação no navegador, com rascunho de teste e sem publicar o mapa real.

## Aceite e verificação do executor

Executar a partir de `next-app/`: `npm run typecheck`, `npm run lint`, `npm run verify:complexity`, `npm run verify:architecture` e `npm test`. Executar `git diff --check` na raiz. Rodar build se forem necessárias mudanças adicionais na composição da rota ou surgirem erros de compilação; não criar scripts npm novos para esta tarefa.

Casos mínimos:

- Documento legado sem opções recebe seis defaults verdadeiros; `false` sobrevive ao parser, salvamento e recarga. Abertura legada não gera dirty artificial.
- Existem exatamente seis checkboxes; não existe seletor de espaçamento nem controles de pan/tecla Espaço. Configurações ficam abaixo do canvas em desktop e mobile, sem sobreposição.
- Ocultar grade mantém snap ativo; desativar snap mantendo grade produz movimento livre. Repetir movimento em dois níveis de zoom confirma o mesmo espaçamento em centímetros.
- Encaixe não altera proporção, círculo ou rotação; redimensionamento de objeto rotacionado segue seus eixos, com uma ação de desfazer por gesto.
- Testar mesa, item, área e parede nos limites, incluindo rotação, elemento maior que a planta e opção desligada. Nome e metadados permanecem iguais.
- Testar porta com e sem paredes, opção ligada/desligada, soltura no mesmo gesto e conflito parede/grade/limite. Vínculo persistido corresponde à posição final.
- Testar as quatro combinações roda/pinça. Botões de zoom funcionam em todas; fundo continua fazendo pan e arraste de objeto continua movendo só o objeto.
- Alternar opção é desfazível; salvar/restaurar não perde opções. Prévia respeita visualização/câmera e não permite editar elementos.
- Capturar o bloco em 1440×900 e 390×844; relatar quais gestos foram realmente verificados e qualquer limitação de trackpad disponível.

Pare se: houver contrato persistido incompatível ou infraestrutura ausente que impeça preservar documentos existentes, ou mudança concorrente nos mesmos trechos impossibilitar inferir as duas intenções. Erros preexistentes fora dos arquivos afetados devem ser relatados separadamente, preservando o trabalho local.

Relato final: informar opções implementadas, salvamento/compatibilidade, verificações executadas e resultados reais, limitações concretas e arquivos principais. Não declarar aceites não exercitados. Não publicar nem alterar credenciais.

## Estado desta entrega

Esta é somente a especificação. A preparação consultou código e memória do projeto; não implementou a funcionalidade nem executou testes. O modelo executor não foi nomeado pelo usuário.
