// Catálogo compartido por la edición, la validación y las plantillas.
export const homeParts = {
  hero: 'Video de portada', introduccion: 'Presentación', cifras: 'Resumen en cifras',
  coleccion: 'Colección de proyectos', historia: 'Historia', destacado: 'Proyecto destacado',
  perfil: 'Perfil profesional', comparador: 'Comparador', cita: 'Cita',
  contacto: 'Contacto y formulario', ubicaciones: 'Ubicaciones y mapa'
};
export const projectParts = {
  datos: 'Características', galeria: 'Galería', recorrido: 'Recorrido 360°', video: 'Video del proyecto'
};
export const formParts = {
  nombre: 'Nombre', email: 'Correo', telefono: 'WhatsApp', interes: 'Interés', proyecto: 'Proyecto', mensaje: 'Consulta'
};
export const requirements = { obligatorio: 'Obligatorio', opcional: 'Opcional', oculto: 'Oculto' };
export const maxExtra = 8;
export const hex = /^#[a-f0-9]{6}$/i;
export const extraFields = [
  { key: 'titulo', label: 'Título en español', max: 180 },
  { key: 'texto', label: 'Texto en español', max: 2400 },
  { key: 'titulo_en', label: 'Título en inglés', max: 180 },
  { key: 'texto_en', label: 'Texto en inglés', max: 2400 }
];
export const partNames = { inicio: homeParts, proyecto: projectParts, campos: formParts };
export const extraPart = id => typeof id === 'string' && /^extra-[a-f0-9]{12}$/.test(id);
export const sectionLabel = (key, item) => partNames[key]?.[item.id] || item.titulo || 'Sección nueva';
export const configPath = id => 'editorial/configuracion/' + id + '.md';

const input = (key, label, type, initial, options = {}) => ({ key, label, type, initial, ...options });
const select = (key, label, choices) => input(key, label, 'select', Object.keys(choices)[0], { choices });
const list = names => Object.keys(names).map(id => ({ id, visible: true }));
const optionPage = (id, label, icon, note, fields, headings) => ({
  id, label, icon, note, fields, headings, anchor: id === 'envios' ? 'contacto' : 'hero',
  path: configPath(id), copy: [], settings: true
});
export const presets = [
  { label: 'Cartagena', fondo: '#faf8f3', tinta: '#142d43', acento: '#866529', texto: '#455564' },
  { label: 'Manglar', fondo: '#f7faf6', tinta: '#163c38', acento: '#376c53', texto: '#405953' },
  { label: 'Terracota', fondo: '#fdf7f1', tinta: '#402927', acento: '#97472d', texto: '#594740' }
];
export const fonts = {
  newsreader: '"Newsreader", Georgia, serif', manrope: '"Manrope", Arial, sans-serif',
  georgia: 'Georgia, serif', sistema: 'system-ui, sans-serif'
};
const theme = optionPage('apariencia', 'Diseño', 'diseno',
  'Ajusta los colores, la tipografía y la presentación de los proyectos.', [
    ...['fondo','tinta','acento','texto'].map((key, i) =>
      input(key, ['Fondo', 'Títulos y botones', 'Acentos y enlaces', 'Texto'][i], 'color', presets[0][key])),
    select('titulos', 'Tipografía de títulos', { newsreader: 'Newsreader', georgia: 'Georgia', manrope: 'Manrope', sistema: 'Sistema' }),
    select('cuerpo', 'Tipografía de texto', { manrope: 'Manrope', sistema: 'Sistema', georgia: 'Georgia', newsreader: 'Newsreader' }),
    select('escala', 'Tamaño del texto', { normal: 'Actual', grande: 'Grande (+10 %)', mayor: 'Muy grande (+20 %)' }),
    select('espacio', 'Separación entre secciones', { normal: 'Actual', compacto: 'Compacta', amplio: 'Amplia' }),
    select('altura', 'Altura de la portada', { completa: 'Pantalla completa', media: 'Tres cuartos', baja: 'Media pantalla' }),
    select('encuadre', 'Encuadre del video de portada', { contain: 'Mostrar completo', cover: 'Llenar el espacio' }),
    select('columnas', 'Tarjetas por fila en escritorio', { dos: 'Dos', una: 'Una', tres: 'Tres' }),
    input('primera', 'Destacar la primera tarjeta', 'boolean', true),
    select('esquinas', 'Esquinas de tarjetas y botones', { normal: 'Actuales', rectas: 'Rectas', suaves: 'Redondeadas' }),
    select('fotos', 'Encuadre de las fotos de portada', { contain: 'Mostrar completas', cover: 'Llenar el espacio' })
  ], { fondo: 'Paleta de colores', titulos: 'Tipografía', espacio: 'Portada y espacios', columnas: 'Colección' });

const structure = optionPage('estructura', 'Estructura', 'orden',
  'Ordena los bloques de inicio y de las fichas. Añade secciones con texto e imagen.', [
    input('inicio', 'Página de inicio', 'parts', list(homeParts)),
    input('proyecto', 'Fichas de proyectos', 'parts', list(projectParts)),
    input('pie', 'Mostrar el pie de página', 'boolean', true),
    input('whatsapp', 'Mostrar el botón flotante de WhatsApp', 'boolean', true),
    input('progreso', 'Mostrar el progreso de lectura', 'boolean', true)
  ], { pie: 'Elementos de inicio' });

const form = optionPage('envios', 'Envío de consultas', 'correo',
  'Elige el formulario de Formspree, los campos que se piden y cuáles son obligatorios.', [
    input('activo', 'Aceptar consultas por formulario', 'boolean', true),
    input('formspree', 'Identificador de Formspree', 'formId', 'xgoqdogn', {
      hint: 'Escribe solo el código público al final de la dirección de Formspree. No introduzcas claves ni contraseñas.'
    }),
    input('asunto', 'Asunto de las notificaciones', 'subject', '', { optional: true }),
    input('antispam', 'Activar el campo antispam de Formspree', 'boolean', false),
    input('whatsapp', 'Mostrar la consulta rápida por WhatsApp', 'boolean', true),
    input('campos', 'Orden y estado de los campos', 'parts', Object.keys(formParts).map(id => ({
      id, modo: ['nombre', 'email'].includes(id) ? 'obligatorio' : 'opcional'
    }))),
    input('consentimiento', 'Solicitar aceptación antes de enviar', 'boolean', false),
    input('aviso', 'Texto de aceptación en español', 'textarea', '', { optional: true }),
    input('aviso_en', 'Texto de aceptación en inglés', 'textarea', '', { optional: true })
  ], { activo: 'Recepción de consultas', campos: 'Campos', consentimiento: 'Consentimiento' });

export const copyGroups = [
  ['Navegación y datos', [
    ['volver', 'Volver a la colección', 'Volver a proyectos'],
    ['catalogo', 'Enlace al PDF', 'Ver catálogo digital'],
    ['imagenes', 'Texto junto al número de fotos', 'imágenes del proyecto'],
    ['asesoria', 'Botón de consulta', 'Solicitar asesoría'],
    ['pie', 'Consulta al pie de la ficha', 'Solicitar asesoría'],
    ['desde', 'Prefijo del precio', 'Desde'],
    ['alcoba', 'Una habitación', 'alcoba'], ['alcobas', 'Varias habitaciones', 'alcobas'],
    ['bano', 'Un baño', 'baño'], ['banos', 'Varios baños', 'baños'],
    ['parqueadero', 'Un parqueadero', 'parqueadero'], ['parqueaderos', 'Varios parqueaderos', 'parqueaderos']
  ]],
  ['Galería', [
    ['galeria', 'Nombre accesible de la galería', 'Galería de {proyecto}'],
    ['anterior', 'Botón anterior', 'Anterior'], ['siguiente', 'Botón siguiente', 'Siguiente'],
    ['elegir', 'Nombre de las miniaturas', 'Elegir fotografía'], ['foto', 'Prefijo de cada miniatura', 'Foto'],
    ['alt', 'Descripción accesible de las fotos', '{foto} de {proyecto}']
  ]],
  ['Recorrido 360°', [
    ['visita', 'Etiqueta', 'VISITA VIRTUAL'],
    ['titulo_360', 'Título del recorrido', 'Entra en tu *próximo hogar.*', 'headline'],
    ['texto_360', 'Presentación del recorrido', 'Explora los espacios del proyecto a tu ritmo mediante su recorrido virtual oficial.', 'textarea'],
    ['asesoria_360', 'Botón de consulta privada', 'Solicitar asesoría privada'],
    ['iniciar', 'Iniciar', 'Iniciar recorrido 360°'], ['cerrar', 'Cerrar', 'Cerrar recorrido'],
    ['abrir', 'Abrir en otra pestaña', 'Abrir recorrido en otra pestaña'],
    ['espera', 'Mensaje durante la carga', 'Si el recorrido tarda, puedes abrirlo en otra pestaña.'],
    ['nombre_360', 'Nombre accesible del recorrido', 'Recorrido virtual oficial de {proyecto}'],
    ['servicio', 'Información del proveedor', 'Recorrido oficial enlazado por la constructora, alojado en Panoee. Al mostrarse el recorrido, se conecta con ese servicio externo.', 'textarea'],
    ['aviso', 'Aviso sobre las imágenes', 'Representaciones digitales de referencia; confirma las características y condiciones de entrega con el asesor.', 'textarea'],
    ['consultar', 'Enlace al catálogo', 'Consultar catálogo digital']
  ]],
  ['Video', [
    ['titulo_video', 'Título del video', 'Una mirada *al proyecto.*', 'headline'],
    ['texto_video', 'Descripción del video', 'Descubre {proyecto} en su presentación audiovisual.', 'textarea'],
    ['nombre_video', 'Nombre accesible del video', 'Video publicitario de {proyecto}'],
    ['alternativa', 'Mensaje de compatibilidad', 'Tu navegador no admite la reproducción de este video.'],
    ['enlace_video', 'Enlace directo', 'Abrir video'],
    ['pie_video', 'Pie del video', 'Presentación publicitaria del proyecto'], ['segundos', 'Unidad de duración', 'segundos']
  ]]
];
const texts = copyGroups.flatMap(([group, fields]) => fields.map(([key, label, initial, type = 'text']) =>
  input(key, label, type, initial, { group })));
export const overrides = texts.map(f => ({ ...f, key: 'textos.' + f.key, optional: true }));
const templates = optionPage('fichas', 'Textos de las fichas', 'ficha',
  'Cambia los textos que comparten los proyectos. Cada ficha puede tener sus propias versiones.', texts, {});
export const options = [theme, structure, templates, form];
export const defaults = page => Object.fromEntries(page.fields.map(f => [f.key, structuredClone(f.initial)]));
export function projectText(common, project, key, photo = '') {
  const text = project.textos?.[key] || common[key];
  return text.replace(/\{(proyecto|ciudad|sector|foto)\}/g, (_, part) =>
    ({ proyecto: project.title, ciudad: project.ciudad, sector: project.sector, foto: photo })[part] ?? '');
}
export function ratio(foreground, background) {
  if (![foreground, background].every(color => typeof color === 'string' && hex.test(color))) return 0;
  function luminance(hex) {
    const [r, g, b] = hex.slice(1).match(/../g).map(x => {
      const n = parseInt(x, 16) / 255;
      return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    });
    return r * .2126 + g * .7152 + b * .0722;
  }
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}
