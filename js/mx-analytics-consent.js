/* MARIAUXI only. Consent Basic, no external tag on DEV; never send a lead by click. */
(() => {
  'use strict';
  if (window.MXAnalytics) return;
  const KEY='mx.analytics.consent.v1', MAX_AGE=180*864e5;
  const GTM='GTM-T9XLKSQB', GA='G-Y3ZQWFLEX5';
  const PROD=location.protocol==='https:' && ['mariauxi.com','www.mariauxi.com'].includes(location.hostname);
  const projects=new Set(['vita-tower','oporto-tower','reserva-90-neo','itaca-tower','marduk-tower']);
  const aliases={'oporto':'oporto-tower','reserva-90':'reserva-90-neo'};
  const kinds=new Set(['page_view','whatsapp_click','phone_click','email_click','download_pdf','lead_submit_attempt']);
  const placements=new Set(['content','floating','footer','concierge','page','contact_form']);
  const parts=location.pathname.split('/').filter(Boolean); const route=parts.length===1 && projects.has(parts[0])?parts[0]:'general';
  const query=new URLSearchParams(location.search);
  const COT='mx007_vita_202701';
  function canonicalProject(raw){const x=aliases[raw]||raw;return projects.has(x)?x:'general';}
  const APPROVED_CONTENT=new Set(["d02_contacto_ab1_a", "d03_ficha", "d05_ficha", "d06_contacto", "d09_contacto_ab1_b", "d10_contacto_ab2_a", "d12_contacto", "d13_ficha", "d16_contacto", "d17_contacto_ab2_b", "d19_ficha", "d23_contacto", "d26_contacto", "d27_contacto", "d29_contacto"]);
  const contextProject=route==='general'?canonicalProject(query.get('proyecto')):route;
  const campaign={};
  if(query.get('utm_source')==='instagram'&&query.get('utm_medium')==='organic_social'&&query.get('utm_campaign')===COT){
    campaign.source='instagram';campaign.medium='organic_social';campaign.name=COT;
    const c=query.get('utm_content')||'';
    // Match only explicitly approved content IDs, loaded below. Never send free text.
    if (APPROVED_CONTENT.has(c)) campaign.content=c;
  }
  // DEV proposal: campaign attribution only within a consented, same-tab internal journey.
  // Standard GA4 campaign_* and page_location keep meaning "current URL"; never rewrite them with inherited data.
  const ATTR_KEY='mx.analytics.attribution.v1', ATTR_TTL=30*60*1000;
  const HANDOFF_KEY=ATTR_KEY+'.handoff', HANDOFF_TTL=10000;
  let attributed=null;
  function clearAttribution(){attributed=null;try{sessionStorage.removeItem(ATTR_KEY);sessionStorage.removeItem(HANDOFF_KEY);}catch{}}
  function grantExpiry(){
    try{const r=JSON.parse(localStorage.getItem(KEY)||'null');return r?.choice===true&&Number.isFinite(r.expires)&&r.expires>Date.now()&&r.expires<=Date.now()+MAX_AGE?r.expires:null;}catch{return null;}
  }
  function validAttribution(r,grant){
    return r&&grant!==null&&r.grant===grant&&r.campaign===COT&&APPROVED_CONTENT.has(r.content)&&Number.isFinite(r.expires)&&r.expires>Date.now()&&r.expires<=Date.now()+ATTR_TTL;
  }
  function beginAttribution(saved){
    attributed=null;
    if(state!==true)return;
    const grant=grantExpiry();
    if(grant===null||!saved){clearAttribution();return;}
    if(campaign.name===COT&&APPROVED_CONTENT.has(campaign.content)){
      attributed={campaign:COT,content:campaign.content,expires:Date.now()+ATTR_TTL,grant};
      try{sessionStorage.setItem(ATTR_KEY,JSON.stringify(attributed));}catch{}
      return;
    }
    // Discard old campaign on any new UTM-bearing entry (including invalid/unknown)
    // or when referrer is missing/external. Do not inspect or transmit its path or query.
    let internal=false;
    try{const u=new URL(document.referrer);internal=u.origin===location.origin;}catch{}
    if([...query.keys()].some(k=>k.toLowerCase().startsWith('utm_'))||!internal){clearAttribution();return;}
    try{
      const r=JSON.parse(sessionStorage.getItem(ATTR_KEY)||'null');
      const handoff=JSON.parse(sessionStorage.getItem(HANDOFF_KEY)||'null');
      sessionStorage.removeItem(HANDOFF_KEY);
      if(sessionStorage.getItem(HANDOFF_KEY)!==null){clearAttribution();return;}
      if(validAttribution(r,grant)&&handoff?.path===location.pathname&&handoff?.grant===grant&&Number.isFinite(handoff.expires)&&handoff.expires>Date.now()&&handoff.expires<=Date.now()+HANDOFF_TTL)attributed=r;
      else clearAttribution();
    }catch{clearAttribution();}
  }
  function currentAttribution(){
    if(!validAttribution(attributed,grantExpiry())){clearAttribution();return {};}
    return attributed;
  }
  function deniedNow(){
    if(cookieDenied())return true;
    try{if(sessionStorage.getItem(DENY_LATCH)==='1')return true;}catch{}
    try{const v=JSON.parse(localStorage.getItem(KEY)||'null');return v?.choice!==true||!Number.isFinite(v.expires)||v.expires<=Date.now()||v.expires>Date.now()+MAX_AGE;}catch{return true;}
  }
  function enforceDenial(){
    if(state===true&&deniedNow()){choice(false,false);return true;}
    return state!==true;
  }
  function carryClick(e){
    if(!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||enforceDenial())return;
    const el=e.target instanceof Element?e.target.closest('a[href]'):null;
    if(!el||el.hasAttribute('download')||!['','_self'].includes((el.getAttribute('target')||'').toLowerCase()))return;
    let dest;
    try{dest=new URL(el.getAttribute('href'),location.href);}catch{return;}
    const parts=dest.pathname.split('/').filter(Boolean);
    if(dest.origin!==location.origin||dest.pathname===location.pathname||(parts.length>0&&(parts.length!==1||!projects.has(parts[0])))||[...dest.searchParams.keys()].some(k=>k.toLowerCase().startsWith('utm_')))return;
    const r=currentAttribution();
    if(!validAttribution(r,grantExpiry()))return;
    try{
      sessionStorage.setItem(ATTR_KEY,JSON.stringify(r));
      sessionStorage.setItem(HANDOFF_KEY,JSON.stringify({path:dest.pathname,grant:r.grant,expires:Date.now()+HANDOFF_TTL}));
    }catch{}
  }
  function safeLocation(){
    const u=new URL('https://mariauxi.com/'+(route==='general'?'':route+'/'));
    if(campaign.name){u.searchParams.set('utm_source',campaign.source);u.searchParams.set('utm_medium',campaign.medium);u.searchParams.set('utm_campaign',campaign.name);if(campaign.content)u.searchParams.set('utm_content',campaign.content);}
    return u.href;
  }
  let state=null, started=false, pageSent=false, prefButton, panel, title, desc, allow, deny;
  const queue=window.dataLayer=window.dataLayer||[];
  const gtag=window.gtag=function(){queue.push(arguments);};
  const settings=granted=>({analytics_storage:granted?'granted':'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',functionality_storage:'denied',personalization_storage:'denied',security_storage:'granted'});
  gtag('consent','default',settings(false));
  window['ga-disable-'+GA]=true;
  const DENY_LATCH=KEY+'.denied', PROBE=KEY+'.probe', DENY_COOKIE='mx_analytics_denied';
  const cookieDenied=()=>{try{return document.cookie.split(';').some(x=>x.trim()===DENY_COOKIE+'=1');}catch{return false;}};
  const read=()=>{
    if(cookieDenied())return false;
    try{if(sessionStorage.getItem(DENY_LATCH)==='1')return false;}catch{}
    try{
      // A previously granted value is not trustworthy when storage cannot be updated.
      localStorage.setItem(PROBE,'1');if(localStorage.getItem(PROBE)!=='1')return null;localStorage.removeItem(PROBE);
      const v=JSON.parse(localStorage.getItem(KEY)||'null');return v&&[true,false].includes(v.choice)&&Number.isFinite(v.expires)&&v.expires>Date.now()&&v.expires<=Date.now()+MAX_AGE?v.choice:null;
    }catch{return null;}
  };
  function write(v){
    let latch=false,confirmed=false;
    try{if(v){sessionStorage.removeItem(DENY_LATCH);}else{sessionStorage.setItem(DENY_LATCH,'1');latch=sessionStorage.getItem(DENY_LATCH)==='1';}}catch{}
    try{document.cookie=DENY_COOKIE+'='+(v?'':'1')+'; Path=/; SameSite=Lax; Max-Age='+(v?0:15552000)+(location.protocol==='https:'?'; Secure':'');if(!v)latch=latch||cookieDenied();}catch{}
    try{const record=JSON.stringify({choice:v,expires:Date.now()+MAX_AGE});localStorage.setItem(KEY,record);confirmed=localStorage.getItem(KEY)===record;}catch{}
    if(!v&&!confirmed){try{localStorage.removeItem(KEY);confirmed=localStorage.getItem(KEY)===null;}catch{}}
    return confirmed||(!v&&latch);
  };
  let denialNotSaved=false, denyBus=null;
  try{denyBus=new BroadcastChannel('mx.analytics.consent.revoke.v1');denyBus.onmessage=e=>{if(e.data==='deny'&&state===true)choice(false,false);};}catch{}
  // Fallback detects a denial cookie even if the storage event cannot fire.
  // Browser scheduling means any already in-flight network request cannot be recalled.
  if(typeof setInterval==='function')setInterval(()=>{if(state===true)enforceDenial();},1000);
  function push(name, p={}){
    if(enforceDenial()||!kinds.has(name)) return false;
    const project=p.project==='multiple'&&p.placement==='concierge'?'multiple':canonicalProject(p.project||contextProject);
    const attr=currentAttribution();
    queue.push({event:'mx_analytics_event',mx_event_name:name,mx_project:project,mx_placement:placements.has(p.placement)?p.placement:'content',
    mx_page_location:safeLocation(),mx_page_referrer:'',mx_campaign_source:campaign.source||'',mx_campaign_medium:campaign.medium||'',mx_campaign_name:campaign.name||'',mx_campaign_content:campaign.content||'',mx_attr_campaign:attr.campaign||'',mx_attr_content:attr.content||'',mx_interest:['comprar','invertir','informacion'].includes(p.interes)?p.interes:'general'});
    return true;
  }
  function start(){
    if(started)return;started=true;
    // Ready trigger for the Google tag; no GTM script is ever fetched from DEV.
    queue.push({event:'mx_analytics_ready',mx_page_location:safeLocation(),mx_page_referrer:''});
    if(PROD){queue.push({'gtm.start':Date.now(),event:'gtm.js'});const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id='+GTM;s.onerror=()=>{window['ga-disable-'+GA]=true;};document.head.appendChild(s);}
  }
  function choice(v,persist=true){
    if(typeof v!=='boolean')return;
    const previous=state;state=v;
    // A remote denial proves no durable local latch. Persist/confirm locally before any reload, without rebroadcast.
    const saved=(persist||(!v&&previous===true))?write(v):true;
    if(persist&&!v){try{denyBus?.postMessage('deny');}catch{}}
    denialNotSaved=!v&&!saved;
    // A failed grant must not even update Google consent to granted.
    if(v&&deniedNow()){state=false;window['ga-disable-'+GA]=true;gtag('consent','update',settings(false));clearAttribution();if(panel)panel.hidden=false;paint();return;}
    window['ga-disable-'+GA]=!v;
    if(v!==previous)gtag('consent','update',settings(v));
    if(!v)clearAttribution();
    if(v){if(previous!==true)beginAttribution(saved);start();if(!pageSent){pageSent=true;push('page_view',{project:contextProject,placement:'page'});}}
    // Revocation disables future collection. No replay of clicks made while denied.
    // Existing loaded external libraries cannot be unloaded: force fresh page only after
    // production revocation. No reload in DEV; tests exercise the gate without external traffic.
    if(previous===true&&!v&&PROD&&saved){location.reload();return;}
    if(panel)panel.hidden=!denialNotSaved;
    paint();
  }
  function paint(){
    if(!prefButton)return;
    const en=document.documentElement.lang.toLowerCase().startsWith('en');
    const t=en?['Privacy & analytics','Optional analytics','Would you like to allow usage measurement of pages and contact-link clicks? No contact message is collected by this feature. Advertising remains disabled. You may decline or change your choice anytime.','Allow analytics','Decline analytics']:['Privacidad y analítica','Analítica opcional','¿Permites medir el uso de páginas y clics de contacto? Esta función no registra el contenido de tus mensajes. La publicidad permanece desactivada. Puedes rechazar o cambiar tu decisión en cualquier momento.','Permitir analítica','Rechazar analítica'];
    [prefButton.textContent,title.textContent,desc.textContent,allow.textContent,deny.textContent]=t;
    if(denialNotSaved)desc.textContent+=en?' Analytics has stopped on this page. Your browser prevented saving this preference; check its storage settings before navigating.':'La analítica se detuvo en esta página. El navegador impidió guardar la preferencia; revisa el almacenamiento antes de navegar.';
    prefButton.setAttribute('aria-expanded',String(!panel.hidden));
  }
  function mount(){
    const root=document.createElement('div');root.id='mx-consent';root.className='mx-consent';
    root.innerHTML='<button type="button" id="mx-consent-settings" aria-controls="mx-consent-panel" aria-expanded="false"></button><section id="mx-consent-panel" role="region" aria-labelledby="mx-consent-title" hidden><h2 id="mx-consent-title"></h2><p id="mx-consent-desc"></p><div class="mx-consent-actions"><button type="button" id="mx-consent-allow"></button><button type="button" id="mx-consent-deny"></button></div></section>';
    document.body.appendChild(root);
    [prefButton,panel,title,desc,allow,deny]=['settings','panel','title','desc','allow','deny'].map(x=>document.getElementById('mx-consent-'+x));
    prefButton.addEventListener('click',()=>{panel.hidden=!panel.hidden;paint();if(!panel.hidden)title.focus?.();});
    allow.addEventListener('click',()=>{choice(true);prefButton.focus();});
    deny.addEventListener('click',()=>{choice(false);prefButton.focus();});
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){panel.hidden=true;paint();prefButton.focus();}});
    const saved=read();if(saved!==null)choice(saved,false);else panel.hidden=false;
    paint();new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
  function classify(e){
    if(!e.isTrusted||e.button!==0)return;
    const el=e.target instanceof Element?e.target.closest('a[href]'):null;if(!el)return;
    const href=el.getAttribute('href')||'';
    let kind=null;
    try{const u=new URL(href,location.href);if(u.protocol==='https:'&&['wa.me','api.whatsapp.com'].includes(u.hostname)&&!u.username&&!u.password)kind='whatsapp_click';else if(u.protocol==='tel:')kind='phone_click';else if(u.protocol==='mailto:')kind='email_click';else if(u.origin===location.origin&&u.pathname.toLowerCase().endsWith('.pdf'))kind='download_pdf';}catch{}
    if(!kind)return;
    const placement=el.id==='private-whatsapp'?'concierge':el.classList.contains('whatsapp-float')?'floating':el.closest('footer')?'footer':'content';
    const project=placement==='concierge'?(el.dataset.metricProject||document.getElementById('proyecto')?.value):(placement==='floating'?contextProject:(el.dataset.project||contextProject));
    push(kind,{project,placement});
  }
  document.addEventListener('click',carryClick);
  document.addEventListener('click',classify);
  window.addEventListener('focus',()=>{if(state===true)enforceDenial();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state===true)enforceDenial();});
  window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){const saved=read();if(saved!==true){choice(false,false);}else choice(true,false);}});
  // No public generic event function: accept only sanitized allowed event names.
  window.MXAnalytics=Object.freeze({track(name,p){if(name==='lead_submit_attempt')return push(name,p);return false;},status(){return {consent:state,mode:PROD?'production':'dev',transport:PROD?'GTM after consent':'local only'};}});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
