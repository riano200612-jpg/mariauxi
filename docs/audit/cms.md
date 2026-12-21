# Panel editorial de María Auxi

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
- `editorial/` contiene las nueve secciones de la web y las fichas en Markdown con cabecera YAML. Es la fuente de las páginas generadas. `contenido/`, el índice antiguo y los datos históricos se conservan para mantener las rutas públicas existentes. La documentación original de Decap que figura en la web describe la versión anterior.
- `admin/schema.mjs` define los campos y `admin/content.mjs` comparte las validaciones del navegador y de Eleventy. `lib/site.mjs` prepara las fichas y las traducciones. `lib/editorial.cjs` genera los recursos del panel, los enlaces del mapa del sitio y los datos de contacto y recorridos de los scripts públicos.
- El panel guarda solo las fichas modificadas y sus archivos nuevos en `img/uploads/`. Crea una versión basada en la revisión leída y pide un avance de `main` sin forzar. Si otra persona publicó primero, vuelve a entrar y compara tu borrador con la versión nueva antes de continuar.
- `/admin/version.json` identifica el despliegue activo por la variable reservada `CF_PAGES_COMMIT_SHA` de Pages. Las cabeceras adicionales de `lib/admin-headers` se limitan a `/admin/*`.

## Verificación

Cloudflare Pages publica la web desde `main`. El proyecto secundario de Workers Builds comprueba los recursos con `npm run verify:media` después de compilar. Esta comprobación local evita un segundo despliegue sobre el mismo dominio y funciona sin permisos de publicación de Pages. El Worker de autorización `mariauxi-oauth` es independiente.

La compilación de producción revisa las fotos, portadas de video, videos y catálogos de la portada y de las fichas visibles. Para repetir la revisión en otra carpeta, usa `npm run verify:media -- <salida>`. La imagen de Reserva 90 NUO se sirve también en la ruta histórica que usa el video. Ambas direcciones provienen de la misma foto de la galería. Si eliges otra portada de video en el CMS, esa selección tiene prioridad.

Con Node 22 o superior, instala dependencias con `npm ci` y ejecuta `npm test`. Las pruebas de migración comprueban las cinco fichas y los 32 registros de fotografía existentes al conectar el panel. Para probar cambios de contenidos posteriores, ajusta esas expectativas según lo aprobado.

Para `npm run test:e2e` instala Playwright para Python y Chromium. Se puede indicar la ubicación de Chromium con `CHROMIUM_PATH`. Las sesiones de prueba interceptan las peticiones del navegador, simulan la autorización y la API de GitHub, y compilan los cambios en una carpeta temporal. La prueba no envía mensajes a través del formulario.

Para una actualización que deba conservar la web, genera dos compilaciones limpias de producción, una de la versión anterior y otra de la propuesta. Usa `CF_PAGES_BRANCH=main npx @11ty/eleventy --output=<ruta-fuera-del-repositorio>` en cada copia y compara con `npm run verify:public -- <salida-anterior> <salida-nueva>`. El verificador permite únicamente cambios en el panel y sus cabeceras. Comprueba después el inventario de archivos de ambos despliegues en Cloudflare.

Si una publicación exige una reversión, localiza el commit exacto, revisa las publicaciones posteriores y prepara un commit de reversión en una rama. Prueba y revisa antes de integrarlo. En caso de incidencia, Cloudflare Pages conserva el último despliegue correcto para recuperar el servicio.
