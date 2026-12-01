/**
 * Academia El Árbol: ruta de entrenamiento para managers y reclutadores.
 *
 * Contenido adaptado de los manuales internos (oficina-ia/manuales) SOLO con lo que un manager
 * necesita para trabajar. No incluye accesos, cifras del negocio, bonos de la agencia ni
 * pasos de Backstage: eso es exclusivo de la dirección.
 *
 * Las respuestas correctas (`answer`) se usan solo en el servidor; al navegador se manda el
 * examen sin respuestas (ver `publicQuiz`).
 */

export type LessonSection = {
  heading: string;
  body?: string;
  bullets?: string[];
};

export type QuizQuestion = {
  q: string;
  options: string[];
  /** índice de la opción correcta */
  answer: number;
  /** explicación que se muestra al revisar */
  why: string;
};

export type Lesson = {
  id: string;
  order: number;
  title: string;
  summary: string;
  minutes: number;
  sections: LessonSection[];
  quiz: QuizQuestion[];
};

/** Porcentaje mínimo para aprobar un examen. */
export const PASS_SCORE = 80;

export const LESSONS: Lesson[] = [
  {
    id: "bienvenida",
    order: 1,
    title: "Bienvenida: El Árbol y tu papel",
    summary: "Qué es la agencia, qué hace un manager y cómo se trabaja aquí.",
    minutes: 8,
    sections: [
      {
        heading: "Somos una escuela",
        body:
          "El Árbol es una agencia oficial de TikTok LIVE. Nuestro trabajo es que cada creador transmita con constancia, crezca y se quede. No se mide por cuántas personas firman, sino por cuántas hacen LIVE, crecen y siguen con nosotros.",
      },
      {
        heading: "Qué hace un manager",
        bullets: [
          "Recluta creadores con potencial y los presenta a la agencia.",
          "Acompaña todos los días a los creadores que tiene asignados: mensajes, dudas, recordatorios y ánimo.",
          "Da las capacitaciones básicas y deja constancia en la Bitácora.",
          "Cumple sus metas y misiones de cada semana y mes.",
        ],
      },
      {
        heading: "Qué NO hace un manager",
        bullets: [
          "No envía invitaciones de TikTok ni maneja contratos: eso lo hace solo la dirección.",
          "No promete dinero, regalos ni resultados a nadie.",
          "No habla de otras agencias ni invita a creadores que ya tienen agencia.",
          "No comparte datos de creadores ni de la agencia fuera del panel.",
        ],
      },
      {
        heading: "Tu herramienta es este panel",
        body:
          "Aquí tienes a tus creadores, tus tareas diarias, el envío de KPI, los mensajes de WhatsApp, la Bitácora y esta Academia. Todo lo que haces con un creador se registra aquí: eso te protege a ti, al creador y a la agencia.",
      },
      {
        heading: "Confidencialidad",
        body:
          "La información de los creadores (teléfonos, resultados, datos personales) es de la agencia y se usa solo para trabajar con ellos. Llevarse creadores o datos a otro proyecto rompe tu acuerdo con El Árbol.",
      },
    ],
    quiz: [
      {
        q: "¿Cómo mide El Árbol el buen trabajo de reclutamiento?",
        options: [
          "Por cuántas personas firman",
          "Por cuántos creadores hacen LIVE, crecen y se quedan",
          "Por cuántos mensajes se envían al día",
        ],
        answer: 1,
        why: "Una firma sin LIVE no sirve. Lo que cuenta es que el creador transmita, crezca y se quede.",
      },
      {
        q: "Un prospecto ya está listo para entrar. ¿Quién le manda la invitación de TikTok?",
        options: ["Tú, desde tu cuenta", "La dirección de la agencia", "El mismo creador se invita"],
        answer: 1,
        why: "Las invitaciones y contratos los maneja solo la dirección.",
      },
      {
        q: "¿Dónde queda registro de lo que haces con cada creador?",
        options: ["En mi WhatsApp personal", "En el panel (Bitácora, tareas, KPI)", "No hace falta registrarlo"],
        answer: 1,
        why: "El registro en el panel es la evidencia que protege a todos.",
      },
      {
        q: "¿Qué está prohibido?",
        options: [
          "Recordarle a un creador su horario de LIVE",
          "Llevarte creadores o sus datos a otro proyecto",
          "Contestar sus dudas por WhatsApp",
        ],
        answer: 1,
        why: "Los datos y la relación con los creadores son de la agencia.",
      },
    ],
  },
  {
    id: "reglas-de-oro",
    order: 2,
    title: "Las 10 reglas de oro",
    summary: "Lo que nunca se hace. Una sola falta puede costarle el contrato a la agencia.",
    minutes: 10,
    sections: [
      {
        heading: "Por qué importa",
        body:
          "TikTok sanciona a la agencia por lo que hacen sus creadores y su equipo. Desde diciembre de 2026, con muy pocos casos graves en un mes (menores, contenido sexual o fraude financiero) la agencia puede perder su contrato. Por eso aquí hay cero tolerancia.",
      },
      {
        heading: "Las 10 reglas",
        bullets: [
          "1. Antes de hablarle a un creador, pide a la dirección que verifique si está disponible. Si ya tiene agencia o invitación, no se le escribe.",
          "2. Nunca comparar agencias ni ofrecer \"pasarse\". No dar follow, apoyo ni regalos a creadores de otras agencias.",
          "3. Nada de bots, mensajes masivos ni comentarios repetidos.",
          "4. Monedas y regalos de TikTok solo por el canal oficial. Nunca ofrecer recargas.",
          "5. Una cuenta por persona. Nada de cuentas secundarias.",
          "6. Solo creadores mayores de 18 que transmiten desde LATAM.",
          "7. Persona real en cámara: nada de imagen fija, video grabado, pantalla filmada o filtros solos.",
          "8. Nunca pedir regalos por enfermedad o necesidad económica, ni sin interactuar.",
          "9. Nada de humillaciones, castigos fuertes, sexualización, desnudez ni menores en el LIVE.",
          "10. Nada de promesas falsas a creadores ni a espectadores.",
        ],
      },
      {
        heading: "Juegos y efectos",
        body:
          "TikTok no paga por juegos mecánicos, efectos a pantalla completa que se disparan con regalos ni recompensas a cambio de interacción. No recomiendes ningún juego, alerta o dinámica con dinero sin la aprobación de la dirección.",
      },
      {
        heading: "Si ves algo raro",
        body:
          "Avisa a la dirección el mismo día. Un caso de menores o contenido sexual es baja inmediata del creador. Nunca regañes en público: habla en privado y junta capturas.",
      },
    ],
    quiz: [
      {
        q: "Encontraste un streamer buenísimo. ¿Qué haces primero?",
        options: [
          "Le escribo de inmediato antes que otra agencia",
          "Pido a la dirección que verifique si está disponible",
          "Le doy follow y regalos para que me note",
        ],
        answer: 1,
        why: "Escribirle a alguien que ya tiene agencia es poaching y se multa fuerte.",
      },
      {
        q: "Un creador quiere hacer LIVE solo con una foto y música. ¿Se puede?",
        options: ["Sí, si es poco tiempo", "No: debe ser una persona real en cámara", "Sí, con un filtro"],
        answer: 1,
        why: "Imagen fija, video grabado o filtros solos no son LIVE válido.",
      },
      {
        q: "Un espectador ofrece venderle monedas baratas a tu creador. ¿Qué le dices?",
        options: [
          "Que acepte, así gana más",
          "Que no: monedas y regalos solo por el canal oficial de TikTok",
          "Que lo haga solo una vez",
        ],
        answer: 1,
        why: "Las recargas por fuera son fraude financiero y pueden bloquear al creador para siempre.",
      },
      {
        q: "¿Qué pasa si detectas a un menor en el LIVE de un creador?",
        options: [
          "Nada, si no hay regalos",
          "Se avisa a la dirección el mismo día: es una falta gravísima",
          "Se le pide que salga después del LIVE",
        ],
        answer: 1,
        why: "Los casos de menores pueden costarle el contrato a la agencia.",
      },
      {
        q: "¿Puedes recomendar un juego de regalos que activa efectos en pantalla?",
        options: ["Sí, sube los regalos", "Solo con aprobación de la dirección", "Sí, si el creador quiere"],
        answer: 1,
        why: "TikTok marca muchos de estos juegos como no monetizables.",
      },
    ],
  },
  {
    id: "reclutamiento",
    order: 3,
    title: "Cómo reclutar bien",
    summary: "A quién buscar, cómo escribirle y qué pasa después.",
    minutes: 12,
    sections: [
      {
        heading: "A quién buscar",
        bullets: [
          "Energía y confianza en cámara, constancia y una forma propia de expresarse.",
          "Que acepte consejos: pesa más que el talento.",
          "Señales en su cuenta: 3 a 5 LIVEs por semana de más de 1 hora, más de 3 videos por semana y comunidad activa.",
          "Mayor de 18, transmite desde LATAM, una sola cuenta, sin baneos.",
        ],
      },
      {
        heading: "Filtro de El Árbol",
        body:
          "Antes de presentar a un prospecto, pídele que haga al menos 5 días de LIVE, 10 horas y 1,000 diamantes. Si todavía no cumple, anótalo y búscalo otra vez cada semana: muchos cumplen en pocos días.",
      },
      {
        heading: "Cómo escribir",
        bullets: [
          "Preséntate como cazatalentos de El Árbol.",
          "Dile qué le viste de bueno (su voz, su estilo, su energía). Para eso, mira su contenido antes.",
          "Cuéntale un caso real de alguien de su mismo estilo que empezó de cero.",
          "Explica lo que recibe: capacitación, acompañamiento, eventos, campañas y comunidad.",
          "Tono humano, mensaje corto y distinto para cada persona. Nunca copiar y pegar a muchos.",
          "Sin promesas: los apoyos dependen de sus horas y días de LIVE.",
        ],
      },
      {
        heading: "El camino del prospecto",
        bullets: [
          "Tú lo encuentras y lo registras en el panel.",
          "La dirección verifica que esté disponible.",
          "Contacto en menos de 48 horas.",
          "Prueba: 3 LIVEs mostrando la cara.",
          "La dirección envía la invitación y TikTok la aprueba (1 a 7 días).",
          "Entra a la ruta de sus primeros 30 días.",
        ],
      },
      {
        heading: "Cómo saber si lo haces bien",
        body:
          "No cuentan las firmas. Cuentan los que hacen LIVE en su primera semana, los que siguen después de 15 días y los que se gradúan en sus primeros 90 días.",
      },
    ],
    quiz: [
      {
        q: "¿Qué pesa más al elegir a un prospecto?",
        options: ["Que tenga muchos seguidores", "Que acepte consejos y sea constante", "Que sea tu amigo"],
        answer: 1,
        why: "Un creador constante que escucha crece más que uno con talento que no escucha.",
      },
      {
        q: "Un prospecto lleva 2 días de LIVE y 300 diamantes. ¿Qué haces?",
        options: [
          "Lo presento ya a la agencia",
          "Le pido que llegue al filtro (5 días, 10 h, 1,000 diamantes) y lo busco cada semana",
          "Lo descarto para siempre",
        ],
        answer: 1,
        why: "El filtro protege la calidad. El re-enganche semanal recupera a muchos.",
      },
      {
        q: "¿Cuál es un buen primer mensaje?",
        options: [
          "El mismo texto enviado a 50 personas",
          "Uno corto, personal, que diga qué te gustó de su contenido",
          "Uno que prometa ganar mucho dinero",
        ],
        answer: 1,
        why: "Mensajes personales y sin promesas. Los masivos son spam.",
      },
      {
        q: "¿En cuánto tiempo hay que contactar a un prospecto verificado?",
        options: ["En menos de 48 horas", "En un mes", "Cuando tengas tiempo"],
        answer: 0,
        why: "Las postulaciones vencen y el interés se enfría rápido.",
      },
    ],
  },
  {
    id: "primeros-30-dias",
    order: 4,
    title: "Los primeros 30 días del creador",
    summary: "La etapa más importante: que haga LIVE desde la primera semana y no abandone.",
    minutes: 12,
    sections: [
      {
        heading: "La meta número 1",
        body:
          "Cada nuevo debe hacer LIVE al menos 5 días dentro de sus primeros 14 días. TikTok lo mide: si muchos nuevos no lo cumplen, la agencia recibe menos invitaciones el mes siguiente. Y si alguien abandona en sus primeros 15 días, también cuenta en contra.",
      },
      {
        heading: "Primeras 24 horas",
        bullets: [
          "Bienvenida y unirse al grupo oficial.",
          "Seguir a la agencia y a su manager.",
          "Leer las reglas.",
          "Subir 2 videos de presentación.",
          "Agendar su primer LIVE con un horario fijo.",
        ],
      },
      {
        heading: "Ruta de 30 días",
        bullets: [
          "Día 1: bienvenida, metas y horario fijo.",
          "Días 2 y 3: perfil listo (nombre fácil de buscar, descripción con su horario).",
          "Semana 1: primeros LIVEs de 1 hora o más. Tú entras a su LIVE a dar ánimo.",
          "Lunes 20:00: LIVE de presentación de novatos.",
          "Semana 2: comunidad (Fan Club, saludar por nombre, batallas con compañeros).",
          "Día 15: revisión de horas, días y avance.",
          "Semana 3: su estilo y sus videos (2 al día, uno antes de cada LIVE).",
          "Día 30: celebramos su primer mes y le explicamos niveles y bonos.",
        ],
      },
      {
        heading: "Metas del nuevo",
        body:
          "60 horas de LIVE al mes (2 a 3 horas diarias a la misma hora), LIVE la mayoría de los días, su primer regalo en la primera semana y Fan Club activo.",
      },
      {
        heading: "Señales de alerta",
        bullets: [
          "2 días sin LIVE: mensaje tuyo, amable y personal.",
          "3 días sin LIVE en sus primeros 15 días: llamada.",
          "Si falta a su horario: pregúntale por qué y ajústenlo juntos.",
        ],
      },
    ],
    quiz: [
      {
        q: "¿Cuál es la meta número 1 de un creador nuevo?",
        options: [
          "Ganar un millón de diamantes",
          "Hacer LIVE al menos 5 días en sus primeros 14 días",
          "Tener 10,000 seguidores",
        ],
        answer: 1,
        why: "TikTok mide esa regla y afecta las invitaciones de toda la agencia.",
      },
      {
        q: "Un nuevo lleva 3 días sin LIVE en su segunda semana. ¿Qué haces?",
        options: ["Esperar a que vuelva", "Llamarle", "Darlo de baja"],
        answer: 1,
        why: "En los primeros 15 días, 3 días sin LIVE = llamada. Nunca se da de baja en esa etapa.",
      },
      {
        q: "¿Cuántas horas de LIVE al mes buscamos en un nuevo?",
        options: ["10 horas", "60 horas", "200 horas"],
        answer: 1,
        why: "2 a 3 horas diarias a la misma hora.",
      },
      {
        q: "¿Qué debe hacer en sus primeras 24 horas?",
        options: [
          "Pedir regalos a sus amigos",
          "Unirse al grupo, leer las reglas, subir 2 videos y agendar su primer LIVE",
          "Nada, empieza la semana siguiente",
        ],
        answer: 1,
        why: "Arrancar rápido es lo que más reduce el abandono.",
      },
    ],
  },
  {
    id: "lives-que-crecen",
    order: 5,
    title: "LIVEs que crecen",
    summary: "Cómo ayudar a tus creadores a tener LIVEs con interacción y regalos.",
    minutes: 12,
    sections: [
      {
        heading: "La idea principal",
        body:
          "Un LIVE es una experiencia en tiempo real con una persona en el centro. Sin interacción es solo un video largo. Las funciones de TikTok convierten \"pedir regalos\" en un juego con meta, reconocimiento y respuesta.",
      },
      {
        heading: "Rutina de cada LIVE",
        bullets: [
          "Antes: luz, internet, agua; subir un video; título y portada; compartir el LIVE; preparar tema y meta.",
          "Durante: saludar por nombre, preguntas fáciles, agradecer cada regalo, pedir follow y compartir cada 5 minutos, batallas.",
          "Después: revisar estadísticas, agradecer a quien apoyó, planear el siguiente.",
        ],
      },
      {
        heading: "Los 4 elementos de la interacción",
        bullets: [
          "Saludo: distinto para nuevos, frecuentes y callados.",
          "Conversación: preguntas fáciles, dar su opinión y regresar la pregunta. Nunca más de 10 segundos en silencio.",
          "Guía: una acción a la vez, hablar en \"nosotros\", metas y encuestas.",
          "Gratitud: por nombre y sincera.",
        ],
      },
      {
        heading: "Funciones de TikTok",
        bullets: [
          "LIVE goal: siempre, con meta baja para nuevos.",
          "Cofre: al inicio, cuando baja la interacción y al cerrar.",
          "Deseos (Viewer Wishes): 3 a 5 deseos baratos para empezar.",
          "Batallas: con compañeros del mismo nivel y retos suaves.",
          "Fan Club: desde el primer día.",
          "Rankings: los nuevos compiten en Rising Stars.",
        ],
      },
      {
        heading: "Receta del primer regalo",
        body:
          "Meta con un regalo barato en los primeros 5 minutos, un deseo de \"primer regalo\", un cofre pequeño y responder al instante a quien regala.",
      },
    ],
    quiz: [
      {
        q: "¿Qué convierte un video largo en un buen LIVE?",
        options: ["Música alta", "La interacción con la gente", "Pedir regalos seguido"],
        answer: 1,
        why: "Saludar, conversar, guiar y agradecer.",
      },
      {
        q: "¿Cuánto silencio es demasiado?",
        options: ["Más de 10 segundos", "Más de 2 minutos", "El silencio no importa"],
        answer: 0,
        why: "El silencio hace que la gente se vaya.",
      },
      {
        q: "¿En qué ranking conviene que compita un nuevo?",
        options: ["El ranking global", "Rising Stars", "Ninguno"],
        answer: 1,
        why: "Rising Stars es para nuevos y les da visibilidad.",
      },
      {
        q: "¿Cuándo se agradece un regalo?",
        options: ["Al final del LIVE", "Al instante, por nombre", "Solo si es grande"],
        answer: 1,
        why: "La gratitud inmediata y personal hace que vuelvan a apoyar.",
      },
    ],
  },
  {
    id: "servicios-y-evidencia",
    order: 6,
    title: "Servicios obligatorios y la Bitácora",
    summary: "Lo que TikTok exige darle a cada creador y cómo dejar constancia.",
    minutes: 8,
    sections: [
      {
        heading: "Lo que TikTok exige",
        body:
          "Si la agencia no da los servicios básicos y el creador lo demuestra, TikTok le permite irse. Si la agencia sí tiene pruebas, recibe una compensación. Los servicios básicos son:",
        bullets: [
          "Comunicación diaria: nunca ignorar ni bloquear a un creador.",
          "Capacitación básica: funciones de LIVE, técnicas de LIVE y normas de contenido.",
          "Responder sus dudas y avisarle de eventos y campañas.",
          "Cumplir a tiempo todo lo que se le prometió.",
        ],
      },
      {
        heading: "La Bitácora de servicios",
        bullets: [
          "Cada contacto, capacitación, duda resuelta o aviso se registra en la Bitácora.",
          "Mucho se registra solo: el envío de KPI, los mensajes abiertos desde \"Mensajes WhatsApp\" y las tareas cerradas.",
          "Para capacitar a varios a la vez usa \"Registrar a varios\".",
          "Agrega una captura cuando puedas: es la mejor prueba.",
        ],
      },
      {
        heading: "El semáforo",
        bullets: [
          "Verde: contacto en la última semana y las 3 capacitaciones hechas.",
          "Amarillo: de 8 a 14 días sin contacto, o capacitaciones pendientes.",
          "Rojo: más de 14 días sin contacto. Atiéndelo hoy.",
        ],
      },
    ],
    quiz: [
      {
        q: "¿Cuáles son las 3 capacitaciones básicas?",
        options: [
          "Funciones de LIVE, técnicas de LIVE y normas de contenido",
          "Edición, música y maquillaje",
          "Ventas, finanzas y contratos",
        ],
        answer: 0,
        why: "Son las que TikTok pide y las que mide el semáforo.",
      },
      {
        q: "Un creador está en rojo. ¿Qué significa?",
        options: ["Que tuvo una infracción", "Que lleva más de 14 días sin contacto registrado", "Que ganó poco"],
        answer: 1,
        why: "Rojo = sin atención. Hay que contactarlo hoy y registrarlo.",
      },
      {
        q: "Diste la capacitación de normas a 8 creadores en una llamada. ¿Cómo lo registras?",
        options: ["Uno por uno a mano", "Con \"Registrar a varios\" en la Bitácora", "No lo registro"],
        answer: 1,
        why: "Marcas a quienes asistieron y se registra a todos de una vez.",
      },
      {
        q: "¿Para qué sirve la Bitácora?",
        options: [
          "Para vigilar a los creadores",
          "Para probar que la agencia dio los servicios que TikTok exige",
          "Para nada importante",
        ],
        answer: 1,
        why: "Es la evidencia que protege a la agencia y al manager.",
      },
    ],
  },
  {
    id: "tu-rutina",
    order: 7,
    title: "Tu rutina de trabajo",
    summary: "Qué hacer cada día, cada semana y cada mes con el panel.",
    minutes: 8,
    sections: [
      {
        heading: "Cada día",
        bullets: [
          "Abre \"Tareas diarias\": ahí están tus tareas y alertas.",
          "Revisa quién lleva 2 días sin LIVE y mándale mensaje.",
          "Contesta todas las dudas de tus creadores el mismo día.",
          "En la noche entra a los LIVEs de tus nuevos a dar ánimo.",
          "Cierra tus tareas en el panel.",
        ],
      },
      {
        heading: "Cada semana",
        bullets: [
          "Lunes: envía el KPI a cada creador desde \"Envío de KPI\" y acompaña la presentación de novatos.",
          "Jueves: capacitación de LIVE; registra la asistencia en la Bitácora.",
          "Revisa el semáforo y deja a todos en verde o amarillo.",
          "Busca otra vez a los prospectos que aún no cumplían el filtro.",
        ],
      },
      {
        heading: "Cada mes",
        bullets: [
          "Inicio de mes: recibes tus metas y misiones.",
          "Día 15: revisión de avance a mitad de mes.",
          "Del 20 al fin de mes: empujón final con tus creadores que pueden subir de nivel.",
          "Fin de mes: revisión de resultados y de tu comisión.",
        ],
      },
    ],
    quiz: [
      {
        q: "¿Qué es lo primero que abres cada día?",
        options: ["Backstage", "\"Tareas diarias\" en el panel", "Las redes de otras agencias"],
        answer: 1,
        why: "\"Tareas diarias\" junta tus tareas y alertas.",
      },
      {
        q: "¿Qué día se envía el KPI a cada creador?",
        options: ["Lunes", "Sábado", "Solo a fin de mes"],
        answer: 0,
        why: "El KPI del lunes marca la semana.",
      },
      {
        q: "¿Qué haces del 20 al fin de mes?",
        options: [
          "Descansar",
          "Empujón final con los creadores que pueden subir de nivel",
          "Reclutar solamente",
        ],
        answer: 1,
        why: "Los últimos días deciden el resultado del mes.",
      },
    ],
  },
  {
    id: "retencion",
    order: 8,
    title: "Retención e inactividad",
    summary: "Cómo rescatar a un creador que se está apagando, y qué no hacer.",
    minutes: 6,
    sections: [
      {
        heading: "El seguimiento",
        bullets: [
          "Recordatorio diario en el grupo.",
          "2 días sin LIVE: mensaje uno a uno.",
          "7 días sin LIVE: entra a la lista de rescate con un plan (nuevo horario, meta pequeña, batalla con un compañero).",
        ],
      },
      {
        heading: "Las bajas",
        body:
          "Nunca se da de baja a un creador en sus primeros 15 días: cuenta como abandono y afecta a toda la agencia. Solo después de su primer mes, si sigue inactivo, la dirección decide. Un manager nunca da de baja a nadie por su cuenta.",
      },
      {
        heading: "Cómo hablarle a un creador que se apagó",
        bullets: [
          "Pregunta cómo está antes de hablar de LIVEs.",
          "Escucha qué le pasó: horario, ánimo, trabajo, equipo.",
          "Propón un paso pequeño: \"¿hacemos 1 hora mañana a tu hora de siempre?\".",
          "Regístralo en la Bitácora.",
        ],
      },
    ],
    quiz: [
      {
        q: "¿Quién decide la baja de un creador?",
        options: ["El manager", "La dirección", "El grupo de WhatsApp"],
        answer: 1,
        why: "Un manager nunca da de baja a nadie por su cuenta.",
      },
      {
        q: "Un creador lleva 7 días sin LIVE. ¿Qué sigue?",
        options: ["Darlo de baja", "Lista de rescate con un plan", "Ignorarlo"],
        answer: 1,
        why: "Un plan pequeño y personal rescata a muchos.",
      },
      {
        q: "¿Se puede dar de baja a un nuevo en su día 10?",
        options: ["Sí, si no hace LIVE", "No: en los primeros 15 días nunca", "Sí, con permiso del creador"],
        answer: 1,
        why: "Cuenta como abandono y afecta las invitaciones de la agencia.",
      },
    ],
  },
];

export const LESSON_IDS = LESSONS.map((l) => l.id);

export function getLesson(id: string) {
  return LESSONS.find((l) => l.id === id) ?? null;
}

/** Examen sin respuestas, para mandarlo al navegador. */
export function publicQuiz(lesson: Lesson) {
  return lesson.quiz.map((q) => ({ q: q.q, options: q.options }));
}

/** Califica en el servidor. Devuelve porcentaje y la revisión por pregunta. */
export function gradeQuiz(lesson: Lesson, answers: number[]) {
  const review = lesson.quiz.map((q, i) => ({
    correct: answers[i] === q.answer,
    answer: q.answer,
    why: q.why,
  }));
  const right = review.filter((r) => r.correct).length;
  const score = Math.round((right / lesson.quiz.length) * 100);
  return { score, passed: score >= PASS_SCORE, review };
}
