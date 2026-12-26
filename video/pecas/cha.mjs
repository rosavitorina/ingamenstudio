// A casa de chá de exemplo (vídeos Editar e Exportar): duas telas montadas com as peças do próprio Studio.
export const montarCha = (f, pronta = false) => f.evaluate(pronta => {
  const S = newScreen('Casa Sakura', 1200, 720), R2 = newScreen('Reserva', 1200, 720);
  S.fill = solid('#fff6ee'); R2.fill = solid('#fff6ee');
  const fonte = pronta ? 'Abril Fatface' : 'Inter';
  S.els = [
    mkEl('shape:blob', { name: 'Forma', x: 680, y: 130, w: 460, h: 460 }, { blob: '58% 42% 46% 54% / 52% 44% 56% 48%', fill: pronta ? { type: 'mesh', c1: '#ff8fb3', c2: '#ffd27a', c3: '#d8343f', c4: '#ffe3ef' } : { type: 'solid', c1: '#d9cfc8' } }),
    mkEl('icon:coffee', { name: 'Xícara', x: 805, y: 245, w: 210, h: 210 }, { color: '#ffffff', sw: 1.5 }),
    mkEl('c:h2', { name: 'Marca', x: 80, y: 50, w: 300, h: 36 }, { text: 'Casa Sakura', size: 26, color: '#741b2f' }),
    mkEl('c:h1', { name: 'Título', x: 80, y: 190, w: 600, h: 190 }, { text: 'Chá da tarde, todo dia.', size: 84, lh: 1.08, color: '#2a0a12', valign: 'start', font: fonte }),
    mkEl('c:p', { name: 'Texto', x: 80, y: 410, w: 470, h: 64 }, { text: 'Bolos do dia, chás do mundo e uma mesa perto da janela.', size: 22, color: '#5b3a48' }),
    mkEl('c:btn', { name: 'Botão', x: pronta ? 80 : 250, y: pronta ? 510 : 570, w: 250, h: 64 }, { text: 'Reservar mesa', size: 20, fill: { type: 'solid', c1: '#d8343f' }, link: R2.id }),
  ];
  R2.els = [
    mkEl('icon:check', { name: 'Certo', x: 535, y: 130, w: 130, h: 130 }, { color: '#d8343f', sw: 2 }),
    mkEl('c:h1', { name: 'Título', x: 150, y: 290, w: 900, h: 100 }, { text: 'Mesa reservada!', size: 84, lh: 1.08, color: '#2a0a12', align: 'center', font: 'Abril Fatface' }),
    mkEl('c:p', { name: 'Texto', x: 300, y: 410, w: 600, h: 40 }, { text: 'Até logo, na Casa Sakura.', size: 24, color: '#5b3a48', align: 'center' }),
  ];
  project.name = 'Casa Sakura'; project.screens = [S, R2]; go(S.id); sel = []; ensureFonts(); commit();
  setZoom(.82); vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; vp.scrollTop = (vp.scrollHeight - vp.clientHeight) / 2; render();
  return Object.fromEntries(S.els.map(e => [e.name, e.id]));
}, pronta);
