// Página de WIFIGATE Manager en español.
export default {
  metaTitle: "Entrada fluida en todos tus edificios | WIFIGATE Manager",
  metaDescription: "Apertura automática, invitaciones sin código y todos tus edificios en un panel. Para empresas de mantenimiento y juntas de propietarios. $1.90 al mes por cada controlador.",
  marketing: {
    hero: {
      eyebrow: "WIFIGATE Manager",
      title: "Una entrada fluida y automática para cada residente, en todos tus edificios",
      lead: "Con WIFIGATE Manager, las empresas de mantenimiento y las juntas de propietarios gestionan las entradas de todos sus edificios desde un solo lugar. Los residentes entran sin demoras y los invitados reciben un permiso temporal con solo tocar un botón, en lugar del código del intercomunicador.",
      ctaPrimary: "Habla con nosotros",
      note: "Para empresas de mantenimiento, empresas administradoras y juntas de propietarios."
    },
    spotlights: [
      {
        page: "auto-open",
        eyebrow: "Auto Open",
        title: "Llegan y la entrada se abre",
        text: "Los residentes llegan y la puerta o el portón se abre automáticamente. El teléfono se queda en el bolsillo, sin control remoto y sin código.",
        link: "Conoce la apertura automática"
      },
      {
        page: "quick-guest-invite",
        eyebrow: "Invitaciones",
        title: "El código del intercomunicador se queda con los residentes",
        points: [
          "Repartidores e invitados reciben un enlace con un solo toque, por ejemplo por WhatsApp",
          "El enlace incluye un permiso de acceso temporal, indicaciones para llegar y la ubicación del edificio",
          "El permiso caduca solo: una invitación rápida para un repartidor es válida entre 15 minutos y 24 horas",
          "El código ya no circula entre repartidores, invitados y personal de servicio"
        ],
        link: "Conoce las invitaciones"
      },
      {
        page: "login",
        eyebrow: "Gestión cómoda y sencilla",
        title: "Todos los edificios, en un solo panel de control",
        points: [
          "Usuarios, invitados, eventos programados e historial de accesos, todo en un solo lugar",
          "Una interfaz sencilla y clara, que funciona de forma estable en todos tus edificios",
          "Gestión segura"
        ],
        link: "Ir al panel de control"
      }
    ],
    pricing: {
      eyebrow: "Precios",
      title: "Una tarifa por controlador en todos los edificios",
      subtitle: "El controlador WIFIGATE funciona por completo también sin suscripción. Solo la necesitas para los sistemas que añadas a WIFIGATE Manager.",
      badge: "Un precio único y sencillo",
      systemsName: "Controladores",
      systemsPer: "al mes por controlador*",
      systemsRange: "Un Dual Control con dos controladores cuenta como 2 unidades. Una persiana con un solo controlador contaría como 1.",
      systemsDesc: null,
      systemsF1: "Cada controlador físico se cuenta una sola vez, aunque esté en varios grupos",
      systemsF2: null,
      systemsF3: "Un sistema añadido a mitad de mes se cobra por días",
      systemsF4: "Sin compromiso de permanencia mínima",
      systemsFootnote: "* Mínimo mensual: $1.90, aunque no haya ningún sistema vinculado a «Mis sistemas».",
      organizationsName: "Organizaciones",
      organizationsPer: "al mes por organización adicional",
      organizationsRange: "¿Gestionas muchos edificios? Repártelos en organizaciones por zona o cliente, cada una con sus propios administradores y sin acceso a las demás.",
      organizationsDesc: null,
      organizationsF1: "Las 3 primeras organizaciones, gratis en cada cuenta",
      organizationsF2: "$1 al mes por cada organización adicional",
      organizationsF3: null,
      organizationsF4: "Una cuenta, una factura al mes",
      planCta: "Habla con nosotros",
      note: "Los precios están en dólares estadounidenses (USD) y no incluyen el IVA. Una suscripción activa tiene un cargo mínimo de $1.90 al mes, aunque no haya ningún sistema vinculado. Se hace un solo cargo al comienzo de cada mes por el mes anterior, calculado por días."
    },
    hierarchy: {
      eyebrow: "Ejemplo de organizaciones y sistemas",
      subtitle: "Así puede verse la cuenta de una empresa administradora con edificios y barreras de estacionamiento en dos ciudades.\nCada ciudad es una organización con sus propios administradores.",
      account: { name: "Tu cuenta", product: "WIFIGATE Manager", count: "17 sistemas" },
      branches: [
        { kind: "organization", name: "Ciudad 1", tag: "Organización", admins: "Administradores de Ciudad 1", count: "12 sistemas", systems: "bbbgbbbgbbbg" },
        { kind: "organization", name: "Ciudad 2", tag: "Organización", admins: "Administradores de Ciudad 2", count: "2 sistemas", systems: "bg" },
        { kind: "none", name: "Sin organización", tag: "Mis sistemas", scope: "Los gestionas tú directamente", count: "3 sistemas", systems: "bbg" }
      ],
      legend: { building: "Entrada de edificio", barrier: "Barrera de estacionamiento" }
    },
    calculator: {
      heading: "Calculadora de WIFIGATE Manager",
      lead: "Elige cuántos controladores y organizaciones tienes y mira al instante el precio mensual.",
      systems: "Número de controladores",
      organizations: "Número de organizaciones",
      organizationsNote: "Las 3 primeras organizaciones son gratis",
      per: "al mes, sin IVA",
      systemsLine: "{n} controladores × $1.90",
      minimumLine: "Mínimo mensual: $1.90",
      freeOrganizations: "Organizaciones incluidas gratis",
      paidOrganizations: "{n} organizaciones adicionales × $1",
      cta: "Habla con nosotros"
    },
    audience: {
      label: "Pensado para:",
      residential: "Edificios residenciales",
      offices: "Oficinas",
      sports: "Instalaciones deportivas",
      parking: "Estacionamientos"
    },
    steps: {
      eyebrow: "Cómo funciona",
      title: "Tres pasos para cada edificio",
      subtitle: "Empieza con un edificio y añade todos los demás de la misma forma.",
      s1t: "Instala un controlador en la entrada",
      s1x: "Instala un controlador WIFIGATE en el portón, la puerta o la barrera de cada edificio y conéctalo a la red WiFi.",
      s2t: "Añade los edificios al panel de control",
      s2x: "Exporta cada sistema desde la aplicación al [[panel de control del sitio web de WIFIGATE]].",
      s3t: "Incorpora a los residentes",
      s3x: "Añade a los residentes y elige quién tiene apertura automática y quién puede invitar. Configura eventos programados y gestiona los permisos, el historial y la apertura a distancia desde cualquier navegador."
    },
    benefits: {
      eyebrow: "Por qué las empresas de mantenimiento eligen WIFIGATE Manager",
      title: "Entrada fluida. En cada edificio.",
      subtitle: "Todo lo que una empresa de mantenimiento necesita para que los residentes entren sin complicaciones en todos los edificios.",
      b1t: "Todos los edificios en un solo lugar",
      b1x: "Todos tus edificios aparecen en un solo panel de control y los ves de un vistazo.",
      b2t: "¿Se fue un residente? Quítale el permiso",
      b2x: "Da de alta y de baja a residentes, proveedores y personal de servicio en segundos, sin cambiar el código de todo el edificio.",
      b3t: "Sabes quién entró y cuándo",
      b3x: "Un historial de accesos de cada edificio, útil para aclarar quejas e incidentes.",
      b4t: "La junta gestiona, tú tienes el control",
      b4x: "Puedes nombrar administradores propios para cada edificio, por ejemplo, la junta de propietarios. Solo ven su edificio, no los datos de facturación.",
      b5t: "Funciona también sin internet",
      b5x: "La apertura con el teléfono junto a la entrada funciona por Bluetooth, incluso cuando no hay internet en el edificio.",
      b6t: "Funciona con el equipo que ya tienes",
      b6x: "El controlador WIFIGATE se conecta a los portones, puertas de entrada, barreras de estacionamiento y cortinas metálicas que ya tienes, y funciona en paralelo con el intercomunicador o el sistema de control de acceso ya instalado."
    },
    secure: {
      eyebrow: "Seguridad",
      title: "Control a gran escala, con seguridad",
      subtitle: "Creado para organizaciones que gestionan muchas entradas.",
      i1t: "Comunicación cifrada",
      i1x: "Los comandos y los permisos viajan por una conexión cifrada, pensada para proteger los datos de acceso durante la transmisión.",
      i2t: "En la entrada, la apertura sigue funcionando",
      i2x: "La apertura con el teléfono junto a la entrada sigue funcionando de forma local, incluso sin conexión a internet.",
      i3t: "Roles para cada equipo",
      i3x: "Los administradores de cada organización gestionan solo los sistemas que tienen a su cargo."
    },
    faq: {
      q1: "¿Cómo obtiene un residente la apertura automática?",
      a1: "El administrador del edificio se la autoriza al invitarlo.",
      q2: "¿Quién puede enviar invitaciones?",
      a2: "Los administradores y los residentes a los que el administrador se lo haya permitido\nUna invitación rápida para un repartidor es válida entre 15 minutos y 24 horas\nEl residente puede anular las invitaciones que envió, y el administrador puede anular cualquiera",
      q3: "¿El invitado tiene que instalar una aplicación?",
      a3: "Sí, la aplicación WIFIGATE. El invitado abre el enlace que recibió y, al llegar, abre la entrada desde el teléfono.",
      q4: "¿Qué sistemas se pueden gestionar?",
      a4: "Sistemas individuales, Dual Control y cortinas metálicas eléctricas, y también grupos de ellos. La cortina metálica eléctrica solo se acciona desde la aplicación, junto a la cortina.",
      q5: "¿Puedo gestionar varios edificios o clientes?",
      a5: "Sí. Cada zona o cliente puede ser una organización aparte, con sus propios administradores. Tienes 3 organizaciones gratis y cada organización adicional cuesta $1 al mes.",
      q6: "¿Cuántos edificios puede tener una organización?",
      a6: "No hay límite. Una organización puede tener tantos edificios como quieras, y puedes añadir sistemas en cualquier momento.",
      q7: "¿Qué ve la junta de propietarios?",
      a7: "Los administradores de una organización gestionan solo los sistemas de su organización.\n\nNo ven otras organizaciones, tus sistemas privados ni los datos de facturación.",
      q8: "¿Qué pasa cuando no hay internet en la entrada?",
      a8: "La apertura con el teléfono junto a la entrada funciona por Bluetooth y no depende de internet, del servicio en la nube ni de la suscripción.",
      q9: "¿Los comandos son seguros?",
      a9: "Los datos y los comandos viajan por conexiones cifradas entre el panel de control, nuestros servidores y el controlador. Al panel de control se entra con Google o Apple, más un código de verificación.",
      q10: "¿Cómo se calcula el cargo mensual?",
      a10: "$1.90 al mes por cada controlador\nUn sistema añadido o quitado a mitad de mes se cobra solo por los días que estuvo en el panel de control\nUn solo cargo al comienzo de cada mes por el mes anterior\nLos precios están en dólares estadounidenses, sin IVA",
      q11: "¿Hay un cargo mínimo?",
      a11: "Sí. Una suscripción activa tiene un cargo mínimo de $1.90 al mes, el precio de un controlador, aunque no haya ningún sistema vinculado. El controlador WIFIGATE en sí nunca necesita suscripción."
    },
    shop: {
      title: "Todo empieza con un controlador WIFIGATE",
      text: "Cada sistema del panel de control es un controlador WIFIGATE instalado en la entrada. Elige en la tienda el controlador adecuado para tu portón, puerta o cortina metálica.",
      button: "Ir a la tienda"
    },
    cta: {
      title: "Dales a tus residentes una forma de entrar que notarán cada día",
      text: "Cuéntanos cuántos edificios gestionas y prepararemos contigo los primeros pasos.",
      button: "Habla con nosotros"
    }
  }
};
