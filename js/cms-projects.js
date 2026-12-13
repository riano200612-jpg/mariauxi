(function () {
  'use strict'

  const PROJECT_INDEX = '/project-index.json'

  function parseValue (value) {
    value = value.trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      return value.slice(1, -1)
    }

    if (value === 'true') return true
    if (value === 'false') return false

    if (/^-?\d+(\.\d+)?$/.test(value)) {
      return Number(value)
    }

    if (value === '[]') return []

    return value
  }

  function parseFrontMatter (text) {
    const match = text.match(/^---\s*([\s\S]*?)\s*---/)

    if (!match) return null

    const frontMatter = match[1]
    const data = Object.create(null)

    frontMatter.split('\n').forEach(function (line) {
      const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)

      if (!match) return

      if (match[1] === 'gallery') {
        try {
          const list = JSON.parse(match[2])
          if (Array.isArray(list) && list.every(item => typeof item === 'string')) {
            data.gallery = list
            return
          }
        } catch (error) {
          // Preserve the existing parser fallback for other front matter formats.
        }
      }
      data[match[1]] = parseValue(match[2])
    })

    return {
      data,
      body: text
        .replace(/^---\s*[\s\S]*?\s*---\s*/, '')
        .trim()
    }
  }

  function escapeHTML (value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
  }

  function localAsset (value, folder, extensions) {
    const raw = String(value || '').trim()
    const path = raw.startsWith('/') ? raw.slice(1) : raw
    if (!path.startsWith(folder + '/') || !/^[A-Za-z0-9_./% -]+$/.test(path)) return ''
    let decoded
    try { decoded = decodeURIComponent(path) } catch { return '' }
    if (!/^[A-Za-z0-9_./ -]+$/.test(decoded) || decoded.split('/').some(part => !part || part === '.' || part === '..')) return ''
    if (!extensions.includes(decoded.split('.').pop().toLowerCase())) return ''
    return '/' + decoded.split('/').map(encodeURIComponent).join('/')
  }

  function slugify (value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  }

  function projectClass (project) {
    const slug = slugify(project.title)

    if (slug.includes('oporto')) return 'oporto'
    if (slug.includes('reserva')) return 'reserva'
    if (slug.includes('itaca')) return 'itaca'
    if (slug.includes('marduk')) return 'marduk'

    return ''
  }

  function projectTheme (project) {
    const slug = slugify(project.title)

    if (slug.includes('oporto')) {
      return {
        swatch: 's-oporto',
        tagColor: 'var(--rose-lt)',
        cardClass: 'oporto'
      }
    }

    if (slug.includes('reserva')) {
      return {
        swatch: 's-reserva',
        tagColor: '#5A9A62',
        cardClass: 'reserva'
      }
    }

    if (slug.includes('itaca')) {
      return {
        swatch: 's-itaca',
        tagColor: 'var(--text)',
        cardClass: ''
      }
    }

    if (slug.includes('marduk')) {
      return {
        swatch: 's-marduk',
        tagColor: 'var(--text)',
        cardClass: ''
      }
    }

    return {
      swatch: 's-oporto',
      tagColor: 'var(--text)',
      cardClass: ''
    }
  }

  function renderProjectCard (project, index) {
    const theme = projectTheme(project)
    const extraClass = index === 1 ? ' d1' : index === 2 ? ' d2' : ''

    const title = String(project.title || 'Proyecto')
    const galleryRoutes = { 'vita-tower': '/vita-tower/', 'oporto-apartamentos': '/oporto-tower/', 'oporto-tower': '/oporto-tower/', 'reserva-90-neo': '/reserva-90-neo/', 'reserva-90-nuo': '/reserva-90-neo/', 'itaca-tower': '/itaca-tower/', 'marduk-tower': '/marduk-tower/' }
    const galleryUrl = galleryRoutes[slugify(title)] || ''
    const words = title.split(' ')

    const mainTitle = escapeHTML(words.shift() || title)
    const restTitle = words.length
      ? ' <em>' + escapeHTML(words.join(' ')) + '</em>'
      : ''

    const sector = escapeHTML(
      project.sector || project.ciudad || 'Cartagena'
    )

    const description = escapeHTML(
      project.body || 'Proyecto residencial exclusivo en Cartagena.'
    )

    const pdf = localAsset(project.pdf, 'docum', ['pdf'])

    const brochure = galleryUrl && pdf
      ? `<a class="c-arr" href="${escapeHTML(pdf)}" target="_blank" rel="noopener noreferrer" aria-label="Ver book digital ${escapeHTML(title)}">↗</a>`
      : pdf
      ? (function () {
          const projectData = escapeHTML(JSON.stringify({
            title: project.title,
            cover: project.cover,
            body: project.body,
            sector: project.sector,
            ciudad: project.ciudad,
            estado: project.estado,
            direccion: project.direccion,
            precio: project.precio,
            area: project.area,
            habitaciones: project.habitaciones,
            banos: project.banos,
            parqueaderos: project.parqueaderos,
            pdf: project.pdf,
            mapa: project.mapa, gallery: project.gallery
          }))
          return `
          <button
            type="button"
            class="c-arr"
            style="background:transparent;cursor:pointer;"
            aria-label="Ver brochure ${escapeHTML(title)}"
            data-track="download_pdf"
            data-project="${escapeHTML(slugify(title))}"
            data-modal-project='${projectData}'
            onclick="CMSProjectModal.open(JSON.parse(this.dataset.modalProject))"
          >
            <svg width="14" height="14" viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
          </button>
        `
        })()
      : ''

    const cover = escapeHTML(localAsset(project.cover, 'img', ['webp', 'jpg', 'jpeg', 'png', 'avif']))

    const price = project.precio
      ? escapeHTML(project.precio)
      : 'Brochure'

    const location = escapeHTML(
      project.sector || project.ciudad || 'Cartagena'
    )

    const isDark = false // Oporto ya tiene foto real, ya no usa swatch oscuro

    return `
      <div class="card reveal ${escapeHTML(theme.cardClass)}${extraClass}${cover ? ' has-photo' : ''}">
        <div
          class="swatch ${escapeHTML(theme.swatch)}"
          ${cover ? `style="background-image:url('${cover}');background-size:cover;background-position:center;"` : ''}
        >
          ${cover ? '' : '<div class="orb"></div>'}
        <!-- Botón translúcido de lujo -->
        <${galleryUrl ? 'a' : 'button'} ${galleryUrl ? 'href="' + galleryUrl + '"' : 'type="button"'} 
          aria-label="Descubrir ${mainTitle}" 
          data-modal-project='${escapeHTML(JSON.stringify({
            title: project.title,
            cover: project.cover,
            gallery: project.gallery,
            body: project.body,
            sector: project.sector,
            ciudad: project.ciudad,
            estado: project.estado,
            direccion: project.direccion,
            precio: project.precio,
            area: project.area,
            habitaciones: project.habitaciones,
            banos: project.banos,
            parqueaderos: project.parqueaderos,
            pdf: project.pdf,
            mapa: project.mapa
          }))}' 
          ${galleryUrl ? '' : 'onclick="CMSProjectModal.open(JSON.parse(this.dataset.modalProject))"'} 
          style="position:absolute; inset:0; width:100%; height:100%; background:rgba(0,0,0,0); color:#fff; border:none; opacity:0; transition:all 0.6s cubic-bezier(0.16, 1, 0.3, 1); cursor:pointer; display:flex; align-items:center; justify-content:center; backdrop-filter:blur(0px); -webkit-backdrop-filter:blur(0px); z-index:2; text-decoration:none;" 
          onmouseover="this.style.opacity='1'; this.style.background='rgba(15,23,30,0.3)'; this.style.backdropFilter='blur(8px)'; this.style.webkitBackdropFilter='blur(8px)';" 
          onmouseout="this.style.opacity='0'; this.style.background='rgba(0,0,0,0)'; this.style.backdropFilter='blur(0px)'; this.style.webkitBackdropFilter='blur(0px)';">
          <span style="font-size:0.75rem; font-weight:400; letter-spacing:0.25em; text-transform:uppercase; border-bottom:1px solid rgba(255,255,255,0.4); padding-bottom:6px; transition:border-color 0.4s ease;" onmouseover="this.style.borderColor='rgba(255,255,255,1)'" onmouseout="this.style.borderColor='rgba(255,255,255,0.4)'">
            Descubrir
          </span>
        </${galleryUrl ? 'a' : 'button'}>
        </div>



        <div
          class="card-in"
          style="${isDark ? 'color:rgba(255,255,255,0.85);' : ''}"
        >
          <span
            class="c-tag"
            style="color:${escapeHTML(theme.tagColor)};"
          >
            ${sector}
          </span>

          <h3
            class="c-name"
            style="${isDark ? 'color:#fff;' : ''}"
          >
            ${mainTitle}${restTitle}
          </h3>

          <p
            class="c-desc"
            style="${isDark ? 'color:rgba(255,255,255,0.75);' : ''}"
          >
            ${description}
          </p>

          <div class="c-foot">
            <span
              class="c-price"
              style="color:${escapeHTML(theme.tagColor)};"
            >
              ${price}
            </span>

            <span
              class="c-loc"
              style="${isDark ? 'color:#fff;' : 'color:var(--text-lt);'}"
            >
              ${location}
            </span>

            ${brochure}
          </div>
        </div>
      </div>
    `
  }

  async function loadCmsProjects () {
    try {

      const response = await fetch(PROJECT_INDEX, { cache: 'no-cache' })

      if (!response.ok) {
        throw new Error(
          'El índice local respondió con HTTP ' + response.status
        )
      }

      const files = await response.json()

      const markdownFiles = files.filter(function (file) {
        return (
          file.type === 'file' &&
          /^[a-z0-9_-]+\.md$/i.test(file.name) && file.path === 'contenido/proyectos/' + file.name
        )
      })


      const projects = await Promise.all(
        markdownFiles.map(async function (file) {
          const rawResponse = await fetch(
            '/' + file.path,
            {
              cache: 'no-store'
            }
          )

          if (!rawResponse.ok) {
            throw new Error(
              'No se pudo leer ' + file.name
            )
          }

          const text = await rawResponse.text()
          const parsed = parseFrontMatter(text)

          if (!parsed) {
            console.warn(
              '[CMS] Front Matter inválido:',
              file.name
            )

            return null
          }

          return {
            ...parsed.data,
            body: parsed.body,
            slug: file.name.replace(/\.md$/i, ''),
            source: file.path
          }
        })
      )

      return projects.filter(Boolean).sort((a, b) =>
        Number(b.slug === 'vita-tower') - Number(a.slug === 'vita-tower'))
    } catch (error) {
      console.warn(
        '[CMS] No se pudieron cargar los proyectos:',
        error
      )

      return []
    }
  }

  async function renderCmsProjects () {
    const section = document.getElementById('proyectos')

    if (!section) {
      console.warn('[CMS] No existe #proyectos.')
      return
    }

    const grid = section.querySelector('.grid')

    if (!grid) {
      console.warn('[CMS] No existe .grid dentro de #proyectos.')
      return
    }

    const projects = await loadCmsProjects()

    /*
     * Seguridad:
     * si el índice local falla, mostramos mensaje.
     * El grid está vacío porque todo viene del CMS.
     */
    if (!projects.length) {
      console.warn(
        '[CMS] No hay proyectos CMS. Grid vacío.'
      )
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--text-lt);font-family:var(--f-serif);font-size:1.2rem;">No se pudieron cargar los proyectos. <a href="#" onclick="location.reload()" style="color:var(--rose);text-decoration:underline;">Recargar</a></div>'
      return
    }

    grid.innerHTML = projects
      .map(renderProjectCard)
      .join('')

    /*
     * Volvemos a activar los efectos visuales
     * de las tarjetas creadas dinámicamente.
     */
    grid.querySelectorAll('.reveal').forEach(function (element) {
      element.classList.add('vis')
    })

    grid.querySelectorAll('.orb').forEach(function (orb) {
      if (window.IntersectionObserver) {
        const observer = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              entry.target.classList.toggle(
                'paused',
                !entry.isIntersecting
              )
            })
          },
          { threshold: 0.1 }
        )

        observer.observe(orb)
      }
    })

    /*
     * Analytics para botones creados por el CMS.
     */
    grid.querySelectorAll('[data-track]').forEach(function (el) {
      el.addEventListener('click', function () {
        if (typeof window.trackEvent === 'function') {
          window.trackEvent(
            this.getAttribute('data-track'),
            {
              project:
                this.getAttribute('data-project') || '',
              element_text:
                this.textContent.trim().substring(0, 50)
            }
          )
        }
      })
    })
  }

  window.cmsProjects = {
    load: loadCmsProjects,
    render: renderCmsProjects,
    parseFrontMatter
  }


  /*
   * Esperamos a que el HTML esté disponible.
   */
  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      renderCmsProjects
    )
  } else {
    renderCmsProjects()
  }
})()
