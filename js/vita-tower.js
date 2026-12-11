(() => {
  const track = document.querySelector('.gallery-track')
  const slides = Array.from(track.querySelectorAll('.slide'))
  const thumbs = Array.from(document.querySelectorAll('.thumbs a'))
  const controls = document.querySelector('.gallery-controls')
  const caption = document.querySelector('.caption')
  const counter = document.querySelector('.counter')
  let current = -1
  let scrollTimer

  function sync() {
    const index = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)))
    if (current === index) return

    current = index
    caption.textContent = slides[index].dataset.caption
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${slides.length}`
    thumbs.forEach((thumb, i) => {
      if (i === index) thumb.setAttribute('aria-current', 'true')
      else thumb.removeAttribute('aria-current')
    })
    const thumb = thumbs[index]
    const strip = thumb.parentElement
    const delta = thumb.getBoundingClientRect().left - strip.getBoundingClientRect().left
    if (delta < 0 || delta + thumb.offsetWidth > strip.clientWidth) {
      strip.scrollLeft += delta - (strip.clientWidth - thumb.offsetWidth) / 2
    }
  }

  function select(index) {
    track.scrollLeft = slides[index].offsetLeft
    sync()
  }

  thumbs.forEach((thumb, index) => {
    thumb.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      select(index)
    })
  })

  controls.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      const next = current + Number(button.dataset.step)
      select((next + slides.length) % slides.length)
    })
  })

  track.addEventListener('scroll', () => {
    clearTimeout(scrollTimer)
    scrollTimer = setTimeout(sync, 90)
  }, { passive: true })
  window.addEventListener('resize', sync)
  sync()
  controls.hidden = false
})()
