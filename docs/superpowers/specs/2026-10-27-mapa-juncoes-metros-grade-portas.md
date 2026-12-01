# Handoff: mapa em metros, junções autorizadas e edição de elementos | Executor: modelo executor

Siga o escopo e as decisões deste documento. Se encontrar contradição real entre esta spec e o código atual, pare somente no ponto afetado, apresente a evidência e peça esclarecimento. Não redesenhe a solução por conta própria. Esta spec é autossuficiente e substitui, nos pontos abaixo, as regras anteriores de compatibilidade automática e de encaixe durante transformações.

## Objetivo e escopo

Atualizar `/admin/salao` para exibir medidas em metros e uma grade quadrada de 1 m; permitir que o gestor autorize explicitamente pares de mesas para junção futura; desenhar essas autorizações com linhas azuis; tornar os avisos compreensíveis; permitir remover elementos nas propriedades; aplicar encaixe na grade somente ao arrastar; corrigir o desenho das portas conforme a referência de um quarto de círculo.

Implementar no checkout local `main`, preservando alterações preexistentes. Não criar branch/worktree, commit, push ou PR. Não implementar seleção de mesas no wizard público ou na aba administrativa de reservas. Preparar e persistir o contrato que essas telas consumirão futuramente. Autorizar um par no editor não cria reserva nem combinação operacional de mesas.

## Base confirmada

Todos os caminhos abaixo são relativos à raiz do repositório; o frontend está em `next-app/`.

- `next-app/src/modules/floor-plan/domain/model.ts`: `FloorPlanDocument` tem `schemaVersion: 1`, dimensões, `grid`, `elements` e configurações; medidas internas são centímetros. Mesas são exclusivamente elementos `kind: 'table'`; `allowJoin` e `reservable` são flags distintas.
- `domain/geometry.ts`, no mesmo módulo: `evaluateTablePair` bloqueia por geometria/área/flags; `validateTableSelection` valida conectividade. O limiar de vizinhança usado no editor é 200 cm entre centros. O motivo `overlap` atualmente é inferido apenas de uma projeção e pode ser falso.
- `next-app/src/components/admin/FloorPlanEditorView.tsx`: monta vizinhos, adiciona elementos e salva/publica via `/api/admin/floor-plan`.
- `next-app/src/components/admin/floor-plan/useFloorPlanEditor.ts`: documento, seleção, atualização, histórico e gestos. `updateElement` reaplica restrições e pode causar segundo encaixe após o canvas.
- `next-app/src/components/admin/floor-plan/FloorPlanCanvas.tsx`: gestos e conversão correta do ponteiro pelo `getScreenCTM().inverse()` do SVG. Preservar essa conversão e o offset de arraste.
- `next-app/src/components/admin/floor-plan/FloorPlanProperties.tsx`: medidas em cm, flags e motivos técnicos sem tradução. Ainda não possui remoção nem autorização de pares.
- `next-app/src/components/floor-plan/FloorPlanScene.tsx`: grade SVG de pontos, desenho das portas e camadas dos elementos.
- `next-app/src/modules/floor-plan/domain/element-transforms.ts`: rotação com magnetismo de 8° nos múltiplos de 90°. Preservar esse recurso angular, independente da grade espacial.
- `next-app/src/modules/floor-plan/domain/editor-constraints.ts`: encaixe de posição e dimensões. `door-attachment.ts` contém encaixe/desencaixe de portas.
- `next-app/src/modules/floor-plan/schemas/floor-plan-schema.ts` usa Zod; campos novos precisam entrar no schema para não serem descartados.
- `next-app/src/modules/floor-plan/infrastructure/mysql-floor-plan-repository.ts` persiste documento JSON, revisões e publicações; `graph_json` é gravado hoje com `edges: []`. O inventário de mesas existe separadamente em `restaurant_tables`.

## Decisões fechadas

### 1. Metros e grade

1. Manter todas as coordenadas, dimensões e `document.grid` internamente em centímetros; `100` unidades equivalem a `1 m`. Não multiplicar/dividir documentos antigos ao carregar e não mudar `schemaVersion`.
2. Criar `next-app/src/modules/floor-plan/domain/measurements.ts` com `centimetersToMeters`, `metersToCentimeters` e `formatMeters`. Exibir em português com até duas casas decimais e unidade `m`; por exemplo, `144 cm` vira `1,44 m`. A conversão de entrada deve preservar a dimensão interna sem arredondar para a grade.
3. Converter os campos de largura, altura e espessura para metros nas propriedades, com `step=0.01`; mínimo equivalente ao limite interno atual de 1 cm. Manter rascunho de texto local durante digitação para aceitar separador decimal, permitir apagar e redigitar, e confirmar apenas número finito positivo. Entrada inválida não deve gravar zero/NaN; mostrar `Informe uma medida maior que zero.`
4. Distâncias de vizinhos continuam sendo entre centros para preservar o significado atual. Rotular a seção com ajuda `Distância medida entre os centros das mesas.` e exibir em metros. Não apresentar esse número como vão livre entre bordas.
5. Quando `showGrid` estiver ativo, substituir pontos por linhas horizontais e verticais formando quadrados de **100 × 100 unidades internas**, atrás de todas as áreas, linhas de junção, estruturas e mesas. Grade com origem `(0,0)`, traço discreto e `pointerEvents="none"`. Exibir legenda `Cada quadrado = 1 m`. Ocultar pela opção existente `Mostrar grade`.
6. Separar grade visual e passo de encaixe: `document.grid` continua sendo o passo existente de arraste (padrão atual 20 cm = 0,20 m); não forçar arrastes em saltos de 1 m e não reescalar documentos. Atualizar descrição: `Encaixa o arraste a cada {passo em metros}. Não altera tamanho nem rotação.` A grade visual é sempre de 1 m, independentemente desse passo. Não criar seletor novo de espaçamento.

### 2. Autorização manual de junções

Adicionar ao documento `joinLinks: Array<{ tableIds: [string, string] }>`; documentos antigos sem campo normalizam para `[]`. Adicionar o mesmo campo ao `DEFAULT_PLAN`.

Cada par é uma aresta não direcionada: ordenar os dois IDs por comparação lexical simples, rejeitar autopar, deduplicar e ordenar os pares para serialização estável. As pontas devem existir no mesmo documento e ser `kind: 'table'`. Nomes não determinam o tipo: `Adega 01`, `Adega 02` etc. são mesas no inventário atual e podem aparecer na lista; uma área chamada Adega não pode. Piano, porta, item, parede e área nunca podem ser pontas de junção.

Criar `next-app/src/modules/floor-plan/domain/join-links.ts` com helpers para canonicalizar, consultar, alternar, limpar e extrair arestas. O módulo deve importar tipos do modelo, sem depender de React ou do banco.

- Mostrar vizinhos a até **2 m entre centros**, ordenados por distância e, no empate, por ID. Remover o corte atual de 12 resultados para não esconder uma autorização. Mostrar também todos os pares já liberados da mesa selecionada, mesmo quando a distância superar 2 m; identificar esses casos com `Junção já liberada — mesa fora da proximidade de 2 m.`
- Em cada cartão, mostrar o checkbox **Liberar junção** quando ambas tiverem `allowJoin=true` e `reservable=true`. O checkbox significa autorização persistida do par, e não seleção de reserva.
- Motivos de geometria, distância, rotação, áreas e obstáculos passam a ser **orientações** ao gestor. Não impedir o checkbox por esses motivos: o gestor está autorizando explicitamente o arranjo físico. Não apagar a autorização por mover, redimensionar, girar ou alterar a área. A ajuda da seção deve explicar: `Revise a posição e os obstáculos antes de liberar. A liberação permite oferecer essas mesas juntas em uma reserva futura.`
- Se uma das flags necessárias estiver desativada, ocultar o checkbox e explicar o requisito com os nomes das mesas. Se a flag for desativada depois de existir uma autorização, remover imediatamente todas as arestas incidentes nessa mesa na mesma alteração/histórico. Reativar a flag não restaura autorizações antigas; desfazer restaura o estado inteiro anterior.
- Nunca inferir autorizações a partir de pares próximos, combinações antigas ou flags `allowJoin`. A flag da mesa habilita a possibilidade; `joinLinks` registra os pares efetivamente liberados.
- Normalização e servidor devem aplicar a mesma limpeza: IDs inválidos, não mesas, autopares, duplicatas e pares com flags desativadas não persistem como arestas válidas. Não aceitar tipos ou estruturas arbitrárias no schema. Limitar a 244650 pares, o máximo não direcionado para o limite já existente de 700 elementos; não criar limite menor silencioso.

### 3. Avaliação, avisos e seleções futuras

Preservar `evaluateTablePair` como API compartilhada, mas separar `geometricCompatible` (diagnóstico) de `joinEligible` (autorização). `joinEligible` será verdadeiro somente para duas mesas distintas, existentes, reserváveis, com `allowJoin=true` e aresta explícita em `joinLinks`. A geometria não poderá voltar a vetar uma aresta liberada.

Corrigir `overlap`: só emitir sobreposição quando os retângulos orientados das mesas tiverem interseção de área positiva, testando os eixos de ambas. Contato de bordas não é sobreposição. Usar caixa retangular conservadora também para mesas redondas. Manter os demais diagnósticos como orientação, com valores internos em centímetros. O cálculo deve produzir o mesmo resultado ao inverter A/B; substituir a heurística global de `frontal` por uma classificação nos eixos locais das mesas, sem depender do eixo global X/Y. Considerar lado a lado se a separação predominante estiver no eixo local X de ambas; à frente/atrás se predominar no Y. Empates não geram `frontal`.

Texto visível por código, deduplicado:

| Código | Texto |
| --- | --- |
| overlap | As mesas estão sobrepostas no desenho. |
| insufficient_alignment | As mesas estão desalinhadas para uma junção lado a lado. |
| frontal | As mesas estão uma à frente da outra. |
| different_area | As mesas pertencem a áreas diferentes. |
| axis_mismatch | As mesas estão com orientações diferentes. |
| too_far | O espaço lateral entre as mesas supera 0,50 m. |
| obstructed | Há uma parede ou um item marcado como obstáculo entre as mesas. |
| not_reservable | Ative “Disponível para reserva” nas duas mesas. |
| join_disabled | Ative “Permitir junção futura” nas duas mesas. |
| compatible | Posição adequada para junção. |

Mostrar `Junção liberada` quando a aresta existir, `Junção não liberada` quando ainda não existir. Avisos geométricos devem aparecer como `Atenção`, nunca como erro que contradiga um checkbox habilitado. Não expor códigos em inglês. Criar módulo de apresentação `next-app/src/components/admin/floor-plan/neighbor-messages.ts` para textos.

`validateTableSelection`: uma mesa isolada exige apenas `reservable`; duas ou mais exigem flags e conectividade por arestas liberadas. A–B e B–C permitem selecionar A+B+C sem exigir A–C; A+C isoladamente não são válidas. Rejeitar IDs repetidos, desconhecidos e elementos que não sejam mesas. Atualizar `buildNeighborMap` para incluir pares liberados fora do raio e usar as novas avaliações.

### 4. Linhas azuis

Desenhar uma única linha SVG `#2563eb` por par canônico autorizado, entre os centros, com traço de 2 px (`vectorEffect="non-scaling-stroke"`), sem seta e `pointerEvents="none"`. Inserir a camada depois das áreas e antes de paredes/itens/mesas, para a linha aparecer sob as mesas e não capturar arraste. A linha acompanha ambos os elementos durante gestos e desaparece ao revogar, excluir ou desabilitar uma ponta. Exibir legenda `Linha azul: junção permitida` quando houver pelo menos uma linha.

Exibir na cena administrativa e na prévia leve com o mesmo documento e geometria. A linha indica permissão, não representa mesas já unidas ou reserva efetuada.

### 5. Remover elemento

Adicionar botão **Remover do mapa**, com ícone de lixeira, no fim das propriedades de todo elemento selecionado, inclusive mesas, áreas e paredes. Solicitar confirmação em diálogo acessível com nome e ações `Cancelar` / `Remover`. Explicar `Remove apenas a representação deste mapa. Reservas e cadastros existentes serão preservados.`

Ao confirmar: remover o elemento do documento, limpar arestas incidentes se for mesa, desfazer `wallAttachment` de portas ligadas a parede removida preservando posição/rotação, e limpar seleção/moldura. Registrar tudo como uma ação de histórico. Desfazer restaura elemento, arestas e vínculos; refazer remove novamente. Cancelar não altera documento nem dirty. Remoção fica no rascunho até salvar/publicar.

Não executar `DELETE` em `restaurant_tables`, `dining_areas`, reservas ou combinações. Não desativar inventário silenciosamente. O mapa publicado deixa de conter a representação; as telas legadas de disponibilidade ainda não integradas podem continuar vendo o cadastro, e essa limitação deve constar no relato do executor. IDs históricos `areaId` não devem ser reatribuídos automaticamente quando uma área gráfica for removida.

### 6. Encaixe somente no arraste

Restrições devem receber contexto explícito da operação, usando as funções existentes. Somente `move` aplica `snapToGrid`. Redimensionamento pelo lápis e campos de propriedades não encaixam posição nem dimensão; rotação não encaixa o centro na grade. Preservar `keepAspectRatio`, limites mínimos e `keepObjectsInBounds`. Preservar o magnetismo angular existente de 8° nos eixos durante o gesto de rotação; o campo numérico permite ângulo exato.

Retirar a reaplicação indiscriminada de snap em `useFloorPlanEditor::updateElement`: não basta usar `snapSize:false` no canvas, porque isso ainda encaixa posição e o hook atual reaplica dimensões. Tornar o patch do canvas final quanto ao snap; o hook aplica apenas validação/limites que não quantizam novamente. Não alterar largura/altura incidentalmente ao clicar, mover ou girar. Se a rotação/redimensionamento encostar no limite da planta, é permitido transladar para manter dentro, sem arredondar.

### 7. Portas

Substituir o arco atual por um setor exato de quarto de círculo, aberto/transparente, com duas linhas perpendiculares e arco tangente às extremidades, conforme o anexo: dobradiça no canto, uma linha horizontal, uma vertical e um arco de 90°. Usar a cor arquitetônica atual no mapa claro; o fundo preto e traço branco da referência são apenas contraste da imagem, não novos tokens de interface.

Criar helper puro `next-app/src/modules/floor-plan/domain/door-geometry.ts`. Coordenadas locais da porta simples: `W=width`, `H=height`; dobradiça em `(-W/2,0)`, linha fechada até `(W/2,0)`, folha aberta até `(-W/2,s*H)`, arco `M W/2 0 A W H 0 0 f -W/2 s*H`, com `s=swingSide` e `f=1` quando `s=1`, senão `0`. Quando W=H, o arco é circular; proporção destravada permite quarto de elipse. `hinge='right'` espelha em X. Aplicar depois a rotação global em torno de `(item.x,item.y)`.

Porta dupla: vão total W dividido em duas folhas W/2; dobradiças nas duas extremidades, folhas espelhadas abrindo no mesmo lado e arcos alcançando o centro do vão. Altura de arco por folha = H, mantendo largura/altura do objeto e sem dobrar o vão ao ativar. Criar portas duplas novas com proporção natural W=2H; ao alternar a flag de porta existente, preservar as medidas escolhidas. Não adicionar controles novos de abertura nesta entrega; respeitar os campos existentes `hinge`, `swingSide` e `double`.

Corrigir os limites da porta para contemplar todo setor desenhado, incluindo rotação e dupla folha, em `editor-constraints.ts`; não deixar o arco cortado na borda. Manter encaixe/desencaixe em paredes e testes existentes de ponteiro. Não mudar o tamanho físico da porta ao mudar só o desenho. Não desenhar rótulo sobre a dobradiça/arco; colocar o nome centralizado no vão, com pequeno deslocamento para o lado oposto à abertura.

## Arquivos e responsabilidades

Os caminhos novos desta lista são arquivos a criar; os demais existem.

1. `next-app/src/modules/floor-plan/domain/model.ts`, `normalize-document.ts`, `schemas/floor-plan-schema.ts`: contrato `joinLinks`, defaults e normalização idempotente; aceitar campo nos PUTs e leituras legadas. Manter revisões/concorrência existentes.
2. Novos `domain/measurements.ts`, `domain/join-links.ts`, `domain/door-geometry.ts`: conversão/formatos, pares e setor arquitetônico. `join-links.ts` não importa normalizador, evitando ciclo.
3. `domain/geometry.ts`: autorização baseada em arestas, diagnósticos simétricos, sobreposição correta e conectividade futura. Não conectar objetos por proximidade automaticamente.
4. `domain/editor-constraints.ts`, `domain/element-transforms.ts`, `components/admin/floor-plan/FloorPlanCanvas.tsx`: separar arraste de outras transformações, preservar magnetismo angular e corrigir bounds da porta. Não reintroduzir cálculo de mouse apenas por `screenToFlowPosition`.
5. `components/admin/floor-plan/useFloorPlanEditor.ts`: operações atômicas `toggleJoinLink` e `removeElement`, limpeza de links ao alterar flags, undo/redo e atualização sem segundo snap. Ao undo/redo ou applyState, limpar IDs de seleção/transformação inexistentes.
6. `components/admin/FloorPlanEditorView.tsx`: candidatos e pares liberados, callbacks para propriedades e confirmação de remoção, ajuda em metros. Manter propriedades e prévia consistentes.
7. `components/admin/floor-plan/FloorPlanProperties.tsx` e novo `neighbor-messages.ts`: campos em metros, distâncias, avisos, checkbox de par, botão de remoção. Checkbox deve ter nome acessível `Liberar junção com {nome}`.
8. `components/admin/floor-plan/FloorPlanSettings.tsx`: descrições da grade visual/encaixe; manter as seis opções existentes.
9. `components/floor-plan/FloorPlanScene.tsx`: grade quadrada, camada azul, portas pelo helper e legenda. Compartilhar cena com prévia, sem adicionar editor pesado ao futuro consumidor.
10. `modules/floor-plan/infrastructure/mysql-floor-plan-repository.ts::publish`: serializar em `graph_json` `{schemaVersion:1,edges:[{tableIds:[idA,idB]}]}` usando os pares canônicos limpos do documento publicado. Draft/published JSON preservam `joinLinks`. Não criar tabela/migration: o JSON atual comporta o contrato. Não converter autorizações em `table_combinations` ou outro cadastro operacional.
11. Criar `next-app/tests/floor-plan-join-links.test.mjs` e `floor-plan-measurements-door.test.mjs`; ajustar `floor-plan-editor-settings.test.mjs` para grade em linhas e snap só no move. Usar testes comportamentais dos helpers, com o carregamento TypeScript já demonstrado em `next-app/tests/reservation-operations.test.mjs`, resolvendo imports relativos explicitamente no loader de teste quando necessário. Não testar apenas presença de nomes por regex.

## Execução

1. Ler instruções locais, sincronizar CodeGraph e conferir memória. Consultar documentação instalada do Next antes de alterar componentes. Confirmar `main` e preservar working tree.
2. Implementar contratos/helpers e normalização; pronto quando documentos antigos mantiverem a escala e nenhum par surgir implicitamente.
3. Adaptar avaliação e grafo publicado; pronto quando apenas arestas manuais habilitarem junções e seleções conectadas funcionarem.
4. Implementar operações/histórico e propriedades; pronto quando flags, pares e exclusão fizerem alterações atômicas.
5. Corrigir transformações, grade, linhas e portas. Não adicionar dependências.
6. Executar verificações abaixo e registrar resultados reais. Não publicar mapa real do usuário durante testes; usar documento de teste e descartar mudanças visuais de ensaio.

## Aceite e verificação

- 144 unidades internas aparecem como `1,44 m`; digitar `1,40 m` grava 140; salvar/reabrir não altera escala. A grade tem células físicas de 1 m em qualquer zoom e fica atrás das áreas.
- Checkbox só aparece para duas mesas reserváveis e com junção habilitada; áreas/itens nunca aparecem como candidatos. Nomes Adega não excluem mesas legítimas.
- Marcar A–B aparece marcado também em B–A, desenha uma linha única, persiste em rascunho/publicação e preenche graph_json. Desmarcar desfaz ambos os lados. A linha não captura mouse.
- Pares liberados continuam listados além de 2 m. Movimento, obstáculos, área e rotação exibem orientações sem revogar liberação. Desabilitar flag remove arestas, undo restaura tudo.
- A–B/B–C aceita três mesas; A+C não aceita. Rejeitar autopar, duplicatas, IDs desconhecidos, não mesas e flags inválidas. Normalizar duas vezes produz resultado idêntico.
- Sobreposição falsa da captura anterior desaparece quando só as projeções X se cruzam. Diagnósticos têm resultado idêntico invertendo as mesas. Textos técnicos nunca aparecem na interface.
- Com encaixe ativo, arraste encaixa; redimensionar para 1,13 m mantém 1,13 m e o centro não salta para a grade; rotação não altera dimensões nem encaixa posição. Verificar também com zoom/pan, proporção ativada/desativada e limites da planta.
- Remover cada tipo atualiza documento, links/vínculos e seleção; cancelar é inerte; undo/redo funciona. Nenhuma reserva/cadastro é apagado. Porta perde apenas vínculo se sua parede for removida.
- Porta simples W=H tem linhas perpendiculares e arco circular de 90°; dupla tem duas folhas espelhadas; rotações 0°/90°/180°/270° não distorcem nem cortam o símbolo. Testar perto de parede e limites.
- Rodar a partir de `next-app`: `npm run typecheck`, testes direcionados dos três arquivos citados, `npm run verify:complexity`, `npm run verify:architecture`, lint direcionado nos arquivos alterados e `npm run build`; rodar `git diff --check` na raiz. Se houver falha preexistente, identificar arquivo/erro e não declarar validação aprovada.
- Conferir `/admin/salao` em 1440×900 e viewport estreito: propriedades, checkbox, confirmação acessível, grade, linhas e portas. Relatar quais estados foram realmente verificados.

## Entrega

Relatar arquivos alterados, comportamento concluído, verificações executadas e limitações. Explicitar que integrações nas reservas públicas/admin e desativação do inventário ao remover representação não fazem parte desta implementação. Nenhuma aprovação de par equivale a uma reserva efetuada.
