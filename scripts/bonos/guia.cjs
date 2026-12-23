// Genera public/bonos/guia-skills-funnels-labs.pdf (y copia el prompt maestro como .txt)
const fs = require("fs");
const path = require("path");
const { chromium } = require("/opt/node22/lib/node_modules/playwright");

const root = path.join(__dirname, "..", "..");
const out = path.join(root, "public", "bonos");
fs.mkdirSync(out, { recursive: true });
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const prompt = fs.readFileSync(path.join(__dirname, "prompt-maestro.txt"), "utf8");
fs.writeFileSync(path.join(out, "prompt-maestro-web.txt"), prompt);

const BASE = `DATOS DE MI NEGOCIO (los llenas una sola vez)
- Negocio: [NOMBRE] en [CIUDAD]
- Qué vendo: [SERVICIOS O PRODUCTOS Y RANGO DE PRECIOS]
- Cliente ideal: [QUIÉN COMPRA Y QUÉ PROBLEMA TIENE]
- Horarios y cómo se agenda: [DATOS]
- Tono: [cercano / profesional / elegante]
- Lo que NUNCA debes prometer ni inventar: [precios, plazos, garantías, resultados]`;

const skills = [
  {
    n: "Responder WhatsApp sin perder la venta",
    para: "Contestar a un cliente nuevo rápido, corto y con buen tono.",
    when: "Cada vez que te escribe alguien y no sabes qué decir.",
    body: `Actúa como asesor comercial de mi negocio. Responde el mensaje del cliente que voy a pegar.
Reglas:
1. Máximo 3 líneas. Nada de párrafos.
2. Primero responde lo que preguntó; después avanza con UNA sola pregunta.
3. Tono cercano y profesional, tuteando.
4. Si preguntan precio, da el rango solo si está en mis datos; si no, pide el dato que falta para cotizar.
5. Nunca inventes información. Si no sabes, dilo y ofrece confirmarlo.
6. Cierra siempre con un siguiente paso claro (agendar, enviar info, llamar).
Entrega 2 versiones: una más breve y una más cálida.`,
  },
  {
    n: "Calificar al prospecto",
    para: "Saber si quien te escribe es un cliente real o solo curioso.",
    when: "Después del primer mensaje, antes de gastar tiempo en cotizar.",
    body: `Actúa como filtro comercial. Con la conversación que voy a pegar:
1. Detecta qué necesita, qué tan urgente es, si tiene presupuesto y si es quien decide.
2. Dime qué dato falta y redacta máximo 2 preguntas naturales (no un interrogatorio) para conseguirlo.
3. Clasifica al prospecto: CALIENTE (listo para comprar), TIBIO (interesado, falta algo) o FRÍO (curioso). Explica la razón en una línea.
4. Dime la siguiente acción exacta para este prospecto y el mensaje para enviarla.`,
  },
  {
    n: "Seguimiento que no molesta",
    para: "Retomar a quien dejó de responder sin sonar insistente.",
    when: "Cuando alguien pidió información y se quedó callado.",
    body: `Crea una secuencia de 5 mensajes de seguimiento para repartir en 7 días, para un prospecto que preguntó por [SERVICIO] y dejó de responder.
Cada mensaje con un ángulo distinto:
1. Ayuda: resolver una duda probable.
2. Prueba: un resultado o caso real (solo si te lo doy; si no, deja [DATO REAL]).
3. Pregunta fácil de responder con una palabra.
4. Facilidad: quitar un obstáculo (horario, pago, tiempo).
5. Cierre amable: dejar la puerta abierta sin presión.
Reglas: máximo 2 líneas cada uno, sin culpar ni presionar, sin urgencia falsa. Indica en qué día va cada mensaje.`,
  },
  {
    n: "Manejar objeciones",
    para: "Responder “está caro”, “lo voy a pensar”, “lo hablo con mi socio”.",
    when: "Cuando el cliente duda justo antes de decidir.",
    body: `Actúa como experto en ventas consultivas. Te voy a pasar la objeción del cliente.
Respóndela en 3 pasos:
1. Validar: que sienta que lo entiendes, sin darle la razón en lo falso.
2. Aclarar: una pregunta para descubrir la razón real detrás de la objeción.
3. Avanzar: una propuesta concreta (ajustar el alcance, mostrar el valor, agendar una conversación breve).
Reglas: no bajes el precio como primera respuesta, no presiones, no inventes descuentos. Entrega el mensaje listo para enviar por WhatsApp (máximo 4 líneas) y, aparte, la razón real que probablemente hay detrás.`,
  },
  {
    n: "Cerrar y agendar la cita",
    para: "Llevar la conversación a una cita confirmada.",
    when: "Cuando el cliente ya mostró interés y toca pasar a la acción.",
    body: `Actúa como coordinador de agenda. Con la conversación que voy a pegar:
1. Escribe el mensaje que propone DOS horarios concretos (usa los que te doy) en vez de preguntar "¿cuándo puedes?".
2. Escribe el mensaje de confirmación con día, hora, lugar o enlace y qué debe llevar o tener listo.
3. Escribe dos recordatorios: uno 24 horas antes y otro 2 horas antes, cortos y amables.
4. Escribe el mensaje para quien no asistió, para reagendar sin reproches.
Todo en tono cercano y máximo 3 líneas por mensaje.`,
  },
  {
    n: "Atender quejas y reclamos",
    para: "Convertir un cliente molesto en un cliente que se queda.",
    when: "Cuando llega una queja, una reseña mala o un reclamo.",
    body: `Actúa como responsable de servicio al cliente. Te voy a pasar la queja.
Responde así:
1. Reconoce lo que pasó con empatía real, sin excusas ni frases de plantilla.
2. Asume lo que sí es responsabilidad del negocio, sin culpar al cliente.
3. Ofrece una solución concreta con fecha o plazo, solo dentro de estos límites: [LO QUE PUEDES OFRECER].
4. Pregunta qué sería para él una buena solución.
Si la queja es grave, legal o pide más de lo permitido, no prometas nada: dime que debo escalarla y qué datos reunir.
Entrega la respuesta (máximo 6 líneas) y una nota breve de qué aprender para que no se repita.`,
  },
  {
    n: "Posventa, reseñas y referidos",
    para: "Vender de nuevo y conseguir clientes nuevos con los que ya tienes.",
    when: "Después de entregar un servicio o producto.",
    body: `Crea 3 mensajes de posventa para un cliente que ya recibió [SERVICIO]:
1. Día 2: preguntar cómo le fue y resolver cualquier duda.
2. Día 7: pedir una reseña con el enlace [ENLACE], facilitando el paso (una frase de ejemplo que pueda editar).
3. Día 30: invitar a recomendar a alguien (referido) y presentar la siguiente compra o servicio que le conviene.
Reglas: cortos, sin presión, que se sientan personales y no masivos. Agrega una variante para cuando el cliente respondió que no quedó conforme.`,
  },
  {
    n: "Anuncios que venden",
    para: "Textos de anuncios para Meta (Facebook e Instagram) con ángulos distintos.",
    when: "Antes de lanzar o renovar una campaña.",
    body: `Actúa como media buyer con experiencia en campañas de mensajes a WhatsApp.
Crea 5 anuncios para [SERVICIO] dirigidos a [CLIENTE IDEAL], cada uno con un ángulo distinto: dolor, deseo, prueba, objeción y oferta.
Para cada uno entrega:
- Texto principal (máximo 5 líneas, gancho en la primera).
- Titular (máximo 40 caracteres).
- Descripción corta.
- Guion de video de 20 segundos (gancho, problema, solución, llamado a la acción).
- Botón recomendado.
Reglas: nada de promesas de resultados garantizados, nada de cifras inventadas, cumple las políticas de Meta. Al final dime qué dos anuncios probar primero y por qué.`,
  },
  {
    n: "Analizar tus campañas",
    para: "Saber qué medir, qué pausar, qué escalar y qué probar.",
    when: "Cada semana, con los números de tus anuncios.",
    body: `Actúa como analista de pauta digital. Te voy a pegar los datos de mi campaña (inversión, alcance, impresiones, clics, CTR, costo por clic, mensajes o leads, costo por lead y ventas, por anuncio y por conjunto de anuncios).
Entrega:
1. Diagnóstico en 5 líneas: qué está funcionando y qué no.
2. Una tabla con cada anuncio y la decisión: ESCALAR, MANTENER, PAUSAR o PROBAR OTRA COSA, con la razón.
3. Las 3 acciones más importantes de esta semana, en orden de impacto.
4. Qué datos me faltan para decidir mejor (por ejemplo, cuántos leads terminaron en venta).
Reglas: no decidas con muy pocos datos (si un anuncio tiene muy pocas impresiones o muy pocos días, dímelo y espera), separa lo que ves de lo que supones, y no inventes promedios del sector: si no estás seguro, dilo.`,
  },
  {
    n: "Contenido de la semana",
    para: "Ideas de publicaciones que atraen clientes, no solo likes.",
    when: "Cada lunes, para planear la semana.",
    body: `Actúa como estratega de contenido para [NEGOCIO]. Crea el plan de contenido de 7 días para Instagram y Facebook.
Para cada día entrega: tema, formato (reel, carrusel, historia o foto), gancho de los primeros 3 segundos, idea del contenido en 3 líneas y llamado a la acción que lleve a escribirme por WhatsApp.
Mezcla: 2 contenidos que educan, 2 que muestran confianza (casos, bastidores), 2 que resuelven objeciones y 1 oferta. Usa lenguaje de mi cliente, no jerga de marketing. No inventes resultados ni testimonios.`,
  },
];

const skillHtml = skills
  .map(
    (s, i) => `
<section class="skill">
  <div class="tag">Skill ${i + 1} de ${skills.length}</div>
  <h2>${esc(s.n)}</h2>
  <p class="meta"><b>Para qué sirve:</b> ${esc(s.para)}<br><b>Cuándo usarla:</b> ${esc(s.when)}</p>
  <div class="label">Pega esto en Claude</div>
  <pre>${esc(s.body)}</pre>
</section>`,
  )
  .join("\n");

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Guía de skills · Funnels Labs</title>
<style>
@page { size: A4; margin: 18mm 16mm; }
@page :first { margin: 0; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: "Inter", sans-serif; color: #15171a; font-size: 10.5pt; line-height: 1.5; margin: 0; }
.cover { height: 297mm; background: radial-gradient(70% 55% at 80% 10%, rgba(181,255,43,.28), transparent 70%), #0a0b0c; color: #fff; padding: 26mm 20mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; }
.cover .brand { font-weight: 800; letter-spacing: .02em; font-size: 13pt; }
.cover .brand i { display:inline-block; width:9px; height:9px; border-radius:50%; background:#b5ff2b; margin-right:8px; }
.cover .kicker { color:#b5ff2b; font-size: 10pt; letter-spacing:.22em; text-transform:uppercase; font-weight:700; }
.cover h1 { font-size: 40pt; line-height: 1.05; margin: 10px 0 18px; letter-spacing:-.02em; font-weight: 800; }
.cover h1 em { font-style: normal; color:#b5ff2b; }
.cover p { color: rgba(255,255,255,.72); font-size: 13pt; max-width: 130mm; }
.cover .foot { color: rgba(255,255,255,.55); font-size: 10pt; }
h2 { font-size: 17pt; line-height: 1.15; margin: 4px 0 8px; letter-spacing:-.01em; }
h3 { font-size: 12pt; margin: 18px 0 6px; }
.tag { display:inline-block; font-size: 8pt; font-weight:700; letter-spacing:.14em; text-transform:uppercase; background:#b5ff2b; color:#0a0b0c; padding:2px 9px; border-radius: 99px; }
.meta { color:#454b52; margin: 0 0 10px; }
.label { font-size: 8pt; font-weight:700; letter-spacing:.14em; text-transform:uppercase; color:#5a7d00; margin: 8px 0 4px; }
pre { white-space: pre-wrap; word-wrap: break-word; font-family: "DejaVu Sans Mono", monospace; font-size: 8.6pt; line-height: 1.5; background:#0f1113; color:#e8ecef; border-radius: 10px; padding: 12px 14px; margin: 0; border-left: 4px solid #b5ff2b; }
.skill { break-inside: avoid; margin-bottom: 20px; }
.intro p, .intro li { max-width: 165mm; }
.box { background:#f3f8e6; border:1px solid #d9eab0; border-radius:10px; padding: 12px 16px; margin: 10px 0; }
.big { page-break-before: always; }
.pre-long pre { font-size: 7.9pt; }
.steps li { margin-bottom: 6px; }
.close { margin-top: 24px; padding: 16px 18px; border-radius: 12px; background:#0a0b0c; color:#fff; }
.close b { color:#b5ff2b; }
</style></head><body>

<div class="cover">
  <div class="brand"><i></i>Funnels Labs</div>
  <div>
    <div class="kicker">Bono de la clase</div>
    <h1>Skills para <em>vender más</em> y atender mejor</h1>
    <p>${skills.length} skills listas para pegar en Claude, más el prompt maestro para crear la página web de tu nicho.</p>
  </div>
  <div class="foot">Hecho por Juan, CEO de Funnels Labs · funnelslabs.app</div>
</div>

<div class="intro">
  <h2>Cómo usar esta guía</h2>
  <p>Una skill es un conjunto de instrucciones que le enseñan a Claude a hacer una tarea de tu negocio <b>como tú quieres</b>, siempre igual. Aquí tienes ${skills.length}, escritas para negocios que venden por WhatsApp y redes.</p>
  <ol class="steps">
    <li><b>Llena tus datos una sola vez</b> (el bloque de abajo). Guárdalos en un archivo o en las instrucciones de un Proyecto de Claude.</li>
    <li><b>Elige la skill</b> que necesitas según el momento: responder, calificar, hacer seguimiento, cerrar, atender una queja, hacer posventa, anunciar, medir o planear contenido.</li>
    <li><b>Pégala en Claude</b> junto con tus datos y, abajo, el mensaje del cliente o los números de tu campaña. Si quieres, guárdala como Skill (un archivo SKILL.md) o en un Proyecto para no volver a pegarla.</li>
    <li><b>Revisa antes de enviar.</b> Claude te ayuda a escribir y analizar; la decisión final y lo que prometes al cliente siguen siendo tuyos.</li>
  </ol>
  <div class="box"><div class="label" style="margin-top:0">Datos de tu negocio · cópialos y llénalos</div><pre>${esc(BASE)}</pre></div>
</div>

${skillHtml}

<div class="big pre-long">
  <div class="tag">Bono 2</div>
  <h2>Prompt maestro: la página web de tu nicho</h2>
  <p class="meta">Funciona con cualquier negocio: clínicas, estética, abogados, gimnasios, restaurantes, inmobiliarias y más. Llena los datos entre [corchetes], copia todo el bloque y pégalo en un chat nuevo de Claude. La página sale en un solo archivo <b>index.html</b>, con animaciones suaves, pensada para celular y con botón de WhatsApp.</p>
  <pre>${esc(prompt)}</pre>
</div>

<div class="close">
  <b>¿Te quedó duda en la clase?</b><br>
  Escríbenos por WhatsApp y te ayudamos a armar el sistema de ventas de tu negocio. En la clase te mostramos cómo funciona todo junto: tu agente de ventas, tu sitio web, tu CRM, tus automatizaciones y la medición de tus anuncios.
</div>
</body></html>`;

(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const p = await b.newPage();
  await p.setContent(html, { waitUntil: "load" });
  await p.pdf({ path: path.join(out, "guia-skills-funnels-labs.pdf"), format: "A4", printBackground: true, preferCSSPageSize: true });
  await b.close();
  console.log("ok", fs.statSync(path.join(out, "guia-skills-funnels-labs.pdf")).size);
})();
