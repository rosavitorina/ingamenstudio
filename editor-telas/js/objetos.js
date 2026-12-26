/* =====================================================================
   OBJETOS: desenhos prontos do Ozires para arrastar à tela (aba Formas → Objetos do Ozires).
   Entram como imagem SVG (cores fixas); a fonte editável é marca/montanha.svg.
   ===================================================================== */
const OBJETOS = {
  montanha: {nome: 'Montanha', w: 240, h: 116, svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"170 293 2020 975\"><path d=\"M880 645 905 610 962 565 1005 495 1030 440 1068 413 1115 352 1140 322 1195 293 1262 340 1290 380 1378 465 1400 512 1425 540 1455 598 1495 543 1535 522 1593 460 1630 465 1707 523 1773 637 1797 640 1845 712 1905 762 1970 840 2190 1000 1860 1123 1500 1000 900 1000z\" fill=\"#3b3a3c\" stroke=\"none\"/><path d=\"M1195 293 1262 340 1290 380 1378 465 1400 512 1455 598 1480 643 1522 770 1465 735 1395 668 1340 595 1270 515 1230 470 1210 420 1228 430 1238 440 1215 385 1195 330 1180 360 1160 420 1140 400 1135 340 1115 352 1140 322z\" fill=\"#f59e0b\" stroke=\"none\"/><path d=\"M1535 522 1593 460 1630 465 1707 523 1773 637 1740 640 1705 627 1675 640 1655 580 1645 520 1600 500z\" fill=\"#f59e0b\" stroke=\"none\"/><path d=\"M1797 640 1845 712 1905 762 1945 840 1900 785 1885 785 1820 760z\" fill=\"#f59e0b\" stroke=\"none\"/><path d=\"M1030 440 1068 413 1100 420 1130 462 1145 505 1160 525 1155 551 1128 515 1110 530 1100 545 1090 563 1085 520 1075 478 1080 460z\" fill=\"#f59e0b\" stroke=\"none\"/><path d=\"M880 645 868 637 910 580 1005 495 962 565 905 610z\" fill=\"#f59e0b\" stroke=\"none\"/><path d=\"M170 1127 243 1135 290 1125 333 1147 398 1127 441 1153 488 1138 545 1165 687 1127 977 1268 1202 1177 1238 1213 1295 1186 1461 1222 1630 1170 1765 1138 1860 1123 2190 1000 1970 840 1500 1000 1320 845 1275 850 1190 805 1065 815 985 715 985 650 920 680 880 645 868 637 830 660 807 665 755 603 650 706 626 706 525 818 458 834 375 932 323 1015 232 1073 218 1100 168 1127z\" fill=\"#1b1b1d\" stroke=\"none\"/><path d=\"M755 603 757 775 797 905 870 965 853 855 820 822 775 745 843 803 795 702 833 738 805 665 790 653 807 665 828 662 868 637z\" fill=\"#f59e0b\" stroke=\"none\"/><path d=\"M985 650 985 715 1065 815 1077 745 1125 887 1082 850 1110 905 1130 920 1132 975 1060 927 1075 875 1065 815z\" fill=\"#f59e0b\" stroke=\"none\"/><path d=\"M1255 868 1295 865 1320 845 1480 968 1388 910 1412 955 1316 868 1278 927z\" fill=\"#f59e0b\" stroke=\"none\"/></svg>"}
};
const objetoSrc = o => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o.svg);
function renderObjetos(){
  const box = $('#objetos'); if (!box) return;
  box.innerHTML = '<h4>Objetos do Ozires</h4><div class="tiles t3">' + Object.entries(OBJETOS).map(([k, o]) =>
    `<div class="tile minha" draggable="true" data-key="objeto:${k}" title="${esc(o.nome)}"><img class="sw mini" draggable="false" src="${esc(objetoSrc(o))}" alt="" style="object-fit:contain"><span class="mn">${esc(o.nome)}</span></div>`).join('') + '</div>';
}
function addObjeto(k, x, y){
  const o = OBJETOS[k]; if (!o) return;
  const {el} = createEl('c:img');
  Object.assign(el, {name: uniqueName(o.nome), w: o.w, h: o.h, x: Math.round(x - o.w / 2), y: Math.round(y - o.h / 2)});
  Object.assign(el.p, {src: objetoSrc(o), fill: {...el.p.fill, type: 'none'}, bgClip: 'text', radius: 0, fit: 'contain'});
  scr().els.push(el); sel = [el.id]; commit(); render();
}
