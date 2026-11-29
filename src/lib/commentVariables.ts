// The data that can go in an automatic reply to a comment, in the order shown
// in the list of data. Pure on purpose: the editor (a client component) uses it too.
export const COMMENT_VARIABLES: { token: string; label: string; help: string }[] = [
  { token: "{nombre_completo}", label: "Nombre del contacto", help: "Nombre y apellido" },
  { token: "{nombre}", label: "Nombre", help: "Solo el primer nombre" },
  { token: "{apellido}", label: "Apellido", help: "Su apellido (en Instagram, su @usuario)" },
];
