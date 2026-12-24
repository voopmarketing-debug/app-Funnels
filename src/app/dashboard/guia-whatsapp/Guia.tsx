"use client";

import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { AGENDA_CALL_URL, supportWhatsAppLink } from "@/lib/constants";
import { Chip, OpenLink } from "../businesses/[id]/WhatsAppGuide";
import { PasoLista } from "../PasoLista";
import { useHash } from "../useHash";

// One job: take someone from "no sé qué hacer" to a connected number, one step per screen. The step lives after the # of
// the address (#desde-cero-2, #token-1, #pagos), so the connect dialog can link straight to what the person needs.

type Paso = { titulo: string; corto: string; tiempo?: string; texto: ReactNode };
type Camino = { nombre: string; pasos: Paso[] };

const CAMINOS: Record<string, Camino> = {
  "otra-plataforma": {
    nombre: "Ya tengo WhatsApp API",
    pasos: [
      {
        titulo: "Quita el PIN en tu plataforma actual",
        corto: "Quita el PIN",
        tiempo: "2 min",
        texto: (
          <>
            <p>
              Busca la <Chip>verificación en dos pasos</Chip> de tu número y desactívala, o anota su <strong>PIN de 6 números</strong>. Si no la encuentras, pídele a esa plataforma que la quite.
            </p>
            <p>
              <strong>Ojo:</strong> un número solo puede estar en una plataforma a la vez. Al traerlo aquí, deja de funcionar en la anterior.
            </p>
          </>
        ),
      },
      {
        titulo: "Pulsa «Continuar con Facebook»",
        corto: "Entra con Facebook",
        tiempo: "1 min",
        texto: (
          <p>
            En Inicio, abre <strong>Conexiones del agente</strong> y luego <strong>WhatsApp Business</strong>. Entra con el Facebook que administra tu negocio.
          </p>
        ),
      },
      {
        titulo: "Elige tu cuenta y tu número",
        corto: "Elige tu número",
        tiempo: "1 min",
        texto: (
          <p>
            Escoge tu <strong>portafolio</strong> y tu <strong>cuenta de WhatsApp Business</strong> que ya existen, y marca el número que quieres traer. Pulsa <Chip>Finalizar</Chip>.
          </p>
        ),
      },
      {
        titulo: "Escribe el PIN si te lo pedimos",
        corto: "Escribe el PIN",
        texto: <p>Si el número tenía PIN, aparece una casilla de 6 números. Escríbelo y listo: tu agente ya responde.</p>,
      },
    ],
  },
  "desde-cero": {
    nombre: "Empiezo desde cero",
    pasos: [
      {
        titulo: "Ten esto a la mano",
        corto: "Prepárate",
        texto: (
          <ul>
            <li>
              <Icon name="check" />
              <span>Tu cuenta de Facebook.</span>
            </li>
            <li>
              <Icon name="check" />
              <span>
                Un número que reciba <strong>SMS o llamada</strong>.
              </span>
            </li>
            <li>
              <Icon name="check" />
              <span>
                Que ese número <strong>no esté abierto</strong> en la app de WhatsApp. Si lo está, primero elimina esa cuenta desde la app, en Ajustes, Cuenta, Eliminar cuenta.
              </span>
            </li>
          </ul>
        ),
      },
      {
        titulo: "Pulsa «Continuar con Facebook»",
        corto: "Entra con Facebook",
        tiempo: "1 min",
        texto: (
          <p>
            En Inicio, abre <strong>Conexiones del agente</strong> y luego <strong>WhatsApp Business</strong>. Se abre una ventana de Meta: entra con tu cuenta.
          </p>
        ),
      },
      {
        titulo: "Crea tu portafolio",
        corto: "Crea tu portafolio",
        tiempo: "1 min",
        texto: (
          <p>
            Si ya tienes uno, elígelo. Si no, pulsa <Chip>Crear un portafolio</Chip> y escribe el nombre de tu negocio.
          </p>
        ),
      },
      {
        titulo: "Crea tu cuenta de WhatsApp Business",
        corto: "Crea tu cuenta",
        tiempo: "1 min",
        texto: (
          <>
            <p>
              Escribe el <strong>nombre de tu negocio</strong> como lo verán tus clientes y elige la categoría que más se parezca.
            </p>
            <p>Meta revisa ese nombre. Mientras lo aprueba tu agente ya funciona, solo que puede verse tu número en vez del nombre.</p>
          </>
        ),
      },
      {
        titulo: "Agrega tu número",
        corto: "Agrega tu número",
        tiempo: "2 min",
        texto: (
          <p>
            Escríbelo con el código de país (Colombia es +57), elige <Chip>SMS</Chip> o <Chip>Llamada</Chip> y escribe el código de 6 dígitos que te llega.
          </p>
        ),
      },
      {
        titulo: "Pulsa «Finalizar»",
        corto: "Finaliza",
        texto: <p>La ventana se cierra sola y verás el aviso verde con un botón para probarlo.</p>,
      },
    ],
  },
  token: {
    nombre: "Conectar con un token",
    pasos: [
      {
        titulo: "Entra a Usuarios del sistema",
        corto: "Entra a Meta",
        texto: (
          <>
            <p>Este camino es solo si prefieres no usar el botón de Facebook. El token es una clave larga que empieza con «EAA…».</p>
            <OpenLink href="https://business.facebook.com/settings/system-users">Abrir Usuarios del sistema</OpenLink>
          </>
        ),
      },
      {
        titulo: "Crea un usuario del sistema",
        corto: "Crea un usuario",
        texto: (
          <p>
            En <Chip>Usuarios</Chip> abre <Chip>Usuarios del sistema</Chip>, ponle de nombre «Funnels» y de rol <Chip>Administrador</Chip>.
          </p>
        ),
      },
      {
        titulo: "Dale acceso",
        corto: "Dale acceso",
        texto: (
          <p>
            Pulsa <Chip>Asignar activos</Chip> y dale <strong>control total</strong> a tu cuenta de WhatsApp y a tu app.
          </p>
        ),
      },
      {
        titulo: "Genera el token",
        corto: "Genera el token",
        texto: (
          <>
            <p>
              Pulsa <Chip>Generar token</Chip>, elige tu app y el vencimiento <Chip>Nunca</Chip>. Marca <Chip>whatsapp_business_management</Chip> y <Chip>whatsapp_business_messaging</Chip>. Cópialo y pégalo en «Ya tengo un token de Meta».
            </p>
            <p>
              El <strong>Phone Number ID</strong> y el <strong>WABA ID</strong> están en la Configuración de la API de WhatsApp Manager. No son tu número de teléfono.
            </p>
          </>
        ),
      },
    ],
  },
};

const TEMAS: Record<string, { nombre: string; icono: IconName; titulo: string; texto: ReactNode }> = {
  pin: {
    nombre: "El PIN de 6 números",
    icono: "lock",
    titulo: "El PIN de 6 números",
    texto: (
      <>
        <p>
          Los números que vienen de otra plataforma suelen tener una <strong>verificación en dos pasos</strong> con un PIN. Sin él, Meta no deja moverlos.
        </p>
        <p>Tienes dos salidas: escribir el PIN cuando te lo pidamos, o desactivarlo en la plataforma anterior antes de conectar.</p>
      </>
    ),
  },
  pagos: {
    nombre: "Quién paga los mensajes",
    icono: "card",
    titulo: "¿Quién paga los mensajes?",
    texto: (
      <>
        <p>
          Tú, directamente a Meta, desde <strong>tu propia cuenta de WhatsApp Business</strong>. Agrega tu tarjeta en WhatsApp Manager, en Configuración de pagos.
        </p>
        <p>
          Responder en las 24 horas después de que tu cliente escribe suele no tener costo. Las plantillas (difusiones y recordatorios) se cobran por mensaje, según las tarifas de Meta.
        </p>
        <OpenLink href="https://business.facebook.com/wa/manage/home">Abrir WhatsApp Manager</OpenLink>
      </>
    ),
  },
  problemas: {
    nombre: "Si algo no sale",
    icono: "warn",
    titulo: "Si algo no sale",
    texto: (
      <>
        <p>
          <strong className="block">Meta dice que el número ya está registrado</strong>
          Está abierto en la app de WhatsApp o en otra plataforma. Elimina esa cuenta o desactívalo allí y vuelve a intentarlo.
        </p>
        <p>
          <strong className="block">No me llega el código</strong>
          Elige <Chip>Llamada</Chip> en lugar de SMS y espera un minuto antes de pedirlo otra vez.
        </p>
        <p>
          <strong className="block">La ventana se cierra o queda en blanco</strong>
          Permite las ventanas emergentes de este sitio y desactiva el bloqueador de anuncios.
        </p>
        <p>
          <strong className="block">Me pide un PIN y no lo tengo</strong>
          Desactiva la verificación en dos pasos en la plataforma donde estaba el número, o pídenos ayuda.
        </p>
      </>
    ),
  },
};

const go = (hash: string) => {
  window.location.hash = hash;
};

export function Guia() {
  const hash = useHash();
  const match = hash.match(/^(.*?)(?:-(\d+))?$/);
  const path = match && Object.hasOwn(CAMINOS, match[1]) ? match[1] : null;
  const topic = Object.hasOwn(TEMAS, hash) ? TEMAS[hash] : null;
  const steps = path ? CAMINOS[path].pasos : [];
  const n = path ? Math.min(steps.length, Math.max(1, Number(match?.[2] ?? 1))) : 0;
  const step = steps[n - 1];

  const more = (
    <nav aria-label="Más ayuda">
      {Object.entries(TEMAS).map(([key, t]) => (
        <a key={key} href={`#${key}`} className="cf-item" aria-current={hash === key ? "page" : undefined}>
          <Icon name={t.icono} size={18} />
          <span>{t.nombre}</span>
        </a>
      ))}
      <a href="#token" className="cf-item" aria-current={path === "token" ? "page" : undefined}>
        <Icon name="link" size={18} />
        <span>Conectar con un token</span>
      </a>
    </nav>
  );

  return (
    <div className="cf-dos">
      <div className="cf-lado max-[999px]:contents min-[1000px]:sticky min-[1000px]:top-4">
        {path && (
          <PasoLista pasos={steps.map((s) => s.corto)} actual={n - 1} onIr={(i) => go(`${path}-${i + 1}`)} libre>
            <p className="px-2 pt-1 pb-2 font-semibold">{CAMINOS[path].nombre}</p>
          </PasoLista>
        )}
        <div className="cf-indice !static max-[999px]:order-last">{more}</div>
      </div>

      <div className="cf-lado">
        <section className="cf-hoja pn-gris" aria-live="polite">
          {step ? (
            <>
              <div className="cf-hoja-t">
                <p className="!mt-0 mb-2">
                  Paso {n} de {steps.length}
                  {step.tiempo && `, ${step.tiempo}`}
                </p>
                <h2>{step.titulo}</h2>
              </div>
              <div className="cf-texto">{step.texto}</div>
              <div className="cf-pie">
                <button type="button" className="pn-btn" data-tono="blanco" onClick={() => go(n > 1 ? `${path}-${n - 1}` : "inicio")}>
                  Atrás
                </button>
                {n < steps.length ? (
                  <button type="button" className="pn-btn pn-btn-lima" onClick={() => go(`${path}-${n + 1}`)}>
                    Siguiente
                  </button>
                ) : (
                  <a href="/dashboard" className="pn-btn pn-btn-lima">
                    Ir a conectarlo
                  </a>
                )}
              </div>
            </>
          ) : topic ? (
            <>
              <h2>{topic.titulo}</h2>
              <div className="cf-texto">{topic.texto}</div>
              <div className="cf-pie">
                <button type="button" className="pn-btn" data-tono="blanco" onClick={() => go("inicio")}>
                  Volver a los pasos
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="cf-hoja-t">
                <h2>¿Cuál es tu caso?</h2>
                <p>En los dos, lo importante lo hace Meta en una ventana. Tú solo sigues sus pantallas.</p>
              </div>
              <div className="cf-casos">
                <a href="#otra-plataforma" className="cf-caso">
                  <span className="pn-ico" data-tono="lima">
                    <Icon name="phone" />
                  </span>
                  <b>Ya tengo WhatsApp API</b>
                  <span>Lo uso en otra plataforma y quiero traerlo aquí</span>
                </a>
                <a href="#desde-cero" className="cf-caso">
                  <span className="pn-ico" data-tono="lima">
                    <Icon name="plus" />
                  </span>
                  <b>Empiezo desde cero</b>
                  <span>Aún no tengo cuenta de WhatsApp Business ni número</span>
                </a>
              </div>
            </>
          )}
        </section>

        <section className="pn-card flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="pn-t">¿Prefieres que lo hagamos contigo?</h2>
            <p className="text-ink-muted">En 30 a 45 minutos lo dejamos funcionando.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={AGENDA_CALL_URL} target="_blank" rel="noopener noreferrer" className="pn-btn pn-btn-lima">
              Agendar
            </a>
            <a href={supportWhatsAppLink("Hola, necesito ayuda para conectar mi WhatsApp en Funnels Labs")} target="_blank" rel="noopener noreferrer" className="pn-btn">
              Escribirnos por WhatsApp
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
