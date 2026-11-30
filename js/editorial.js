/** Capítulos editoriais: ajuste tipográfico e tradução; movimento em motion.js. */
(()=>{
 'use strict';
 const chapters=[...document.querySelectorAll('[data-editorial-chapter]')];
 if(!chapters.length)return;
 const getLanguage=()=>document.documentElement.lang.toLowerCase().startsWith('en')?'en':'pt';
 const words=chapters.map(c=>c.querySelector('.editorial-word')).filter(Boolean);

 function fitWords(){
   // Layout medido somente ao carregar, redimensionar ou trocar idioma/fontes.
   for(const word of words){
     word.style.fontSize='';
     const parent=word.closest('.editorial-opening');
     if(!parent)continue;
     const available=Math.max(1,parent.clientWidth-8);
     const width=word.getBoundingClientRect().width;
     if(width>available){
       const size=parseFloat(getComputedStyle(word).fontSize);
       word.style.fontSize=Math.floor(size*(available/width)*.995*100)/100+'px';
     }
   }
 }
 let fitQueued=false;
 const queueFit=()=>{if(fitQueued)return;fitQueued=true;requestAnimationFrame(()=>{fitQueued=false;fitWords();window.GV?.invalidate()})};

 function updateLanguage(){
   const lang=getLanguage();
   for(const word of words)word.textContent=word.dataset[lang==='en'?'wordEn':'wordPt']||word.textContent;
   document.querySelectorAll('[data-editorial-pt]').forEach(node=>{
     node.textContent=node.dataset[lang==='en'?'editorialEn':'editorialPt'];
   });
   // Mantém os rótulos de índice exatos, trocando apenas o delimitador / → -.
   document.querySelectorAll('.editorial-index span').forEach(node=>{
     node.textContent=node.textContent.replace(/\s*\/\s*/, ' - ');
   });
   queueFit();
 }

 document.addEventListener('gv:language',updateLanguage);
 window.addEventListener('resize',queueFit,{passive:true});
 window.addEventListener('load',queueFit,{once:true});
 document.fonts?.ready.then(queueFit);
 updateLanguage();fitWords();
})();
