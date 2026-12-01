# Handoff: evolução do editor de Mapa do salão | Executor: modelo executor

Siga o escopo e as decisões documentadas. Se encontrar uma contradição real entre esta spec e o código, pare apenas no ponto afetado, apresente a evidência e peça esclarecimento. Não redesenhe a solução por iniciativa própria.

## Objetivo e escopo

Evoluir `/admin/salao` para funcionar como uma área de desenho: mover, redimensionar, alterar proporção e girar mesas, itens, áreas e paredes; navegar pelo mapa com zoom; representar portas com arco de abertura e encaixe em paredes.

Manter o fluxo existente de rascunho, prévia e confirmação. Esta entrega prepara o mapa e suas propriedades para o uso posterior nas reservas. A seleção efetiva de mesas para reservar permanece no escopo de uma etapa futura.

Trabalhar no checkout existente em `C:/Users/Windows/Desktop/The Wine`, na `main`. Preservar alterações locais, inclusive as de `AdminDashboardView.tsx` e `next-env.d.ts`. Não criar branch, worktree, commit ou publicação remota.

## Base confirmada

- [FloorPlanEditorView.tsx](../next-app/src/components/admin/FloorPlanEditorView.tsx) concentra seleção, criação, arraste, histórico e chamadas de persistência.
- [FloorPlanScene.tsx](../next-app/src/components/floor-plan/FloorPlanScene.tsx) renderiza os elementos em HTML com dimensões percentuais. Áreas e paredes estão com `pointer-events-none`.
- [FloorPlanPalette.tsx](../next-app/src/components/admin/floor-plan/FloorPlanPalette.tsx) contém os formatos de mesa, estruturas e itens nomeados.
- [FloorPlanProperties.tsx](../next-app/src/components/admin/floor-plan/FloorPlanProperties.tsx) permite editar dimensões de mesas, mas oferece poucas propriedades para os demais elementos.
- [model.ts](../next-app/src/modules/floor-plan/domain/model.ts) usa centímetros: mesas e itens têm centro, largura, altura e rotação; áreas e paredes usam pontos absolutos.
- [floor-plan-schema.ts](../next-app/src/modules/floor-plan/schemas/floor-plan-schema.ts) valida o documento e os comandos.
- [geometry.ts](../next-app/src/modules/floor-plan/domain/geometry.ts) calcula compatibilidade entre mesas.
- [mysql-floor-plan-repository.ts](../next-app/src/modules/floor-plan/infrastructure/mysql-floor-plan-repository.ts) persiste os documentos como JSON e atualiza a geometria das mesas existentes na publicação.
- [API floor-plan](../next-app/src/app/api/admin/floor-plan/route.ts) já oferece GET, PUT, POST e DELETE autenticados.
- A migration `018_create_floor_plan_documents.sql` já foi aplicada no banco local.
- `@xyflow/react` está instalado. A versão local exporta `ViewportPortal`, `fitBounds` e `screenToFlowPosition`.
- [lucide-icons.test.mjs](../next-app/tests/lucide-icons.test.mjs) atualmente proíbe `<svg>` manual em todos os componentes, inclusive diagramas. Essa regra precisa de uma exceção específica para a cena do mapa.

## Decisões fechadas

### 1. Seleção, arraste e modo de edição

Manter dois estados independentes: `selectedElementId` e `transformElementId`.

- Clicar em qualquer elemento seleciona e mostra suas propriedades.
- Segurar e arrastar move o elemento imediatamente, sem espera prolongada.
- Hover ou seleção mostram um botão circular com ícone Lucide de lápis.
- Apenas clicar no lápis ativa a moldura de transformação daquele elemento.
- Clicar novamente no lápis, pressionar Escape ou selecionar outro elemento encerra esse modo.
- As propriedades continuam editáveis mesmo com o modo de transformação desligado.
- O botão do lápis não inicia arraste do objeto nem movimento do canvas.
- No toque, o primeiro toque seleciona e torna o lápis acessível.
- Elementos selecionados têm contorno discreto; alças e controle de giro aparecem somente no modo de transformação.

Qualquer elemento recém-adicionado deve ficar selecionado imediatamente, com o lápis visível e as propriedades correspondentes carregadas. Ele não entra automaticamente no modo de transformação.

### 2. Área de trabalho e zoom

Usar React Flow como controlador da câmera do editor, com uma cena vetorial própria dentro de `ViewportPortal`.

- Criar `ReactFlowProvider` no limite do editor.
- Usar `ReactFlow` sem nós ou conexões de negócio: a geometria será desenhada pelo componente da cena.
- Desativar criação de conexões e seleção de nós do React Flow.
- Usar `fitBounds` com os limites do documento para “Ajustar mapa”.
- Converter ponteiros com `screenToFlowPosition`.
- Uma unidade do documento representa um centímetro e uma unidade do espaço de desenho.
- Aplicar a mesma escala horizontal e vertical. Nenhum elemento pode mudar de proporção devido ao tamanho do painel.

Oferecer controles visíveis de diminuir zoom, aumentar zoom, percentual, ajustar mapa e expandir área de trabalho.

Comportamento da câmera:

- Roda do mouse ou gesto de pinça: zoom centrado no ponteiro.
- Espaço + arraste ou botão central: mover a câmera.
- Arraste do fundo livre: mover a câmera.
- Arraste de elemento: mover o elemento.
- Zoom permitido entre 2% e 800%.
- A câmera não altera dimensões, posições ou estado de rascunho.
- Fazer o ajuste inicial ao abrir. Após interação do usuário, preservar a câmera até ele solicitar novo ajuste.

“Expandir área de trabalho” abre o editor sobre a página inteira, mantendo toolbar e acesso aos painéis. Implementar como camada da aplicação, sem depender da API de tela cheia do navegador.

### 3. Composição visual

Reutilizar cores, fontes, botões e bordas atuais da administração.

- A partir de 1440 px: paleta de 180 px, canvas flexível e propriedades de 280 px.
- Entre 1024 e 1439 px: paleta de 160 px e propriedades em painel lateral recolhível, sobreposto à área de trabalho.
- Abaixo de 1024 px: ferramentas e propriedades acessíveis por botões que abrem painéis sobrepostos. Não empilhar uma paleta longa antes do mapa.
- Canvas com altura mínima de 520 px em desktop e 420 px em telas menores.
- Painéis devem rolar internamente quando necessário.
- Manter os controles do canvas fixos dentro de sua moldura.
- Não usar CSS `zoom` ou escalonamento da página inteira.

### 4. Transformação pelo mapa

Mesas, itens e portas recebem uma moldura orientada pela rotação, com oito alças e um controle de giro externo.

- Cantos e lados redimensionam.
- O ponto oposto à alça permanece fixo durante o redimensionamento.
- Calcular o movimento no sistema local do elemento, usando a inversa de sua rotação.
- Não permitir largura ou altura zero/negativa nem inverter o objeto ao cruzar o ponto oposto.
- O giro usa o centro do elemento como pivô.
- Armazenar rotação normalizada entre 0 e menos de 360 graus.
- Com Shift durante o giro, encaixar em intervalos de 15 graus.
- Manter lápis e alças com tamanho de interação constante na tela, independentemente do zoom.

Usar limites de dimensão já aceitos pelo documento: mínimo de 1 cm e máximo de 10000 cm para largura e altura. Para espessura de parede, manter 1 a 100 cm.

As alterações no mapa e nos campos de propriedades devem atualizar o mesmo documento, sem estados de geometria concorrentes.

### 5. Manter proporção

Adicionar o checkbox **“Manter proporção”**, marcado por padrão em mesas, itens e áreas. Persistir como `keepAspectRatio`.

- Quando marcado, conservar a razão entre largura e altura existente ao iniciar o gesto ou a edição numérica.
- Alterar largura recalcula altura; alterar altura recalcula largura.
- Ao desmarcar, largura e altura passam a ser independentes.
- Desmarcar não modifica o desenho imediatamente.
- Marcar novamente conserva a proporção atual; não restaura um formato anterior.

Mesas redondas novas começam com largura igual à altura. Elas continuam circulares enquanto a proporção estiver marcada; quando desmarcada, o usuário pode esticá-las e produzir uma elipse.

Para documentos antigos sem esse campo:

- Aplicar `keepAspectRatio=true`.
- Em mesas `shape='round'`, usar a largura existente como diâmetro inicial para os dois eixos, preservando o centro.
- Fazer essa normalização no documento carregado, sem escrita automática no banco.
- Documentos novos com `keepAspectRatio=false` e dimensões diferentes devem conservar a elipse salva.

### 6. Texto das mesas

Mostrar apenas nome e intervalo de capacidade, por exemplo `Mesa 01` e `1–2`. Remover a palavra “lugares” do desenho.

- Todo o texto deve ficar dentro do contorno da mesa.
- Quebrar linhas e reduzir o tamanho da fonte conforme o espaço disponível.
- Não usar reticências nem cortar parte do nome.
- Considerar uma margem interna de segurança; em círculos/elipses, usar um retângulo inscrito na forma.
- Calcular o tamanho do texto com base nas dimensões reais da mesa, não na largura do painel.
- A fonte acompanha o zoom uniforme da cena.
- Nome completo e capacidade também ficam disponíveis no nome acessível e no painel de propriedades.

### 7. Áreas

Adicionar uma área cria um retângulo de 400 × 300 cm, centralizado na região visível do mapa. Selecionar a nova área imediatamente.

A área recebe:

- Arraste pelo corpo para transladar todos os pontos.
- Nome, categoria, largura, altura, rotação e “Manter proporção” nas propriedades.
- Redimensionamento e giro pelo modo do lápis.
- Uma ação **“Editar contorno”** disponível dentro desse modo.

“Editar contorno” mostra os vértices existentes:

- Arrastar um vértice altera o contorno.
- Duplo clique em uma aresta insere um vértice.
- Selecionar um vértice e usar “Remover ponto” nas propriedades remove-o.
- Manter de 3 a 64 pontos.
- Rejeitar contornos com área zero ou arestas que se cruzam; restaurar o último contorno válido ao encerrar o gesto.

Preservar os polígonos antigos. Renderizar seus pontos reais, sem substituí-los por retângulos delimitadores.

Mover ou redimensionar uma área altera somente o contorno. Mesas e itens sobre ela continuam em suas posições. O vínculo existente de uma mesa à área não deve ser trocado silenciosamente por causa desse movimento.

### 8. Paredes

Novas paredes começam como um segmento de 300 cm e espessura de 14 cm, no centro visível.

- Clicar seleciona.
- Arrastar o corpo move todos os pontos.
- O lápis mostra alças nas extremidades e nos vértices.
- Arrastar uma extremidade altera comprimento e direção.
- As propriedades permitem alterar comprimento, rotação e espessura.
- Em paredes com vários segmentos, o comprimento informado corresponde à soma deles; alterar esse valor escala os pontos uniformemente em torno do centro.
- A espessura é independente do comprimento.
- Preservar paredes antigas com vários pontos.
- Usar uma faixa invisível de interação de pelo menos 12 px na tela para selecionar linhas finas.

Não usar a altura percentual mínima atual: a espessura visual deve resultar da medida real da parede e do zoom.

### 9. Portas e encaixe na parede

Manter a entrada como item `itemKind='entry'`, apresentado na paleta como **“Porta”**.

Representação inicial:

- Porta simples: uma folha e um arco de 90°, sem preenchimento.
- Porta dupla: duas folhas espelhadas no mesmo vão, cada uma com seu arco.
- Propriedades: nome, largura, altura, rotação, proporção, **“Porta dupla”**, lado da dobradiça e sentido de abertura.
- Na porta dupla, ocultar o lado individual da dobradiça e manter a escolha do sentido de abertura.

Uma porta nova começa simples, com 100 × 100 cm. Ao alternar para dupla com proporção marcada, conservar a largura total e definir a altura como metade dessa largura, mantendo os arcos circulares. Com proporção desmarcada, conservar a altura configurada.

O encaixe é automático durante o arraste e pode ser desfeito no mesmo gesto.

Algoritmo:

1. Usar a posição livre calculada pelo ponteiro, antes de aplicar qualquer encaixe.
2. Procurar a projeção mais próxima sobre os segmentos das paredes.
3. Encaixar quando a distância até o segmento for de até 14 px na tela.
4. Enquanto encaixada, manter a porta no segmento até a posição livre ficar a mais de 28 px dele.
5. Ao ultrapassar esse limite, soltar imediatamente e continuar o mesmo arraste.
6. Se houver candidatos equivalentes, escolher o de menor distância e desempatar pelo ID da parede e índice do segmento.
7. Só encaixar se a largura total da porta couber no segmento, mantendo 5 cm de parede em cada extremidade.
8. Alinhar a rotação da porta com o segmento e persistir a posição relativa no segmento.

Ao encaixar, produzir um vão visual na parede com a largura total da porta. Calcular esse vão na renderização, sem apagar ou dividir os pontos originais da parede.

Persistir a referência à parede, índice do segmento e posição proporcional `t` entre 0 e 1. Portas vinculadas acompanham o movimento da parede. Se uma edição deixar o segmento curto demais ou remover o vínculo válido, soltar a porta conservando sua última posição mundial.

Girar manualmente uma porta encaixada deve soltá-la antes de aplicar o giro. Alterar dobradiça ou sentido de abertura mantém o encaixe.

Usar os mesmos segmentos de parede com vãos na cena e na avaliação de obstáculos.

### 10. Itens genéricos

Substituir os botões Palco, Piano, Bar e Banheiro por três opções diretamente na seção **Itens**:

- **Redondo**
- **Quadrado**
- **Linha**

Não abrir formulário de criação. Cada opção adiciona imediatamente o formato no centro visível, seleciona-o e carrega suas propriedades.

Valores iniciais:

| Formato | Dimensões | Nome |
|---|---:|---|
| Redondo | 100 × 100 cm | Item |
| Quadrado | 100 × 100 cm | Item |
| Linha | 200 × 10 cm | Item |

O usuário define nome, dimensões, rotação, cor e proporção nas propriedades. O formato Quadrado pode virar retângulo quando a proporção for desmarcada.

Preservar itens nomeados existentes, como piano ou palco. Eles passam a ter os mesmos recursos de transformação.

Adicionar o checkbox com o texto exato:

**“Impede junção de mesas quando estiver no meio de ambas”**

Mapear para o campo existente `blocksJoin`. Novos itens genéricos começam com essa opção desmarcada. Preservar o valor dos itens antigos.

### 11. Geometria e compatibilidade

Manter a regra de adjacência lateral existente e recalculá-la após mudanças de posição, tamanho, rotação, parede ou obstáculo.

Corrigir os seguintes pontos no código atual:

- `geometricCompatible` deve considerar todas as razões geométricas, incluindo área diferente e eixos incompatíveis.
- `joinEligible` deve depender desse resultado e das permissões das duas mesas.
- Não considerar itens fora do trajeto como obstáculo apenas porque suas caixas delimitadoras se sobrepõem à caixa do par.
- Para itens com `blocksJoin=true`, testar o segmento entre os centros das mesas contra a forma real, considerando rotação e margem de 10 cm.
- Retângulo: transformar o segmento para coordenadas locais e testar a interseção.
- Elipse: testar contra a elipse local.
- Linha: testar distância entre segmentos, somada à metade da espessura.
- Paredes: testar os segmentos sólidos restantes após os vãos das portas.
- Uma terceira mesa entre o par continua impedindo uma ligação direta.

Nome do item, lápis, moldura e texto nunca participam da geometria de obstáculos.

### 12. Histórico e cancelamento

Extrair o controle de gestos para um hook próprio.

- Capturar um snapshot antes do gesto.
- Atualizar a prévia durante o movimento.
- Registrar uma única entrada de histórico ao soltar, se houve mudança.
- Desfazer restaura todo o gesto, inclusive encaixe de porta e mudanças dependentes.
- `pointercancel` ou Escape durante um gesto restaura o snapshot inicial.
- Usar captura de ponteiro para continuar o movimento quando o cursor sair do elemento.
- Manter até 100 operações no histórico.
- Alterações de campo numérico formam uma operação por confirmação do campo ou perda de foco.
- Câmera, hover, seleção e modo do lápis não entram no histórico nem deixam o documento como alterado.

## Contrato de dados e compatibilidade

Manter `schemaVersion: 1` e acrescentar campos opcionais com normalização explícita, sem nova migration SQL.

- `TableElement`: `keepAspectRatio: boolean`.
- `ItemElement`: `keepAspectRatio: boolean` e `shape: 'rectangle' | 'ellipse' | 'line'`.
- `AreaElement`: `keepAspectRatio: boolean`.
- Acrescentar `window` ao enum de `FloorPlanItemKind`, pois a paleta atual já cria esse valor.
- Para `itemKind='entry'`, acrescentar `door` com:
  - `double: boolean`;
  - `hinge: 'left' | 'right'`;
  - `swingSide: 1 | -1`;
  - `wallAttachment: null | { wallId: string; segmentIndex: number; t: number }`.

Normalizar documentos antigos em uma função única, usada na leitura do banco e na entrada da API:

- Itens antigos sem `shape`: `rectangle`.
- Entrada antiga: porta simples, dobradiça esquerda, `swingSide=1`, sem vínculo.
- Demais campos novos: defaults definidos acima.
- Preservar IDs, vínculos de mesas/áreas, nomes, capacidades e permissões.
- Aceitar JSON retornado pelo driver tanto como string quanto como objeto.
- Não substituir silenciosamente um documento inválido por uma planta vazia.

Atualizar o schema Zod para aceitar, validar e devolver todos os campos. Validar IDs únicos e referências de portas a paredes existentes. Uma referência inválida deve produzir erro de validação identificado pelo elemento.

Os campos novos devem sobreviver ao ciclo salvar → recarregar → confirmar → prévia.

Corrigir o encadeamento de confirmação no editor: a função de salvar deve devolver o estado retornado pela API ou lançar erro. A publicação usa as revisões e o fingerprint desse retorno. Se salvar falhar, a confirmação termina sem fazer o POST de publicação.

## Arquitetura e arquivos

Reutilizar as rotas e os contratos de comando atuais. Caminhos abaixo são relativos à raiz `C:/Users/Windows/Desktop/The Wine`.

| Arquivo | Responsabilidade |
|---|---|
| `next-app/src/modules/floor-plan/domain/model.ts` | Acrescentar campos e tipos descritos no contrato. |
| `next-app/src/modules/floor-plan/schemas/floor-plan-schema.ts` | Defaults, validação dos novos campos e referências. |
| `next-app/src/modules/floor-plan/domain/normalize-document.ts` — novo | Normalização compatível dos documentos antigos. |
| `next-app/src/modules/floor-plan/domain/element-transforms.ts` — novo | Bounds, translação, redimensionamento com âncora, rotação e transformação dos pontos de áreas/paredes. Funções puras. |
| `next-app/src/modules/floor-plan/domain/door-attachment.ts` — novo | Projeção em parede, vínculo, atualização de portas e cálculo dos vãos. |
| `next-app/src/modules/floor-plan/domain/geometry.ts` | Incorporar formas, rotação, vãos e correções de compatibilidade. |
| `next-app/src/modules/floor-plan/infrastructure/mysql-floor-plan-repository.ts` | Normalizar leitura e conservar os campos no JSON de rascunho/publicação. |
| `next-app/src/components/admin/FloorPlanEditorView.tsx` | Compor os módulos, seleção, modo do lápis, criação e persistência; remover manipulação de gestos do componente principal. |
| `next-app/src/components/admin/floor-plan/useFloorPlanEditor.ts` — novo | Histórico, gestos, captura/cancelamento e operações sobre o documento. |
| `next-app/src/components/admin/floor-plan/FloorPlanCanvas.tsx` — novo | React Flow, câmera, `ViewportPortal`, conversão do ponteiro e controles de zoom/expansão. |
| `next-app/src/components/admin/floor-plan/FloorPlanTransformOverlay.tsx` — novo | Lápis, molduras, alças, giro e edição de vértices. Controles HTML/Lucide sobre a cena, com tamanho constante na tela. |
| `next-app/src/components/floor-plan/FloorPlanScene.tsx` | Substituir geometria percentual por SVG nativo: áreas reais, paredes, portas, itens e mesas. Compartilhar o desenho entre editor e prévia. |
| `next-app/src/components/admin/floor-plan/FloorPlanPalette.tsx` | Formatos genéricos de itens e criação imediata selecionada. |
| `next-app/src/components/admin/floor-plan/FloorPlanProperties.tsx` | Propriedades completas por tipo, divididas em componentes pequenos. |
| `next-app/src/components/admin/floor-plan/FloorPlanToolbar.tsx` | Integrar expansão e estados de salvamento/confirmar, mantendo os botões atuais. |
| `next-app/src/app/globals.css` | Composição responsiva, painéis, canvas e controles de interação. |
| `next-app/tests/lucide-icons.test.mjs` | Excluir especificamente `floor-plan/FloorPlanScene.tsx` da proibição de SVG manual, pois contém desenho técnico. Manter a exigência de Lucide para ícones da interface. |

A cena SVG usa dimensões reais do documento dentro do `ViewportPortal`. Na prévia, usa o mesmo `viewBox` com `preserveAspectRatio="xMidYMid meet"`.

Áreas são desenhadas atrás de paredes, itens e mesas. Controles de edição ficam acima. Os contornos de seleção não alteram a ordem persistida dos elementos.

Não adicionar biblioteca de editor, desenho ou transformação: React Flow e funções puras atendem esta evolução.

## Execução

1. Atualizar modelo, normalizador e schemas. Pronto quando documentos antigos e novos forem aceitos sem perder campos.
2. Implementar transformações e vínculo de portas como funções puras.
3. Refazer a cena com escala uniforme e texto interno; aplicar a exceção específica da guarda de ícones.
4. Criar o canvas com câmera e controles.
5. Implementar seleção, lápis, transformação e histórico.
6. Habilitar interação de áreas e paredes e seus respectivos campos.
7. Atualizar paleta, itens genéricos e propriedades de portas.
8. Integrar persistência e corrigir o encadeamento salvar/confirmar.
9. Verificar os critérios abaixo e ajustar as divergências encontradas.

## Verificação e aceite

Criar testes comportamentais para as funções novas de transformação, proporção e encaixe de portas. Não usar testes que apenas procurem nomes de campos no código.

Casos obrigatórios:

- Redimensionar e girar um elemento já rotacionado conserva a âncora oposta.
- Mesa redonda com proporção marcada permanece circular; desmarcada aceita elipse.
- Mover câmera ou mudar viewport não altera dimensões do documento.
- Seleção mostra lápis; alças aparecem apenas após clicar nele.
- Todo tipo recém-criado fica selecionado.
- Área e parede podem ser selecionadas, movidas e editadas.
- Porta gruda a até 14 px e solta acima de 28 px no mesmo arraste, em pelo menos dois níveis de zoom.
- Porta acompanha parede movida; vínculo inválido é desfeito preservando sua posição.
- Item marcado bloqueia apenas quando sua geometria intercepta o trajeto.
- Uma operação de arraste/redimensionamento pode ser desfeita em um único passo.
- Escape cancela o gesto.
- Campos novos sobrevivem ao ciclo de persistência.
- Falha ao salvar impede a publicação subsequente.

Executar, em `C:/Users/Windows/Desktop/The Wine/next-app`:

- `npm run typecheck`
- `npm run lint`
- `npm run verify:complexity`
- `npm run verify:architecture`
- `npm test`
- `npm run build`

Não desativar regras de complexidade ou de hooks para acomodar componentes grandes; extrair responsabilidades.

Verificar a interface em 1119×945, reproduzindo os comentários do usuário, e também em 1484×1060 e 390×844. Inspecionar seleção, lápis ativado, zoom, texto de mesas, área editada e portas simples/dupla. Registrar screenshots e crops do canvas e propriedades.

Aceite visual: mesa circular sem distorção involuntária; nomes completos dentro das mesas; ausência de “lugares” no desenho; controles alcançáveis; painéis roláveis; nenhuma rolagem horizontal acidental da página.

## Pare se e relato final

Pare apenas se uma dependência ou contrato real impedir uma decisão desta spec e não houver solução dentro do escopo. A existência de dados antigos é tratada pelo normalizador e não exige redesenho.

No relato final, informar o comportamento entregue, arquivos principais, verificações realmente executadas, viewports/capturas revisados e limitações concretas. Diferenciar o editor administrativo da integração futura com as reservas.
