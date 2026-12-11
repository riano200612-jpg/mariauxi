(() => {
  'use strict';
  const cards=Array.from(document.querySelectorAll('#coleccion .lux-project-card'));
  const choices=document.getElementById('private-compare-options'), results=document.getElementById('private-compare-results'), message=document.getElementById('private-compare-message');
  const selected=new Set(), fields=new Map(), en=()=>document.documentElement.lang.startsWith('en');
  function el(tag,text,className){const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node;}
  function compare(){
    results.replaceChildren();
    for(const card of cards.filter(c=>selected.has(c.id))){
      const article=el('article','','private-compare-card'), img=el('img');
      const source=card.querySelector('.signature-property-photo img');img.src=source.getAttribute('src');img.alt=source.alt;img.loading='lazy';article.append(img);
      article.append(el('h3',card.dataset.title),el('p',card.querySelector('.signature-property-location').textContent),el('p',card.querySelector('.signature-property-description').textContent),el('p',card.querySelector('.private-property-facts').textContent));
      const link=el('a',en()?'Explore property ↗':'Explorar proyecto ↗');link.href=card.querySelector('.signature-property-photo').getAttribute('href');article.append(link);results.append(article);
    }
    message.textContent=selected.size===0?(en()?'Select properties to compare.':'Selecciona los proyectos que deseas comparar.'):(selected.size+' / 3 '+(en()?'selected':'seleccionados'));
    for(const [id,field] of fields)field.disabled=selected.size>=3&&!selected.has(id);
    updateWhatsApp();
  }
  if(choices&&results&&message){for(const card of cards){const label=el('label'),field=el('input');field.type='checkbox';field.value=card.id;field.addEventListener('change',()=>{if(field.checked&&selected.size<3)selected.add(card.id);else selected.delete(card.id);field.checked=selected.has(card.id);compare();});fields.set(card.id,field);label.append(field,document.createTextNode(card.dataset.title));choices.append(label);}choices.hidden=false;}
  const purpose=document.getElementById('private-purpose'), interest=document.getElementById('interes'), project=document.getElementById('proyecto'), wa=document.getElementById('private-whatsapp');
  function updateWhatsApp(){if(!wa)return;const labels={comprar:'comprar vivienda',invertir:'invertir',informacion:'recibir información'};const names=cards.filter(c=>selected.has(c.id)).map(c=>c.dataset.title);const picked=project?.selectedOptions[0]?.textContent;if(!names.length&&project?.value&&picked)names.push(picked);const text='Hola María Auxi, quiero '+(labels[purpose?.value]||labels.informacion)+(names.length?' y conocer '+names.join(', '):' en Cartagena')+'.';wa.href='https://wa.me/573104325477?text='+encodeURIComponent(text);}
  purpose?.addEventListener('change',()=>{if(interest)interest.value=purpose.value;updateWhatsApp();});
  interest?.addEventListener('change',()=>{if(purpose&&interest.value)purpose.value=interest.value;updateWhatsApp();});
  project?.addEventListener('change',updateWhatsApp);
  document.querySelectorAll('[data-inquire]').forEach(link=>link.addEventListener('click',()=>queueMicrotask(updateWhatsApp)));
  const requested=new URLSearchParams(location.search).get('proyecto');const routeValues={'oporto-tower':'oporto','reserva-90-neo':'reserva-90'};
  if(project&&requested&&cards.some(c=>c.id===requested)){project.value=routeValues[requested]||requested;}
  document.getElementById('private-compare-contact')?.addEventListener('click',()=>{if(project&&selected.size===1){const id=[...selected][0];project.value=routeValues[id]||id;}updateWhatsApp();});
  if(choices&&results&&message)compare();else updateWhatsApp();
  new MutationObserver(()=>{if(choices&&results&&message)compare();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();