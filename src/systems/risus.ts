import type {
  CampaignSetting,
  CatalogCliche,
  CatalogTool,
  RisusSheetData,
  RulesCard,
  SettingDefinition,
} from '../types';

export const CAMPAIGN_SETTINGS: SettingDefinition[] = [
  {
    id: 'medieval',
    label: 'Fantasia Medieval / Mágica',
    description: 'Reinos, masmorras, magia arcana, espadas e monstros.',
    sampleNames: ['Grolfnar Vainsson', 'Lyra de Valen', 'Bram Ferroforte', 'Isolde Corvo', 'Torin Pedraverde', 'Mirella da Torre'],
    quirks: [
      'Canta baladas antigas sempre que entra numa taverna',
      'Desconfia profundamente de qualquer porta sem tranca',
      'Poli sua arma mesmo durante conversas diplomáticas',
      'Coleciona moedas de reinos que já deixaram de existir',
    ],
    motivations: [
      'Escrever uma saga lendária sobre seus próprios feitos',
      'Quitar uma dívida de honra com uma guilda antiga',
      'Encontrar uma relíquia perdida nas ruínas do norte',
      'Proteger sua vila natal de um lorde ambicioso',
    ],
  },
  {
    id: 'contemporaneo',
    label: 'Contemporâneo / Urbano',
    description: 'Cidades modernas, investigações, conspirações, ação e drama atual.',
    sampleNames: ['Fernanda Luz', 'Carlos "Caco" Ribeiro', 'Helena Vasconcelos', 'Delegado Tavares', 'Vânia Lemos', 'Rafael Braga'],
    quirks: [
      'Carrega sempre uma garrafa térmica de café forte',
      'Anota tudo em guardanapos ou no bloco do celular',
      'Confere o relógio de pulso a cada dois minutos',
      'Fala baixo como se houvesse microfones escondidos',
    ],
    motivations: [
      'Publicar a matéria que vai derrubar um esquema corrupto',
      'Descobrir quem incriminou um amigo próximo',
      'Sair ileso de um acordo que deu errado na semana passada',
      'Pagar as contas do mês sem cruzar a linha da lei (demais)',
    ],
  },
  {
    id: 'terror_oculto',
    label: 'Terror / Ocultismo',
    description: 'Mistérios sobrenaturais, cultos secretos, investigação sombria e horrores.',
    sampleNames: ['Padre Sebastião', 'Dr. Álvaro Mendonça', 'Beatriz Nogueira', 'Lúcia Montalvo', 'Sérgio Kallas', 'Clara Sombra'],
    quirks: [
      'Evita olhar diretamente para espelhos em ambientes fechados',
      'Sempre carrega sal grosso e giz no bolso do casaco',
      'Tem olheiras fundas de quem dorme com a luz acesa',
      'Sussurra preces antigas ao atravessar encruzilhadas',
    ],
    motivations: [
      'Selar o portal que alguém abriu por acidente na cidade',
      'Encontrar o irmão desaparecido após uma sessão espírita',
      'Catalogar um fenômeno impossível antes que ele se espalhe',
      'Sobreviver até o amanhecer com a sanidade intacta',
    ],
  },
  {
    id: 'scifi',
    label: 'Sci-Fi / Espacial',
    description: 'Naves estelares, colônias espaciais, alienígenas e contrabandistas galácticos.',
    sampleNames: ['Capitã Zara Vance', 'Kael Orion', 'Dra. Nira Solis', 'Jax "Parafuso" Rook', 'Comandante Drax', 'Talia Nova'],
    quirks: [
      'Conversa com o computador de bordo como se fosse gente',
      'Desconfia de qualquer gravidade artificial abaixo de 1G',
      'Sempre tem uma chave inglesa presa ao cinto',
      'Jura que já viu um leviatã espacial no setor externo',
    ],
    motivations: [
      'Pagar o conserto do motor de dobra antes da patrulha chegar',
      'Entregar uma carga misteriosa sem abrir o contêiner',
      'Mapear um sistema estelar não registrado nos arquivos',
      'Provar que a corporação ocultou o sinal de socorro',
    ],
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk / Neon',
    description: 'Megacorporações, implantes cibernéticos, hackers e ruas chuvosas de neon.',
    sampleNames: ['Vex "Zero" Silva', 'Kira Neon', 'Dante Chrome', 'Mika Byte', 'Rico Tanaka', 'Sora Glitz'],
    quirks: [
      'Os olhos cibernéticos piscam em âmbar quando está mentindo',
      'Só bebe energético sintético sabor limão ácido',
      'Nunca conecta o cabo neural sem rodar três firewalls antes',
      'Usa um casaco holográfico com defeito na manga esquerda',
    ],
    motivations: [
      'Apagar seu próprio registro dos servidores da megacorp',
      'Pagar a última parcela do implante antes que o bloqueiem',
      'Vingar a equipe traída no último golpe de dados',
      'Juntar créditos suficientes para sair da zona baixa',
    ],
  },
  {
    id: 'pulp',
    label: 'Pulp / Aventura Clássica',
    description: 'Anos 1930, arqueólogos destemidos, dirigíveis, templos perdidos e vilões teatrais.',
    sampleNames: ['Prof. Henrique Valente', 'Lady Evelyn Thorne', 'Piloto "Ás" Moreira', 'Barão Von Strudel', 'Amélia Cruz', 'Dr. Zarkov'],
    quirks: [
      'Nunca tira o chapéu fedora, nem em meio a avalanches',
      'Faz discursos heroicos no momento menos prático possível',
      'Tem um mapa rasgado que jura levar a uma cidade dourada',
      'Sempre carrega um caderno de esboços a carvão',
    ],
    motivations: [
      'Impedir que o artefato caia nas mãos do sindicato rival',
      'Entrar para a sociedade geográfica com uma descoberta épica',
      'Resgatar o mentor desaparecido na expedição do ano passado',
      'Vencer a corrida transcontinental de dirigíveis',
    ],
  },
];

export function getSettingDef(setting: CampaignSetting): SettingDefinition {
  return CAMPAIGN_SETTINGS.find((s) => s.id === setting) || CAMPAIGN_SETTINGS[0];
}

export const RISUS_CATALOG_CLICHES: CatalogCliche[] = [
  // Fantasia Medieval
  { id: 'c_med_1', name: 'Guerreiro Viking', settings: ['medieval'], defaultDice: 4, summary: 'Combate corpo-a-corpo, navegação, resistência e bravura.' },
  { id: 'c_med_2', name: 'Mago Arcano', settings: ['medieval'], defaultDice: 4, summary: 'Feitiços elementais, tomos antigos, runas e conhecimento arcano.' },
  { id: 'c_med_3', name: 'Ladino das Sombras', settings: ['medieval'], defaultDice: 4, summary: 'Furtividade, abrir fechaduras, acrobacia e emboscadas.' },
  { id: 'c_med_4', name: 'Bardo Galante', settings: ['medieval'], defaultDice: 3, summary: 'Música, lábia, histórias, charme e contatos em tavernas.' },
  { id: 'c_med_5', name: 'Patrulheiro das Florestas', settings: ['medieval'], defaultDice: 3, summary: 'Rastreamento, arco e flecha, sobrevivência e ervas.' },
  { id: 'c_med_6', name: 'Clérigo Curandeiro', settings: ['medieval'], defaultDice: 3, summary: 'Bênçãos, cura, proteção contra mortos-vivos e diplomacia.' },
  { id: 'c_med_7', name: 'Ferreiro Anão', settings: ['medieval'], defaultDice: 2, summary: 'Forja, avaliar metais, martelos pesados e teimosia.' },
  { id: 'c_med_8', name: 'Apostador de Taverna', settings: ['medieval'], defaultDice: 2, summary: 'Jogos de azar, blefes, ler pessoas e ouvir boatos.' },
  { id: 'c_med_9', name: 'Cozinheiro de Acampamento', settings: ['medieval'], defaultDice: 1, summary: 'Improvisar banquetes, identificar venenos e moral do grupo.' },
  { id: 'c_med_10', name: 'Poeta Romântico', settings: ['medieval'], defaultDice: 1, summary: 'Versos improvisados, etiqueta nobre e sensibilidade.' },

  // Contemporâneo
  { id: 'c_con_1', name: 'Detetive Particular', settings: ['contemporaneo', 'terror_oculto'], defaultDice: 4, summary: 'Investigação, interrogatório, dedução e faro para pistas.' },
  { id: 'c_con_2', name: 'Repórter Investigativa', settings: ['contemporaneo', 'terror_oculto'], defaultDice: 4, summary: 'Entrevistas, contatos na imprensa, pesquisa e persuasão.' },
  { id: 'c_con_3', name: 'Motorista Imprudente', settings: ['contemporaneo', 'cyberpunk'], defaultDice: 3, summary: 'Perseguições urbanas, manobras arriscadas e mecânica.' },
  { id: 'c_con_4', name: 'Médico de Emergência', settings: ['contemporaneo', 'terror_oculto'], defaultDice: 3, summary: 'Primeiros socorros sob pressão, anatomia e sangue-frio.' },
  { id: 'c_con_5', name: 'Advogado Persuasivo', settings: ['contemporaneo'], defaultDice: 3, summary: 'Retórica, burocracia, intimidação elegante e contatos.' },
  { id: 'c_con_6', name: 'Ex-Atleta de Judô', settings: ['contemporaneo', 'terror_oculto'], defaultDice: 2, summary: 'Defesa pessoal, imobilizações, quedas e reflexos.' },
  { id: 'c_con_7', name: 'Técnico de Informática', settings: ['contemporaneo'], defaultDice: 2, summary: 'Redes, câmeras, recuperação de dados e gambiarras.' },
  { id: 'c_con_8', name: 'Barista Observador', settings: ['contemporaneo'], defaultDice: 1, summary: 'Ouvir conversas alheias, memória para rostos e café perfeito.' },

  // Terror / Ocultismo
  { id: 'c_ter_1', name: 'Ocultista Excêntrico', settings: ['terror_oculto'], defaultDice: 4, summary: 'Rituais, símbolos proibidos, lendas e proteção espiritual.' },
  { id: 'c_ter_2', name: 'Exorcista Relutante', settings: ['terror_oculto'], defaultDice: 4, summary: 'Fé inabalável, banimento, latim antigo e resistência mental.' },
  { id: 'c_ter_3', name: 'Médium Sensitivo', settings: ['terror_oculto'], defaultDice: 3, summary: 'Sentir auras, ecos psíquicos e comunicação com espíritos.' },
  { id: 'c_ter_4', name: 'Antiquário Colecionador', settings: ['terror_oculto', 'pulp'], defaultDice: 2, summary: 'Avaliar artefatos raros, história obscura e biblioteca privada.' },
  { id: 'c_ter_5', name: 'Fotógrafo Noturno', settings: ['terror_oculto', 'contemporaneo'], defaultDice: 2, summary: 'Captar detalhes ocultos, furtividade e exploração urbana.' },
  { id: 'c_ter_6', name: 'Insone Paranoico', settings: ['terror_oculto'], defaultDice: 1, summary: 'Sempre alerta, percebe armadilhas e nunca baixa a guarda.' },

  // Sci-Fi / Espacial
  { id: 'c_sci_1', name: 'Piloto de Cargueiro Espacial', settings: ['scifi'], defaultDice: 4, summary: 'Astrografia, desvios em campos de asteroides e contrabando.' },
  { id: 'c_sci_2', name: 'Engenheiro de Dobra', settings: ['scifi'], defaultDice: 4, summary: 'Reparos de emergência, reatores, drones e escudos.' },
  { id: 'c_sci_3', name: 'Xenobiólogo Curioso', settings: ['scifi'], defaultDice: 3, summary: 'Flora e fauna alienígena, medicina espacial e tradução.' },
  { id: 'c_sci_4', name: 'Caçador de Recompensas Galáctico', settings: ['scifi'], defaultDice: 3, summary: 'Rastreamento estelar, blasters e negociação dura.' },
  { id: 'c_sci_5', name: 'Diplomata Interestelar', settings: ['scifi'], defaultDice: 2, summary: 'Protocolos alienígenas, comércio e apaziguar conflitos.' },
  { id: 'c_sci_6', name: 'Apostador de Cantina', settings: ['scifi'], defaultDice: 1, summary: 'Sabacc, boatos de espaçoporto e saída rápida pela doca.' },

  // Cyberpunk
  { id: 'c_cyb_1', name: 'Netrunner / Hacker Insone', settings: ['cyberpunk'], defaultDice: 4, summary: 'Invasão neural, quebra de ICE, drones e controle de câmeras.' },
  { id: 'c_cyb_2', name: 'Samurai das Ruas', settings: ['cyberpunk'], defaultDice: 4, summary: 'Reflexos amplificados, combate tático e intimidação.' },
  { id: 'c_cyb_3', name: 'Fixer dos Becos', settings: ['cyberpunk'], defaultDice: 3, summary: 'Mercado negro, contatos corporativos e contratos.' },
  { id: 'c_cyb_4', name: 'Médico Clandestino (Ripperdoc)', settings: ['cyberpunk'], defaultDice: 3, summary: 'Cirurgia cibernética, reparo de implantes e estimulantes.' },
  { id: 'c_cyb_5', name: 'Piloto de Moto Neon', settings: ['cyberpunk'], defaultDice: 2, summary: 'Fugas em alta velocidade na chuva ácida.' },
  { id: 'c_cyb_6', name: 'Grafiteiro Holográfico', settings: ['cyberpunk'], defaultDice: 1, summary: 'Conhece telhados, códigos de gangue e distrações visuais.' },

  // Pulp
  { id: 'c_pul_1', name: 'Arqueólogo Destemido', settings: ['pulp'], defaultDice: 4, summary: 'Armadilhas antigas, chicote, línguas mortas e fugas épicas.' },
  { id: 'c_pul_2', name: 'Aviador Ás dos Céus', settings: ['pulp'], defaultDice: 4, summary: 'Biplanos, dirigíveis, manutenção e coragem temerária.' },
  { id: 'c_pul_3', name: 'Cientista Excêntrico', settings: ['pulp'], defaultDice: 3, summary: 'Engenhocas improváveis, química e teorias ousadas.' },
  { id: 'c_pul_4', name: 'Aristocrata Aventureira', settings: ['pulp'], defaultDice: 3, summary: 'Esgrima, alta sociedade, idiomas e financiamento.' },
  { id: 'c_pul_5', name: 'Pugilista das Docas', settings: ['pulp'], defaultDice: 2, summary: 'Socos certeiros, resistência e contatos portuários.' },
  { id: 'c_pul_6', name: 'Fotógrafo de Expedição', settings: ['pulp'], defaultDice: 1, summary: 'Olho clínico, paciência e mapas improvisados.' },
];

export const RISUS_CATALOG_TOOLS: CatalogTool[] = [
  // Medieval
  { id: 't_med_1', name: 'Espada Longa de Aço', settings: ['medieval'], defaultBonus: 0, summary: 'Ferramenta do ofício de guerreiros.' },
  { id: 't_med_2', name: 'Lâmina Rúnica Encantada', settings: ['medieval'], defaultBonus: 1, summary: 'Equipamento especial (+1d em combate).' },
  { id: 't_med_3', name: 'Cajado de Carvalho Rúnico', settings: ['medieval'], defaultBonus: 1, summary: 'Canaliza magia com +1d.' },
  { id: 't_med_4', name: 'Gazuas de Prata', settings: ['medieval'], defaultBonus: 1, summary: 'Ferramenta fina para fechaduras (+1d).' },
  { id: 't_med_5', name: 'Alaúde Élfico', settings: ['medieval'], defaultBonus: 1, summary: 'Encanta plateias (+1d em apresentações).' },
  { id: 't_med_6', name: 'Mochila de Explorador & Corda', settings: ['medieval'], defaultBonus: 0, summary: 'Suprimentos essenciais de viagem.' },

  // Contemporâneo
  { id: 't_con_1', name: 'Gravador & Crachá de Imprensa', settings: ['contemporaneo', 'terror_oculto'], defaultBonus: 0, summary: 'Abre portas e registra confissões.' },
  { id: 't_con_2', name: 'Smartphone com Acesso a Bancos de Dados', settings: ['contemporaneo'], defaultBonus: 1, summary: 'Pesquisa instantânea (+1d em investigação).' },
  { id: 't_con_3', name: 'Kit de Primeiros Socorros Completo', settings: ['contemporaneo', 'terror_oculto'], defaultBonus: 1, summary: '+1d para estabilizar feridos.' },
  { id: 't_con_4', name: 'Carro Esportivo Tunado', settings: ['contemporaneo'], defaultBonus: 1, summary: '+1d em perseguições urbanas.' },
  { id: 't_con_5', name: 'Lanterna Tática', settings: ['contemporaneo', 'terror_oculto'], defaultBonus: 0, summary: 'Ilumina locais escuros e ofusca rivais.' },

  // Terror / Ocultismo
  { id: 't_ter_1', name: 'Grimório de Bolso & Giz Ritual', settings: ['terror_oculto'], defaultBonus: 1, summary: '+1d em testes de ocultismo e círculos.' },
  { id: 't_ter_2', name: 'Amuleto de Proteção Antigo', settings: ['terror_oculto'], defaultBonus: 1, summary: '+1d para resistir a influências sombrias.' },
  { id: 't_ter_3', name: 'Câmera Analógica Sensível', settings: ['terror_oculto'], defaultBonus: 1, summary: 'Revela anomalias invisíveis a olho nu.' },
  { id: 't_ter_4', name: 'Sal Grosso & Água Benta', settings: ['terror_oculto'], defaultBonus: 0, summary: 'Ferramenta básica contra entidades.' },

  // Sci-Fi
  { id: 't_sci_1', name: 'Pistola Blaster Calibrada', settings: ['scifi'], defaultBonus: 1, summary: '+1d em tiroteios espaciais.' },
  { id: 't_sci_2', name: 'Scanner Multiespectral', settings: ['scifi'], defaultBonus: 1, summary: '+1d para analisar formas de vida e tecnologia.' },
  { id: 't_sci_3', name: 'Kit de Ferramentas de Gravidade Zero', settings: ['scifi'], defaultBonus: 1, summary: '+1d em reparos de nave.' },
  { id: 't_sci_4', name: 'Comunicador Subespacial', settings: ['scifi'], defaultBonus: 0, summary: 'Comunicação entre órbita e superfície.' },

  // Cyberpunk
  { id: 't_cyb_1', name: 'Cyberdeck Militar', settings: ['cyberpunk'], defaultBonus: 2, summary: 'Deck topo de linha (+2d em invasões).' },
  { id: 't_cyb_2', name: 'Katana Monofio', settings: ['cyberpunk'], defaultBonus: 1, summary: 'Corte preciso (+1d em combate próximo).' },
  { id: 't_cyb_3', name: 'Drone Espião Silencioso', settings: ['cyberpunk'], defaultBonus: 1, summary: '+1d em vigilância e reconhecimento.' },
  { id: 't_cyb_4', name: 'Jaqueta Blindada Neon', settings: ['cyberpunk'], defaultBonus: 0, summary: 'Estilo e proteção básica nas ruas.' },

  // Pulp
  { id: 't_pul_1', name: 'Chicote de Couro Trançado', settings: ['pulp'], defaultBonus: 1, summary: '+1d em acrobacias e desarmes.' },
  { id: 't_pul_2', name: 'Revólver .38 de Expedição', settings: ['pulp'], defaultBonus: 0, summary: 'Confiável em qualquer selva ou deserto.' },
  { id: 't_pul_3', name: 'Bússola & Diário de Campo', settings: ['pulp'], defaultBonus: 1, summary: '+1d em navegação e decifração.' },
  { id: 't_pul_4', name: 'Óculos de Aviador & Jaqueta', settings: ['pulp'], defaultBonus: 0, summary: 'Ferramenta clássica de pilotos.' },
];

export function createEmptyRisusSheetData(
  characterName = 'Novo Personagem',
  setting: CampaignSetting = 'medieval'
): RisusSheetData {
  const settingCliches = RISUS_CATALOG_CLICHES.filter((c) => c.settings.includes(setting));
  const settingTools = RISUS_CATALOG_TOOLS.filter((t) => t.settings.includes(setting));
  const c1 = settingCliches[0];
  const c2 = settingCliches[1];
  const c3 = settingCliches[2];
  const c4 = settingCliches[3];
  const t1 = settingTools[0];

  return {
    name: characterName,
    description: '',
    cliches: [
      { id: 'cl_1', name: c1?.name || 'Clichê Primário', maxDice: 4, currentDice: 4, primary: true },
      { id: 'cl_2', name: c2?.name || 'Clichê Secundário', maxDice: 3, currentDice: 3, primary: false },
      { id: 'cl_3', name: c3?.name || 'Talento Extra', maxDice: 2, currentDice: 2, primary: false },
      { id: 'cl_4', name: c4?.name || 'Hobby / Curiosidade', maxDice: 1, currentDice: 1, primary: false },
    ],
    tools: t1 ? [{ id: 'tool_1', name: t1.name, bonus: t1.defaultBonus }] : [],
    circumstantialBonus: 0,
    luckyShots: 0,
    hooksAndTales: '',
  };
}

export const RISUS_RULES_CARDS: RulesCard[] = [
  {
    id: 'risus-core',
    category: 'Regras Básicas',
    title: 'Testes & Números Alvo',
    summary: 'Selecione Clichê(s) e Ferramenta(s) na ficha e compare a soma dos d6 ao Número Alvo.',
    bullets: [
      'Criação: 10 dados distribuídos entre Clichês (máximo inicial 4 dados em qualquer Clichê).',
      '1d = Amador | 2d = Prática | 3d = Profissional | 4d = Especialista | 5d = Mestre | 6d = Lenda.',
      'Sem suas Ferramentas do Ofício: role metade dos dados (arredondado para cima).',
      'Equipamentos Especiais (Bonus-Dice Gear): somam +1d, +2d ou mais quando usados.',
    ],
    table: {
      headers: ['Alvo', 'Dificuldade'],
      rows: [
        ['5', 'Moleza — desafio apenas para amadores'],
        ['10', 'Desafio profissional'],
        ['15', 'Heroico ou arriscado'],
        ['20', 'Mestre / quase sobre-humano'],
        ['30', 'Sobre-humano / impossível'],
      ],
    },
    tags: ['alvo', 'd6', 'cliche', 'ferramenta', 'teste'],
  },
  {
    id: 'risus-combat',
    category: 'Combate & Disputas',
    title: 'Disputas Diretas & Clichê Inadequado',
    summary: 'Luta, debate, corrida, duelo mágico ou sedução usam a mesma mecânica.',
    bullets: [
      'Ambos os lados rolam seus Clichês relevantes. Quem tirar menos perde 1 dado do Clichê usado.',
      'Chegou a 0 dados em um Clichê em combate? Você foi derrotado e o vencedor decide seu destino.',
      'Clichê Inadequado: se usar um Clichê criativo/inesperado e vencer a rodada, o oponente perde 3 dados de uma vez!',
      'Pump (Bombar Clichê): você pode somar dados extras por 1 rodada, mas perde essa mesma quantidade de dados logo após o teste.',
    ],
    tags: ['combate', 'disputa', 'inadequado', 'dano', 'pump'],
  },
  {
    id: 'risus-advancement',
    category: 'Evolução (v2.01)',
    title: 'Evolução de Personagem (Character Advancement)',
    summary: 'Risus não usa níveis nem XP! A evolução acontece rolando os dados do Clichê (todos pares = +1d).',
    bullets: [
      'Regra Padrão (Completa): Ao fim da aventura/sessão, role cada Clichê desafiado (usando o valor cheio, sem ferimentos). Se TODOS os dados caírem pares (2, 4 ou 6), o Clichê sobe +1 dado permanente (máx. 6).',
      'Variante Long-Haul (Parcial): Em vez de rolar todos os Clichês desafiados, escolha apenas 1 Clichê para tentar evoluir.',
      'Aprendendo Novo Clichê (Adding New Clichés): O jogador pode abrir mão de subir o Clichê existente e aplicar o dado ganho para criar/aumentar um novo Clichê.',
      'Mid-Game Leaps: Quando um jogador faz algo espetacular na mesa, o Narrador pode conceder uma rolagem instantânea de evolução no meio da sessão!',
    ],
    tags: ['evolucao', 'advancement', 'long-haul', 'midgame', 'leap', 'novo cliche', 'pares'],
  },
  {
    id: 'risus-teams',
    category: 'Equipes',
    title: 'Equipes de Personagens & Hordas (Grunt-Squads)',
    summary: 'Aliados podem atuar como uma única unidade sob um Líder de Equipe.',
    bullets: [
      'Líder de Equipe rola seu Clichê completo; aliados somam apenas os dados que caírem 6.',
      'Se a equipe perder a rodada, um membro voluntário pode sofrer o dobro da perda para dar o dobro de dados ao Líder na próxima rodada (Vingança!).',
      'Hordas (Grunt-Squads): grupos de inimigos menores são representados por um único Clichê (ex: Horda de Esqueletos 7d).',
    ],
    tags: ['equipe', 'team', 'horda', 'lider'],
  },
];
