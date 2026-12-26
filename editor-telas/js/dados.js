/* =====================================================================
   DADOS FIXOS: dispositivos, fontes, ícones, componentes, formas
   ===================================================================== */
const DEVICES = [
  ['Android 360×800',360,800],['iPhone 390×844',390,844],['iPhone Pro Max 430×932',430,932],
  ['Tablet 768×1024',768,1024],['iPad Pro 1024×1366',1024,1366],
  ['Desktop 1280×800',1280,800],['Desktop 1440×900',1440,900],['Full HD 1920×1080',1920,1080]];

// Fontes do Google por categoria: nome -> pesos ('' = só o peso normal)
const FONT_GROUPS = {
  'Sem serifa': {'Inter':'wght@100..900','Roboto':'wght@300;400;500;700;900','Open Sans':'wght@300..800','Lato':'wght@300;400;700;900',
    'Poppins':'wght@300;400;500;600;700;800;900','Montserrat':'wght@100..900','Nunito':'wght@200..1000','Raleway':'wght@100..900',
    'Work Sans':'wght@100..900','DM Sans':'wght@400;500;700','Manrope':'wght@200..800','Outfit':'wght@100..900','Space Grotesk':'wght@300..700',
    'Plus Jakarta Sans':'wght@200..800','Rubik':'wght@300..900','Karla':'wght@200..800','Mulish':'wght@200..1000','Quicksand':'wght@300..700',
    'Figtree':'wght@300..900','Inter Tight':'wght@100..900','Sora':'wght@100..800','Lexend':'wght@100..900','Urbanist':'wght@100..900','Archivo':'wght@100..900',
    'Noto Sans':'wght@100..900','Source Sans 3':'wght@200..900','PT Sans':'wght@400;700','Ubuntu':'wght@300;400;500;700','Barlow':'wght@300;400;500;600;700;800',
    'Josefin Sans':'wght@100..700','Titillium Web':'wght@300;400;600;700','Libre Franklin':'wght@100..900','Cabin':'wght@400..700','Roboto Condensed':'wght@300..700','Exo 2':'wght@100..900'},
  'Com serifa': {'Playfair Display':'wght@400..900','Lora':'wght@400..700','Merriweather':'wght@300;400;700;900','Libre Baskerville':'wght@400;700',
    'Cormorant Garamond':'wght@300;400;500;600;700','EB Garamond':'wght@400..800','DM Serif Display':'','Crimson Text':'wght@400;600;700',
    'Fraunces':'wght@100..900','Abril Fatface':'','Roboto Slab':'wght@100..900','Noto Serif':'wght@100..900','Bitter':'wght@100..900',
    'Spectral':'wght@300;400;500;600;700','Cinzel':'wght@400..900','Prata':''},
  'Display': {'Bebas Neue':'','Anton':'','Oswald':'wght@200..700','Righteous':'','Bungee':'','Lobster':'','Alfa Slab One':'',
    'Fredoka':'wght@300..700','Baloo 2':'wght@400..800','Titan One':'','Bowlby One':'','Monoton':'','Press Start 2P':'',
    'Rubik Mono One':'','UnifrakturMaguntia':'','Comfortaa':'wght@300..700'},
  'Manuscrita': {'Pacifico':'','Caveat':'wght@400..700','Dancing Script':'wght@400..700','Great Vibes':'','Satisfy':'','Sacramento':'',
    'Shadows Into Light':'','Indie Flower':'','Permanent Marker':'','Amatic SC':'wght@400;700','Kalam':'wght@300;400;700','Patrick Hand':''},
  'Monoespaçada': {'JetBrains Mono':'wght@100..800','Fira Code':'wght@300..700','Space Mono':'wght@400;700','IBM Plex Mono':'wght@300;400;500;600;700',
    'Source Code Pro':'wght@200..900','Roboto Mono':'wght@100..700'},
};
const FONTS = Object.assign({}, ...Object.values(FONT_GROUPS));
// Fontes do sistema (Windows/Mac): não vêm do Google. Cada uma leva uma pilha de alternativas parecidas
// para quem abrir o HTML num computador que não tem a fonte (ex.: Calibri -> Carlito no Linux).
const SISTEMA_FONTES = {
  'Arial':"Helvetica, 'Liberation Sans', sans-serif", 'Calibri':"Carlito, 'Segoe UI', sans-serif", 'Helvetica':"'Helvetica Neue', Arial, sans-serif",
  'Segoe UI':"system-ui, -apple-system, sans-serif", 'Verdana':"Geneva, 'DejaVu Sans', sans-serif", 'Tahoma':"Verdana, Geneva, sans-serif",
  'Trebuchet MS':"'Lucida Grande', 'Lucida Sans', sans-serif", 'Century Gothic':"'URW Gothic', 'Apple Gothic', 'Questrial', sans-serif",
  'Gill Sans':"'Gill Sans MT', Calibri, sans-serif", 'Franklin Gothic Medium':"'Arial Narrow', Arial, sans-serif", 'Candara':"Calibri, sans-serif", 'Corbel':"Calibri, sans-serif",
  'Arial Black':"'Arial Bold', Gadget, sans-serif", 'Impact':"Haettenschweiler, 'Arial Narrow Bold', sans-serif",
  'Times New Roman':"Times, 'Liberation Serif', serif", 'Georgia':"'Times New Roman', serif", 'Cambria':"Caladea, Georgia, serif",
  'Garamond':"'EB Garamond', 'Garamond Premier Pro', serif", 'Palatino Linotype':"Palatino, 'Book Antiqua', serif", 'Book Antiqua':"Palatino, serif",
  'Baskerville':"'Baskerville Old Face', 'Libre Baskerville', serif", 'Didot':"'Bodoni MT', 'Bodoni 72', serif",
  'Courier New':"Courier, 'Liberation Mono', monospace", 'Consolas':"Menlo, Monaco, 'Courier New', monospace", 'Lucida Console':"Monaco, monospace",
  'Comic Sans MS':"'Comic Neue', 'Chalkboard SE', cursive", 'Brush Script MT':"'Brush Script Std', cursive", 'Segoe Script':"'Brush Script MT', cursive",
};
// font-family de um texto: fonte escolhida + alternativas (aspas simples: o valor vai dentro de style="")
const pilhaFonte = f => `'${f}', ${SISTEMA_FONTES[f] || 'sans-serif'}`;
const fontURL = list => 'https://fonts.googleapis.com/css2?' +
  list.map(f => 'family=' + f.replace(/ /g,'+') + (FONTS[f] ? ':' + FONTS[f] : '')).join('&') + '&display=swap';

// Ícones (traços do Lucide, licença ISC), viewBox 24×24
const ICONS = {
  home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  star:'<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  menu:'<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',
  'arrow-left':'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'arrow-right':'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'chevron-up':'<path d="m18 15-6-6-6 6"/>',
  'chevron-down':'<path d="m6 9 6 6 6-6"/>',
  'chevron-right':'<path d="m9 18 6-6-6-6"/>',
  mail:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  unlock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  eye:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off':'<path d="m2 2 20 20"/><path d="M6.7 6.7C3.6 8.6 2 12 2 12s3 7 10 7c2 0 3.8-.6 5.3-1.5"/><path d="M10 5.1c.6-.1 1.3-.1 2-.1 7 0 10 7 10 7s-.6 1.4-1.8 2.9"/>',
  cart:'<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  calendar:'<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  message:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  image:'<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  zap:'<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  'map-pin':'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  trash:'<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  play:'<polygon points="6 3 20 12 6 21 6 3"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
};
const svgIcon = (name, cls='ico') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||''}</svg>`;

// Propriedades padrão de qualquer elemento
const BASE = {
  fill:{type:'none',c1:'#5c0f2e',c2:'#ff4f9a',angle:135}, color:'#111827',
  radius:0, borderW:0, borderS:'solid', borderC:'#d1d5db',
  shadow:{on:false,inset:false,x:0,y:8,blur:24,spread:0,c:'#000000',a:0.18,soft:4},
  opacity:1, glass:0, rot:0, pad:0, link:'',
  blur:0, brightness:100, contrast:100, saturate:100, hue:0, grayscale:0, blend:'normal',
  anim:{type:'none', dur:.8, delay:0, loop:false}
};
// Propriedades extras para elementos com texto
const TEXT = {text:'Texto', font:'Inter', size:16, weight:400, align:'left', valign:'center', lh:1.4, ls:0, italic:false, upper:false, underline:false};

const solid = c => ({type:'solid', c1:c});
const grad = (c1,c2,angle=135) => ({type:'linear', c1, c2, angle});

// Componentes da paleta. kind define como o conteúdo é renderizado; tag é a tag HTML no export.
const COMPS = {
  'Texto':[
    {id:'h1',label:'Título',kind:'text',tag:'h1',w:300,h:44,p:{text:'Título principal',size:32,weight:800,lh:1.2}},
    {id:'h2',label:'Subtítulo',kind:'text',tag:'h2',w:280,h:32,p:{text:'Subtítulo',size:22,weight:700,lh:1.3}},
    {id:'p',label:'Parágrafo',kind:'text',tag:'p',w:300,h:68,p:{text:'Um parágrafo de texto. Dê dois cliques para editar.',size:15,color:'#4b5563',lh:1.5,valign:'start'}},
    {id:'label',label:'Rótulo',kind:'text',tag:'span',w:140,h:20,p:{text:'Rótulo',size:12,weight:600,ls:1,upper:true,color:'#6b7280'}},
    {id:'link',label:'Link',kind:'text',tag:'a',w:160,h:22,p:{text:'Saiba mais →',color:'#5c0f2e',weight:600}},
    {id:'quote',label:'Citação',kind:'text',tag:'blockquote',w:300,h:70,p:{text:'“Uma frase marcante que vale destacar.”',size:17,italic:true,color:'#374151',borderW:0,pad:12,fill:solid('#f3f4f6'),radius:10}},
  ],
  'Botões':[
    {id:'btn',label:'Primário',kind:'text',tag:'button',w:200,h:48,p:{text:'Continuar',fill:grad('#5c0f2e','#8a1f4f'),color:'#ffffff',radius:12,weight:600,align:'center',shadow:{on:true,y:8,blur:20,c:'#5c0f2e',a:.35}}},
    {id:'btn2',label:'Secundário',kind:'text',tag:'button',w:200,h:48,p:{text:'Cancelar',fill:solid('#eef2ff'),color:'#4338ca',radius:12,weight:600,align:'center'}},
    {id:'btn3',label:'Contorno',kind:'text',tag:'button',w:200,h:48,p:{text:'Saiba mais',borderW:2,borderC:'#5c0f2e',color:'#5c0f2e',radius:12,weight:600,align:'center'}},
    {id:'btn4',label:'Só texto',kind:'text',tag:'button',w:140,h:40,p:{text:'Pular',color:'#5c0f2e',weight:600,align:'center'}},
    {id:'fab',label:'Flutuante (FAB)',kind:'text',tag:'button',w:56,h:56,p:{text:'+',size:28,fill:solid('#5c0f2e'),color:'#ffffff',radius:999,align:'center',shadow:{on:true,y:10,blur:24,a:.3}}},
    {id:'pill',label:'Pílula',kind:'text',tag:'button',w:150,h:40,p:{text:'Seguir',fill:solid('#111827'),color:'#ffffff',radius:999,weight:600,size:14,align:'center'}},
  ],
  'Formulário':[
    {id:'input',label:'Campo de texto',kind:'input',tag:'div',w:300,h:52,p:{text:'E-mail',fill:solid('#ffffff'),borderW:1,borderC:'#e5e7eb',radius:12,pad:16,color:'#9ca3af'}},
    {id:'pass',label:'Senha',kind:'input',tag:'div',w:300,h:52,p:{text:'Senha',password:true,fill:solid('#ffffff'),borderW:1,borderC:'#e5e7eb',radius:12,pad:16,color:'#9ca3af'}},
    {id:'search',label:'Busca',kind:'input',tag:'div',w:300,h:44,p:{text:'Buscar…',fill:solid('#f3f4f6'),radius:999,pad:18,color:'#6b7280'}},
    {id:'check',label:'Checkbox',kind:'text',tag:'label',w:220,h:24,p:{text:'☑  Lembrar de mim',size:14,color:'#374151'}},
  ],
  'Mídia':[
    {id:'img',label:'Imagem',kind:'image',tag:'div',w:300,h:180,p:{fill:solid('#e5e7eb'),radius:14,src:'',fit:'cover'}},
    {id:'avatar',label:'Avatar',kind:'image',tag:'div',w:64,h:64,p:{fill:solid('#c7d2fe'),radius:999,src:'',fit:'cover'}},
  ],
  'Layout':[
    {id:'box',label:'Caixa',kind:'box',tag:'div',w:200,h:120,p:{fill:solid('#f3f4f6'),radius:12}},
    {id:'card',label:'Card',kind:'box',tag:'div',w:300,h:160,p:{fill:solid('#ffffff'),radius:18,shadow:{on:true,y:10,blur:30,a:.1}}},
    {id:'glass',label:'Vidro',kind:'box',tag:'div',w:280,h:160,p:{fill:solid('#ffffff'),opacity:.55,glass:16,radius:20,borderW:1,borderC:'#ffffff'}},
    {id:'divider',label:'Divisor',kind:'box',tag:'hr',w:300,h:1,p:{fill:solid('#e5e7eb')}},
    {id:'section',label:'Seção (largura total)',kind:'box',tag:'section',w:300,h:240,full:true,p:{fill:solid('#f8fafc')}},
  ],
  'Navegação':[
    {id:'appbar',label:'Barra superior',kind:'text',tag:'header',w:300,h:60,full:true,top:true,p:{text:'Título',fill:solid('#5c0f2e'),color:'#ffffff',size:18,weight:600,pad:20}},
    {id:'tabbar',label:'Barra inferior',kind:'box',tag:'nav',w:300,h:68,full:true,bottom:true,p:{fill:solid('#ffffff'),shadow:{on:true,y:-4,blur:20,a:.08}}},
    {id:'navbar',label:'Navbar de site',kind:'text',tag:'nav',w:300,h:72,full:true,top:true,p:{text:'Marca',fill:solid('#ffffff'),size:20,weight:800,pad:40,shadow:{on:true,y:1,blur:0,a:.08}}},
  ],
  'Dados e feedback':[
    {id:'badge',label:'Badge',kind:'text',tag:'span',w:70,h:24,p:{text:'Novo',fill:solid('#dcfce7'),color:'#166534',size:12,weight:700,radius:999,align:'center'}},
    {id:'chip',label:'Chip',kind:'text',tag:'span',w:100,h:32,p:{text:'Categoria',borderW:1,borderC:'#d1d5db',color:'#374151',size:13,radius:999,align:'center'}},
    {id:'progress',label:'Progresso',kind:'progress',tag:'div',w:300,h:10,p:{fill:solid('#e5e7eb'),color:'#5c0f2e',radius:999,value:60}},
    {id:'item',label:'Item de lista',kind:'text',tag:'li',w:300,h:56,p:{text:'Item da lista',size:15,pad:16,fill:solid('#ffffff'),borderW:0,shadow:{on:true,y:1,blur:0,a:.08}}},
    {id:'alert',label:'Alerta',kind:'text',tag:'div',w:300,h:56,p:{text:'Atenção: confira seus dados.',fill:solid('#fef3c7'),color:'#92400e',size:14,radius:12,pad:16,borderW:1,borderC:'#fde68a'}},
    {id:'toast',label:'Toast',kind:'text',tag:'div',w:280,h:48,p:{text:'Salvo com sucesso',fill:solid('#111827'),color:'#ffffff',size:14,radius:12,pad:16,shadow:{on:true,y:10,blur:30,a:.3}}},
  ],
};
const COMP_INDEX = {}; Object.values(COMPS).flat().forEach(c => COMP_INDEX[c.id] = c);

const SHAPES = {rect:'Retângulo',rounded:'Arredondado',ellipse:'Círculo/Elipse',triangle:'Triângulo',diamond:'Losango',
  hexagon:'Hexágono',polygon:'Polígono',star:'Estrela',arrow:'Seta',chevron:'Chevron',blob:'Blob',line:'Linha'};

const GRADS = [['#5c0f2e','#ff4f9a'],['#06b6d4','#3b82f6'],['#f97316','#facc15'],['#10b981','#3b82f6'],['#8a1f4f','#06b6d4'],
  ['#f43f5e','#f59e0b'],['#0f172a','#334155'],['#a855f7','#ff4f9a'],['#22c55e','#a3e635'],['#e0e7ff','#fce7f3'],['#1e3a8a','#9333ea'],['#fde68a','#fb7185']];
