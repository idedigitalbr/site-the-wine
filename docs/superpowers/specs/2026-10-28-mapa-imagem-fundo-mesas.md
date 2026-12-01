# Handoff: mapa com imagem de fundo e ferramentas de mesas | Executor: modelo executor

Siga o escopo e as decisões deste documento. Se houver contradição real com o código atual, pare no ponto afetado, apresente a evidência e peça esclarecimento; não redesenhe a solução. Trabalhe no checkout local main, preserve alterações existentes e não faça commit, push, PR, branch ou worktree.

## Objetivo e escopo

Simplificar `/admin/salao`: retirar Estrutura e Itens da paleta, manter a criação de mesas e permitir carregar uma única imagem de planta atrás delas. A imagem tem dimensões físicas editáveis, inicia com 50 m no maior lado e proporção preservada. O botão Maximize2 enquadra a imagem com pequena margem. Preservar propriedades, disponibilidade, junções explícitas, linhas azuis, grade, navegação, histórico, rascunho e publicação.

Somente este editor e sua prévia estão no escopo. Não integrar a seleção do mapa à reserva pública ou à aba Reservas nesta entrega. A imagem não deve produzir paredes, áreas, obstáculos ou mesas automaticamente.

## Base confirmada e análise do ambiente

Todos os caminhos abaixo são relativos à raiz `C:/Users/Windows/Desktop/The Wine`.

- Frontend Next.js 16.3.8/React 19.2.8; editor usa `@xyflow/react` 12.11.5 para câmera e SVG próprio para objetos. Reutilizar essa arquitetura, sem biblioteca nova.
- `next-app/src/components/admin/FloorPlanEditorView.tsx::createTable`, `addElement`, `selectTool` compõem a criação; `FloorPlanPalette.tsx::groups` contém Estrutura, Mesas e Itens.
- `next-app/src/components/admin/floor-plan/useFloorPlanEditor.ts::useFloorPlanEditor` controla documento, seleção, gestos, undo/redo, dirty e vínculos.
- `next-app/src/components/admin/floor-plan/FloorPlanCanvas.tsx::fitContent`, `viewportForContent`, `toWorld` controlam enquadramento e conversão do ponteiro. A conversão atual usa a matriz inversa do SVG. Preservar essa compensação.
- `next-app/src/components/floor-plan/FloorPlanScene.tsx` desenha grade, elementos, linhas e controles; `FloorPlanTransformOverlay.tsx` fornece alças após o lápis.
- `next-app/src/modules/floor-plan/domain/model.ts::FloorPlanDocument` usa centímetros internos, documento padrão de 1200 × 900 cm e `grid=20`. A grade visual é de 100 cm; ela não é o espaçamento de snap.
- `next-app/src/modules/floor-plan/schemas/floor-plan-schema.ts::rawDocumentSchema` limita largura/altura a 10000 cm e descarta campos desconhecidos. `normalize-document.ts::normalizeFloorPlanDocument` precisa conservar qualquer campo novo explicitamente.
- `mysql-floor-plan-repository.ts` persiste JSON do documento em rascunhos/publicações e vínculos em `graph_json`; migration 018 contém essas tabelas. `rowToTable` importa medidas reais já existentes; `toDocument` também gera áreas legadas.
- Upload de notificações em `next-app/src/app/api/admin/notifications/email/assets/route.ts` já demonstra sessão administrativa, multipart e checagem de assinatura PNG/JPEG/WebP. Usar como referência de validação, sem acoplar o mapa à tabela ou ao endpoint de notificações e sem copiar acesso MySQL para a rota.
- Working tree está sujo, incluindo mudanças parciais de resize/medidas feitas antes de um cancelamento. Elas não estão validadas. Não assumir que o editor atual passou em verificações nem revertê-las automaticamente.

Requisito esclarecido pelo usuário: 50 m é o comprimento inicial do maior lado, não 50 m² nem tamanho fixo. Escolha de implementação: os 2 m das novas mesas também representam diâmetro/lado maior, mantendo o formato retangular.

## Decisões fechadas

### Paleta, mesas e legado

1. Paleta contém Selecionar e grupo Mesas com Quadrada, Redonda e Retangular. Retirar ações de criação de paredes, áreas, portas, janelas e itens; retirar também imports e fábricas que ficarem sem uso. A imagem será configurada em seção própria abaixo do canvas, não como item da paleta.
2. Mesas novas: quadrada 200 × 200 cm, redonda 200 × 200 cm, retangular 200 × 133,333333 cm (razão 3:2). `keepAspectRatio=true`, `allowJoin=false`, capacidades e disponibilidade mantêm os defaults atuais. Ao exibir dimensões em metros, mostrar duas casas, sem reduzir a precisão interna durante arraste.
3. Não redimensionar mesas salvas nem inventário importado. Ajustar `createTable` e `createTableElement` para novos objetos; manter dimensões explícitas importadas/salvas e os fallbacks legados de normalização.
4. Estruturas/itens existentes continuam persistidos, visíveis e editáveis/removíveis como hoje; apenas sua criação sai das ferramentas. Não apagar áreas, obstáculos, `areaId`, inventário ou reservas, e não reclassificar junções existentes.
5. Preservar `joinLinks`, elegibilidade de ambas as mesas e avisos amigáveis. A imagem nunca participa de vizinhança, junção ou obstáculos. Manter o alcance atual de 2 m entre centros para listar novas mesas próximas, incluindo vínculos existentes fora desse alcance; este pedido não muda a regra de junção.

### Modelo da imagem e armazenamento

Adicionar a `model.ts` um tipo `FloorPlanBackground` e o campo opcional `background: FloorPlanBackground | null` em `FloorPlanDocument`, com este contrato:

```ts
type FloorPlanBackground = {
  assetId: string; // inteiro positivo decimal serializado
  name: string;
  naturalWidth: number; // pixels; inteiro positivo
  naturalHeight: number;
  x: number; // centro, cm
  y: number;
  width: number; // cm
  height: number;
  keepAspectRatio: boolean;
};
```

- Imagem é camada separada, não um novo `FloorElement`. Não entra no fingerprint do inventário nem em `graph_json`.
- Documentos antigos sem campo normalizam para `background:null`. Manter schemaVersion 1 com extensão opcional retrocompatível; incluir o campo no schema antes da transformação. Campo inválido enviado por PUT gera 400; não descartar silenciosamente uma imagem válida na ida/volta.
- Criar `database/migrations/021_create_floor_plan_assets.sql` (verificar disponibilidade desse número antes; se ocupado, usar o próximo sequencial livre) com tabela `floor_plan_assets`: id BIGINT UNSIGNED AUTO_INCREMENT PK, filename VARCHAR(160), mime_type VARCHAR(32), byte_size INT UNSIGNED, blob_data MEDIUMBLOB, created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3). Todas as colunas NOT NULL. Não alterar migrations já existentes.
- Criar upload autenticado `POST /api/admin/floor-plan/assets`, multipart `file`, aceitando PNG/JPEG/WebP de 1 byte até 5 MiB. Conferir MIME e assinatura, rejeitar SVG/GIF e arquivos incompatíveis com 400. Responder 201 `{id:string,url:string}`; URL relativa `/api/floor-plan-assets/{id}`. 401 para falta de sessão e 503 para falha de armazenamento. Não logar conteúdo do arquivo.
- Criar `GET /api/floor-plan-assets/[id]` para servir bytes com Content-Type validado, Content-Length, `X-Content-Type-Options:nosniff` e `Cache-Control:public,max-age=31536000,immutable`; IDs inválidos/inexistentes retornam 404. Leitura é pública para permitir a futura visualização da planta, upload é administrativo. Avisar na seção de upload: “Use uma imagem da planta sem informações privadas.”
- Rotas usam composição em `next-app/src/server/floor-plan/composition.ts`; criar porta `FloorPlanAssetRepository` em `application/ports.ts`, casos de uso de salvar/ler assets no application e `infrastructure/mysql-floor-plan-asset-repository.ts`. MySQL fica na infraestrutura. Não usar base64 no documento, URLs externas, blob URLs persistidas nem disco temporário como armazenamento definitivo.
- Ao salvar rascunho, validar que `background.assetId` existe. IDs inexistentes retornam 400. Imagens antigas continuam armazenadas para undo e publicações históricas; remover/trocar fundo não apaga o asset físico. Limpeza de assets órfãos fica fora do escopo.

### Importação, edição e geometria

1. Seção “Imagem de fundo” abaixo do canvas e antes das configurações: botão “Adicionar imagem” se ausente; com imagem, nome, “Trocar imagem”, “Remover imagem”, largura (m), altura (m) e checkbox “Manter proporção” inicialmente marcado. Remover pede confirmação e remove só `background`.
2. Arquivo é decodificado no navegador antes do upload; exigir dimensões positivas, cada lado até 16384 px e total até 40 milhões de pixels. Servidor valida bytes/MIME/tamanho; dimensões fornecidas ao documento passam por validação numérica, não são consideradas prova de segurança do arquivo.
3. Desabilitar ações concorrentes durante upload; manter fundo anterior e edição intactos em cancelamento, decode inválido ou falha HTTP. Cancelar/ignorar resposta após desmontagem; nunca substituir por resposta obsoleta. Aplicar upload bem-sucedido como uma única operação de histórico; não publicar automaticamente.
4. Primeiro fundo: `width=10000*naturalWidth/max(naturalWidth,naturalHeight)` e altura equivalente. Centro coincide com o centro da caixa ocupada pelas mesas; sem mesas, usar o centro atual do documento. Ampliar área de trabalho conforme item seguinte, sem deslocamento relativo entre fundo e mesas. Enquadrar após inserir.
5. Trocar imagem conserva centro, largura e estado do checkbox. Com proporção ativa, recalcular altura pela razão da nova imagem; sem proporção, conservar largura e altura. Remover/trocar não altera posição, tamanho ou vínculos de mesas.
6. Campos aceitam vírgula ou ponto; exibem duas casas em repouso. Durante digitação, manter rascunho local sem reformatar a cada tecla; confirmar valor válido no blur ou Enter, restaurar valor anterior com Escape. Mínimo 1 cm, máximo 100000 cm (1000 m) em cada lado; rejeitar NaN, zero ou negativos com mensagem junto ao campo.
7. Com proporção ativa, edição de largura recalcula altura e vice-versa pela razão atual. Desativar libera os eixos. Reativar fixa a proporção que a imagem tem naquele instante, sem salto. SVG deve permitir distorção com `preserveAspectRatio="none"`; a trava é aplicada pela geometria.
8. Botão “Editar tamanho no mapa” nessa seção ativa moldura e alças do fundo. Só nesse modo o fundo intercepta eventos no espaço livre: pode arrastar e redimensionar; mesas continuam acima e selecionáveis. Escape ou seleção de mesa encerra esse modo. Sem esse modo, a imagem tem pointer-events none e o gesto no espaço livre move a câmera. Não incluir rotação do fundo neste escopo.
9. Resize usa ponto fixo oposto à alça e delta no sistema de coordenadas do SVG; manter canto/borda oposta e compensar zoom. Arrastar conserva ponto de captura. Snap só ao mover, nunca ao redimensionar. Fundo não usa cast para ItemElement nem assume campo rotation inexistente.
10. Área de trabalho expande automaticamente para conter a imagem com 200 cm de margem por lado. Nunca encolher documento automaticamente. Se bordas ultrapassarem x/y=200, transladar fundo e TODOS os elementos pelo mesmo delta positivo, incluindo pontos de áreas/paredes; IDs/vínculos permanecem. Atualização, expansão e translação são uma única operação de histórico por gesto. Não mover mesas acompanhando mero resize do fundo, exceto essa translação global de preservação de coordenadas relativas.
11. Elevar limites de largura/altura do documento a 200000 cm (2000 m). Não alterar a escala: 100 cm continuam sendo 1 m; grade visual de 1 m e snap de document.grid continuam funcionais. Não aplicar o limite atual de 10000 de resizeBox ao fundo. Com fundo ausente, manter documentos e limites existentes.

### Renderização e enquadramento

- Ordem: superfície, grade, imagem, estruturas legadas, linhas de junção e mesas/itens na ordem existente, controles. A imagem é opaca conforme seu arquivo e pode esconder a grade; a grade permanece visível nas margens/partes transparentes. Não aplicar transparência forçada nem desenhar a grade sobre a planta.
- Em `FloorPlanCanvas`, usar SVG com largura/altura explícitas em unidades do documento dentro de ViewportPortal, de forma que uma unidade SVG corresponda a uma unidade de câmera. Não combinar fit da câmera com uma segunda redução implícita via SVG width/height 100%. Manter `getScreenCTM().inverse()` para ponteiro.
- Com fundo: Maximize2 chama “Enquadrar planta”, usando somente os limites da imagem, centrada com padding de 24 pixels em cada lado do viewport. Fórmula: zoom=min((viewportWidth-48)/imageWidth,(viewportHeight-48)/imageHeight), com dimensões disponíveis mínimas de 1 px; translação centraliza o centro da imagem. O fundo inteiro deve caber. Não enquadrar a área de trabalho ampliada nem incluir mesas distantes nesse caso.
- Remover o piso atual de zoom 0.1 da função de fit. Usar intervalo de câmera de 0.0001 até 8, suficiente para os limites definidos; clamp consistente no fit e ReactFlow. Clique repetido produz o mesmo enquadramento. Botões +/− e scroll continuam funcionando.
- Sem fundo, enquadrar conteúdo existente; mapa vazio enquadra documento. Aplicar fit na carga inicial e após importação/troca concluída; não reiniciar câmera em seleção, resize, digitação, salvamento ou render comum. Em undo/redo não impor fit automático. A prévia readOnly também exibe/enquadra o fundo, sem ferramentas de edição.
- Falha ao carregar asset mostra aviso com retry e mantém mesas utilizáveis; nunca limpar o fundo persistido por falha de rede.

## Arquivos e responsabilidades

Além dos novos assets/rotas/migration acima:

- `domain/model.ts`, `domain/normalize-document.ts`, `schemas/floor-plan-schema.ts`: contrato, defaults, roundtrip e limites. Criar `domain/background-geometry.ts` para criação proporcional, resize ancorado, expansão/translação e bounds; criar `domain/viewport.ts` para fit puro compartilhado/testável.
- `FloorPlanPalette.tsx` e `FloorPlanEditorView.tsx`: paleta reduzida, novas medidas, importação, seção e coordenação das operações. Preservar layout/tokens existentes.
- Criar `components/admin/floor-plan/FloorPlanBackgroundSettings.tsx` para campos/upload e `FloorPlanBackgroundOverlay.tsx` para alças exclusivas do fundo; arquivo relativo a `next-app/src/`.
- `useFloorPlanEditor.ts`: operações atômicas de fundo, estado transitório de edição separado de selectedId de elementos, undo/redo e dirty; não salvar estado da câmera no documento.
- `FloorPlanCanvas.tsx`: gestos de fundo, coordenadas, fit e câmera. `FloorPlanScene.tsx`: SVG image, ordem e estado de falha. Usar `<image href>` com URL derivada do assetId, sem aceitar URL arbitrária.
- `FloorPlanSettings.tsx`: esconder “Encaixar portas nas paredes”, mantendo flag legada serializada; manter as outras opções. “Manter objetos dentro da planta” continua referindo-se à área de trabalho, não ao retângulo da imagem.
- `mysql-floor-plan-repository.ts`: manter JSON completo, fallback sem fundo e validação de referência antes de save. `persistTables` continua com centímetros e posições normalizadas pelo documento, inclusive depois da expansão. Não alterar inventário ao apenas fazer upload.
- `next-app/src/app/globals.css`: somente estilos necessários à seção, estados e alças, reutilizando classes/tokens do editor.
- Não concluir ou ampliar as correções parciais de áreas/paredes canceladas; preservar esses arquivos e reportar se interferirem diretamente no escopo.

## Execução e verificação

1. Inspecionar instruções locais e estado das alterações existentes. Ler guia local do Next antes de criar rotas. Implementar contrato, geometria pura e normalização.
2. Implementar migration, portas, infraestrutura, composição e rotas dos assets. Usar instalador/migrador existente; não aplicar migration em ambiente remoto. Se banco local não puder ser migrado, reportar e não fingir validação do upload.
3. Implementar estado/histórico, paleta, mesas novas, controles de fundo e renderização. Implementar câmera com transformação única e fit especificado.
4. Criar `next-app/tests/floor-plan-background.test.mjs`, seguindo o carregamento TS dos testes floor-plan existentes: proporções paisagem/retrato, deformação/trava, resize com âncora, expansão preservando posições relativas, roundtrip antigo/novo, fit com 24 px e vínculo inalterado. Cobrir contrato de upload e referência ausente com doubles de repositório, sem depender do MySQL para a suíte unitária.
5. Após implementação, em next-app executar `npm run typecheck`, `npm test`, `npm run lint`, `npm run verify:complexity`, `npm run verify:architecture` e `npm run build`. Rodar `git diff --check` na raiz. Identificar falhas preexistentes por evidência, sem corrigir notificações fora do escopo.
6. Verificar em navegador `/admin/salao`, desktop e largura 390 px: importar PNG paisagem e JPEG retrato, alterar largura/altura nos dois modos, resize nos quatro cantos com zoom diferente, arraste, enquadrar repetidamente, trocar/remover/undo/redo, salvar/recarregar e publicar/prévia. Conferir que a imagem não rouba gestos de mesas, que selecionar/salvar não move câmera e que referências não desaparecem no roundtrip. Não publicar alterações de mapa real sem autorização; usar documento de teste ou doubles quando necessário.

## Aceite

- Nenhuma ferramenta de criação de estrutura/item; três formatos de mesa disponíveis e novos objetos com 2 m no maior lado. Mesas existentes mantêm dimensões.
- Imagem persistente atrás das mesas, maior lado inicial 50 m, proporção ativa e desativável; alterações preservadas após salvar/recarregar/publicar. Imagem não é uma mesa nem obstáculo.
- Maximize2 centraliza a imagem inteira com pequena margem de 24 px; objetos distantes não afastam esse fit. Movimento e resize seguem o ponteiro sob zoom.
- Junções e linhas azuis existentes permanecem; upload, troca e resize não alteram capacidades/disponibilidade/vínculos.
- Erros de upload/decode/rede mantêm o último estado válido. Legado não é apagado. Uma ação/gesto pode ser desfeita integralmente.

Relato final do executor: arquivos alterados, migration criada/aplicada ou pendente, verificações executadas, viewports e estados realmente inspecionados, limitações concretas. Esta spec foi preparada sem implementação nem execução de testes.
