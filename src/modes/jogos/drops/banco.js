// =========================================================
// DROPS IDIOMAS: o banco de palavras e frases
// Uma linha por palavra: desenho|português|inglês|espanhol
// • "/" separa respostas que também valem (a primeira é a que aparece).
// • Lado vazio: a palavra só existe no outro idioma (falsos amigos).
// • O id sai do português dentro do tema: mudar o português de uma linha
//   (ou a ordem das frases) faz o progresso dela recomeçar. Acrescentar é livre.
// =========================================================
import { EMPTY } from './pastas.js';

export const LANGS = {
  en: { id: 'en', name: 'Inglês', short: 'EN', voices: [['en-US', 'Americano'], ['en-GB', 'Britânico']] },
  es: { id: 'es', name: 'Espanhol', short: 'ES', voices: [['es-ES', 'Espanha'], ['es-MX', 'México']] }
};

const RAW = [
  {
    id: 'basico', name: 'Primeiras palavras', icon: '👋', color: '#4dabf7', level: 1,
    words: `
👋|olá|hello/hi|hola
🚶|tchau|goodbye/bye|adiós/chau
🙏|por favor|please|por favor
💐|obrigado|thank you/thanks|gracias
🤗|de nada|you're welcome|de nada
😔|desculpa|sorry|perdón/lo siento
👍|sim|yes|sí
👎|não|no|no
🌅|bom dia|good morning|buenos días
🌙|boa noite|good night|buenas noches
🆘|ajuda|help|la ayuda
📛|nome|name|el nombre
❓|pergunta|question|la pregunta
💡|resposta|answer|la respuesta`,
    phrases: `
Qual é o seu nome?|What is your name?|¿Cómo te llamas?
Prazer em conhecer você|Nice to meet you|Mucho gusto en conocerte
Eu não entendo|I don't understand|No entiendo nada
Você pode repetir, por favor?|Can you repeat, please?|¿Puedes repetir, por favor?`
  },
  {
    id: 'pessoas', name: 'Família e pessoas', icon: '👨‍👩‍👧', color: '#f783ac', level: 1,
    words: `
👩|mãe|mother/mom|la madre/mamá
👨|pai|father/dad|el padre/papá
👶|bebê|baby|el bebé
👧|irmã|sister|la hermana
👦|irmão|brother|el hermano
👵|avó|grandmother/grandma|la abuela
👴|avô|grandfather/grandpa|el abuelo
👭|amigo|friend|el amigo
👰|esposa|wife|la esposa/mujer
🤵|marido|husband|el esposo/marido
🧒|criança|child/kid|el niño
👪|família|family|la familia
🧑‍🤝‍🧑|vizinho|neighbor/neighbour|el vecino
💑|casal|couple|la pareja`,
    phrases: `
Esta é a minha família|This is my family|Esta es mi familia
Eu tenho dois irmãos|I have two brothers|Tengo dos hermanos
Minha irmã mora aqui|My sister lives here|Mi hermana vive aquí
Quem é o seu melhor amigo?|Who is your best friend?|¿Quién es tu mejor amigo?`
  },
  {
    id: 'comida', name: 'Comida', icon: '🍎', color: '#ff6b6b', level: 1,
    words: `
🍎|maçã|apple|la manzana
🍌|banana|banana|el plátano/la banana
🍓|morango|strawberry|la fresa/frutilla
🍊|laranja (fruta)|orange|la naranja
🍇|uva|grape|la uva
🍍|abacaxi|pineapple|la piña/ananá
🍞|pão|bread|el pan
🧀|queijo|cheese|el queso
🥚|ovo|egg|el huevo
🍗|frango|chicken|el pollo
🥩|carne|meat|la carne
🐟|peixe|fish|el pescado
🍚|arroz|rice|el arroz
🥔|batata|potato|la patata/papa
🥕|cenoura|carrot|la zanahoria
🍅|tomate|tomato|el tomate
🧅|cebola|onion|la cebolla
🧄|alho|garlic|el ajo
🍰|bolo|cake|el pastel/la torta
🍫|chocolate|chocolate|el chocolate`,
    phrases: `
Eu estou com fome|I am hungry|Tengo mucha hambre
Eu quero comer uma maçã|I want to eat an apple|Quiero comer una manzana
O pão está muito bom|The bread is very good|El pan está muy bueno
Ela não come carne|She doesn't eat meat|Ella no come carne`
  },
  {
    id: 'cozinha', name: 'Bebidas e cozinha', icon: '☕', color: '#e8890c', level: 1,
    words: `
💧|água|water|el agua
☕|café|coffee|el café
🍵|chá|tea|el té
🥛|leite|milk|la leche
🧃|suco|juice|el jugo/zumo
🍺|cerveja|beer|la cerveza
🍷|vinho|wine|el vino
🧊|gelo|ice|el hielo
🧂|sal|salt|la sal
🍯|mel|honey|la miel
🍴|garfo|fork|el tenedor
🔪|faca|knife|el cuchillo
🥄|colher|spoon|la cuchara
🍽️|prato|plate/dish|el plato
🍳|frigideira|frying pan/pan|la sartén
🌶️|pimenta|pepper|el chile/ají`,
    phrases: `
Um café com leite, por favor|A coffee with milk, please|Un café con leche, por favor
Você quer beber água?|Do you want to drink water?|¿Quieres beber agua?
A conta, por favor|The check, please|La cuenta, por favor
Eu gosto de chá sem açúcar|I like tea without sugar|Me gusta el té sin azúcar`
  },
  {
    id: 'casa', name: 'Casa', icon: '🏠', color: '#20c997', level: 1,
    words: `
🏠|casa|house/home|la casa
🚪|porta|door|la puerta
🪟|janela|window|la ventana
🛏️|cama|bed|la cama
🪑|cadeira|chair|la silla
🛋️|sofá|couch/sofa|el sofá
🚿|chuveiro|shower|la ducha
🚽|vaso sanitário|toilet|el inodoro/váter
🪞|espelho|mirror|el espejo
🔑|chave|key|la llave
💡|lâmpada|light bulb/bulb|la bombilla/el foco
🧹|vassoura|broom|la escoba
🧼|sabonete|soap|el jabón
🕯️|vela|candle|la vela
🗑️|lixo|trash/garbage|la basura
🪴|planta|plant|la planta`,
    phrases: `
Onde está a chave?|Where is the key?|¿Dónde está la llave?
Feche a porta, por favor|Close the door, please|Cierra la puerta, por favor
A janela está aberta|The window is open|La ventana está abierta
Eu fico em casa hoje|I stay at home today|Hoy me quedo en casa`
  },
  {
    id: 'animais', name: 'Animais', icon: '🐶', color: '#a9744f', level: 1,
    words: `
🐶|cachorro|dog|el perro
🐱|gato|cat|el gato
🐴|cavalo|horse|el caballo
🐮|vaca|cow|la vaca
🐷|porco|pig|el cerdo/chancho
🐔|galinha|chicken/hen|la gallina
🐦|pássaro|bird|el pájaro
🐰|coelho|rabbit/bunny|el conejo
🐭|rato|mouse|el ratón
🦁|leão|lion|el león
🐻|urso|bear|el oso
🐵|macaco|monkey|el mono
🐘|elefante|elephant|el elefante
🐍|cobra|snake|la serpiente/culebra
🦋|borboleta|butterfly|la mariposa
🐝|abelha|bee|la abeja
🐢|tartaruga|turtle|la tortuga
🐺|lobo|wolf|el lobo`,
    phrases: `
O cachorro está dormindo|The dog is sleeping|El perro está durmiendo
Eu tenho um gato preto|I have a black cat|Tengo un gato negro
O pássaro pode voar|The bird can fly|El pájaro puede volar
Ela tem medo de cobras|She is afraid of snakes|Ella tiene miedo a las serpientes`
  },
  {
    id: 'cores', name: 'Cores e formas', icon: '🎨', color: '#be4bdb', level: 1,
    words: `
🔴|vermelho|red|rojo
🔵|azul|blue|azul
🟢|verde|green|verde
🟡|amarelo|yellow|amarillo
🟠|laranja (cor)|orange|naranja/anaranjado
🟣|roxo|purple|morado/violeta
🟤|marrom|brown|marrón/café
⚫|preto|black|negro
⚪|branco|white|blanco
🌸|rosa|pink|rosa/rosado
🌈|arco-íris|rainbow|el arcoíris
🔺|triângulo|triangle|el triángulo
⭐|estrela|star|la estrella
❤️|coração|heart|el corazón`,
    phrases: `
Qual é a sua cor favorita?|What is your favorite color?|¿Cuál es tu color favorito?
O céu está azul|The sky is blue|El cielo está azul
Ela tem um carro vermelho|She has a red car|Ella tiene un coche rojo`
  },
  {
    id: 'corpo', name: 'Corpo e saúde', icon: '💪', color: '#fa5252', level: 1,
    words: `
🗣️|cabeça|head|la cabeza
👁️|olho|eye|el ojo
👂|orelha|ear|la oreja
👃|nariz|nose|la nariz
👄|boca|mouth|la boca
🦷|dente|tooth|el diente
✋|mão|hand|la mano
💪|braço|arm|el brazo
🦵|perna|leg|la pierna
🦶|pé|foot|el pie
💇|cabelo|hair|el pelo/cabello
🧠|cérebro|brain|el cerebro
🦴|osso|bone|el hueso
🩸|sangue|blood|la sangre
🤒|febre|fever|la fiebre
💊|remédio|medicine|la medicina/el medicamento
👩‍⚕️|médica|doctor|la doctora/médica
🏥|hospital|hospital|el hospital`,
    phrases: `
Eu estou com dor de cabeça|I have a headache|Me duele la cabeza
Eu preciso de um médico|I need a doctor|Necesito un médico
Lave as mãos|Wash your hands|Lávate las manos
Você está se sentindo bem?|Are you feeling well?|¿Te sientes bien?`
  },
  {
    id: 'numeros', name: 'Números', icon: '🔢', color: '#4c6ef5', level: 1,
    words: `
1️⃣|um|one|uno
2️⃣|dois|two|dos
3️⃣|três|three|tres
4️⃣|quatro|four|cuatro
5️⃣|cinco|five|cinco
6️⃣|seis|six|seis
7️⃣|sete|seven|siete
8️⃣|oito|eight|ocho
9️⃣|nove|nine|nueve
🔟|dez|ten|diez
💯|cem|one hundred/a hundred/hundred|cien
0️⃣|zero|zero|cero
🥇|primeiro|first|primero
🥈|segundo (posição)|second|segundo`,
    phrases: `
Quanto custa isso?|How much is this?|¿Cuánto cuesta esto?
Eu tenho vinte anos|I am twenty years old|Tengo veinte años
Qual é o seu número?|What is your number?|¿Cuál es tu número?`
  },
  {
    id: 'roupas', name: 'Roupas', icon: '👕', color: '#15aabf', level: 2,
    words: `
👕|camiseta|t-shirt|la camiseta/playera
👔|camisa|shirt|la camisa
👖|calça|pants/trousers|los pantalones/el pantalón
👗|vestido|dress|el vestido
🧥|casaco|coat|el abrigo
👟|tênis|sneakers/trainers|las zapatillas/los tenis
👞|sapato|shoe|el zapato
👢|bota|boot|la bota
🧦|meia|sock|el calcetín/la media
🧢|boné|cap|la gorra
👒|chapéu|hat|el sombrero
🧣|cachecol|scarf|la bufanda
🧤|luva|glove|el guante
👓|óculos|glasses|las gafas/los lentes
⌚|relógio de pulso|watch|el reloj
💍|anel|ring|el anillo
👜|bolsa|purse/bag/handbag|el bolso/la cartera
☂️|guarda-chuva|umbrella|el paraguas`,
    phrases: `
Esta camisa é muito grande|This shirt is too big|Esta camisa es muy grande
Eu preciso de sapatos novos|I need new shoes|Necesito zapatos nuevos
Posso experimentar?|Can I try it on?|¿Me lo puedo probar?`
  },
  {
    id: 'natureza', name: 'Natureza e clima', icon: '🌿', color: '#40c057', level: 2,
    words: `
☀️|sol|sun|el sol
🌙|lua|moon|la luna
☁️|nuvem|cloud|la nube
🌧️|chuva|rain|la lluvia
❄️|neve|snow|la nieve
💨|vento|wind|el viento
⛈️|tempestade|storm|la tormenta
🌳|árvore|tree|el árbol
🌹|flor|flower|la flor
🍃|folha|leaf|la hoja
⛰️|montanha|mountain|la montaña
🌊|onda|wave|la ola
🏖️|praia|beach|la playa
🏝️|ilha|island|la isla
🏞️|rio|river|el río
🌲|floresta|forest/woods|el bosque
🔥|fogo|fire|el fuego
🌍|terra|earth|la tierra
🪨|pedra|stone/rock|la piedra
🏜️|deserto|desert|el desierto`,
    phrases: `
Hoje está muito frio|It is very cold today|Hoy hace mucho frío
Vai chover amanhã|It will rain tomorrow|Mañana va a llover
Vamos à praia|Let's go to the beach|Vamos a la playa
Como está o tempo?|How is the weather?|¿Qué tiempo hace?`
  },
  {
    id: 'cidade', name: 'Cidade e compras', icon: '🏙️', color: '#7950f2', level: 2,
    words: `
🏙️|cidade|city/town|la ciudad
🛣️|estrada|road|la carretera
🌉|ponte|bridge|el puente
🏦|banco|bank|el banco
🏫|escola|school|la escuela/el colegio
⛪|igreja|church|la iglesia
🏪|loja|store/shop|la tienda
🛒|supermercado|supermarket|el supermercado
🍔|restaurante|restaurant|el restaurante
📚|biblioteca|library|la biblioteca
🎬|cinema|movie theater/cinema|el cine
👮|polícia|police|la policía
🚒|bombeiro|firefighter|el bombero
💵|dinheiro|money|el dinero
💳|cartão|card|la tarjeta
🎁|presente|gift/present|el regalo
🏷️|preço|price|el precio
🚦|semáforo|traffic light|el semáforo`,
    phrases: `
Onde fica o banheiro?|Where is the bathroom?|¿Dónde está el baño?
Eu estou só olhando|I am just looking|Solo estoy mirando
Vire à direita na esquina|Turn right at the corner|Gira a la derecha en la esquina
É muito caro|It is too expensive|Es demasiado caro`
  },
  {
    id: 'viagem', name: 'Viagem e transporte', icon: '✈️', color: '#339af0', level: 2,
    words: `
✈️|avião|airplane/plane|el avión
🚗|carro|car|el coche/carro/auto
🚌|ônibus|bus|el autobús/bus
🚆|trem|train|el tren
🚲|bicicleta|bicycle/bike|la bicicleta/bici
🏍️|moto|motorcycle/motorbike|la moto
🚢|navio|ship|el barco
🚕|táxi|taxi/cab|el taxi
🧳|mala|suitcase|la maleta/valija
🛂|passaporte|passport|el pasaporte
🗺️|mapa|map|el mapa
🏨|hotel|hotel|el hotel
🎫|bilhete|ticket|el billete/boleto
🏕️|acampamento|camp/camping|el campamento
📷|câmera|camera|la cámara
⛽|gasolina|gas/gasoline/petrol|la gasolina
🧭|direção|direction|la dirección
⚓|porto|port/harbor|el puerto`,
    phrases: `
Que horas sai o trem?|What time does the train leave?|¿A qué hora sale el tren?
Eu tenho uma reserva|I have a reservation|Tengo una reserva
Eu perdi a minha mala|I lost my suitcase|Perdí mi maleta
Quanto tempo demora?|How long does it take?|¿Cuánto tiempo tarda?`
  },
  {
    id: 'tempo', name: 'Tempo e calendário', icon: '⏰', color: '#f59f00', level: 2,
    words: `
⏰|hora|hour|la hora
⏱️|minuto|minute|el minuto
📅|dia|day|el día
🗓️|semana|week|la semana
📆|mês|month|el mes
🎆|ano|year|el año
☀️|hoje|today|hoy
🌄|manhã|morning|la mañana
🌇|tarde|afternoon|la tarde
🌃|noite|night|la noche
⏪|ontem|yesterday|ayer
⏩|amanhã|tomorrow|mañana
🔁|sempre|always|siempre
🚫|nunca|never|nunca/jamás
⏳|agora|now|ahora
🌻|verão|summer|el verano
⛄|inverno|winter|el invierno
🌷|primavera|spring|la primavera
🍂|outono|fall/autumn|el otoño
🎂|aniversário|birthday|el cumpleaños`,
    phrases: `
Que horas são?|What time is it?|¿Qué hora es?
Até amanhã|See you tomorrow|Nos vemos mañana
Eu acordo cedo todo dia|I wake up early every day|Me despierto temprano todos los días
Feliz aniversário para você|Happy birthday to you|Feliz cumpleaños a ti`
  },
  {
    id: 'verbos', name: 'Verbos do dia a dia', icon: '🏃', color: '#12b886', level: 2,
    words: `
🍽️|comer|to eat|comer
🥤|beber|to drink|beber/tomar
😴|dormir|to sleep|dormir
🏃|correr|to run|correr
🚶|andar|to walk|caminar/andar
📖|ler|to read|leer
✍️|escrever|to write|escribir
🗣️|falar|to speak/to talk|hablar
👂|ouvir|to listen/to hear|escuchar/oír
👀|ver|to see|ver
💼|trabalhar|to work|trabajar
🎮|jogar|to play|jugar
🎓|aprender|to learn|aprender
🧑‍🏫|ensinar|to teach|enseñar
🛍️|comprar|to buy|comprar
🏊|nadar|to swim|nadar
🎤|cantar|to sing|cantar
💃|dançar|to dance|bailar
🧑‍🍳|cozinhar|to cook|cocinar
🚗|dirigir|to drive|conducir/manejar`,
    phrases: `
Eu gosto de ler livros|I like to read books|Me gusta leer libros
Ele trabalha em casa|He works at home|Él trabaja en casa
Eu quero aprender mais|I want to learn more|Quiero aprender más
Você fala português?|Do you speak Portuguese?|¿Hablas portugués?`
  },
  {
    id: 'adjetivos', name: 'Como é?', icon: '📏', color: '#e64980', level: 2,
    words: `
🐘|grande|big/large|grande
🐜|pequeno|small/little|pequeño
🦒|alto|tall|alto
🔥|quente|hot|caliente
🧊|frio|cold|frío
⚡|rápido|fast/quick|rápido
🐌|lento|slow|lento
🆕|novo|new|nuevo
🏚️|velho|old|viejo
💎|caro|expensive|caro
🪙|barato|cheap|barato
💪|forte|strong|fuerte
🪶|leve|light|ligero/liviano
🌸|bonito|beautiful/pretty|bonito/hermoso
🧼|limpo|clean|limpio
🐷|sujo|dirty|sucio
🧩|difícil|difficult/hard|difícil
🍬|doce|sweet|dulce`,
    phrases: `
Esta pergunta é difícil|This question is difficult|Esta pregunta es difícil
A água está fria|The water is cold|El agua está fría
O meu celular é novo|My phone is new|Mi celular es nuevo`
  },
  {
    id: 'emocoes', name: 'Emoções e mente', icon: '🧠', color: '#cc5de8', level: 2,
    words: `
😀|feliz|happy|feliz
😢|triste|sad|triste
😠|bravo|angry/mad|enojado/enfadado
😨|assustado|scared/afraid|asustado
😴|cansado|tired|cansado
😰|preocupado|worried|preocupado
😮|surpreso|surprised|sorprendido
😌|calmo|calm|tranquilo/calmado
🥱|entediado|bored|aburrido
😍|apaixonado|in love|enamorado
🤔|pensamento|thought|el pensamiento
💭|sonho|dream|el sueño
💪|coragem|courage|el valor/coraje
🙏|gratidão|gratitude|la gratitud
🎯|foco|focus|el enfoque/foco
🧘|paz|peace|la paz
🧠|mente|mind|la mente
🌱|crescimento|growth|el crecimiento`,
    phrases: `
Eu estou muito feliz hoje|I am very happy today|Estoy muy feliz hoy
Não se preocupe|Don't worry about it|No te preocupes por eso
Como você se sente?|How do you feel?|¿Cómo te sientes?
Eu acredito em você|I believe in you|Yo creo en ti`
  },
  {
    id: 'trabalho', name: 'Trabalho e estudo', icon: '💼', color: '#a07a3a', level: 3,
    words: `
💼|trabalho|job/work|el trabajo
🤝|reunião|meeting|la reunión
👔|chefe|boss|el jefe
📄|documento|document|el documento
📈|crescimento de vendas|sales growth|el crecimiento de ventas
💰|salário|salary/wage|el salario/sueldo
🎯|meta|goal|la meta/el objetivo
📝|prova|test/exam|el examen
📚|livro|book|el libro
✏️|lápis|pencil|el lápiz
🖊️|caneta|pen|el bolígrafo/la pluma
🎒|mochila|backpack|la mochila
👩‍🎓|estudante|student|la estudiante
👨‍🏫|professor|teacher|el profesor/maestro
📌|tarefa|task|la tarea
🏆|sucesso|success|el éxito
🧑‍💼|empresa|company|la empresa/compañía
⏳|prazo|deadline|el plazo`,
    phrases: `
Eu tenho uma reunião às dez|I have a meeting at ten|Tengo una reunión a las diez
O prazo é amanhã|The deadline is tomorrow|El plazo es mañana
Você pode me ajudar com isso?|Can you help me with this?|¿Puedes ayudarme con esto?
Eu estou procurando emprego|I am looking for a job|Estoy buscando trabajo`
  },
  {
    id: 'tecnologia', name: 'Tecnologia', icon: '💻', color: '#22b8cf', level: 3,
    words: `
💻|computador|computer/laptop|la computadora/el ordenador
📱|celular|cell phone/phone/mobile phone|el celular/móvil
⌨️|teclado|keyboard|el teclado
🖱️|mouse|mouse|el ratón
🖥️|tela|screen|la pantalla
🖨️|impressora|printer|la impresora
🔋|bateria|battery|la batería
🔌|tomada|plug/outlet|el enchufe
🔒|senha|password|la contraseña/clave
📧|e-mail|email|el correo electrónico/correo
📂|pasta|folder|la carpeta
💾|salvar|to save|guardar
⬇️|baixar|to download|descargar
🔍|pesquisar|to search|buscar
🐛|erro|bug/error|el error
☁️|nuvem (dados)|cloud|la nube
🤖|robô|robot|el robot
🌐|rede|network|la red`,
    phrases: `
Esqueci a minha senha|I forgot my password|Olvidé mi contraseña
Qual é a senha do wi-fi?|What is the wifi password?|¿Cuál es la contraseña del wifi?
O computador não funciona|The computer doesn't work|La computadora no funciona`
  },
  {
    id: 'acoes', name: 'Mais verbos', icon: '⚙️', color: '#ff922b', level: 3,
    words: `
🤔|pensar|to think|pensar
🧠|lembrar|to remember|recordar
🫥|esquecer|to forget|olvidar
🔎|encontrar|to find|encontrar
🎁|dar|to give|dar
🫴|receber|to receive/to get|recibir
🏁|começar|to start/to begin|empezar/comenzar
🛑|parar|to stop|parar
🧱|construir|to build|construir
💔|quebrar|to break|romper
🔧|consertar|to fix/to repair|arreglar/reparar
🗳️|escolher|to choose|elegir/escoger
🔄|mudar|to change|cambiar
🤲|compartilhar|to share|compartir
⏳|esperar|to wait|esperar
😂|rir|to laugh|reír
😭|chorar|to cry|llorar
🏆|ganhar|to win|ganar
📉|perder|to lose|perder
🛫|viajar|to travel|viajar`,
    phrases: `
Espere um momento|Wait a moment|Espera un momento
Eu não consigo lembrar|I can't remember|No puedo recordar
Vamos começar agora|Let's start now|Vamos a empezar ahora
Nunca pare de aprender|Never stop learning|Nunca dejes de aprender`
  },
  {
    id: 'falsos', name: 'Falsos amigos', icon: '🎭', color: '#f06595', level: 3,
    words: `
🎭|fingir|to pretend|
👪|pais (pai e mãe)|parents|
📤|empurrar|to push|
📥|puxar|to pull|
🥪|almoço|lunch|
📕|romance (livro)|novel|
🧙|fantasia (roupa)|costume|
🧵|tecido|fabric|
🎓|faculdade|college|
💬|na verdade|actually|
🏭|fábrica|factory|
👨‍👩‍👧‍👦|parentes|relatives|
🤧|resfriado|cold|
🐙|polvo||el pulpo
🌫️|poeira||el polvo
🥛|copo||el vaso
☕|xícara||la taza
🏢|escritório||la oficina
😋|delicioso||exquisito
📛|sobrenome||el apellido
📏|comprido||largo
⏲️|um momento||un rato
🌙|jantar||la cena
🍻|bêbado||borracho
🧽|apagar||borrar
🤰|grávida||embarazada
🪴|vaso de planta||la maceta`
  }
];

// de onde vem a confusão: aparece junto da correção
const TIPS = {
  en: {
    fingir: 'to pretend não é pretender (isso é to intend).',
    'pais (pai e mãe)': 'parents são só pai e mãe. Parentes = relatives.',
    parentes: 'relatives. Já parents são só pai e mãe.',
    empurrar: 'to push é empurrar, apesar de soar como puxar.',
    puxar: 'to pull é puxar. Empurrar = to push.',
    'romance (livro)': 'novel é livro de ficção. Novela de TV = soap opera.',
    'fantasia (roupa)': 'costume é fantasia. Costume (hábito) = habit ou custom.',
    tecido: 'fabric é tecido. Fábrica = factory.',
    fábrica: 'factory. Já fabric é tecido.',
    faculdade: 'college é faculdade. Colégio = high school.',
    'na verdade': 'actually não é atualmente (isso é currently).',
    galinha: 'chicken é o nome do dia a dia, da ave e da carne. Hen é só a fêmea.',
    almoço: 'lunch é almoço. Lanche = snack.',
    biblioteca: 'library é biblioteca. Livraria = bookstore.',
    médica: 'Em inglês, doctor vale para médico e médica.'
  },
  es: {
    polvo: 'el pulpo é o animal. El polvo é poeira.',
    poeira: 'el polvo é poeira. O animal é el pulpo.',
    copo: 'el vaso é copo. Vaso de planta = maceta.',
    'vaso de planta': 'la maceta. Já el vaso é copo.',
    xícara: 'la taza é xícara. Taça = copa.',
    escritório: 'la oficina é escritório. Oficina de carro = taller.',
    delicioso: 'exquisito é delicioso. Esquisito = raro.',
    sobrenome: 'el apellido é sobrenome. Apelido = apodo.',
    comprido: 'largo é comprido. Largo (de largura) = ancho.',
    'um momento': 'un rato é um tempinho. O animal rato é el ratón.',
    jantar: 'la cena é o jantar.',
    bêbado: 'borracho é bêbado. Borracha = goma.',
    apagar: 'borrar é apagar o que está escrito. Borrar (sujar) = manchar.',
    grávida: 'embarazada é grávida. Envergonhada = avergonzada.',
    vassoura: 'la escoba é vassoura. Escova = cepillo.',
    amanhã: 'mañana é amanhã e também manhã (la mañana).',
    camisa: 'la camisa. Camiseta também é camiseta.'
  }
};

const slug = (s) =>
  s
    .replace(/ô/g, 'oo') // avô não vira avó
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const lines = (t) => (t || '').split('\n').map((l) => l.trim()).filter(Boolean);

// a parte que se escreve ou monta: sem o artigo (espanhol) e sem o "to" (inglês)
const PRE = { en: /^(to )(.+)$/i, es: /^((?:el|la|los|las) )(.+)$/i };
const make = (lang, row, icon) => {
  const alts = String(row[lang] || '').split('/').map((x) => x.trim()).filter(Boolean);
  if (!alts.length || !row.pt) return null;
  const m = row.kind === 'w' ? PRE[lang].exec(alts[0]) : null;
  const tip = row.base && row.base[lang] === row[lang] ? (TIPS[lang] || {})[row.base.pt] || '' : '';
  return { id: row.id, theme: row.theme, kind: row.kind, emoji: row.emoji || (row.kind === 'p' ? icon : ''), icon, pt: row.pt, text: alts[0], alts, pre: m ? m[1] : '', core: m ? m[2] : alts[0], tip };
};

// as linhas originais, uma vez só
const BASE = RAW.map(({ words, phrases, ...t }) => ({
  ...t,
  rows: [
    ...lines(words).map((l) => {
      const [emoji, pt, en, es] = l.split('|');
      return { id: `${t.id}.${slug(pt)}`, kind: 'w', base: { theme: t.id, emoji, pt, en, es } };
    }),
    ...lines(phrases).map((l, i) => {
      const [pt, en, es] = l.split('|');
      return { id: `${t.id}.f${i + 1}`, kind: 'p', base: { theme: t.id, emoji: '', pt, en, es } };
    })
  ]
}));

const memo = (fn) => {
  let key;
  let val;
  return (c = EMPTY) => {
    if (c !== key || !val) {
      val = fn(c);
      key = c;
    }
    return val;
  };
};
/** Todas as pastas com todas as linhas (também o que está fora do jogo): é o que a tela de editar mostra */
export const allFolders = memo((c) => {
  const looks = new Map(c.looks.map((x) => [x.id, x]));
  const edits = new Map(c.edits.map((x) => [x.id, x]));
  const folders = [
    ...BASE.map((t) => ({ id: t.id, level: t.level, name: t.name, icon: t.icon, color: t.color, ...(looks.get(t.id) || {}), base: { name: t.name, icon: t.icon, color: t.color }, rows: [] })),
    ...c.folders.map((f) => ({ ...f, level: 0, rows: [] }))
  ];
  const by = new Map(folders.map((f) => [f.id, f]));
  BASE.forEach((t) =>
    t.rows.forEach((r) => {
      const e = edits.get(r.id);
      const row = { ...r.base, ...(e || {}), id: r.id, kind: r.kind, base: r.base };
      if (!by.has(row.theme)) row.theme = t.id;
      by.get(row.theme).rows.push(row);
    })
  );
  c.words.forEach((w) => by.has(w.theme) && by.get(w.theme).rows.push(w));
  return folders;
});

const build = (lang) => (c) => {
  const items = new Map();
  const themes = allFolders(c)
    .filter((f) => !f.off)
    .map(({ rows, base: _b, ...f }) => {
      const list = rows.filter((r) => !r.off).map((r) => make(lang, r, f.icon)).filter(Boolean);
      list.forEach((x) => items.set(x.id, x));
      return { ...f, words: list.filter((x) => x.kind === 'w'), phrases: list.filter((x) => x.kind === 'p') };
    });
  return { lang, themes, items };
};
const banks = { en: memo(build('en')), es: memo(build('es')) };
/** O que entra no jogo: { themes: [{ id, name, icon, color, level, words, phrases }], items: Map(id → item) } */
export const bankOf = (lang, custom) => banks[lang](custom);
