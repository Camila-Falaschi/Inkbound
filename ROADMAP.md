# Plano de desenvolvimento do Inkbound

Etapas pequenas: cada uma termina com o app funcionando, testes passando e um commit.
O design de referência fica fora do repositório (`HANDOFF.md` + telas `*.dc.html`).
Tudo continua 100% offline: sem rede, nuvem ou telemetria.

## Concluído

| Passo | O que entrou |
|---|---|
| 1–5 | Esqueleto e segurança, casca visual, navegação, livro em SQLite com migrações, configurações e instância única |
| 6–8b | Criar, listar, abrir, editar e excluir livro (lixeira com Desfazer) |
| 9a–9b | Cópias de segurança automáticas e backup manual para o HD externo |
| 10a | Estrutura do livro no banco (partes, capítulos e cenas) |
| 10b | Árvore ESTRUTURA na sidebar e tela do Manuscrito |
| 10c | Cenas opcionais: capítulo com uma cena só aparece como texto corrido; as cenas aparecem a partir da segunda |
| 11a | Editor de texto (TipTap): escrever na folha, negrito/itálico/sublinhado, palavras ao vivo; salva ao sair do texto e com Ctrl+S |
| 11b | Excluir parte, capítulo ou cena com texto (em qualquer idioma) pede confirmação; itens vazios saem na hora, com Desfazer |
| 12 | Salvamento automático: 2 s depois de parar de digitar, teto de 10 s, ao trocar de texto e antes de fechar a janela (com pergunta se falhar) |
| 13a | Troca de idioma (abas Português \| English e Ctrl+Shift+L): árvore, folha e salvamento seguem o idioma escolhido |
| 13b | PT/EN lado a lado: as duas versões em colunas, cada uma com o próprio editor e salvamento; parágrafos numerados |
| Pós 1 | Cópia em Markdown junto do backup: um arquivo por livro e por idioma, na pasta `Markdown` do backup |
| Pós 2 | Lixeira do livro: tela com as partes, capítulos e cenas excluídos, para ver e restaurar (sem apagar para sempre) |
| Pós 3a | Histórico de versões: uma versão guardada sozinha a cada hora de escrita e ao dar nome; ver e restaurar (o texto atual vira "Antes de restaurar") |
| Pós 3b | Comparar duas versões: o que entrou e o que saiu, em linha ou lado a lado, com "+148 palavras · 3 parágrafos mudaram" |
| B1 | Banco da biblioteca (`.biblioteca\biblioteca.inkbound`, com as mesmas proteções dos livros e incluído no backup) e sidebar nova: Meus livros · Story Seeds · Commonplace · Novo livro |
| C1 | Mural do Commonplace: guardar frase, citação (com fonte), palavra (com significado) ou música pelo campo do topo; filtros por tipo; selecionar um papel para editar no próprio cartão ou excluir (com Desfazer) |
| C2 | Humores nos fragmentos: etiquetas livres (sempre em minúsculas), com sugestões dos humores em uso; seção HUMORES na sidebar do Commonplace (mais usados primeiro) e filtro do mural por humor, somado ao filtro de tipo |
| C3 | Leitura do Commonplace: um fragmento por vez, com anterior, "Outro" (sorteado) e próximo, circular, respeitando os filtros do mural (que agora ficam na rota e não criam passos no Alt+←); na estante, a faixa "Do seu Commonplace" com o fragmento do dia (guardado nas configurações; "Outro →" sorteia outro) |
| S1 | Quadro de Story Seeds: papéis pregados (tamanho, pull em bolinhas, título opcional, humores), as que mais puxam primeiro; pregar uma seed nova no próprio quadro; selecionar um papel para editar ou excluir (com Desfazer) |
| S2 | Fragmentos nas seeds: "Guardar como seed" no Commonplace (abre a seed nova com o texto, os humores e o fragmento anexado); "N fragmentos" no papel e a lista com o papel selecionado; anexar e desanexar no formulário da seed, com busca sem maiúsculas nem acentos |
| S3 | Sortear uma seed: escolhe um papel ao acaso, com peso igual ao pull (forte = 3 vezes a chance de leve) e sem repetir o anterior; o papel sorteado fica selecionado e dá uma balançadinha |
| BR1 | Brainstorm do livro: item na sidebar e uma página contínua, sem idioma, com o editor e o salvamento automático do manuscrito; todo livro (inclusive os antigos) ganha o seu; entra na cópia em Markdown do backup |
| BR2 | Brainstorm ao lado do manuscrito: botão "Brainstorm" na barra mostra o texto só para consulta ao lado da folha, cada um com a sua rolagem; continua aberto ao trocar de capítulo ou idioma; "Abrir para editar" leva à página do Brainstorm; é um ou outro com o lado a lado dos idiomas |
| BR3 | Ações na seleção do Brainstorm ao lado: "Trazer para o manuscrito" (no cursor, como colar; sem cursor escolhido, parágrafo novo no fim; Desfazer tira o trecho e a marca), "Copiar" (com a formatação) e "Guardar no Commonplace" (vira Frase, com Desfazer); marca "usado no Cap. N" dentro do texto do Brainstorm, com o número calculado na hora ("capítulo na lixeira" quando for o caso; vale a última vez; clicar na etiqueta tira a marca); texto que não cabe no editor mostra erro em vez de página vazia |
| S4 | Pegue essa quest: o conto de uma seed num editor leve, sem capítulos, na janela toda (editor e salvamento automático do manuscrito); título opcional; um idioma só, trocado no rodapé (S-2); a seed ao lado (quest aceita há quanto tempo, ideia, tamanho, pull e fragmentos); o papel continua no quadro com o sinal "642 palavras" e o botão vira "Continuar o conto"; excluir uma seed com conto pede confirmação; cada conto com texto entra no backup em Markdown, na pasta Contos |
| S5 | Promover a livro: no painel da seed, com confirmação; o livro nasce na hora (título do conto, da seed ou "Sem título"; idioma do conto), com todo o conteúdo no Brainstorm (ideia e fragmentos em itálico, depois o conto) e abre nele com o cursor no fim; a seed sai do quadro (fica guardada como promovida, com o livro de destino) |
| C4 | Gaveta do Commonplace no conto e no manuscrito: botão "Commonplace" na barra (no manuscrito, um de cada vez com o Brainstorm ao lado e o lado a lado); busca sem maiúsculas nem acentos; arrastar um fragmento solta onde cair; "Inserir" põe no cursor (ou no fim, sem cursor escolhido); entra só o texto do fragmento |
| CM1 | Comentários no manuscrito: selecionar um trecho e apertar Ctrl+M (ou o botão "Comentar" na barra) abre o quadrinho com cinco tipos (Geral, Melhorar depois, Música, Citação, Pesquisa), cada um com a sua cor; o trecho fica destacado; clicar nele mostra o comentário para editar, resolver ou excluir (com Desfazer); cada idioma tem os seus; colar um trecho comentado não duplica o comentário |
| CM2 | Tela "Comentários" do livro: item na sidebar; os comentários do idioma escolhido em duas abas (Abertos e Resolvidos), filtro por tipo e busca (no comentário ou no trecho, sem maiúsculas nem acentos), agrupados por capítulo na ordem do texto; clicar abre o painel com tipo, trecho e "Capítulo 2 · parágrafo 4", e os botões "Ir ao trecho", Resolver (ou Reabrir) e Excluir, com Desfazer; "Ir ao trecho" abre o capítulo, rola até o trecho e abre o comentário (também no lado a lado, na coluna do idioma; um resolvido fica destacado enquanto aberto e oferece "Reabrir"); o comentário cujo trecho foi apagado continua na lista com o aviso "o trecho não está mais no texto" e "Ir ao trecho" abre só o capítulo; os de capítulos na lixeira não aparecem; Alt+← volta para a lista como estava, rolada até o comentário escolhido |
| P1 | Personagens: item na sidebar (depois de Manuscrito); lista com busca (nome, papel ou linha curta, sem maiúsculas nem acentos), dividida em Principais e Secundários, cada grupo por nome; "Novo personagem" abre a ficha com o cursor no nome; ficha com o círculo da inicial, papel, Principal ou Secundário, nome, uma linha curta, informações básicas livres (começa com Idade, Espécie e Ocupação; dá para renomear, tirar e adicionar) e notas; tudo salva sozinho (aviso "Salvo"), também ao trocar de personagem, sair da tela ou fechar a janela; excluir com Desfazer; entra no backup em Markdown ("(Personagens).md") |
| P2 | Relações e aparições na ficha do personagem. Relações: pílulas com a inicial, o nome e o que a pessoa é ("Kael · irmão"); aparecem nas duas fichas, cada uma com o seu nome ("Luna · irmã" no Kael); o "+" abre o quadrinho para escolher com quem (com busca) e escrever o que o outro é deste e, se quiser, o contrário; clicar numa pílula abre a ficha do outro; o "×" tira, com Desfazer; com um dos dois na lixeira, a relação some e volta com ele. Apelidos: "Também chamado de", em etiquetas (Enter ou vírgula adiciona), também usados na busca da lista. Aparições: o nome e os apelidos como palavra inteira e escritos igual, no idioma escolhido do livro ("no texto em Português"); primeira e última aparição, uma faixa com um quadradinho por capítulo (pintado onde aparece) e "Aparece em 1 de 2 capítulos"; clicar abre o capítulo, e o Alt+← volta à ficha; a conta se refaz ao mudar o nome ou os apelidos. Tudo entra no Markdown do backup |
| P3 | Personagens ao lado do manuscrito: botão "Personagens" na barra (um painel de cada vez, com Brainstorm, Commonplace e lado a lado); lista com busca, Principais e Secundários; ficha resumida só para consultar (inicial, nome, papel, linha curta, informações preenchidas, primeira aparição que abre o capítulo, relações que abrem a ficha resumida do outro, notas) e "Abrir a ficha completa →" (Alt+← volta ao texto); "← Todos" volta à lista; o painel fica aberto ao trocar de capítulo e lembra o personagem ao fechar e abrir. Com o painel aberto, os nomes e apelidos dos personagens ficam sublinhados de leve no texto (mesma regra das aparições) e clicar num nome mostra o personagem no painel, com o nome destacado como no design; fechar o painel deixa a folha limpa. Numa barra estreita, os botões de painel mostram só o ícone (o nome fica na dica) |
| T1 | Linha do tempo: item na sidebar (depois de Personagens); eventos numa linha vertical, em ordem de ano (pode ser negativo), com "ANO 21" só no primeiro de cada ano; cartão com título, data mais precisa ("fim do outono") e o começo das notas; "Novo evento" (no ano do último) e "Adicionar evento no ano 21" no fim da linha; clicar abre o painel à direita (Título, Ano, Mais preciso, Notas), salvo sozinho, com o cursor no título do evento novo; mudar o ano leva o evento para o fim do ano novo; Esc fecha o painel; excluir com Desfazer; arrastar o cartão (alça ⋮⋮) ou Alt+↑/Alt+↓ muda a ordem dentro do mesmo ano (para outro ano, só pelo painel); o marco "A história começa" (um por livro): "Marcar onde a história começa" no fim da linha, cartão escuro (losango na linha) antes dos eventos do ano dele, "Abrir capítulo" abre o capítulo 1, painel com o ano e "Tirar o marco" (com Desfazer); entra no backup em Markdown ("(Linha do tempo).md", com o marco na ordem) |
| T2 | Eventos ligados a personagens e capítulos: no painel, "Personagens" (etiquetas com a inicial e "×", "+ Adicionar" com busca) e "Capítulos" ("Capítulo 2", que abre o capítulo, e "+ Ligar"); no cartão, as iniciais uma por cima da outra, os nomes e a etiqueta do capítulo (clicar abre o capítulo; Alt+← volta); salvas junto com o resto do evento; personagem ou capítulo na lixeira some do evento e a ligação volta com ele; entram no Markdown ("Personagens: Luna · Capítulo 2"); abas "A história toda" e "Por personagem" (fileira de nomes no topo, só os eventos do escolhido, com o marco; "Novo evento" ali já nasce ligado a ele); "Linha do tempo de Luna →" na ficha, ao lado das aparições (Alt+← volta à ficha) |
| L1 | Lugares: item "Lugares" na sidebar (depois de Linha do tempo); lista por nome com busca (nome ou tipo, sem maiúsculas nem acentos); "Novo lugar" com o cursor no nome; ficha com tipo, nome, informações livres (começam vazias; o mesmo bloco da ficha do personagem), aparições no texto (a mesma regra dos personagens) e notas, salva sozinha; excluir com Desfazer; "(Lugares).md" no backup em Markdown; eventos ligados a lugares: "Lugares" no painel do evento (com "+ Adicionar"), "Lugar · Arken" no cartão, "Lugares: Arken" no Markdown; na ficha do lugar, "Eventos aqui" com ano e título (clicar abre o evento na linha do tempo; Alt+← volta); lugar na lixeira some do evento e a ligação volta com ele |
| N1 | Notas: item "Notas" na sidebar (depois de Lugares), com o subtítulo "Ideias que ainda não estão no manuscrito."; cartões de papel numa grade, as mais novas primeiro, com a data ("Hoje", "Há 3 dias"); "Nova nota" abre um cartão já em edição; clicar num cartão escreve nele mesmo, salvo enquanto se escreve (Esc ou clicar fora fecha); nota que fica vazia some sem aviso; excluir com Desfazer; "(Notas).md" no backup |
| N2 | Notas ligadas: "Ligar a…" no cartão em edição (uma busca só com capítulos, personagens, eventos e lugares, cada um com o tipo); as ligações no cartão (o capítulo em verde), com × na edição; clicar abre o que está ligado (Alt+← volta com o filtro); filtros Todas · Capítulos · Personagens · Eventos · Lugares · Sem ligação; quem vai para a lixeira some da nota e volta com o Desfazer; "Ligada a: …" no Markdown. BLOCO COMPLETO |
| R | Referências no texto: selecionar um trecho e apertar Ctrl+L (ou o botão de corrente na barra) abre a busca de capítulos e cenas; o trecho fica sublinhado; clicar nele abre o quadrinho "Referência" com o destino, a primeira frase de lá, "Ir ao trecho" (Alt+← volta), "Trocar o destino" e "Tirar o link"; também no lado a lado; a referência fica dentro do texto (marca com o destino), sem tabela nova no banco. Aba Referências: a tela "Comentários" virou "Comentários e referências" (o item da sidebar continua "Comentários"), com a terceira aba listando as referências do idioma por capítulo (trecho, destino, "Capítulo 1 · parágrafo 3"), busca no trecho e no destino, painel com "Ir ao trecho" (abre o quadrinho dela) e "Abrir o destino"; o quadrinho da referência mostra "Também referenciado de" (outras que levam ao mesmo lugar). REFERÊNCIAS COMPLETAS |
| D1 | Lixeira completa: a Lixeira do livro mostra numa lista só (a exclusão mais recente primeiro, com filtros por tipo) as partes, capítulos e cenas e também os personagens, lugares, eventos, notas e comentários (do idioma escolhido) excluídos, cada um com "Restaurar"; notas que ficaram vazias (descartadas sozinhas) não aparecem |
| D2 | Busca rápida (Ctrl+K, dentro de um livro): capítulos, cenas, personagens (também pelo apelido), lugares, eventos e notas pelo nome e, a partir de 3 letras, trechos do manuscrito no idioma escolhido; ↑/↓ e Enter; um trecho abre o capítulo rolado até ele e selecionado; Esc fecha |
| D3 | Modo foco no manuscrito: botão na barra (tela cheia) ou Ctrl+Shift+F; some a sidebar, as abas de idioma, o painel ao lado e a barra de formatação; etiqueta "Modo foco · Esc para sair"; barrinha flutuante na seleção (negrito, itálico, Comentar, Referência); Esc sai (um quadrinho aberto fecha primeiro); sair do manuscrito desliga |
| D4 | Lado a lado melhor: "Alinhar parágrafos" (caixinha na barra, começa ligada e é lembrada; o parágrafo N de cada idioma começa na mesma altura, com um espaço em cima do mais alto, sem mexer no texto salvo); a sidebar vira um trilho fino só com os ícones (botão "Recolher" no rodapé, lembrado; o lado a lado recolhe sozinho e devolve ao sair) |
| D5 | A palavra do ano por livro: "Contar o tempo em [Ano]" no topo da linha do tempo (salva sozinha; vazio = "Ano"); vale nos cartões, no botão ("Adicionar evento em Era 21"), nos painéis do evento e do marco, na ficha do lugar, na busca rápida, na Lixeira e no Markdown |
| D6 | Aparência no fim de Meus livros: Tema (Claro \| Escuro; o Ctrl+Shift+D continua) e Cor de destaque (Verde, Terracota, Azul, Ocre, cada uma com a sua versão no tema escuro); vale para o app inteiro, fica nas configurações e muda na hora |
| D7 | Imagem no retrato do personagem: "Escolher imagem…" embaixo do retrato abre a janela do Windows; a imagem é reduzida (no máximo 512 px) e guardada dentro do livro; aparece centralizada no círculo em todo lugar (lista, ficha, painel, relações, linha do tempo); "Trocar a imagem" e "Tirar a imagem" (com Desfazer) |
| D8  | Ilustrações: item na sidebar; grade na ordem do livro (o começo, depois cada capítulo ou cena) com miniatura, nome, jeito e lugar; "Adicionar ilustração" (janela do Windows pelo campo de arquivo da tela; reduzida no main a 2400 px, com miniatura de 480 px, dentro do livro); painel com nome, Mostrar (Página inteira, Centralizada, Com legenda), legenda em cada idioma, Colocar (no começo ou depois de um capítulo ou cena) e prévia da página; arrastar no mesmo lugar; excluir com Desfazer; na Lixeira, com o filtro Ilustrações; no manuscrito, só para ver: as do começo em cima da primeira cena, as de uma cena embaixo dela e as de um capítulo embaixo da última cena dele, com a legenda do idioma da folha (também no lado a lado, com os parágrafos alinhados); clicar numa abre a tela Ilustrações com ela escolhida (Alt+← volta); no Markdown do backup, "[Ilustração: nome]" no lugar dela, com a legenda embaixo |
| G1 | Corretor gramatical, a base: o Java (Temurin 21) e a LanguageTool 6.6 em D:\Inkbound\Corretor, fora do app (downloads conferidos); o main liga a LanguageTool na primeira revisão, numa porta livre só de 127.0.0.1, e desliga ao fechar o app (se cair ou não ligar, a próxima revisão tenta de novo); canais grammar:status e grammar:check (no inglês, avisa que a língua materna é o português); seção "Corretor gramatical" no fim de Meus livros com o estado e "Testar" |
| G2 | Corretor no manuscrito: sublinhado ondulado (terracota na ortografia, azul na gramática; no escuro, mais claros) no idioma de cada texto, também no lado a lado; revisa o parágrafo depois de uma pausa (lotes de parágrafos; o resultado fica guardado pelo texto); botão "Revisar" na barra de formatação (no lado a lado, na barra de cima) com "Revisar enquanto escrevo" (lembrado) e "Revisar tudo"; "N sugestões" perto das palavras leva ao próximo erro; clicar no sublinhado abre o quadrinho com a explicação, a sugestão e as outras ("Aceitar" troca, com Ctrl+Z) |
| G3 | O que não é erro, guardado no livro (migração 019): no quadrinho, "Ignorar" (só naquele lugar: o trecho, a regra e um pedacinho antes e depois), "Adicionar ao dicionário" (ortografia; vale no idioma dela) e "Desligar esta regra" (gramática), com Desfazer no aviso; os nomes dos personagens, apelidos e lugares nunca são marcados; no menu Revisar, "O que não é erro…" abre a lista com "Tirar" em cada um; tudo muda na hora, sem revisar de novo |
| CL1 | Cópia legível no backup, em texto: cada backup ganha "LEIA PRIMEIRO.txt" (o que é cada pasta, como ler sem o Inkbound, como restaurar e as tabelas dos arquivos SQLite) e a pasta "Para ler", com um .txt por livro e idioma ("O Último Dragão (PT).txt"), "Notas, personagens e linha do tempo.txt" (também lugares e Brainstorm), as imagens em "Ilustrações" e "Stories Board e Commonplace.txt"; os .txt são o texto do Markdown sem as marcas, em UTF-8 com BOM e CRLF; "Livros" virou "Dados do Inkbound"; o Markdown continua; se a cópia legível falhar, o backup segue e o aviso diz qual livro |
| CL2 | Cópia legível no backup, em PDF: um PDF por livro e idioma em "Para ler" ("O Último Dragão (PT).pdf"), montado como livro em A5: folha de rosto, cada parte numa página, cada capítulo começando em página nova com o losango dourado, texto justificado com recuo, negrito/itálico/sublinhado, ilustrações no lugar (com legenda; a que não abre fica escrita) e o número da página; feito no computador pelo pdfkit, com a Literata embutida (src/main/fonts); as linhas são quebradas pelo Inkbound (o pdfkit perdia os espaços em volta do itálico); o build copia o data.trie do unicode-properties para out/main; testes leem o texto do PDF de volta com o unpdf |
| CL3 | "Salvar uma cópia para ler…": no cartão do backup (todos os livros: "Inkbound para ler 2026-12-08 14h30" com uma pasta por livro e o Stories Board e Commonplace) e na Visão geral (só aquele livro: "O Último Dragão 2026-12-08 14h30" com os arquivos direto); o mesmo exportador do backup, lido direto da biblioteca; a janela do Windows pergunta a pasta (lembra a última; nunca começa em Documentos, que fica no OneDrive); recusa a pasta dos livros e o OneDrive; livro danificado fica de fora e o aviso diz qual; aviso com "Abrir a pasta" (abre só a pasta que acabou de ser salva) |
| SB | Nome novo do quadro, decidido em 2026-12-08: "Story Seeds" virou Stories Board na interface (sidebar, título, caminho, "← Stories Board", avisos, backup: "Stories Board e Commonplace", "Contos do Stories Board"), e cada papel virou "quest", como no design ("Nova quest", "Sortear uma quest", "Pregar uma quest nova", "Guardar como quest" no Commonplace, "Quest na lixeira.", mensagens de erro); no código, no banco e nas rotas continua "seed" (nada muda nos dados); o estilo "Fragmented" não existia no código |
| V1 | Visual novo, cores e detalhes: tinta azul-marinho no papel creme (os tokens do HANDOFF, claro e escuro: noite azul-marinho com dourado), fio dourado embaixo da barra de título (também atrás dos botões nativos), botão principal com anel dourado, item ativo da sidebar com fundo dourado claro e marcador dourado de 3 px, rótulos em maiúsculas em dourado ("BIBLIOTECA", "CAPÍTULO 1"), borda dourada fina nos cartões creme (Commonplace, comentários, linha do tempo, aparições do personagem), textura de papel no fundo (menos no Manuscrito e no Brainstorm) e o losango dourado embaixo do título do capítulo; cores de destaque Azul-marinho (padrão), Terracota, Verde-petróleo e Violeta, com as antigas convertidas ao abrir |
| V2 | Livros desenhados em SVG: a "capa dourada" do design (contracapa, bloco de páginas com as linhas das folhas, fita marcadora, lombada, moldura dupla dourada, arco com losango e estrela) em todos os livros, nas 5 cores de capa de sempre, com brilho em volta da cor da fita; título por cima em HTML, quebrando em linhas (título com mais de 24 letras usa letra menor, até 5 linhas); os cartões tracejados da estante (novo livro e livro ilegível) com o tamanho da capa nova |
| V3 | Trilho azul-marinho de 84 px nas telas de navegação (Meus livros, Stories Board, Commonplace, Novo livro, Backup, Configurações), no lugar da sidebar da biblioteca: "I" dourado no alto, botões redondos só com ícone num aro dourado (o da tela atual com aro forte e brilho), Backup e Configurações embaixo; o nome e a contagem aparecem ao passar o mouse. Telas novas: Backup (o que ficava no cartão "Só neste computador": pasta dos livros, último backup, pasta de backup e "Trocar", "Fazer backup agora", "Salvar uma cópia para ler…") e Configurações (Aparência e Corretor, que saíram do fim de Meus livros). Os humores do Commonplace viraram uma fileira de etiquetas no mural. As telas do livro mantêm a sidebar de 256 px |
| V4 | Estantes em Meus livros: Em andamento (sempre aparece, com os livros que não puderam ser lidos e o cartão de novo livro no fim), Concluídos e Arquivados (só quando têm livros); cada estante com a faixa azul-marinho com dourado (nome e quantidade) e os livros de 140 px em fileiras, cada fileira em pé numa tábua de madeira com fio dourado, título e detalhes embaixo da tábua; nos Arquivados, faixa e tábua de prata e a frase "Guardados, nunca apagados."; livro concluído ganha o selo dourado "FIM" na capa; arquivado fica em couro marrom com prata (também na Visão geral e na minicapa da sidebar); a estante fica no arquivo do livro (migração 020; todos começam em Em andamento; mudar de estante não muda o "Editado há…"); botão direito no livro (ou a tecla de menu) abre o menu com "Abrir" e "Mover para a estante" (a atual com tique), com aviso e Desfazer |
| V5 | Stories Board com o visual novo: o título na faixa azul-marinho com dourado; o quadro de veludo azul-marinho com estrelinhas, moldura dourada e arabescos nos cantos; avisos em papel creme numa grade levemente torta (a ordem continua pelo pull), cada um preso por alfinete dourado ou prateado, fita ou clipe (sempre o mesmo para cada quest), com o selo de cera na cor do tamanho (Flash verde-petróleo, Conto ocre, Novela violeta, Pode virar livro vermelho; sem selo em "Ainda não sei"), o número ("Nº 07"), o pull em bolinhas, o tamanho e as palavras do conto, se já começou; clicar (ou as setas, Home e End) escolhe o aviso, que fica dourado e um pouco levantado; "Sortear uma quest" escolhe um ao acaso; ao lado, o caderno quadriculado da quest escolhida (número e tamanho na faixa dourada, a ideia com a conta de letras, pull, humores, fragmentos, carimbo "QUEST pronta" ou "aceita", "Pegue essa quest" ou "Continuar o conto", Editar e Excluir; ao excluir, a escolha passa para o aviso vizinho); quest nova e edição num pergaminho no lugar do caderno, com a ideia em papel pautado e o contador (até 1.500 letras: âmbar a partir de 1.200, vermelho acima, e o botão espera encurtar; o limite e o contador saíram no AJ2) e o tamanho pela cor do selo; o número fica guardado em cada quest no banco da biblioteca (migração 006: as que já existiam foram numeradas pela data, contando as da lixeira e as que viraram livro; um número nunca é reaproveitado) e aparece também no painel do conto ("Quest Nº 04 aceita em…") e no texto do backup ("Nº 03 · O Mapa Mentiroso") |
| V6 | Início, a tela que abre o app (botão no alto do trilho e link "Início" no alto da sidebar do livro): céu em aquarela (de noite, no tema escuro) com a data e "De volta às suas histórias"; a semana como constelação dos últimos 7 dias até hoje (o dia em que salvou texto de um livro ou do conto de uma quest vira estrela dourada, ligada às outras por um fio de ouro; os outros dias são pontinhos; hoje tem um aro tracejado), guardada no banco da biblioteca (migração 007, começa vazia); "Continuar escrevendo" no cartucho azul-marinho, com o livro, o capítulo (e a cena, quando há mais de uma) e a última frase da cena editada por último; "Continuar" abre essa cena no idioma dela com o cursor no fim do texto (sem texto nenhum ainda: começar um livro); a estante Em andamento numa fileira (o mais recente primeiro), com o cartão de novo livro e "Todas as estantes →"; ao lado, a quest do dia (só entre as que ainda não foram pegas, a mesma o dia todo; abre o Stories Board com ela escolhida) e o fragmento do dia do Commonplace com o selo vermelho (abre a leitura nele; continua também em Meus livros) |
| AJ12 | O Lado a lado com "Alinhar parágrafos" não fica mais realinhando a cada quadro (o app ficava lento até parecer travado, desde o D4): o alinhamento só roda de novo quando a altura de um parágrafo (ou das ilustrações em cima do texto) muda de verdade |
| AJ2 | A ideia da quest não tem mais limite de letras: saíram o limite de 1.500 do V5 (na tela e na gravação) e o contador com a barrinha, no pergaminho da quest e no caderno ao lado do quadro; o aviso no quadro continua mostrando só as primeiras linhas da ideia |
| AJ11 | "--" vira travessão (—) enquanto se escreve, em todos os textos: nos editores (manuscrito, Lado a lado, Brainstorm, conto da quest) e nos campos simples (ideia e título da quest, fragmentos, notas, comentários, fichas, eventos, títulos e buscas); Ctrl+Z desfaz a troca e devolve o "--", com o cursor depois dele; o Backspace apaga o travessão; "---" fica "—-"; por enquanto sem chave para desligar |
| SAC | Montagem que o Smart App Control do Windows aceita: o Inkbound.exe sai sem nenhuma mudança, igual ao do Electron, que o Windows já conhece (saíram os fuses, o ícone gravado no .exe e a conferência do app.asar); o ícone vai ao lado, em resources\icon.ico, para o atalho, e a janela continua com o ícone dela. No lugar dos fuses, a guarda na abertura (debug-guard.ts): na versão instalada, aberto com --inspect…, --debug-port, --remote-debugging-port ou --remote-debugging-pipe (ou com o depurador do Node ligado), o app desliga o depurador, mostra o aviso e fecha antes de ler as configurações e os livros; o NODE_OPTIONS o próprio Electron já ignora na versão instalada. A pasta da versão instalada (D:\Inkbound\App) fica trancada: o dono é o grupo Administradores, só ele e o sistema gravam, e o usuário de todo dia só lê e executa (escrever e salvar livros não muda: eles ficam em D:\Inkbound\Livros); cada atualização roda scripts\atualizar-app.ps1 como administrador (o Windows pede o Sim), que guarda a versão de agora ao lado, copia a nova e tranca de novo |
| AJ1 | O app aberto mais de uma vez, investigado: a trava de "uma instância só" segurou nos testes (5 aberturas em 0,16 s e o app ocupado por 15 s com um clique no meio), mas com o app ocupado e a janela ainda escondida (ela esperava a tela ficar pronta) um clique a mais fechava o app que estava abrindo e abria outro. Agora a janela aparece na hora, com a cor de fundo do tema, e uma janela à vista nunca é fechada por outro clique. Cada abertura e fechamento ganham uma linha em aberturas.log, na pasta de configurações do app (%APPDATA%\Inkbound): "abriu e ficou", "passou a vez" (o app já estava aberto), "outra abertura chegou" e "fechou", com a hora e o processo; guarda as últimas 200 linhas e nada dos livros |
| AJ13 | Lembrete de backup no Início: um cartão de papel abaixo do "Continuar escrevendo" quando o último backup tem 7 dias ou mais (dias do calendário) e algum texto foi salvo depois dele, em qualquer livro (os Arquivados também) ou conto de quest: "Seu último backup foi há 9 dias, e você escreveu depois dele."; sem backup nenhum, "Seus livros ainda não têm backup.". "Fazer backup agora" faz o backup ali mesmo, pelo mesmo caminho da tela Backup (na primeira vez pede a pasta; no fim, o aviso "Backup concluído" e o cartão some); com o HD desligado, o cartão fica e diz qual disco ligar ("Ligue o disco E: e tente de novo."). "Agora não" esconde até o dia seguinte (o dia fica nas configurações). Um problema ao ver os livros não impede o Início de abrir: o lembrete só não aparece |
| AJ10 | As barras do alto ficam presas enquanto o texto rola por baixo: no manuscrito, a barra de cima (caminho, idiomas, Brainstorm, Commonplace, Personagens, palavras, Salvo, foco e histórico) e, logo abaixo, a de formatação, também no modo foco e com um painel ao lado (ali a de cima já ficava parada e agora a de formatação se prende no alto da coluna da folha); no Lado a lado, a barra de cima (com Revisar e Alinhar parágrafos) e o título de cada coluna (idioma, sugestões, palavras e Salvo), enquanto o aviso "Duas versões independentes…" rola e some; no Brainstorm em tela cheia, como no manuscrito (o conto da quest já tinha as barras paradas). As barras têm o fundo da tela, para o texto não aparecer por trás. Ao subir com o cursor, a folha rola antes de ele chegar embaixo das barras |
| AJ4 | O Pull e os Humores saíram do app: das quests (as bolinhas do aviso, o campo do pergaminho, o caderno, o painel ao lado do conto e "Guardar como quest") e do Commonplace (o campo do fragmento, a fileira HUMORES e o filtro do mural, os humores no cartão e na leitura). O quadro passa a seguir o número da quest (a Nº 01 primeiro; as novas entram no fim) e o sorteio dá a mesma chance a todas, sem repetir a última. A cópia para ler do backup deixa de citar pull e humores. Nenhum dado foi apagado: o pull de cada quest e os humores de antes continuam guardados no arquivo da biblioteca (a coluna seed.pull e as tabelas mood, fragment_mood e seed_mood), só não são mais lidos nem mudados; editar uma quest ou um fragmento não mexe neles, e uma quest nova recebe o pull padrão da tabela. O LEIA PRIMEIRO do backup explica isso |
| AJ3a | A quest abre numa tela só dela: clicar num aviso do quadro (ou Enter) abre a quest numa folha larga, de letra grande, ocupando a janela toda como a leitura do Commonplace, com "← Stories Board" no alto e a posição ("3 de 12"). A folha mostra o número e o tamanho, o título, a ideia inteira, os fragmentos anexados, o carimbo, "Pegue essa quest" (ou "Continuar o conto"), Editar e Excluir. ← e → (e os botões redondos embaixo) passam para a quest anterior ou a próxima, na ordem do quadro, dando a volta nas pontas; Esc volta ao quadro, com o foco no aviso da quest. Editar abre o pergaminho na própria tela; Excluir volta ao quadro, com o foco no aviso vizinho e o Desfazer (que traz a quest de volta e reabre a tela dela). O caderno ao lado do quadro saiu: o quadro ocupa a largura toda, e o pergaminho só aparece ao lado dele para pregar uma quest nova. Sortear balança o aviso e, quando para, abre a quest. A quest do dia, no Início, abre direto a tela dela ("Ler a quest →") |
| AJ3b | O quadro em páginas, sem rolar: o Stories Board ocupa a altura da janela e mostra só os avisos que cabem (na tela dela, 1536 × 816, duas fileiras de 5), com "‹ Página 1 de 4 ›" embaixo, dentro da moldura (some quando há uma página só); Page Up e Page Down viram a página, e as setas passam de página sozinhas na ponta. A página é a do aviso da vez: sortear vai à página da sorteada (balança e abre), pregar uma quest nova vai à última, e voltar de uma quest traz a página dela. O aviso tracejado fica no fim da última página. Todos os avisos têm a mesma altura (214 px): com título, até 2 linhas de título e 3 de ideia; sem título, até 5 de ideia; o resto termina em "…", e o pé do aviso (tamanho, fragmentos, palavras) fica sempre embaixo, numa linha só. Com o pergaminho aberto ao lado, o quadro fica mais estreito e o pergaminho rola sozinho se não couber |
| AJ14 | A data no lugar do número e o quadro embaralhado: a etiqueta dourada do aviso mostra o dia em que a quest foi pregada ("12 dez."; "28 set. 2025" em outro ano), e a tela da quest diz "Quest de 12 de dezembro" (também no pergaminho de editar, no painel do conto, no Início e na cópia para ler do backup, lá sempre com o ano); o número continua guardado no banco. A cada visita ao Stories Board as quests vêm embaralhadas (boardOrder.ts); enquanto ela está no quadro, na tela de uma quest ou no conto, a ordem fica parada (voltar de uma quest não mexe nos avisos; ← e → seguem a mesma ordem), uma quest pregada agora entra na frente (primeira página) e uma excluída que volta pelo Desfazer volta para o mesmo lugar. A tela da quest passou para letra de leitura normal: a ideia com 17 px, o título com 23 px, a etiqueta com 19 px, numa folha de 700 px |
| AJ15 | A inspiração da quest: um campo opcional no pergaminho ("Inspiração", com a dica "A música que tocava, a cena que você viu…"), logo abaixo do título; aparece na tela da quest (abaixo da ideia, em itálico), no painel ao lado do conto, na cópia para ler e no Markdown do backup, e vira uma nota no Brainstorm quando a quest é promovida a livro. Os fragmentos continuam. A migração 8 da biblioteca acrescenta a coluna seed.inspiration (vazia nas quests de antes) e tira a coluna seed.pull do arquivo, também das quests antigas, a pedido dela (antes de migrar, o app guarda a cópia de sempre em .seguranca). Os humores continuam guardados |
| AJ16 | Barras de rolagem no estilo do app, em todas as áreas que rolam (listas, pergaminho, campos de texto, painéis), no lugar da barra do Windows com setas: fina (6 px à vista, numa faixa de 10 px para o mouse), sem setas, com as pontas arredondadas, na cor das bordas (--color-border-strong) e dourada com o mouse em cima ou ao arrastar; fundo transparente, nos dois temas. Regras ::-webkit-scrollbar em base.css (não usar scrollbar-width nem scrollbar-color, que desligam essas regras no Chromium) |
| AJ17 | O mural do Commonplace em colunas sem buracos: até 3 colunas de pelo menos 240 px, e cada cartão entra na coluna mais curta (empate: a da esquerda), então os mais novos continuam no alto. Um cartão que cresce (selecionado, em edição) só empurra os de baixo na coluna dele; as colunas só mudam quando a lista à vista muda (novo, excluído, filtro) ou a largura do mural muda. Os cartões ficam todos no mesmo mural, na ordem de sempre (Tab e leitor de tela), e só a posição é calculada (masonry.ts com as contas e testes; useMasonryWall mede e posiciona): nenhum cartão é recriado, e uma edição aberta não se perde |
| AJ18 | As nuvens do Início em três camadas, sem linhas: a de trás perto da cor do céu, a do meio mais clara e a da frente na cor da página, todas com uma aquarela suave na borda (ondas largas e pequenas, levemente esfumadas; a aquarela forte de antes ficou estranha para ela, que escolheu esta entre três bordas); os arcos azuis saíram. Por cima, o pó de ouro (16 pontinhos e 3 brilhos de quatro pontas, --home-cloud-gold), escolhido por ela entre três dourados. O céu não estica mais: o desenho tem 2556 de largura, com as nuvens e o ouro repetidos para os lados, e usa preserveAspectRatio xMidYMax slice; até 2556 px de janela as nuvens têm sempre o mesmo tamanho, e a estrela do alto continua à vista. O pé das nuvens se desfaz na textura do papel (uma máscara depois do filtro), sem a linha fraca onde o céu acabava (ela já existia antes). Tokens novos --home-cloud-back, --home-cloud-mid e --home-cloud-gold nos dois temas; --home-cloud-line saiu |
| AJ5 | Um nome de autor só, para todos os livros: "Nome do autor", no alto das Configurações, salvo ao sair do campo, com Enter ou ao sair da tela (até 200 letras; vazio, não aparece em lugar nenhum); aparece na Visão geral de cada livro ("de …") e nas cópias para ler (PDF, texto e Markdown, também as do backup). Saiu o campo Autor do Novo livro e do Editar informações; o nome que cada livro tinha fica guardado no arquivo dele, sem ser lido. Junto: o campo Título do Novo livro voltou à altura de um campo (antes tinha 200 px) |
| AJ19 | O cursor não pula mais para a linha de baixo: escrevendo no meio de um parágrafo, quando um espaço cai bem no fim da linha, o cursor fica no fim dessa linha, onde está o que se acabou de escrever, em vez de aparecer no começo da de baixo (o Chromium desenhava ali, e a letra seguinte voltava para cima). A posição no texto não muda, só onde o cursor aparece. Vale em todos os editores (manuscrito, Lado a lado, Brainstorm); no fim do parágrafo nada muda |
| AJ20 | "Pegue essa quest" cria o livro na hora: pergunta antes ("Começar o livro “…”?", com "Agora não" e "Criar o livro"), cria o livro com o título da quest (sem título, "Sem título"), em Português, e abre o Brainstorm dele com a ideia, a inspiração e os fragmentos em itálico e o cursor num parágrafo novo, sem itálico; a quest sai do quadro. A tela do conto saiu do app (com a gaveta do Commonplace e o "Promover a livro" que ficavam nela). Uma quest antiga com um conto começado mostra "Conto começado em … · N palavras" e o carimbo "aceita", e o conto vai junto para o Brainstorm; um conto sem texto não conta (a quest volta a poder ser a quest do dia). Os contos começados continuam no backup |
| AJ21 | A linha que separa ideias: cinco hífens sozinhos num parágrafo viram uma linha fina de uma margem à outra (o "--" já virou travessão, então a conta vê "——-" como cinco), e o cursor desce para o parágrafo de baixo; Ctrl+Z logo depois devolve os hífens, e Backspace no começo do parágrafo de baixo apaga a linha. Vale no manuscrito, no Lado a lado e no Brainstorm (separator-line.ts; a linha é a "horizontalRule" do TipTap, agora ligada). Sai no PDF como um fio fino e vira "---" no Markdown e no .txt; não conta palavras nem conta como parágrafo no "parágrafo N" dos comentários, das referências e da busca. Um livro com a linha não abre numa versão anterior do app (ela avisa e não mexe no arquivo) |
| AJ22 | Os enfeites da capa, livro por livro (item 9): em Editar informações e no Novo livro, "Enfeites da capa" com miniaturas na cor da capa, em quatro grupos: Desenho (Lírios, Estrela-guia, Chuva, Chuva de estrelas, Constelação, Planeta, Lua e estrelas, Sol, Pena, Chave ou Nenhum), Moldura (Dupla, Simples, Cantoneiras, Dupla com losangos, Rendada, Art déco, Brilhos, Medalhão ou Sem moldura), Em cima (Ramo de louro, Losango e filetes, Sol nascendo ou Nada) e Embaixo (Estrela, Três estrelas, Folhas ou Nada). O arco saiu. Com desenho, o título desce para baixo dele e fica um pouco menor; no Medalhão sem desenho, o oval fica em volta do título. Os livros que já existiam e os novos começam com a combinação preferida dela (constelação, moldura simples, ramo de louro e estrela; a cor de cada um fica). A prévia acompanha a escolha e fica à vista enquanto ela desce pelas opções. Vale na estante, na Visão geral e na prévia; no livro arquivado, o metal é prata. Guardado no livro (migração 021); um nome desconhecido no arquivo vira o da combinação padrão. Os desenhos estão em coverOrnaments.ts, iguais aos do provador em que ela escolheu |
| AJ23 | Italiano como idioma do livro (item 22): "Italiano IT-IT" em Editar informações e no Novo livro, sozinho ou com os outros (sempre na ordem PT, EN, IT). Na folha, "Capitolo", "Scena" e "Parte"; nas cópias, "Illustrazione" e o código IT. O Corretor revisa o italiano (a LanguageTool instalada tem o italiano: pega bem a ortografia, mas tem menos regras de gramática que o português). Com três idiomas, o Lado a lado mostra as três colunas na mesma linha, as abas ganham "Italiano", Ctrl+Shift+L passa para o próximo idioma (do último volta ao primeiro), e a Visão geral mostra "Português, English & Italiano" e "Três versões". O japonês ficou para depois |
| AJ24 | A imagem de capa e a de contracapa (item 9): em Editar informações, "Imagem de capa" com Capa e Contracapa, cada uma com Escolher…/Trocar… e Tirar (como o resto do formulário, só muda ao Salvar; Cancelar desfaz a escolha). A imagem já vem com o título: com ela, a capa é só a imagem (sem cor, título nem enfeites por cima, que ficam guardados para quando ela tirar), preenchendo a capa na proporção 2:3 e cortando as sobras. Aparece na estante, no Início, na Visão geral, na prévia e na minicapa da barra; o selo FIM dos concluídos continua. A contracapa só existe com a imagem: na Visão geral, "Ver a contracapa" vira o livro (sem o giro para quem pediu menos animação); sem ela, nada de virar. No PDF, a capa é a primeira página e a contracapa a última (a página inteira, sem número; a folha de rosto continua sendo a 1); na cópia para ler também vão Capa.jpg e Contracapa.jpg. Tirar a imagem tem Desfazer no aviso. Arquivo estragado avisa na hora; WebP, GIF e BMP viram PNG antes de ir. Guardado no livro, já reduzido (até 2400 px, mais uma versão de 720 px para as telas; migração 022) |
| AJ25 | O Corretor no Stories Board e no Commonplace (item 6): na ideia da quest (nova ou editada) e no texto do fragmento (no campo do topo e no cartão), com os mesmos sublinhados, o mesmo quadrinho (Aceitar, Ignorar, Adicionar ao dicionário, Desligar esta regra) e o mesmo "Revisar enquanto escrevo" do manuscrito. Embaixo do campo, uma barra com o botão Revisar, a contagem de sugestões (clicar leva à próxima) e o idioma: o app dá um palpite pelo texto (português, inglês ou italiano) e dá para trocar ali. O que não é erro fica numa lista só das quests e dos fragmentos, separada da dos livros (migração 9 da biblioteca). O fragmento Palavra fica sem corretor, porque guarda justamente palavras raras. O que se guarda continua texto puro. Junto: na janela "O que não é erro", o foco começa no Fechar, como era para ser |
| AJ26 | A sinopse do livro (item 23): em Editar informações, um campo por idioma marcado (num livro de um idioma, um campo só), sempre opcional; só muda ao Salvar, e Cancelar desfaz. Não aparece no Novo livro. Desmarcar um idioma esconde o campo sem apagar o texto: se o idioma voltar, a sinopse volta. Tem o Corretor (AJ25), no idioma de cada campo e com o dicionário do livro. Aparece na Visão geral, embaixo do título, só quando há uma; com mais de uma, os botões dos idiomas trocam o texto. Na cópia para ler e no backup, um arquivo por idioma escrito (Sinopse (PT).txt); fica fora do PDF, como ela escolheu. Texto simples, guardado no livro (migração 023, tabela book_synopsis) |
| AJ27 | O Progresso da Visão geral, que dizia sempre "Ainda não há capítulos." (texto fixo do começo do app): uma linha por capítulo, com o nome, uma barra e as palavras. O mais longo enche a barra, e os outros são comparados com ele. Clicar abre o capítulo. Acima de 8 capítulos, "Mostrar os 18 capítulos". Num livro com mais de um idioma, diz de qual são as palavras (o escolhido no Manuscrito). O estado de cada capítulo do design (rascunho, revisão, final) não existe no app |
| AJ28 | Várias inspirações na quest: um campo para cada uma, com "+ Mais uma inspiração" e × para tirar; o campo cresce, e um link comprido aparece inteiro. Enter continua salvando a quest; Shift+Enter ou colar várias linhas abre outro campo. Na folha da quest, na cópia para ler, no Markdown e no Brainstorm do livro novo vão todas. Guardadas no mesmo lugar de antes, uma por linha (sem migração): as quests antigas ficam como estão |
| AJ29 | Os links das inspirações abrem com um clique, na folha da quest: no navegador dela, fora do Inkbound, que continua sem acessar a internet. Só sites (http e https, ou www.); arquivos, programas e endereços com usuário e senha ficam como texto, e o processo principal confere de novo antes de abrir. O endereço aparece inteiro, como ela escreveu. Se não abrir, um aviso |
| AJ30 | Imagens em WebP, GIF e BMP nas Ilustrações e no retrato dos personagens. A janela deixava escolher esses tipos, mas o app só sabia guardar PNG e JPEG, e dava "Não foi possível ler essa imagem." Agora eles viram PNG antes de guardar, como já era na capa (AJ24): a leitura do arquivo é uma só para os três lugares (lib/image-file.ts). O tipo vem do conteúdo do arquivo, não do nome: uma imagem WebP baixada como "foto.jpg" também entra. De um GIF animado fica só o primeiro quadro |
| AJ31 | As semanas de antes na constelação do Início (item 8): duas setas no canto, uma volta e a outra avança uma semana, até a primeira em que houve escrita; o título diz os dias ("2 A 8 DE DEZEMBRO, EM ESTRELAS"). Os dias de antes de 2026-12-08 vêm do histórico de versões dos livros (também os arquivados) e do texto atual de cada cena. É uma leitura: nada é gravado, sem migração. Pode faltar um dia, porque o histórico não guarda todos os salvamentos (o primeiro de um texto, por exemplo) |
| AJ32 | Notas do livro: clicar num cartão abre a nota sozinha, numa folha grande por cima da tela, para ler e escrever (antes o campo era o próprio cartão, apertado). Abre mostrando o começo, com o cursor no fim; salva sozinha; Esc, × ou clicar fora fecha. No mural, o cartão mostra até 9 linhas (com "…"), e os cartões ficam em colunas sem buracos, como no Commonplace (até 4) |
| AJ33 | Quest do Stories Board: Enter só quebra a linha da ideia, e Ctrl+Enter salva (antes o Enter salvava a quest pela metade). Na inspiração, Enter abre outro campo. O pergaminho de quest nova ficou largo como o de editar, e a ideia começa com dez linhas |
| AJ34 | Commonplace: Enter só quebra a linha, e Ctrl+Enter guarda, no campo do topo e na edição. O campo do topo abre com umas seis linhas e cresce até metade da janela. Editar um fragmento abre uma folha grande por cima da tela, em vez do campo apertado no cartão; Esc ou Cancelar descarta, e clicar fora não fecha |
| AJ35 | A linha do "← Stories Board" e do "← Voltar ao mural" fica presa no alto quando a quest ou o fragmento é comprido e a tela rola |
| AJ36 | A linha que separa ideias (AJ21) também nas notas, na ideia da quest e nos fragmentos: cinco hífens sozinhos numa linha viram uma fileira de traços (são textos sem formatação), e o cursor desce. Ctrl+Z devolve os hífens; Backspace no fim da fileira apaga ela inteira. Nos cartões e na leitura ela aparece como um fio de ponta a ponta; nos resumos (Início, busca rápida, nome da quest) ela some; quando a quest vira livro, ou o fragmento entra no texto pela gaveta, vira a linha do editor. Sem migração |
| AJ37 | Os enfeites da capa, revistos por ela em provadores (2026-12-26), e a aba Capa. Entram 16 desenhos (Garrafa com notas, Melodia, Lanterna, oito coroas e tiaras, Coração de ramos, dois Pingentes, Gota com raízes e Bússola), as molduras Art déco (sem sol nem triângulos), Brilhos (só as quatro estrelas), Medalhão (de contas), Mandalas (um quarto de mandala em cada canto), Guirlanda (com desenho, inteira, abraçando a capa; sem desenho, meia guirlanda embaixo do título), Dálias e Mar, e os enfeites Arabesco (em cima e embaixo) e Guirlanda (embaixo). Saem da lista a Pena, a Chave, o Sol nascendo, as Folhas e as versões antigas da Art déco, dos Brilhos e do Medalhão; nenhum livro muda: o que já usa um deles continua igual, e só nele a opção ainda aparece. As Dálias ocupam a capa e o Mar, o pé dela: os enfeites que não cabem somem, com aviso, e voltam ao trocar de moldura. Os desenhos novos são arquivos SVG (components/cover-art), recoloridos em coverPieces.ts. Editar informações e Novo livro ganham as abas Sobre o livro e Capa (o livro grande à esquerda, com a cor; as miniaturas maiores à direita; a imagem de capa embaixo); o Salvar vale para as duas. Título de tamanho médio em três linhas não sai mais cortado: a letra diminui |
| AJ38 | A estante Em destaque, a primeira de Meus livros, para os livros em que ela está trabalhando: botão direito no livro, "Mover para a estante", Em destaque (com Desfazer). Só aparece quando tem livros. No Início, os em destaque vêm primeiro em Suas estantes. Guardado no livro (migração 024) |
| AJ39 | Temas no Brainstorm, que continua uma página só: "Tema" na barra (Ctrl+T) faz da linha o título de um tema (títulos colados do Word também viram temas). Um índice ao lado, tirado do próprio texto, lista os temas e, dentro deles, as partes separadas pela linha dos cinco hífens, pelas primeiras palavras; clicar leva até lá, e o que está no alto da folha fica marcado. Pelo "⋯" ou botão direito: ver só este tema (o resto fica escondido e protegido: nenhuma tecla o altera), dar um título a uma parte e mover; arrastar também muda a ordem, e o texto vai junto (Ctrl+Z desfaz). Procurar no texto (Ctrl+F; Enter e Shift+Enter andam pelos resultados), sem diferenciar maiúsculas nem acentos. No Brainstorm ao lado do manuscrito, "Índice" abre a lista e a busca. No Markdown do backup, o tema é "## Título"; levado para o manuscrito, vira um parágrafo |
| AJ40 | O Corretor nas Notas do livro: na nota aberta, os mesmos sublinhados e o mesmo quadrinho, com o dicionário do livro (os nomes dos personagens e dos lugares não são marcados). A barra fica no alto da folha, ao lado da data. O idioma é um palpite pelo texto, e dá para trocar. O dicionário de um livro passou a aceitar palavras nos três idiomas do app, para uma nota em português num livro só em inglês. Sem migração |
| AJ41 | O fragmento abre grande no Commonplace: clicar num papel do mural (ou Enter) abre o fragmento numa folha por cima da tela, com letra um pouco maior, a posição ("3 de 12 · tudo"), anterior, "Outro" (sorteado) e próximo, respeitando o filtro. Guardar como quest, Editar e Excluir ficam nela, e não mais no papel. ← e → passam de fragmento; Esc, ×, Alt+← ou clicar fora fecha, e o mural mostra o último visto. A aba Leitura saiu, e o fragmento do Início e o da estante abrem nessa folha. Sem migração |
| AJ42 | O Commonplace novo (design "Páginas claras", aprovado em 2026-12-28, com o campo no topo, os cartões, as plantas e o gato pedidos por ela). **Tags** no lugar do filtro por tipo: um fragmento tem nenhuma, uma ou várias; começam Inspiração, Poemas, Orientações, Bastidores e Referências, e ela cria outras em "+ Nova tag" (no campo do topo e na edição). A lista ao lado mostra quantos há em cada uma, "Tudo" e "Sem tag"; no menu de uma tag (botão direito ou "…"): Renomear, Juntar com outra e Excluir (com Desfazer; os fragmentos ficam). "Diálogos" e "dialogos" são a mesma tag. **Título** opcional. **Busca** no título, no texto, na fonte, no significado e nas tags; o nome de um tipo ("citações") acha todos dele. Os cartões mostram o texto inteiro, cada um com o seu jeito (palavra grande, poema em itálico, frase curta maior). O fragmento aberto e a edição ganham título e tags, com letra menor. Tema escuro com cores próprias. A cópia legível do backup leva título e tags. Migração 10 da biblioteca (só acrescenta) |

| AJ43 | A Guild: a lista de nomes para os personagens, numa tela própria com botão no trilho (design "A mesa de registro", aprovado em 2026-12-28). Cada nome tem variações ("Zain / Zayn"), observação e uma ou várias **origens**, cada uma com significado e link do dicionário (abre no navegador dela). O campo do topo guarda um nome; **Colar uma lista** lê um nome por linha, mostra tudo antes e deixa desmarcar. Um nome repetido não duplica: o que é novo se junta ao que já existe. A lista tem uma folha por origem, com a **bandeira** do país (todas, do pacote flag-icons, licença MIT, dentro do app) ou um símbolo para o que não é um país só; clicar na bandeira troca. No alto da folha a bandeira é redonda, numa flâmula com louros; clicar nela também troca a **cor do pano** (marfim, vinho, ameixa, petróleo ou azul-noite), de uma folha ou de todas (com Desfazer); na carteirinha, na escolha da bandeira e na ficha do personagem, um medalhão. Busca no nome e no significado; filtros Não usados, Já usados e por origem; Sortear um nome (dos não usados). **Já usado** não fica guardado: é calculado pelos nomes e apelidos dos personagens de todos os livros. A carteirinha mostra tudo e tem "Criar personagem…" (escolhe o livro e abre a ficha com o nome), Editar e Excluir (com Desfazer). Na ficha do personagem, "Escolher um nome da Guild…". Tema escuro com cores próprias. A cópia legível do backup leva os nomes. Migrações 11 e 12 da biblioteca (só acrescentam) |
| AJ44 | Uma escala só para letras, cantos e títulos (28/12/2026). Eram 33 tamanhos de letra e 22 cantos soltos; agora são 12 e 5, no `tokens.css` (`--text-*`, `--title-*`, `--radius-*`). Títulos: 48 px nas telas com paisagem (Início e Commonplace), 40 px nas da biblioteca e no nome do livro, do personagem ou do lugar, 32 px nas de dentro do livro, 28 px nas janelas, 24 px nos painéis. Fora da escala, por serem desenho: capas, título da Guild, monograma, retrato, lacre, carimbo e moldura do quadro. O teste `src/main/style-scale.test.ts` não deixa voltar número solto. A barra do manuscrito passou a caber na janela estreita |
O MVP ficou completo em 2026-10-06.

## Depois do MVP (nesta ordem)

1. ~~Cópia em Markdown junto do backup~~ (concluído)
2. ~~Lixeira do livro: tela para ver e restaurar partes, capítulos e cenas excluídos~~ (concluído)
3. ~~Histórico de versões~~ (concluído, com a comparação entre versões)
4. ~~Bloco novo: Commonplace, Story Seeds e Brainstorm~~ (concluído; detalhado abaixo)
5. ~~Comentários~~ (concluído: CM1 no manuscrito e CM2 a tela "Comentários" do livro)
6. ~~Personagens, linha do tempo, lugares e notas~~ (concluído; detalhado abaixo)
7. ~~Referências~~ (concluído; detalhado abaixo)
8. ~~O resto do design~~ (concluído; detalhado abaixo)
9. ~~Corretor gramatical~~ (concluído; detalhado abaixo)
10. ~~Cópia legível no backup~~ (concluído; detalhado abaixo)
11. ~~Nome novo do quadro: Stories Board~~ (concluído; o estilo "Fragmented" não chegou a existir no código, nada a tirar)
12. ~~Visual novo do design de dezembro~~ (concluído; detalhado abaixo)
13. Ajustes do uso (dezembro): o que a Camila notou ao usar a versão com o visual novo (detalhado abaixo)

O bloco novo vem depois do histórico de versões porque, quando houver texto de verdade no
editor, o histórico é o que protege a escrita. Pelo mesmo motivo, a lixeira vem logo no começo.

Do lado a lado, ficaram para depois: "Alinhar parágrafos" (o parágrafo 3 de um idioma na mesma
altura do parágrafo 3 do outro) e recolher a sidebar para ganhar espaço. Entram com "O resto do design".

Fora por enquanto: "Mover para…" (levar um capítulo para dentro de uma parte, ou uma cena para
outro capítulo). O livro deve ter só capítulos, e "Mover para cima/baixo" já reordena.
Ela confirmou em 2026-12-24 que não é necessário.

---

## Visual novo (design de dezembro)

Decidido com a Camila em 2026-12-08 (HANDOFF.md, "Visual direction (December 2026)"). O claro é
o tema principal; o escuro continua opcional. Creme com tinta azul-marinho; dourado = vivo,
escolhido, ativo; prata = arquivado. Céu, selos e ornamentos só nas telas de navegação (Início,
Estantes, Stories Board, Commonplace, páginas do livro), nunca na área de escrita: o manuscrito
só ganha um losango dourado embaixo do título de cada capítulo. Nada muda no comportamento além
do que está na tabela.

| Etapa | O que entra |
|---|---|
| V1 | Cores e detalhes no app inteiro: os tokens do HANDOFF (claro e escuro), dourado e prata, textura de papel nos fundos claros, fio dourado embaixo da barra de título, botão principal azul-marinho com anel dourado, marcador dourado no item ativo da navegação, rótulos em maiúsculas dourados, borda dourada fina nos cartões creme; cores de destaque azul-marinho (nova padrão), terracota, verde-petróleo e violeta (quem tinha outra fica com a mais parecida); losango dourado embaixo do título do capítulo |
| V2 | Livros desenhados em SVG (capa, bloco de páginas, contracapa e fita, com as distâncias fixas do HANDOFF) nas cores de "mundo" do design |
| V3 | Trilho azul de 84px nas telas de navegação (Início, Estantes, Stories Board, Commonplace, Novo livro · Backup, Configurações); Backup e Configurações viram telas próprias, só com o que já existe; as telas do livro mantêm a sidebar de 256px, com um link "Início" no topo |
| V4 | Estantes em Meus livros: Em andamento, Concluídos (selo dourado "FIM") e Arquivados (prateleira de prata); a estante fica guardada no arquivo de cada livro (migração nova, vai junto no backup); todos começam em "Em andamento"; mudar pelo menu do livro (botão direito) |
| V5 | Stories Board com o visual novo: veludo azul com moldura dourada, avisos pregados (alfinete, fita, clipe), selo de cera pela cor do tamanho, caderno da quest escolhida; número da quest ("Nº 07") guardado em cada uma |
| V6 | Início, a tela que abre o app: céu em aquarela, a semana como constelação (dias em que escreveu, contando a partir de agora), "Continuar escrevendo" (livro, cena e frase onde parou), a estante, a quest do dia e um fragmento do Commonplace |

Ordem: ~~V1~~ → ~~V2~~ → ~~V3~~ → ~~V4~~ → ~~V5~~ → ~~V6~~.

Decisões:

- "Ornaments.dc.html" é um kit de enfeites usado nas outras telas, não uma tela do app.
- Nada a baixar: Literata e Hanken Grotesk já estão no app.
- Continua fora (decidido em 2026-10-04 e confirmado em 2026-12-08): abas de estado das quests
  (On the board / Taken / Written / Released) e juntar quests arrastando uma sobre a outra.
- Arrastar um livro de uma estante para outra: ela decidiu que não é necessário (2026-12-24).
- Cores de destaque antigas: Verde (a padrão antiga) e Azul viram Azul-marinho, Ocre vira
  Terracota (decidido em 2026-12-08).
- Livros (decidido em 2026-12-08): ficam as 5 cores de capa (Argila, Verde biblioteca, Azul noite,
  Ocre, Papel), sem mudar os dados; todas usam a "capa dourada" do NewBook. Argila, Verde e Azul
  noite seguem as cores de "mundo" do design; Ocre e Papel têm cores derivadas. As capas de
  arquivado (prata) e de concluído (selo "FIM") entram no V4.
- Trilho (decidido em 2026-12-08): o botão Início (no trilho) e o link Início (na sidebar do
  livro) só entram no V6, junto com a tela Início; os humores do Commonplace, que ficavam na
  sidebar da biblioteca, viram etiquetas no topo do mural; Backup e Configurações são telas com o
  trilho, sem a barra "Configurações" do design (hoje só existem Aparência, Corretor e Backup).
- Estantes (decidido em 2026-12-08): os arquivados ficam todos iguais, em couro com prata, como
  no design; Concluídos e Arquivados só aparecem quando têm livros; o menu do livro tem só "Abrir"
  e "Mover para a estante" (sem o "Mudar capa…" do design: a cor da capa continua em Editar
  informações).
- Stories Board (decidido em 2026-12-08): os avisos ficam numa grade levemente torta, na ordem do
  pull (sem lugar livre no quadro); o pull aparece no aviso e os humores só no caderno; a ideia
  ganha o limite de 1.500 letras com contador (uma ideia antiga mais longa não é cortada: o
  contador avisa e o salvar espera encurtar) — desfeito em 2026-12-12 (AJ2): a ideia não tem
  limite nem contador; o número de cada quest fica guardado nela.
- Início (decidido em 2026-12-08): "Continuar" vai para o fim da última cena editada (sem dado
  novo: vale o texto salvo por último); a constelação mostra os últimos 7 dias e conta o texto de
  livro e o de conto de quest (começa vazia, dado novo no banco da biblioteca); a quest do dia é
  sorteada só entre as que não foram pegas e abre o quadro nela; a estante mostra só Em andamento;
  a saudação é neutra ("De volta às suas histórias"); de noite no tema escuro.

---

## Ajustes do uso (dezembro)

Anotados pela Camila em 2026-12-08, ao usar a versão real com o visual novo (V1–V6). Ainda sem
plano: cada um traz as decisões dele antes do código.

1. ~~O app abre mais de uma vez quando ela clica várias vezes no ícone.~~ O código já pede a trava de
   "uma instância só" (main/index.ts), mas na prática não segurou: descobrir por quê. Duas janelas
   podem gravar uma por cima da outra no mesmo livro. Investigado em 2026-12-13 (AJ1 no
   Concluído): não deu para repetir duas janelas (a trava segurou com 5 cliques em 0,16 s e com o
   app ocupado), mas apareceu um defeito vizinho, já corrigido, e as aberturas passaram a ser
   anotadas. Fechado em 2026-12-24: ela disse que não acontece mais. O registro das aberturas
   (aberturas.log) continua.
2. ~~A ideia da quest não pode ter limite de letras: tirar o limite de 1.500 do V5 (hoje ele impede
   salvar a quest dela de 1.918 letras).~~ Feito em 2026-12-12 (AJ2 no Concluído): saíram o limite
   e o contador.
3. ~~Clicar numa quest deve abrir a quest numa tela própria, fácil de ler, e não no caderno ao lado.~~
   Decidido com ela em 2026-12-14: tela só da quest (folha larga, letra grande; "← Stories
   Board"; ← e → passam de quest; Esc volta; Editar abre o pergaminho na própria tela; Excluir
   volta ao quadro com Desfazer; o sorteio balança o aviso e depois abre; a quest do dia no
   Início abre direto). Junto, a pedido dela: avisos com a mesma altura e o quadro em páginas
   que cabem na janela, sem rolar ("‹ Página 1 de 4 ›", Page Up/Page Down), porque o quadro
   infinito "parece não ter fim". Feito em duas etapas, as duas em 2026-12-16: a tela da quest
   (AJ3a no Concluído) e os avisos e as páginas (AJ3b). A altura ela escolheu vendo as duas
   opções na tela dela: com título, até 2 linhas de título e 3 de ideia; sem título, até 5 de
   ideia (com 2 + 6 linhas só cabia uma fileira; assim cabem duas, 10 avisos por página).
4. ~~Pull e Humores: ela acha que não precisa. Decidir se saem das quests (e como o quadro passa a
   ser ordenado sem o pull) e se os humores saem também dos fragmentos do Commonplace.~~ Feito em
   2026-12-14 (AJ4 no Concluído): saem os dois, também do Commonplace; o quadro segue o número.
5. ~~Autor: o app é só dela, então o nome é um só para todos os livros, configurado em
   Configurações; sai o campo Autor do Novo livro e do Editar informações. Junto: o campo Título do
   Novo livro fica alto demais (BookForm.module.css, .field com flex 1 1 200px numa coluna).~~
   Feito em 2026-12-18 (AJ5 no Concluído). Decidido com ela: o campo das Configurações começa
   vazio; o nome que cada livro tinha fica guardado no arquivo dele, sem ser lido.
6. ~~Corretor também no Stories Board (ideia e conto) e no Commonplace (fragmentos).~~ Feito em
   2026-12-23 (AJ25 no Concluído). O conto saiu do app no 20, então ficou só a ideia.
7. ~~A barra de rolagem cinza do Windows (com setas) aparece na sidebar do livro e destoa: trocar por
   uma barra fina no estilo do app.~~ Resolvido junto com o 16 (AJ16): a barra nova vale em todas
   as áreas que rolam, também na sidebar do livro.
8. ~~A constelação do Início só conta a partir da atualização (decidido no V6). Dá para preencher os
   dias passados com o histórico de versões (as fotografias de hora em hora guardam quando o texto
   foi salvo): só se ela quiser.~~ Pedido por ela e feito em 2026-12-24 (AJ31 no Concluído). Como
   a constelação só mostrava os últimos 7 dias, vieram junto as setas para as semanas de antes.
9. ~~Desenho novo: o arco em cima da capa dos livros fica estranho (pensar outro, talvez com a opção
   de escolher os enfeites da capa) e as nuvens do Início também (pensar outro desenho). Trazer
   opções desenhadas para ela escolher.~~ As nuvens já foram (18, AJ18). Sobre as capas, ela pediu em
   2026-12-18: (a) vários tipos de enfeite para personalizar a capa (escolher, livro por livro, o
   que vai nela) e (b) poder subir uma imagem como capa e outra como contracapa. A imagem vai ser
   rara: ela só sobe a capa quando o livro está quase pronto. Hoje só existem as 5 cores, e a frase
   do Novo livro ("Sem imagem, uma capa tipográfica é criada…") promete a imagem que ainda não
   existe. Antes do código: mostrar os enfeites desenhados para ela escolher quais entram, e
   decidir onde a imagem aparece (estante, Visão geral, PDF), como ela cabe no formato do livro e
   onde se vê a contracapa.
   Escolhido com ela em 2026-12-20, em dois provadores e com prints de referência ("o intuito não
   é montar a capa, e sim ter alguns elementos"). DESENHO, um por livro: Lírios, Estrela-guia,
   Chuva (fios de contas), Chuva de estrelas, Constelação, Planeta, Lua e estrelas, Sol, Pena,
   Chave ou nenhum. MOLDURA: Dupla, Simples, Cantoneiras, Dupla com losangos, Rendada, Art déco,
   Celeste, Brilhos, Medalhão ou nenhuma. EM CIMA: Ramo de louro, Losango e filetes, Sol nascendo
   ou nada. EMBAIXO: Estrela, Três estrelas, Folhas ou nada. O arco sai. Ficaram de fora o
   dragão, a rosa, a borboleta, a lua pequena de cima e a pena pequena de baixo. A combinação
   preferida dela: constelação, moldura simples, ramo de louro em cima e estrela embaixo, no
   Verde biblioteca. Imagem: valem as recomendações (aparece onde a capa aparece e no PDF, com a
   capa na primeira página e a contracapa na última; preenche a capa e corta as sobras, na
   proporção 2:3; sem título nem enfeites por cima; a contracapa se vê na Visão geral, virando o
   livro).
   Em 2026-12-21 ela confirmou: a imagem da capa já vem com o título, e a contracapa só existe
   quando ela sobe a imagem dela (antes disso, não há o que virar nem página no fim do PDF). O
   dragão e a rosa saíram porque o desenho não agradou ("o dragão parecia uma mariposa"); foram
   redesenhados (dragão de lado, voando; rosa com pétalas em volta de um miolo em espiral), mas
   ela decidiu que nenhum dos dois entra ("pode esquecer"). A moldura Celeste também saiu. Os
   livros que já existem e os novos começam com a combinação preferida dela (a cor de cada um
   fica). Os enfeites foram feitos em 2026-12-21 (AJ22 no Concluído), e a imagem de capa e
   contracapa no mesmo dia (AJ24, com a migração 022): o item está concluído.
10. ~~No manuscrito, a barra de cima (idiomas, Brainstorm, Commonplace, Personagens, Alinhar
    parágrafos) e a barra de formatação rolam junto com o texto: no fim de um capítulo longo é
    preciso subir tudo para usá-las. Devem ficar fixas no alto; no Lado a lado, também os títulos
    das colunas (idioma, sugestões, palavras, Salvo).~~ Anotado em 2026-12-09; feito em 2026-12-14
    (AJ10 no Concluído). Decidido com ela: vale também no modo foco e no Brainstorm em tela
    cheia; o aviso "Duas versões independentes…" do Lado a lado continua rolando.
11. ~~URGENTE para ela: o travessão. Dois hífens seguidos ("--") viram "—" enquanto ela escreve,
    como no design de dezembro (Configurações › Editor), e Ctrl+Z desfaz a troca.~~ Feito em
    2026-12-12 (AJ11 no Concluído). Decidido com ela: vale em todos os textos (por enquanto sem
    chave para desligar; se fizer falta, entra em Configurações). Muda a decisão antiga de que
    nada muda sozinho no texto só para o travessão: as regras de digitação do TipTap continuam
    desligadas (a troca é uma extensão própria, manuscript/em-dash-extension.ts; nos campos
    simples, lib/em-dash.ts).
12. ~~URGENTE: o app fica lento até parecer travado no Lado a lado com "Alinhar parágrafos".~~
    Corrigido em 2026-12-09 (AJ12 no Concluído). Defeito do D4: a cada alinhamento o SplitView
    voltava a observar todos os parágrafos (ResizeObserver), e observar de novo sempre avisa o
    tamanho inicial, que pedia outro alinhamento: um ciclo a cada quadro, para sempre.
13. ~~Lembrete de backup no Início: hoje o app não avisa quando faz tempo que não tem backup (o
    backup vai para o HD externo, que fica desligado).~~ Feito em 2026-12-13 (AJ13 no Concluído).
    Decidido com ela: aparece com o último backup de 7 dias ou mais e texto salvo depois dele (sem
    backup nenhum, sempre); o backup é feito no próprio cartão, sem ir para a tela Backup; "Agora
    não" esconde até o dia seguinte.
14. ~~O quadro, depois de usar a versão com as páginas: a etiqueta dourada mostra a data em que a
    quest foi pregada, no lugar do número; as quests vêm embaralhadas a cada visita; a letra da
    tela da quest é grande demais.~~ Anotado e feito em 2026-12-17 (AJ14 no Concluído). Decidido
    com ela: "12 dez." no aviso (o ano só se não for o atual), "Quest de 12 de dezembro" na tela
    da quest; a ordem fica parada enquanto ela está no quadro, na quest ou no conto, e uma quest
    pregada agora entra na frente; a tela da quest com letra de leitura normal.
15. ~~Inspiração: um campo opcional na quest para o que deu a ideia (muitas vezes a música que ela
    estava ouvindo). Os fragmentos ficam. Junto: o pull sai também do banco (ela pediu para
    excluir das quests antigas).~~ Anotado e feito em 2026-12-17 (AJ15 no Concluído). Os humores
    continuam guardados (ela não falou deles).
16. ~~Barras de rolagem: a barra padrão do Windows (no pergaminho de "Nova quest", por exemplo)
    não combina com o app. Uma barra fina, no estilo do app, para todas as áreas que rolam.~~
    Anotado e feito em 2026-12-17 (AJ16 no Concluído).
17. ~~Commonplace: no mural, os cartões curtos deixam um buraco embaixo (a grade em linhas tem a
    altura do mais alto de cada linha). Mural em colunas, sem buracos: cada cartão entra na
    coluna mais curta, e um cartão que cresce só empurra os de baixo na coluna dele.~~ Anotado e
    feito em 2026-12-17 (AJ17 no Concluído).
18. ~~As nuvens do Início: os arcos azuis não seguem as nuvens (parecem soltos) e as nuvens
    esticam em janelas largas. Ela escolheu nuvens em camadas, sem linhas (a opção A), com algum
    detalhe dourado.~~ Anotado e feito em 2026-12-17 (AJ18 no Concluído). Dos três dourados
    (camada de luz, borda de luz, pó de ouro), ela escolheu o pó de ouro.
19. ~~Brainstorm: escrevendo, às vezes o cursor vai para a linha de baixo e, na letra seguinte,
    volta para a de cima.~~ Anotado e feito em 2026-12-18 (AJ19 no Concluído). Acontece escrevendo
    no meio de um parágrafo, quando um espaço cai bem no fim da linha: o Chromium desenha o
    cursor no começo da linha de baixo (é do navegador: uma caixa editável comum faz igual).
    Vale para todos os editores, não só o Brainstorm.
20. ~~"Pegue essa quest" abre uma tela de conto, mas tudo o que ela escreve vira livro, mesmo do
    tamanho de um conto ou de um poema: pegar a quest deve criar o livro direto.~~ Anotado e feito
    em 2026-12-18 (AJ20 no Concluído). Decidido com ela: o livro abre no Brainstorm (com a ideia,
    a inspiração e os fragmentos) e começa em Português (muda em Editar informações); pergunta
    antes, porque não tem Desfazer. Muda as decisões do S4 e do S5: a tela do conto saiu.
21. ~~Uma linha completa quando ela digita "-----" (5 hífens), para separar partes do texto.~~
    Anotado em 2026-12-18 e feito no mesmo dia (AJ21 no Concluído). Decidido com ela: é só um
    atalho para as próximas vezes (ela separa ideias com riscos feitos à mão); os riscos que já
    estão nos textos ficam como estão. Vale só com os hífens sozinhos na linha; no meio de uma
    frase, continuam travessões.
22. ~~Italiano como idioma do livro~~ (pedido em 2026-12-21; o japonês saiu da lista). Ela vai escrever nos dois no
    futuro, ainda sem domínio completo, então só em alguns livros. Hoje o livro só pode ser em
    Português e English (LANGUAGES em shared/book.ts). O que muda com eles: os nomes de Parte,
    Capítulo e Cena em cada idioma (em japonês o número vem no meio, como em 第1章); a contagem
    (o japonês não separa as palavras com espaço, então contar palavras não serve: o normal lá é
    contar caracteres); a letra (a Literata não tem os caracteres japoneses: no app, cai na fonte
    do Windows, como a Yu Mincho; o PDF precisa de uma fonte japonesa embutida); o Corretor (o
    LanguageTool instalado tem o italiano, mas não tem o japonês); e o teclado japonês (IME), que
    as regras de digitação já respeitam, mas que precisa ser testado. Decidido com ela: "o livro
    pode ter quantos idiomas eu souber", mas por enquanto entra só o italiano; o japonês fica de
    lado (as perguntas dele, contagem por caracteres e texto na horizontal ou na vertical, ficam
    para quando ele voltar). O italiano foi feito no mesmo dia (AJ23 no Concluído). O japonês
    saiu da lista em 2026-12-24, a pedido dela; as notas acima ficam para o caso de ela mudar de ideia.
23. ~~Sinopse dos livros~~. Pedida em 2026-12-23. Decisões dela: escreve em Editar informações, uma por
    idioma, e sai só na cópia para ler (não no PDF). Feita em 2026-12-24 (AJ26).

Os 23 itens estão fechados (2026-12-24). Ela também decidiu que não são necessários: o Corretor nos
fragmentos do tipo Palavra, arrastar um livro de uma estante para outra e "Mover para…" (um capítulo
para dentro de uma parte, uma cena para outro capítulo).

## Cópia legível no backup

Decidido com a Camila em 2026-12-08 (rodada de dezembro do design, "Backup — readable copy"):
se um dia o Inkbound quebrar ou não abrir, ela ainda lê todos os livros pela pasta do backup,
com programas comuns (Bloco de Notas, leitor de PDF).

Decisões dela (2026-12-08):
- O PDF é feito no próprio computador com o pdfkit (aberto, MIT), com a fonte Literata embutida.
  O unpdf (aberto, MIT, feito sobre o pdf.js) entra só nos testes, para ler o texto do PDF
  de volta. Eu baixo, pedindo autorização antes de cada download.
- O PDF sai em tamanho A5 (o de um livro); dá para trocar por A4 se ela pedir.
- "Salvar uma cópia para ler…" (decidido em 2026-12-08): a janela do Windows pergunta a pasta
  toda vez (começa na última usada, senão na do backup, senão em D:\Inkbound; nunca em
  Documentos, que fica no OneDrive) e cria lá dentro "Inkbound para ler <data>" (todos) ou
  "<livro> <data>" (um livro); o mesmo conteúdo da pasta "Para ler", sem o LEIA PRIMEIRO; aviso
  com "Abrir a pasta". Recusa a pasta dos livros e o OneDrive (como o backup).
- Nomes em português: `LEIA PRIMEIRO.txt`, `Para ler\`, `Dados do Inkbound\`, `(PT)` e `(EN)`.
- O Markdown continua no backup, como hoje.
- A cópia legível sai em todo backup (sem chave para desligar). Comentários e Word ficam de fora.

Cada backup:

```
Inkbound 2026-12-08 14h30\
  LEIA PRIMEIRO.txt     ← o que é cada pasta, como ler sem o Inkbound, como restaurar, o formato dos dados
  backup.json
  Para ler\
    O Último Dragão\
      O Último Dragão (PT).txt e .pdf
      O Último Dragão (EN).txt e .pdf
      Notas, personagens e linha do tempo.txt   (também os lugares e o Brainstorm)
      Ilustrações\
    Stories Board e Commonplace.txt
  Dados do Inkbound\    ← o que antes se chamava "Livros": é o que se usa para restaurar
  Markdown\             ← como antes
```

Os .txt são UTF-8 com BOM e quebras de linha do Windows (abrem certo no Bloco de Notas), com
os títulos dos capítulos em linhas simples e sem itálico.

Código das etapas: **CL** (o L já é de Lugares).

| Etapa | O que faz |
|---|---|
| CL1 | A pasta nova do backup e os .txt: LEIA PRIMEIRO (com o formato dos dados explicado), "Para ler" com um .txt por idioma, notas/personagens/linha do tempo, ilustrações, Stories Board e Commonplace; "Livros" vira "Dados do Inkbound"; testes que fazem um backup, abrem a pasta e comparam o texto com o manuscrito |
| CL2 | O PDF de cada idioma, como um livro: folha de rosto, capítulos, negrito e itálico, ilustrações no lugar; feito no próprio computador (pdfkit); testes leem o texto do PDF de volta |
| CL3 | "Salvar uma cópia para ler…": no cartão do backup (todos os livros) e na Visão geral (só aquele livro), com o mesmo exportador do backup |

Ordem: ~~CL1~~ → ~~CL2~~ → ~~CL3~~.

---

## Corretor gramatical

Decidido com a Camila em 2026-12-02: ela precisa de gramática, não só de ortografia, nos dois
idiomas (não é fluente em inglês, e em português também escapa erro). Os erros propositais
existem, mas são poucos: basta ignorá-los.

Como funciona: a LanguageTool (aberta, LGPL), rodando no próprio computador. Ela corrige
ortografia e gramática em português e inglês (concordância, crase, vírgula, preposição,
palavras confundidas). Nada sai do computador: o app conversa com ela por uma porta que só
o próprio computador enxerga (127.0.0.1). No inglês, ela sabe que a língua materna é o
português e avisa dos falsos cognatos ("pretend", "actually"...).

Decisões dela (2026-12-02):
- Instalação: o Java (Temurin, do Adoptium) e a LanguageTool ficam em D:\Inkbound\Corretor,
  fora do app (uns 300 MB). Eu baixo, pedindo autorização antes de cada download.
- Revisa enquanto ela escreve: o parágrafo, um pouco depois de parar de digitar. Dá para
  desligar isso (tem dias em que ela não quer); a escolha fica lembrada.
- Botão "Revisar tudo": revisa o texto aberto (o capítulo ou a cena da tela) na hora, mesmo
  com a revisão enquanto escreve desligada.
- "Ignorar" fica lembrado no livro. Também há o "dicionário do livro" (palavras que não são
  erro) e "desligar esta regra" no livro.

Código das etapas: **G**.

| Etapa | O que faz |
|---|---|
| G1 | Instalação e ligação: a pasta do corretor; o main liga a LanguageTool só quando precisa (só em 127.0.0.1) e desliga ao fechar o app; o canal que manda um parágrafo e recebe os erros; o estado (pronto, ligando, não instalado) |
| G2 | No manuscrito: sublinhado ondulado (ortografia e gramática em cores diferentes) no idioma de cada texto, também no lado a lado; clicar mostra a explicação e as sugestões (clicar numa troca o texto, com Ctrl+Z); ligar e desligar a revisão enquanto escreve (lembrado); "Revisar tudo" revisa o texto aberto na hora |
| G3 | O que não é erro: "Ignorar" lembrado no livro; "Adicionar ao dicionário do livro"; os nomes de personagens, apelidos e lugares nunca são marcados; "Desligar esta regra"; uma lista para desfazer cada um |

Ordem: ~~G1~~ → ~~G2~~ → ~~G3~~. Corretor gramatical completo.

---

## O resto do design

Decidido com a Camila em 2026-12-01: o que sobrou das telas do design (e dos pendentes do
ROADMAP) que entra. Cada etapa traz as suas decisões pequenas antes de começar.

Código das etapas: **D**.

| Etapa | O que faz |
|---|---|
| D1 | Lixeira completa: a Lixeira do livro mostra também personagens, lugares, eventos e notas excluídos, para restaurar depois que o aviso com Desfazer some |
| D2 | Busca rápida (Ctrl+K, do design): um campo que pula para qualquer capítulo, personagem, lugar, evento ou nota digitando parte do nome |
| D3 | Modo foco (do design): só a folha, sem sidebar e barras; Esc sai |
| D4 | Lado a lado melhor: "Alinhar parágrafos" (o parágrafo 3 de um idioma na altura do 3 do outro) e recolher a sidebar num trilho fino |
| D5 | A palavra "Ano" da linha do tempo escolhida por livro ("Era", "Ciclo"...) |
| D6 | Cor de destaque escolhida (do design: verde, terracota, azul, ocre) |
| D7 | Imagem no retrato do personagem (no lugar do círculo com a inicial), copiada para a pasta do livro |
| D8a | Ilustrações (Illustrations.dc.html): item na sidebar; grade com as imagens (nome e lugar); "Adicionar ilustração" (janela do Windows; reduzida a 2400 px e guardada dentro do livro); painel com nome, jeito de mostrar (Página inteira, Centralizada, Com legenda), legenda por idioma, "Colocar depois de" (capítulo ou cena, ou o começo do livro) e prévia; arrastar para reordenar no mesmo lugar; excluir com Desfazer (e na Lixeira) |
| D8b | Ilustrações no manuscrito (no fim da cena ou capítulo escolhido, só para ver, com a legenda do idioma aberto) e "[Ilustração: nome]" no Markdown do backup |

Ordem: ~~D1~~ → ~~D2~~ → ~~D3~~ → ~~D4~~ → ~~D5~~ → ~~D6~~ → ~~D7~~ → ~~D8a~~ → ~~D8b~~ (proteção primeiro; as imagens no fim, porque
o retrato e as ilustrações usam a mesma base de copiar imagens para a pasta do livro).

Fica de fora: o corretor gramatical do design (precisaria de dicionário e regras de gramática
offline para os dois idiomas). Depois voltou, como etapa própria: ver "Corretor gramatical".

Decisões de 2026-12-01:
- Lixeira (D1): os comentários excluídos também entram; uma lista só, a mais recente primeiro, com filtros por tipo. Nada é apagado para sempre.
- Busca rápida (D2): nomes e também trechos do texto; só dentro de um livro.
- Modo foco (D3): botão e Ctrl+Shift+F, sem tela cheia do Windows; barrinha flutuante na seleção, como no design; só no manuscrito.
- Lado a lado (D4): o trilho tem botão em qualquer tela do livro e o lado a lado recolhe sozinho; "Alinhar parágrafos" começa ligado; as duas escolhas são lembradas.
- Palavra do ano (D5): escolhida na própria linha do tempo; a frase fica "Adicionar evento em Era 21" (serve para palavra masculina ou feminina).
- Cor de destaque (D6): escolhida numa seção "Aparência" no fim de Meus livros (o app não tem tela de ajustes), junto com Claro / Escuro; vale para o app inteiro.
- Retrato (D7): a imagem fica dentro do livro, reduzida (no máximo 512 px), e entra centralizada no círculo, sem recorte.
- Ilustrações (D8): dentro do livro, reduzidas (no máximo 2400 px); aparecem também no manuscrito, no lugar delas; a legenda é uma por idioma.

---

## Referências

Design: ManuscriptDark.dc.html (o painel "Reference"), Main.dc.html (o botão "Inserir
referência"), CommentsList.dc.html (a aba "References") e DesignSystem.dc.html (Ctrl+L).
Decisões da Camila em 2026-12-01.

Uma referência é um link dentro do texto: um trecho do manuscrito aponta para outro
capítulo ou cena do livro. Fica no texto de um idioma (como os comentários).

| Etapa | O que faz |
|---|---|
| R1 | Link no texto: selecionar um trecho e apertar Ctrl+L (ou o botão "Referência" na barra) abre uma busca de capítulos e cenas; o trecho fica sublinhado; clicar nele abre o painel "Referência" com o destino, a primeira frase de lá, "Ir ao trecho" (Alt+← volta), "Trocar o destino" e "Tirar o link"; também no lado a lado |
| R2 | A tela "Comentários" vira "Comentários e referências", com a aba Referências (todas as do idioma, por capítulo, com o trecho e o destino); o painel da referência mostra "Também referenciado de" |

Ordem: ~~R1~~ → ~~R2~~.

Decisões de 2026-12-01:
- O destino é um capítulo ou uma cena (não um trecho exato); "Ir ao trecho" abre o começo dele.
- As referências aparecem fora do texto na aba Referências da tela de Comentários e em "Também referenciado de".
- O tipo de comentário "Referência" do design NÃO entra: os comentários continuam com os 5 tipos.

---

## Personagens, linha do tempo, lugares e notas

Design: Characters.dc.html, Timeline.dc.html e Notes.dc.html (Lugares não tem tela no design).
Decisões da Camila em 2026-11-23.

Valem para todas as etapas: tudo é do livro e vale para os dois idiomas (não há versão em
português e em inglês, como no Brainstorm); tudo entra na cópia em Markdown do backup; excluir
tem sempre Desfazer.

Código das etapas: **P** = personagens, **T** = linha do tempo, **L** = lugares, **N** = notas.

| Etapa | O que faz |
|---|---|
| P1 | Lista e ficha de cada personagem: item "Personagens" na sidebar; lista com busca, dividida em Principais e Secundários; ficha com nome, papel, uma linha curta, informações básicas e notas, editada direto e salva sozinha |
| P2a | Relações ("Kael · irmão"), nas duas fichas, cada uma com o seu nome |
| P2b | Apelidos ("Também chamado de") e aparições no texto (primeira e última, faixa de capítulos, "aparece em 14 de 18 capítulos"), contadas pelo nome e pelos apelidos |
| P3a | Painel de personagens ao lado do manuscrito (botão "Personagens" na barra, um de cada vez com Brainstorm, Commonplace e lado a lado): lista com busca e a ficha resumida, só para consultar |
| P3b | Clicar no nome (ou apelido) de um personagem no texto mostra a ficha resumida dele no painel; com o painel aberto, os nomes ficam sublinhados de leve |
| T1a | Linha do tempo: item na sidebar; eventos em ordem de ano, com uma data mais precisa ("fim do outono") e notas; painel à direita para editar, salvo sozinho; excluir com Desfazer; Markdown no backup |
| T1b | Arrastar para mudar a ordem dentro do mesmo ano; o marco "A história começa" (um por livro, no ano escolhido) com "Abrir capítulo" |
| T2a | Eventos ligados a personagens e capítulos (no painel e no cartão); o capítulo ligado abre o capítulo |
| T2b | Abas "A história toda" e "Por personagem" (só os eventos de um personagem); "Linha do tempo da Luna →" na ficha |
| L1a | Lugares: item "Lugares" na sidebar (depois de Linha do tempo); lista por nome com busca; ficha com nome, tipo ("Cidade portuária"), informações livres (começam vazias) e notas, salva sozinha; aparições no texto (a mesma regra dos personagens); excluir com Desfazer; Markdown no backup |
| L1b | Eventos ligados a lugares: "Lugares" no painel do evento (com "+ Adicionar"), "Lugar · Arken" no cartão; na ficha do lugar, "Eventos aqui" com ano e título (clicar abre o evento; Alt+← volta); no Markdown |
| N1 | Notas: item "Notas" na sidebar (depois de Lugares); cartões de papel numa grade (Notes.dc.html), as mais novas primeiro, com a data ("hoje", "há 3 dias"); "Nova nota" abre um cartão já em edição; escrever direto no cartão, salvo enquanto se escreve; nota que fica vazia some; excluir com Desfazer; "(Notas).md" no backup |
| N2 | "Ligar a…" no cartão em edição: uma busca só, com capítulos, personagens, eventos e lugares (cada resultado com o tipo); as ligações no cartão ("Capítulo 10", "Luna", "Arken"), com × na edição; clicar abre o que está ligado (Alt+← volta); filtros Todas · Capítulos · Personagens · Eventos · Lugares · Sem ligação; quem vai para a lixeira some da nota e volta com o Desfazer; ligações no Markdown |

Ordem: ~~P1~~ → ~~P2a~~ → ~~P2b~~ → ~~P3a~~ → ~~P3b~~ → ~~T1a~~ → ~~T1b~~ → ~~T2a~~ → ~~T2b~~ → ~~L1a~~ → ~~L1b~~ → ~~N1~~ → ~~N2~~ (as notas por último, porque se ligam a todo o resto).

Decisões de 2026-11-23:
- Retrato do personagem: por enquanto, um círculo com a inicial numa cor. Imagem fica para "O resto do design".
- Informações básicas: campos livres, criados por ela ("Idade", "Cor dos olhos", "Magia"...); todo personagem novo começa com Idade, Espécie e Ocupação, que dá para renomear ou tirar.
- Relações: aparecem nas duas fichas, cada uma com o seu nome (na Luna, "Kael · irmão"; no Kael, "Luna · irmã"). Ao criar, ela escreve o que o outro é deste e, se quiser, o contrário.
- Aparições: o nome e os apelidos contam como palavra inteira e escritos igual (mesmas maiúsculas e acentos): "Lu" não conta em "Luz", e "Rosa" não conta a flor "rosa".
- Aparições: contadas no idioma escolhido do livro (o mesmo da árvore), com a ficha dizendo qual.
- Ligações dos eventos (T2, 2026-11-30): só personagens e capítulos agora; os lugares se ligam aos eventos no próprio L1, quando existirem. "Por personagem" = escolher um personagem numa fileira de nomes e ver só os eventos dele (com o marco); colunas lado a lado ficam de fora. O capítulo ligado não tem nota ("flashback" pode ir em "Mais preciso" ou nas notas).
- Ligações das notas (N2, 2026-12-01): só capítulos, personagens, eventos e lugares (o design liga também a cenas, que ficam de fora, como nos eventos); clicar numa ligação abre o que está ligado (capítulo, ficha, evento na linha do tempo); as notas ligadas NÃO aparecem nas fichas nem no painel do evento por enquanto.
- Notas (N1, 2026-12-01): o nome é "Notas" (o design diz "Ideas"), com o subtítulo "Ideias que ainda não estão no manuscrito."; escreve-se e edita-se no próprio cartão, como no design (Esc ou clicar fora fecha); as mais novas primeiro, pela data de criação (editar não muda o lugar); uma nota que fica vazia ao sair do cartão é descartada sem aviso.
- Lugares (L1, 2026-12-01): ficha mais simples que a do personagem — nome, tipo (uma linha), informações livres que ela cria (começam vazias) e notas; sem Principais/Secundários (lista por nome). Aparições no texto pela mesma regra dos personagens (palavra inteira, escrita igual, no idioma escolhido). A ficha lista os eventos que acontecem lá.
- Linha do tempo (T1, 2026-11-30): a ordem é pelo ano (um número, pode ser negativo, como -300) e, dentro do mesmo ano, a ordem em que ela arrastar; o marco "A história começa" é um por livro, no ano que ela escolher, antes dos eventos daquele ano; a palavra "Ano" fica fixa por enquanto (escolher outra para o calendário do mundo fica para "O resto do design").
- Ficha ao lado do manuscrito (P3): abre também clicando no nome no texto, como no design; os nomes só ficam sublinhados com o painel de personagens aberto (a folha fica limpa enquanto ela escreve); o painel é só para consultar ("Abrir a ficha completa" leva à ficha, e o Alt+← volta ao texto).

---

## Bloco novo: Commonplace, Story Seeds e Brainstorm

Design atualizado em 2026-10-03; decisões da Camila em 2026-10-04.

Código das etapas: **B** = base, **C** = Commonplace, **S** = Story Seeds, **BR** = Brainstorm.

### Nomes na interface

As seções se chamam **Commonplace**, **Story Seeds** e **Brainstorm**. No design, o Brainstorm
aparece como "Earlier version". Botões e textos de dentro usam nomes agradáveis de ler:

| No design | No Inkbound |
|---|---|
| Take this quest | Pegue essa quest |
| Draw a seed | Sortear uma seed |
| Pin as seed | Guardar como seed |
| Promote to book | Promover a livro |
| Earlier version | Brainstorm |
| Bring into manuscript | Trazer para o manuscrito |
| To Commonplace | Guardar no Commonplace |

### Quatro coisas diferentes, para não confundir

| | O que é | Onde vive |
|---|---|---|
| **Commonplace** | Caderno de inspiração do app inteiro: frases, citações, palavras e notas musicais (só texto) que não pertencem (ainda) a nenhuma história | Biblioteca |
| **Notas** (etapa futura) | Post-its de um livro: pequenos blocos que é preciso lembrar ao longo da história, ou comentários num trecho | Cada livro |
| **Brainstorm** | As ideias e cenas originais da história, de antes de escrever o livro de verdade. A história pode mudar por completo (no brainstorm ela era maga; no livro, uma pessoa comum), mas o brainstorm fica guardado para ver o que passava pela cabeça antes | Cada livro |
| **Histórico de versões** (etapa anterior) | Estados salvos automaticamente do mesmo texto, para voltar atrás | Cada cena |

### B — Base

**B1. Banco da biblioteca e sidebar nova**
- Um arquivo SQLite para o que não pertence a um livro (fragmentos, humores e seeds), com
  migrações próprias, cópia de segurança automática (`.seguranca`) e verificação de integridade,
  do mesmo jeito que os livros.
- Lugar: `<biblioteca>\.biblioteca\biblioteca.inkbound`. O ponto no começo do nome faz a estante
  ignorar a pasta, como já acontece com a `.lixeira`.
- O backup manual passa a copiar essa pasta (hoje ele só copia pastas de livro).
- Seção BIBLIOTECA da sidebar na ordem nova: Meus livros · Story Seeds · Commonplace · Novo livro,
  com contagem ao lado e telas vazias ("ainda não há fragmentos").

### C — Commonplace

Só texto: sem imagem e sem áudio.

**C1. Fragmentos no mural**
- Tipos: frase, citação (com fonte), palavra (com significado), nota musical (descrição em texto).
- Criar pelo campo do topo do mural; editar; excluir com Desfazer.
- Filtros por tipo (Tudo · Frases · Citações · Palavras · Músicas).

**C2. Humores**
- Etiquetas opcionais nos fragmentos; seção HUMORES na sidebar com contagem; filtrar por humor.

**C3. Leitura e fragmento do dia**
- Visualização de leitura: um fragmento por vez, com anterior, "Outro" (aleatório) e próximo,
  respeitando o filtro ativo ("12 de 86 · todos os humores").
- Estante (Meus livros): cartão "Do seu Commonplace" com um fragmento sorteado por dia,
  guardado nas configurações para não mudar a cada abertura.

**C4. Gaveta do Commonplace nos editores**
- Painel lateral com busca; arrastar um fragmento para dentro do texto (manuscrito e conto).

### S — Story Seeds

Seeds são pequenas histórias ou ideias de histórias. A ideia é um **quadro de quests de guilda
de aventureiros**: cada seed é um papel pregado no quadro. **Não é um kanban**: não há colunas,
abas nem estados para administrar. Também não há prazos nem sequências de dias.

**S1. Quadro de seeds**
- Seed = ideia de uma ou duas linhas; título opcional (sem título, as primeiras palavras
  fazem as vezes de título).
- Campos: tamanho (flash / conto / novela / pode virar livro), pull de 1 a 3 (o quanto a ideia
  puxa você), humores (os mesmos do Commonplace).
- Todos os papéis ficam num quadro só. Ordenar por pull. Criar, editar e excluir (com Desfazer).

**S2. Fragmentos nas seeds**
- "Guardar como seed" a partir de um fragmento; anexar e desanexar fragmentos de uma seed.

**S3. Sortear uma seed**
- Escolhe um papel do quadro ao acaso, com mais chance para os de pull maior.

**S4. Pegue essa quest: o editor de conto**
- Mudou em 2026-12-18 (AJ20): pegar a quest cria o livro direto, e a tela do conto saiu. O que
  vem abaixo (S4 e S5) é como foi feito antes.
- Abre um editor leve, sem capítulos (reaproveita o editor do passo 11 e o salvamento automático
  do 12), com o painel da seed ao lado: ideia, tamanho, pull e fragmentos anexados.
- O papel continua no quadro enquanto o conto está sendo escrito, só com um sinal discreto
  (ex.: "642 palavras").

**S5. Promover a livro**
- Toda história pronta vira livro, mesmo curta: é assim que ela sai do quadro.
- Cria um livro de verdade na biblioteca, na hora, sem formulário: as informações do livro não
  são obrigatórias (dá para preencher depois, em Editar livro).
- Título: o do conto; sem ele, o da seed; sem nenhum dos dois, "Sem título".
- Todo o conteúdo vai para o **Brainstorm** do livro novo (a ideia da seed, o texto do conto e os
  fragmentos anexados), e o livro abre nele, pronto para continuar escrevendo. O Manuscrito
  começa vazio, como em todo livro.
- O papel **sai do quadro**: a história agora é um livro e vive em Meus livros.

### BR — Brainstorm (por livro)

Cada livro tem duas áreas: o **Brainstorm** (as ideias e cenas originais) e o **Manuscrito**
(o livro de verdade). São só duas: não há "versão 3".

**BR1. A página de Brainstorm**
- Todo livro tem um Brainstorm desde o começo: item "Brainstorm" na sidebar do livro.
- É **uma página só**, como um documento do Google Docs: um texto corrido, sem partes, capítulos
  ou cenas. Página contínua, sem quebras de página, com o mesmo papel e a mesma fonte do manuscrito.
- Usa o editor do passo 11 e o salvamento automático do 12. Continua editável sempre.
- Personagens, linha do tempo e notas são da história de verdade (do livro) e não têm uma
  cópia no Brainstorm.

**BR2. Brainstorm lado a lado**
- Botão "Brainstorm" na barra do editor abre o Brainstorm ao lado do manuscrito, com rolagem
  independente. (O seletor de capítulo do design não se aplica: o Brainstorm é uma página só.)
- O painel ao lado serve para consultar e reaproveitar; para escrever nele, abre-se o Brainstorm (BR1).

**BR3. Ações na seleção**
- Ao selecionar texto no Brainstorm: "Trazer para o manuscrito", "Copiar" e "Guardar no Commonplace".
- Trechos já reaproveitados ganham a marca "usado no Cap. N" (o número é calculado na hora,
  então continua certo depois de reordenar os capítulos).
- Como o Brainstorm continua editável, a marca fica presa ao próprio trecho dentro do texto
  (e não a uma posição), e acompanha o trecho se o texto em volta mudar.

### Fora do plano (decidido em 2026-10-04)

- **Captura rápida global** (Ctrl+Shift+Space, `QuickCapture.dc.html`): sem necessidade.
- **"Adicionar a um livro…"** nos fragmentos: sem uso previsto.
- **Juntar seeds arrastando** uma sobre a outra: copiar, colar e excluir à mão resolve.
- **Estados e abas das seeds** (On the board / Taken / Written / Released): o quadro é de quests, não um kanban.
- **Importar .docx/.txt**: a escrita toda acontece no app, então não precisa de leitor de .docx.
- **Várias versões do livro**: são só duas áreas, Brainstorm e Manuscrito.
- **Imagem e áudio no Commonplace**: só texto, por enquanto.

### Mudanças no modelo de dados

Tudo local, em SQLite, como o resto. Excluir é sempre lixeira (`deleted_at`) com Desfazer.

**Banco da biblioteca (`biblioteca.inkbound`, arquivo novo)**

| Tabela | Campos principais |
|---|---|
| `fragment` | `id`, `kind` (phrase / quote / word / music), `text`, `source` (citação), `meaning` (palavra), `created_at`, `updated_at`, `deleted_at` |
| `mood` | `id`, `name` (único, sem diferenciar maiúsculas) |
| `fragment_mood` | `fragment_id`, `mood_id` |
| `seed` | `id`, `title` (opcional), `premise`, `size` (flash / short / novella / book), `pull` (1–3), `promoted_at` (preenchido ao promover: o papel sai do quadro), `created_at`, `updated_at`, `deleted_at` |
| `seed_mood` | `seed_id`, `mood_id` |
| `seed_fragment` | `seed_id`, `fragment_id`, `position` |
| `seed_story` | `seed_id`, `language`, `title`, `body` (mesmo formato do editor), `word_count`, `updated_at`, `book_folder` (preenchido ao promover) |

**Banco de cada livro (nova migração)**

| Mudança | Detalhe |
|---|---|
| Tabela `brainstorm` | Uma linha por livro: `body` (mesmo formato do editor), `word_count`, `updated_at`. Criada vazia na migração, para todo livro ter o seu desde o começo. |
| Marca "usado no Cap. N" | Fica dentro do texto do Brainstorm (no formato do editor), com o id da cena de destino, e não numa tabela à parte. |

A estrutura do manuscrito (partes, capítulos e cenas) não muda. O Brainstorm é um texto só, sem
separação por idioma: é rascunho de ideias, escrito na língua que vier.

Personagens, linha do tempo e notas (quando existirem) ficam ligados ao livro.

### Ordem de implementação dentro do bloco

1. ~~**B1** banco da biblioteca + sidebar~~ (concluído)
2. ~~**C1 → C2 → C3** fragmentos, humores, leitura e fragmento do dia~~ (concluído)
3. ~~**S1 → S2 → S3** quadro, fragmentos nas seeds, sortear~~ (concluído)
4. ~~**BR1 → BR2 → BR3** Brainstorm, lado a lado, ações na seleção~~ (concluído)
5. ~~**S4 → S5** editor de conto e promover a livro~~ (concluído)
6. ~~**C4** gaveta do Commonplace nos editores~~ (concluído)

### Dúvidas que ainda faltam

Nenhuma, por enquanto: as do bloco novo já foram respondidas (abaixo).

Respondidas em 2026-10-04: seeds sem estados (quadro de quests); conto pronto vira livro por
"Promover a livro", mesmo curto; Brainstorm em vez de versões (só duas áreas), continua editável,
e o Manuscrito começa vazio (nada é copiado do Brainstorm); o Brainstorm existe desde o começo
em todo livro e é uma página só, contínua; personagens, linha do tempo e notas são do livro;
Commonplace só com texto.

Respondida em 2026-10-08 (C-1): humores criados livremente, digitando, sempre em minúsculas;
a mesma lista vale para fragmentos e seeds; a seção HUMORES fica só na tela do Commonplace.

Respondida em 2026-10-29 (S-1): "Guardar como seed" abre o formulário de seed nova com a ideia
igual ao texto do fragmento, os humores dele e ele anexado; você ajusta e prega. Anexar é só
uma ligação: o fragmento continua no Commonplace.

Respondida em 2026-11-05 (S-2): o conto tem um idioma só. Começa em Português e troca-se no
rodapé do editor quando quiser (é só uma etiqueta: o texto não muda). Ele vale para o corretor
do Windows e para o livro que nascer ao promover.

Respondida em 2026-11-05 (S-3): "Promover a livro" não abre o formulário de Novo livro. O livro
nasce na hora e abre no Brainstorm, que recebe todo o conteúdo (ideia, conto e fragmentos), para
sair escrevendo. O título vem do que já existir (título do conto ou da seed); sem nada, fica
"Sem título". As outras informações não são obrigatórias.

Respondida em 2026-11-05 (C-2): a gaveta do Commonplace nos editores (C4) continua no plano.
