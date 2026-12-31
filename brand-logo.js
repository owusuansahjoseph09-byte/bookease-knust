(function(){
  function enhance(root){if(root.nodeType===1&&root.matches('.brand')&&!root.dataset.logoMotionReady)wrap(root);if(root.querySelectorAll)root.querySelectorAll('.brand:not([data-logo-motion-ready])').forEach(wrap)}
  function wrap(logo){if(logo.dataset.logoMotionReady)return;const enter=document.createElement('span'),pulse=document.createElement('span');enter.className='brand-motion-enter';pulse.className='brand-motion-pulse';while(logo.firstChild)pulse.appendChild(logo.firstChild);enter.appendChild(pulse);logo.appendChild(enter);logo.dataset.logoMotionReady='true'}
  function start(){enhance(document);const app=document.querySelector('#app');if(app)new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(enhance))).observe(app,{childList:true,subtree:true})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start()
})();