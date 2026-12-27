# Panel editorial de María Auxi

## Probar una copia privada

El archivo **Mariauxi-CMS-local.html** funciona de manera independiente. Descárgalo y ábrelo en un navegador actualizado. No hace falta una cuenta. Para generar otra copia desde este código, usa Node 22 o superior, instala las dependencias con `npm ci` y ejecuta `npm run demo:local -- ../Mariauxi-CMS-local.html`. Guarda el archivo fuera del repositorio para que quede fuera de la web.

1. Elige **Personalizar** o entra en **Páginas** y **Proyectos** para editar un contenido.
2. Selecciona **Vista local**. Puedes revisar la portada en español e inglés, elegir una ficha y probar el ancho de móvil. La copia incluye las fotos y muestra portadas en lugar de reproducir los videos originales. Los PDF originales figuran como referencias. Los mapas, recorridos externos y envíos están desactivados. La tipografía depende de las fuentes instaladas.
3. En **Revisar cambios**, corrige los avisos y pulsa **Descargar borrador**. Se genera otro HTML editable con los cambios y los archivos que hayas añadido. Consérvalo en privado. La copia descargada toma esos cambios como punto de partida.

La copia local no se sincroniza con GitHub ni con mariauxi.com. El archivo se puede probar con `python3 tests/offline.py --file ../Mariauxi-CMS-local.html`. La prueba carga sus bytes en un navegador sin red y comprueba también la reapertura de un borrador.

## Personalizar

- **Diseño** permite elegir una paleta o cuatro colores, tipografías, tamaño, separación, altura y encuadre de la portada, número de columnas y acabado de las tarjetas. Cada color de texto debe alcanzar una relación de contraste de al menos 4,5 a 1 con el fondo. Las columnas se aplican en escritorio.
- **Estructura** permite mover y ocultar los once bloques de inicio y los cuatro de las fichas. Se pueden añadir hasta ocho secciones con título y cuerpo en ambos idiomas e imagen opcional. Las flechas mueven las secciones. Desmarcar una casilla conserva su contenido. Ocultar la colección también oculta el comparador. Ocultar Contacto dirige las consultas a WhatsApp. El título y la descripción de cada ficha se conservan.
- **Textos de las fichas** permite editar etiquetas, botones, descripciones accesibles, textos de los recorridos y videos. En **Proyectos**, los campos de **Textos propios de esta ficha** tienen prioridad. Vaciar uno restablece la versión común. Las variables `{proyecto}`, `{ciudad}`, `{sector}` y `{foto}` se sustituyen al generar cada ficha. La última corresponde al pie de la imagen.
- **Envío de consultas** configura el identificador público de Formspree, el asunto, la protección antispam, la consulta rápida de WhatsApp, el orden de los seis campos y la aceptación obligatoria en ambos idiomas. Para recibir consultas debe exigirse al menos el correo o el teléfono. El correo receptor se configura y verifica en Formspree. Usa únicamente el identificador público del formulario. El correo visible de la página se edita por separado en **Páginas** → **Contacto**.

## Publicar desde el navegador

1. Abre [el panel de Mariauxi](https://mariauxi.com/admin/) y entra con una cuenta de GitHub que tenga permiso de escritura en `riano200612-jpg/mariauxi`. Permite la ventana emergente de GitHub.
2. En **Proyectos**, edita una ficha o selecciona **Nuevo proyecto**. La primera elección del nombre fija la dirección. Puedes cambiar el título sin romper los enlaces. Desactiva **Mostrar en la web** para retirar una ficha. Debe quedar al menos una visible.
3. En **Páginas**, elige una sección y revisa las pestañas Español y English. Los títulos admiten saltos de línea y *asteriscos* para la cursiva. Los campos compartidos, como WhatsApp y los videos, se aplican a los dos idiomas.
4. En **Marca y SEO** encontrarás el nombre, los enlaces de redes, el icono y los datos de buscadores. La biblioteca permite consultar los archivos actuales. Para añadir archivos, usa **Cambiar** o **Elegir archivo** en su campo. Se admiten JPG, PNG, WebP, AVIF, MP4, WebM y PDF hasta 25 MB por archivo.
5. Los borradores se guardan en el navegador, separados por cuenta. Conserva la misma cuenta y el mismo dispositivo. **Descartar cambios** recupera la versión publicada de esa sección. **Revisar cambios** compara los valores de todas las secciones pendientes.
6. **Publicar en la web** guarda el conjunto en GitHub y activa Cloudflare Pages. Espera a que aparezca la confirmación. Si GitHub ya guardó la versión y la web está pendiente, consulta el despliegue de `mariauxi` antes de reintentar.

El repositorio es público. Los archivos publicados, incluso los de fichas ocultas, son accesibles desde GitHub y su historial. Guarda únicamente material autorizado para publicación. En un equipo compartido, descarta los borradores y cierra también la sesión de GitHub.

## Integración

- El editor de `admin/` se incluye en la compilación de `main`. La sesión se inicia solo en la ventana principal de `https://mariauxi.com`. Las ramas de prueba generan una página de administración inactiva.
- La autorización utiliza el Worker existente `mariauxi-oauth`, su origen de retorno configurado y el permiso de GitHub `public_repo`. El panel verifica la cuenta y su permiso de escritura. La credencial se conserva en memoria hasta cerrar o recargar la pestaña.
- `editorial/` contiene las nueve secciones de contenido, los cuatro documentos de personalización y las fichas en Markdown con cabecera YAML. `contenido/` y los datos históricos se conservan para mantener las rutas existentes. La documentación original de Decap que figura en la web describe la versión anterior.
- `admin/schema.mjs` y `admin/options.mjs` definen los campos. El navegador y Eleventy comparten la validación de `admin/content.mjs`. `lib/site.mjs` lee los archivos y `lib/model.mjs` prepara datos, rutas y traducciones. Las plantillas de `_includes/inicio/` y `_includes/ficha/` se reutilizan en la copia local. La integración de publicación permanece en el cliente de GitHub y se excluye de la copia privada.
- El panel guarda solo las fichas modificadas y sus archivos nuevos en `img/uploads/`. Crea una versión basada en la revisión leída y pide un avance de `main` sin forzar. Si otra persona publicó primero, vuelve a entrar y compara tu borrador con la versión nueva antes de continuar.
- `/admin/version.json` identifica el despliegue activo por la variable reservada `CF_PAGES_COMMIT_SHA` de Pages. Las cabeceras adicionales de `lib/admin-headers` se limitan a `/admin/*`.

## Verificación

Cloudflare Pages publica la web desde `main`. El proyecto secundario de Workers Builds comprueba los recursos con `npm run verify:media` después de compilar. Esta comprobación local evita un segundo despliegue sobre el mismo dominio y funciona sin permisos de publicación de Pages. El Worker de autorización `mariauxi-oauth` es independiente.

La compilación de producción revisa las fotos, portadas de video, videos y catálogos de la portada y de las fichas visibles. Para repetir la revisión en otra carpeta, usa `npm run verify:media -- <salida>`. La imagen de Reserva 90 NUO se sirve también en la ruta histórica que usa el video. Ambas direcciones provienen de la misma foto de la galería. Si eliges otra portada de video en el CMS, esa selección tiene prioridad.

Con Node 22 o superior, instala dependencias con `npm ci` y ejecuta `npm test`. Las pruebas de migración comprueban las cinco fichas y los 32 registros de fotografía existentes al conectar el panel. Para probar cambios de contenidos posteriores, ajusta esas expectativas según lo aprobado.

Para `npm run test:e2e` instala Playwright para Python y Chromium. Se puede indicar la ubicación de Chromium con `CHROMIUM_PATH`. Las sesiones de prueba interceptan las peticiones del navegador, simulan la autorización y la API de GitHub, y compilan los cambios en una carpeta temporal. La prueba no envía mensajes a través del formulario.

Para una actualización que deba conservar la web, genera dos compilaciones limpias de producción, una de la versión anterior y otra de la propuesta. Usa `CF_PAGES_BRANCH=main npx @11ty/eleventy --output=<ruta-fuera-del-repositorio>` en cada copia y compara con `npm run verify:public -- <salida-anterior> <salida-nueva>`. El verificador permite únicamente cambios en el panel y sus cabeceras. Comprueba después el inventario de archivos de ambos despliegues en Cloudflare.

Si una publicación exige una reversión, localiza el commit exacto, revisa las publicaciones posteriores y prepara un commit de reversión en una rama. Prueba y revisa antes de integrarlo. En caso de incidencia, Cloudflare Pages conserva el último despliegue correcto para recuperar el servicio.
