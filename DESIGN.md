# Direção — portfolio Gianlucca Claudino

## Escopo vigente

A abertura `lvsk` termina sobre o mesmo grafite da cena. O sol nasce no horizonte plano, acende a paisagem e revela o hero com nome e quatro roles. A grama se curva em rajadas, sem responder ao ponteiro. A rolagem alterna entre o campo e o espaço. Em órbita, as experiências por empresa ficam sobre a curva da Terra.

## Elementos preservados

- A logo da abertura é a ASCII oficial Shadow. Ela fica centralizada enquanto os efeitos podem percorrer toda a tela.
- Um dos 23 efeitos aprovados do tte.js é sorteado a cada carregamento. A animação dura de 1 a 2,75 s, com uma pausa final de 0,25 s, sem repetição.
- A abertura mantém o mesmo fundo grafite (`#2d3038`) do campo. A logo estática usa marfim (`#ece7cd`); `intro-palette` tinge só o Canvas temporário da logo e preserva sua transparência.

## Hero

O hero fica centralizado a `77svh`, sobre o prado; a grama iluminada passa por trás dele e só some num contorno da cor da cena com 20% do tamanho da fonte em volta de cada letra (`.text-clearance`); o céu ocupa 65% da altura e o prado 35%. O nome em Windraw Aesthetic Italic usa o mesmo marfim da cena (`#ece7cd`) e varia com largura e altura para caber em retrato e paisagem. A role em ProFontWindows fica abaixo, centralizada. Hover ou foco visível abre um slot inline para `"lvsk"`: o texto na mesma Windraw do nome e as aspas em ProFontWindows, que a Windraw não tem, em tamanho `0.9em` e marfim atenuado; o nome acessível permanece estável. Com movimento reduzido, a troca de apelido é instantânea.

Windraw Aesthetic Italic fica só nos títulos grandes (nome e empresa da órbita): tem apenas letras sem acento, dígitos, ponto e vírgula, e é gratuita só para uso pessoal (`public/fonts/windraw-aesthetic-README.txt`). ProFontWindows cobre todo o resto do texto; termos em `public/fonts/ProFont Redistribution Terms.txt`. Geist Mono (SIL OFL 1.1, `public/fonts/geist-OFL.txt`) permanece nos glifos ASCII.

O pacote MIT `ascii-reveal` 0.3.0 fornece o skeleton `dither`. O controlador mede as linhas usando Geist Mono, respeita o limite de 96 colunas e desmonta o `ResizeObserver` ao concluir ou cancelar o efeito. A entrada começa depois que o disco solar libera a área do texto. O nome e a role entram com 50 ms de diferença; o skeleton cobre e libera cada linha em duas fases de 450 ms. Nas trocas seguintes, só a role anima, com pausa de leitura de 2 s. O apelido tem ciclo independente.

A role é texto não interativo: clique, Enter e espaço não pausam nem reiniciam o ciclo automático. Não há semântica de botão, foco de teclado, cursor de ação ou tooltip. Leitores de tela recebem uma lista estável das quatro roles. Ocultar a aba cancela a fase pendente, e movimento reduzido mantém o texto estático. Os canvases temporários de shimmer são removidos ao fim da transição. Desmontar cancela animações e timeouts, resolve a espera pendente, remove estilos e listeners.


## Amanhecer

A câmera permanece frontal e nivelada. O plano do campo começa a 65% da altura, com três cristas de vale ao fundo. O primeiro quadro tem apenas o fundo grafite. Em 3,04 s, o sol acelera ao sair do horizonte e desacelera progressivamente até repousar a 15% da altura. Conforme sobe, a luz alcança primeiro a grama logo abaixo do disco, depois se abre para as laterais e avança em direção ao primeiro plano antes do reveal do hero.

Duas camadas de nuvens deslizam a velocidades diferentes. Os filamentos mais próximos se alinham à posição de repouso do sol e se ajustam ao tamanho do disco. O sol sobe por trás deles, e a faixa só vela o disco onde os dois se cruzam. O halo pulsa devagar sem redimensionar o disco.

Pequenos bandos atravessam o céu entre pausas, com asas fora de sincronia. As silhuetas alternam entre grafite e marfim conforme o fundo. Com movimento reduzido, o céu não tem aves.

### Vale e paralaxe

As três cristas têm grupos de árvores arredondadas e araucárias. As copas distantes são menores e mais apagadas, as intermediárias têm contraste moderado e as da crista próxima são as mais nítidas. A névoa atenua sua base para separar a mata da grama escura. No campo, a câmera acompanha o mouse com deslocamento horizontal discreto, sem mover o texto. A crista arborizada se desloca menos da metade do que a grama na linha do horizonte. Ao sair da janela, a câmera volta ao centro. Toque não desloca a câmera horizontalmente.

### Campo e vento

Uma faixa densa de lâminas finas recorta o horizonte. O solo abaixo mantém a mesma quantidade de touceiras por faixa de profundidade; as lâminas crescem em escala conforme se aproximam. Só a luz enfraquece: o gradiente se alonga nas laterais e dá espaço ao texto no centro, inclusive quando o título quebra linha. A crista da rajada passa de ponta a ponta e chega um pouco mais tarde às lâminas próximas. A câmera continua rasa e nivelada.

### Rasterização

`DawnLandscape` mantém nuvens, névoa, halo e gradação do solo em cache. `ValleyBackdrop` rasteriza as três cristas e suas árvores apenas no redimensionamento e guarda margem para o deslocamento. `WindMeadow` gera também as lâminas fora das bordas que podem entrar no quadro e rasteriza as silhuetas em pequenos lotes numa faixa transparente. `CanvasPalette` quantiza o Canvas 2D CPU-backed em grafite e marfim, com limiares de blue noise e raster de aproximadamente 0,9 megapixel ou menos. No campo iluminado, só o céu e a faixa do horizonte são atualizados. Durante o voo, a composição ocupa o quadro inteiro. O Canvas da cena não usa filtro CSS, WebGL ou loop extra.

## Subida ao espaço

Cada cena ocupa uma tela. Rolar ou deslizar para baixo no campo inicia a subida, sem deslocar a página. O texto se desfaz em faixas descendentes e uma onda de luz se expande ao redor do sol sem alterar o disco; os dois efeitos duram 1,8 s. A câmera fica parada só na primeira metade, 0,9 s, e a subida de 3,5 s começa enquanto o texto ainda some; a descida dura 2,4 s. Um novo gesto no sentido oposto durante o voo muda a direção a partir da altitude atual. Os botões oferecem o mesmo percurso por toque ou teclado.

O disco solar preserva seu centro e raio durante todo o voo. Depois do campo, passam os cúmulos próximos, com copas iluminadas e bases sombreadas, e os filamentos de cirros em outra velocidade. A névoa da estratosfera se afina até marcar a curvatura da atmosfera, enquanto o halo se contrai e as estrelas aparecem.

A câmera começa a frear antes do destino, passa ligeiramente do ponto de repouso e assenta uma vez, sem deslocar o disco solar. O nome da empresa selecionada nasce atrás do horizonte durante a frenagem; se o scroll inverter no meio do voo, a câmera conserva o impulso ao mudar de direção.

Em órbita, cada estrela pulsa em seu próprio ritmo, sem mudar de posição. Faixas translúcidas correm em velocidades diferentes ao longo da estratosfera. O movimento horizontal do mouse gira a Terra em até 2° por lado em torno do eixo entre o observador e o centro do planeta. O contorno e o brilho da borda ficam fixos; só a superfície e as faixas deslizam por baixo deles. O sol, as estrelas e o texto não se movem. Ao sair da janela, a Terra volta suavemente ao centro. A órbita usa o mesmo Canvas de dois tons, com rasterização a 30 quadros por segundo.

A Terra mantém a perspectiva do quadro de referência 16:9. Telas estreitas recortam as laterais em vez de comprimir a curvatura. As nuvens abaixo da borda acompanham o contorno e perdem densidade antes do fim da faixa ou da borda inferior da tela.
O relevo fica mais sutil durante as experiências, com menos pontos. A densidade volta ao normal na primeira metade do zoom para o About Me e permanece estável na chegada, sem alterar o brilho da borda ou das nuvens.

### Experiências em órbita

Em repouso, o contorno da Terra fica a 80% da altura no centro do quadro. O conteúdo é provisório: cinco experiências em empresas fictícias, em `src/data/work.ts`.

Um clique, toque ou ativação pelo teclado no sol solta a mesma onda de luz da decolagem. O disco não muda de tamanho e a experiência selecionada permanece a mesma. A ação fica indisponível com movimento reduzido.

Cada empresa é um ponto numa curva paralela ao contorno, abaixo da faixa brilhante. O rótulo em Geist Mono acompanha a tangente da curva e tem um fundo grafite para continuar legível sobre o ruído da superfície. Em telas largas aparecem dois vizinhos de cada lado; em telas estreitas, só os mais próximos. O item ativo vira um anel, sem rótulo.

Navegar é girar o planeta. Roda do mouse ou trackpad, setas, Home/End, clique num vizinho, arraste horizontal e swipe vertical avançam um item por vez, com um pequeno overshoot. A superfície e as correntes giram junto com os rótulos. A inércia do trackpad não pula itens. Nas pontas, a Terra se inclina para o item ausente e volta. Rolar para cima ou fazer swipe para baixo a partir do primeiro item devolve o controle à página e inicia a descida.

O título do item ativo, em Windraw Aesthetic Italic e sem acentos, repousa acima da borda iluminada, onde o pontilhado da estratosfera é mais ralo. Em telas baixas, o título sobe menos para não encostar na constelação. Na troca, o título acompanha o ponto da empresa: perde opacidade e afunda atrás da borda conforme o ponto se afasta do centro. O próximo faz o movimento inverso, subindo e ganhando opacidade ao se aproximar.

Os detalhes (período, papel, resumo, stack e link) formam uma constelação entre o sol e o título. Cada linha tem uma estrela em cruz, ligada à próxima por um traço pontilhado que se desenha por máscara. Em telas largas, as estrelas ficam penduradas sob o sol e os textos se abrem para fora. Em telas estreitas, as estrelas ficam numa margem e o texto se lê para dentro.

Os trechos de impacto do resumo, como números de alcance e ganhos de tempo, ficam em negrito. Quando a experiência entra, só esses trechos recebem o mesmo reveal em dither das roles do Hero. Com movimento reduzido, aparecem em negrito sem o reveal.

Ao passar o mouse sobre o link de uma empresa, o sublinhado se torna pontilhado a partir do lado mais próximo da estrela. O foco por teclado e a preferência por movimento reduzido mantêm o realce estático.

A estrutura é uma lista ordenada com foco itinerante e `aria-current`, seguida de um `article` com o título e uma `dl`. Uma região `aria-live` anuncia cada troca.

## About me

Ao continuar depois da última empresa ou usar **About me** de qualquer experiência, a câmera recua e o mesmo globo 3D gira do lado oposto da Terra até o Brasil, sem trocar o relevo nem o contorno luminoso. A esfera ocupa o fundo e é recortada no topo e à direita. O pin marca Santa Catarina, Brasil; quando o rótulo cairia sob o holograma, ele abre para o outro lado do ponto e a linha do pin se espelha. Voltar para as experiências retoma a mesma empresa.

Um satélite 3D com painéis solares e antena entra pela esquerda e gira até alinhar o emissor. A densidade dos pontos dá volume ao modelo, com o mesmo creme e carvão da Terra. O feixe é uma pirâmide de luz: os raios externos saem da lente e pousam nos cantos superiores do holograma, e pacotes de pontos descem pelos raios enquanto a transmissão está no ar. O satélite mira o mouse: gira em 3D em torno da lente, com uma mola que passa do ponto e volta, e desliza até 22 px para o lado; o vértice do feixe acompanha a lente e a base fica presa à moldura. A varredura desce pelo holograma e cada bloco da bio se decodifica no mesmo dither do Hero quando a frente o alcança, mascarado ao formato das próprias linhas. Em telas estreitas, a foto fica menor e o texto aproveita o espaço ao redor dela. Com movimento reduzido, a transmissão aparece diretamente no estado final.

A moldura não é uma caixa: duas fileiras de pontos marcam o topo e a base, e cruzes de pontos, as mesmas estrelas da constelação da órbita, registram os quatro cantos. As de cima acendem quando a varredura começa; as de baixo, quando o sinal trava. A telemetria fica sobre a régua de baixo, sem ocupar altura: à esquerda, barras de sinal e o estado do enlace (Standby, Acquiring com a porcentagem da varredura, Locked); à direita, as coordenadas de Santa Catarina e a hora local, em America/Sao_Paulo. Em telas estreitas, as coordenadas saem.

O satélite já flutua durante a chegada e o feixe acompanha o emissor. O holograma usa só pontos: o feixe, a moldura, a frente da varredura, os anéis de fase, os pacotes e os fragmentos são células de 2 px limitadas pelo mesmo ruído azul da Terra, sem brilho, gradiente ou linha contínua. O feixe usa o raster do próprio satélite, e a potência acrescenta pontos e alcance em vez de opacidade. A foto abre como o painel: os pontos, em duas tintas e com uma curva de contraste que preserva o rosto, chegam com a frente da varredura, e a cor real desce uns 100 px atrás, cobrindo os pontos célula a célula; quando o sinal trava, a cor alcança a base. Em repouso a foto fica em cores, e uma lente com borda pontilhada sob o mouse devolve os pontos. Quando o sinal estabiliza, restam pontos esparsos que cintilam numa faixa descendente e uma interferência pontilhada que acompanha o mouse. Com o sinal travado e o mouse sobre o holograma, o satélite rastreia o cursor: a pirâmide esvazia o preenchimento num feixe estreito que sai da lente, cruza a borda superior e afunila até o cursor, onde uma mira de cantos pontilhados se abre com a velocidade. Cada trecho percorrido deixa anéis de fase que se espalham pelo painel e, sobre a foto, devolvem os pontos por um instante; movimentos muito rápidos deslocam de leve algumas linhas em volta do cursor. Feixe, anéis e mira são pontos esparsos em xadrez, para que a bio e a foto sigam legíveis por baixo. A telemetria mostra **Tracking**. Quando o mouse para, o sinal trava de novo: o feixe se recolhe para dentro da mira, os cantos se fecham com um rebote, um anel de travamento se espalha e a telemetria volta a **Locked**; depois de um segundo parada, a mira quase some para não atrapalhar a leitura. Sobre a foto, a mira enquadra a lente. A bio e a posição da foto não se movem. A projeção pausa fora da tela. Sem WebGL, uma fileira de pontos faz a varredura e a foto passa do pontilhado à cor num fade depois que a varredura a cruza; com movimento reduzido, tudo aparece sem animação, sem pacotes nem inclinação.

O recuo dura 3,6 s e a volta à órbita leva 1,9 s. O zoom não balança. Na chegada a Santa Catarina, a rotação passa ligeiramente do ponto final e assenta em um único rebote suave. A volta à órbita desacelera sem rebote. O pin acompanha Santa Catarina no mapa.

## Contact

Rolar ou deslizar para baixo no About, ou usar **Contact**, leva à última cena. O holograma se recolhe, o feixe apaga e o satélite sai à esquerda. A Terra gira até ocupar a base da tela, sem o sol. Depois que o globo assenta, o foguete sobe na vertical à frente do planeta e para centralizado no alto, com a chama baixa. A pluma se espalha e distorce de leve uma faixa ampla de **Get in touch**, na mesma Windraw dos outros títulos. O formulário fica entre o título e o globo.

**Back to about** refaz o percurso e preserva a posição de leitura. Assim que o foguete deixa o quadro, o satélite, o feixe e o holograma repetem a chegada vinda das experiências, com os mesmos tempos. Na ida para Contact, a transmissão se desliga em 1,9 s, o mesmo tempo da volta à órbita. Com movimento reduzido, a troca é direta e o título não oscila. Sem WebGL, o título continua legível sem distorção.

Quando o envio é confirmado, o botão mostra **Sent** com um check, e o foguete acelera para fora da tela. A distorção para depois que ele sai. Ao editar uma nova mensagem, o botão volta a **Send** e outro foguete sobe desde a base, à frente do globo, assim que o anterior sai. Com movimento reduzido, o foguete some e volta sem se deslocar.

## Som

O som só responde a ações, sem ruído de fundo nem loops, e evita timbres tecnológicos ou retrô: são sinos suaves com reverb e sopros de ar, todos em ré maior pentatônico. Ele começa desligado; o botão **Sound** no canto superior direito, visível depois da abertura, liga e desliga, e a escolha fica salva. As vozes são sintetizadas pela `@web-kits/audio` (MIT) a partir de `src/data/sound-patch.ts`, sem arquivos de áudio; os sinos seguem o pack organic do registro dela.

- Avançar de cena (subida, About, Contact): um sopro de ar que sobe, seguido de dois sinos, ré e lá, que se abrem.
- Voltar: o sopro desce e os sinos descem de lá para ré.
- Trocar a empresa no carrossel: um sino curto com um leve roçar de ar; cada empresa tem a sua nota da escala, então percorrer a lista forma uma melodia.
- Insistir além da primeira ou da última empresa: um toque grave e abafado.
- Pulsar o sol: um acorde morno que cresce e se apaga com a onda de luz.
- Mensagem enviada: arpejo ascendente; falha: duas notas descendo.
- O próprio botão: duas notas subindo ao ligar e descendo ao desligar.

## Movimento reduzido

A logo permanece estática. A cena mostra o sol já alto e alterna diretamente entre campo e espaço, sem preparação, voo nem paralaxe. Em órbita, a troca de empresa é instantânea, sem giro animado, pulso, poente ou nascente. Ocultar a aba pausa a animação; desmontar cancela o frame e remove os listeners.


