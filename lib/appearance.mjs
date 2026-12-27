import { fonts, presets } from '../admin/options.mjs';

// Las plantillas usan esta hoja solo si hay cambios. Los valores provienen de
// opciones cerradas o colores ya validados, nunca de CSS libre del editor.
export function appearance(theme, { inicio, extras, envios, shown }) {
  const rules = [];
  if (['fondo', 'tinta', 'acento', 'texto'].some(key => theme[key] !== presets[0][key])) {
    rules.push(`html:root {
  --cream:${theme.fondo}; --paper:var(--cream); --white:var(--cream);
  --signature-ink:${theme.tinta}; --ink:var(--signature-ink);
  --text:${theme.texto}; --text-lt:var(--text);
  --signature-gold:${theme.acento}; --gold:var(--signature-gold);
  --rose:var(--ink); --rose-dk:var(--ink); --rose-lt:var(--gold); --mauve:var(--ink);
  --signature-gold-line:var(--gold); --gold-line:var(--gold);
  --cream2:color-mix(in srgb,var(--cream) 96%,var(--ink));
  --border:color-mix(in srgb,var(--cream) 72%,var(--ink)); --line:var(--border);
}
html body,html .masthead,html .private-compare-options label,html .private-compare-card,
html .signature-filters button,html .signature-save,html .signature-secondary,html #contacto :is(select,input,textarea),
html .private-discovery input,html .mobile-menu {background:var(--cream);color:var(--ink);border-color:var(--border)}
html.private-collection .signature-nav.scrolled {background:var(--cream)}
html.private-collection .signature-nav.scrolled :is(.nav-logo,a,button,span),
html.private-collection :is(.signature-property-link,.private-zones a,.private-discovery label,.private-concierge label,.private-compare-card a) {color:var(--ink)}
html :is(.signature-lead,.signature-property-description,.private-compare>p:not(.signature-kicker),.oporto-tour-copy>p:not(.vita-film-kicker),.vita-film-copy>p:not(.vita-film-kicker),.oporto-tour-note,.intro-details p,.manifesto-text p,.mari-section p) {color:var(--text)}
html.private-collection :is(.signature-intro h1,.signature-section-head h2,.sec-title,.sec-title em,.signature-property-content h3,#contacto .sec-title),
html :is(.wordmark,.vita-film h2,.oporto-tour h2,h1,.gallery-controls button) {color:var(--ink)!important}
html :is(.private-property-facts,.vita-film-kicker,.oporto-tour-advice,.oporto-tour-note a,.private-compare-card h3,.signature-property-link:hover,.signature-property-content h3 a:hover) {color:var(--gold)}
html.private-collection :is(.private-compare,.private-concierge,.signature-property-media),html.signature .lux-project-card:first-child:not([hidden]) {background-color:var(--cream2)}
html.private-collection :is(.signature-primary,.signature-property-main,#contacto .btn-p,.signature-filters button[aria-pressed=true],.quote-divider,footer),
html.private-collection .signature-nav:not(.scrolled) {background:var(--ink);color:var(--cream)}
html.private-collection .signature-nav:not(.scrolled) :is(a,button,span,em),html.private-collection :is(footer,.quote-divider) :is(a,em,p,div,blockquote,span) {color:var(--cream)}
html.private-collection :is(.signature-primary,.signature-property-main,#contacto .btn-p):hover {background:var(--gold);color:var(--cream)}
html .private-compare-options input {accent-color:var(--gold)}`);
  }
  if (theme.titulos !== 'newsreader' || theme.cuerpo !== 'manrope') {
    rules.push(`html:root {--f-serif:${fonts[theme.titulos]};--serif:var(--f-serif);--f-sans:${fonts[theme.cuerpo]};--sans:var(--f-sans)}
html body {font-family:var(--sans)}
html :is(h1,h2,h3,.wordmark,.nav-logo,.ft-brand,blockquote) {font-family:var(--serif)}`);
  }
  if (theme.escala !== 'normal') {
    rules.push(`html:root {font-size:${theme.escala === 'grande' ? 110 : 120}%}
html.signature body {font-size:1rem} html :is(h1,h2,h3,button,a) {overflow-wrap:anywhere}`);
  }
  if (theme.espacio !== 'normal') {
    const pad = theme.espacio === 'compacto' ? 'clamp(24px,3.2vw,44px)' : 'clamp(68px,10vw,144px)';
    rules.push(`html.private-collection :is(.signature-intro,.signature-collection,#manifesto,#oporto,.mari-section,#proyectos,#contacto,#ubicaciones,.cms-extra),html .shell :is(.intro,.oporto-tour,.vita-film) {padding-block:${pad}!important}`);
  }
  if (theme.altura !== 'completa') {
    rules.push(`html.private-collection #hero {height:${theme.altura === 'media' ? 75 : 50}svh;min-height:320px}`);
  }
  if (theme.encuadre === 'cover') rules.push('html.private-collection #hero-video-bg video {object-fit:cover}');
  if (theme.fotos === 'cover') rules.push('html.private-collection .signature-property-photo img {object-fit:cover}');
  if (theme.columnas !== 'dos') {
    rules.push(`@media(min-width:901px){html.private-collection .lux-projects-grid {grid-template-columns:repeat(${theme.columnas === 'una' ? 1 : 3},minmax(0,1fr))}}`);
  }
  if (!theme.primera) {
    rules.push(`@media(min-width:901px){
html.signature .lux-project-card:first-child:not([hidden]) {grid-column:auto;display:flex;align-items:stretch;gap:0;padding:0;background:transparent}
html.signature .lux-project-card:first-child .signature-property-content {padding:20px 0 17px;border-bottom:1px solid #b79b6045}
html.signature .lux-project-card:first-child .signature-property-photo {aspect-ratio:16/12}
html.signature .lux-project-card:first-child h3 {font-size:clamp(1.9rem,3.1vw,2.85rem)}
html.signature .lux-project-card:first-child .signature-property-description {font-size:.92rem}
}`);
  }
  if (theme.esquinas !== 'normal') {
    rules.push(`html :is(.lux-project-card,.signature-property-media,.signature-primary,.signature-secondary,.signature-property-main,.btn-p,.private-compare-card,.gallery-track,.oporto-tour-stage,.vita-film-media video,.cms-extra img) {border-radius:${theme.esquinas === 'rectas' ? 0 : '20px'}!important}`);
  }
  if (inicio[0].id !== 'hero') rules.push('html.private-collection body {padding-top:80px}');
  if (extras.length) {
    rules.push(`.cms-extra {max-width:1240px;margin:auto;padding:clamp(44px,6vw,90px) var(--pad-x);display:flex;flex-wrap:wrap;gap:clamp(24px,4vw,56px);align-items:center;overflow-wrap:anywhere}
.cms-extra>* {flex:1 1 320px;min-width:0}
.cms-extra img {max-width:100%;height:auto;border-radius:4px}
.cms-extra p {margin-top:18px;line-height:1.75;color:var(--text)}`);
  }
  if (shown.contacto && envios.activo && envios.consentimiento) {
    rules.push(`.cms-consent {display:flex;align-items:start;gap:12px;font-size:.93rem;line-height:1.6;cursor:pointer}
html.signature #contacto .cms-consent input {width:20px;min-height:20px;margin:2px 0;accent-color:var(--signature-gold);flex:none}`);
  }
  return rules.join('\n');
}
