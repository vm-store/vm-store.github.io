// Catálogo de VM STORE: solo los modelos que Virginia tiene y enseña en sus vídeos.
// Modelos reales que Virginia enseña en sus vídeos. Precio publicado: 30 $ (promoción de noviembre, por confirmar).
// sizesPending: están en stock, pero falta el recuento por talla; la talla se confirma por WhatsApp.
const real = { demo: false, preorder: true, sizesPending: true, status: 'active', compareAt: null, video: null, brand: 'Selección VM', gender: 'mujer', category: 'lifestyle', price: 30, createdAt: '2027-01-01', materials: '', care: '' };
const tallas = { 35: 0, 36: 0, 37: 0, 38: 0, 39: 0, 40: 0 };

export const products = [
  { ...real, id: 'vm-plataforma', slug: 'plataforma-blanca', clip: 'vid/plataforma.mp4', sku: 'VM-PL01', name: 'Plataforma blanca',
    description: 'Blanca de la puntera al talón, con plataforma para darle altura a tu outfit.\n\nSe entrega con su caja.',
    variants: [{ id: 'blanco', color: 'Blanco', family: 'blanco', hex: ['#ffffff', '#ffffff'], images: ['img/vm-plataforma.webp', 'img/vm-plataforma-b.webp', 'img/vm-plataforma-c.webp'], stock: { ...tallas } }] },
  { ...real, id: 'vm-clasica', slug: 'clasica-blanca', clip: 'vid/clasica.mp4', sku: 'VM-CL01', name: 'Clásica blanca',
    description: 'Diseño clásico y minimalista, con un adorno brillante sobre los cordones y relieve en la suela.\n\nSe entrega con su caja.',
    variants: [{ id: 'blanco', color: 'Blanco', family: 'blanco', hex: ['#ffffff', '#ffffff'], images: ['img/vm-clasica.webp', 'img/vm-clasica-d.webp', 'img/vm-clasica-b.webp', 'img/vm-clasica-c.webp'], stock: { ...tallas } }] },
];

export const settings = {
  storeName: 'VM STORE', currency: 'USD', locale: 'es-VE', whatsapp: '584124400412', instagram: 'vmstore3__', email: '',
  announcements: ['Delivery en Caracas y La Victoria'],
  shipping: null,
  payments: { whatsapp: true, stripe: false, paypal: false },
  // El anticipo es solo para encargos. Porcentaje, plazo y formas de pago se cambian en el panel.
  encargo: { depositPercent: 40, minDays: 10, terms: 'El encargo se confirma con el anticipo y tarda un mínimo de 10 días en llegar. El resto se paga antes de la entrega. Revisa bien modelo, color y talla antes de confirmar.' },
  delivery: [{ id: 'caracas', name: 'Delivery en Caracas' }, { id: 'la-victoria', name: 'Delivery en La Victoria' }, { id: 'nacional', name: 'Envío nacional' }],
  payMethods: ['Pago móvil', 'Transferencia en bolívares', 'Zelle', 'Banesco Panamá', 'Binance', 'Efectivo'],
  heroes: [
    { title: 'El par blanco que faltaba en tu clóset', text: 'Con plataforma o de corte clásico. En stock y con su caja.', cta: 'Ver los modelos', link: 'c-todo', image: 'img/vm-portada.webp', imageMobile: 'img/vm-portada.webp', video: 'vid/portada.mp4', alt: 'Zapatos blancos de VM STORE puestos con vaquero ancho, caminando sobre hormigón' },
  ],
  shorts: [
    { title: 'Ya abrimos', text: 'La tienda online de Virginia', video: 'vid/short-tienda.mp4', image: 'img/vm-short-tienda.webp', alt: 'Virginia presenta la tienda online' },
    { title: 'Plataforma o clásica', text: 'Así se ven puestas', video: 'vid/short-modelos.mp4', image: 'img/vm-short-modelos.webp', alt: 'Zapatos blancos clásicos puestos con vaquero' },
    { title: 'Envíos y delivery', text: 'A toda Venezuela', video: 'vid/short-envios.mp4', image: 'img/vm-short-envios.webp', alt: 'Virginia explica los envíos y el delivery' },
  ],
  campaigns: [
    { title: 'Dale altura a tu outfit', text: 'Plataforma completa y blanco de punta a talón.', cta: 'Ver la Plataforma', link: 'p-plataforma-blanca', image: 'img/vm-campana-plataforma.webp', alt: 'Zapatos blancos de plataforma de perfil, con vaquero claro', products: ['vm-plataforma'] },
    { title: 'Clásica, con un brillo', text: 'Corte minimalista y un adorno brillante sobre los cordones.', cta: 'Ver la Clásica', link: 'p-clasica-blanca', image: 'img/vm-campana.webp', alt: 'Zapatos blancos clásicos con adorno brillante en los cordones', products: ['vm-clasica'] },
  ],
  pages: {
    encargos: { title: 'Cómo funcionan los encargos', body: 'Si tu talla no está en stock, la pedimos para ti.\n\n1. Elige modelo y talla, y envíanos el pedido por WhatsApp.\n2. Si hay que encargarla, pagas un anticipo del 40 %.\n3. Llega en un mínimo de 10 días y te avisamos.\n4. Pagas el resto y coordinamos la entrega.\n\nEl anticipo es solo para encargos. Los pares en stock no lo llevan.\n\nRevisa bien modelo, color y talla antes de confirmar.' },
    envios: { title: 'Envíos y delivery', body: 'Delivery en Caracas y La Victoria.\nEnvíos a nivel nacional.\n\nTe confirmamos el coste y el día de entrega por WhatsApp, según tu zona, antes de que pagues.' },
    pagos: { title: 'Formas de pago', body: 'Pago móvil, transferencia en bolívares, Zelle, Banesco Panamá, Binance y efectivo.\n\nLa web no cobra nada. Eliges cómo pagar y te pasamos los datos por WhatsApp, siempre desde el +58 412-4400412. No pagues a datos que te lleguen por otra vía.' },
    faq: { title: 'Preguntas frecuentes', body: '¿Vienen con caja?\nSí, cada par se entrega con su caja.\n\n¿Cómo sé si está mi talla?\nEnvía el pedido con tu talla y te la confirmamos por WhatsApp antes de que pagues.\n\n¿Tengo que pagar un anticipo?\nSolo si encargas un par que no está en stock.\n\n¿Cómo sé qué talla soy?\nMide tu pie en centímetros y usa la calculadora de la guía de tallas.\n\n¿Hacen envíos?\nSí, a toda Venezuela. En Caracas y La Victoria hay delivery.' },
    contacto: { title: 'Atención al cliente', body: 'Escríbenos por WhatsApp o por Instagram, @vmstore3__.' },
    legal: { title: 'Condiciones de compra', body: 'VM STORE vende zapatos en Venezuela. Contacto: WhatsApp +58 412-4400412 e Instagram @vmstore3__.\n\nPedidos\nEl pedido queda en firme cuando te confirmamos por WhatsApp la talla, el precio y la entrega, y realizas el pago.\n\nEncargos\nLos pares por encargo se confirman con el anticipo y llegan en un mínimo de 10 días. El resto se paga antes de la entrega.\n\nDevoluciones\nNo hacemos devoluciones, así que revisa modelo, color y talla antes de confirmar. Si tu par llega con un defecto o no es el que pediste, escríbenos por WhatsApp con fotos. Esto no limita los derechos que te reconoce la ley.' },
    privacidad: { title: 'Privacidad y cookies', body: 'Esta web guarda tu carrito, tus favoritos, los productos vistos y tu último pedido, con los datos de entrega, solo en tu navegador. Puedes borrarlo desde los ajustes del navegador.\n\nTus datos nos llegan únicamente cuando envías el pedido por WhatsApp, y los usamos para atenderlo.\n\nNo usamos cookies de publicidad ni de medición.' },
  },
};
