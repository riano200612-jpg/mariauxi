const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const os = require('node:os');

// Las plantillas reciben datos del CMS. Verificar el HTML que recibe un visitante.
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'mariauxi-preview-'));
const readPage = (slug = '') => fs.readFileSync(path.join(output, slug, 'index.html'), 'utf8');
test.before(async () => {
  process.env.CF_PAGES_BRANCH = 'preview-test';
  const { default: Eleventy } = await import('@11ty/eleventy');
  const build = new Eleventy(undefined, output, { source: "cli", quietMode: true });
  await build.init();
  assert.equal(path.resolve(build.outputDir), output);
  await build.write();
});
test.after(() => fs.rmSync(output, { recursive: true, force: true }));

test('preview builds isolate the editor and disable production forms', () => {
  assert.match(readPage('admin'), /editor está desactivado/);
  assert.deepEqual(fs.readdirSync(path.join(output, 'admin')).sort(), ['index.html', 'version.json']);
  const home = readPage();
  assert.ok(home.includes('name="robots" content="noindex, nofollow"'));
  assert.ok(home.includes('id="lead-form" action="/#contacto"'));
  assert.ok(!home.includes('https://formspree.io/f/'));
});
const gallery = require('../_data/projectGalleries.json');
const ProjectIndex = require('../project-index.11ty.js');
const cms = fs.readFileSync('js/cms-projects.js', 'utf8');
const modal = fs.readFileSync('js/cms/cms-project-modal.js', 'utf8');
const expose = (source, start, end, names) => vm.runInNewContext(source.slice(source.indexOf(start), source.indexOf(end)) + '\n({' + names + '})', { URL });
const functions = expose(cms, '  function parseValue', '  async function loadCmsProjects', 'localAsset, parseFrontMatter, renderProjectCard');
const safeModal = expose(modal, '  function escapeHTML', '  function createModal', 'localAsset, safeMap');
test('all 32 photos and five PDFs exist', () => {
  assert.equal(Object.keys(gallery).length, 5);
  let count=0;
  for(const project of Object.values(gallery)) {
    assert.equal(project.photos.length, project.captions.length);
    for(const url of [...project.photos, project.pdf]) assert.ok(fs.statSync(decodeURIComponent(url.slice(1))).size > 0);
    count += project.photos.length;
  }
  assert.equal(count,32);
});
test('local asset validation blocks traversal, active URLs and CSS injection', () => {
  for(const value of ['javascript:alert(1)', '//evil.test/img/x.jpg', '/img/../x.jpg', '/img/%2e%2e/x.jpg', '/img/x%22.jpg', '/img/x%252e.jpg', '/img/x.svg']) assert.equal(functions.localAsset(value,'img',['jpg','webp']), '');
  assert.equal(functions.localAsset('/img/reserva neo/x.jpg','img',['jpg']), '/img/reserva%20neo/x.jpg');
  assert.equal(safeModal.safeMap('javascript:alert(1)'), '');
  assert.equal(safeModal.safeMap('https://example.com/map'), 'https://example.com/map');
});
test('local project index resolves all markdown sources and routes', () => {
  const index = JSON.parse(new ProjectIndex().render());
  assert.equal(index.length,5);
  for(const file of index) {
    const parsed = functions.parseFrontMatter(fs.readFileSync(file.path,'utf8'));
    const card = functions.renderProjectCard({...parsed.data, body: parsed.body},0);
    assert.ok(card.includes('href="/'+(file.name==='oporto.md'?'oporto-tower':file.name.replace('.md',''))+'/"'));
    assert.ok(card.includes('href="/docum/'));
  }
});
test('CMS attributes escape entity injection', () => {
  const card=functions.renderProjectCard({title:'Otro &quot; proyecto',cover:'/img/x.jpg',pdf:'docum/x.pdf',body:'<img onerror="alert(1)">',gallery:['/img/x.jpg']},0);
  assert.ok(card.includes('&amp;quot;'));
  assert.ok(card.includes('&lt;img'));
  assert.ok(!card.includes('<img onerror='));
});
test('source scripts parse', () => {
  for(const file of ['js/cms-projects.js','js/cms/cms-project-modal.js','js/cms-pages.js','js/vita-tower.js']) new vm.Script(fs.readFileSync(file,'utf8'));
});

test('Signature preserves all project links, filters and preview form guard', () => {
  const home=readPage();
  const cards=readPage();
  const css=fs.readFileSync('css/signature.css','utf8');
  assert.ok(home.includes('id="signature-title"'));
  assert.ok(home.includes('id="coleccion"'));
  assert.ok(home.includes("event.preventDefault()"));
  assert.ok(css.includes('.lux-project-card[hidden]'));
  for(const slug of Object.keys(gallery)) {
    assert.ok(cards.includes('id="'+slug+'" data-sector='));
    assert.ok(cards.includes('href="/'+slug+'/"'));
  }
  new vm.Script(fs.readFileSync('js/signature.js','utf8'));
});

test('Signature separates media controls and blocks external preview form action', () => {
  const html=readPage();
  const js=fs.readFileSync('js/signature.js','utf8');
  const css=fs.readFileSync('css/signature.css','utf8');
  assert.ok(html.includes('id="signature-pause"'));
  assert.ok(html.includes('action="/#contacto"'));
  assert.ok(css.includes('signature-hero-visible .whatsapp-float'));
  assert.ok(js.includes("video.addEventListener('pause', paint)"));
});

test('Signature II preserves five original property routes, brochures and inquiry controls', () => {
  const html=readPage();
  for(const [slug,p] of Object.entries(gallery)) {
    assert.ok(html.includes('data-save="'+slug+'"'));
    assert.ok(html.includes('href="/'+slug+'/"'));
    assert.ok(html.includes('href="'+p.pdf+'"'));
  }
  assert.equal((html.match(/data-inquire=/g)||[]).length,5);
  assert.ok(readPage().includes('signature-saved-filter'));
  new vm.Script(fs.readFileSync('js/signature.js','utf8'));
});

test('Signature III gold hierarchy and bilingual project copy preserve assets', () => {
 const html=readPage();
 const cards=readPage();
 const css=fs.readFileSync('css/signature.css','utf8');
 assert.ok(css.includes('--signature-gold:#866529'));
 for(const [slug,p] of Object.entries(gallery)){
  const key='signature_desc_'+slug.replaceAll('-','_');
  assert.ok(cards.includes('data-i18n="'+key+'"'));
  assert.equal((html.match(new RegExp(key+':','g'))||[]).length,2);
  assert.ok(cards.includes('href="'+p.pdf+'"'));
 }
});

test('Private Collection uses only original project media and has a single portfolio',()=>{
 const html=readPage(), cards=readPage(), tpl=readPage('vita-tower');
 assert.ok(html.includes('private-compare-options'));assert.ok(html.includes('private-search'));assert.ok(!html.includes('src="/js/cms-projects.js'));
 for(const p of Object.values(gallery)){assert.ok(cards.includes(p.pdf));assert.ok(p.photos.some(photo=>cards.includes('src="'+photo+'"')));}
 assert.ok(tpl.includes('private-gallery-facts'));assert.ok(tpl.includes('noindex, nofollow'));
 new vm.Script(fs.readFileSync('js/private-collection.js','utf8'));
});

test('Vita video follows the 360 tour', () => {
  const page = readPage('vita-tower');
  const home = readPage();
  assert.ok(page.includes('controls playsinline preload="none"'));
  assert.ok(page.includes('/videos/vita-tower-presentacion.mp4'));
  assert.ok(home.includes('href="/vita-tower/#video-vita"'));
  assert.equal(require('../_data/vitaVideo.js'), true);
  assert.match(page, /id="recorrido-360"[\s\S]*id="video-vita"/);
  assert.match(home, /vita-tower\/#recorrido-360[\s\S]*vita-tower\/#video-vita/);
});

test('Five official tours preserve original media including Vita Tower',()=>{
 const visits=JSON.parse(fs.readFileSync('_data/projectVisits.json','utf8'));
 const tpl=readPage('vita-tower'),cards=readPage(),src=fs.readFileSync('js/oporto-tour.js','utf8');
 assert.equal(Object.keys(visits).length,5);assert.equal(Object.values(visits).filter(v=>v.source).length,5);
 assert.equal(visits['vita-tower'].source,'https://tour.panoee.net/6aaef683cfc0acb3b4e25810');assert.ok(!cards.includes('/vita-tower/#visita-visual'));assert.ok(cards.includes('/vita-tower/#video-vita'));
 for(const [slug,v] of Object.entries(visits)){assert.ok(gallery[slug].photos.includes(v.poster));for(const stop of v.stops)assert.ok(gallery[slug].photos.includes(stop.path));assert.ok(cards.includes('href="/'+slug+'/#'+(v.source?'recorrido-360':'visita-visual')+'"'));}
 for(const [slug, visit] of Object.entries(visits)) {
   const page = readPage(slug);
   assert.ok(!page.includes('<iframe'));
   assert.ok(page.includes('data-tour-url="' + visit.source + '"'));
 }
 assert.ok(!src.includes('innerHTML'));
 const make=()=>({hidden:true,children:[],events:{},attrs:{},dataset:{},addEventListener(k,f){this.events[k]=f},setAttribute(k,v){this.attrs[k]=v},replaceChildren(...c){this.children=c},focus(){this.focused=true}});
 for(const url of [...Object.values(visits).map(v=>v.source).filter(Boolean),'https://example.com/']){const start=make(),close=make(),viewer=make(),status=make();start.dataset.tourUrl=url;const nodes={'oporto-tour-start':start,'oporto-tour-close':close,'oporto-tour-viewer':viewer,'oporto-tour-status':status};let made=0;
 vm.runInNewContext(src,{document:{getElementById:id=>nodes[id],querySelectorAll:()=>[],querySelector:()=>({textContent:'Proyecto'}),createElement:tag=>{assert.equal(tag,'iframe');made++;return make();}}});assert.equal(made,0);if(url.includes('example.com')){assert.equal(start.hidden,true);continue;}assert.equal(start.hidden,false);start.events.click();assert.equal(made,1);assert.equal(viewer.children[0].src,url);start.events.click();assert.equal(made,1);close.events.click();assert.equal(viewer.children.length,0);assert.equal(start.focused,true);}
});

test('Reserva 90 NUO video follows the tour on both pages', () => {
  const tpl = readPage('reserva-90-neo');
  const cards = readPage();
  assert.match(tpl, /id="recorrido-360"[\s\S]*id="video-reserva"[\s\S]*reserva-90-nuo.mp4/);
  assert.match(cards, /reserva-90-neo\/#recorrido-360[\s\S]*reserva-90-neo\/#video-reserva/);
});
