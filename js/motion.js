/** Arquivo Vivo — coreografia contínua e reversível.
 * O motor GV mede a geometria fora da rotina de pintura. Todas as animações
 * usam o mesmo relógio, progresso de rolagem e interpolação dependente do tempo.
 */
(() => {
  'use strict';
  const d = document, w = window, body = d.body, root = d.documentElement, GV = w.GV;
  if (!GV) { root.classList.remove('gv-pre'); return; }
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = p => 1 - Math.pow(1 - p, 3);
  const lerp = (a,b,p) => a+(b-a)*p;
  const smooth = (current,target,dt,tau) => Math.abs(current-target)<.001 ? target : current+(target-current)*(1-Math.exp(-dt/tau));
  const px = x => x.toFixed(2)+'px';
  const frame = $('#motion-gallery-frame'), stage = $('#motion-gallery'), track = $('#gallery-track');
  const fraction = $('#gallery-fraction'), meter = $('#gallery-meter-progress');
  const panels = $$('.gallery-panel').map(el => ({el,media:el.querySelector('.gallery-media'),copy:el.querySelector('.gallery-copy-bottom'),ghost:el.querySelector('.gallery-initial'),last:null}));
  const hero = $('.hero'), heroTitle = $('.hero h1'), heroField = $('.hero-mark-field');
  const outro = $('.outro'), outroArt = $('.outro-graphic');
  const headingSelector = '#statement-heading, #method-heading, #works-heading, #outro-heading, .statement-philosophy blockquote';
  const blockSelector = '.editorial-index, .editorial-metadata, .editorial-deck, .about-unified-copy, .statement-philosophy .philosophy-kicker, .statement-philosophy p, .method-steps details, .project-scope, .work-dossier, .outro-meta, .outro-center > p';
  const headings = $$(headingSelector).map(el=>({el,source:null,lines:[],width:0}));
  const blocks = $$(blockSelector).map(el=>({el,top:0,height:0,p:null,painted:null,warm:false}));
  const words = $$('.editorial-word').map(el=>({el,top:0,height:0,p:null,painted:null}));
  let rebuild = true, lastWidth = 0, lastTime = 0, lastGallery = null, lastFocused = -1, lastHero = -1, lastOutro = -1, lastHeader = null;
  let geo = {vh:1,limit:0,galleryTop:0,travel:0,sticky:0,heroTop:0,heroH:1,outroTop:0,outroH:1};

  // Detecta as linhas tipográficas reais com Range, sem duplicar o texto nem
  // importar fontes, imagens ou layout do projeto de referência. O i18n pode
  // substituir o conteúdo normalmente; o próximo measure recompõe as máscaras.
  function splitHeading(h) {
    const el = h.el;
    const source = el.textContent;
    // Reaproveita o texto original quando o próprio mecanismo inseriu as linhas.
    const original = h.lines.length && el.querySelector('.gv-reveal-line') ? h.source : source;
    el.textContent = original;
    h.source = original;
    const node = el.firstChild;
    const groups = [];
    if (node && node.nodeType === 3 && original.trim()) {
      const range = d.createRange();
      for (const word of original.matchAll(/\S+\s*/gu)) {
        range.setStart(node,word.index); range.setEnd(node,word.index+word[0].trimEnd().length);
        const rect = range.getBoundingClientRect();
        const last = groups[groups.length-1];
        if (last && Math.abs(last.top-rect.top)<2) last.text += word[0];
        else groups.push({top:rect.top,text:word[0]});
      }
    }
    if (!groups.length) groups.push({text:original});
    const fragment = d.createDocumentFragment();
    h.lines = groups.map(g=>{
      const mask = d.createElement('span'), inner = d.createElement('span');
      mask.className='gv-reveal-line'; inner.className='gv-reveal-line-inner';
      inner.textContent=g.text;
      mask.append(inner); fragment.append(mask);
      return {el:inner,mask,top:0,height:0,p:null,painted:null,warm:false};
    });
    el.replaceChildren(fragment);
  }
  function configureGallery() {
    if (!frame || !stage || !track) return;
    body.classList.add('motion-gallery-ready');
    const travel=Math.max(0,track.scrollWidth-stage.clientWidth);
    const height=Math.ceil(stage.offsetHeight+travel);
    if(frame.style.height!==height+'px')frame.style.height=height+'px';
    if(geo.travel!==travel)lastGallery=null;
    geo.travel=travel;
    geo.sticky=parseFloat(getComputedStyle(stage).top)||0;
    geo.galleryTop=GV.docTop(frame);
  }
  function measure() {
    const width=root.clientWidth;
    if (rebuild || width!==lastWidth) {
      headings.forEach(splitHeading);
      lastWidth=width; rebuild=false;
    }
    configureGallery();
    geo.vh=w.innerHeight;
    geo.limit=Math.max(0,root.scrollHeight-root.clientHeight);
    if(hero){geo.heroTop=GV.docTop(hero);geo.heroH=Math.max(1,hero.offsetHeight);}
    if(outro){geo.outroTop=GV.docTop(outro);geo.outroH=Math.max(1,outro.offsetHeight);}
    for (const item of blocks) {item.top=GV.docTop(item.el);item.height=item.el.offsetHeight;}
    for (const h of headings) for (const item of h.lines) {item.top=GV.docTop(item.mask);item.height=item.mask.offsetHeight;}
    for (const item of words) {
      item.top=GV.docTop(item.el);item.height=item.el.offsetHeight;
    }
    // As mudanças de fonte/layout não reiniciam a animação nem escondem texto já lido.
  }
  function targetAt(item,y,from,to) {
    // Na última seção, o fim do documento também deve revelar todo o conteúdo.
    const end=Math.min(item.top-geo.vh*to,geo.limit);
    const start=Math.min(item.top-geo.vh*from,end-Math.max(1,geo.vh*(from-to)));
    return clamp((y-start)/Math.max(1,end-start));
  }
  function paintItem(item,target,dt,line=false) {
    if(item.p===null)item.p=target;
    else item.p=smooth(item.p,target,dt,105);
    const p=ease(item.p);
    const moving=item.p!==target;
    if (moving!==item.warm){item.warm=moving;item.el.classList.toggle('gv-scrub-warm',moving);}
    if (p===item.painted)return;
    item.painted=p;
    if(line){
      item.el.style.transform=p===1?'none':`translate3d(0,${((1-p)*112).toFixed(2)}%,0)`;
    }else{
      item.el.style.opacity=p===1?'':p.toFixed(3);
      item.el.style.translate=p===1?'none':`0 ${px(56*(1-p))}`;
    }
  }
  function drawReveals(y,dt) {
    const focus=d.activeElement;
    for(const item of blocks){
      const focused=focus && focus!==body && item.el.contains(focus);
      const target=focused?1:targetAt(item,y,.96,.67);
      if(focused)item.p=1;
      paintItem(item,target,dt);
    }
    for(const h of headings)for(const item of h.lines)paintItem(item,targetAt(item,y,.97,.65),dt,true);
    for(const item of words){
      const target=targetAt(item,y,.98,.60);
      item.p=item.p===null?target:smooth(item.p,target,dt,140);
      const drift=clamp((geo.vh-item.top+y)/(geo.vh+item.height));
      const p=ease(item.p), opacity=(.092*p).toFixed(4);
      const transform=`translate3d(-50%,${px(44*(1-p)+22-50*drift)},0)`;
      const key=opacity+transform;
      if(item.painted!==key){item.painted=key;item.el.style.opacity=opacity;item.el.style.transform=transform;}
    }
  }
  function drawGallery(y,dt) {
    if(!track||!geo.travel)return;
    const target=clamp((y+geo.sticky-geo.galleryTop)/geo.travel);
    // A trilha segue exatamente a posição de scroll (sem uma segunda inércia
    // disputando o sticky). A profundidade interna tem interpolação própria.
    if(target!==lastGallery){
      lastGallery=target;
      track.style.transform=`translate3d(${px(-geo.travel*target)},0,0)`;
      if(meter)meter.style.transform=`scaleX(${target.toFixed(4)})`;
      const focused=Math.round(target*(panels.length-1));
      if(focused!==lastFocused){
        lastFocused=focused;
        if(fraction)fraction.textContent=`${String(focused+1).padStart(2,'0')} / ${String(panels.length).padStart(2,'0')}`;
      }
    }
    const inside=y+geo.sticky>=geo.galleryTop-geo.vh && y+geo.sticky<=geo.galleryTop+geo.travel+geo.vh;
    for(let i=0;i<panels.length;i++){
      const fx=panels[i], local=Math.max(-1,Math.min(1,target*(panels.length-1)-i));
      const next=fx.last===null||!inside?local:smooth(fx.last,local,dt,65);
      // Só os painéis próximos são promovidos; o efeito existe em todos eles.
      const warm=inside && Math.abs(target*(panels.length-1)-i)<1.15;
      if(warm!==fx.warm){fx.warm=warm;fx.el.classList.toggle('gv-panel-warm',warm);}
      if(next===fx.last)continue;fx.last=next;
      if(fx.media)fx.media.style.translate=`${px(-next*38)} 0`;
      if(fx.copy)fx.copy.style.translate=`${px(next*16)} 0`;
      if(fx.ghost)fx.ghost.style.translate=`${px(next*70)} 0`;
    }
  }
  function render(t,y){
    const dt=lastTime?Math.min(64,Math.max(1,t-lastTime)):16.67;lastTime=t;
    drawGallery(y,dt);
    drawReveals(y,dt);
    const scrolled=y>26;
    if(scrolled!==lastHeader){lastHeader=scrolled;body.classList.toggle('scrolled',scrolled);}
    if(hero&&heroTitle){
      const p=clamp((y-geo.heroTop)/geo.heroH);
      if(p!==lastHero){lastHero=p;heroTitle.style.translate=`0 ${px(-43*p)}`;heroTitle.style.opacity=(1-.28*p).toFixed(3);if(heroField)heroField.style.translate=`0 ${px(34*p)}`;}
    }
    if(outro&&outroArt){
      const p=clamp((geo.vh-geo.outroTop+y)/(geo.vh+geo.outroH));
      if(p!==lastOutro){lastOutro=p;outroArt.style.transform=`translate3d(${px(lerp(-46,46,p))},${px(lerp(35,-35,p))},0)`;}
    }
  }
  // A abertura permanece uma sequência própria. Os demais efeitos são reversíveis.
  function intro(){root.classList.remove('gv-pre');body.classList.add('motion-intro-running');setTimeout(()=>body.classList.add('motion-intro-finished'),2200);}
  const fonts=d.fonts?.ready||Promise.resolve();
  Promise.race([fonts,new Promise(r=>setTimeout(r,1200))]).then(()=>requestAnimationFrame(intro));
  fonts.then(()=>{rebuild=true;GV.invalidate();});
  d.addEventListener('gv:language',()=>{rebuild=true;GV.invalidate();});
  w.addEventListener('pageshow',()=>{lastTime=0;GV.invalidate();});
  configureGallery();
  // Síncrono: define o primeiro estado antes de o visitante ver a página.
  measure();render(performance.now(),w.scrollY);
  GV.onMeasure(measure);GV.onFrame(render);
  // Decodifica uma prévia de cada vez, fora da animação de rolagem.
  const idle=w.requestIdleCallback|| (fn=>setTimeout(fn,150));
  const decode=imgs=>{const img=imgs.shift();if(!img)return;const next=()=>idle(()=>decode(imgs));if(img.decode)img.decode().catch(()=>{}).then(next);else next();};
  if(d.readyState==='complete')idle(()=>decode($$('.gallery-media img')));
  else w.addEventListener('load',()=>idle(()=>decode($$('.gallery-media img'))),{once:true});
})();
