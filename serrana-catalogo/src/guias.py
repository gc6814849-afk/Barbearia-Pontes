# -*- coding: utf-8 -*-
"""Guias de cada capítulo do catálogo: como escolher, modo de uso, segurança e cuidados.

Linguagem simples, do jeito que o vendedor explicaria no balcão.
Cada guia:  intro, escolha [..], passos [(título, texto)], seguranca [..], cuidados [(título, texto)]
Opcional:   calc ('mistura' | 'gerador'), links [(texto, url)]
"""

G = {}

G["lavadoras"] = dict(
    intro="Limpeza pesada gastando pouca água: carro, moto, piso, calçada, muro, máquinas e área gourmet.",
    escolha=[
        "Uso leve (carro, moto, bicicleta e calçada): pressão até 120 bar e mangueira de 5 m resolvem.",
        "Lava toda semana ou tem área grande: prefira 130 bar ou mais e mangueira de 6 a 7 metros.",
        "Motor de indução dura mais e faz menos barulho: é a escolha de quem lava com frequência.",
        "Carretel de mangueira deixa tudo organizado e evita que a mangueira dobre.",
        "Confira a voltagem da sua tomada antes de comprar: 127 V ou 220 V.",
    ],
    passos=[
        ("Monte a máquina", "Encaixe a lança na pistola. Ligue a mangueira de alta pressão na pistola e na lavadora pelos engates rápidos."),
        ("Ligue a água", "Ligue uma mangueira de jardim da torneira até a entrada de água da lavadora. Abra a torneira toda. Use só água limpa e fria."),
        ("Tire o ar", "Com a máquina ainda desligada, aperte o gatilho até a água sair pela lança sem parar e sem bolhas."),
        ("Escolha o bico", "Bico leque: limpeza geral e pintura do carro. Bico turbo: sujeira pesada em pisos e muros. Aplicador: para detergente."),
        ("Ligue na tomada certa", "Confira se a máquina é 127 V ou 220 V, igual à sua tomada. Ligue o botão e aperte o gatilho para começar."),
        ("Lave de cima para baixo", "Comece a uns 30 cm de distância e chegue mais perto aos poucos. No carro, nunca use o bico turbo direto na pintura."),
        ("Use o detergente", "Passe o detergente com o bico aplicador. Deixe agir alguns minutos, sem secar, e enxágue com o bico leque."),
        ("Quando terminar", "Desligue a máquina e feche a torneira. Aperte o gatilho para soltar a pressão. Desconecte, enrole a mangueira e guarde."),
    ],
    seguranca=[
        "Use óculos de proteção e calçado fechado durante o trabalho.",
        "Nunca aponte o jato para pessoas, animais, tomadas ou para a própria máquina.",
        "Não lave pneus e válvulas de perto com o bico turbo.",
        "Mantenha o cabo elétrico e a tomada longe da água.",
        "Não deixe crianças usarem a lavadora.",
        "Nunca ligue a máquina sem água: isso estraga a bomba.",
    ],
    cuidados=[
        ("Água limpa", "Areia e sujeira na água gastam a bomba. Use sempre água limpa."),
        ("Filtro de entrada", "De vez em quando, confira e limpe o filtro da entrada de água."),
        ("Guarde protegida", "Guarde em lugar seco e coberto, longe de sol forte e de geada."),
        ("Bicos limpos", "Bico entupido diminui a pressão. Lave os bicos depois do uso."),
        ("Assistência técnica", "Revisão e peças originais aqui na Serrana Ferramentas."),
    ],
)

G["motosserras"] = dict(
    intro="Poda, lenha e derrubada: da motosserra leve para o quintal à profissional para o dia inteiro.",
    escolha=[
        "Poda, galhos e lenha fina em casa: motosserras leves, de 30 a 35 cm³.",
        "Sítio e fazenda, lenha toda semana: de 40 a 50 cm³.",
        "Derrubada e serviço pesado profissional: acima de 50 cm³.",
        "Sabre maior não é sempre melhor: use o comprimento indicado para a potência da máquina.",
        "Quer menos barulho e nada de combustível? As versões a bateria são ótimas para podas leves.",
    ],
    passos=[
        ("Faça a mistura certa", "Gasolina comum com óleo 2 tempos STIHL, na proporção 1:50: são 20 ml de óleo para cada litro de gasolina."),
        ("Abasteça os dois tanques", "Combustível no tanque da mistura e óleo de corrente no outro. A corrente precisa de óleo o tempo todo."),
        ("Confira a corrente", "Com luva, puxe a corrente com a mão: ela deve encostar no sabre e girar sem esforço. Ajuste se estiver frouxa."),
        ("Dê a partida no chão", "Freio de corrente acionado, máquina apoiada no chão e pé no apoio. Motor frio: use o afogador."),
        ("Segure com as duas mãos", "Polegar abraçando a empunhadura, corpo fora da linha da corrente."),
        ("Corte acelerando tudo", "Encoste a máquina já acelerada e deixe o peso dela trabalhar. Não force a corrente."),
        ("Quando terminar", "Acione o freio, desligue, espere esfriar e coloque a capa do sabre para guardar."),
    ],
    seguranca=[
        "Use capacete com viseira, protetor auricular, luvas, calça de proteção e botina.",
        "Cuidado com o rebote: não corte com a ponta do sabre.",
        "Nunca corte acima da altura dos ombros nem com uma mão só.",
        "Mantenha pessoas e animais longe: na derrubada, a duas vezes a altura da árvore.",
        "Não abasteça com o motor quente, nem perto de fogo ou cigarro.",
        "Leia o manual e, se for a primeira vez, peça uma explicação no balcão.",
    ],
    cuidados=[
        ("Corrente afiada", "Se sai pó em vez de lasca, está na hora de afiar. Corrente cega força o motor."),
        ("Filtro de ar limpo", "Limpe o filtro com frequência: filtro sujo aumenta o consumo e perde força."),
        ("Óleo de corrente certo", "Use óleo próprio para corrente. Óleo queimado estraga a bomba e o sabre."),
        ("Mistura sempre nova", "Não guarde mistura por mais de 30 dias. Gasolina velha entope o carburador."),
        ("Revisão na assistência", "Peças originais e revisão STIHL aqui na loja."),
    ],
    calc="mistura",
)

G["rocadeiras"] = dict(
    intro="Mato alto, grama, beira de cerca e capina: para quintal, sítio, fazenda e serviço profissional.",
    escolha=[
        "Grama e mato leve: fio de nylon. Capim alto e mato grosso: lâmina de 2 ou 3 pontas.",
        "Áreas grandes e uso diário: guidão tipo bicicleta e cilindrada maior cansam menos.",
        "Recortes, beira de muro e lugares apertados: alça ergonômica (empunhadura circular).",
        "Quintal e jardim, sem barulho: modelos a bateria ou elétricos.",
    ],
    passos=[
        ("Faça a mistura", "Gasolina comum com óleo 2 tempos na proporção 1:50 (20 ml por litro), também nos motores 4-MIX."),
        ("Ajuste o cinto", "Vista o cinto ou o colete e ajuste a altura: a ferramenta de corte deve ficar paralela ao chão."),
        ("Confira o corte", "Veja se o carretel tem fio ou se a lâmina está bem presa, afiada e com a proteção no lugar."),
        ("Dê a partida", "Máquina apoiada no chão, com a ferramenta de corte longe de pedras e obstáculos."),
        ("Corte da direita para a esquerda", "Assim o mato é jogado para o lado já cortado. Trabalhe com a rotação alta."),
        ("Quando terminar", "Desligue, espere esfriar e limpe a proteção e o cabeçote."),
    ],
    seguranca=[
        "Use viseira ou óculos, protetor auricular, calça comprida, luvas e botina.",
        "Mantenha pessoas e animais a pelo menos 15 metros.",
        "Olhe o terreno antes: pedras, arames e tocos viram projéteis.",
        "Nunca use a máquina sem a proteção da ferramenta de corte.",
        "Lâmina só com guidão e cinto duplo, como pede o manual.",
    ],
    cuidados=[
        ("Fio original", "Use o fio na espessura indicada. Fio errado esquenta e quebra."),
        ("Lâmina afiada", "Lâmina cega puxa o mato e força o motor."),
        ("Engrenagem lubrificada", "Coloque graxa no cabeçote de engrenagem conforme o manual."),
        ("Filtro de ar", "Limpe com frequência, principalmente em serviço com muita poeira."),
    ],
    calc="mistura",
)

G["sopradores"] = dict(
    intro="Folhas, grama cortada e poeira fora de calçadas, quintais, galpões e pátios em minutos.",
    escolha=[
        "Quintal e calçada: sopradores de mão, leves e práticos.",
        "Áreas grandes e uso profissional: costal, que distribui o peso nas costas.",
        "Condomínio, escola e lugar com gente: bateria, bem mais silencioso.",
        "Alguns modelos também aspiram e trituram folhas: confira na ficha.",
    ],
    passos=[
        ("Abasteça ou carregue", "Combustão: mistura 1:50. Bateria: carregue antes e encaixe até ouvir o clique."),
        ("Vista o equipamento", "No costal, ajuste as alças para o peso ficar nas costas."),
        ("Comece devagar", "Use pouca rotação perto de canteiros e cascalho e aumente onde precisar."),
        ("Trabalhe a favor do vento", "Junte as folhas em montes, sempre na mesma direção."),
        ("Recolha e guarde", "Desligue, deixe esfriar e guarde em lugar seco."),
    ],
    seguranca=[
        "Use óculos e protetor auricular.",
        "Nunca aponte o jato de ar para pessoas ou animais.",
        "Cuidado com pedrinhas e poeira perto de carros e janelas.",
        "Evite usar muito cedo ou tarde em áreas residenciais.",
    ],
    cuidados=[
        ("Filtro de ar", "Limpe com frequência: poeira é o maior inimigo do soprador."),
        ("Entradas de ar livres", "Não deixe folhas taparem a entrada de ar."),
        ("Bateria", "Guarde a bateria em lugar fresco, com meia carga se ficar parada."),
    ],
    calc="mistura",
)

G["pulverizadores"] = dict(
    intro="Defensivos, adubo foliar, higienização e controle de pragas: do jardim à lavoura.",
    escolha=[
        "Jardim e vasos: pulverizador manual ou de compressão prévia, de 0,5 a 8 litros.",
        "Horta e pomar: costal manual de 12 a 20 litros.",
        "Lavoura, pasto e árvores altas: costal motorizado (atomizador), com jato que alcança longe.",
        "Muito uso e sem esforço de bombear: modelos a bateria.",
    ],
    passos=[
        ("Leia o rótulo", "Siga a dose e a forma de uso indicadas pelo fabricante do produto."),
        ("Prepare a calda fora", "Misture em balde separado e coloque no tanque passando pelo filtro."),
        ("Regule o bico", "Leque para área aberta, cone para plantas. Teste primeiro só com água."),
        ("Aplique sem vento", "Prefira o começo da manhã ou o fim da tarde, sem sol forte e sem vento."),
        ("Ande em ritmo constante", "Mantenha a mesma distância das plantas para cobrir por igual."),
        ("Lave tudo depois", "Esvazie, enxágue o tanque três vezes e bombeie água limpa pelo bico."),
    ],
    seguranca=[
        "Use máscara, luvas, óculos e roupa de proteção com defensivos.",
        "Não coma, não beba e não fume durante a aplicação.",
        "Respeite o prazo de carência antes de colher.",
        "Guarde produtos e máquina longe de crianças e animais.",
        "Não use o mesmo pulverizador para herbicida e para adubo foliar.",
    ],
    cuidados=[
        ("Nunca guarde com calda", "A calda resseca e entope bicos, mangueiras e válvulas."),
        ("Vedações", "Troque anéis e vedações quando começar a vazar."),
        ("Guarde na sombra", "Sol direto resseca o plástico do tanque."),
    ],
    calc="mistura",
)

G["motopodas"] = dict(
    intro="Poda de galhos altos sem escada: alcance de vários metros com a segurança do chão.",
    escolha=[
        "Pomar e jardim: modelos leves ou a bateria.",
        "Muito galho e uso profissional: motor a combustão com haste telescópica.",
    ],
    passos=[
        ("Abasteça", "Mistura 1:50 e óleo de corrente no tanque próprio."),
        ("Ajuste a haste", "Abra a haste no comprimento necessário e trave bem."),
        ("Corte por partes", "Galho grosso: faça um corte por baixo e depois termine por cima, para não lascar."),
        ("Fique fora da queda", "Posicione-se de lado, nunca embaixo do galho."),
    ],
    seguranca=[
        "Distância mínima de 15 metros de fios e redes elétricas.",
        "Use capacete, viseira, luvas e protetor auricular.",
        "Ninguém embaixo da área de poda.",
    ],
    cuidados=[
        ("Corrente afiada e lubrificada", "Confira o óleo da corrente a cada abastecimento."),
        ("Haste limpa", "Limpe a resina e a serragem do cabeçote depois do uso."),
    ],
    calc="mistura",
)

G["bombas"] = dict(
    intro="Puxar e levar água: poço, cisterna, rio, caixa d'água, irrigação, piscina e pressão no chuveiro.",
    escolha=[
        "Muita água e pouca altura (irrigação, transferência): bomba centrífuga.",
        "Pouca vazão e altura maior (caixa d'água alta): bomba periférica.",
        "Água de poço ou cisterna funda: bomba submersa (vibratória ou submersível).",
        "Chuveiro fraco: pressurizador, que liga sozinho ao abrir a torneira.",
        "Sem energia elétrica no local: motobomba a gasolina.",
        "Leve a altura (metros) e a distância até onde a água vai: o vendedor calcula com você.",
    ],
    passos=[
        ("Instale perto da água", "Quanto mais perto da água e menor a altura de sucção, melhor a bomba trabalha."),
        ("Use válvula de pé e crivo", "Na ponta da sucção, segura a água no cano e impede a entrada de sujeira."),
        ("Escorve antes de ligar", "Encha de água o corpo da bomba e o cano de sucção."),
        ("Ligação elétrica certa", "Confira a voltagem, use disjuntor e fio na bitola certa e faça o aterramento."),
        ("Ligue e confira", "A água deve sair em poucos segundos. Se não sair, desligue e escorve de novo."),
    ],
    seguranca=[
        "Nunca deixe a bomba funcionar a seco: queima o selo e o rotor.",
        "Desligue a energia antes de mexer na bomba ou na instalação.",
        "Não bombeie gasolina, solvente ou produto inflamável.",
        "Motobomba a gasolina só em local aberto e ventilado.",
    ],
    cuidados=[
        ("Crivo limpo", "Limpe o crivo e a válvula de pé de tempos em tempos."),
        ("Vazamento no eixo", "Pingando água no eixo? Pode ser o selo mecânico: traga para revisão."),
        ("Motor a gasolina", "Troque o óleo conforme o manual e esvazie a bomba se for ficar parada."),
    ],
)

G["geradores"] = dict(
    intro="Energia onde não tem, ou quando falta: obra, sítio, evento, comércio e emergência em casa.",
    escolha=[
        "Some a potência de tudo o que vai ligar ao mesmo tempo e escolha um gerador com folga.",
        "Motor elétrico (bomba, geladeira, compressor) precisa de 2 a 3 vezes mais força só para partir.",
        "Celular, notebook, TV e eletrônicos: prefira gerador inverter, com energia mais estável.",
        "Partida elétrica é mais cômoda para quem liga com frequência.",
    ],
    passos=[
        ("Coloque óleo no motor", "O gerador sai da fábrica sem óleo. Complete até a marca da vareta."),
        ("Abasteça", "Gasolina comum, com o motor desligado e frio."),
        ("Ligue sem carga", "Dê a partida com tudo desligado e espere o motor estabilizar."),
        ("Ligue os aparelhos um a um", "Comece pelo maior, principalmente se tiver motor elétrico."),
        ("Para desligar", "Desligue os aparelhos primeiro, depois o gerador, e feche o registro de combustível."),
    ],
    seguranca=[
        "Nunca use em lugar fechado: a fumaça tem monóxido de carbono e mata.",
        "Não ligue na rede da casa sem chave reversora instalada por eletricista.",
        "Proteja da chuva e mantenha longe de crianças.",
        "Não abasteça com o motor ligado ou quente.",
    ],
    cuidados=[
        ("Primeira troca de óleo", "Nas primeiras 20 horas de uso. Depois, siga o manual."),
        ("Ligue todo mês", "Funcione por 15 minutos mensalmente para não travar o carburador."),
        ("Filtro de ar", "Limpe com frequência, principalmente em obra."),
    ],
    calc="gerador",
)

G["motores"] = dict(
    intro="Motores estacionários para tocar bombas, picadeiras, geradores, betoneiras e máquinas da roça.",
    escolha=[
        "Confira a potência (cv) e o tipo de eixo que a sua máquina pede.",
        "Uso contínuo: prefira motores com alerta de óleo e filtro de ar em banho de óleo.",
    ],
    passos=[
        ("Coloque óleo", "O motor sai sem óleo. Complete até a marca e confira sempre antes de ligar."),
        ("Abasteça", "Gasolina comum, com o motor frio."),
        ("Dê a partida", "Registro aberto, afogador fechado (motor frio) e puxe a corda com firmeza."),
        ("Abra o afogador", "Depois que o motor pegar, abra o afogador aos poucos."),
    ],
    seguranca=[
        "Use só em local aberto e ventilado.",
        "Proteja polias e correias com carenagem.",
        "Não abasteça com o motor quente.",
    ],
    cuidados=[
        ("Troca de óleo", "Primeira troca com 20 horas; depois, conforme o manual."),
        ("Vela e filtro", "Limpe o filtro de ar e confira a vela de tempos em tempos."),
    ],
)

G["motocultivadores"] = dict(
    intro="Prepara a terra para horta, canteiro e plantio: revolve, afofa e mistura adubo sem enxada.",
    escolha=[
        "Horta e canteiros pequenos: modelos leves e compactos.",
        "Terra dura e áreas maiores: mais potência e mais fresas.",
    ],
    passos=[
        ("Confira óleo e combustível", "Motor 4 tempos: óleo no cárter. 2 tempos: mistura 1:50."),
        ("Molhe a terra se estiver seca", "Terra levemente úmida é mais fácil de trabalhar."),
        ("Trabalhe em faixas", "Ande devagar, deixando as fresas entrarem aos poucos na terra."),
        ("Limpe as fresas", "Desligue e retire raízes e capim enrolados."),
    ],
    seguranca=[
        "Use botina fechada e calça comprida.",
        "Nunca coloque as mãos ou os pés perto das fresas com o motor ligado.",
        "Cuidado com pedras e raízes grandes.",
    ],
    cuidados=[
        ("Lave depois do uso", "Terra seca nas fresas puxa umidade e enferruja."),
        ("Óleo em dia", "Troque o óleo conforme o manual."),
    ],
)

G["aspiradores"] = dict(
    intro="Pó, água, serragem e sujeira pesada: casa, carro, oficina, obra e comércio.",
    escolha=[
        "Casa e carro: compactos, fáceis de guardar.",
        "Oficina e obra: pó e água, tanque grande e boa potência.",
        "Tanque de inox dura mais e não absorve cheiro.",
    ],
    passos=[
        ("Monte o filtro", "Para pó, use o filtro. Para água, siga o manual (alguns pedem retirar o filtro)."),
        ("Escolha o bocal", "Bocal largo para piso, fino para cantos e frestas."),
        ("Esvazie sempre", "Não deixe o tanque encher demais, principalmente com água."),
    ],
    seguranca=[
        "Não aspire brasa, cinza quente, gasolina ou solvente.",
        "Tire da tomada antes de trocar acessórios ou limpar.",
    ],
    cuidados=[
        ("Filtro limpo", "Filtro sujo diminui a sucção. Bata e lave conforme o manual."),
        ("Seque o tanque", "Depois de aspirar água, deixe o tanque secar aberto."),
    ],
)

G["oleos"] = dict(
    intro="Óleo certo é motor durando mais: mistura 2 tempos, óleo de corrente e óleo de motor 4 tempos.",
    escolha=[
        "Motores 2 tempos STIHL: óleo 2T STIHL, na proporção 1:50 (20 ml por litro de gasolina).",
        "Corrente de motosserra: óleo próprio, que gruda na corrente e protege o sabre.",
        "Sem misturar e sem erro: MotoMix, combustível pronto que dura até 2 anos fechado.",
    ],
    passos=[
        ("Use um galão próprio", "Galão limpo e só para mistura, com a medida marcada."),
        ("Coloque o óleo primeiro", "Depois a gasolina e agite bem antes de abastecer."),
        ("Agite antes de usar", "Se a mistura ficou parada, agite de novo."),
    ],
    seguranca=[
        "Guarde longe de fogo, sol e crianças.",
        "Não use óleo de motor de carro nem óleo queimado na máquina.",
    ],
    cuidados=[
        ("Mistura dura pouco", "Gasolina com óleo perde qualidade em cerca de 30 dias."),
    ],
    calc="mistura",
)

G["cortadores"] = dict(
    intro="Gramado bonito e bem cortado: do quintal pequeno aos grandes jardins e sítios.",
    escolha=[
        "Gramado pequeno: elétrico ou a bateria, leve e silencioso.",
        "Gramado grande ou terreno irregular: a gasolina, com mais força.",
        "Recolhedor evita ter que varrer depois. Corte ajustável deixa a grama na altura certa.",
        "Área muito grande: trator cortador de grama.",
    ],
    passos=[
        ("Limpe o gramado", "Tire pedras, galhos, brinquedos e mangueiras antes de cortar."),
        ("Ajuste a altura", "Corte no máximo um terço da altura da grama de cada vez."),
        ("Corte com a grama seca", "Grama molhada embucha a máquina e o corte fica feio."),
        ("Ande em faixas retas", "Sobreponha um pouco cada passada. Em rampa, corte na transversal."),
        ("Esvazie o recolhedor", "Antes de encher demais, para o corte não perder qualidade."),
    ],
    seguranca=[
        "Use calçado fechado e calça comprida.",
        "Nunca levante ou incline a máquina com a lâmina girando.",
        "Elétrico: mantenha o fio sempre atrás de você, longe da lâmina.",
        "Crianças e animais longe durante o corte.",
    ],
    cuidados=[
        ("Lâmina afiada", "Lâmina cega rasga a grama e deixa as pontas amarelas."),
        ("Limpe embaixo", "Com a máquina desligada (e a vela solta, na gasolina), tire a grama grudada."),
        ("Óleo do motor", "Nos modelos a gasolina, confira o óleo antes de cada uso."),
    ],
)

G["acessorios-corte"] = dict(
    intro="Corrente, sabre, fio de nylon, lâmina e carretel originais: corte melhor e máquina durando mais.",
    escolha=[
        "Leve o modelo da sua máquina ou a peça antiga: o vendedor confere o encaixe certo.",
        "Corrente e sabre precisam ter o mesmo passo e a mesma largura de ranhura.",
        "Fio de nylon: respeite a espessura indicada para o seu cabeçote.",
    ],
    passos=[
        ("Confira a medida", "Passo, bitola e número de elos da corrente estão gravados no sabre."),
        ("Monte com luva", "Os dentes da corrente são afiados. Monte com a máquina desligada."),
        ("Tensione certo", "A corrente deve encostar no sabre e girar com a mão."),
    ],
    seguranca=[
        "Sempre com a máquina desligada e a vela desconectada ao trocar peças de corte.",
        "Use luvas para manusear correntes e lâminas.",
    ],
    cuidados=[
        ("Afie com a lima certa", "Cada passo de corrente usa um diâmetro de lima."),
        ("Vire o sabre", "Inverta o sabre de vez em quando para gastar por igual."),
    ],
    links=[("Descubra o que serve na sua máquina", "/stihl/acessorios-de-corte/qual-serve/")],
)

G["bateria-stihl"] = dict(
    intro="Uma bateria para várias máquinas: menos barulho, sem fumaça e sem mistura.",
    escolha=[
        "Linha AK: para casa e jardim. Linha AP: para uso profissional e o dia inteiro.",
        "A mesma bateria serve em todas as máquinas da mesma linha: escolha o kit e depois compre só a ferramenta.",
        "Bateria maior (Ah) = mais tempo de trabalho.",
    ],
    passos=[
        ("Carregue antes do primeiro uso", "Encaixe a bateria no carregador até os LEDs indicarem carga completa."),
        ("Encaixe na máquina", "Empurre até ouvir o clique."),
        ("Trabalhe e confira a carga", "Os LEDs da bateria mostram quanto ainda resta."),
    ],
    seguranca=[
        "Use só carregador e bateria originais.",
        "Não molhe a bateria e não deixe no sol ou dentro do carro quente.",
        "Retire a bateria para limpar ou trocar acessórios.",
    ],
    cuidados=[
        ("Guarde com meia carga", "Se for ficar parada, guarde com 40 a 60% de carga, em lugar fresco."),
        ("Contatos limpos", "Limpe os contatos com pano seco."),
    ],
)

G["perfuradores"] = dict(
    intro="Buracos no solo para cercas, mourões, postes, mudas e adubação, sem cavadeira.",
    escolha=[
        "Diâmetro da broca conforme o buraco: mourão de cerca, poste ou muda.",
        "Solo duro e muitas covas: mais potência e operação a dois.",
    ],
    passos=[
        ("Monte a broca", "Encaixe e trave a broca no eixo, com o motor desligado."),
        ("Firme os pés", "Posicione a broca, segure com as duas mãos e acelere devagar."),
        ("Suba de vez em quando", "Tire a broca para retirar a terra do buraco."),
    ],
    seguranca=[
        "Atenção a canos e fios enterrados.",
        "Se a broca travar em raiz ou pedra, solte o acelerador na hora.",
        "Use botina, luvas e protetor auricular.",
    ],
    cuidados=[
        ("Limpe a broca", "Retire a terra e passe óleo para não enferrujar."),
    ],
    calc="mistura",
)

G["podadores"] = dict(
    intro="Cerca viva, arbustos e topiaria com acabamento reto e bonito.",
    escolha=[
        "Cerca viva baixa e jardim: lâmina de 50 a 60 cm, leve ou a bateria.",
        "Cerca alta e grossa: lâmina maior ou podador de haste longa.",
    ],
    passos=[
        ("Confira a lâmina", "Lâmina limpa e lubrificada corta melhor."),
        ("Corte as laterais de baixo para cima", "Movimentos em arco, com a lâmina levemente inclinada."),
        ("Depois o topo", "Use um fio esticado como guia para ficar reto."),
    ],
    seguranca=[
        "Segure sempre com as duas mãos.",
        "Óculos, luvas e protetor auricular.",
        "Olhe se não há fios, cercas ou arames dentro da planta.",
    ],
    cuidados=[
        ("Resina fora", "Limpe a resina da lâmina e passe spray lubrificante depois do uso."),
        ("Guarde com a capa", "A capa protege a lâmina e quem passa perto."),
    ],
    calc="mistura",
)

G["acessorios-lavadora"] = dict(
    intro="Bicos, escovas, mangueiras e detergentes para tirar mais da sua lavadora.",
    escolha=[
        "Confira se o acessório é compatível com o modelo da sua lavadora.",
        "Limpador de pisos evita respingos em calçadas e áreas grandes.",
        "Detergente próprio limpa sem agredir a pintura e a borracha.",
    ],
    passos=[
        ("Encaixe com a máquina desligada", "Solte a pressão apertando o gatilho antes de trocar o acessório."),
        ("Teste em um canto", "Antes de aplicar no carro ou no piso, teste em uma parte escondida."),
    ],
    seguranca=["Nunca troque acessórios com a lavadora pressurizada."],
    cuidados=[("Enxágue depois", "Passe água limpa nos bicos e escovas depois do uso.")],
)

G["epi"] = dict(
    intro="Equipamento de proteção individual: segurança para trabalhar tranquilo.",
    escolha=[
        "Motosserra: calça e luvas de proteção, capacete com viseira e protetor auricular.",
        "Roçadeira e soprador: viseira ou óculos, protetor auricular e botina.",
        "Solda e esmerilhadeira: máscara própria, óculos, luvas de raspa e avental.",
    ],
    passos=[
        ("Escolha o tamanho certo", "EPI largo ou apertado incomoda e protege menos."),
        ("Confira o CA", "Todo EPI deve ter Certificado de Aprovação."),
    ],
    seguranca=["Troque o EPI danificado: proteção rasgada não protege."],
    cuidados=[("Limpe e guarde seco", "Siga a orientação do fabricante para lavar e guardar.")],
)

G["furadeiras"] = dict(
    intro="Furar parede, madeira e metal e apertar parafusos: na obra, na marcenaria e em casa.",
    escolha=[
        "Furar parede e concreto: furadeira de impacto ou martelete.",
        "Montar móveis, telhado e estruturas: parafusadeira, com controle de torque.",
        "Sem fio e sem tomada: modelos a bateria. Motor brushless dura mais e rende mais por carga.",
        "Mandril de 13 mm (1/2\") aceita brocas maiores.",
        "Já tem bateria da marca? Compre só a ferramenta e economize.",
    ],
    passos=[
        ("Confira a voltagem", "Com fio: a etiqueta deve bater com a tomada. Bateria: carregue antes."),
        ("Escolha a broca certa", "Vídea para parede e concreto, aço rápido para metal, broca de madeira para madeira."),
        ("Marque o furo", "Use fita crepe em azulejo para a broca não escorregar."),
        ("Impacto só na alvenaria", "Desligue o impacto para madeira, metal e azulejo."),
        ("Comece devagar", "Aumente a rotação depois que a broca firmar."),
        ("Parafusadeira: ajuste o torque", "Comece com torque baixo e aumente até o parafuso ficar no ponto."),
    ],
    seguranca=[
        "Use óculos de proteção. Na parede, use também máscara contra pó.",
        "Tire da tomada ou retire a bateria antes de trocar a broca.",
        "Procure canos e fios antes de furar a parede.",
        "Use a empunhadura lateral e segure com as duas mãos.",
    ],
    cuidados=[
        ("Entradas de ar limpas", "Pó entupindo a ventilação esquenta o motor."),
        ("Broca afiada", "Broca cega força a máquina e esquenta."),
        ("Cabo sem dobras", "Guarde o cabo enrolado sem dobrar forte."),
    ],
)

G["marteletes"] = dict(
    intro="Furos grandes em concreto, quebra de piso e reboco: força para obra e reforma.",
    escolha=[
        "Furos em concreto até 26 mm: martelete SDS Plus de 800 W.",
        "Quebrar piso, reboco e concreto: martelete com função rompedor ou martelo rompedor.",
        "Uso contínuo na obra: prefira mais energia de impacto (joules).",
    ],
    passos=[
        ("Use broca SDS Plus", "Limpe o encaixe e passe um pouco de graxa na haste da broca."),
        ("Escolha a função", "Furar, furar com impacto ou só romper, conforme o serviço."),
        ("Não force", "Deixe o peso da máquina trabalhar. Força demais diminui o impacto."),
        ("Retire o pó", "Puxe a broca de vez em quando para limpar o furo."),
    ],
    seguranca=[
        "Óculos, protetor auricular, máscara e luvas.",
        "Segure firme com as duas mãos: a broca pode travar.",
        "Atenção a canos e fios embutidos.",
    ],
    cuidados=[
        ("Graxa na broca", "Uma pitada de graxa no encaixe evita desgaste."),
        ("Escovas e revisão", "Faça revisão quando aparecer faísca forte ou perda de força."),
    ],
)

G["esmerilhadeiras"] = dict(
    intro="Cortar, desbastar, lixar e polir metal, pedra e concreto: indispensável na serralheria e na obra.",
    escolha=[
        "Serralheria leve e manutenção: 4-1/2\" (115 mm), de 700 a 900 W.",
        "Corte pesado e desbaste: 7\" (180 mm) ou 9\", de 2.000 W ou mais.",
        "Polimento de carro: politriz, com velocidade variável.",
        "Sem fio: modelos a bateria brushless.",
    ],
    passos=[
        ("Disco certo", "Disco de corte só corta; disco de desbaste só desbasta. Confira a rotação máxima do disco."),
        ("Proteção sempre", "Nunca use sem a capa de proteção, posicionada entre você e o disco."),
        ("Espere a rotação total", "Ligue longe da peça e só encoste quando o disco estiver na rotação máxima."),
        ("Segure com as duas mãos", "Use a empunhadura lateral."),
        ("Desligue e espere parar", "Só apoie a máquina depois que o disco parar."),
    ],
    seguranca=[
        "Óculos ou protetor facial, luvas, protetor auricular e roupa de algodão.",
        "Nunca use disco maior que o indicado para a máquina.",
        "Faíscas longe de gasolina, tinta e materiais que pegam fogo.",
        "Prenda bem a peça antes de cortar.",
    ],
    cuidados=[
        ("Troque o disco gasto", "Disco muito gasto ou trincado pode quebrar."),
        ("Ventilação livre", "Limpe as entradas de ar, principalmente depois de cortar alvenaria."),
    ],
)

G["serras"] = dict(
    intro="Cortes retos, curvos e em ângulo em madeira, metal, piso e pedra.",
    escolha=[
        "Cortes retos em madeira: serra circular. Em ângulo e rodapé: serra de esquadria.",
        "Cortes curvos e recortes: serra tico-tico.",
        "Demolição, poda e cano: serra sabre.",
        "Piso, porcelanato e pedra: serra mármore.",
    ],
    passos=[
        ("Lâmina ou disco certo", "Cada material tem sua lâmina. Dente fino para acabamento, dente grosso para corte rápido."),
        ("Prenda a peça", "Use grampos ou bancada. Nunca segure a peça com a mão perto do corte."),
        ("Ajuste a profundidade", "Na circular, o disco deve passar pouco abaixo da peça."),
        ("Acompanhe a linha", "Deixe a serra cortar no ritmo dela, sem forçar."),
        ("Espere parar", "Só retire a serra do corte depois que o disco parar."),
    ],
    seguranca=[
        "Óculos, protetor auricular e máscara contra pó.",
        "Nunca trave ou retire a proteção do disco.",
        "Mantenha o cabo longe da linha de corte.",
        "Serra mármore: prefira o corte com água para menos pó.",
    ],
    cuidados=[
        ("Lâmina afiada", "Lâmina cega queima a madeira e força o motor."),
        ("Limpe a serragem", "Sopre a serragem do motor e da proteção depois do uso."),
    ],
)

G["lixadeiras"] = dict(
    intro="Lixar, aplainar e dar acabamento em madeira, parede, massa e metal.",
    escolha=[
        "Acabamento fino em móveis: lixadeira orbital.",
        "Desbaste rápido de madeira: lixadeira de cinta.",
        "Portas, batentes e tábuas: plaina elétrica.",
    ],
    passos=[
        ("Escolha a lixa", "Comece com grão grosso (40-80) e termine com fino (120-220)."),
        ("Ligue antes de encostar", "Encoste a máquina já ligada na peça."),
        ("Não force", "O peso da máquina basta. Movimente sempre, sem parar no mesmo ponto."),
        ("Plaina: ajuste a profundidade", "Tire pouco de cada vez para um acabamento melhor."),
    ],
    seguranca=[
        "Use máscara contra pó e óculos.",
        "Tire da tomada para trocar lixa ou facas.",
    ],
    cuidados=[
        ("Saco de pó vazio", "Esvazie o coletor com frequência."),
        ("Facas afiadas", "Na plaina, facas cegas arrancam lascas."),
    ],
)

G["calor"] = dict(
    intro="Remover tinta e adesivo, moldar PVC, encolher termo-retrátil e secar massas.",
    escolha=["Escolha pela temperatura e pelos bicos que acompanham."],
    passos=[
        ("Escolha o bico", "Bico plano para tinta, bico refletor para cano."),
        ("Comece na temperatura baixa", "Aumente só o necessário."),
        ("Movimente sempre", "Não pare o jato no mesmo ponto."),
        ("Deixe esfriar em pé", "Apoie a pistola em pé até esfriar totalmente."),
    ],
    seguranca=[
        "O bico chega a centenas de graus: não encoste.",
        "Longe de materiais inflamáveis e em local ventilado.",
    ],
    cuidados=[("Entradas de ar", "Não tape a entrada de ar durante o uso.")],
)

G["solda"] = dict(
    intro="Solda para serralheria, manutenção, fazenda e oficina: eletrodo, MIG e acessórios.",
    escolha=[
        "Iniciante e serviços gerais: inversora de eletrodo (MMA). Eletrodo 6013 é o mais fácil.",
        "Solda rápida e limpa em chapa fina: MIG (com gás) ou arame tubular (sem gás).",
        "Mais amperagem = solda em peças mais grossas. Confira o disjuntor e a voltagem.",
        "Máscara de escurecimento automático facilita muito o trabalho.",
    ],
    passos=[
        ("Prepare a peça", "Limpe ferrugem e tinta onde vai soldar e onde vai prender a garra."),
        ("Ligue a garra terra", "Prenda bem a garra na peça ou na bancada metálica."),
        ("Regule a amperagem", "Pela espessura da peça e do eletrodo. Teste em um retalho."),
        ("Abra o arco", "Risque o eletrodo como um fósforo e mantenha distância constante."),
        ("Bata a escória", "Espere esfriar, retire a escória e confira o cordão."),
    ],
    seguranca=[
        "Nunca olhe o arco sem máscara: queima os olhos.",
        "Luvas de raspa, avental, mangas compridas e roupa de algodão.",
        "Longe de gasolina, tinta, gás e qualquer coisa que pegue fogo.",
        "Trabalhe em local ventilado.",
    ],
    cuidados=[
        ("Eletrodo seco", "Eletrodo úmido gruda e deixa a solda porosa."),
        ("Ventilação livre", "Não tape a ventilação da máquina e deixe resfriar."),
        ("Cabos inteiros", "Troque cabos com emenda ou desgaste."),
    ],
)

G["compressores"] = dict(
    intro="Ar comprimido para calibrar, pintar, limpar e movimentar ferramentas pneumáticas.",
    escolha=[
        "Encher pneu e pintura pequena: compressor de ar direto, sem reservatório.",
        "Borracharia, pintura e oficina: veja a vazão (pés³/min) que a ferramenta pede.",
        "Reservatório maior = menos vezes o motor liga.",
        "Uso o dia inteiro: compressor profissional ou industrial, de 2 estágios.",
        "Motocompressor: compacto e rápido; silencioso: para lugares fechados.",
    ],
    passos=[
        ("Confira o óleo", "Nos modelos com óleo, confira o nível pelo visor antes de ligar."),
        ("Tomada própria", "Ligue em circuito com disjuntor e fio adequados. Evite extensão longa."),
        ("Regule a pressão", "Ajuste no regulador a pressão que a ferramenta pede."),
        ("Drene a água", "Abra o dreno do reservatório no fim do dia para tirar a água acumulada."),
    ],
    seguranca=[
        "Nunca aponte o ar para pessoas.",
        "Não mexa na válvula de segurança nem na pressão máxima.",
        "Use óculos e protetor auricular.",
        "Desligue e tire a pressão antes de trocar engates.",
    ],
    cuidados=[
        ("Dreno diário", "Água no tanque enferruja o reservatório por dentro."),
        ("Filtro de ar", "Limpe o filtro da admissão com frequência."),
        ("Troca de óleo", "Conforme o manual. Use óleo próprio para compressor."),
    ],
)

G["pneumaticas"] = dict(
    intro="Ferramentas movidas a ar: chave de impacto, lixadeira, furadeira, macaco e calibrador.",
    escolha=[
        "Confira a vazão (pés³/min) e a pressão que a ferramenta pede e compare com o seu compressor.",
        "Engates rápidos do mesmo padrão evitam vazamento.",
    ],
    passos=[
        ("Lubrifique", "Pingue 2 ou 3 gotas de óleo pneumático na entrada de ar antes de usar."),
        ("Regule a pressão", "Normalmente 90 psi. Confira no manual."),
        ("Conecte e teste", "Teste em vazio antes de usar na peça."),
    ],
    seguranca=[
        "Use óculos e protetor auricular.",
        "Desconecte o ar para trocar soquetes, lixas ou brocas.",
    ],
    cuidados=[
        ("Filtro e dreno", "Ar com água estraga a ferramenta: use filtro e drene o compressor."),
    ],
)

G["pintura"] = dict(
    intro="Pintura de portões, móveis, paredes, carros e máquinas com acabamento uniforme.",
    escolha=[
        "Acabamento fino e menos desperdício: pistola HVLP.",
        "Tinta grossa e áreas grandes: pistola por pressão ou elétrica.",
        "Pistolas pneumáticas precisam de compressor com vazão compatível.",
    ],
    passos=[
        ("Dilua a tinta", "Siga a diluição indicada pelo fabricante da tinta."),
        ("Teste no papelão", "Regule leque e vazão até o jato ficar uniforme."),
        ("Mantenha a distância", "De 15 a 20 cm da peça, com passadas paralelas e sobrepostas."),
        ("Limpe logo depois", "Passe solvente ou água pela pistola antes de a tinta secar."),
    ],
    seguranca=[
        "Máscara para vapores, óculos e luvas.",
        "Local ventilado e longe de chamas.",
    ],
    cuidados=[("Bico desentupido", "Nunca guarde a pistola com tinta.")],
)

G["jardim"] = dict(
    intro="Grama, cerca viva, galhos e acabamento do jardim com máquinas elétricas práticas.",
    escolha=[
        "Gramado pequeno: cortador elétrico. Bordas e cantinhos: aparador de grama.",
        "Mato mais alto: roçadeira elétrica ou a gasolina.",
        "Galhos altos: podador de haste.",
    ],
    passos=[
        ("Use extensão adequada", "Fio grosso e na medida certa evita queda de força."),
        ("Cabo sempre atrás", "Passe o cabo por cima do ombro e mantenha longe do corte."),
        ("Limpe a área", "Retire pedras, galhos e objetos antes de começar."),
        ("Corte com tudo seco", "Nunca use com chuva ou grama molhada."),
    ],
    seguranca=[
        "Óculos, calçado fechado e calça comprida.",
        "Tire da tomada antes de limpar ou trocar o fio.",
        "Tomada com proteção (DR) é o mais seguro.",
    ],
    cuidados=[
        ("Limpe depois do uso", "Tire a grama grudada com uma escova, com a máquina desligada."),
        ("Guarde seco", "Umidade estraga motor e cabo."),
    ],
)

G["rural"] = dict(
    intro="Ensiladeiras, trituradores e picadores para trato de animais, adubo e silagem.",
    escolha=[
        "Pequenas criações: ensiladeira elétrica compacta.",
        "Mais volume e capim grosso: mais potência e mais facas.",
        "Verifique se a rede elétrica aguenta o motor (fio e disjuntor).",
    ],
    passos=[
        ("Monte em base firme", "A máquina precisa ficar nivelada e travada."),
        ("Ligue antes de alimentar", "Espere a rotação total para colocar o material."),
        ("Alimente aos poucos", "Coloque o capim ou galho devagar, sem embuchar."),
    ],
    seguranca=[
        "Nunca coloque a mão na boca de alimentação.",
        "Use óculos, protetor auricular e luvas.",
        "Desligue e espere parar totalmente antes de desembuchar.",
    ],
    cuidados=[
        ("Facas afiadas", "Faca cega força o motor e pica mal."),
        ("Limpe depois do uso", "Restos de capim fermentam e enferrujam."),
    ],
)

G["irrigacao"] = dict(
    intro="Água no lugar certo, sem desperdício: esguichos, engates, aspersores, enroladores e temporizadores.",
    escolha=[
        "Rega de vasos e jardim: pistola com vários jatos.",
        "Gramados: aspersor oscilante (áreas retangulares) ou giratório (áreas redondas).",
        "Quem viaja ou esquece: temporizador de irrigação.",
        "Engates rápidos do mesmo padrão deixam tudo prático e sem vazamento.",
    ],
    passos=[
        ("Monte os engates", "Rosqueie o adaptador na torneira com veda-rosca."),
        ("Teste a pressão", "Abra a torneira aos poucos e confira os vazamentos."),
        ("Regue na hora certa", "Começo da manhã ou fim da tarde: a água evapora menos."),
        ("Recolha a mangueira", "Enrolador evita dobras e aumenta a vida da mangueira."),
    ],
    seguranca=[
        "Não deixe a mangueira pressurizada no sol forte.",
        "Cuidado com aspersores e mangueiras no caminho de pessoas.",
    ],
    cuidados=[
        ("Feche a torneira", "Depois de usar, feche a torneira e solte a pressão."),
        ("Guarde na sombra", "Sol resseca plástico e borracha."),
    ],
)

G["jardinagem-manual"] = dict(
    intro="Enxadas, cavadeiras, tesouras, rastelos, vassouras e ferramentas para jardim, horta e roça.",
    escolha=[
        "Capina e horta: enxada e sacho. Buraco para mourão: cavadeira articulada.",
        "Poda de galhos finos: tesoura de poda. Galhos grossos: tesourão ou serrote de poda.",
        "Folhas e grama: rastelo e vassoura de jardim.",
    ],
    passos=[
        ("Ferramenta certa para cada serviço", "Usar a ferramenta errada cansa mais e estraga mais rápido."),
        ("Cabo bem firme", "Confira se o cabo está preso antes de começar."),
        ("Postura", "Use o peso do corpo e mantenha as costas retas."),
    ],
    seguranca=[
        "Use luvas e calçado fechado.",
        "Guarde lâminas e pontas viradas para baixo, longe de crianças.",
    ],
    cuidados=[
        ("Limpe e seque", "Terra úmida enferruja a ferramenta."),
        ("Afie de vez em quando", "Ferramenta afiada rende mais com menos força."),
        ("Óleo na lâmina", "Uma camada fina de óleo protege durante o armazenamento."),
    ],
)

G["medicao"] = dict(
    intro="Medição e nivelamento com precisão: níveis a laser, medidores e trenas.",
    escolha=[
        "Nivelar piso, azulejo e forro: nível a laser de linhas cruzadas (feixe verde aparece mais).",
        "Medir ambientes rápido: medidor de distância a laser.",
    ],
    passos=[
        ("Apoie bem", "Use tripé ou base firme e espere o nivelamento automático."),
        ("Confira a pilha ou bateria", "Carga baixa diminui o alcance do laser."),
    ],
    seguranca=["Nunca olhe diretamente para o feixe do laser."],
    cuidados=[("Guarde no estojo", "Quedas descalibram o aparelho.")],
)

G["iluminacao"] = dict(
    intro="Luz forte para trabalhar à noite, em obra, oficina e emergências.",
    escolha=["Use a bateria que você já tem da mesma linha da marca."],
    passos=[("Posicione a luz", "Aponte para a área de trabalho, sem ofuscar ninguém.")],
    seguranca=["Não olhe diretamente para o LED em potência máxima."],
    cuidados=[("Lente limpa", "Limpe a lente com pano macio.")],
)

G["oficina"] = dict(
    intro="Equipamentos para oficina, borracharia, garagem e manutenção: força e organização no dia a dia.",
    escolha=[
        "Macaco: escolha pela capacidade (toneladas) e pela altura do veículo.",
        "Guincho de coluna: confira a carga máxima e a fixação.",
        "Bancada: morsa, motoesmeril e furadeira de bancada dão precisão e segurança.",
    ],
    passos=[
        ("Confira a capacidade", "Nunca passe do peso indicado na etiqueta."),
        ("Base firme", "Use em piso firme e nivelado."),
        ("Calce e apoie", "Para trabalhar embaixo do carro, use sempre cavaletes, nunca só o macaco."),
    ],
    seguranca=[
        "Use óculos e luvas.",
        "Nunca fique embaixo de carga suspensa.",
        "Fixe bem a máquina de bancada antes de ligar.",
    ],
    cuidados=[
        ("Óleo hidráulico", "No macaco, confira o nível e se não há vazamento."),
        ("Limpeza", "Tire limalha e sujeira das partes móveis."),
    ],
)

G["acessorios"] = dict(
    intro="Brocas, discos, bits, lâminas, fresas e acessórios: o resultado do serviço depende deles.",
    escolha=[
        "Concreto e parede: broca de vídea (ou SDS Plus no martelete).",
        "Metal: broca de aço rápido (HSS) ou cobalto para inox.",
        "Disco de corte só corta, disco de desbaste só desbasta: confira o diâmetro e a rotação máxima.",
        "Kits saem mais em conta e já têm as medidas mais usadas.",
    ],
    passos=[
        ("Confira o encaixe", "Haste, diâmetro e furo devem servir na sua máquina."),
        ("Rotação certa", "Broca grande e metal duro pedem rotação mais baixa."),
        ("Refrigere no metal", "Use óleo de corte para a broca não queimar."),
    ],
    seguranca=[
        "Óculos de proteção sempre.",
        "Não use disco trincado, empenado ou com rotação menor que a da máquina.",
    ],
    cuidados=[("Guarde organizado", "Estojo evita que as brocas batam e percam o fio.")],
)

G["manuais"] = dict(
    intro="Chaves, alicates, soquetes, martelos e jogos de ferramentas para casa, oficina e obra.",
    escolha=[
        "Jogos completos saem mais em conta e já têm as medidas mais usadas.",
        "Aço cromo-vanádio é mais resistente para uso pesado.",
        "Elétrica: ferramentas com isolamento de 1000 V.",
    ],
    passos=[
        ("Medida exata", "Chave folgada espana o parafuso e machuca a mão."),
        ("Puxe, não empurre", "Puxar a chave na sua direção é mais seguro."),
        ("Ferramenta certa", "Alicate não é martelo e chave de fenda não é talhadeira."),
    ],
    seguranca=[
        "Não use cano para aumentar a alavanca de chaves comuns.",
        "Use óculos ao martelar ou cortar arame.",
    ],
    cuidados=[
        ("Limpe e lubrifique", "Graxa e sujeira saem com pano; uma gota de óleo nas articulações."),
        ("Guarde organizado", "Maleta ou painel evitam perder peças."),
    ],
)

G["lubrificacao"] = dict(
    intro="Graxas, óleos, desengripantes e engraxadeiras para máquinas trabalhando macias e sem ferrugem.",
    escolha=[
        "Rolamentos e máquinas agrícolas: graxa e engraxadeira com bico certo.",
        "Parafuso travado e ferrugem: desengripante.",
    ],
    passos=[
        ("Limpe o bico graxeiro", "Antes de engraxar, para não levar sujeira para dentro."),
        ("Aplique até sair a graxa velha", "Sinal de que a graxa nova ocupou o lugar."),
    ],
    seguranca=["Spray longe de fogo e de equipamentos ligados."],
    cuidados=[("Feche bem", "Graxa e óleo abertos pegam poeira.")],
)

G["hidraulica"] = dict(
    intro="Tubos, conexões, registros e acessórios para instalação de água em casa, no sítio e na irrigação.",
    escolha=[
        "Leve a medida (bitola) do cano ou a peça antiga: o vendedor confere com você.",
        "Soldável para água fria em casa; roscável para instalações que precisam desmontar.",
    ],
    passos=[
        ("Corte reto", "Use arco de serra e lixe a rebarba."),
        ("Vede bem", "Fita veda-rosca nas roscas e adesivo próprio no soldável."),
        ("Espere secar", "Respeite o tempo de cura antes de colocar pressão."),
    ],
    seguranca=["Feche o registro geral antes de mexer na instalação."],
    cuidados=[("Teste vazamentos", "Abra a água aos poucos e confira cada conexão.")],
)

G["outros"] = dict(
    intro="Produtos para o dia a dia da casa, da obra, da oficina e do sítio.",
    escolha=["Não achou o que precisa? A loja tem muito mais coisa: chame no WhatsApp."],
    passos=[("Leia a embalagem", "Siga as orientações do fabricante para usar com segurança.")],
    seguranca=["Guarde longe de crianças."],
    cuidados=[("Guarde em lugar seco", "Umidade estraga a maioria das ferramentas.")],
)

# Ajustes específicos STIHL (citando modelos da linha)
G_STIHL = {
    "lavadoras": dict(escolha=[
        "RE 80 X e RE 80: uso leve, como carro, moto e calçada.",
        "RE 90 e RE 90 PLUS: mais pressão e mangueira de 6 metros. A PLUS tem carretel.",
        "RE 100 e RE 110: motor de indução, mais fortes e mais duráveis. Ideais para quem lava com frequência ou tem área grande.",
        "Confira a voltagem da sua tomada: 127 V ou 220 V.",
    ]),
}
