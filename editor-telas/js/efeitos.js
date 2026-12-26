/* =====================================================================
   EFEITOS: sombra, opacidade, vidro, filtros, mistura, máscara, rotação e animação
   Cada função devolve declarações CSS; elDecl() as junta ao resto do visual.
   ===================================================================== */
const BLENDS = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'];

/* Sombra em camadas: uma camada só (soft 1) é a sombra "dura" do CSS, que corta de uma vez. Com mais camadas,
   cada uma tem o dobro do deslocamento e do desfoque da anterior (até o valor escolhido): perto do elemento a
   sombra é mais firme e vai sumindo aos poucos, sem o degrau. */
function sombraCSS(s){
  const n = Math.max(1, Math.min(6, Math.round(s.soft || 1))), ins = s.inset ? 'inset ' : '';
  if (n === 1) return `${ins}${s.x}px ${s.y}px ${s.blur}px ${s.spread}px ${hexA(s.c, s.a)}`;
  const a = R(Math.min(1, s.a * 1.3 / n));   // a opacidade se divide entre as camadas
  return Array.from({length: n}, (_, i) => {
    const t = 2 ** i / 2 ** (n - 1);
    return `${ins}${R(s.x * t)}px ${R(s.y * t)}px ${R(s.blur * t)}px ${R(s.spread * t)}px ${hexA(s.c, a)}`;
  }).join(', ');
}
function efeitosDecl(p){
  const d = [];
  if (p.shadow.on) d.push(`box-shadow: ${sombraCSS(p.shadow)}`);
  if (p.opacity < 1) d.push(`opacity: ${p.opacity}`);
  if (p.glass) d.push(`backdrop-filter: blur(${p.glass}px)`, `-webkit-backdrop-filter: blur(${p.glass}px)`);
  const f = [];
  if (p.blur) f.push(`blur(${p.blur}px)`);
  for (const [k, fn] of [['brightness', 'brightness'], ['contrast', 'contrast'], ['saturate', 'saturate']]) if ((p[k] ?? 100) !== 100) f.push(`${fn}(${R(p[k] / 100)})`);
  if (p.hue) f.push(`hue-rotate(${p.hue}deg)`);
  if (p.grayscale) f.push(`grayscale(${R(p.grayscale / 100)})`);
  if (f.length) d.push(`filter: ${f.join(' ')}`);
  if (p.blend && p.blend !== 'normal') d.push(`mix-blend-mode: ${p.blend}`);
  return d;
}
function transformDecl(p){
  const d = [];
  if (p.mask) d.push(`-webkit-mask: ${p.mask}`, `mask: ${p.mask}`);
  d.push(...cutDecl(p));   // recortes (js/recorte.js)
  const t = [];
  if (p.rot) t.push(`rotate(${p.rot}deg)`);
  if (p.flipX || p.flipY) t.push(`scale(${p.flipX ? -1 : 1}, ${p.flipY ? -1 : 1})`);   // espelhar (js/mesclar.js)
  if (t.length) d.push(`transform: ${t.join(' ')}`);
  return d;
}

/* Animações: só entram no HTML exportado (no canvas o elemento fica parado para editar).
   Usam as propriedades individuais translate/scale/rotate, que não brigam com a rotação do elemento. */
const ANIMS = {
  'fade-in':     'from{opacity:0}to{opacity:1}',
  'slide-up':    'from{opacity:0;translate:0 40px}to{opacity:1;translate:0 0}',
  'slide-down':  'from{opacity:0;translate:0 -40px}to{opacity:1;translate:0 0}',
  'slide-left':  'from{opacity:0;translate:40px 0}to{opacity:1;translate:0 0}',
  'slide-right': 'from{opacity:0;translate:-40px 0}to{opacity:1;translate:0 0}',
  'zoom-in':     'from{opacity:0;scale:.7}to{opacity:1;scale:1}',
  'pulse':       '0%,100%{scale:1}50%{scale:1.08}',
  'float':       '0%,100%{translate:0 0}50%{translate:0 -12px}',
  'spin':        'from{rotate:0deg}to{rotate:360deg}',
  'blink':       '0%,100%{opacity:1}50%{opacity:.25}',
};
const ANIM_LABELS = {'fade-in':'Aparecer','slide-up':'Subir','slide-down':'Descer','slide-left':'Entrar da direita','slide-right':'Entrar da esquerda','zoom-in':'Ampliar','pulse':'Pulsar','float':'Flutuar','spin':'Girar','blink':'Piscar'};
function animDecl(p){
  const a = p.anim; if (!a || !ANIMS[a.type]) return [];
  const ease = a.type === 'spin' ? 'linear' : 'ease-out';
  return [`animation: anim-${a.type} ${a.dur ?? .8}s ${ease} ${a.delay ?? 0}s ${a.loop ? 'infinite' : 'both'}`];
}
const animKeyframes = types => [...types].map(t => `@keyframes anim-${t} { ${ANIMS[t]} }\n`).join('');
