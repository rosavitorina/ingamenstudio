/* =====================================================================
   INÍCIO
   ===================================================================== */
(async function init(){
  Object.values(FONT_GROUPS).forEach(g => addFontLink(fontURL(Object.keys(g))));   // 5 pedidos (um por grupo) em vez de um por fonte
  const saved = await carregarSalvo();   // js/projeto.js (projeto grande vem do IndexedDB)
  if (validProject(saved)) project = normalizarProjeto(saved);
  else { project = {name:'Meu protótipo', screens:[]}; const s = tplLogin(); project.screens.unshift(s); }
  cur = project.screens[0].id;
  buildPalette(); ensureFonts(); commit(); render();
  requestAnimationFrame(() => { fitZoom(); document.body.dataset.pronto = '1'; });   // pronto: projeto carregado e zoom ajustado
})();
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('../sw.js').catch(() => {});
