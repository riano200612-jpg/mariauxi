import { options, overrides } from './options.mjs';

// Los mismos campos definen los formularios y la validación antes de compilar.
function field(key, label, type = 'text', optional = false, hint = '') {
  return { key, label, type, optional, hint };
}

function section(id, label, anchor, copy, fields = [], folder = 'pagina') {
  return {
    id, label, anchor, path: 'editorial/' + folder + '/' + id + '.md',
    copy: Object.entries(copy).map(([name, spec]) => {
      const [title, key = name, type = 'text'] = Array.isArray(spec) ? spec : [spec];
      return { ...field(key, title, type), name };
    }), fields
  };
}

const film = [
  field('video', 'Video', 'video'),
  field('poster', 'Imagen mientras se carga el video', 'image')
];

export const pages = [
  section('hero', 'Portada', 'hero', {
    signature_title: ['Título principal', 'titulo', 'headline'],
    signature_lead: ['Presentación', 'subtitulo', 'textarea'],
    signature_explore: ['Botón de portada', 'boton_texto'],
    signature_advice: ['Botón de asesoría', 'asesoria']
  }, [
    field('boton_link', 'Destino del botón de portada', 'anchor'),
    field('distintivo', 'Distintivo de la colección'),
    field('lugar', 'Ubicación de la portada'),
    ...film
  ]),
  section('coleccion', 'Colección y comparación', 'coleccion', {
    signature_selection: 'Etiqueta de la colección',
    signature_collection_title: ['Título', 'titulo', 'headline'],
    signature_collection_lead: ['Introducción', 'subtitulo', 'textarea'],
    pc_search_label: 'Etiqueta del buscador', pc_search_placeholder: 'Ejemplo de búsqueda',
    signature_all: 'Todos los proyectos', signature_saved: 'Favoritos',
    signature_empty: 'Sin resultados', signature_gallery: 'Enlace a la ficha',
    signature_book: 'Enlace al catálogo', signature_inquire: 'Enlace de consulta',
    oporto_tour_label: 'Enlace al recorrido', vita_video_label: 'Enlace al video',
    signature_details: 'Botón de comparación', pc_compare_tag: 'Etiqueta del comparador',
    pc_compare_title: ['Título del comparador', 'pc_compare_title', 'headline'],
    pc_compare_intro: ['Descripción del comparador', 'pc_compare_intro', 'textarea'],
    pc_projects: 'Contador de proyectos', pc_sectors: 'Contador de sectores',
    pc_images: 'Contador de imágenes', pc_projects_lower: 'Proyectos en plural',
    pc_project_lower: 'Proyecto en singular'
  }),
  section('historia', 'Historia y perfil', 'manifesto', {
    manifesto_tag: ['Título de la historia', 'titulo'],
    manifesto_p1: ['Primer párrafo', 'manifesto_p1', 'textarea'],
    manifesto_p2: ['Segundo párrafo', 'manifesto_p2', 'textarea'],
    manifesto_p3: ['Tercer párrafo', 'manifesto_p3', 'textarea'],
    mari_tag: 'Presentación profesional',
    mari_title: ['Título del perfil', 'subtitulo', 'headline'],
    mari_desc: ['Biografía', 'mari_desc', 'textarea'],
    mari_discover: 'Etiqueta del video',
    quote_text: ['Cita', 'quote_text', 'headline'], quote_src: 'Firma de la cita'
  }, [field('ciudad', 'Ciudad en el video del perfil'), ...film]),
  section('destacado', 'Proyecto destacado', 'oporto', {
    oporto_title: ['Título', 'titulo', 'headline'], oporto_badge: 'Novedad',
    oporto_available: 'Disponibilidad', oporto_new_dev: 'Categoría',
    oporto_subtitle: ['Subtítulo', 'subtitulo', 'headline'],
    oporto_desc: ['Descripción', 'descripcion', 'textarea'], oporto_cta: 'Botón de WhatsApp'
  }, film),
  section('ubicaciones', 'Ubicaciones', 'ubicaciones', {
    ubic_tag: ['Ciudad', 'etiqueta'], ubic_title: ['Título', 'titulo', 'headline']
  }, [field('nombre_mapa', 'Nombre accesible del mapa'),
    field('mapa_embed', 'Mapa de Google Maps', 'map', false, 'Pega la URL https://www.google.com/maps/embed obtenida al compartir el mapa.')]),
  section('contacto', 'Contacto', 'contacto', {
    contact_tag: ['Etiqueta', 'etiqueta'], contact_title: ['Título', 'titulo', 'headline'],
    contact_urgency_title: ['Llamada a la acción', 'urgencia_titulo'],
    contact_urgency_desc: ['Mensaje', 'urgencia_texto', 'textarea'],
    pc_purpose: 'Pregunta de interés', pc_whatsapp: 'Botón de WhatsApp'
  }, [
    field('whatsapp', 'WhatsApp con código de país', 'phone', false, 'Solo dígitos, por ejemplo 573001234567.'),
    field('whatsapp_mensaje', 'Mensaje inicial de WhatsApp', 'textarea'),
    field('telefono', 'Teléfono de contacto', 'phone'),
    field('email', 'Correo de contacto', 'email')
  ]),
  section('formulario', 'Formulario de consultas', 'contacto', {
    form_name_label: 'Nombre', form_name_ph: 'Ejemplo de nombre',
    form_email_label: 'Correo', form_email_ph: 'Ejemplo de correo',
    form_phone_label: 'Teléfono', form_phone_ph: 'Ejemplo de teléfono',
    form_interest_label: 'Interés', form_interest_default: 'Pregunta inicial',
    form_interest_buy: 'Opción de compra', form_interest_invest: 'Opción de inversión',
    form_interest_info: 'Opción de información', form_project_label: 'Proyecto',
    form_project_default: 'Pregunta de proyecto', form_message_label: 'Consulta',
    form_message_ph: 'Ejemplo de consulta', form_submit: 'Botón de envío'
  }),
  section('navegacion', 'Menú y pie de página', 'hero', {
    nav_logo: 'Cargo', nav_projects: 'Proyectos', nav_locations: 'Ubicaciones',
    nav_contact: 'Contacto', footer_tagline: ['Presentación al pie', 'footer_tagline', 'textarea'],
    footer_projects: 'Lista de proyectos', footer_company: 'Compañía',
    footer_history: 'Historia', footer_philosophy: 'Filosofía',
    footer_alliances: 'Alianzas', footer_rights: 'Derechos'
  }, [field('ciudad', 'Ciudad en el pie de página'), field('sello', 'Sello de marca'), field('anio', 'Año de los derechos')], 'configuracion'),
  section('sitio', 'Marca, redes y SEO', 'hero', {}, [
    field('nombre_marca', 'Nombre de la marca'),
    field('logo', 'Logo para buscadores', 'image'),
    field('favicon', 'Icono del navegador', 'icon'),
    field('seo.title', 'Título en buscadores'),
    field('seo.description', 'Descripción en buscadores', 'textarea'),
    field('seo.keywords', 'Palabras clave'),
    field('seo.image', 'Imagen al compartir', 'image'),
    field('redes.linkedin', 'LinkedIn', 'social', true),
    field('redes.instagram', 'Instagram', 'social', true),
    field('redes.youtube', 'YouTube', 'social', true),
    field('redes.facebook', 'Facebook', 'social', true)
  ], 'configuracion'),
  ...options
];

export const projectPath = 'editorial/proyectos/';
export const projectFields = [
  field('title', 'Nombre del proyecto'),
  field('menu', 'Nombre en el pie de página', 'text', true, 'Si lo dejas vacío, se usa el nombre habitual del proyecto.'),
  field('opcion', 'Nombre en el formulario', 'text', true, 'Si lo dejas vacío, se usa el nombre habitual del proyecto.'),
  field('sector', 'Sector', 'text', false, 'Para agrupar una dirección con su sector, usa un punto medio, por ejemplo Manga · 2da Av.'),
  field('ciudad', 'Ciudad'), field('orden', 'Posición en la colección', 'number'),
  field('visible', 'Mostrar en la web', 'boolean'),
  field('descripcion', 'Descripción de la tarjeta y la ficha', 'textarea'),
  field('descripcion_en', 'Descripción en inglés', 'textarea', true, 'Si está vacía se utiliza el texto en español.'),
  field('cover', 'Foto de portada', 'image'),
  field('gallery', 'Galería y pies de foto', 'gallery'),
  field('pdf', 'Catálogo digital', 'pdf', true),
  field('recorrido', 'Recorrido 360° de Panoee', 'tour', true),
  field('poster_recorrido', 'Imagen del recorrido', 'image', true),
  field('descripcion_poster', 'Descripción de la imagen del recorrido', 'text', true),
  field('video', 'Video del proyecto', 'video', true),
  field('poster_video', 'Imagen del video del proyecto', 'image', true, 'Puedes elegir una imagen específica para la presentación del video.'),
  field('vertical', 'Video vertical', 'boolean'),
  field('area', 'Área', 'text', true),
  field('habitaciones', 'Alcobas', 'number', true),
  field('banos', 'Baños', 'number', true),
  field('parqueaderos', 'Parqueaderos', 'number', true),
  field('precio', 'Precio desde', 'text', true),
  field('estado', 'Estado comercial', 'text', true),
  field('mostrar_comercial', 'Mostrar precio y estado en la ficha', 'boolean'),
  field('body', 'Descripción ampliada', 'textarea', true),
  field('mostrar_detalle', 'Mostrar la descripción ampliada en la ficha', 'boolean'),
  field('seo.title', 'Título en buscadores', 'text', true),
  field('seo.description', 'Descripción en buscadores', 'textarea', true),
  field('seo.keywords', 'Palabras clave', 'text', true),
  ...overrides
];

export const projectSpec = { id: 'proyectos', label: 'Proyectos', fields: projectFields, copy: [] };
export const anchors = ['#coleccion', '#contacto', '#proyectos', '#manifesto', '#ubicaciones'];
export const read = (obj, key) => key.split('.').reduce((value, name) => value?.[name], obj);
export function write(obj, key, value) {
  if (key.startsWith('textos.') && !value) {
    if (obj.textos) {
      delete obj.textos[key.slice(7)];
      if (!Object.keys(obj.textos).length) delete obj.textos;
    }
    return;
  }
  const parts = key.split('.');
  const name = parts.pop();
  const target = parts.reduce((node, part) => (node[part] ??= {}), obj);
  target[name] = value;
}

export function blankProject(title, order) {
  return {
    title, sector: '', ciudad: 'Cartagena', orden: order, visible: true,
    descripcion: '', descripcion_en: '', cover: '', gallery: [],
    pdf: '', recorrido: '', poster_recorrido: '', video: '', poster_video: '', vertical: false,
    area: '', habitaciones: 0, banos: 0, parqueaderos: 0, precio: '', estado: '',
    mostrar_comercial: false, body: '', mostrar_detalle: false, seo: { title: '', description: '', keywords: '' }
  };
}
