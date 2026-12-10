// Página de WIFIGATE Manager en español.
export default {
  metaTitle: "Acceso fácil en todos tus edificios | WIFIGATE Manager",
  metaDescription: "Ofrece apertura automática a los residentes y envía enlaces de acceso a las visitas sin compartir el código del interfono. Gestiona todos tus edificios desde un solo panel por $1.90 al mes por sistema.",
  marketing: {
    hero: {
      eyebrow: "WIFIGATE Manager",
      title: "Apertura automática para los residentes de todos tus edificios",
      lead: "WIFIGATE Manager reúne las entradas de todos tus edificios en un solo panel. Los residentes entran sin detenerse y los invitados reciben un enlace temporal con un toque, sin pedir el código del interfono.",
      ctaPrimary: "Habla con nosotros",
      note: "Para empresas de mantenimiento, administradores de fincas y comunidades de propietarios."
    },
    spotlights: [
      {
        page: "auto-open",
        eyebrow: "Auto Open",
        title: "La entrada se abre al llegar los residentes",
        text: "La puerta o el portón se abre automáticamente. El teléfono se queda en el bolsillo y no hace falta buscar el mando ni marcar un código.",
        link: "Conoce Auto Open"
      },
      {
        page: "quick-guest-invite",
        eyebrow: "Invitaciones para visitas",
        title: "El código del interfono se queda con los residentes",
        points: [
          "Envía un enlace a visitas y repartidores con un toque, por ejemplo, por WhatsApp",
          "El enlace incluye acceso temporal, indicaciones para llegar y la ubicación del edificio",
          "El acceso caduca automáticamente. Las invitaciones rápidas para repartidores duran entre 15 minutos y 24 horas",
          "No hace falta compartir el código con visitas, repartidores ni proveedores"
        ],
        link: "Conoce las invitaciones para visitas"
      },
      {
        page: "login",
        eyebrow: "Gestión sencilla",
        title: "Todos tus edificios en un solo panel",
        points: [
          "Gestiona usuarios, visitas, eventos programados e historial de accesos desde un solo lugar",
          "Usa la misma interfaz clara y fiable para todos tus edificios",
          "Gestiona los accesos de forma segura"
        ],
        link: "Abre el panel"
      }
    ],
    pricing: {
      eyebrow: "Precios",
      title: "Un mismo precio por entrada para todos tus edificios",
      subtitle: "El controlador WIFIGATE funciona plenamente sin suscripción. Solo necesitas una para los sistemas que añadas a WIFIGATE Manager.",
      badge: "Un precio sencillo",
      systemsName: "Sistemas",
      systemsPer: "al mes por sistema*",
      systemsRange: "Gestiona puertas de entrada, portones de garaje y persianas enrollables en un solo lugar.",
      systemsDesc: null,
      systemsF1: "Precio mensual según el número de sistemas",
      systemsF2: null,
      systemsF3: "Si añades un sistema a mitad de mes, solo pagas los días que estuvo vinculado",
      systemsF4: "Sin permanencia mínima",
      systemsFootnote: "* Mínimo mensual de $1.90, aunque no tengas ningún sistema vinculado en Mis sistemas.",
      organizationsName: "Organizaciones",
      organizationsPer: "al mes por organización adicional",
      organizationsRange: "¿Gestionas varios edificios? Agrúpalos por zona o cliente y asigna administradores a cada organización. Cada equipo solo tiene acceso a la suya.",
      organizationsDesc: null,
      organizationsF1: "Las 3 primeras organizaciones son gratuitas en cada cuenta",
      organizationsF2: "$1 al mes por cada organización adicional",
      organizationsF3: null,
      organizationsF4: "Una cuenta y una factura al mes",
      planCta: "Habla con nosotros",
      note: "Precios en dólares estadounidenses (USD), antes de impuestos. El mínimo de una suscripción activa es de $1.90 al mes, incluso sin ningún sistema vinculado. El cargo se realiza al comienzo de cada mes por el mes anterior y se calcula por días."
    },
    hierarchy: {
      eyebrow: "Ejemplo de organizaciones y sistemas",
      subtitle: "Así puede organizar sus edificios y barreras de estacionamiento una empresa que gestiona inmuebles en dos ciudades:\nCada ciudad es una organización con sus propios administradores.",
      account: { name: "Tu cuenta", product: "WIFIGATE Manager", count: "17 sistemas" },
      branches: [
        { kind: "organization", name: "Ciudad 1", tag: "Organización", admins: "Administradores de Ciudad 1", count: "12 sistemas", systems: "bbbgbbbgbbbg" },
        { kind: "organization", name: "Ciudad 2", tag: "Organización", admins: "Administradores de Ciudad 2", count: "2 sistemas", systems: "bg" },
        { kind: "none", name: "Sin organización", tag: "Mis sistemas", scope: "Los gestionas directamente", count: "3 sistemas", systems: "bbg" }
      ],
      legend: { building: "Entrada de edificio", barrier: "Barrera de estacionamiento" }
    },
    calculator: {
      heading: "Calculadora de precios de WIFIGATE Manager",
      lead: "Elige cuántos sistemas y organizaciones tienes para ver el precio mensual.",
      systems: "Número de sistemas",
      organizations: "Número de organizaciones",
      organizationsNote: "Las 3 primeras organizaciones son gratuitas",
      per: "al mes, antes de impuestos",
      systemsLine: "{n} sistemas × $1.90",
      minimumLine: "Mínimo mensual de $1.90",
      freeOrganizations: "Organizaciones incluidas sin coste",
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
      subtitle: "Empieza con un edificio y añade los demás de la misma forma.",
      s1t: "Instala un controlador en la entrada",
      s1x: "Instala un controlador WIFIGATE en el portón, la puerta o la barrera de cada edificio y conéctalo a la red Wi-Fi.",
      s2t: "Añade los edificios a tu panel",
      s2x: "Exporta cada sistema desde la app al [[panel del sitio web de WIFIGATE]].",
      s3t: "Añade a los residentes",
      s3x: "Decide quién puede usar Auto Open e invitar a visitas. Programa eventos, consulta el historial, gestiona permisos y abre entradas a distancia desde un navegador."
    },
    benefits: {
      eyebrow: "Por qué las empresas de mantenimiento eligen WIFIGATE Manager",
      title: "Acceso fácil en todos tus edificios",
      subtitle: "Todo lo que necesita tu equipo para facilitar la entrada de los residentes en cada edificio.",
      b1t: "Todos tus edificios en un solo lugar",
      b1x: "Consulta todos tus edificios de un vistazo en un solo panel.",
      b2t: "Si un residente se muda, retira su acceso",
      b2x: "Concede o retira el acceso a residentes y proveedores en segundos, sin cambiar el código de todo el edificio.",
      b3t: "Consulta quién entró y cuándo",
      b3x: "El historial de accesos de cada edificio te ayuda a investigar incidentes y reclamaciones.",
      b4t: "Delega la gestión de cada edificio sin perder el control",
      b4x: "Nombra administradores para cada edificio, como miembros de la comunidad de propietarios. Solo ven su edificio y no tienen acceso a los datos de facturación.",
      b5t: "Funciona en la entrada sin internet",
      b5x: "El teléfono abre la entrada por Bluetooth, incluso si el edificio no tiene conexión a internet.",
      b6t: "Es compatible con tus equipos actuales",
      b6x: "Conecta un controlador WIFIGATE a las puertas, portones, barreras o persianas que ya tienes. Funciona junto al interfono o el sistema de acceso existente."
    },
    secure: {
      eyebrow: "Seguridad",
      title: "Control a gran escala, con seguridad",
      subtitle: "Diseñado para organizaciones que gestionan muchas entradas.",
      i1t: "Comunicación cifrada",
      i1x: "Los comandos y los permisos se envían por una conexión cifrada para proteger los datos de acceso durante la transmisión.",
      i2t: "La apertura en el lugar sigue funcionando",
      i2x: "Puedes abrir desde el teléfono junto a la entrada aunque no haya conexión a internet.",
      i3t: "Roles para cada equipo",
      i3x: "Los administradores de cada organización gestionan solo los sistemas de los que son responsables."
    },
    faq: {
      q1: "¿Cómo activa un residente Auto Open?",
      a1: "El administrador del edificio puede habilitar Auto Open para un residente al invitarlo.",
      q2: "¿Quién puede enviar invitaciones a visitas?",
      a2: "Los administradores y los residentes a los que hayan autorizado a invitar\nUna invitación rápida para un repartidor dura entre 15 minutos y 24 horas\nLos residentes pueden cancelar sus propias invitaciones. Los administradores pueden cancelar cualquiera",
      q3: "¿El invitado necesita instalar la app?",
      a3: "Sí. El invitado instala la app de WIFIGATE, abre el enlace que recibió y usa el teléfono para abrir la entrada al llegar.",
      q4: "¿Qué sistemas puedo gestionar?",
      a4: "Sistemas Gate, Dual Control, persianas enrollables y grupos de estos sistemas. Las persianas enrollables se accionan desde la app, junto a la persiana.",
      q5: "¿Puedo gestionar varios edificios o clientes?",
      a5: "Sí. Puedes crear una organización con sus propios administradores para cada zona o cliente. Las 3 primeras organizaciones son gratuitas y cada organización adicional cuesta $1 al mes.",
      q6: "¿Cuántos edificios puede tener una organización?",
      a6: "No hay límite de edificios por organización. Puedes añadir sistemas en cualquier momento.",
      q7: "¿Qué pueden ver los administradores de un edificio?",
      a7: "Los administradores de una organización solo pueden gestionar los sistemas de su propia organización.\n\nNo pueden ver otras organizaciones, tus sistemas personales ni los datos de facturación.",
      q8: "¿Qué pasa si no hay internet en la entrada?",
      a8: "La apertura desde el teléfono junto a la entrada funciona por Bluetooth y no depende de internet, del servicio ni de una suscripción.",
      q9: "¿Son seguros los comandos?",
      a9: "Los datos y comandos viajan por conexiones cifradas entre el panel, nuestros servidores y el controlador. Se inicia sesión en el panel con Google o Apple y un código de verificación.",
      q10: "¿Cómo se calcula el cargo mensual?",
      a10: "$1.90 al mes por sistema\nSi añades o quitas un sistema a mitad de mes, pagas solo por los días que estuvo en tu panel\nSe realiza un cargo al comienzo de cada mes por el mes anterior\nLos precios están en dólares estadounidenses, antes de impuestos",
      q11: "¿Hay un cargo mínimo?",
      a11: "Sí. El mínimo de una suscripción activa es de $1.90 al mes, el precio de un sistema, incluso sin ningún sistema vinculado. El controlador WIFIGATE funciona sin suscripción."
    },
    shop: {
      title: "Todo empieza con un controlador WIFIGATE",
      text: "Cada sistema de tu panel es un controlador WIFIGATE instalado en la entrada. Elige en la tienda el controlador adecuado para tu portón, tu puerta o tu persiana enrollable.",
      button: "Ir a la tienda"
    },
    cta: {
      title: "Facilita la entrada diaria de tus residentes",
      text: "Cuéntanos cuántos edificios gestionas y te ayudaremos a empezar.",
      button: "Habla con nosotros"
    }
  }
};
