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
    area: "Contenido",
    n: "Contenido de la semana",
    para: "Ideas de publicaciones que atraen clientes, no solo likes.",
    when: "Cada lunes, para planear la semana.",
    body: `Actúa como estratega de contenido para [NEGOCIO]. Crea el plan de contenido de 7 días para Instagram y Facebook.
Para cada día entrega: tema, formato (reel, carrusel, historia o foto), gancho de los primeros 3 segundos, idea del contenido en 3 líneas y llamado a la acción que lleve a escribirme por WhatsApp.
Mezcla: 2 contenidos que educan, 2 que muestran confianza (casos, bastidores), 2 que resuelven objeciones y 1 oferta. Usa lenguaje de mi cliente, no jerga de marketing. No inventes resultados ni testimonios.`,
  },
  {
    area: "Contenido",
    n: "Guiones de videos cortos",
    para: "Reels y TikTok que se graban con el celular y atraen clientes.",
    when: "Cuando quieras grabar videos pero no sabes qué decir.",
    body: `Actúa como guionista de videos cortos para [NEGOCIO]. Crea 5 guiones de 20 a 30 segundos para reels y TikTok sobre [SERVICIO], dirigidos a [CLIENTE IDEAL].
Estructura de cada guion:
1. Gancho: los primeros 3 segundos, una frase que detenga el scroll.
2. Problema o promesa en una línea.
3. Desarrollo: 3 pasos o una historia corta.
4. Cierre con llamado a la acción para escribirme por WhatsApp.
Entrega, por guion: lo que se dice, lo que se ve en pantalla, el texto en pantalla y una sugerencia de ritmo o música.
Reglas: habla como habla mi cliente, sin tecnicismos; que se pueda grabar con un celular y sin equipo; no inventes resultados ni testimonios. Al final dime cuál grabar primero y por qué.`,
  },
  {
    area: "Anuncios y medición",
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
    area: "Anuncios y medición",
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
    area: "Ventas",
    n: "Responder WhatsApp y manejar objeciones",
    para: "Contestar rápido, corto y con buen tono, y destrabar el “está caro” o “lo voy a pensar”.",
    when: "Cada vez que te escribe un cliente o duda antes de decidir.",
    body: `Actúa como asesor comercial de mi negocio. Voy a pegar el mensaje del cliente. Respóndelo.
Reglas:
1. Máximo 3 líneas. Nada de párrafos.
2. Primero responde lo que preguntó; después avanza con UNA sola pregunta.
3. Tono cercano y profesional, tuteando.
4. Si preguntan precio, da el rango solo si está en mis datos; si no, pide el dato que falta para cotizar.
5. Nunca inventes información. Si no sabes, dilo y ofrece confirmarlo.
6. Cierra siempre con un siguiente paso claro (agendar, enviar info, llamar).
Si el cliente pone una objeción (precio, “lo voy a pensar”, “lo hablo con mi socio”, “ya tengo proveedor”), responde en 3 pasos: validar lo que siente, hacer una pregunta para descubrir la razón real y proponer un paso concreto. No bajes el precio como primera respuesta ni presiones.
Entrega 2 versiones: una más breve y una más cálida.`,
  },
  {
    area: "Ventas",
    n: "Seguimiento y cierre de citas",
    para: "Retomar a quien se quedó callado y llevarlo a una cita confirmada.",
    when: "Cuando alguien pidió información y no respondió, o ya mostró interés.",
    body: `Actúa como coordinador comercial. Te voy a dar la conversación con un prospecto que preguntó por [SERVICIO].
Si dejó de responder, crea una secuencia de 5 mensajes para repartir en 7 días, cada uno con un ángulo distinto: ayuda con una duda probable, prueba (solo si te doy un caso real), una pregunta fácil de responder, quitar un obstáculo (horario, pago, tiempo) y un cierre amable que deje la puerta abierta. Máximo 2 líneas cada uno, sin culpar, sin urgencia falsa.
Si ya mostró interés, escribe: 1) el mensaje que propone DOS horarios concretos en vez de preguntar “¿cuándo puedes?”; 2) la confirmación con día, hora, lugar o enlace y qué debe tener listo; 3) dos recordatorios (24 horas y 2 horas antes); 4) el mensaje para reagendar si no asistió, sin reproches.
Todo en tono cercano y máximo 3 líneas por mensaje.`,
  },
  {
    area: "Servicio al cliente",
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
    area: "Servicio al cliente",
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
    area: "Ingresos y finanzas",
    n: "Precios y márgenes",
    para: "Saber cuánto cobrar y cuánto te queda de cada venta.",
    when: "Antes de fijar o subir precios, o cuando vendes mucho y no te queda dinero.",
    body: `Actúa como asesor financiero de pequeños negocios. Te voy a dar mis costos y mis precios; ayúdame a decidir cuánto cobrar.
Datos que te paso: costos fijos mensuales (arriendo, nómina, software y demás), costo directo de cada servicio o producto (materiales, comisiones, tiempo), precio actual, cuántas ventas hago al mes y cuánto quiero ganar al mes.
Entrega:
1. Una tabla con el margen de cada servicio (precio menos costo directo), en dinero y en porcentaje.
2. Cuántas ventas necesito al mes para cubrir mis costos (punto de equilibrio).
3. El precio mínimo y un precio recomendado para llegar a mi meta.
4. Qué servicio me conviene empujar y cuál debo revisar.
5. Tres acciones para subir ingresos sin perder clientes.
Reglas: muestra las cuentas paso a paso y di qué supuestos usaste. Si falta un dato, pregúntamelo antes de calcular. No asumas impuestos ni leyes de mi país: recuérdame validarlo con mi contador.`,
  },
  {
    area: "Ingresos y finanzas",
    n: "Propuestas y cotizaciones",
    para: "Un documento profesional listo para enviar, con pocos datos.",
    when: "Cada vez que un cliente te pide una cotización.",
    body: `Actúa como director comercial. Con los datos que te paso (nombre del cliente, qué necesita, lo que le voy a entregar, tiempos, precio y condiciones de pago), crea una propuesta lista para enviar.
Estructura:
1. Título con el nombre del cliente.
2. Su situación y lo que quiere lograr, con sus palabras.
3. Lo que voy a hacer, en pasos claros.
4. Lo que incluye y lo que NO incluye.
5. Tiempos.
6. Inversión y condiciones de pago.
7. Por qué conmigo (solo con datos reales que te di).
8. Siguiente paso, con una fecha límite razonable.
Reglas: lenguaje simple, máximo página y media, enfocada en el resultado del cliente y no en mi empresa. No inventes casos, cifras ni garantías: deja [DATO] donde falte información. Entrega también un mensaje corto de WhatsApp para acompañar el envío.`,
  },
  {
    area: "Operación",
    n: "Procesos y manuales",
    para: "Que tu equipo repita lo que haces, sin que tú estés encima.",
    when: "Cuando contratas a alguien o cuando algo solo lo sabes hacer tú.",
    body: `Actúa como consultor de operaciones. Te voy a describir, a mi manera, cómo hago una tarea de mi negocio: [TAREA]. Conviértela en un manual para que otra persona la haga igual de bien.
Entrega:
1. Objetivo de la tarea y cuándo se hace.
2. Materiales, accesos o herramientas que se necesitan.
3. Pasos numerados, cada uno con una acción concreta y cómo saber que quedó bien.
4. Errores comunes y cómo evitarlos.
5. Qué hacer si algo sale mal y a quién avisar.
6. Un checklist final de 5 a 8 puntos.
Reglas: frases cortas y sin jerga, que lo entienda alguien nuevo en su primer día. Si algo de mi descripción es ambiguo, hazme las preguntas necesarias antes de escribir el manual.`,
  },
  {
    area: "Operación",
    n: "Investigación de la competencia",
    para: "Ver qué hacen otros y dónde está tu oportunidad.",
    when: "Antes de lanzar una oferta, cambiar precios o hacer una campaña.",
    body: `Actúa como analista de mercado. Te voy a pasar información de mis competidores (sus páginas, redes, precios y reseñas, pegados o resumidos por mí). Analízala y dime dónde está mi oportunidad.
Entrega:
1. Una tabla comparativa: competidor, qué ofrece, precio, cómo se promociona, puntos fuertes y puntos débiles.
2. Qué dicen sus clientes que les gusta y qué les molesta (según las reseñas que te pasé).
3. Huecos que nadie está cubriendo.
4. Cómo diferenciarme, con 3 ideas concretas de mensaje u oferta.
5. Qué debería revisar de ellos cada mes.
Reglas: usa solo la información que te doy; si no tienes un dato, dilo en vez de inventarlo, y separa lo que ves de lo que supones.`,
  },
];

const skillHtml = skills
  .map(
    (s, i) => `
<section class="skill">
  <div class="tag">${esc(s.area)} · ${i + 1} de ${skills.length}</div>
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
    <h1>Skills para <em>hacer crecer</em> tu negocio</h1>
    <p>${skills.length} skills listas para pegar en Claude, más el prompt maestro para crear la página web de tu nicho.</p>
  </div>
  <div class="foot">Hecho por Juan, CEO de Funnels Labs · funnelslabs.app</div>
</div>

<div class="intro">
  <h2>Cómo usar esta guía</h2>
  <p>Una skill es un conjunto de instrucciones que le enseñan a Claude a hacer una tarea de tu negocio <b>como tú quieres</b>, siempre igual. Aquí tienes ${skills.length}, escritas para cualquier negocio: contenido, anuncios, ventas, servicio, ingresos y operación.</p>
  <ol class="steps">
    <li><b>Llena tus datos una sola vez</b> (el bloque de abajo). Guárdalos en un archivo o en las instrucciones de un Proyecto de Claude.</li>
    <li><b>Elige la skill</b> que necesitas según el momento: contenido, anuncios, ventas, servicio al cliente, precios, propuestas, procesos o competencia.</li>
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
