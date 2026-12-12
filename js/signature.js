(() => {
  'use strict';
  const filters = document.querySelector('.signature-filters');
  if (!filters) return;
  const cards = Array.from(document.querySelectorAll('#coleccion .lux-project-card'));
  const count = document.getElementById('signature-filter-count');
  const buttons = Array.from(filters.querySelectorAll('button[data-sector]'));
  const savedButton = document.getElementById('signature-saved-filter');
  const savedCount = document.getElementById('signature-saved-count');
  const empty = document.getElementById('signature-empty');
  const allowed = new Set(cards.map(card => card.id));
  let saved = new Set();
  try { const stored = JSON.parse(localStorage.getItem('mariauxi-saved-projects-v1') || '[]'); if(Array.isArray(stored)) saved = new Set(stored.filter(id => allowed.has(id))); } catch {}
  let sector = 'all';
  let onlySaved = false;
  const search = document.getElementById('private-search');
  const norm = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  search?.addEventListener('input',apply);
  const en = () => document.documentElement.lang.startsWith('en');
  function apply() {
    let visible = 0;
    for (const card of cards) {
      const query = norm(search?.value.trim() || '');
      const matches = norm(card.dataset.title + ' ' + card.querySelector('.signature-property-location').textContent).includes(query);
      const show = (sector === 'all' || card.dataset.sector === sector) && (!onlySaved || saved.has(card.id)) && matches;
      card.hidden = !show;
      if (show) visible++;
      const button = card.querySelector('[data-save]');
      if(button){const active=saved.has(card.id);button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',(active?(en()?'Remove saved ':'Quitar de guardados '):(en()?'Save ':'Guardar '))+card.dataset.title);button.hidden=false;}
    }
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.sector === sector));
    if (count) count.textContent = visible + (en() ? (visible===1?' property':' properties') : (visible===1?' proyecto':' proyectos'));
    if (savedCount) savedCount.textContent=String(saved.size);
    if (savedButton) savedButton.setAttribute('aria-pressed',String(onlySaved));
    if (empty) empty.hidden=visible!==0;
  }
  for (const button of buttons) button.addEventListener('click', () => {sector=button.dataset.sector;apply();});
  for(const card of cards) card.querySelector('[data-save]')?.addEventListener('click',()=>{if(saved.has(card.id))saved.delete(card.id);else saved.add(card.id);try{localStorage.setItem('mariauxi-saved-projects-v1',JSON.stringify([...saved]));}catch{}apply();});
  if(savedButton){savedButton.hidden=false;savedButton.addEventListener('click',()=>{onlySaved=!onlySaved;sector='all';apply();});}
  document.querySelectorAll('[data-inquire]').forEach(link=>link.addEventListener('click',()=>{const select=document.getElementById('proyecto');if(select&&Array.from(select.options).some(option=>option.value===link.dataset.inquire))select.value=link.dataset.inquire;}));
  new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.querySelectorAll('[data-zone-filter]').forEach(link=>link.addEventListener('click',()=>{sector=link.dataset.zoneFilter;onlySaved=false;if(search)search.value='';apply();}));
  filters.hidden = false;
  apply();
  const hero = document.getElementById('hero');
  const video = hero?.querySelector('video');
  const pause = document.getElementById('signature-pause');
  if (hero && 'IntersectionObserver' in window) {
    const update = entries => document.body.classList.toggle('signature-hero-visible', entries[0].isIntersecting);
    new IntersectionObserver(update, {threshold:0}).observe(hero);
  }
  if (video && pause) {
    const en = () => document.documentElement.lang.startsWith('en');
    const paint = () => {
      const stopped = video.paused;
      pause.setAttribute('aria-label', stopped ? (en() ? 'Play video' : 'Reproducir video') : (en() ? 'Pause video' : 'Pausar video'));
      pause.querySelector('path').setAttribute('d', stopped ? 'M8 5l11 7-11 7z' : 'M9 5v14m6-14v14');
    };
    pause.addEventListener('click', () => { if (video.paused) { video.dataset.userPaused = 'false'; video.play().catch(()=>{}); } else { video.dataset.userPaused = 'true'; video.pause(); } paint(); });
    video.addEventListener('play', paint);
    video.addEventListener('pause', paint);
    new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { video.autoplay=false; video.pause(); }
    paint();
    pause.hidden=false;
  }
})();
