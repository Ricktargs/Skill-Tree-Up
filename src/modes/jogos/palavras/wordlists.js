// =========================================================
// 📚 PALAVRAS DOS JOGOS (Palavreando, Caça-palavras, Digitação)
// Listas próprias do ORBE-G. As palavras ficam com acento para mostrar;
// para jogar, tudo é comparado sem acento (á = a, ç = c).
// =========================================================

/** sem acento, maiúsculas: "Ação" → "ACAO" */
export const plain = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase();

/* ---------- dia do jogo: vira junto com as Missões (às 4h da manhã) ---------- */
export const DAY_START_HOUR = 4;
const gameDate = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(x.getHours() - DAY_START_HOUR);
  return x;
};
export const dayKey = (d = new Date()) => {
  const x = gameDate(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const dayNumber = (d = new Date()) => {
  const x = gameDate(d);
  return Math.floor(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 86400000);
};
/** quanto falta para a próxima virada (texto 00:00:00) */
export const untilNextDay = (now = new Date()) => {
  const next = new Date(now);
  next.setHours(DAY_START_HOUR, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  const s = Math.max(0, Math.floor((next - now) / 1000));
  return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
/** dia anterior (chave), para a sequência 🔥 */
export const prevDayKey = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  const x = new Date(y, m - 1, d - 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const brDay = (key) => key.split('-').reverse().join('/');
/** sorteio que sempre dá o mesmo resultado para a mesma semente */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const shuffled = (arr, rnd) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* =========================================================
   🟩 PALAVREANDO — respostas (palavras comuns de 5 letras)
   ========================================================= */
const RAW_ANSWERS = `
amigo livro mundo tempo terra vento fruta festa praia sonho noite tarde carta papel lápis
calor chuva nuvem campo flores verde preto branco
carro barco trem? avião ponte porta janela
mesa? cadeira
peixe gatos? leite queijo pão?
bolsa sorte forte fraco nobre doce? amora limão melão manga
banho corpo braço perna cabeça olhos
plano ideia mente força poder ritmo
canto dança samba violão piano flauta
vidro metal ferro pedra areia barro
morro serra vales? ilhas? oceano
feliz alegre calmo bravo justo sábio
viver andar falar ouvir comer beber dormir sorrir
nadar pular jogar ganhar perder estudar
treino honra glória vitória
museu teatro cinema escola tenda
fazer saber poder querer
tigre zebra cobra pombo corvo touro burro coala panda
chave senha marca sinal fundo topo? meio? lado?
banco bolso bolha bomba bloco
claro clima cliente
dente nariz boca? orelha
fogão forno panela garfo prato copo? xícara
roupa saia? calça meias botas tênis
couro linho seda? lã?
verbo frase texto poema conto lenda mitos
norte leste oeste
março abril junho julho
manhã tarde
risco traço curva reta? ponto
cesto caixa barra fresta
grama folha galho tronco raiz? semente
ninho ovos? pena? asas
estrela cometa lua? sol? astro órbita
gente povo? nação pátria
pausa tecla mouse? fonte
regra limite teste prova nota?
jovem velho idoso
aroma sabor gosto cheiro
época anual
canoa remo? vela? âncora porto cais?
`;
const RAW_EXTRA = `
abelha? abrir acaso achar acima adiar afago agora agudo aguia ainda ajuda alado algum aliás altar alto? aluno amado ameno amplo andar anelo anexo anjos antes anual apelo apoio aquem arcos areal arena armas aroma arroz artes assim atlas atual atrás audaz autor aviso azeda azuis
bacia baile baixo balde banda barão barba barra bater beijo belos bicho bingo bispo blusa bocas bolas bolos bonde bones borda brasa breve briga brisa bruxa bucho bufão busca
cabos cacau caixa calda calma camas canal canil canto capas capaz carne casas casca causa cauda cedro cegos cegar ceias cenas censo certo chato cheia chefe chega chuva cinco cinto cisne citar civil coisa colar comum conde copos corda corte couve covas cravo credo creme criar crime cruel cubos cuida culpa curso custo
damas datas dedos deixa denso desde deusa dever dicas digno disco ditar diabo divas dizer dobra dores drama duelo dueto dunas durar
ecoar efeito eixos elite emoji enfim entre envio época ervas errar escada esses estar etapa euros exame exato expor extra
facas faixa falta fardo farol fases fatal fatia fauna favor fazer febre feixe feito feliz fenda feroz ferro festa fibra ficar figos filme final firma fiscal fixar fluxo focar folga fones fonte forca forma forro fosco fotos frase frear frete frevo frios frota fugir fumar fundo furar fusão
gaita galos ganso garra gases gasto gatas gemas geral gesto girar gizes globo golpe gordo gorro gotas grade grato grave graxa grego grilo grito grupo gruta guiar
haste hiato hinos horas horta hotel humor
iates idade ideal idoso igual imune irmão istmo
jacas jaula jeito joias jogos jovem juros justa
lagos laços lamas lança largo larva laser lavar leque lenço lento leque lerdo letra levar lhama licor lidar ligar limbo lindo linha lista litro livre local lojas longe lotes louça louro lucro lugar luvas luzes
macio magia magro maior malas mamão manso mapas marco massa matar mecha medir medos meios menor menta mesmo metro miolo mirar misto mitos moeda moita molde monge moral morno morte mosca motor mover mudar multa museu musgo
nadar naipe natal navio negar nervo nesta neves nichos ninar nível nobre noção norma nossa novas nudez nunca
obras ocupa odiar oeste olhar ombro ondas ontem opaco optar ordem ostra ousar outro ouvir oxalá
pacto padre pagar palco palma pampa pardo parte passo pasta patos pavão pedal peito peras perto pesca pesos piada pilha pinho pipas pirão pista placa plena pluma pobre podar poema polvo pomar porco posse potes pouco praça prado prazo prego presa preso prima prosa puxar
quase queda quero quilo quina quota
rabos radar raiva ramal ramos rampa rapaz raros razão recife redes regar reino reles relva remar rendas renda resto retas rever rezar ricos rifas rimar risco riste rocha rodas rolar roque rosas rotas rouco rublo rumor rural russo
sabão sacar salão salsa salto santo sapos seção sedas seita selar selva senso serra setor sexta sigla silva sinos sobra socar solar soldo somar sopro sorte suave subir sujar sumir super suíno surdo susto
tabua taças tacos talão talco talha tanto tapar tarde taxas teias telas temas tenaz tenor tenso terço termo tetos tiara tigre times tinta tipos tirar tocar todos tomar tonto torre tosse total traje trama trapo trevo tribo trigo tropa tumba turma turvo
uivar ultra única unhas união untar urnas urubu usado usina útero uvas?
vagar vagas vaiar valer valor vapor varal vasos vazio velar velho venda vento verba verde verão vespa véspera vezes vidas vigor vilas vinho virar vírus visão viver vizir voar? volta votos vozes vulto
xampu xeque xerox
zebra zelar zinco zonas zumbi
`;
const words = (raw) => [...new Set(raw.split(/\s+/).map((w) => w.trim().replace(/\?$/, '')).filter(Boolean))];
// só as de 5 letras (sem contar acento)
const five = (list) => list.filter((w) => /^[A-Z]{5}$/.test(plain(w)));
export const ANSWERS = five(words(RAW_ANSWERS));
/** palavras que valem como tentativa (sem acento) */
export const ALLOWED = new Set([...ANSWERS, ...five(words(RAW_EXTRA))].map(plain));

/** palavra do dia (a mesma ordem embaralhada para todo mundo) */
export function wordOfDay(d = new Date()) {
  const order = shuffled(ANSWERS, seeded(20261209));
  return order[((dayNumber(d) % order.length) + order.length) % order.length];
}

/* =========================================================
   🔎 CAÇA-PALAVRAS — temas (um por dia)
   ========================================================= */
export const THEMES = [
  { name: 'Frutas', icon: '🍎', words: 'abacaxi banana morango laranja melancia goiaba limão manga uva kiwi pêssego ameixa caju acerola' },
  { name: 'Animais', icon: '🦁', words: 'elefante girafa cachorro coelho tartaruga leão macaco golfinho coruja raposa jacaré baleia formiga pinguim' },
  { name: 'Profissões', icon: '👩‍⚕️', words: 'médico professor bombeiro padeiro pintor piloto advogado dentista músico cozinheiro carteiro arquiteto' },
  { name: 'Cores', icon: '🎨', words: 'vermelho amarelo azul verde laranja roxo rosa marrom cinza branco preto dourado violeta' },
  { name: 'Esportes', icon: '⚽', words: 'futebol vôlei basquete natação tênis corrida ciclismo judô xadrez surfe skate boxe handebol' },
  { name: 'Natureza', icon: '🌿', words: 'floresta montanha cachoeira rio oceano deserto vulcão campo lago caverna praia pântano savana' },
  { name: 'Cozinha', icon: '🍳', words: 'panela frigideira colher garfo faca prato fogão forno tigela concha xícara peneira batedor' },
  { name: 'Música', icon: '🎵', words: 'violão piano bateria flauta guitarra violino tambor sanfona harpa canto ritmo melodia acorde' },
  { name: 'Corpo humano', icon: '🫀', words: 'coração cérebro pulmão braço perna joelho ombro cotovelo dedo nariz orelha estômago costas' },
  { name: 'Escola', icon: '🏫', words: 'caderno lápis borracha mochila régua apontador quadro estojo livro professor recreio prova aluno' },
  { name: 'Tecnologia', icon: '💻', words: 'computador teclado internet celular tela mouse programa robô bateria câmera aplicativo nuvem senha' },
  { name: 'Emoções', icon: '😊', words: 'alegria tristeza saudade medo raiva calma esperança amor orgulho coragem gratidão paciência surpresa' },
  { name: 'Casa', icon: '🏠', words: 'janela porta telhado cozinha quarto sala banheiro escada varanda jardim garagem sofá cortina' },
  { name: 'Transportes', icon: '🚗', words: 'carro ônibus bicicleta avião navio trem metrô moto caminhão barco foguete helicóptero patinete' },
  { name: 'Clima', icon: '⛅', words: 'chuva trovão relâmpago neve vento nuvem garoa granizo arco íris neblina calor frio tempestade' },
  { name: 'Mar', icon: '🌊', words: 'onda areia concha estrela coral tubarão polvo baleia âncora farol barco marinheiro sereia' },
  { name: 'Espaço', icon: '🚀', words: 'planeta estrela galáxia cometa foguete astronauta satélite órbita lua sol meteoro nebulosa universo' },
  { name: 'Estudos', icon: '📚', words: 'leitura resumo revisão foco disciplina caderno flashcard pomodoro meta tarefa hábito progresso' },
  { name: 'Fantasia', icon: '🧙', words: 'dragão castelo mago espada escudo poção feitiço reino cavaleiro elfo tesouro masmorra varinha' }
].map((t) => ({ ...t, words: words(t.words).filter((w) => plain(w).replace(/[^A-Z]/g, '').length >= 3 && plain(w).replace(/[^A-Z]/g, '').length <= 11) }));

export const themeOfDay = (d = new Date()) => {
  const order = shuffled(THEMES, seeded(777));
  return order[((dayNumber(d) % order.length) + order.length) % order.length];
};

/* =========================================================
   ⌨️ DIGITAÇÃO — frases prontas do ORBE-G
   ========================================================= */
export const ORBE_PHRASES = [
  'Um pouco todo dia vale mais do que muito de vez em quando.',
  'Comece pequeno, termine o que começou e celebre o progresso.',
  'Foco é escolher uma coisa e dizer não para as outras por um tempo.',
  'O hábito de hoje é a habilidade de amanhã.',
  'Errar faz parte do caminho; desistir é que interrompe a jornada.',
  'Revisar o que você aprendeu é plantar a mesma semente duas vezes.',
  'Organize o dia antes que o dia organize você.',
  'Cada tarefa concluída é uma pedra a mais no seu castelo.',
  'Descansar também é parte do treino, não um prêmio por ele.',
  'A constância transforma um esforço pequeno em uma grande conquista.',
  'Quem anota as ideias não perde tempo tentando lembrar delas.',
  'Dê um passo de cada vez e olhe para trás só para ver o quanto andou.',
  'Aprender algo novo começa com a coragem de ser iniciante.',
  'Vinte e cinco minutos de foco podem mudar o rumo de uma tarde.',
  'Seu futuro agradece cada minuto que vocête hoje.',
  'Metas claras deixam o próximo passo sempre à vista.',
  'Não compare o seu começo com o meio da jornada de outra pessoa.',
  'Respire fundo, escolha a próxima tarefa e siga em frente.',
  'O conhecimento cresce como uma árvore: devagar e para cima.',
  'Disciplina é lembrar do que você quer de verdade.',
  'Uma página por dia ainda é um livro inteiro no fim do ano.',
  'Celebre as pequenas vitórias; elas constroem as grandes.',
  'Quando a motivação acabar, deixe a rotina fazer o trabalho.',
  'Escrever organiza o pensamento e acalma a mente.',
  'Todo mestre já foi aprendiz um dia.'
];
