import type { ReactNode } from "react";
import { APP_SCREENS, type AppScreen } from "@entities/permission";
import { i18n } from "@shared/i18n";

/** Traduce una clave de menú (`nav.*`) del namespace `common`. */
const navLabel = (labelKey: string): string => {
  // La clave viene del catálogo tipado; i18next no acepta plantillas en `t`.
  const translate = i18n.getFixedT(null, "common") as unknown as (key: string) => string;
  return String(translate(labelKey));
};
import type { AppEventMap } from "@shared/lib/appEvents";

/**
 * Aviso que dispara una opción: el texto solo (sin datos) o el objeto con el
 * evento y su carga, tipados contra `AppEventMap`.
 */
export type HelpEmit =
  | "kanban:guide"
  | { event: "attendance:view"; payload: AppEventMap["attendance:view"] };

/**
 * Registro de ayuda por pantalla (nivel 1: sin IA, todo declarado aquí).
 *
 * Reglas:
 * - Cada pantalla se registra una sola vez y Langostín **solo** ofrece lo que
 *   está aquí: nunca inventa rutas, datos ni pasos.
 * - `permission` es el permiso que el usuario necesita para ver la acción; si no
 *   lo tiene, la opción ni se muestra (el API lo vuelve a validar igual).
 * - Los textos son cortos, en segunda persona y sin prometer lo que el sistema
 *   no hace.
 */
export interface HelpAction {
  /** Texto del botón (también sirve de pregunta). */
  label: string;
  /** Respuesta corta cuando la opción es informativa. */
  answer?: string;
  /** Ruta a la que lleva, si la opción navega. */
  to?: string;
  /** Permiso necesario para mostrarla (se evalúa en el cliente). */
  permission?: string;
  /** Palabras extra para la búsqueda del campo de texto. */
  keywords?: string;
  /**
   * Aviso que se dispara a la pantalla (p. ej. la animación guiada del tablero).
   * El panel se cierra para que la persona vea la animación.
   */
  emit?: HelpEmit;
}

export interface HelpScreen {
  /** Identificador estable de la pantalla. */
  screenId: string;
  /** Título que ve la persona. */
  title: string;
  /** Dónde está (ruta de ejemplo, informativa). */
  route: string;
  /** Explicación de una o dos frases. */
  explain: string;
  /** ¿Aplica a esta ruta? Se evalúa en orden; la primera que casa gana. */
  match: (pathname: string) => boolean;
  /** Opciones de la pantalla (acciones informativas o de navegación). */
  actions: HelpAction[];
  /** Términos que explica esta pantalla. */
  glossary?: Record<string, string>;
}

/**
 * Rutas que nunca muestran el FAB de Langostín: tienen su propio flujo de chat
 * o el globo tapa una tabla/asistente que necesita toda la pantalla.
 */
export const HELP_HIDDEN_ROUTES = ["/login", "/employees/sync", "/linen/tablet"];

export const HELP_SCREENS: HelpScreen[] = [
  {
    screenId: "muelle.support",
    title: "Apoyo al personal",
    route: "/muelle/support",
    explain: "Aquí están tus objetivos, tus acciones de mejora y tus puntos.",
    match: (p) => p === "/muelle/support" || p.startsWith("/muelle/support/"),
    actions: [
      { label: "¿Cómo gano puntos?", answer: "Cumple una acción, toca «Ya la cumplí» y, si quieres, adjunta evidencia. Los puntos se suman cuando la aprueban." },
      { label: "¿Quién ve mis puntos?", answer: "Solo tú, tu jefe y Recursos Humanos. No hay lista pública y no cambian tu nómina." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "muelle.directory",
    title: "Directorio",
    route: "/muelle/directory",
    explain: "Encuentra a alguien del hotel por nombre, puesto o área y llámale.",
    match: (p) => p === "/muelle/directory" || p.startsWith("/muelle/directory/"),
    actions: [
      { label: "¿Cómo corrijo mis datos?", answer: "Toca «Actualizar mis datos». El puesto y el área los cambia Recursos Humanos." },
      { label: "¿Por qué no veo celulares personales?", answer: "Son privados: solo se muestran la extensión, el celular del hotel y el correo del hotel." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "muelle.surveys",
    title: "Encuestas",
    route: "/muelle/surveys",
    explain: "Contesta las encuestas abiertas y mira los resultados, siempre sin nombres.",
    match: (p) => p === "/muelle/surveys" || p.startsWith("/muelle/surveys/"),
    actions: [
      { label: "¿Se sabe quién contestó?", answer: "Los resultados no muestran nombres. En las anónimas tampoco se guarda quién contestó." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "muelle.feedback",
    title: "Quejas",
    route: "/muelle/feedback",
    explain: "Escribe una queja o sugerencia para todo el personal o solo para Recursos Humanos.",
    match: (p) => p === "/muelle/feedback" || p.startsWith("/muelle/feedback/"),
    actions: [
      { label: "¿Quién lee mi mensaje?", answer: "Tú eliges: todo el personal, o solo Recursos Humanos." },
      { label: "¿Puedo ocultar mi nombre?", answer: "Sí. Si además es solo para Recursos Humanos, no podrás ver la respuesta, porque no se guarda quién lo envió." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "muelle.calendar",
    title: "Calendario",
    route: "/muelle/calendar",
    explain: "Grupos, juntas, capacitaciones y mantenimientos del hotel, mes por mes.",
    match: (p) => p === "/muelle/calendar" || p.startsWith("/muelle/calendar/"),
    actions: [
      { label: "¿Cómo veo un día?", answer: "Toca el día en el calendario y abajo salen sus eventos." },
      { label: "¿Quién agrega eventos?", answer: "Jefes, gerentes, Compras y Dirección." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "muelle.suppliers",
    title: "Proveedores",
    route: "/muelle/suppliers",
    explain: "Catálogo de proveedores que administra Compras.",
    match: (p) => p === "/muelle/suppliers" || p.startsWith("/muelle/suppliers/"),
    actions: [
      { label: "¿Quién puede cambiarlo?", answer: "Solo Compras. Jefes, gerentes y Dirección lo consultan." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "muelle.admin",
    title: "Configuración",
    route: "/muelle/admin",
    explain: "Personas, roles y áreas de Muelle.",
    match: (p) => p === "/muelle/admin" || p.startsWith("/muelle/admin/"),
    actions: [
      { label: "¿Para qué sirve cada rol?", answer: "Jefe firma las requisiciones de su área, Compras las autoriza y genera la orden, y Buzón responde los mensajes públicos." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "home",
    title: "Inicio",
    route: "/",
    explain: "El inicio resume la operación: inventario, tickets, personas y relojes. Cambia de pestaña para ver cada tema.",
    match: (p) => p === "/",
    actions: [
      { label: "¿Qué significa cada tarjeta del inicio?", answer: "Cada tarjeta muestra un número real del sistema; el color dice el tipo: verde bien, ámbar atención, rojo problema. Al hacer clic abre la pantalla de ese dato." },
      { label: "¿Por qué veo unas pestañas y no otras?", answer: "Las pestañas dependen de tu rol y permisos. Si te falta alguna, pídesela a Sistemas o a RH." },
      { label: "Ver préstamos", to: "/inventory/loans", permission: "loans.view", keywords: "prestamo carta responsiva" },
      { label: "Ver tickets", to: "/tickets", permission: "tickets.view", keywords: "solicitudes reportes" },
    ],
    glossary: {
      "En vivo": "Los datos se actualizan solos cuando alguien registra un movimiento.",
      "Carta activa": "Préstamo firmado que todavía no se devuelve.",
    },
  },
  {
    screenId: "tickets.list",
    title: "Tickets",
    route: "/tickets",
    explain: "Aquí se ven y filtran los tickets de soporte. Las cifras de arriba filtran al hacer clic.",
    match: (p) => p === "/tickets",
    actions: [
      { label: "¿Cómo filtro por estado?", answer: "Toca una de las cifras de arriba (Abiertos, En seguimiento, Sin asignar, Cerrados): la tabla se filtra y se vuelve a tocar para quitar el filtro." },
      { label: "¿Qué significa EXCELENTE o REGULAR?", answer: "Es el tiempo en espera de la tarea: EXCELENTE cuando se cerró dentro de los primeros días; REGULAR cuando tardó más." },
      { label: "Ver el tablero", to: "/tickets/kanban", permission: "tickets.view" },
    ],
    glossary: {
      "En seguimiento": "Alguien ya tomó el ticket y está trabajando en él.",
      "Sin asignar": "Nadie lo tiene todavía; hace falta asignarlo.",
    },
  },
  {
    screenId: "tickets.new",
    title: "Nuevo ticket",
    route: "/tickets/new",
    explain: "Son tres datos: qué falla, qué le pasa y en qué lugar. Tu nombre y tu área ya van incluidos.",
    match: (p) => p === "/tickets/new",
    actions: [
      { label: "¿Qué elijo si no veo mi problema?", answer: "Elige el grupo que más se parezca y toca «Otro»: ahí escribes en pocas palabras qué pasa." },
      { label: "¿Cuándo marco que no puedo trabajar?", answer: "Cuando la falla te detiene o afecta a un huésped. Sistemas lo ve como urgente." },
      { label: "Ver mis tickets", to: "/tickets", permission: "tickets.view" },
    ],
  },
  {
    screenId: "tickets.tasks",
    title: "Administración de tareas",
    route: "/tickets/tasks",
    explain: "Todas las tareas de todos los tickets, con su fecha de entrega y si se vencieron.",
    match: (p) => p === "/tickets/tasks",
    actions: [
      { label: "¿Qué es una tarea vencida?", answer: "La fecha de entrega ya pasó y la tarea no está completada. Aparece con el chip rojo «Vencida»." },
      { label: "Ver solo vencidas", answer: "Toca la cifra «Vencidas» del resumen para filtrar la tabla." },
      { label: "Ir al tablero", to: "/tickets/kanban", permission: "tickets.view" },
    ],
    glossary: {
      "En revisión": "La persona terminó la tarea y falta que se valide.",
    },
  },
  {
    screenId: "tickets.kanban",
    // Las opciones se ajustan abajo (necesitan el aviso de la guía).
    title: "Tablero de tareas",
    route: "/tickets/kanban",
    explain: "Las tareas en columnas por estado. Se mueven arrastrando la tarjeta a otra columna.",
    match: (p) => p.startsWith("/tickets/kanban"),
    actions: [
      {
        label: "Muéstrame cómo mover una tarea",
        answer: "Mira las columnas: arrastra la tarjeta a la siguiente etapa.",
        emit: "kanban:guide",
      },
      { label: "¿Cómo cambio el estado de una tarea?", answer: "Arrastra la tarjeta a la columna del estado nuevo. El cambio se guarda solo." },
      { label: "Ver la lista de tareas", to: "/tickets/tasks", permission: "tasks.complete" },
    ],
  },
  {
    screenId: "tickets.detail",
    title: "Detalle del ticket",
    route: "/tickets/:id",
    explain: "Aquí se ve el ticket completo: datos, historial, tareas y archivos.",
    match: (p) => /^\/tickets\/[^/]+$/.test(p) && p !== "/tickets/new",
    actions: [
      { label: "¿Cómo agrego una tarea?", answer: "Usa «Nueva tarea» en la sección de tareas: Langostín te pregunta a quién, qué y para cuándo." },
      { label: "¿Cómo adjunto un archivo?", answer: "En «Adjuntos» elige el archivo; se sube al instante y queda en el historial." },
      { label: "Volver a la lista", to: "/tickets", permission: "tickets.view" },
    ],
  },
  {
    screenId: "inventory.device-types",
    title: "Tipos de dispositivo",
    route: "/inventory/device-types",
    explain: "Cada tipo define el prefijo del activo fijo y qué datos lleva cada unidad.",
    match: (p) => p.startsWith("/inventory/device-types"),
    actions: [
      { label: "¿Para qué sirve el prefijo?", answer: "Es el inicio del activo fijo: con prefijo LPT el primer equipo es LPT-0001 y sigue consecutivo por tipo." },
      { label: "Agregar un tipo", answer: "Usa «Nuevo tipo». El código y el prefijo no se pueden repetir ni cambiar después." },
      { label: "Ver dispositivos", to: "/inventory/devices", permission: "devices.view" },
    ],
    glossary: {
      "Siguiente código": "El folio que tendrá la próxima unidad de ese tipo.",
    },
  },
  {
    screenId: "inventory.devices",
    title: "Dispositivos",
    route: "/inventory/devices",
    explain: "El catálogo de equipos y sus piezas físicas, con disponibilidad y estado.",
    match: (p) => p === "/inventory/devices",
    actions: [
      { label: "¿Qué es una unidad disponible?", answer: "Una pieza física lista para prestarse. Cuando sale en préstamo deja de estar disponible." },
      { label: "Registrar un movimiento", to: "/inventory/movements/new", permission: "movements.create" },
      { label: "Ver préstamos", to: "/inventory/loans", permission: "loans.view" },
    ],
  },
  {
    screenId: "inventory.movements",
    title: "Movimientos de inventario",
    route: "/inventory/movements",
    explain: "Entradas, bajas, mantenimientos y traspasos; cada pieza queda con su motivo en la bitácora.",
    match: (p) => p.startsWith("/inventory/movements") && p !== "/inventory/movements/new",
    actions: [
      { label: "¿Qué tipo de movimiento elijo?", answer: "Entrada suma piezas nuevas, baja retira una pieza, a mantenimiento la manda a reparar y el traspaso la cambia de lugar." },
      { label: "¿Se puede deshacer?", answer: "Solo el mantenimiento se revierte. La entrada y la baja no se deshacen; si te equivocas, avisa a Sistemas." },
    ],
  },
  {
    screenId: "employees.list",
    title: "Personal",
    route: "/employees",
    explain: "El directorio de personas: quién está activo, su puesto y su departamento. Desde aquí se busca a alguien y se abre su expediente.",
    match: (p) => p === "/employees",
    actions: [
      { label: "¿Cómo doy de baja a una persona?", answer: "Abre su expediente y usa el botón de baja: pide confirmación y queda en la bitácora. Si solo quieres ocultarla de las listas, se marca como inactiva." },
      { label: "¿Qué es el expediente?", answer: "Los documentos y datos de la persona: INE, comprobante, datos fiscales y médicos. Lo que falta se marca en rojo." },
      { label: "Ver expedientes pendientes", to: "/employees/records", permission: "hr.records" },
      { label: "Ver la bitácora de accesos", to: "/access", permission: "access.scan" },
    ],
    glossary: {
      Activo: "Puede entrar al sistema y aparece en las listas.",
      Inactivo: "Su cuenta está suspendida; conserva su expediente e historial.",
    },
  },
  {
    screenId: "employees.edit",
    title: "Editar información del personal",
    route: "/employees/:id/edit",
    explain: "Aquí se corrigen los datos de la persona: nombre, contacto, domicilio, datos fiscales y médicos. Lo que falte o esté mal se marca antes de guardar.",
    match: (p) => /^\/employees\/[^/]+\/edit$/.test(p),
    actions: [
      { label: "¿Qué es obligatorio?", answer: "El nombre y los apellidos. Lo demás se puede completar después; RH marca lo que falta en el expediente." },
      { label: "¿Cómo lleno el formulario con el bot?", answer: "Usa «Rellenar desde aquí»: te pregunto campo por campo y lo escribo en la pantalla. Revisas y guardas." },
      { label: "Ver su expediente", to: "/employees", permission: "hr.records" },
    ],
    glossary: {
      "CURP": "Clave única de registro de población; se valida al guardar.",
      "NSS": "Número de seguridad social, para nómina.",
    },
  },
  {
    screenId: "employees.disciplinary",
    title: "Reportes de personal",
    route: "/employees/disciplinary-reports",
    explain: "Las cartas y actas administrativas de los empleados: motivo, sanción y quién la levantó. Arriba las cifras filtran por tipo.",
    match: (p) => p.startsWith("/employees/disciplinary-reports"),
    actions: [
      { label: "¿Qué es un acta administrativa?", answer: "El registro formal de una falta (inasistencia, retardo, conducta) con su sanción. Queda en la bitácora y en el expediente de la persona." },
      { label: "Ver personal", to: "/employees", permission: "hr.records" },
    ],
    glossary: {
      Inasistencia: "Falta sin justificar en un día laboral.",
      Retardo: "Llegada después de la hora de entrada con la tolerancia del horario.",
    },
  },
  {
    screenId: "employees.disciplinary.detail",
    title: "Vista previa del acta",
    route: "/employees/disciplinary-reports/:id",
    explain: "Aquí se revisa el acta ya levantada y se descarga en PDF con el formato de la empresa.",
    match: (p) => /^\/employees\/disciplinary-reports\/[^/]+$/.test(p),
    actions: [
      { label: "¿Cómo la descargo?", answer: "Con «Descargar PDF», arriba a la derecha. El PDF lleva el formato oficial, con los mismos datos que ves aquí." },
      { label: "¿Puedo corregirla?", answer: "No: un acta levantada no se edita. Si hubo un error, se levanta una nueva con la corrección y se anota la razón." },
      { label: "Volver a Reportes de personal", to: "/employees/disciplinary-reports", permission: "hr.records" },
      { label: "Ver personal", to: "/employees", permission: "hr.records" },
    ],
    glossary: {
      "Descripción del hecho": "Lo que pasó, con hechos y sin adjetivos.",
      "Sanción / medida aplicada": "Lo que se determinó: llamada de atención, suspensión, etc.",
    },
  },
  {
    screenId: "employees.detail",
    title: "Información del personal",
    route: "/employees/:id",
    explain: "La ficha de la persona: puesto y estado, antigüedad, expediente, equipo, cartas, tickets y tareas. Arriba están credencial, baja, editar información y cuenta y acceso.",
    match: (p) => /^\/employees\/[^/]+$/.test(p) && !p.startsWith("/employees/records"),
    actions: [
      { label: "Editar su información", to: "/employees/:id/edit", permission: "hr.records" },
      { label: "Ver su cuenta y acceso", to: "/users/:id/edit", permission: "users.edit" },
      { label: "¿Cómo lo doy de baja?", answer: "Usa «Dar de baja» arriba a la derecha: pide confirmación y queda en la bitácora. La persona deja de poder entrar, pero conserva expediente e historial." },
      { label: "Ver expedientes pendientes", to: "/employees/records", permission: "hr.records" },
    ],
    glossary: {
      Antigüedad: "Tiempo desde la fecha de ingreso; el medidor muestra lo que falta para el siguiente año.",
      Expediente: "Documentos obligatorios y datos personales de la persona. La dona dice qué porcentaje está completo.",
    },
  },
  {
    screenId: "employees.records",
    title: "Expedientes",
    route: "/employees/records",
    explain: "Qué documentos y datos personales le faltan a cada persona.",
    match: (p) => p.startsWith("/employees/records"),
    actions: [
      { label: "¿Por qué no se completa el expediente?", answer: "Faltan documentos obligatorios o datos personales. El detalle de la derecha dice exactamente qué." },
      { label: "Avisar a quien le falta", answer: "«Avisar a pendientes» manda un aviso a todos los incompletos; también puedes avisar uno por uno desde su fila." },
      { label: "Ver personal", to: "/employees", permission: "hr.records" },
    ],
  },
  {
    screenId: "schedules",
    title: "Horarios",
    route: "/schedules",
    explain: "Los horarios del personal y las reglas de jornada con las que se calculan horas extra.",
    match: (p) => p === "/schedules",
    actions: [
      { label: "Nuevo horario", to: "/schedules/new", permission: "schedules.view", keywords: "crear alta turno" },
      { label: "¿Cómo creo un horario?", answer: "Usa «Nuevo horario»: Langostín te pregunta nombre, días, horas y reglas, y te muestra el resumen antes de guardar." },
      { label: "Ver horas extra", to: "/schedules/overtime/approval", permission: "overtime.view" },
      { label: "Asignar horario", to: "/schedules/assign", permission: "schedules.view" },
      { label: "Rol semanal", to: "/schedules/roster", permission: "schedules.view", keywords: "turnos rol semana calendario" },
    ],
    glossary: {
      "Cruza medianoche": "La salida es al día siguiente (turnos nocturnos).",
    },
  },
  {
    screenId: "schedules.roster",
    title: "Rol semanal",
    route: "/schedules/roster",
    explain: "Eliges el turno de cada persona por día de la semana; lo que pongas aquí anula su horario base en esa fecha.",
    match: (p) => p.startsWith("/schedules/roster"),
    actions: [
      { label: "¿Cómo cambio el turno de un día?", answer: "En la celda de la persona y el día elige el turno, «Descanso» o «Horario base» (quita el cambio). Pulsa «Guardar» para aplicar todo junto." },
      { label: "¿Puedo copiar el rol de la semana pasada?", answer: "Sí: «Copiar semana anterior» trae los turnos de la semana previa a esta." },
      { label: "Ver horarios", to: "/schedules", permission: "schedules.view" },
    ],
  },
  {
    screenId: "schedules.assign",
    title: "Asignar horario",
    route: "/schedules/assign",
    explain: "Pones a varias personas el mismo horario, o se lo quitas, filtrando por departamento.",
    match: (p) => p.startsWith("/schedules/assign"),
    actions: [
      { label: "¿Cómo asigno a varias personas?", answer: "Elige el horario arriba, filtra por departamento y busca a quien necesites: toca los renglones para seleccionarlos y pulsa «Asignar (N)». El botón + de cada renglón asigna solo a esa persona." },
      { label: "¿Cómo le quito el horario a alguien?", answer: "En la lista de la derecha (En <horario>) toca a las personas y pulsa «Quitar (N)», o el botón − de su renglón. Se quita a partir de hoy." },
      { label: "Ver horarios", to: "/schedules", permission: "schedules.view" },
      { label: "Ver horas extra", to: "/schedules/overtime/approval", permission: "overtime.view" },
    ],
  },
  {
    screenId: "access",
    title: "Bitácora de accesos",
    route: "/access",
    explain: "Entradas y salidas del personal con credencial, con anomalías y registros anulados.",
    match: (p) => p.startsWith("/access"),
    actions: [
      { label: "¿Qué es un registro anulado?", answer: "Un acceso que se corrigió después: sigue visible para auditoría pero no cuenta." },
      { label: "Ver tiempo extra", to: "/schedules/overtime/approval", permission: "overtime.view" },
    ],
  },
  {
    screenId: "timeclock.entries",
    title: "Entradas y salidas",
    route: "/hr/time-clock/entries-exits",
    explain:
      "Quién checó, a qué hora y cuántas horas lleva cada persona en el periodo. Las cifras de arriba filtran la lista y a la derecha ves el detalle de la persona elegida.",
    match: (p) => p === "/hr/time-clock/entries-exits",
    actions: [
      {
        label: "Muéstrame solo las incidencias",
        answer: "Listo: la lista muestra solo a quienes tienen retardos, faltas o checadas incompletas. Toca la cifra otra vez para quitar el filtro.",
        emit: { event: "attendance:view", payload: { view: "INCIDENTS" } },
        keywords: "incidencia retardo falta problema",
      },
      {
        label: "¿Quién está en sitio ahora?",
        answer: "Listo: la lista muestra a quienes tienen una entrada abierta hoy. Solo tiene sentido en el periodo actual.",
        emit: { event: "attendance:view", payload: { view: "ON_SITE" } },
        keywords: "presente dentro turno",
      },
      {
        label: "¿Quién no tiene registros?",
        answer: "Listo: la lista muestra a quienes no tienen ninguna checada en el periodo.",
        emit: { event: "attendance:view", payload: { view: "WITHOUT_RECORDS" } },
        keywords: "sin checadas ausente",
      },
      {
        label: "¿Cómo se lee la tira de días?",
        answer:
          "Cada cuadro es un día con la hora de entrada y de salida. Verde: asistió; ámbar: retardo; rojo: falta; gris: descanso; con línea punteada: día pendiente. El anillo marca hoy y el punto verde, a quien sigue en sitio. En quincena y mes se ven como cuadritos; pasa el cursor para ver las horas.",
        keywords: "tira dias colores semana",
      },
      {
        label: "¿Qué es «sin salida»?",
        answer:
          "Una entrada que no tiene salida después. Puede ser que la persona siga dentro o que olvidó checar al irse. Si ya se fue, revisa el día en el detalle de la derecha.",
        keywords: "salida incompleta olvido",
      },
      {
        label: "¿Por qué alguien sale sin registros?",
        answer:
          "Casi siempre es porque no está vinculado al reloj: sus checadas no se pueden asociar a una persona. Vincúlalo en «Vincular personas» y vuelve a esta pantalla.",
        keywords: "vinculado reloj checadas",
      },
      {
        label: "¿Cómo exporto el reporte?",
        answer:
          "Usa «PDF» o «Exportar CSV» arriba a la derecha. Salen las sesiones del periodo con los mismos filtros que tienes puestos (departamento, búsqueda e inactivos).",
        keywords: "descargar excel pdf csv",
      },
      { label: "Vincular personas", to: "/hr/time-clock/employees", permission: "time_clock.view", keywords: "reloj numero empleado" },
      { label: "Ver el rol de turnos", to: "/hr/time-clock/roster", permission: "time_clock.view", keywords: "turnos rol" },
      { label: "Ver horas extra", to: "/schedules/overtime/approval", permission: "overtime.view", keywords: "tiempo extra aprobar" },
      { label: "Ver nómina", to: "/schedules/payroll", permission: "payroll.view", keywords: "pago quincena" },
      { label: "Ver horarios", to: "/schedules", permission: "schedules.view", keywords: "jornada" },
    ],
    glossary: {
      Retardo: "Llegada después de la hora de entrada con la tolerancia del horario.",
      Falta: "Día laboral sin ninguna checada.",
      Descanso: "Día que el horario marca como libre.",
      "Sin salida": "Hay entrada pero no una salida después.",
      "Sin entrada": "Hay salida pero no una entrada antes.",
      "En sitio": "Tiene una entrada abierta hoy: sigue dentro.",
      Vinculado: "Su número del reloj está relacionado con una persona del sistema.",
    },
  },
  {
    screenId: "timeclock.home",
    title: "Checadas",
    route: "/hr/time-clock",
    explain: "Los registros crudos de los relojes checadores. Se copian solos cada 5 minutos.",
    match: (p) => p === "/hr/time-clock",
    actions: [
      { label: "¿Qué diferencia hay con Entradas y salidas?", answer: "Aquí ves cada checada tal como la dio el reloj; en Entradas y salidas se arman las jornadas por persona y se comparan con su horario." },
      { label: "Ver entradas y salidas", to: "/hr/time-clock/entries-exits", permission: "time_clock.view" },
      { label: "Vincular personas", to: "/hr/time-clock/employees", permission: "time_clock.view", keywords: "reloj numero empleado" },
    ],
    glossary: {
      Vinculado: "Su número del reloj está relacionado con una persona del sistema.",
    },
  },
  {
    screenId: "users",
    title: "Usuarios",
    route: "/users",
    explain: "Las cuentas del sistema, su rol y a qué pueden entrar.",
    match: (p) => p.startsWith("/users"),
    actions: [
      { label: "¿Rol o permiso?", answer: "El rol agrupa permisos; los permisos dicen qué puede hacer y sobre qué (lo propio, su área o todo)." },
      { label: "Ver consola de roles", to: "/roles", permission: "roles.manage" },
    ],
  },
  {
    screenId: "catalogs",
    title: "Catálogos",
    route: "/catalogs",
    explain: "Los catálogos que alimentan toda la app: departamentos, subáreas, tipos de dispositivo, documentos, géneros y categorías de ticket.",
    match: (p) => p.startsWith("/catalogs"),
    actions: [
      { label: "¿Qué catalogo edito para…?", answer: "Departamento y subárea están en Organización; los documentos obligatorios y los datos personales, en Personal; las categorías de ticket, en Tickets." },
      { label: "Ver usuarios", to: "/users", permission: "users.view" },
      { label: "Ver consola de roles", to: "/roles", permission: "roles.manage" },
    ],
    glossary: {
      Subárea: "La parte del departamento a la que pertenece la persona (p. ej. Almacén dentro de Operaciones).",
    },
  },
  {
    screenId: "roles",
    title: "Roles y permisos",
    route: "/roles",
    explain: "La consola de control de acceso: qué puede hacer cada rol, qué ve cada persona y qué reglas se aplican.",
    match: (p) => p.startsWith("/roles"),
    actions: [
      { label: "¿Dónde veo si alguien puede entrar a algo?", answer: "En la pestaña «Acceso por persona» eliges a la persona y ves su acceso efectivo, de dónde viene y el probador «¿Puede…?»." },
      { label: "¿Qué es una política?", answer: "Una regla que se suma al rol: por ejemplo, pedir aprobación de gerencia por encima de cierto monto." },
      { label: "Ver usuarios", to: "/users", permission: "users.view" },
      { label: "Ver catálogos", to: "/catalogs", permission: "catalogs.manage" },
    ],
    glossary: {
      Alcance: "Sobre qué datos aplica un permiso: lo propio, su área o todo.",
      Sensible: "Permiso que solo puede otorgar un administrador.",
    },
  },
  {
    screenId: "timeclock.dashboard",
    title: "Dashboard del reloj",
    route: "/time-clocks/dashboard",
    explain: "El estado de los relojes checadores: en línea, gente registrada, checadas de hoy y alertas.",
    match: (p) => p.startsWith("/time-clocks/dashboard"),
    actions: [
      { label: "¿Por qué hay una alerta?", answer: "Suele ser un reloj sin conexión, con la hora desfasada o con gente sin vincular: entra al reloj para ver el detalle." },
      { label: "Ver entradas y salidas", to: "/hr/time-clock/entries-exits", permission: "time_clock.view" },
      { label: "Vincular personas", to: "/hr/time-clock/employees", permission: "time_clock.view" },
      { label: "Ver relojes", to: "/time-clocks", permission: "time_clocks.manage" },
    ],
  },
  {
    screenId: "langostin",
    title: "Langostin",
    route: "/langostin",
    explain: "La galería de la mascota: sus animaciones y los escenarios donde aparece.",
    match: (p) => p.startsWith("/langostin"),
    actions: [
      { label: "¿De dónde salen sus animaciones?", answer: "Son 36 animaciones de la mascota y 8 escenarios dibujados en canvas; aquí se pueden ver una por una." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "inventory.newReturn",
    title: "Nueva devolución",
    route: "/inventory/returns/new",
    explain: "Devuelves piezas de una carta responsiva: eliges el préstamo, marcas lo que regresa y su condición.",
    match: (p) => p.startsWith("/inventory/returns/new"),
    actions: [
      { label: "¿Cómo marco una pieza rota?", answer: "Marca la pieza, elige «Roto» y escribe el comentario: se da de baja del inventario automáticamente y queda el motivo en la bitácora." },
      { label: "¿Qué pasa si no devuelvo todo?", answer: "Puedes devolver solo algunas piezas: la carta queda como parcial con el pendiente de cada renglón." },
      { label: "Ver devoluciones", to: "/inventory/returns", permission: "loans.view" },
      { label: "Ver préstamos", to: "/inventory/loans", permission: "loans.view" },
    ],
    glossary: {
      "Bueno": "La pieza regresa en condiciones de uso.",
      "Aceptable": "Regresa con desgaste normal.",
      "Malo": "Regresa dañada; pide comentario y no vuelve a prestarse.",
      "Roto": "Se da de baja del inventario automáticamente.",
    },
  },
  {
    screenId: "inventory.newLoan",
    title: "Nuevo préstamo",
    route: "/inventory/loans/new",
    explain: "Armas una carta responsiva: eliges a la persona, las piezas exactas y el encargado que firma.",
    match: (p) => p.startsWith("/inventory/loans/new"),
    actions: [
      { label: "¿Qué es una carta responsiva?", answer: "El documento con el que una persona recibe equipo bajo su responsabilidad. Imprime el acta y fírmala." },
      { label: "¿Cómo elijo las piezas?", answer: "Busca el dispositivo, elige las unidades (activo fijo y serie) y agrega el renglón. Solo aparecen las disponibles." },
      { label: "Ver préstamos", to: "/inventory/loans", permission: "loans.view" },
    ],
  },
  {
    screenId: "inventory.movementNew",
    title: "Nuevo movimiento",
    route: "/inventory/movements/new",
    explain: "Entradas, salidas de mantenimiento y bajas de equipo, con su motivo y sus piezas.",
    match: (p) => p.startsWith("/inventory/movements/new"),
    actions: [
      { label: "¿Qué tipo elijo?", answer: "Entrada al dar de alta equipo, mantenimiento cuando sale y regresa, y baja cuando se retira del inventario." },
      { label: "Ver movimientos", to: "/inventory/movements", permission: "devices.view" },
    ],
  },
  {
    screenId: "inventory.deviceForm",
    title: "Dispositivo",
    route: "/inventory/devices/new",
    explain: "Alta y edición de un dispositivo del catálogo: tipo, marca, modelo y cuántas piezas tiene.",
    match: (p) => p === "/inventory/devices/new" || p.startsWith("/inventory/devices/import"),
    actions: [
      { label: "¿Cómo cargo varios de golpe?", answer: "En Dispositivos usa «Cargar Excel»: te da la plantilla y la previsualización antes de escribir nada." },
      { label: "Ver dispositivos", to: "/inventory/devices", permission: "devices.view" },
    ],
  },
  {
    screenId: "inventory.deviceDetail",
    title: "Detalle del dispositivo",
    route: "/inventory/devices/:id",
    explain: "Las piezas del dispositivo, quién las tiene y su historial de movimientos.",
    match: (p) => /^\/inventory\/devices\/[^/]+$/.test(p),
    actions: [
      { label: "¿Cómo agrego piezas?", answer: "Con «Agregar unidades» en este detalle: crea piezas nuevas con su folio y sube el disponible." },
      { label: "Ver dispositivos", to: "/inventory/devices", permission: "devices.view" },
      { label: "Ver movimientos", to: "/inventory/movements", permission: "devices.view" },
    ],
  },
  {
    screenId: "notifications",
    title: "Notificaciones",
    route: "/notifications",
    explain: "Tus avisos: tickets, tareas, expedientes y movimientos del sistema.",
    match: (p) => p.startsWith("/notifications"),
    actions: [
      { label: "¿Por qué no me llega el correo?", answer: "Revisa la configuración de correo del sistema; si el aviso aparece aquí, la notificación interna sí se creó." },
      { label: "Ir al inicio", to: "/" },
    ],
  },
  {
    screenId: "inventory.mismatches",
    title: "Diferencias de inventario",
    route: "/inventory/audit/mismatches",
    explain: "Lo que el auditor encontró: piezas, préstamos y kardex que no cuadran.",
    match: (p) => p.startsWith("/inventory/audit/mismatches"),
    actions: [
      { label: "¿Cada cuándo corre el auditor?", answer: "Al arrancar el sistema y cada 24 horas; también puedes pedir una revisión desde el tablero de inventario." },
      { label: "Ver inventario", to: "/inventory", permission: "devices.view" },
    ],
  },
  {
    screenId: "default",
    title: "Puerto Nuevo",
    route: "/",
    explain: "Estoy para explicarte cómo usar el sistema. Elige una opción o pregúntame por una pantalla.",
    match: () => true,
    actions: [
      { label: "¿Cómo creo un ticket?", answer: "Con «Nuevo ticket», en Tickets. Langostín te lleva paso a paso y lo deja listo para Sistemas." },
      { label: "Ir a Tickets", to: "/tickets", permission: "tickets.view" },
      { label: "Ir al inicio", to: "/" },
      { label: "Si algo no funciona", answer: "Avisa a Sistemas con el detalle de lo que intentabas hacer; si es urgente, levanta un ticket." },
    ],
  },
];

/** Pantalla de ayuda que corresponde a una ruta (siempre hay una: `default`). */
/** Arma una pantalla genérica a partir del catálogo de menú (`APP_SCREENS`). */
const screenFromRoute = (pathname: string): HelpScreen | null => {
  const flat: Array<{ path?: string; match?: "exact" | "prefix"; label: string }> = [];
  const walk = (screens: readonly AppScreen[], parentLabel?: string) => {
    for (const screen of screens) {
      const label = navLabel(screen.labelKey) || parentLabel || screen.labelKey;
      flat.push({ path: screen.path, match: screen.match, label });
      if (screen.children) walk(screen.children, label);
    }
  };
  walk(APP_SCREENS);

  const hit = flat
    .filter((item): item is { path: string; match?: "exact" | "prefix"; label: string } => Boolean(item.path))
    .sort((a, b) => b.path.length - a.path.length)
    .find((item) =>
      item.match === "exact" ? pathname === item.path : pathname === item.path || pathname.startsWith(`${item.path}/`),
    );
  if (!hit) return null;

  return {
    screenId: `route:${hit.path}`,
    title: hit.label,
    route: hit.path,
    explain: `Estás en ${hit.label}. Pregúntame por esta pantalla o elige a dónde ir.`,
    match: (p) => p.startsWith(hit.path),
    actions: [{ label: "Ir al inicio", to: "/" }],
  };
};

export const helpScreenFor = (pathname: string): HelpScreen => {
  const registered = HELP_SCREENS.find((screen) => screen.screenId !== "default" && screen.match(pathname));
  if (registered) return registered;
  // Jamás decir "Puerto Nuevo" si estamos en una pantalla del menú: se deduce
  // del catálogo por la ruta.
  const fromRoute = pathname === "/" ? null : screenFromRoute(pathname);
  if (fromRoute) return fromRoute;
  if (pathname === "/") return HELP_SCREENS.find((screen) => screen.screenId === "default") as HelpScreen;
  // La ruta está en inglés: si la pantalla no está registrada, no se usa como nombre.
  const title = "esta pantalla";
  return {
    screenId: `route:${pathname}`,
    title,
    route: pathname,
    explain: `Estás en ${title}. Pregúntame por esta pantalla o elige a dónde ir.`,
    match: (p) => p === pathname,
    actions: [{ label: "Ir al inicio", to: "/" }],
  };
};

/** ¿La ruta tiene su propio chat y por eso no debe salir el botón flotante? */
export const isHelpHidden = (pathname: string): boolean => HELP_HIDDEN_ROUTES.some((route) => pathname.startsWith(route));

export type HelpOption = {
  key: string;
  label: string;
  icon?: ReactNode;
  answer?: string;
  to?: string;
};
