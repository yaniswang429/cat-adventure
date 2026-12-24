'use strict';
// =====================================================================
//  小橘貓回家記 — 原創 2D 橫向闖關遊戲
//  結構：設定 → 工具 → 主題/圖塊 → 背景 → 音效 → 關卡資料 → 遊戲邏輯 → 繪圖 → 輸入 → 主迴圈
// =====================================================================

// ---------- 畫布 ----------
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const VW = 960, VH = 544, T = 32, ROWS = 17, WATER_Y = 476;
let DPR = 1;
function fit() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = VW * DPR; cv.height = VH * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  tileCache = {};
}

// ---------- 圖塊代號 ----------
const EMPTY = 0, GROUND = 1, CRATE = 2, GIFT_FISH = 3, GIFT_NIP = 4, USED = 5, STONE = 6, AWNING = 7, CACTUS = 8,
      GIFT_MULTI = 9, ICE = 10, GIFT_LIFE = 11, GIFT_BELL = 12, BARRIER = 13, BELT_L = 14, BELT_R = 15,
      RHY_A = 16, RHY_B = 17, LOCK = 18, CANNON_L = 19, CANNON_R = 20;
const SOLID_SET = new Set([GROUND, CRATE, GIFT_FISH, GIFT_NIP, USED, STONE, GIFT_MULTI, ICE, GIFT_LIFE, GIFT_BELL, BARRIER, BELT_L, BELT_R, LOCK, CANNON_L, CANNON_R]);
const BELT_SPEED = 1.5;
// 節奏方塊：粉紅（A）與藍色（B）依節拍輪流變成實心
function rhythmPhase() { const L = Game.level; return L && L.def.rhythm ? Math.floor(Game.frame / L.def.rhythm) % 2 : 0; }
const isSolid = id => SOLID_SET.has(id) || (id === RHY_A && rhythmPhase() === 0) || (id === RHY_B && rhythmPhase() === 1);
const isGift = id => id === GIFT_FISH || id === GIFT_NIP || id === GIFT_MULTI || id === GIFT_LIFE || id === GIFT_BELL;
const ENEMY = new Set(['mouse', 'crow', 'robot', 'crab', 'jfish', 'snowball', 'bat', 'jelly', 'bullet']);
const STOMPABLE = new Set(['mouse', 'crow', 'crab', 'jfish', 'bat', 'bullet']);
let TOUCH = false;
try { TOUCH = document.documentElement.classList.contains('touch') === true; } catch (e) { TOUCH = false; }
const VERSION = '版本 8（簡單模式＋排行榜）';
const ITEMS = new Set(['nip', 'yarnItem', 'gfish', 'bell']);

// ---------- 工具 ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
let seed = 1;
const srand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function rrPath(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
function ln(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
function vgrad(g, y0, y1, c0, c1) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }
function pawPrint(g, x, y, s, color) {
  g.fillStyle = color;
  ell(g, x, y + s * 2, s * 3.2, s * 2.6); g.fill();
  for (const [dx, dy] of [[-3.2, -1.6], [-1.2, -3.6], [1.2, -3.6], [3.2, -1.6]]) { ell(g, x + dx * s, y + dy * s, s * 1.15, s * 1.4); g.fill(); }
}
function drawStar(x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.35 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
function txt(s, x, y, size, color, align = 'left', stroke = 4) {
  ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = stroke; ctx.strokeStyle = 'rgba(25,14,30,.85)'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

// ---------- 主題 ----------
const THEMES = {
  roof: {
    key: 'roof', sky: ['#3f9fe6', '#8fcff5', '#d8f0ff'], sun: 'sun', sunX: 780, sunY: 92, cloud: 'rgba(255,255,255,.92)',
    ground: 'roof', top: ['#e0674e', '#a8402f'], body: ['#f1e4cc', '#d9c5a3'], bodyLine: 'rgba(160,130,90,.35)',
    awning: ['#e84a4a', '#ffffff'], mouse: ['#b4b4c4', '#7f7f92'], transpose: 0, tempo: 0.19,
  },
  park: {
    key: 'park', sky: ['#5b3f8c', '#e9767a', '#ffc98a'], sun: 'sunset', sunX: 700, sunY: 330, cloud: 'rgba(255,205,195,.75)',
    ground: 'grass', top: ['#8fd14f', '#5d8f2e'], body: ['#a8693f', '#74432a'], bodyLine: 'rgba(0,0,0,.2)',
    awning: ['#b8814a', '#8a5a2b'], mouse: ['#c9b3a0', '#8f7560'], transpose: -2, tempo: 0.21, flowers: true,
  },
  night: {
    key: 'night', sky: ['#070b25', '#1b2260', '#3b3f8a'], sun: 'moon', sunX: 790, sunY: 88, stars: true, cloud: 'rgba(150,160,220,.2)',
    ground: 'street', top: ['#9a9db5', '#62657e'], body: ['#3d3a55', '#2a2840'], bodyLine: 'rgba(0,0,0,.35)',
    awning: ['#ff5f6d', '#ffd166'], mouse: ['#9aa0c8', '#5c6290'], transpose: -5, tempo: 0.2,
  },
  harbor: {
    key: 'harbor', sky: ['#47586d', '#75879b', '#a7b4c2'], sun: 'none', cloud: 'rgba(80,92,108,.85)',
    ground: 'dock', top: ['#b48558', '#7f5a38'], body: ['#5a4636', '#33271e'], bodyLine: 'rgba(0,0,0,.35)',
    awning: ['#2f6f9f', '#e8eef2'], mouse: ['#b4b4c4', '#7f7f92'], transpose: -3, tempo: 0.2, water: true, weather: 'rain',
  },
  snow: {
    key: 'snow', sky: ['#0f1b3d', '#34508a', '#8fb0d8'], sun: 'moon', sunX: 170, sunY: 90, stars: true, cloud: 'rgba(220,230,255,.3)',
    ground: 'snow', top: ['#ffffff', '#d3e4f5'], body: ['#5a6a86', '#3c4a66'], bodyLine: 'rgba(0,0,0,.25)',
    awning: ['#ffffff', '#9fc6ea'], mouse: ['#c8c8d8', '#8a8aa2'], transpose: 2, tempo: 0.2, weather: 'snow',
  },
  warehouse: {
    key: 'warehouse', sky: ['#211611', '#33241b', '#45301f'], sun: 'none', cloud: null, indoor: true,
    ground: 'wood', top: ['#c99057', '#8f5e34'], body: ['#4a3426', '#30221a'], bodyLine: 'rgba(0,0,0,.35)',
    awning: ['#d9a23a', '#5a3e22'], mouse: ['#a3a3b5', '#6d6d82'], transpose: -7, tempo: 0.18,
  },
  sewer: {
    key: 'sewer', sky: ['#0b1716', '#122624', '#1a3430'], sun: 'none', cloud: null, indoor: true,
    ground: 'brick', top: ['#6fbf5f', '#3f7f3a'], body: ['#55665f', '#3a4842'], bodyLine: 'rgba(0,0,0,.4)',
    awning: ['#8a9a40', '#46521f'], mouse: ['#a3ada3', '#66716a'], transpose: -4, tempo: 0.2,
    water: true, waterCol: ['#4f9a6e', '#0f2a1c', 'rgba(70,140,90,.5)'], weather: 'drip',
  },
  autumn: {
    key: 'autumn', sky: ['#4f9fe0', '#a6d4f2', '#ffe8c2'], sun: 'sun', sunX: 820, sunY: 96, cloud: 'rgba(255,255,255,.9)',
    ground: 'grass', top: ['#e8a33c', '#b8691f'], body: ['#9a5a34', '#6a3a20'], bodyLine: 'rgba(0,0,0,.2)',
    awning: ['#c0392b', '#f5d08a'], mouse: ['#c9a88a', '#8a6a50'], transpose: 1, tempo: 0.2, weather: 'leaves', leafLitter: true,
  },
  factory: {
    key: 'factory', sky: ['#161d28', '#222c3a', '#2f3c4f'], sun: 'none', cloud: null, indoor: true,
    ground: 'metal', top: ['#f2c230', '#c99a1a'], body: ['#64717f', '#434d5a'], bodyLine: 'rgba(0,0,0,.35)',
    awning: ['#f2c230', '#2b2b33'], mouse: ['#a3a3b5', '#6d6d82'], transpose: -2, tempo: 0.15, weather: 'embers',
  },
  moon: {
    key: 'moon', sky: ['#03040c', '#0e1030', '#262a5a'], sun: 'earth', sunX: 760, sunY: 110, stars: true, cloud: null,
    ground: 'moonrock', top: ['#d7d9e4', '#a9adbf'], body: ['#8d91a6', '#62667c'], bodyLine: 'rgba(0,0,0,.25)',
    awning: ['#c8ccd8', '#6a6f86'], mouse: ['#b4b4c4', '#7f7f92'], transpose: 3, tempo: 0.22,
  },
  storm: {
    key: 'storm', sky: ['#2a353c', '#46555c', '#748582'], sun: 'none', cloud: 'rgba(50,60,66,.9)',
    ground: 'dock', top: ['#a98055', '#7a5636'], body: ['#55432f', '#30261b'], bodyLine: 'rgba(0,0,0,.35)',
    awning: ['#e0a030', '#2f3a40'], mouse: ['#b4b4c4', '#7f7f92'], transpose: -3, tempo: 0.19, water: true, weather: 'rain',
    waterCol: ['#3d6f78', '#0e2a30', 'rgba(50,100,110,.5)'],
  },
  underwater: {
    key: 'underwater', sky: ['#0b3d6e', '#0f5c91', '#1b7fb0'], sun: 'none', cloud: null, noPit: true,
    ground: 'sand', top: ['#f3dfa2', '#d9bd74'], body: ['#c9a96a', '#a08048'], bodyLine: 'rgba(120,90,40,.3)',
    awning: ['#ff8fa8', '#f5d0d8'], mouse: ['#b4b4c4', '#7f7f92'], transpose: 0, tempo: 0.23, weather: 'bubbles',
  },
  garden: {
    key: 'garden', sky: ['#4aa6ec', '#98d4f6', '#e4f6ff'], sun: 'sun', sunX: 180, sunY: 90, cloud: 'rgba(255,255,255,.92)',
    ground: 'grass', top: ['#82d65c', '#4f9a33'], body: ['#8a5a3a', '#5f3b24'], bodyLine: 'rgba(0,0,0,.2)',
    awning: ['#ffffff', '#ff8fb8'], mouse: ['#c9b3a0', '#8f7560'], transpose: 2, tempo: 0.2, flowers: true,
  },
  dawn: {
    key: 'dawn', sky: ['#3f4f9e', '#e7869e', '#ffd69a'], sun: 'sunset', sunX: 170, sunY: 360, cloud: 'rgba(255,200,200,.7)',
    ground: 'roof', top: ['#6a7fd0', '#3f4f9e'], body: ['#f1e4cc', '#d9c5a3'], bodyLine: 'rgba(160,130,90,.35)',
    awning: ['#4a62c0', '#ffffff'], mouse: ['#b4b4c4', '#7f7f92'], transpose: 4, tempo: 0.15,
  },
  neon: {
    key: 'neon', sky: ['#07031a', '#1b0a3a', '#3a1260'], sun: 'none', stars: true, cloud: null,
    ground: 'street', top: ['#6a6f98', '#41456a'], body: ['#2a2840', '#1a1828'], bodyLine: 'rgba(0,0,0,.4)',
    awning: ['#ff5fd2', '#5ff0ff'], mouse: ['#9aa0c8', '#5c6290'], transpose: -1, tempo: 0.125,
  },
  river: {
    key: 'river', sky: ['#62b6ec', '#ade0f8', '#eefaff'], sun: 'sun', sunX: 820, sunY: 90, cloud: 'rgba(255,255,255,.92)',
    ground: 'grass', top: ['#8fd14f', '#5d8f2e'], body: ['#a8693f', '#74432a'], bodyLine: 'rgba(0,0,0,.2)',
    awning: ['#e84a4a', '#ffffff'], mouse: ['#c9b3a0', '#8f7560'], transpose: 0, tempo: 0.2, water: true,
    waterCol: ['#3fa3c8', '#145a78', 'rgba(60,150,190,.45)'],
  },
  fortress: {
    key: 'fortress', sky: ['#40506e', '#7d8cab', '#c9d0df'], sun: 'none', cloud: 'rgba(230,235,245,.8)',
    ground: 'brick', top: ['#a4aab6', '#757b88'], body: ['#7a7f8a', '#565b66'], bodyLine: 'rgba(0,0,0,.35)',
    awning: ['#b03a3a', '#e8e0d0'], mouse: ['#a3a3b5', '#6d6d82'], transpose: -5, tempo: 0.17,
  },
  sky: {
    key: 'sky', sky: ['#3a78d4', '#8cc2f2', '#ffe2c0'], sun: 'sun', sunX: 800, sunY: 100, cloud: 'rgba(255,255,255,.85)', noPit: true,
    ground: 'cloud', top: ['#ffffff', '#e8f2ff'], body: ['#dbe9fb', '#b9d0ef'], bodyLine: 'rgba(120,150,200,.25)',
    awning: ['#ffffff', '#ffd54a'], mouse: ['#b4b4c4', '#7f7f92'], transpose: 5, tempo: 0.17,
  },
  castle: {
    key: 'castle', sky: ['#120a2a', '#2d1650', '#6a2f6e'], sun: 'moon', sunX: 740, sunY: 110, stars: true, cloud: 'rgba(120,80,160,.3)',
    ground: 'cheese', top: ['#ffe27a', '#f0b030'], body: ['#f5c443', '#d99a1e'], bodyLine: 'rgba(150,90,10,.35)',
    awning: ['#8e44ad', '#f5c443'], mouse: ['#a3a3b5', '#6d6d82'], transpose: -6, tempo: 0.18, weather: 'embers',
  },
};

// ---------- 圖塊精靈（預先繪製） ----------
let tileCache = {};
function mkTile(draw) {
  const c = document.createElement('canvas'); c.width = T * DPR; c.height = T * DPR;
  const g = c.getContext('2d'); g.scale(DPR, DPR); draw(g); return c;
}
function getTiles(th) {
  if (tileCache[th.key]) return tileCache[th.key];
  const S = {};
  const body = g => {
    seed = 7;
    g.fillStyle = vgrad(g, 0, T, th.body[0], th.body[1]); g.fillRect(0, 0, T, T);
    g.strokeStyle = th.bodyLine; g.lineWidth = 1;
    switch (th.ground) {
      case 'grass':
        for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(60,30,10,.35)'; ell(g, srand() * T, srand() * T, 1.5 + srand() * 2.5, 1 + srand() * 1.5); g.fill(); }
        for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(255,230,200,.18)'; circ(g, srand() * T, srand() * T, 1); g.fill(); }
        break;
      case 'roof':
        for (let y = 8; y < T; y += 8) ln(g, 0, y + 0.5, T, y + 0.5);
        for (let r = 0; r < 4; r++) { const off = (r % 2) * 10 + 4; ln(g, off + 0.5, r * 8, off + 0.5, r * 8 + 8); ln(g, off + 16.5, r * 8, off + 16.5, r * 8 + 8); }
        break;
      case 'street':
        g.lineWidth = 1.5;
        for (let r = 0; r < 4; r++) { const y = r * 8; ln(g, 0, y + 0.5, T, y + 0.5); for (let x = (r % 2) * 8; x < T; x += 16) ln(g, x + 0.5, y, x + 0.5, y + 8); }
        break;
      case 'dock':
        for (let x = 0; x < T; x += 8) ln(g, x + 0.5, 0, x + 0.5, T);
        g.fillStyle = 'rgba(0,0,0,.25)'; circ(g, 4, 6, 1); g.fill(); circ(g, 20, 22, 1); g.fill();
        break;
      case 'snow':
        for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,255,255,.08)'; ell(g, srand() * T, srand() * T, 3 + srand() * 4, 2 + srand() * 3); g.fill(); }
        for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; ell(g, srand() * T, srand() * T, 2, 1.5); g.fill(); }
        break;
      case 'wood':
        for (let y = 10; y < T; y += 11) ln(g, 0, y + 0.5, T, y + 0.5);
        g.fillStyle = 'rgba(0,0,0,.3)'; circ(g, 5, 5, 1); g.fill(); circ(g, 27, 16, 1); g.fill(); circ(g, 12, 27, 1); g.fill();
        break;
      case 'brick':
        g.lineWidth = 1.5;
        for (let r = 0; r < 4; r++) { const y = r * 8; ln(g, 0, y + 0.5, T, y + 0.5); for (let x = (r % 2) * 8 + 4; x < T; x += 16) ln(g, x + 0.5, y, x + 0.5, y + 8); }
        g.fillStyle = 'rgba(255,255,255,.06)'; for (let r = 0; r < 4; r++) g.fillRect(0, r * 8 + 1, T, 1.5);
        g.fillStyle = 'rgba(90,160,80,.35)'; for (let i = 0; i < 3; i++) { ell(g, srand() * T, srand() * T, 2 + srand() * 2, 1.2); g.fill(); }
        break;
      case 'moonrock':
        for (let i = 0; i < 3; i++) { const cx0 = 4 + srand() * 24, cy0 = 4 + srand() * 24, r = 2 + srand() * 3; g.fillStyle = 'rgba(0,0,0,.18)'; circ(g, cx0, cy0, r); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; circ(g, cx0 - 0.8, cy0 - 0.8, r * 0.6); g.fill(); }
        break;
      case 'sand':
        for (let i = 0; i < 10; i++) { g.fillStyle = srand() > 0.5 ? 'rgba(255,255,255,.25)' : 'rgba(120,90,40,.25)'; circ(g, srand() * T, srand() * T, 0.9); g.fill(); }
        g.fillStyle = 'rgba(255,255,255,.12)'; ell(g, 16, 20, 9, 2); g.fill();
        break;
      case 'cloud':
        for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,255,255,.35)'; circ(g, srand() * T, srand() * T, 4 + srand() * 4); g.fill(); }
        break;
      case 'metal':
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.strokeRect(1, 1, T - 2, T - 2);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(2, 2, T - 4, 2);
        g.fillStyle = 'rgba(0,0,0,.4)'; for (const [rx, ry] of [[5, 5], [27, 5], [5, 27], [27, 27]]) { circ(g, rx, ry, 1.6); g.fill(); }
        g.fillStyle = 'rgba(255,255,255,.25)'; for (const [rx, ry] of [[4.5, 4.5], [26.5, 4.5], [4.5, 26.5], [26.5, 26.5]]) { circ(g, rx, ry, 0.7); g.fill(); }
        g.strokeStyle = 'rgba(255,255,255,.06)'; for (let k = 8; k < T; k += 8) ln(g, k, 6, k - 4, 26);
        break;
      case 'cheese':
        for (const [hx, hy, r] of [[9, 10, 5], [24, 22, 4], [22, 6, 2.5], [6, 25, 2.5]]) {
          g.fillStyle = 'rgba(190,120,20,.55)'; circ(g, hx, hy, r); g.fill();
          g.fillStyle = 'rgba(140,80,10,.35)'; ell(g, hx + r * 0.15, hy + r * 0.25, r * 0.8, r * 0.65); g.fill();
          g.strokeStyle = 'rgba(255,245,200,.7)'; g.lineWidth = 1; g.beginPath(); g.arc(hx, hy, r, 0.2, Math.PI - 0.2); g.stroke();
        }
        break;
    }
  };
  S.dirt = mkTile(body);
  S.top = mkTile(g => {
    body(g);
    switch (th.ground) {
      case 'grass':
        g.fillStyle = vgrad(g, 0, 13, th.top[0], th.top[1]);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0);
        for (let x = T; x >= 0; x -= 4) g.lineTo(x, 9 + ((x / 4) % 2 ? 4 : 1));
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, T, 2);
        break;
      case 'roof':
        g.fillStyle = vgrad(g, 0, 14, th.top[0], th.top[1]); g.fillRect(0, 0, T, 10);
        for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(i * 8 + 4, 10, 4, 0, Math.PI); g.fill(); }
        g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1;
        for (let i = 1; i < 4; i++) ln(g, i * 8 + 0.5, 2, i * 8 + 0.5, 11);
        g.fillStyle = 'rgba(255,255,255,.32)'; g.fillRect(0, 0, T, 2);
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 14, T, 2);
        break;
      case 'street':
        g.fillStyle = vgrad(g, 0, 9, th.top[0], th.top[1]); g.fillRect(0, 0, T, 9);
        g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; ln(g, 16.5, 0, 16.5, 9);
        g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(0, 0, T, 1.5);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 9, T, 2);
        break;
      case 'dock': case 'wood':
        g.fillStyle = vgrad(g, 0, 10, th.top[0], th.top[1]); g.fillRect(0, 0, T, 10);
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; ln(g, 16.5, 0, 16.5, 10); ln(g, 0, 10.5, T, 10.5);
        g.fillStyle = 'rgba(0,0,0,.35)'; circ(g, 4, 5, 1); g.fill(); circ(g, 28, 5, 1); g.fill();
        g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, T, 2);
        break;
      case 'snow':
        g.fillStyle = vgrad(g, 0, 12, th.top[0], th.top[1]);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T, 8);
        for (let x = T; x >= 0; x -= 8) { g.quadraticCurveTo(x - 4, 14 + hash(x) * 4, x - 8, 8); }
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(160,200,240,.5)'; g.fillRect(0, 7, T, 1.5);
        g.fillStyle = '#fff'; g.fillRect(0, 0, T, 2);
        break;
      case 'brick':
        g.fillStyle = vgrad(g, 0, 8, th.top[0], th.top[1]);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T, 5);
        for (let x = T; x >= 0; x -= 4) g.lineTo(x, 5 + (hash(x * 1.7) * 5));
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(200,255,180,.35)'; g.fillRect(0, 0, T, 1.5);
        g.fillStyle = 'rgba(60,140,70,.7)'; g.fillRect(9, 6, 2, 5); g.fillRect(23, 6, 2, 7);
        break;
      case 'moonrock':
        g.fillStyle = vgrad(g, 0, 8, th.top[0], th.top[1]); g.fillRect(0, 0, T, 7);
        g.beginPath(); for (let x = 0; x <= T; x += 4) g.lineTo(x, 7 + hash(x * 2.1) * 3); g.lineTo(T, 0); g.lineTo(0, 0); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, 0, T, 1.5);
        break;
      case 'sand':
        g.fillStyle = vgrad(g, 0, 10, th.top[0], th.top[1]);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T, 6); g.quadraticCurveTo(24, 11, 16, 7); g.quadraticCurveTo(8, 3, 0, 7); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, T, 1.5);
        break;
      case 'cloud':
        g.fillStyle = '#ffffff';
        for (const [x, y, r] of [[4, 6, 7], [14, 3, 8], [25, 5, 8], [32, 7, 6]]) { circ(g, x, y, r); g.fill(); }
        g.fillRect(0, 6, T, 6);
        g.fillStyle = 'rgba(150,180,230,.35)'; g.fillRect(0, 11, T, 2);
        break;
      case 'metal':
        g.fillStyle = '#2b2b33'; g.fillRect(0, 0, T, 9);
        g.fillStyle = th.top[0];
        for (let x = -8; x < T; x += 12) { g.beginPath(); g.moveTo(x, 9); g.lineTo(x + 6, 0); g.lineTo(x + 12, 0); g.lineTo(x + 6, 9); g.closePath(); g.fill(); }
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, T, 1.5);
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 9, T, 2);
        break;
      case 'cheese':
        g.fillStyle = vgrad(g, 0, 12, th.top[0], th.top[1]);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T, 7);
        g.quadraticCurveTo(28, 14, 24, 8); g.quadraticCurveTo(18, 6, 14, 9); g.quadraticCurveTo(10, 16, 6, 9); g.quadraticCurveTo(3, 6, 0, 8);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,230,.6)'; g.fillRect(0, 0, T, 2);
        g.strokeStyle = 'rgba(170,100,10,.35)'; g.lineWidth = 1; ln(g, 0, 0.5, T, 0.5);
        break;
    }
  });
  S.crate = mkTile(g => {
    g.fillStyle = vgrad(g, 0, T, '#e0b474', '#b8844a'); rrPath(g, 1, 1, T - 2, T - 2, 2); g.fill();
    g.strokeStyle = '#7f5226'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = 'rgba(255,240,200,.55)'; g.fillRect(13, 1.5, 6, T - 3);
    g.strokeStyle = 'rgba(127,82,38,.55)'; g.lineWidth = 1; ln(g, 2, 9.5, T - 2, 9.5);
    g.fillStyle = 'rgba(127,82,38,.5)';
    g.beginPath(); g.moveTo(4, 25); g.lineTo(7, 20); g.lineTo(10, 25); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(22, 25); g.lineTo(25, 20); g.lineTo(28, 25); g.closePath(); g.fill();
  });
  S.gift = mkTile(g => {
    g.fillStyle = vgrad(g, 0, T, '#ffe36e', '#f2a516'); rrPath(g, 1, 1, T - 2, T - 2, 5); g.fill();
    g.strokeStyle = '#a8650f'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.45)'; rrPath(g, 5, 3.5, T - 10, 3.5, 1.5); g.fill();
    pawPrint(g, 16, 16, 2.1, '#fff8e6');
    g.fillStyle = '#a8650f'; for (const [x, y] of [[5, 6], [27, 6], [5, 27], [27, 27]]) { circ(g, x, y, 1.3); g.fill(); }
  });
  S.used = mkTile(g => {
    g.fillStyle = vgrad(g, 0, T, '#a8916f', '#7d6a50'); rrPath(g, 1, 1, T - 2, T - 2, 4); g.fill();
    g.strokeStyle = '#5a4a35'; g.lineWidth = 2; g.stroke();
    pawPrint(g, 16, 16, 2.1, 'rgba(0,0,0,.15)');
  });
  S.stone = mkTile(g => {
    g.fillStyle = vgrad(g, 0, T, '#b9c0cb', '#7d8592'); g.fillRect(0, 0, T, T);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, T, 2); g.fillRect(0, 0, 2, T);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, T - 2, T, 2); g.fillRect(T - 2, 0, 2, T);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(6, 8, 8, 5); g.fillRect(18, 19, 9, 6);
    if (th.ground === 'snow') { g.fillStyle = '#fff'; g.fillRect(0, 0, T, 4); }
  });
  S.awning = mkTile(g => {
    const [a, b] = th.awning;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? b : a; g.fillRect(i * 8, 0, 8, 10);
      g.beginPath(); g.arc(i * 8 + 4, 10, 4, 0, Math.PI); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, T, 2);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 0, T, 1);
  });
  S.cactus = mkTile(g => {
    // 主幹 + 兩隻手臂，深綠外框 + 白色尖刺 + 粉紅小花
    const body = (x, y, w, h) => { rrPath(g, x, y, w, h, w / 2); g.fillStyle = vgrad(g, y, y + h, '#7fe08a', '#2f9a4c'); g.fill(); g.strokeStyle = '#0f3d1c'; g.lineWidth = 2; g.stroke(); };
    g.fillStyle = 'rgba(0,0,0,.25)'; ell(g, 16, T - 1.5, 13, 2.5); g.fill();
    body(3, 12, 8, 13); body(21, 9, 8, 13);           // 手臂
    g.fillStyle = '#4bbf64'; g.fillRect(8, 19, 5, 5); g.fillRect(19, 17, 5, 5);
    body(10, 3, 12, T - 3);                           // 主幹
    g.fillStyle = 'rgba(255,255,255,.35)'; rrPath(g, 13, 6, 2.5, T - 10, 1.2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.4;
    for (let y = 8; y < T - 3; y += 5) { ln(g, 10, y, 6.5, y - 1.5); ln(g, 22, y + 2, 25.5, y + 0.5); }
    ln(g, 3, 15, 0.5, 13.5); ln(g, 29, 12, 31.5, 10.5);
    g.fillStyle = '#ff5c93'; for (const [dx, dy] of [[-2.2, 0], [2.2, 0], [0, -2.2], [0, 2.2]]) { circ(g, 16 + dx, 3 + dy, 2); g.fill(); }
    g.fillStyle = '#ffe066'; circ(g, 16, 3, 1.4); g.fill();
  });
  S.ice = mkTile(g => {
    g.fillStyle = vgrad(g, 0, T, '#d8f4ff', '#7cc8ee'); g.fillRect(0, 0, T, T);
    g.fillStyle = 'rgba(255,255,255,.7)';
    g.beginPath(); g.moveTo(4, 26); g.lineTo(18, 4); g.lineTo(22, 4); g.lineTo(8, 26); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(24, 6, 3, 3);
    g.strokeStyle = '#4f9fcf'; g.lineWidth = 1.5; g.strokeRect(0.75, 0.75, T - 1.5, T - 1.5);
  });
  S.barrier = mkTile(g => {
    g.fillStyle = '#2b2b33'; g.fillRect(0, 0, T, T);
    for (let x = 3; x < T; x += 9) { g.fillStyle = vgrad(g, 0, T, '#9aa1ad', '#5c626d'); g.fillRect(x, 0, 5, T); }
    g.fillStyle = '#ffcc33'; g.fillRect(0, 13, T, 6);
    g.fillStyle = '#222'; for (let x = -6; x < T; x += 10) { g.beginPath(); g.moveTo(x, 19); g.lineTo(x + 5, 13); g.lineTo(x + 9, 13); g.lineTo(x + 4, 19); g.closePath(); g.fill(); }
  });
  const rhy = (c1, c2) => mkTile(g => {
    g.fillStyle = vgrad(g, 0, T, c1, c2); rrPath(g, 1.5, 1.5, T - 3, T - 3, 6); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath(); g.ellipse(12, 21, 4, 3, -0.4, 0, Math.PI * 2); g.fill(); g.fillRect(15, 8, 2, 13); g.fillRect(15, 8, 8, 2);
  });
  S.rhyA = rhy('#ff8fd8', '#d63fa8'); S.rhyB = rhy('#7ff4ff', '#22a8d6');
  S.lock = mkTile(g => {
    g.fillStyle = '#5a3a1a'; g.fillRect(0, 0, T, T);
    for (let x = 3; x < T; x += 9) { g.fillStyle = vgrad(g, 0, T, '#f2d06a', '#b8871e'); g.fillRect(x, 0, 5, T); }
    g.fillStyle = '#ffd54a'; rrPath(g, 7, 9, 18, 15, 4); g.fill(); g.strokeStyle = '#7a5208'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#3a2408'; circ(g, 16, 15, 2.6); g.fill(); g.fillRect(15, 15, 2, 6);
  });
  const cannon = dir => mkTile(g => {
    g.fillStyle = vgrad(g, 0, T, '#5a5f6a', '#30343c'); rrPath(g, 2, 8, T - 4, T - 8, 5); g.fill();
    g.save(); if (dir < 0) { g.translate(T, 0); g.scale(-1, 1); }
    g.fillStyle = vgrad(g, 4, 20, '#4a4e58', '#1e2026'); rrPath(g, 10, 4, 22, 16, 6); g.fill();
    g.fillStyle = '#111'; ell(g, 30, 12, 3, 6); g.fill();
    g.fillStyle = '#d23a3a'; circ(g, 12, 22, 4); g.fill(); g.fillStyle = '#fff'; circ(g, 11, 21, 1.4); g.fill();
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(4, 10, T - 8, 2);
  });
  S.cannonL = cannon(-1); S.cannonR = cannon(1);
  S.belt = mkTile(g => {
    g.fillStyle = '#3a3f48'; g.fillRect(0, 10, T, T - 10);
    g.fillStyle = vgrad(g, 0, 12, '#2a2c32', '#16171b'); rrPath(g, 0, 0, T, 12, 5); g.fill();
    g.fillStyle = '#5c6370'; for (const x of [6, 16, 26]) { circ(g, x, 20, 5); g.fill(); }
    g.fillStyle = '#9aa1ad'; for (const x of [6, 16, 26]) { circ(g, x, 20, 1.8); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, T - 3, T, 3);
  });
  tileCache[th.key] = S;
  return S;
}

// ---------- 背景圖層（預先繪製，可無縫捲動） ----------
const LW = 2400;
let bgCache = { key: null, layers: [] };
function mkLayer(draw) { const c = document.createElement('canvas'); c.width = LW; c.height = VH; draw(c.getContext('2d')); return c; }

function cityLayer(g, o) {
  const sp = LW / o.count;
  for (let i = 0; i < o.count; i++) {
    const w = sp * (0.65 + hash(i * 2.7 + o.seed) * 0.45);
    const h = o.minH + hash(i * 1.31 + o.seed) * (o.maxH - o.minH);
    const x = i * sp + hash(i * 5.1 + o.seed) * sp * 0.3, y = o.base - h;
    for (const ox of [0, -LW]) {
      const X = x + ox; if (X + w < 0) continue;
      g.fillStyle = o.color; g.fillRect(X, y, w, VH - y);
      if (o.detail) {
        const r = hash(i * 9.9 + o.seed);
        if (r > 0.72) { g.fillRect(X + w * 0.2, y - 16, w * 0.25, 16); g.fillRect(X + w * 0.2 - 3, y - 19, w * 0.25 + 6, 4); }
        else if (r > 0.48) { g.fillRect(X + w * 0.62, y - 28, 2, 28); g.fillRect(X + w * 0.62 - 7, y - 22, 16, 2); }
        else if (r > 0.3) { g.beginPath(); g.moveTo(X - 4, y); g.lineTo(X + w / 2, y - 22); g.lineTo(X + w + 4, y); g.closePath(); g.fill(); }
      }
      if (o.cap) { g.fillStyle = o.cap; rrPath(g, X - 3, y - 4, w + 6, 8, 4); g.fill(); }
      if (o.winOff) {
        for (let wy = y + 12; wy < o.base - 8; wy += 15) for (let wx = 7; wx < w - 9; wx += 13) {
          const lit = hash(i * 13.7 + wx * 0.37 + wy * 0.71 + o.seed) < o.winLit;
          g.fillStyle = lit ? o.winOn : o.winOff; g.fillRect(X + wx, wy, 6, 8);
        }
      }
    }
  }
}
function hillLayer(g, color, base, amp, ks, sharp) {
  g.fillStyle = color; g.beginPath(); g.moveTo(0, VH);
  for (let x = 0; x <= LW; x += 8) {
    let h = 0;
    for (const [k, a, p] of ks) { const s = Math.sin(2 * Math.PI * k * x / LW + p); h += a * (sharp ? (1 - Math.abs(s)) : (s * 0.5 + 0.5)); }
    g.lineTo(x, base - h * amp);
  }
  g.lineTo(LW, VH); g.closePath(); g.fill();
}
function treeLayer(g, color, base, count) {
  g.fillStyle = color; g.fillRect(0, base, LW, VH - base);
  const sp = LW / count;
  for (let i = 0; i < count; i++) {
    if (hash(i * 3.3) < 0.2) continue;
    const x = i * sp + hash(i) * sp * 0.5, s = 0.7 + hash(i + 9) * 0.7;
    for (const ox of [0, -LW, LW]) {
      const X = x + ox;
      g.fillRect(X - 4 * s, base - 40 * s, 8 * s, 40 * s);
      for (const [dx, dy, r] of [[0, -62, 26], [-20, -48, 20], [20, -48, 20], [0, -40, 22]]) { circ(g, X + dx * s, base + dy * s, r * s); g.fill(); }
    }
  }
}
function pineLayer(g, color, base, count) {
  g.fillStyle = color; g.fillRect(0, base, LW, VH - base);
  const sp = LW / count;
  for (let i = 0; i < count; i++) {
    const x = i * sp + hash(i * 1.7) * sp * 0.6, s = 0.6 + hash(i + 3) * 0.8;
    for (const ox of [0, -LW, LW]) {
      const X = x + ox;
      g.fillStyle = color; g.fillRect(X - 3 * s, base - 20 * s, 6 * s, 20 * s);
      for (let k = 0; k < 3; k++) {
        const ty = base - 18 * s - k * 22 * s, hw = (30 - k * 7) * s;
        g.fillStyle = color; g.beginPath(); g.moveTo(X - hw, ty); g.lineTo(X, ty - 30 * s); g.lineTo(X + hw, ty); g.closePath(); g.fill();
        g.fillStyle = 'rgba(235,245,255,.85)'; g.beginPath(); g.moveTo(X - hw * 0.35, ty - 19 * s); g.lineTo(X, ty - 30 * s); g.lineTo(X + hw * 0.35, ty - 19 * s); g.closePath(); g.fill();
      }
    }
  }
}
function marketLayer(g, color, base) {
  g.fillStyle = color; g.fillRect(0, base, LW, VH - base);
  for (let i = 0; i < 16; i++) {
    const x = i * 150 + 20, w = 110, h = 60 + hash(i * 4.4) * 30;
    g.fillStyle = color; g.fillRect(x, base - h, w, h);
    g.beginPath(); g.moveTo(x - 10, base - h); g.lineTo(x + w / 2, base - h - 26); g.lineTo(x + w + 10, base - h); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,200,120,.25)'; g.fillRect(x + 10, base - h + 14, w - 20, 22);
  }
  for (let i = 0; i < 12; i++) {
    const x1 = i * 200, x2 = x1 + 200, y = 250 + hash(i * 2.2) * 30;
    g.strokeStyle = 'rgba(20,20,40,.9)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x1, y); g.quadraticCurveTo((x1 + x2) / 2, y + 60, x2, y); g.stroke();
    for (let k = 1; k < 6; k++) {
      const t = k / 6, lx = lerp(x1, x2, t), ly = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * (y + 60) + t * t * y;
      const gr = g.createRadialGradient(lx, ly + 10, 1, lx, ly + 10, 22);
      gr.addColorStop(0, 'rgba(255,190,90,.55)'); gr.addColorStop(1, 'rgba(255,190,90,0)');
      g.fillStyle = gr; circ(g, lx, ly + 10, 22); g.fill();
      g.fillStyle = '#e8333f'; ell(g, lx, ly + 10, 7, 9); g.fill();
      g.fillStyle = '#ffcc4d'; g.fillRect(lx - 4, ly + 1, 8, 2); g.fillRect(lx - 4, ly + 17, 8, 2);
    }
  }
}
function harborLayer(g, color, base) {
  g.fillStyle = color; g.fillRect(0, base, LW, VH - base);
  for (let i = 0; i < 40; i++) { const x = i * 60 + 10; g.fillRect(x, base - 26, 8, 26); g.fillRect(x - 2, base - 28, 12, 4); }
  for (let i = 0; i < 8; i++) {
    const x = i * 300 + 40 + hash(i * 3.1) * 60, w = 150 + hash(i) * 60, y = base - 34;
    g.fillStyle = color;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - 20, y + 30); g.lineTo(x + 16, y + 30); g.closePath(); g.fill();
    g.fillRect(x + w * 0.3, y - 26, w * 0.35, 26);
    g.fillRect(x + w * 0.55, y - 80, 3, 80);
    g.beginPath(); g.moveTo(x + w * 0.55 + 3, y - 78); g.lineTo(x + w * 0.55 + 28, y - 72); g.lineTo(x + w * 0.55 + 3, y - 66); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,220,140,.45)'; g.fillRect(x + w * 0.35, y - 18, 10, 8); g.fillRect(x + w * 0.5, y - 18, 10, 8);
  }
}
function craneLayer(g, color, base) {
  cityLayer(g, { color, base, minH: 40, maxH: 110, count: 14, seed: 8, winOff: 'rgba(0,0,0,.12)', winOn: '#ffd27a', winLit: 0.12 });
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const x = i * 600 + 180, top = 150 + hash(i * 7) * 40;
    g.fillRect(x, top, 10, base - top);
    g.fillRect(x - 80, top, 220, 8);
    ln(g, x + 5, top - 30, x - 80, top); ln(g, x + 5, top - 30, x + 140, top);
    g.fillRect(x, top - 30, 10, 30);
    ln(g, x + 110, top + 8, x + 110, top + 90);
    g.fillRect(x + 98, top + 90, 24, 18);
  }
}
function warehouseLayers() {
  return [
    { par: 0.1, img: mkLayer(g => {
      g.fillStyle = '#35261d'; g.fillRect(0, 0, LW, VH);
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2;
      for (let y = 0; y < VH; y += 26) { ln(g, 0, y, LW, y); for (let x = (y / 26 % 2) * 30; x < LW; x += 60) ln(g, x, y, x, y + 26); }
      for (let i = 0; i < 8; i++) {
        const x = i * 300 + 60;
        g.fillStyle = '#5d7fa6'; g.fillRect(x, 50, 90, 70);
        g.strokeStyle = '#21170f'; g.lineWidth = 6; g.strokeRect(x, 50, 90, 70); ln(g, x + 45, 50, x + 45, 120); ln(g, x, 85, x + 90, 85);
        const gr = g.createLinearGradient(x, 120, x + 160, 500);
        gr.addColorStop(0, 'rgba(255,240,200,.16)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, 120); g.lineTo(x + 90, 120); g.lineTo(x + 260, 520); g.lineTo(x + 120, 520); g.closePath(); g.fill();
      }
    }) },
    { par: 0.3, img: mkLayer(g => {
      for (let i = 0; i < 12; i++) {
        const x = i * 200 + 20, base = 470;
        g.fillStyle = '#271a12'; g.fillRect(x, 200, 6, base - 200); g.fillRect(x + 150, 200, 6, base - 200);
        for (let s = 0; s < 3; s++) {
          const sy = 260 + s * 75; g.fillRect(x, sy, 156, 6);
          for (let b = 0; b < 4; b++) {
            const bw = 22 + hash(i * 11 + s * 3 + b) * 14, bh = 20 + hash(i * 7 + s + b * 5) * 30;
            g.fillStyle = ['#4a3322', '#3e2a1c', '#56402c'][(i + s + b) % 3]; g.fillRect(x + 8 + b * 36, sy - bh, bw, bh);
            g.fillStyle = '#271a12';
          }
        }
      }
    }) },
    { par: 0.55, img: mkLayer(g => {
      g.fillStyle = '#1a110b'; g.fillRect(0, 480, LW, VH - 480);
      for (let i = 0; i < 6; i++) {
        const x = i * 400 + 100;
        g.fillStyle = '#1a110b'; g.fillRect(x, 0, 30, VH);
        g.fillStyle = '#120b07'; g.fillRect(x + 22, 0, 8, VH);
        const lx = x + 215; g.strokeStyle = '#120b07'; g.lineWidth = 2; ln(g, lx, 0, lx, 70);
        const gr = g.createRadialGradient(lx, 82, 4, lx, 82, 90); gr.addColorStop(0, 'rgba(255,210,120,.45)'); gr.addColorStop(1, 'rgba(255,210,120,0)');
        g.fillStyle = gr; circ(g, lx, 82, 90); g.fill();
        g.fillStyle = '#2a1d14'; g.beginPath(); g.moveTo(lx - 16, 82); g.lineTo(lx - 6, 70); g.lineTo(lx + 6, 70); g.lineTo(lx + 16, 82); g.closePath(); g.fill();
        g.fillStyle = '#ffe2a0'; circ(g, lx, 84, 4); g.fill();
      }
    }) },
  ];
}
function sewerLayers() {
  return [
    { par: 0.1, img: mkLayer(g => {
      g.fillStyle = '#132623'; g.fillRect(0, 0, LW, VH);
      g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2;
      for (let y = 0; y < VH; y += 22) { ln(g, 0, y, LW, y); for (let x = (y / 22 % 2) * 22; x < LW; x += 44) ln(g, x, y, x, y + 22); }
      for (let i = 0; i < 6; i++) {
        const x = i * 400 + 200, r = 120;
        const gr = g.createRadialGradient(x, 470, 10, x, 430, r + 30);
        gr.addColorStop(0, 'rgba(120,220,150,.18)'); gr.addColorStop(1, 'rgba(120,220,150,0)');
        g.fillStyle = '#08110f'; g.beginPath(); g.moveTo(x - r, VH); g.lineTo(x - r, 400); g.arc(x, 400, r, Math.PI, 0); g.lineTo(x + r, VH); g.closePath(); g.fill();
        g.strokeStyle = '#2c4742'; g.lineWidth = 10; g.beginPath(); g.arc(x, 400, r + 5, Math.PI, 0); g.stroke();
        g.fillStyle = gr; g.fillRect(x - r - 30, 260, r * 2 + 60, VH - 260);
      }
    }) },
    { par: 0.3, img: mkLayer(g => {
      for (const [y, h, c] of [[120, 22, '#2e4f48'], [300, 16, '#355a52']]) {
        g.fillStyle = c; g.fillRect(0, y, LW, h);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 3, LW, 3);
        g.fillStyle = 'rgba(0,0,0,.3)';
        for (let x = 60; x < LW; x += 180) g.fillRect(x, y - 3, 10, h + 6);
      }
      for (let i = 0; i < 10; i++) {
        const x = i * 240 + 100;
        g.fillStyle = '#2a4842'; g.fillRect(x, 142, 14, 160);
        g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 3, 142, 3, 160);
        if (i % 2 === 0) {
          g.fillStyle = '#8a3a2a'; circ(g, x + 7, 220, 11); g.fill();
          g.strokeStyle = '#5a2015'; g.lineWidth = 3; ln(g, x - 4, 220, x + 18, 220); ln(g, x + 7, 209, x + 7, 231);
        }
      }
      for (let i = 0; i < 8; i++) {
        const x = i * 300 + 40;
        g.fillStyle = '#1d3530'; rrPath(g, x, 330, 70, 50, 6); g.fill();
        g.strokeStyle = '#0f1f1b'; g.lineWidth = 3;
        for (let k = 1; k < 5; k++) ln(g, x + k * 14, 333, x + k * 14, 377);
      }
    }) },
    { par: 0.55, img: mkLayer(g => {
      for (let i = 0; i < 6; i++) {
        const x = i * 400 + 60;
        g.fillStyle = '#0c1a17'; g.fillRect(x, 0, 34, VH);
        g.fillStyle = '#071210'; g.fillRect(x + 26, 0, 8, VH);
        g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 4, 0, 4, VH);
        const lx = x + 220;
        g.strokeStyle = '#071210'; g.lineWidth = 2; ln(g, lx, 0, lx, 74);
        const gr = g.createRadialGradient(lx, 86, 4, lx, 86, 100); gr.addColorStop(0, 'rgba(170,255,170,.35)'); gr.addColorStop(1, 'rgba(170,255,170,0)');
        g.fillStyle = gr; circ(g, lx, 86, 100); g.fill();
        g.fillStyle = '#1a2a24'; g.beginPath(); g.moveTo(lx - 14, 86); g.lineTo(lx - 6, 74); g.lineTo(lx + 6, 74); g.lineTo(lx + 14, 86); g.closePath(); g.fill();
        g.fillStyle = '#d8ffd0'; circ(g, lx, 88, 4); g.fill();
      }
    }) },
  ];
}
function mapleLayer(g, base, count) {
  g.fillStyle = '#6a3a24'; g.fillRect(0, base, LW, VH - base);
  const cols = [['#d9432f', '#a52a1f'], ['#f08a24', '#c0601a'], ['#f2c037', '#c89020'], ['#c0392b', '#8a2219']];
  const sp = LW / count;
  for (let i = 0; i < count; i++) {
    const x = i * sp + hash(i * 2.9) * sp * 0.5, s = 0.75 + hash(i + 5) * 0.6, [c1, c2] = cols[i % 4];
    for (const ox of [0, -LW, LW]) {
      const X = x + ox;
      g.fillStyle = '#5a3220'; g.fillRect(X - 4 * s, base - 44 * s, 8 * s, 44 * s);
      g.strokeStyle = '#5a3220'; g.lineWidth = 3 * s; ln(g, X, base - 30 * s, X - 16 * s, base - 50 * s); ln(g, X, base - 36 * s, X + 14 * s, base - 56 * s);
      for (const [dx, dy, r] of [[0, -70, 28], [-24, -54, 22], [24, -54, 22], [-10, -44, 20], [12, -42, 20]]) { g.fillStyle = c2; circ(g, X + dx * s, base + dy * s + 4 * s, r * s); g.fill(); }
      for (const [dx, dy, r] of [[0, -72, 25], [-23, -57, 19], [23, -57, 19], [-9, -48, 17], [11, -46, 17]]) { g.fillStyle = c1; circ(g, X + dx * s, base + dy * s, r * s); g.fill(); }
      g.fillStyle = 'rgba(255,240,200,.25)'; circ(g, X - 8 * s, base - 80 * s, 8 * s); g.fill();
    }
  }
  g.fillStyle = 'rgba(230,120,40,.9)';
  for (let i = 0; i < 160; i++) { ell(g, hash(i * 3.7) * LW, base + 2 + hash(i * 1.3) * 10, 3, 1.5, hash(i) * 3); g.fill(); }
}
function castleLayer(g, o) {
  const sp = LW / o.count;
  g.fillStyle = o.color; g.fillRect(0, o.base, LW, VH - o.base);
  for (let i = 0; i < o.count; i++) {
    const x = i * sp + hash(i * 3.1 + o.seed) * sp * 0.3, w = o.w * (0.8 + hash(i + o.seed) * 0.5);
    const h = o.minH + hash(i * 1.7 + o.seed) * (o.maxH - o.minH), y = o.base - h;
    for (const ox of [0, -LW]) {
      const X = x + ox; if (X + w < -40) continue;
      g.fillStyle = o.color; g.fillRect(X, y, w, h);
      for (let k = 0; k < w; k += 12) g.fillRect(X + k, y - 8, 7, 8);
      if (hash(i * 7.7 + o.seed) > 0.45) {
        const tw = w * 0.55, tx = X + (w - tw) / 2, th = 40 + hash(i * 2.3 + o.seed) * 50;
        g.fillRect(tx, y - th, tw, th);
        g.beginPath(); g.moveTo(tx - 6, y - th); g.lineTo(tx + tw / 2, y - th - tw * 1.1); g.lineTo(tx + tw + 6, y - th); g.closePath(); g.fill();
        g.fillRect(tx + tw / 2 - 1, y - th - tw * 1.1 - 16, 2, 16);
        g.fillStyle = o.flag; g.beginPath(); g.moveTo(tx + tw / 2 + 1, y - th - tw * 1.1 - 16); g.lineTo(tx + tw / 2 + 14, y - th - tw * 1.1 - 12); g.lineTo(tx + tw / 2 + 1, y - th - tw * 1.1 - 8); g.closePath(); g.fill();
        if (o.lit) { g.fillStyle = hash(i * 5.5) > 0.4 ? o.lit : 'rgba(0,0,0,.25)'; rrPath(g, tx + tw / 2 - 4, y - th + 14, 8, 12, 4); g.fill(); }
      }
      if (o.lit) for (let wy = y + 16; wy < o.base - 14; wy += 26) for (let wx = 10; wx < w - 12; wx += 22) {
        g.fillStyle = hash(i * 9.1 + wx + wy * 0.3 + o.seed) < 0.35 ? o.lit : 'rgba(0,0,0,.22)'; rrPath(g, X + wx, wy, 7, 11, 3.5); g.fill();
      }
    }
  }
}
function castleWallLayer(g) {
  const base = 452, c = '#160c2a';
  g.fillStyle = c; g.fillRect(0, base, LW, VH - base);
  for (let x = 0; x < LW; x += 28) g.fillRect(x, base - 16, 16, 16);
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1.5;
  for (let y = base + 12; y < VH; y += 16) ln(g, 0, y, LW, y);
  for (let i = 0; i < 8; i++) {
    const x = i * 300 + 120;
    const gr = g.createRadialGradient(x, base - 40, 3, x, base - 40, 70); gr.addColorStop(0, 'rgba(255,170,80,.5)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = gr; circ(g, x, base - 40, 70); g.fill();
    g.fillStyle = '#2a1a3a'; g.fillRect(x - 3, base - 30, 6, 30);
    g.fillStyle = '#3a2a4a'; g.fillRect(x - 7, base - 34, 14, 5);
    g.fillStyle = '#ffb347'; g.beginPath(); g.moveTo(x - 6, base - 34); g.quadraticCurveTo(x, base - 58, x + 6, base - 34); g.closePath(); g.fill();
    g.fillStyle = '#fff0a0'; g.beginPath(); g.moveTo(x - 3, base - 34); g.quadraticCurveTo(x, base - 46, x + 3, base - 34); g.closePath(); g.fill();
  }
}
function domeLayer(g, color, base) {
  g.fillStyle = color; g.fillRect(0, base, LW, VH - base);
  for (let i = 0; i < 6; i++) {
    const x = i * 400 + 120 + hash(i * 2.2) * 80, r = 50 + hash(i) * 30;
    g.fillStyle = color; g.fillRect(x - r, base - 60, r * 2, 60);
    g.beginPath(); g.arc(x, base - 60, r, Math.PI, 0); g.fill();
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x - 6, base - 60 - r, 12, r);
    g.save(); g.translate(x, base - 60 - r * 0.6); g.rotate(-0.6);
    g.fillStyle = color; rrPath(g, -6, -60, 16, 70, 5); g.fill(); g.restore();
    g.fillStyle = 'rgba(255,220,140,.5)'; g.fillRect(x - r + 14, base - 40, 12, 10); g.fillRect(x + r - 26, base - 40, 12, 10);
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(0,0,0,.25)'; ell(g, hash(i * 7.1) * LW, base + 8 + hash(i * 3.7) * 40, 14 + hash(i) * 20, 4); g.fill(); }
}
function palmLayer(g, color, base) {
  g.fillStyle = color; g.fillRect(0, base, LW, VH - base);
  for (let i = 0; i < 14; i++) {
    const x = i * (LW / 14) + hash(i * 1.9) * 60, h = 120 + hash(i) * 60, bend = 30 + hash(i * 4.4) * 20;
    for (const ox of [0, -LW, LW]) {
      const X = x + ox;
      g.strokeStyle = color; g.lineWidth = 9; g.beginPath(); g.moveTo(X, base); g.quadraticCurveTo(X - bend * 0.2, base - h * 0.6, X - bend, base - h); g.stroke();
      g.fillStyle = color;
      for (let k = 0; k < 5; k++) {
        const a = Math.PI + 0.25 + k * 0.32;
        g.beginPath(); g.moveTo(X - bend, base - h);
        g.quadraticCurveTo(X - bend + Math.cos(a) * 40, base - h + Math.sin(a) * 20 - 8, X - bend + Math.cos(a) * 75, base - h + Math.sin(a) * 30 + 20);
        g.quadraticCurveTo(X - bend + Math.cos(a) * 40, base - h + Math.sin(a) * 20 + 6, X - bend, base - h); g.fill();
      }
    }
  }
}
function seaLayers() {
  return [
    { par: 0.1, img: mkLayer(g => {
      for (let i = 0; i < 10; i++) {
        const x = i * 240 + 60, gr = g.createLinearGradient(x, 0, x + 120, VH);
        gr.addColorStop(0, 'rgba(200,240,255,.18)'); gr.addColorStop(1, 'rgba(200,240,255,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 60, 0); g.lineTo(x + 200, VH); g.lineTo(x + 100, VH); g.closePath(); g.fill();
      }
      hillLayer(g, '#0d4d78', 430, 120, [[3, 0.6, 0.4], [8, 0.3, 1.2]], false);
    }) },
    { par: 0.3, img: mkLayer(g => {
      hillLayer(g, '#0a3c60', 460, 70, [[5, 0.6, 2], [11, 0.4, 0.3]], true);
      for (let i = 0; i < 26; i++) {
        const x = hash(i * 5.3) * LW, h = 80 + hash(i * 1.7) * 120;
        g.strokeStyle = i % 3 ? '#1f7a4a' : '#2f9a5a'; g.lineWidth = 6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, 470);
        for (let y = 0; y < h; y += 12) g.lineTo(x + Math.sin(y * 0.08 + i) * 10, 470 - y);
        g.stroke();
      }
    }) },
    { par: 0.55, img: mkLayer(g => {
      const cols = ['#ff7a8a', '#ffb347', '#c792ff', '#ff9fd0'];
      for (let i = 0; i < 18; i++) {
        const x = i * (LW / 18) + hash(i * 2.7) * 60, c = cols[i % 4], s = 0.7 + hash(i) * 0.6;
        g.strokeStyle = c; g.lineWidth = 7 * s; g.lineCap = 'round';
        const br = (x0, y0, a, len, d) => {
          const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
          g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
          if (d > 0) { br(x1, y1, a - 0.5, len * 0.7, d - 1); br(x1, y1, a + 0.45, len * 0.7, d - 1); }
        };
        br(x, 480, -Math.PI / 2, 34 * s, 3);
      }
    }) },
  ];
}
function hedgeLayer(g, base) {
  g.fillStyle = '#3f8a3c'; g.fillRect(0, base, LW, VH - base);
  for (let x = 0; x < LW; x += 70) {
    const h = 40 + hash(x * 0.13) * 20;
    g.fillStyle = '#3f8a3c'; rrPath(g, x, base - h, 64, h + 4, 14); g.fill();
    g.fillStyle = 'rgba(255,255,255,.12)'; rrPath(g, x + 6, base - h + 4, 40, 6, 3); g.fill();
    if (hash(x * 0.71) > 0.6) { g.fillStyle = ['#ff8fb8', '#ffffff', '#ffd54a'][Math.floor(hash(x) * 3)]; for (let k = 0; k < 5; k++) { circ(g, x + 8 + k * 12, base - h + 10 + (k % 2) * 8, 3); g.fill(); } }
  }
  for (let i = 0; i < 6; i++) {
    const x = i * 400 + 200;
    g.fillStyle = '#356f33'; g.fillRect(x - 4, base - 110, 8, 70);
    circ(g, x, base - 120, 30); g.fill(); circ(g, x, base - 170, 22); g.fill();
  }
}
function cloudBankLayer(g, color, base, amp, seed) {
  g.fillStyle = color;
  for (let x = -60; x < LW + 60; x += 46) {
    const r = 40 + hash(x * 0.07 + seed) * amp;
    circ(g, x, base - r * 0.5, r); g.fill();
  }
  g.fillRect(0, base - 10, LW, VH - base + 10);
}
function gearShape(g, x, y, r, teeth, color, hole) {
  g.fillStyle = color; g.beginPath();
  for (let k = 0; k < teeth * 2; k++) {
    const a0 = k * Math.PI / teeth, rr = k % 2 ? r : r * 1.18;
    g.lineTo(x + Math.cos(a0 - 0.12) * rr, y + Math.sin(a0 - 0.12) * rr); g.lineTo(x + Math.cos(a0 + 0.12) * rr, y + Math.sin(a0 + 0.12) * rr);
  }
  g.closePath(); g.fill();
  if (hole) { g.fillStyle = hole; circ(g, x, y, r * 0.35); g.fill(); }
}
function factoryLayers() {
  return [
    { par: 0.1, img: mkLayer(g => {
      g.fillStyle = '#1b2330'; g.fillRect(0, 0, LW, VH);
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 3;
      for (let x = 0; x < LW; x += 120) ln(g, x, 0, x, VH);
      for (let y = 60; y < VH; y += 140) ln(g, 0, y, LW, y);
      for (let i = 0; i < 10; i++) {
        const x = i * 240 + 60;
        g.fillStyle = '#3b5b7a'; g.fillRect(x, 90, 110, 50);
        g.strokeStyle = '#121820'; g.lineWidth = 5; g.strokeRect(x, 90, 110, 50); ln(g, x + 37, 90, x + 37, 140); ln(g, x + 73, 90, x + 73, 140);
        const gr = g.createLinearGradient(x, 140, x + 60, 480); gr.addColorStop(0, 'rgba(180,210,255,.1)'); gr.addColorStop(1, 'rgba(180,210,255,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, 140); g.lineTo(x + 110, 140); g.lineTo(x + 200, 480); g.lineTo(x + 60, 480); g.closePath(); g.fill();
      }
    }) },
    { par: 0.3, img: mkLayer(g => {
      for (let i = 0; i < 9; i++) {
        const x = i * 270 + 90, y = 250 + hash(i * 3.3) * 120, r = 50 + hash(i) * 40;
        gearShape(g, x, y, r, 10, '#2a3645', '#1b2330');
        gearShape(g, x + r * 1.45, y - r * 0.6, r * 0.5, 8, '#2f3c4d', '#1b2330');
      }
      for (let i = 0; i < 6; i++) {
        const x = i * 400 + 230;
        g.fillStyle = '#34424f'; g.fillRect(x, 330, 110, 150); g.beginPath(); g.ellipse(x + 55, 330, 55, 16, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f5c443'; g.beginPath(); g.ellipse(x + 55, 330, 46, 11, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 10, 340, 10, 130);
        g.fillStyle = '#f2c230'; g.fillRect(x, 420, 110, 8);
        g.fillStyle = '#2b2b33'; for (let k = 0; k < 110; k += 16) g.fillRect(x + k, 420, 8, 8);
      }
    }) },
    { par: 0.55, img: mkLayer(g => {
      g.fillStyle = '#10151c'; g.fillRect(0, 0, LW, 26);
      g.strokeStyle = '#10151c'; g.lineWidth = 4;
      for (let x = 0; x < LW; x += 60) { ln(g, x, 26, x + 30, 0); ln(g, x + 30, 0, x + 60, 26); }
      for (let i = 0; i < 6; i++) {
        const x = i * 400 + 150;
        g.fillStyle = '#10151c'; g.fillRect(x, 0, 26, VH);
        g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 3, 0, 4, VH);
        const lx = x + 200;
        g.strokeStyle = '#10151c'; g.lineWidth = 2; ln(g, lx, 26, lx, 84);
        const gr = g.createRadialGradient(lx, 96, 4, lx, 96, 110); gr.addColorStop(0, 'rgba(255,220,140,.4)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
        g.fillStyle = gr; circ(g, lx, 96, 110); g.fill();
        g.fillStyle = '#262c36'; g.beginPath(); g.moveTo(lx - 18, 96); g.lineTo(lx - 7, 84); g.lineTo(lx + 7, 84); g.lineTo(lx + 18, 96); g.closePath(); g.fill();
        g.fillStyle = '#fff0b8'; circ(g, lx, 98, 4); g.fill();
      }
    }) },
  ];
}
function getBg(th) {
  if (bgCache.key === th.key) return bgCache;
  let layers;
  switch (th.key) {
    case 'roof': layers = [
      { par: 0.1, img: mkLayer(g => cityLayer(g, { color: '#b5d0e4', base: 430, minH: 90, maxH: 240, count: 22, seed: 1 })) },
      { par: 0.28, img: mkLayer(g => cityLayer(g, { color: '#8eaecb', base: 450, minH: 60, maxH: 170, count: 18, seed: 2, detail: true, winOff: '#a8c3d9', winOn: '#eaf4fb', winLit: 0.35 })) },
      { par: 0.55, img: mkLayer(g => cityLayer(g, { color: '#6987a6', base: 480, minH: 20, maxH: 70, count: 14, seed: 3, detail: true })) },
    ]; break;
    case 'park': layers = [
      { par: 0.1, img: mkLayer(g => hillLayer(g, '#9a5f86', 380, 160, [[3, 0.6, 0], [7, 0.3, 1], [13, 0.1, 2]], true)) },
      { par: 0.28, img: mkLayer(g => hillLayer(g, '#6e4772', 430, 90, [[4, 0.6, 0.5], [9, 0.4, 2]], false)) },
      { par: 0.55, img: mkLayer(g => treeLayer(g, '#3f2e55', 450, 20)) },
    ]; break;
    case 'night': layers = [
      { par: 0.1, img: mkLayer(g => cityLayer(g, { color: '#262a64', base: 410, minH: 110, maxH: 270, count: 22, seed: 4, winOff: '#2c3170', winOn: '#ffd27a', winLit: 0.22 })) },
      { par: 0.28, img: mkLayer(g => cityLayer(g, { color: '#1d2156', base: 440, minH: 60, maxH: 180, count: 16, seed: 5, detail: true, winOff: '#262a66', winOn: '#ffc36b', winLit: 0.5 })) },
      { par: 0.55, img: mkLayer(g => marketLayer(g, '#141740', 470)) },
    ]; break;
    case 'harbor': layers = [
      { par: 0.1, img: mkLayer(g => hillLayer(g, '#8796a8', 400, 90, [[2, 0.6, 0.3], [5, 0.4, 1]], false)) },
      { par: 0.28, img: mkLayer(g => craneLayer(g, '#62728a', 450)) },
      { par: 0.55, img: mkLayer(g => harborLayer(g, '#3e4a5c', 478)) },
    ]; break;
    case 'snow': layers = [
      { par: 0.1, img: mkLayer(g => hillLayer(g, '#4a64a0', 380, 170, [[3, 0.6, 1], [8, 0.3, 0], [15, 0.1, 2]], true)) },
      { par: 0.28, img: mkLayer(g => cityLayer(g, { color: '#26386a', base: 450, minH: 50, maxH: 130, count: 18, seed: 6, cap: '#e8f0ff', winOff: '#2e4278', winOn: '#ffcf7a', winLit: 0.4 })) },
      { par: 0.55, img: mkLayer(g => pineLayer(g, '#16224a', 470, 22)) },
    ]; break;
    case 'sewer': layers = sewerLayers(); break;
    case 'factory': layers = factoryLayers(); break;
    case 'moon': layers = [
      { par: 0.1, img: mkLayer(g => hillLayer(g, '#2c2f5c', 400, 120, [[3, 0.6, 1], [7, 0.4, 2]], true)) },
      { par: 0.28, img: mkLayer(g => domeLayer(g, '#1f2248', 450)) },
      { par: 0.55, img: mkLayer(g => hillLayer(g, '#171938', 480, 40, [[6, 0.6, 0.4], [14, 0.4, 1]], true)) },
    ]; break;
    case 'storm': layers = [
      { par: 0.1, img: mkLayer(g => hillLayer(g, '#56666c', 410, 90, [[2, 0.6, 0.3], [5, 0.4, 1]], false)) },
      { par: 0.28, img: mkLayer(g => hillLayer(g, '#3e4d52', 450, 50, [[4, 0.6, 2], [9, 0.4, 0]], false)) },
      { par: 0.55, img: mkLayer(g => palmLayer(g, '#253034', 478)) },
    ]; break;
    case 'underwater': layers = seaLayers(); break;
    case 'garden': layers = [
      { par: 0.1, img: mkLayer(g => hillLayer(g, '#a8dca0', 400, 110, [[3, 0.6, 0.5], [7, 0.4, 1.5]], false)) },
      { par: 0.28, img: mkLayer(g => treeLayer(g, '#5aa853', 440, 18)) },
      { par: 0.55, img: mkLayer(g => hedgeLayer(g, 470)) },
    ]; break;
    case 'dawn': layers = [
      { par: 0.1, img: mkLayer(g => cityLayer(g, { color: '#9a7fb8', base: 430, minH: 90, maxH: 240, count: 22, seed: 11 })) },
      { par: 0.28, img: mkLayer(g => cityLayer(g, { color: '#7a5f98', base: 450, minH: 60, maxH: 170, count: 18, seed: 12, detail: true, winOff: '#8a6fa8', winOn: '#ffe2a8', winLit: 0.3 })) },
      { par: 0.55, img: mkLayer(g => cityLayer(g, { color: '#584078', base: 480, minH: 20, maxH: 70, count: 14, seed: 13, detail: true })) },
    ]; break;
    case 'neon': layers = [
      { par: 0.1, img: mkLayer(g => cityLayer(g, { color: '#1e0f44', base: 410, minH: 110, maxH: 270, count: 22, seed: 21, winOff: '#26145a', winOn: '#5ff0ff', winLit: 0.25 })) },
      { par: 0.28, img: mkLayer(g => cityLayer(g, { color: '#170a36', base: 440, minH: 60, maxH: 180, count: 16, seed: 22, detail: true, winOff: '#1f0f48', winOn: '#ff5fd2', winLit: 0.45 })) },
      { par: 0.55, img: mkLayer(g => marketLayer(g, '#10072a', 470)) },
    ]; break;
    case 'river': layers = [
      { par: 0.1, img: mkLayer(g => hillLayer(g, '#9ccfb0', 380, 150, [[3, 0.6, 2], [8, 0.3, 0.5]], true)) },
      { par: 0.28, img: mkLayer(g => hillLayer(g, '#6fae7f', 430, 80, [[4, 0.6, 1], [9, 0.4, 2]], false)) },
      { par: 0.55, img: mkLayer(g => treeLayer(g, '#3f7a4a', 465, 20)) },
    ]; break;
    case 'fortress': layers = [
      { par: 0.1, img: mkLayer(g => castleLayer(g, { color: '#7884a0', base: 420, minH: 70, maxH: 170, count: 10, w: 90, seed: 5, flag: '#b03a3a' })) },
      { par: 0.28, img: mkLayer(g => castleLayer(g, { color: '#5a6582', base: 450, minH: 40, maxH: 110, count: 8, w: 120, seed: 15, flag: '#e8c040', lit: 'rgba(255,220,150,.6)' })) },
      { par: 0.55, img: mkLayer(g => hillLayer(g, '#3e4760', 480, 30, [[8, 0.6, 0], [17, 0.4, 1]], true)) },
    ]; break;
    case 'sky': layers = [
      { par: 0.1, img: mkLayer(g => cloudBankLayer(g, 'rgba(255,240,230,.9)', 420, 60, 1)) },
      { par: 0.28, img: mkLayer(g => cloudBankLayer(g, 'rgba(230,236,255,.95)', 460, 50, 2)) },
      { par: 0.55, img: mkLayer(g => cloudBankLayer(g, '#ffffff', 500, 40, 3)) },
    ]; break;
    case 'autumn': layers = [
      { par: 0.1, img: mkLayer(g => hillLayer(g, '#9fb0d8', 360, 190, [[3, 0.6, 2], [7, 0.3, 0.5], [13, 0.1, 1]], true)) },
      { par: 0.28, img: mkLayer(g => hillLayer(g, '#d0703f', 430, 100, [[4, 0.6, 1.5], [9, 0.4, 0]], false)) },
      { par: 0.55, img: mkLayer(g => mapleLayer(g, 462, 18)) },
    ]; break;
    case 'castle': layers = [
      { par: 0.1, img: mkLayer(g => castleLayer(g, { color: '#2c1a4c', base: 420, minH: 70, maxH: 170, count: 10, w: 90, seed: 3, flag: '#6a3a8a', lit: 'rgba(255,200,110,.55)' })) },
      { par: 0.28, img: mkLayer(g => castleLayer(g, { color: '#1f1238', base: 450, minH: 40, maxH: 110, count: 8, w: 120, seed: 9, flag: '#ffcf4a', lit: '#ffcf6a' })) },
      { par: 0.55, img: mkLayer(castleWallLayer) },
    ]; break;
    default: layers = warehouseLayers();
  }
  bgCache = { key: th.key, layers };
  return bgCache;
}
const STARS = Array.from({ length: 90 }, () => ({ x: Math.random() * VW, y: Math.random() * 320, r: Math.random() < 0.2 ? 2 : 1, p: Math.random() * 6 }));
const RAIN = Array.from({ length: 130 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: rnd(9, 14) }));
const FLAKES = Array.from({ length: 100 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: rnd(0.5, 1.5), r: rnd(1.2, 3), p: Math.random() * 6 }));
const LEAVES = Array.from({ length: 34 }, (_, i) => ({ x: Math.random() * VW, y: Math.random() * VH, s: rnd(0.6, 1.3), r: rnd(4, 6.5), p: Math.random() * 6, c: ['#e2452f', '#f08a24', '#f5c037', '#c0392b'][i % 4] }));
const DRIPS = Array.from({ length: 14 }, () => ({ x: Math.random() * VW, p: Math.floor(Math.random() * 240), s: rnd(5, 8) }));

// ---------- 音效（Web Audio 即時合成，不需音檔） ----------
let AC = null, master = null, musicGain = null, noiseBuf = null, muted = false, musicOn = true;
const MUSIC_VOL = 0.55;
try { musicOn = localStorage.getItem('catAdventureMusic') !== 'off'; } catch (e) { musicOn = true; }
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(AC.destination);
    musicGain = AC.createGain(); musicGain.gain.value = musicOn ? MUSIC_VOL : 0; musicGain.connect(master);
    const len = AC.sampleRate; noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}
function note(f, at, dur, type = 'square', vol = 0.1, f2 = null, dest = null) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(dest || master); o.start(at); o.stop(at + dur + 0.03);
}
function noiseAt(at, dur, vol, freq, dest = null) {
  if (!AC) return;
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f); f.connect(g); g.connect(dest || master); s.start(at); s.stop(at + dur + 0.03);
}
function meow(delay = 0) {
  if (!AC) return;
  const at = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter();
  o.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 2200;
  o.frequency.setValueAtTime(620, at); o.frequency.linearRampToValueAtTime(980, at + 0.12); o.frequency.linearRampToValueAtTime(560, at + 0.38);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.12, at + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
  o.connect(lp); lp.connect(g); g.connect(master); o.start(at); o.stop(at + 0.45);
}
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
function sfx(k) {
  if (!AC) return;
  const t = AC.currentTime;
  const seq = (notes, step, type = 'square', vol = 0.08) => notes.forEach((m, i) => note(mf(m), t + i * step, step * 1.3, type, vol));
  switch (k) {
    // 版本 8：音效改成「短、高、圓」的輕快風格（三角波／正弦波為主，少用刺耳的方波）
    case 'jump': note(560, t, 0.1, 'triangle', 0.11, 1180); note(1180, t + 0.03, 0.05, 'sine', 0.035); break;
    case 'fish': note(1319, t, 0.05, 'triangle', 0.12); note(1976, t + 0.045, 0.12, 'triangle', 0.11); break;
    case 'stomp': note(880, t, 0.07, 'triangle', 0.13, 1760); note(1320, t + 0.05, 0.08, 'sine', 0.08); noiseAt(t, 0.04, 0.06, 2500); break;
    case 'bump': note(392, t, 0.06, 'triangle', 0.11, 300); break;
    case 'break': noiseAt(t, 0.14, 0.18, 1800); note(660, t, 0.06, 'triangle', 0.07, 1100); break;
    case 'sprout': seq([79, 83, 86, 91], 0.045, 'triangle', 0.1); break;
    case 'power': seq([79, 84, 88, 91, 96], 0.05, 'triangle', 0.11); meow(0.3); break;
    case 'yarn': seq([81, 85, 88, 93, 97], 0.045, 'triangle', 0.11); meow(0.26); break;
    case 'bell': seq([88, 91, 96, 100, 96, 100], 0.05, 'sine', 0.13); break;
    case 'throw': note(990, t, 0.07, 'triangle', 0.09, 1480); break;
    case 'shrink': seq([84, 79, 76, 72], 0.055, 'triangle', 0.1); break;
    case 'die': seq([79, 76, 72, 74, 67], 0.1, 'triangle', 0.11); break;
    case 'oneup': seq([84, 88, 91, 96, 93, 100], 0.055, 'sine', 0.13); break;
    case 'spring': note(440, t, 0.18, 'sine', 0.14, 1760); note(1760, t + 0.12, 0.08, 'triangle', 0.05); break;
    case 'check': seq([84, 88, 91, 96], 0.06, 'sine', 0.12); break;
    case 'clear': seq([79, 84, 88, 91, 88, 91, 96, 100], 0.085, 'triangle', 0.11); meow(0.8); break;
    case 'tick': note(1760, t, 0.025, 'sine', 0.05); break;
    case 'hurry': seq([88, 91, 88, 91], 0.09, 'triangle', 0.09); break;
    case 'gameover': seq([72, 67, 64, 60], 0.18, 'sine', 0.12); break;
    case 'start': meow(0); break;
    case 'splash': noiseAt(t, 0.2, 0.14, 2200); note(700, t, 0.08, 'sine', 0.05, 1200); break;
    case 'crack': noiseAt(t, 0.1, 0.18, 3500); note(1800, t, 0.06, 'triangle', 0.06, 1200); break;
    case 'roar': note(150, t, 0.5, 'sawtooth', 0.07, 80); noiseAt(t, 0.4, 0.1, 500); break;
    case 'thud': note(90, t, 0.22, 'sine', 0.22, 50); noiseAt(t, 0.12, 0.14, 300); break;
    case 'bosshit': note(660, t, 0.1, 'triangle', 0.12, 1320); noiseAt(t, 0.08, 0.12, 2500); break;
    case 'swim': note(620, t, 0.1, 'sine', 0.07, 1050); break;
    case 'clock': seq([91, 96, 100], 0.05, 'sine', 0.12); break;
    case 'key': seq([84, 88, 91, 96, 100], 0.055, 'sine', 0.13); break;
    case 'unlock': seq([72, 79, 84, 91], 0.07, 'triangle', 0.1); noiseAt(t + 0.25, 0.15, 0.1, 1500); break;
    case 'beat': note(1320, t, 0.035, 'sine', 0.04); break;
    case 'cannon': noiseAt(t, 0.16, 0.2, 700); note(200, t, 0.14, 'sine', 0.14, 90); break;
    case 'boom': noiseAt(t, 0.28, 0.24, 500); note(140, t, 0.24, 'sine', 0.18, 60); break;
    case 'thunder': noiseAt(t, 1.0, 0.25, 200); break;
  }
}
// 背景音樂（原創旋律）
const MEL = [76, 79, 81, 79, 76, 74, 72, 74, 76, 79, 81, 84, 83, 81, 79, 0, 81, 79, 76, 79, 77, 76, 74, 72, 74, 76, 79, 76, 72, 0, 0, 0];
const BASS = [48, 43, 45, 43, 41, 48, 43, 48];
const BOSS_MEL = [69, 72, 76, 72, 69, 72, 75, 72, 68, 71, 74, 71, 68, 71, 76, 0, 69, 72, 76, 81, 80, 76, 72, 69, 68, 71, 74, 76, 69, 0, 0, 0];
const BOSS_BASS = [45, 45, 44, 44, 45, 45, 44, 40];
const Music = { playing: false, next: 0, step: 0, timer: null };
function musicStart() {
  if (!AC) return;
  Music.playing = true; Music.step = 0; Music.next = AC.currentTime + 0.1;
  if (!Music.timer) Music.timer = setInterval(musicTick, 40);
}
function musicStop() { Music.playing = false; }
function bossActive() { const A = Game.level && Game.level.arena; return !!(A && A.active && !A.done); }
function musicTick() {
  if (!Music.playing || !AC || !Game.level) return;
  const th = Game.level.theme, boss = bossActive(), star = Game.player && Game.player.star > 0;
  const q = boss ? 0.14 : star ? 0.115 : th.tempo * 0.88, tr = boss ? 0 : th.transpose;
  const mel = boss ? BOSS_MEL : MEL, bass = boss ? BOSS_BASS : BASS;
  if (Music.next < AC.currentTime) Music.next = AC.currentTime + 0.02;
  while (Music.next < AC.currentTime + 0.12) {
    const s = Music.step, at = Music.next;
    if (s % 2 === 0) { const m = mel[(s / 2) % 32]; if (m) { note(mf(m + tr), at, q * 1.5, 'square', 0.03, null, musicGain); if (!boss) note(mf(m + tr + 12), at, q * 1.2, 'triangle', 0.035, null, musicGain); } }
    const bm = bass[Math.floor(s / 8) % 8];
    note(mf(bm + tr + (s % 2 ? 12 : 0)), at, q * (boss ? 0.9 : 0.6), boss ? 'sawtooth' : 'triangle', boss ? 0.045 : 0.075, null, musicGain);
    if (s % 4 === 2 || (boss && s % 2 === 1)) noiseAt(at, 0.025, 0.035, 8000, musicGain);
    if (boss && s % 4 === 0) note(60, at, 0.12, 'sine', 0.2, 40, musicGain);
    Music.next += q; Music.step = (s + 1) % 64;
  }
}
function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.8; }
// 只開關背景音樂（音效照常），設定會記在瀏覽器裡
function toggleMusic() {
  musicOn = !musicOn;
  if (musicGain) musicGain.gain.value = musicOn ? MUSIC_VOL : 0;
  try { localStorage.setItem('catAdventureMusic', musicOn ? 'on' : 'off'); } catch (e) { /* 忽略 */ }
  Game.musicNote = { on: musicOn, t: 90 };
  syncMusicButton();
}
function syncMusicButton() {
  try {
    const b = document.getElementById('tM');
    if (b && b.classList) b.classList.toggle('off', !musicOn);
  } catch (e) { /* 忽略 */ }
}

// ---------- 關卡建構 ----------
const SIZES = {
  mouse: [28, 20], crow: [32, 24], robot: [34, 25], fish: [26, 20], nip: [32, 32], cushion: [30, 20],
  yarnItem: [32, 32], gfish: [32, 22], bell: [30, 32], crab: [30, 20], jfish: [26, 20], icicle: [14, 28], snowball: [28, 28], boss: [64, 56],
  bat: [28, 20], jelly: [26, 28], bullet: [30, 22], key: [22, 26], clock: [24, 24], lamp: [16, 30],
};
function mkEnt(type, x, y, extra) {
  const [w, h] = SIZES[type];
  return Object.assign({ type, x, y, w, h, vx: 0, vy: 0, dir: -1, onGround: false, active: false, dead: null, deadT: 0, t: 0,
                         seed: Math.random() * 10, remove: false, comp: 0, emerge: 0, turnCD: 0 }, extra || {});
}
// 從最底下往上找連續實心圖塊的頂端（地面高度）
function colSurface(L, col) {
  col = clamp(col, 0, L.w - 1);
  let r = ROWS - 1;
  if (!isSolid(L.grid[r][col])) return ROWS * T + 200;
  while (r >= 0 && isSolid(L.grid[r][col])) r--;
  return (r + 1) * T;
}
function buildLevel(def) {
  const L = { def, theme: THEMES[def.theme], w: def.w, grid: [], ents: [], plats: [], checks: [], shots: [], eshots: [],
              goalX: 0, goalY: 0, multi: {}, bumps: {}, arena: null, scroll: null, cannons: [], lock: null, keyGot: false, keyPos: null, windNow: 0, rhyPhase: 0 };
  for (let y = 0; y < ROWS; y++) L.grid.push(new Array(def.w).fill(EMPTY));
  const auto = [];
  const ground = (type, x, extra) => { const e = mkEnt(type, x * T + 2, 0, extra); auto.push([e, Math.floor(x)]); L.ents.push(e); };
  const A = {
    fill(x1, y1, x2, y2, id) { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) if (x >= 0 && x < def.w && y >= 0 && y < ROWS) L.grid[y][x] = id; },
    ground(x1, x2, top = 14) { A.fill(x1, top, x2, ROWS - 1, GROUND); },
    row(x1, x2, y, id) { A.fill(x1, y, x2, y, id); },
    set(x, y, id) { A.fill(x, y, x, y, id); },
    stairs(x, n, dir = 1) { for (let i = 0; i < n; i++) { const h = dir > 0 ? i + 1 : n - i; A.fill(x + i, 14 - h, x + i, 13, STONE); } },
    fish(x1, x2, y) { for (let x = x1; x <= x2; x++) L.ents.push(mkEnt('fish', x * T + 3, y * T + 6)); },
    mouse(x) { ground('mouse', x); },
    robot(x) { ground('robot', x); },
    crab(x) { ground('crab', x); },
    snowball(x) { ground('snowball', x, { rot: 0 }); },
    chestnut(x) { ground('snowball', x, { rot: 0, nut: true }); },
    bat(x, row) { L.ents.push(mkEnt('bat', x * T + 2, row * T, { by: row * T, hx: x * T + 2, mode: 'hang', st: 0, depth: 0 })); },
    ceiling(x1, x2, rows = 2) { A.fill(x1, 0, x2, rows - 1, GROUND); },
    belt(x1, x2, y, dir) { A.row(x1, x2, y, dir > 0 ? BELT_R : BELT_L); },
    scroll(startCol, speed) { L.scroll = { start: startCol * T, speed, on: false, done: false }; },
    jelly(x, row, range = 2) { L.ents.push(mkEnt('jelly', x * T + 3, row * T, { by: row * T, range: range * T })); },
    key(x, row) { L.ents.push(mkEnt('key', x * T + 5, row * T + 3, { by: row * T + 3, active: true })); L.keyPos = { x: x * T + 16, y: row * T + 16 }; },
    lock(col) { L.lock = { col }; for (let y = 0; y < 14; y++) L.grid[y][col] = LOCK; },
    clock(x, row) { L.ents.push(mkEnt('clock', x * T + 4, row * T + 4, { by: row * T + 4 })); },
    lamp(x, row) { L.ents.push(mkEnt('lamp', x * T + 8, row * T + 2, { active: true })); },
    rhythm(x1, x2, y, which) { A.row(x1, x2, y, which === 'A' ? RHY_A : RHY_B); },
    cannon(x, row, dir, period, offset = 0) { A.set(x, row, dir < 0 ? CANNON_L : CANNON_R); L.cannons.push({ tx: x, ty: row, dir, period, t: offset }); },
    raft(x, y, wt, landCol, speed) { L.plats.push({ kind: 'raft', ox: x * T, oy: y * T, x: x * T, y: y * T, w: wt * T, h: 16, speed, endX: (landCol - wt) * T, on: false, dx: 0, dy: 0, t: 0 }); },
    ufo(x, o = {}) { const hp = o.hp || 8; ground('boss', x, { ufo: true, w: 88, h: 44, hp, max: hp, mode: 'sleep', mt: 0, inv: 0, awake: false, cyc: -1, dir: -1, hoverY: 4 * T }); },
    cushion(x) { ground('cushion', x); },
    crow(x, y, range = 64) { L.ents.push(mkEnt('crow', x * T, y * T, { bx: x * T, by: y * T, range })); },
    gull(x, y, range = 64) { L.ents.push(mkEnt('crow', x * T, y * T, { bx: x * T, by: y * T, range, gull: true })); },
    jfish(x, period, offset) { L.ents.push(mkEnt('jfish', x * T, ROWS * T + 20, { bx: x * T, period, wait: offset + 1, vx: 0.7 })); },
    icicle(x, row) { L.ents.push(mkEnt('icicle', x * T + 9, row * T, { shake: 0 })); },
    boss(x, o = {}) { const hp = o.hp || 6; ground('boss', x, { hp, max: hp, final: !!o.final, noJump: !!o.noJump, topThrow: !!o.topThrow, mode: 'sleep', mt: 0, inv: 0, awake: false, cyc: -1, dir: -1 }); },
    arena(x1, x2) { L.arena = { x1, x2, active: false, done: false, defeatT: 0 }; for (let y = 0; y < 14; y++) L.grid[y][x2] = BARRIER; },
    plat(x, y, wt, axis, range, speed, phase = 0) { L.plats.push({ kind: 'move', ox: x * T, oy: y * T, x: x * T, y: y * T, w: wt * T, h: 14, axis, range, speed, t: phase, dx: 0, dy: 0 }); },
    fall(x, y, wt) { L.plats.push({ kind: 'fall', ox: x * T, oy: y * T, x: x * T, y: y * T, w: wt * T, h: 14, trig: 0, vy: 0, dx: 0, dy: 0 }); },
    check(x) { L.checks.push({ col: x, x: x * T + 16, y: 0, on: false }); },
    goal(x) { L.goalX = x * T; },
  };
  def.build(A);
  for (const [e, x] of auto) e.y = colSurface(L, x) - e.h;
  for (const c of L.checks) c.y = colSurface(L, c.col);
  L.goalY = colSurface(L, Math.floor(L.goalX / T) + 2);
  if (def.easy || def.mild) easeLevel(L, def.easy ? 'easy' : 'mild');
  return L;
}
// 難度調整：前 10 關「簡單模式」（洞左右各窄 1 格、敵人少 1/3、捲動變慢）
//           後 10 關「普通模式」（5 格以上的洞落地那側窄 1 格、敵人少 1/4、砲台和強風弱一點）
function easeLevel(L, mode = 'easy') {
  const W = L.w, B = ROWS - 1, arenaX = L.arena ? L.arena.x1 * T : Infinity, mild = mode === 'mild';
  const noPits = L.def.swim || L.plats.some(pl => pl.kind === 'raft');   // 游泳關、紙箱船關的水道不動
  // 1) 寬度 ≥ 4 的洞，左右各填 1 格地面（照抄旁邊那一格的地面高度）
  const blocked = x => L.plats.some(pl => {
    const r = pl.kind === 'move' && pl.axis === 'x' ? pl.range : 0;
    return (x + 1) * T > pl.ox - r - 4 && x * T < pl.ox + pl.w + r + 4;
  }) || L.ents.some(e => e.type === 'jfish' && Math.abs(e.bx + 16 - (x * T + 16)) < T * 1.5);
  const copyCol = (from, to) => {
    for (let y = B; y >= 0 && isSolid(L.grid[y][from]); y--) L.grid[y][to] = L.grid[y][from] === GROUND || L.grid[y][from] === STONE ? L.grid[y][from] : GROUND;
  };
  for (let x = 1; x < W - 1; x++) {
    if (isSolid(L.grid[B][x]) || !isSolid(L.grid[B][x - 1])) continue;
    let e = x; while (e < W - 1 && !isSolid(L.grid[B][e])) e++;      // 洞是 x..e-1
    const wd = e - x;
    if (!noPits && wd >= (mild ? 5 : 4) && x * T < arenaX && isSolid(L.grid[B][e])) {
      if (!mild && !blocked(x)) copyCol(x - 1, x);
      if (!blocked(e - 1)) copyCol(e, e - 1);
    }
    x = e;
  }
  // 2) 每種敵人每 3 隻（普通模式每 4 隻）拿掉 1 隻（魔王場地裡的不動）
  const cnt = {};
  L.ents = L.ents.filter(en => {
    if (!ENEMY.has(en.type) && en.type !== 'icicle') return true;
    if (en.x >= arenaX) return true;
    cnt[en.type] = (cnt[en.type] || 0) + 1;
    return cnt[en.type] % (mild ? 4 : 3) !== 0;
  });
  // 3) 普通模式：砲台發射間隔拉長 1.25 倍
  if (mild) for (const c of L.cannons) c.period = Math.round(c.period * 1.25);
  // 4) 自動捲動慢一點
  if (L.scroll) L.scroll.speed *= 0.9;
}

// ---------- 關卡資料（原創設計） ----------
const LEVELS = [
  {
    id: '1-1', name: '屋頂小徑', theme: 'roof', w: 200, time: 300, goalLabel: '貓咪驛站',
    tip: '踩老鼠的頭可以打倒牠！頂驚喜箱拿小魚乾',
    build(a) {
      a.ground(0, 42);
      a.fish(7, 10, 11);
      a.row(13, 17, 10, CRATE); a.set(14, 10, GIFT_FISH); a.set(16, 10, GIFT_NIP); a.set(15, 6, GIFT_FISH);
      a.mouse(22);
      a.fill(26, 12, 27, 13, STONE);
      a.mouse(31); a.mouse(34);
      a.fill(38, 11, 39, 13, STONE); a.fish(38, 39, 9);
      a.fish(43, 46, 10);
      a.ground(47, 75);
      a.row(50, 53, 11, AWNING); a.row(55, 58, 8, AWNING); a.fish(55, 58, 6);
      a.robot(61);
      a.row(64, 68, 10, CRATE); a.set(66, 10, GIFT_MULTI);
      a.mouse(70); a.mouse(72);
      a.cushion(74);
      a.fish(76, 80, 5);
      a.ground(81, 118);
      a.check(85);
      a.stairs(90, 3, 1); a.stairs(93, 3, -1);
      a.mouse(98); a.mouse(101);
      a.crow(106, 9, 80);
      a.row(108, 111, 10, CRATE); a.set(109, 10, GIFT_FISH); a.set(110, 10, GIFT_FISH);
      a.fill(114, 12, 115, 13, STONE);
      a.plat(122, 11, 3, 'x', 96, 0.02);
      a.fish(121, 126, 8);
      a.ground(129, 199);
      a.robot(134); a.mouse(140); a.mouse(143);
      a.row(137, 141, 10, CRATE); a.set(139, 10, GIFT_NIP);
      a.fish(146, 150, 12);
      a.stairs(152, 6, 1);
      a.fish(160, 164, 9);
      a.mouse(165); a.mouse(168);
      a.goal(176);
    },
  },
  {
    id: '1-2', name: '黃昏公園', theme: 'park', w: 210, time: 300, goalLabel: '公園小屋',
    tip: '小心仙人掌！踩上彈跳坐墊可以跳得超高',
    build(a) {
      a.ground(0, 30);
      a.row(8, 11, 11, AWNING); a.fish(8, 11, 9);
      a.row(13, 15, 10, CRATE); a.set(14, 10, GIFT_NIP);
      a.mouse(18); a.robot(24);
      a.ground(31, 33, 16); a.row(31, 33, 15, CACTUS);
      a.ground(34, 60);
      a.fill(38, 11, 39, 13, STONE); a.robot(43);
      a.fill(47, 11, 48, 13, STONE);
      a.crow(53, 9, 60); a.fish(50, 56, 12);
      a.plat(62, 10, 2, 'y', 64, 0.025);
      a.ground(67, 95);
      a.row(70, 74, 10, CRATE); a.set(72, 10, GIFT_MULTI);
      a.row(70, 74, 7, AWNING); a.fish(70, 74, 5); a.set(72, 3, GIFT_LIFE);
      a.mouse(77); a.mouse(80); a.robot(84);
      a.check(88);
      a.cushion(92);
      a.fill(96, 6, 99, 13, STONE); a.fish(96, 99, 4);
      a.ground(96, 130);
      a.robot(104); a.crow(110, 8, 90); a.mouse(114); a.mouse(118);
      a.row(108, 112, 11, AWNING);
      a.fill(122, 12, 123, 13, STONE); a.robot(126);
      a.row(133, 135, 11, AWNING); a.row(138, 140, 9, AWNING); a.row(143, 145, 11, AWNING); a.row(148, 149, 12, AWNING);
      a.fish(133, 135, 9); a.fish(138, 140, 7); a.fish(143, 145, 9);
      a.crow(139, 5, 40);
      a.ground(151, 209);
      a.robot(156); a.mouse(160); a.mouse(163);
      a.row(158, 161, 10, CRATE); a.set(159, 10, GIFT_FISH); a.set(160, 10, GIFT_BELL);
      a.stairs(168, 5, 1);
      a.fish(174, 178, 10);
      a.crow(180, 9, 50);
      a.goal(186);
    },
  },
  {
    id: '1-3', name: '夜市大街', theme: 'night', w: 220, time: 350, goalLabel: '夜市出口',
    tip: '變大後再頂驚喜箱會拿到毛線球，按 C 或 J 丟出去！',
    build(a) {
      a.ground(0, 18);
      a.row(9, 13, 10, CRATE); a.set(10, 10, GIFT_NIP); a.set(12, 10, GIFT_NIP);
      a.mouse(16);
      a.ground(22, 26, 12); a.fish(22, 26, 10);
      a.ground(30, 33, 11); a.crow(31, 7, 50);
      a.plat(37, 11, 3, 'x', 80, 0.022);
      a.fish(36, 42, 8);
      a.ground(46, 60, 13);
      a.robot(50); a.mouse(56);
      a.row(52, 55, 9, CRATE); a.set(53, 9, GIFT_MULTI);
      a.ground(64, 67, 11);
      a.fish(68, 70, 7);
      a.ground(71, 74, 9);
      a.ground(78, 100, 12);
      a.check(80);
      a.robot(86); a.crow(92, 7, 70); a.mouse(96);
      a.plat(103, 10, 2, 'y', 80, 0.03, 0);
      a.plat(107, 8, 2, 'y', 80, 0.03, Math.PI);
      a.ground(111, 130, 10);
      a.row(117, 119, 9, CACTUS);
      a.mouse(124); a.fish(116, 120, 6);
      a.ground(131, 160);
      a.robot(136); a.robot(146);
      a.row(139, 144, 10, CRATE); a.set(141, 10, GIFT_NIP); a.set(143, 10, GIFT_FISH);
      a.crow(150, 9, 60); a.crow(156, 7, 60);
      a.ground(161, 163, 16); a.row(161, 163, 15, CACTUS);
      a.ground(164, 180);
      a.mouse(168); a.mouse(172);
      a.cushion(179);
      a.fish(181, 186, 5);
      a.ground(187, 219);
      a.robot(192);
      a.stairs(195, 7, 1);
      a.goal(208);
    },
  },
  {
    id: '2-1', name: '雨天港口', theme: 'harbor', w: 210, time: 320, goalLabel: '港口倉庫',
    tip: '海裡的飛魚會突然跳出來！踩過的木板會掉下去，要快！',
    build(a) {
      a.ground(0, 20);
      a.row(8, 12, 10, CRATE); a.set(9, 10, GIFT_NIP); a.set(11, 10, GIFT_FISH);
      a.crab(16);
      a.jfish(22.5, 150, 30);
      a.ground(25, 45);
      a.gull(32, 8, 70); a.crab(38); a.crab(42);
      a.fish(26, 30, 11);
      a.fall(48, 12, 2); a.fall(52, 11, 2); a.fall(56, 12, 2);
      a.fish(52, 53, 9);
      a.jfish(50.5, 170, 60); a.jfish(54.5, 170, 140);
      a.ground(59, 85);
      a.check(62);
      a.row(66, 70, 10, CRATE); a.set(68, 10, GIFT_NIP); a.set(69, 6, GIFT_LIFE);
      a.crab(74); a.crab(77); a.gull(80, 9, 60);
      a.stairs(82, 3, 1);
      a.fish(86, 90, 8);
      a.jfish(88, 140, 30);
      a.ground(91, 120);
      a.row(96, 99, 11, AWNING); a.row(101, 104, 8, AWNING); a.fish(101, 104, 6);
      a.crab(98); a.crab(108); a.robot(114);
      a.plat(124, 12, 3, 'x', 64, 0.025);
      a.fall(131, 11, 2);
      a.plat(136, 10, 3, 'y', 48, 0.03);
      a.fall(141, 11, 2);
      a.jfish(129.5, 130, 0); a.jfish(139.5, 160, 50);
      a.fish(131, 132, 9); a.fish(141, 142, 9);
      a.ground(145, 209);
      a.gull(150, 8, 80); a.crab(155); a.crab(163);
      a.row(158, 162, 10, CRATE); a.set(160, 10, GIFT_BELL);
      a.robot(168);
      a.stairs(180, 5, 1);
      a.goal(195);
    },
  },
  {
    id: '2-2', name: '雪夜屋頂', theme: 'snow', w: 210, time: 320, goalLabel: '暖暖小屋',
    tip: '冰面很滑，提早煞車！小心頭上的冰柱和滾下來的雪球怪',
    build(a) {
      a.ground(0, 25);
      a.row(8, 11, 10, CRATE); a.set(9, 10, GIFT_NIP); a.set(10, 10, GIFT_FISH);
      a.row(14, 19, 14, ICE);
      a.mouse(17);
      a.fill(21, 7, 25, 7, STONE); a.icicle(22, 8); a.icicle(24, 8);
      a.ground(29, 55);
      a.row(29, 36, 14, ICE);
      a.snowball(40); a.mouse(46);
      a.row(43, 47, 10, CRATE); a.set(45, 10, GIFT_MULTI);
      a.fill(50, 11, 51, 13, STONE);
      a.fill(52, 6, 55, 6, STONE); a.icicle(53, 7); a.icicle(55, 7);
      a.plat(58, 11, 2, 'x', 48, 0.03);
      a.ground(62, 90);
      a.check(64);
      a.snowball(72); a.snowball(80);
      a.row(70, 73, 11, ICE); a.row(75, 78, 8, ICE); a.fish(75, 78, 6);
      a.crow(84, 8, 60);
      a.fill(85, 6, 89, 6, STONE); a.icicle(86, 7); a.icicle(88, 7);
      a.fall(92, 12, 2);
      a.ground(96, 130);
      a.row(96, 105, 14, ICE);
      a.mouse(100); a.snowball(110); a.robot(118);
      a.row(112, 116, 10, CRATE); a.set(114, 10, GIFT_NIP); a.set(115, 6, GIFT_LIFE);
      a.fill(122, 12, 123, 13, STONE);
      a.plat(133, 10, 2, 'y', 64, 0.028); a.plat(138, 9, 2, 'y', 64, 0.028, Math.PI);
      a.ground(142, 209);
      a.snowball(150); a.mouse(156); a.mouse(162);
      a.row(158, 162, 10, CRATE); a.set(160, 10, GIFT_BELL);
      a.fill(166, 6, 170, 6, STONE); a.icicle(167, 7); a.icicle(169, 7);
      a.row(172, 180, 14, ICE);
      a.crow(176, 8, 60);
      a.stairs(184, 5, 1);
      a.goal(196);
    },
  },
  {
    id: '2-3', name: '鼠王倉庫', theme: 'warehouse', w: 200, time: 400, goalLabel: '倉庫後門',
    tip: '鼠王出現了！踩牠的頭 3 次，或用毛線球打牠！',
    bossName: '鼠王', bossMsg: ['鼠王出現了！', '打倒鼠王了！', '鼠王逃回起司城堡了…追上去！'],
    build(a) {
      a.ground(0, 30);
      a.row(7, 11, 10, CRATE); a.set(8, 10, GIFT_NIP); a.set(10, 10, GIFT_NIP);
      a.mouse(15); a.mouse(18); a.mouse(21);
      a.fill(24, 12, 25, 13, CRATE);
      a.robot(28);
      a.ground(34, 60);
      a.row(36, 40, 11, AWNING); a.row(42, 46, 8, AWNING); a.fish(42, 46, 6);
      a.mouse(38); a.mouse(44); a.robot(50); a.mouse(55);
      a.fill(57, 11, 58, 13, STONE);
      a.fall(63, 12, 2); a.fall(67, 11, 2);
      a.ground(71, 100);
      a.row(74, 78, 10, CRATE); a.set(76, 10, GIFT_MULTI);
      a.crow(80, 8, 70); a.robot(84); a.mouse(88); a.mouse(91);
      a.fill(94, 11, 95, 13, CRATE);
      a.plat(104, 11, 3, 'x', 64, 0.025);
      a.ground(111, 199);
      a.mouse(116); a.robot(121); a.mouse(127);
      a.row(124, 128, 10, CRATE); a.set(126, 10, GIFT_BELL);
      a.crow(132, 8, 60);
      a.row(134, 137, 10, CRATE); a.set(135, 10, GIFT_NIP);
      a.check(142);
      a.fish(146, 152, 11);
      a.arena(160, 189); a.boss(181, { hp: 10, noJump: true });   // 2-3：會走路、丟起司，不會跳
      a.row(166, 168, 10, AWNING); a.row(181, 183, 10, AWNING);
      a.goal(192);
    },
  },
  {
    id: '3-1', name: '下水道探險', theme: 'sewer', w: 210, time: 330, goalLabel: '下水道出口',
    tip: '黑暗中的蝙蝠會俯衝下來！跳起來踩牠，或用毛線球打',
    build(a) {
      a.ceiling(0, 209);
      a.ground(0, 22);
      a.row(7, 11, 10, CRATE); a.set(8, 10, GIFT_NIP); a.set(10, 10, GIFT_FISH);
      a.mouse(14); a.bat(18, 2);
      a.jfish(24.5, 150, 40);
      a.ground(27, 48);
      a.bat(31, 2); a.mouse(35); a.mouse(38);
      a.row(40, 44, 10, CRATE); a.set(42, 10, GIFT_MULTI);
      a.bat(45, 2);
      a.fill(47, 12, 48, 13, STONE);
      a.fall(51, 12, 2); a.fall(55, 11, 2);
      a.jfish(53.5, 160, 80);
      a.fish(55, 56, 9);
      a.ground(59, 88);
      a.check(61);
      a.robot(66); a.bat(70, 2); a.bat(76, 2);
      a.row(72, 75, 11, AWNING); a.row(77, 80, 8, AWNING); a.fish(77, 80, 6); a.set(79, 4, GIFT_LIFE);
      a.mouse(83); a.mouse(86);
      a.plat(91, 12, 3, 'x', 64, 0.025);
      a.fish(91, 96, 9);
      a.jfish(94.5, 140, 20);
      a.ground(99, 130);
      a.row(103, 107, 10, CRATE); a.set(105, 10, GIFT_NIP);
      a.bat(108, 2); a.robot(112); a.mouse(116); a.bat(120, 2);
      a.fill(124, 12, 125, 13, STONE);
      a.mouse(128);
      a.plat(133, 11, 2, 'y', 64, 0.03); a.plat(138, 10, 2, 'y', 64, 0.03, Math.PI);
      a.jfish(136, 150, 60);
      a.ground(142, 209);
      a.bat(148, 2); a.mouse(152); a.mouse(155);
      a.row(156, 160, 10, CRATE); a.set(158, 10, GIFT_BELL);
      a.bat(163, 2); a.bat(167, 2); a.robot(171);
      a.stairs(178, 5, 1);
      a.fish(183, 187, 8);
      a.goal(192);
    },
  },
  {
    id: '3-2', name: '楓葉山道', theme: 'autumn', w: 220, time: 330, goalLabel: '山頂茶屋',
    tip: '刺刺的栗子會滾下山坡，不能踩！高台要靠彈跳坐墊才上得去',
    build(a) {
      a.ground(0, 24);
      a.row(8, 12, 10, CRATE); a.set(9, 10, GIFT_NIP); a.set(11, 10, GIFT_FISH);
      a.mouse(16); a.chestnut(22);
      a.ground(25, 34, 12);
      a.fish(26, 30, 10); a.crow(31, 7, 60);
      a.ground(35, 50, 10);
      a.row(39, 42, 6, CRATE); a.set(40, 6, GIFT_MULTI);
      a.chestnut(46); a.mouse(48);
      a.ground(55, 77);
      a.check(57);
      a.row(60, 63, 11, AWNING); a.row(65, 68, 8, AWNING); a.fish(65, 68, 6);
      a.mouse(62); a.chestnut(70);
      a.cushion(75);
      a.ground(78, 96, 8);
      a.fish(79, 84, 6);
      a.mouse(85); a.crow(89, 4, 60); a.chestnut(93);
      a.plat(99, 9, 3, 'x', 64, 0.025);
      a.ground(105, 125);
      a.row(108, 112, 10, CRATE); a.set(110, 10, GIFT_NIP); a.set(111, 6, GIFT_LIFE);
      a.chestnut(116); a.mouse(119); a.mouse(122);
      a.fall(127, 12, 2); a.fall(131, 11, 2); a.fall(135, 12, 2);
      a.fish(131, 132, 9);
      a.ground(138, 160);
      a.check(140);
      a.stairs(146, 4, 1); a.stairs(150, 4, -1);
      a.crow(152, 6, 50); a.chestnut(157);
      a.plat(163, 11, 2, 'y', 64, 0.028);
      a.ground(167, 219);
      a.mouse(172); a.chestnut(180); a.robot(185);
      a.row(175, 179, 10, CRATE); a.set(177, 10, GIFT_BELL);
      a.stairs(196, 6, 1);
      a.fish(197, 201, 6);
      a.goal(207);
    },
  },
  {
    id: '3-3', name: '起司工廠大逃亡', theme: 'factory', w: 210, time: 300, goalLabel: '城堡後門',
    tip: '鼠王的機械鼠車追來了！畫面會自己往前，被追上就輸了。逆向輸送帶要用衝的！',
    feature: '大逃亡！畫面自動捲動＋輸送帶',
    build(a) {
      a.scroll(7, 1.5);
      a.ground(0, 30);
      a.row(9, 13, 10, CRATE); a.set(10, 10, GIFT_NIP); a.set(12, 10, GIFT_FISH);
      a.belt(16, 25, 14, 1); a.fish(17, 24, 12);
      a.mouse(27);
      a.ground(34, 56);
      a.belt(38, 46, 14, -1); a.robot(43); a.fish(38, 46, 11);
      a.row(48, 51, 10, CRATE); a.set(50, 10, GIFT_MULTI);
      a.mouse(54);
      a.fall(59, 12, 2); a.fall(63, 11, 2);
      a.ground(67, 92);
      a.check(69);
      a.belt(72, 76, 10, 1); a.belt(79, 83, 8, -1); a.fish(79, 83, 6);
      a.robot(80); a.mouse(86);
      a.fill(89, 12, 90, 13, STONE);
      a.belt(94, 97, 12, 1);
      a.ground(100, 128);
      a.belt(103, 108, 14, 1);
      a.row(105, 109, 10, CRATE); a.set(107, 10, GIFT_NIP); a.set(108, 6, GIFT_LIFE);
      a.robot(112); a.mouse(116); a.mouse(119);
      a.belt(121, 127, 14, -1);
      a.fall(130, 12, 2);
      a.ground(134, 162);
      a.check(136);
      a.row(139, 144, 10, AWNING); a.fish(139, 144, 8);
      a.robot(142); a.mouse(148);
      a.belt(150, 156, 14, 1); a.robot(154);
      a.row(157, 160, 10, CRATE); a.set(159, 10, GIFT_BELL);
      a.ground(166, 209);
      a.belt(168, 176, 14, -1); a.mouse(172); a.robot(179);
      a.stairs(184, 5, 1);
      a.goal(196);
    },
  },
  {
    id: '3-4', name: '起司城堡', theme: 'castle', w: 200, time: 400, goalLabel: '家',
    tip: '鼠王變強了，還會叫小老鼠幫忙。打倒牠就能回家！',
    bossName: '鼠王・最終決戰', bossMsg: ['鼠王：「這次不會輸了！」', '打倒鼠王了！', '咦？天上有飛碟…小貓湯圓被抓走了！'],
    build(a) {
      a.ground(0, 24);
      a.row(7, 11, 10, CRATE); a.set(8, 10, GIFT_NIP); a.set(10, 10, GIFT_NIP);
      a.mouse(14);
      a.row(17, 21, 3, STONE); a.bat(19, 4);
      a.robot(22);
      a.ground(28, 50);
      a.fill(32, 12, 33, 13, STONE); a.mouse(36); a.mouse(39);
      a.row(41, 45, 10, CRATE); a.set(43, 10, GIFT_MULTI);
      a.robot(46);
      a.fill(48, 11, 50, 13, STONE);
      a.fall(53, 12, 2); a.fall(57, 11, 2); a.fall(61, 12, 2);
      a.fish(57, 58, 9);
      a.ground(64, 90);
      a.check(66);
      a.row(70, 74, 3, STONE); a.bat(72, 4);
      a.robot(75); a.mouse(79); a.mouse(82);
      a.row(77, 80, 10, AWNING); a.fish(77, 80, 8);
      a.crow(86, 8, 70);
      a.plat(93, 11, 3, 'x', 80, 0.022);
      a.fish(93, 98, 8);
      a.ground(101, 130);
      a.row(104, 108, 10, CRATE); a.set(106, 10, GIFT_NIP); a.set(107, 6, GIFT_LIFE);
      a.robot(112); a.mouse(116);
      a.row(118, 122, 3, STONE); a.bat(120, 4);
      a.mouse(124);
      a.row(126, 129, 10, CRATE); a.set(127, 10, GIFT_BELL);
      a.plat(133, 10, 2, 'y', 64, 0.03); a.plat(137, 9, 2, 'y', 64, 0.03, Math.PI);
      a.ground(141, 199);
      a.check(144);
      a.row(147, 150, 10, CRATE); a.set(148, 10, GIFT_NIP); a.set(149, 10, GIFT_FISH);
      a.fish(151, 155, 11);
      a.arena(160, 189); a.boss(181, { hp: 14, final: true, noJump: true, topThrow: true });   // 3-4：走路、丟起司、叫小老鼠，不會跳
      a.row(165, 167, 10, AWNING); a.row(173, 176, 7, AWNING); a.row(181, 183, 10, AWNING);
      a.goal(192);
    },
  },
  // ===== 世界 4：新的冒險（鼠博士抓走了小貓湯圓） =====
  {
    id: '4-1', name: '月光天文台', theme: 'moon', w: 200, time: 300, gravity: 0.55, goalLabel: '天文台',
    tip: '小貓湯圓被鼠博士抓走了！月球重力很小，跳得又高又遠',
    build(a) {
      a.ground(0, 22);
      a.row(9, 13, 10, CRATE); a.set(10, 10, GIFT_NIP); a.set(12, 10, GIFT_FISH);
      a.fish(15, 19, 5); a.mouse(18);
      a.fish(24, 29, 6);
      a.ground(31, 52);
      a.fill(36, 8, 37, 13, STONE); a.fish(36, 37, 6);
      a.robot(41); a.mouse(45);
      a.fill(48, 7, 49, 13, STONE); a.set(48, 3, GIFT_LIFE);
      a.plat(55, 10, 2, 'y', 80, 0.02);
      a.ground(60, 90);
      a.check(62);
      a.row(66, 70, 9, CRATE); a.set(68, 9, GIFT_MULTI);
      a.row(66, 70, 4, AWNING); a.fish(66, 70, 2);
      a.mouse(72); a.robot(76); a.mouse(80);
      a.fill(84, 7, 86, 13, STONE);
      a.fish(92, 98, 4); a.crow(95, 6, 80);
      a.ground(100, 130);
      a.row(104, 108, 10, CRATE); a.set(106, 10, GIFT_NIP);
      a.robot(110); a.mouse(114); a.mouse(117);
      a.fill(121, 9, 122, 13, STONE); a.fill(126, 8, 127, 13, STONE);
      a.fish(130, 136, 4);
      a.ground(138, 199);
      a.check(141);
      a.row(146, 150, 10, CRATE); a.set(148, 10, GIFT_BELL);
      a.robot(152); a.mouse(156); a.crow(160, 5, 60); a.mouse(163);
      a.stairs(170, 6, 1);
      a.fish(171, 176, 3);
      a.goal(184);
    },
  },
  {
    id: '4-2', name: '颱風海岸', theme: 'storm', w: 210, time: 330, wind: 1.1, goalLabel: '避風小屋',
    tip: '颱風來了！強風一陣一陣吹，逆風的時候跳不遠，可以等風停再跳',
    build(a) {
      a.ground(0, 26);
      a.row(8, 12, 10, CRATE); a.set(9, 10, GIFT_NIP); a.set(11, 10, GIFT_FISH);
      a.crab(17); a.mouse(22);
      a.jfish(28.5, 150, 30);
      a.ground(31, 50);
      a.fill(35, 12, 36, 13, STONE); a.crab(40); a.gull(44, 8, 70);
      a.row(42, 46, 10, CRATE); a.set(44, 10, GIFT_MULTI);
      a.ground(55, 80);
      a.check(57);
      a.row(61, 64, 11, AWNING); a.row(66, 69, 8, AWNING); a.fish(66, 69, 6);
      a.crab(63); a.mouse(71); a.crab(75);
      a.fall(83, 12, 2); a.fall(87, 11, 2);
      a.jfish(85.5, 160, 70);
      a.ground(91, 120);
      a.row(95, 99, 10, CRATE); a.set(97, 10, GIFT_NIP); a.set(98, 6, GIFT_LIFE);
      a.gull(103, 7, 80); a.crab(106); a.mouse(110); a.crab(114);
      a.fill(117, 11, 118, 13, STONE);
      a.plat(123, 11, 3, 'x', 64, 0.025);
      a.ground(131, 160);
      a.check(133);
      a.crab(138); a.gull(142, 8, 60); a.mouse(146);
      a.row(148, 152, 10, CRATE); a.set(150, 10, GIFT_BELL);
      a.fill(156, 12, 157, 13, STONE);
      a.jfish(162, 140, 20);
      a.ground(164, 209);
      a.crab(170); a.mouse(175); a.crab(180);
      a.stairs(186, 5, 1);
      a.fish(187, 191, 7);
      a.goal(196);
    },
  },
  {
    id: '4-3', name: '海底樂園', theme: 'underwater', w: 210, time: 330, swim: true, goalLabel: '珊瑚城',
    tip: '在水裡按「跳」可以一直往上游！軟軟的水母不能踩，要繞過去',
    build(a) {
      a.ground(0, 30);
      a.row(8, 12, 9, CRATE); a.set(9, 9, GIFT_NIP); a.set(11, 9, GIFT_FISH);
      a.fish(14, 18, 6); a.crab(20);
      a.jelly(24, 7, 2);
      a.fill(28, 0, 29, 5, STONE); a.fill(28, 11, 29, 13, STONE);
      a.jelly(33, 9, 2); a.fish(31, 35, 5);
      a.ground(36, 60);
      a.crab(40); a.jelly(44, 6, 2); a.crab(48);
      a.fill(52, 0, 53, 6, STONE); a.fill(52, 12, 53, 13, STONE);
      a.jelly(56, 9, 1);
      a.check(58);
      a.jelly(62, 7, 2); a.jelly(66, 10, 2); a.fish(62, 66, 4);
      a.ground(68, 100);
      a.row(72, 76, 9, CRATE); a.set(74, 9, GIFT_MULTI); a.set(75, 4, GIFT_LIFE);
      a.crab(78); a.jelly(82, 8, 3); a.crab(86);
      a.fill(90, 0, 91, 4, STONE); a.fill(90, 10, 91, 13, STONE);
      a.jelly(93, 7, 2);
      a.fill(96, 0, 97, 7, STONE); a.fill(96, 12, 97, 13, STONE);
      a.jelly(103, 6, 2); a.jelly(106, 10, 2);
      a.ground(108, 140);
      a.check(110);
      a.crab(115); a.jelly(118, 8, 2); a.crab(122);
      a.row(125, 129, 9, CRATE); a.set(127, 9, GIFT_BELL);
      a.fill(133, 0, 134, 6, STONE); a.fill(133, 11, 134, 13, STONE); a.jelly(137, 8, 3);
      a.jelly(143, 7, 3); a.fish(141, 147, 5);
      a.ground(148, 209);
      a.crab(154); a.jelly(158, 7, 2); a.crab(162); a.jelly(166, 9, 2);
      a.fill(170, 0, 171, 5, STONE); a.fill(170, 11, 171, 13, STONE);
      a.crab(176);
      a.fish(178, 184, 8);
      a.goal(192);
    },
  },
  {
    id: '4-4', name: '停電的夜市', theme: 'night', w: 210, time: 330, dark: true, goalLabel: '夜市出口',
    tip: '夜市停電了！只看得到貓咪和燈籠旁邊，打雷閃電的時候會亮一下',
    build(a) {
      a.ground(0, 28);
      a.lamp(4, 13); a.row(8, 12, 10, CRATE); a.set(9, 10, GIFT_NIP); a.set(11, 10, GIFT_FISH);
      a.lamp(15, 13); a.mouse(18); a.mouse(22);
      a.lamp(27, 13);
      a.ground(33, 56);
      a.lamp(34, 13); a.bat(38, 3); a.robot(42);
      a.row(44, 48, 10, CRATE); a.set(46, 10, GIFT_MULTI);
      a.mouse(50); a.fill(53, 12, 54, 13, STONE); a.lamp(56, 13);
      a.ground(62, 90);
      a.check(64);
      a.bat(68, 3); a.row(70, 73, 11, AWNING); a.row(75, 78, 8, AWNING); a.fish(75, 78, 6); a.lamp(77, 7);
      a.mouse(81); a.robot(85); a.lamp(89, 13);
      a.fall(93, 12, 2); a.fall(97, 11, 2);
      a.ground(101, 130);
      a.lamp(103, 13); a.row(106, 110, 10, CRATE); a.set(108, 10, GIFT_NIP); a.set(109, 6, GIFT_LIFE);
      a.bat(112, 3); a.mouse(115); a.robot(119); a.lamp(122, 13); a.bat(125, 3);
      a.lamp(129, 13);
      a.plat(134, 11, 3, 'x', 64, 0.025);
      a.ground(141, 209);
      a.check(143); a.lamp(146, 13);
      a.mouse(150); a.bat(154, 3); a.robot(158); a.lamp(160, 13);
      a.row(162, 166, 10, CRATE); a.set(164, 10, GIFT_BELL);
      a.mouse(169); a.mouse(172); a.lamp(176, 13);
      a.stairs(180, 5, 1); a.lamp(187, 13);
      a.goal(194);
    },
  },
  {
    id: '4-5', name: '迷宮花園', theme: 'garden', w: 200, time: 360, goalLabel: '花園小屋',
    tip: '終點的大門鎖住了！先在花園裡找到金鑰匙，大門才會打開',
    build(a) {
      a.ground(0, 40);
      a.row(8, 12, 10, CRATE); a.set(9, 10, GIFT_NIP); a.set(11, 10, GIFT_FISH);
      a.mouse(15);
      a.cushion(20); a.fill(21, 9, 22, 13, GROUND); a.fish(21, 22, 7);
      a.mouse(27); a.crow(30, 7, 60);
      a.fill(34, 0, 35, 10, GROUND); a.fish(32, 37, 12);
      a.ground(45, 82);
      a.check(47);
      a.stairs(52, 4, 1); a.fill(56, 10, 59, 13, GROUND); a.stairs(60, 4, -1); a.fish(56, 59, 8);
      a.row(66, 70, 10, CRATE); a.set(68, 10, GIFT_MULTI);
      a.mouse(72); a.robot(76);
      a.fill(80, 0, 81, 10, GROUND);
      a.plat(85, 11, 2, 'x', 48, 0.03);
      a.ground(90, 122);
      a.cushion(97); a.fill(98, 8, 100, 13, GROUND); a.fish(98, 100, 6);
      a.mouse(104); a.crow(108, 8, 60); a.robot(112);
      a.row(114, 118, 10, CRATE); a.set(116, 10, GIFT_NIP); a.set(117, 6, GIFT_LIFE);
      a.fall(124, 12, 2);
      a.ground(128, 199);
      a.check(130);
      a.mouse(136); a.robot(141);
      a.row(147, 150, 11, AWNING); a.row(152, 155, 8, AWNING); a.row(157, 161, 5, AWNING);
      a.fish(152, 155, 6); a.key(159, 3);
      a.row(165, 169, 10, CRATE); a.set(167, 10, GIFT_BELL);
      a.mouse(166); a.robot(172); a.mouse(177);
      a.lock(185);
      a.goal(190);
    },
  },
  // ===== 世界 5：鼠博士的天空 =====
  {
    id: '5-1', name: '清晨倒數', theme: 'dawn', w: 200, time: 60, clockBonus: 15, goalLabel: '早餐店',
    tip: '時間很少！一路吃鬧鐘可以加時間，用衝的跑到早餐店',
    build(a) {
      a.ground(0, 34);
      a.row(8, 12, 10, CRATE); a.set(10, 10, GIFT_NIP);
      a.clock(16, 11); a.mouse(20); a.fish(22, 26, 11);
      a.fill(29, 12, 30, 13, STONE);
      a.clock(33, 9);
      a.ground(39, 70);
      a.mouse(44); a.robot(49); a.clock(52, 10);
      a.row(55, 58, 10, AWNING); a.clock(57, 8);
      a.mouse(61); a.crow(65, 8, 60);
      a.ground(75, 110);
      a.check(77);
      a.clock(80, 11); a.row(84, 88, 10, CRATE); a.set(86, 10, GIFT_MULTI);
      a.mouse(90); a.mouse(93); a.robot(97);
      a.fill(100, 12, 101, 13, STONE); a.clock(104, 11);
      a.plat(113, 11, 3, 'x', 48, 0.03);
      a.ground(119, 160);
      a.clock(122, 11); a.crow(127, 8, 70); a.mouse(131); a.robot(135);
      a.check(137);
      a.row(139, 143, 11, AWNING); a.clock(141, 9);
      a.mouse(147); a.mouse(150);
      a.fill(154, 12, 155, 13, STONE); a.clock(158, 11);
      a.ground(164, 199);
      a.clock(167, 11); a.mouse(171);
      a.stairs(176, 4, 1); a.fish(177, 180, 8);
      a.goal(186);
    },
  },
  {
    id: '5-2', name: '霓虹節奏街', theme: 'neon', w: 210, time: 330, rhythm: 90, goalLabel: '音樂盒小屋',
    tip: '粉紅色和藍色的音符方塊會跟著節拍輪流出現！方塊一閃一閃就快消失了',
    build(a) {
      a.ground(0, 26);
      a.row(8, 12, 10, CRATE); a.set(9, 10, GIFT_NIP); a.set(11, 10, GIFT_FISH);
      a.mouse(16);
      a.rhythm(18, 21, 10, 'A'); a.fish(18, 21, 8);
      a.mouse(23);
      a.rhythm(28, 31, 13, 'A'); a.rhythm(33, 36, 12, 'B');
      a.ground(38, 62);
      a.robot(42); a.mouse(46);
      a.row(48, 52, 10, CRATE); a.set(50, 10, GIFT_MULTI);
      a.rhythm(54, 57, 10, 'B'); a.rhythm(58, 61, 7, 'A'); a.fish(58, 61, 5); a.set(60, 3, GIFT_LIFE);
      a.rhythm(64, 66, 12, 'A'); a.rhythm(68, 70, 11, 'B'); a.rhythm(72, 74, 12, 'A');
      a.ground(76, 104);
      a.check(78);
      a.mouse(82); a.robot(86); a.crow(90, 8, 60); a.mouse(94);
      a.fill(97, 12, 98, 13, STONE);
      a.rhythm(106, 108, 12, 'B'); a.rhythm(110, 112, 10, 'A'); a.rhythm(114, 116, 12, 'B'); a.rhythm(118, 119, 11, 'A');
      a.fish(110, 112, 8);
      a.ground(121, 150);
      a.robot(126); a.mouse(130); a.mouse(133);
      a.row(136, 140, 10, CRATE); a.set(138, 10, GIFT_BELL);
      a.check(143);
      a.rhythm(152, 154, 12, 'A'); a.rhythm(156, 158, 12, 'B'); a.rhythm(160, 162, 12, 'A');
      a.ground(164, 209);
      a.mouse(170); a.robot(175); a.mouse(179);
      a.stairs(184, 5, 1);
      a.fish(185, 189, 8);
      a.goal(196);
    },
  },
  {
    id: '5-3', name: '紙箱船漂流', theme: 'river', w: 220, time: 360, goalLabel: '河岸小屋',
    tip: '跳上紙箱船就會自己往前漂！河裡有石頭擋路，要跳起來越過去再落回船上',
    build(a) {
      a.ground(0, 24);
      a.row(8, 12, 10, CRATE); a.set(9, 10, GIFT_NIP); a.set(11, 10, GIFT_FISH);
      a.mouse(17); a.crab(21);
      a.raft(25, 14, 4, 62, 1.3);
      a.fill(38, 13, 38, 16, STONE); a.fish(37, 39, 10);
      a.jfish(45, 150, 40);
      a.fill(51, 13, 51, 16, STONE);
      a.gull(55, 8, 70);
      a.ground(62, 88);
      a.check(64);
      a.crab(68); a.mouse(72);
      a.row(74, 78, 10, CRATE); a.set(76, 10, GIFT_MULTI);
      a.raft(89, 14, 4, 128, 1.5);
      a.fill(100, 13, 100, 16, STONE); a.fish(104, 108, 10);
      a.jfish(106, 140, 20);
      a.fill(112, 12, 112, 16, STONE); a.gull(117, 7, 60);
      a.fill(122, 13, 122, 16, STONE);
      a.ground(128, 158);
      a.check(130);
      a.row(134, 138, 10, CRATE); a.set(136, 10, GIFT_NIP); a.set(137, 6, GIFT_LIFE);
      a.crab(140); a.mouse(144); a.crab(149);
      a.raft(159, 14, 4, 196, 1.6);
      a.fill(168, 13, 168, 16, STONE); a.fill(175, 12, 175, 16, STONE);
      a.jfish(180, 130, 50); a.fill(186, 13, 186, 16, STONE);
      a.gull(190, 8, 60);
      a.ground(196, 219);
      a.mouse(201);
      a.goal(206);
    },
  },
  {
    id: '5-4', name: '砲台要塞', theme: 'fortress', w: 210, time: 360, goalLabel: '要塞後門',
    tip: '鼠博士的砲台會發射罐頭砲彈！跳過去或踩它，也可以站在砲台上面',
    build(a) {
      a.ground(0, 30);
      a.row(7, 11, 10, CRATE); a.set(8, 10, GIFT_NIP); a.set(10, 10, GIFT_FISH);
      a.mouse(16);
      a.cannon(25, 13, -1, 170, 40);
      a.fill(28, 11, 29, 13, STONE); a.cannon(29, 10, -1, 200, 0);
      a.ground(35, 64);
      a.robot(40); a.mouse(44); a.cannon(47, 13, -1, 150, 30);
      a.row(50, 54, 10, CRATE); a.set(52, 10, GIFT_MULTI);
      a.fill(58, 10, 59, 13, STONE); a.cannon(59, 9, -1, 180, 90);
      a.mouse(62);
      a.fall(67, 12, 2); a.fall(71, 11, 2);
      a.ground(75, 105);
      a.check(77);
      a.cannon(84, 13, -1, 140, 0);
      a.row(88, 91, 10, AWNING); a.fish(88, 91, 8);
      a.robot(93); a.mouse(97);
      a.fill(100, 11, 101, 13, STONE); a.cannon(101, 10, -1, 160, 40);
      a.ground(110, 140);
      a.row(112, 116, 10, CRATE); a.set(114, 10, GIFT_NIP); a.set(115, 6, GIFT_LIFE);
      a.cannon(118, 13, -1, 130, 20); a.mouse(121);
      a.fill(124, 12, 125, 13, STONE); a.cannon(125, 11, -1, 160, 100);
      a.robot(130); a.cannon(138, 13, -1, 120, 0);
      a.plat(144, 11, 3, 'x', 64, 0.025);
      a.ground(151, 209);
      a.check(153);
      a.set(160, 13, STONE); a.cannon(160, 12, -1, 140, 50);
      a.row(163, 167, 10, CRATE); a.set(165, 10, GIFT_BELL);
      a.mouse(170); a.cannon(176, 13, -1, 110, 0); a.robot(180);
      a.fill(184, 10, 185, 13, STONE); a.cannon(185, 9, -1, 150, 70);
      a.goal(196);
    },
  },
  {
    id: '5-5', name: '雲端決戰', theme: 'sky', w: 200, time: 400, goalLabel: '家',
    tip: '最終決戰！鼠博士的飛碟會丟炸彈，等它降下來的時候跳上去踩它！',
    bossName: '鼠博士的飛碟', bossMsg: ['鼠博士：「嘿嘿，抓得到我嗎？」', '打倒鼠博士了！', '湯圓得救了！一起回家吧！'],
    build(a) {
      a.ground(0, 22);
      a.row(7, 11, 10, CRATE); a.set(8, 10, GIFT_NIP); a.set(10, 10, GIFT_NIP);
      a.mouse(15); a.crow(19, 8, 60);
      a.plat(25, 11, 3, 'x', 48, 0.03);
      a.ground(31, 52);
      a.robot(36); a.mouse(40);
      a.row(42, 46, 10, CRATE); a.set(44, 10, GIFT_MULTI);
      a.cannon(50, 13, -1, 160, 40);
      a.fall(55, 12, 2); a.fall(59, 11, 2); a.fall(63, 12, 2);
      a.fish(59, 60, 9);
      a.ground(67, 95);
      a.check(69);
      a.gull(75, 7, 80); a.mouse(78); a.robot(83);
      a.row(85, 88, 10, AWNING); a.row(89, 92, 7, AWNING); a.fish(89, 92, 5); a.set(91, 3, GIFT_LIFE);
      a.plat(98, 10, 2, 'y', 64, 0.03); a.plat(102, 9, 2, 'y', 64, 0.03, Math.PI);
      a.ground(106, 135);
      a.row(110, 114, 10, CRATE); a.set(112, 10, GIFT_NIP);
      a.crow(117, 8, 70); a.mouse(120); a.robot(124);
      a.row(127, 129, 10, CRATE); a.set(128, 10, GIFT_BELL);
      a.cannon(132, 13, -1, 140, 0);
      a.fall(138, 12, 2); a.fall(142, 11, 2);
      a.ground(146, 199);
      a.check(148);
      a.row(151, 155, 10, CRATE); a.set(152, 10, GIFT_NIP); a.set(154, 10, GIFT_FISH);
      a.arena(160, 189); a.ufo(178, { hp: 8 });
      a.row(165, 168, 10, AWNING); a.row(181, 184, 10, AWNING);
      a.goal(192);
    },
  },
];

// 每一關的主要玩法（顯示在關卡開始畫面）
const FEATURES = {
  '1-1': '基本功！踩老鼠、頂驚喜箱、收集小魚乾',
  '1-2': '彈跳坐墊跳超高＋小心刺刺的仙人掌',
  '1-3': '毛線球射擊！打倒踩不死的掃地機器人',
  '2-1': '會掉落的木板＋從海裡跳出來的飛魚',
  '2-2': '滑溜溜的冰面＋頭上會掉下來的冰柱',
  '2-3': '魔王戰！打倒鼠王',
  '3-1': '黑暗下水道＋會俯衝的蝙蝠',
  '3-2': '登山！高低起伏的山路＋滾下來的刺栗子',
  '3-4': '魔王戰！鼠王會叫小老鼠幫忙',
  '4-1': '低重力！在月球上跳得又高又遠',
  '4-2': '颱風強風！一陣順風、一陣逆風',
  '4-3': '游泳關卡！在海底自由游來游去',
  '4-4': '停電了！只有燈籠和貓咪身邊看得到',
  '4-5': '找鑰匙！拿到金鑰匙才能打開終點大門',
  '5-1': '跟時間賽跑！吃鬧鐘可以加時間',
  '5-2': '節奏方塊！兩種顏色的方塊輪流出現',
  '5-3': '坐紙箱船漂流！跳過河裡的石頭',
  '5-4': '砲台要塞！閃過飛來的罐頭砲彈',
  '5-5': '最終決戰！打倒鼠博士的飛碟',
};
for (const d of LEVELS) d.feature = d.feature || FEATURES[d.id] || '';
LEVELS.forEach((d, i) => { d.easy = i < 10; d.mild = i >= 10; });   // 前 10 關＝簡單模式；後 10 關（4-1 ～ 5-5）＝普通模式（比簡單模式難一點）

// ---------- 遊戲狀態 ----------
const START_LIVES = 4;
const YARN_FIRST = 10;        // 第一次吃到毛線球：10 顆
const YARN_PACK = 5;          // 之後每再吃到一個毛線球：+5 顆（可累加）
const WORLD_OF = i => +LEVELS[i].id.split('-')[0];   // 第幾大關
const Game = {
  state: 'title', levelIndex: 0, lives: 4, fish: 0, score: 0, time: 0, timeAcc: 0,
  level: null, player: null, camX: 0, checkpoint: null, timer: 0, frame: 0, combo: 0,
  power: 0, ammo: 0, titleCam: 0, high: 0, hurried: false, shake: 0, banner: null,
  bellLevels: new Set(),     // 這一輪遊戲裡，開頭藏著幸運貓鈴的關卡（每個大關隨機 1 關）
};
try { Game.high = +(localStorage.getItem('catAdventureHigh') || 0); } catch (e) { Game.high = 0; }
function saveHigh() {
  if (Game.score > Game.high) { Game.high = Game.score; try { localStorage.setItem('catAdventureHigh', String(Game.high)); } catch (e) { /* 忽略 */ } }
}
// ---------- 玩家名稱與排行榜（記在這台裝置的瀏覽器裡） ----------
const BOARD_KEY = 'catAdventureBoard', NAME_KEY = 'catAdventurePlayer';
// 線上排行榜：Firebase Realtime Database 的網址（空白 = 只用這台裝置的本機排行榜）
const ONLINE_BOARD_URL = (typeof window !== 'undefined' && window.CAT_BOARD_URL) || '';
const Online = { list: null, status: ONLINE_BOARD_URL ? 'idle' : 'off' };
const okEntry = r => r && typeof r.n === 'string' && r.n.length >= 1 && r.n.length <= 10 && typeof r.s === 'number' && isFinite(r.s) && r.s >= 0;
function dbUrl(q) { return ONLINE_BOARD_URL.replace(/\/+$/, '') + '/scores.json' + (q || ''); }
function netOpts(o) { o = o || {}; if (typeof AbortController !== 'undefined') { const c = new AbortController(); setTimeout(() => c.abort(), 8000); o.signal = c.signal; } return o; }
// 讀取線上分數最高的 300 筆，整理成「每人一筆最高分」的排名
function fetchOnline() {
  if (!ONLINE_BOARD_URL || typeof fetch !== 'function') return Promise.resolve(null);
  if (Online.status !== 'ok') Online.status = 'loading';
  return fetch(dbUrl('?orderBy=%22s%22&limitToLast=300'), netOpts())
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(obj => { Online.list = rankList(Object.values(obj || {}).filter(okEntry)); Online.status = 'ok'; return Online.list; })
    .catch(() => { Online.status = 'error'; return null; });
}
// 上傳一筆分數（只有名稱、分數、關卡、是否破關、時間）
function postOnline(e) {
  if (!ONLINE_BOARD_URL || typeof fetch !== 'function') return Promise.resolve(false);
  return fetch(dbUrl(), netOpts({ method: 'POST', body: JSON.stringify({ n: e.n, s: e.s, l: e.l, w: e.w, d: { '.sv': 'timestamp' } }) }))
    .then(r => r.ok).catch(() => false);
}
function applyOnline(R, list) {
  const me = list.findIndex(r => r.n === R.name);
  R.list = list.slice(0, 8); R.total = list.length; R.rank = me + 1;
  if (me >= 0) R.best = Math.max(R.best, list[me].s);
  R.src = 'online';
}
Game.name = ''; Game.naming = false; Game.result = null;
try { Game.name = (localStorage.getItem(NAME_KEY) || '').slice(0, 10); } catch (e) { Game.name = ''; }
function loadBoard() {
  try { const a = JSON.parse(localStorage.getItem(BOARD_KEY) || '[]'); return Array.isArray(a) ? a.filter(r => r && typeof r.n === 'string' && isFinite(r.s)) : []; }
  catch (e) { return []; }
}
// 每位玩家只取自己的最高分來排名
function rankList(board) {
  const best = {};
  for (const r of board) if (!best[r.n] || r.s > best[r.n].s) best[r.n] = r;
  return Object.values(best).sort((a, b) => b.s - a.s || a.d - b.d);
}
// ---------- 練習模式（網址加 ?boss=2-3 或 ?level=2-3），分數不列入排行榜 ----------
function parsePractice() {
  try {
    if (typeof location === 'undefined' || !location.search) return null;
    const q = new URLSearchParams(location.search), boss = q.get('boss'), lvl = q.get('level');
    const id = boss || lvl, i = LEVELS.findIndex(d => d.id === id);
    if (i < 0) return null;
    let cp = null;
    if (boss) {
      const L = buildLevel(LEVELS[i]); if (!L.arena) return { i, cp: null, boss: false };
      const before = L.checks.filter(c => c.col < L.arena.x1).map(c => c.col);
      cp = before.length ? Math.max(...before) : L.arena.x1 - 8;
    }
    return { i, cp, boss: !!boss };
  } catch (e) { return null; }
}
Game.practice = parsePractice();
function startPractice() {
  const P = Game.practice;
  startGame();
  Game.levelIndex = P.i; Game.checkpoint = P.cp; loadLevel(P.i);
  input.jump = false; input.fire = false;
}
function practiceLabel() { const P = Game.practice, d = LEVELS[P.i]; return `${d.id} ${d.name}${P.boss ? '・魔王戰' : ''}`; }
function recordScore(won) {
  const name = Game.name || '無名貓', board = loadBoard();
  if (Game.practice) {                                       // 練習不記分，只顯示目前的排行榜
    const ol = Online.status === 'ok' && Online.list, list = ol || rankList(board);
    Game.result = { name, score: Game.score, level: LEVELS[Game.levelIndex].id, won, best: 0, rank: 0, isBest: false, list: list.slice(0, 8), total: list.length, src: 'practice' };
    return Promise.resolve();
  }
  const prevBest = board.filter(r => r.n === name).reduce((m, r) => Math.max(m, r.s), -1);
  const entry = { n: name, s: Game.score, l: LEVELS[Game.levelIndex].id, w: won ? 1 : 0, d: Date.now() };
  board.push(entry);
  board.sort((a, b) => b.s - a.s); board.length = Math.min(board.length, 300);
  try { localStorage.setItem(BOARD_KEY, JSON.stringify(board)); } catch (e) { /* 忽略 */ }
  const list = rankList(board), me = list.findIndex(r => r.n === name);
  const R = Game.result = { name, score: Game.score, level: entry.l, won, best: list[me] ? list[me].s : Game.score, rank: me + 1, isBest: Game.score > prevBest && Game.score > 0, list: list.slice(0, 8), total: list.length, src: 'local' };
  if (ONLINE_BOARD_URL) {
    R.src = 'loading';
    const p = entry.s > 0 ? postOnline(entry) : Promise.resolve(true);
    return p.then(fetchOnline).then(ol => { if (Game.result !== R) return; if (ol) applyOnline(R, ol); else R.src = 'offline'; });
  }
  return Promise.resolve();
}
// 名稱輸入框（index.html 裡的 #nameBox）
function nameBoxEl() { try { const el = document.getElementById('nameBox'); return typeof HTMLElement !== 'undefined' && el instanceof HTMLElement ? el : null; } catch (e) { return null; } }
function openNameBox() {
  const box = nameBoxEl(); if (!box) return;
  Game.naming = true; for (const k in keys) keys[k] = false;
  const inp = document.getElementById('nameIn'), list = document.getElementById('nameList'), err = document.getElementById('nameErr');
  inp.value = Game.name || ''; err.textContent = '';
  list.textContent = '';
  const names = rankList(loadBoard()).map(r => r.n).slice(0, 6);
  if (Game.name && !names.includes(Game.name)) names.unshift(Game.name);
  if (names.length) {
    const lab = document.createElement('div'); lab.className = 'nbLab'; lab.textContent = '之前玩過的玩家：'; list.appendChild(lab);
    for (const n of names) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { inp.value = n; submitName(); }; list.appendChild(b); }
  }
  box.hidden = false;
  setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) { /* 忽略 */ } }, 50);
}
function submitName() {
  const inp = document.getElementById('nameIn'), err = document.getElementById('nameErr');
  const n = (inp.value || '').replace(/\s+/g, ' ').trim().slice(0, 10);
  if (!n) { err.textContent = '請輸入名稱（最多 10 個字）'; inp.focus(); return; }
  Game.name = n; try { localStorage.setItem(NAME_KEY, n); } catch (e) { /* 忽略 */ }
  const box = nameBoxEl(); if (box) box.hidden = true;
  try { inp.blur(); } catch (e) { /* 忽略 */ }
  Game.naming = false; Game.nameNote = 90; sfx('check');
}
let particles = [];
const keys = {};
const input = { jump: false, fire: false };

function makePlayer(x, y) {
  return { x, y, w: 26, h: 30, vx: 0, vy: 0, big: false, yarn: false, ammo: 0, star: 0, face: 1, onGround: true, coyote: 0, jumpBuf: 0,
           inv: 0, anim: 0, squash: 1, dead: false, onPlat: null, springT: 0, prevBottom: 0, alpha: 1, flash: 0, fireCD: 0, throwT: 0, swimCD: 0, carry: 0, minHold: 0 };
}
function setBig(p, big) {
  if (big === p.big) return;
  p.big = big;
  if (big) { p.y -= 16; p.h = 46; } else { p.y += 16; p.h = 30; p.yarn = false; p.ammo = 0; }
}
function loadLevel(i) {
  const def = LEVELS[i], L = buildLevel(def);
  Game.level = L; Game.time = def.time; Game.timeAcc = 0; Game.combo = 0; Game.hurried = false; Game.shake = 0; Game.banner = null;
  let col = 3;
  if (Game.checkpoint !== null) { col = Game.checkpoint; for (const c of L.checks) if (c.col <= col) c.on = true; }
  const p = makePlayer(col * T + 4, 0);
  if (Game.power >= 1) setBig(p, true);
  if (Game.power >= 2) { p.yarn = true; p.ammo = Game.ammo > 0 ? Game.ammo : YARN_FIRST; }
  placeBell(L, Game.bellLevels.has(i));
  p.y = colSurface(L, col) - p.h;
  Game.player = p;
  Game.camX = clamp(p.x - VW * 0.4, 0, L.w * T - VW);
  particles = [];
}
// 幸運貓鈴：原本關卡裡後段的貓鈴都改成普通驚喜箱，改在「隨機選中的關卡」開頭放一個
function rollBells() {
  Game.bellLevels = new Set();
  const worlds = {};
  LEVELS.forEach((d, i) => { const w = WORLD_OF(i); (worlds[w] = worlds[w] || []).push(i); });
  for (const w in worlds) { const a = worlds[w]; Game.bellLevels.add(a[Math.floor(Math.random() * a.length)]); }
}
function placeBell(L, want) {
  const G = L.grid;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < L.w; x++) if (G[y][x] === GIFT_BELL) G[y][x] = GIFT_FISH;
  L.bellHere = false;
  if (!want) return;
  const free = (x, y) => x >= 0 && x < L.w && y >= 0 && y < ROWS && G[y][x] === EMPTY;
  // 先找開頭附近（第 6～30 格）可以從下面頂到的紙箱或驚喜箱
  for (let x = 6; x <= 30; x++) for (let y = 6; y <= 12; y++) {
    const id = G[y][x];
    if (id !== CRATE && id !== GIFT_FISH) continue;   // 不動到貓薄荷、金魚等重要箱子
    const sr = colSurface(L, x) / T;               // 地面那一列
    if (sr > ROWS || sr - y < 3 || sr - y > 5) continue;
    let ok = true; for (let yy = y + 1; yy < sr; yy++) if (!free(x, yy)) ok = false;
    if (ok) { G[y][x] = GIFT_BELL; L.bellHere = true; return; }
  }
  // 找不到就在開頭的地面上方 4 格放一個新的
  for (let x = 8; x <= 30; x++) {
    const sr = colSurface(L, x) / T, y = sr - 4;
    if (sr > ROWS || y < 2) continue;
    let ok = true; for (let yy = y - 1; yy < sr; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (!free(xx, yy)) ok = false;
    if (ok) { G[y][x] = GIFT_BELL; L.bellHere = true; return; }
  }
}
function startGame() {
  rollBells();
  Game.lives = START_LIVES; Game.score = 0; Game.fish = 0; Game.levelIndex = 0; Game.checkpoint = null; Game.power = 0; Game.ammo = 0;
  loadLevel(0); Game.state = 'intro'; Game.timer = 150; sfx('start');
}
function continueGame() {
  if (Game.practice) { startPractice(); return; }
  rollBells();
  Game.lives = START_LIVES; Game.score = 0; Game.fish = 0; Game.checkpoint = null; Game.power = 0; Game.ammo = 0;
  loadLevel(Game.levelIndex); Game.state = 'intro'; Game.timer = 150; sfx('start');
}
function toTitle() {
  Game.state = 'title'; Game.levelIndex = 0; Game.checkpoint = null; Game.power = 0; Game.ammo = 0;
  loadLevel(0); Game.titleCam = 0; musicStop();
  fetchOnline();                                            // 回到標題時更新線上排行榜
}
function hurryAt() { return Game.level ? Math.min(100, Math.floor(Game.level.def.time / 3)) : 100; }
function banner(text, color = '#ffd54a', dur = 120) { Game.banner = { text, color, t: dur, max: dur }; }

// ---------- 碰撞 ----------
function tileAt(tx, ty) {
  const L = Game.level;
  if (tx < 0 || tx >= L.w) return STONE;
  if (ty < 0 || ty >= ROWS) return EMPTY;
  return L.grid[ty][tx];
}
function moveX(e, dx) {
  e.x += dx;
  const y1 = Math.floor((e.y + 1) / T), y2 = Math.floor((e.y + e.h - 1) / T);
  if (dx > 0) {
    const tx = Math.floor((e.x + e.w) / T);
    for (let ty = y1; ty <= y2; ty++) if (isSolid(tileAt(tx, ty))) { e.x = tx * T - e.w; return true; }
  } else if (dx < 0) {
    const tx = Math.floor(e.x / T);
    for (let ty = y1; ty <= y2; ty++) if (isSolid(tileAt(tx, ty))) { e.x = (tx + 1) * T; return true; }
  }
  return false;
}
function moveY(e, dy) {
  const res = { landed: false, head: [], headY: 0 };
  e.y += dy;
  const x1 = Math.floor((e.x + 1) / T), x2 = Math.floor((e.x + e.w - 1) / T);
  if (dy > 0) {
    const ty = Math.floor((e.y + e.h) / T);
    for (let tx = x1; tx <= x2; tx++) {
      const id = tileAt(tx, ty);
      if (isSolid(id) || (id === AWNING && e.y + e.h - dy <= ty * T + 0.5)) { e.y = ty * T - e.h; e.vy = 0; res.landed = true; break; }
    }
  } else if (dy < 0) {
    const ty = Math.floor(e.y / T);
    for (let tx = x1; tx <= x2; tx++) if (isSolid(tileAt(tx, ty))) res.head.push(tx);
    if (res.head.length) { e.y = (ty + 1) * T; e.vy = 0; res.headY = ty; }
  }
  return res;
}
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---------- 粒子與分數 ----------
function addParticle(o) { particles.push(Object.assign({ vx: 0, vy: 0, g: 0, life: 30, max: 30, size: 3, rot: 0, vr: 0 }, o)); }
function popup(text, x, y, color = '#fff') { addParticle({ k: 'text', text, x, y, vy: -1, life: 50, max: 50, color }); }
function addScore(n, x, y) { Game.score += n; popup(String(n), x, y); }
function dust(x, y, n) { for (let i = 0; i < n; i++) addParticle({ k: 'dust', x: x + rnd(-6, 6), y: y - 2, vx: rnd(-1, 1), vy: rnd(-0.8, -0.2), life: 22, max: 22, size: rnd(2, 4) }); }
function sparkle(x, y, n, color = '#fff4a0') { for (let i = 0; i < n; i++) addParticle({ k: 'spark', x, y, vx: rnd(-2.5, 2.5), vy: rnd(-3, 0.5), life: 26, max: 26, size: rnd(3, 6), color }); }
function drops(x, y, n, color = '#9fd4f2') { for (let i = 0; i < n; i++) addParticle({ k: 'drop', x: x + rnd(-8, 8), y, vx: rnd(-2, 2), vy: rnd(-6, -2), g: 0.35, life: 40, max: 40, size: rnd(1.5, 3), color }); }
function collectFish(x, y) {
  Game.fish++; Game.score += 100; sfx('fish'); sparkle(x, y, 4);
  if (Game.fish >= 100) { Game.fish -= 100; Game.lives++; sfx('oneup'); popup('1UP!', x, y - 10, '#7ee081'); }
}
function confetti(x, y) {
  const cols = ['#ff6b6b', '#ffd54a', '#7ee081', '#5fd3ff', '#c792ff'];
  for (let i = 0; i < 60; i++) addParticle({ k: 'frag', x, y, vx: rnd(-6, 6), vy: rnd(-11, -3), g: 0.3, life: 90, max: 90, vr: rnd(-0.3, 0.3), color: cols[i % 5] });
}

// ---------- 方塊互動 ----------
function spawnItem(type, tx, ty, extra) {
  const [, h] = SIZES[type];
  Game.level.ents.push(mkEnt(type, tx * T + (T - SIZES[type][0]) / 2, ty * T + T - h, Object.assign({ emerge: T, dir: 1, active: true }, extra || {})));
}
function hitBlock(tx, ty) {
  const L = Game.level, p = Game.player, id = L.grid[ty][tx], key = ty * L.w + tx;
  const bump = () => { L.bumps[key] = 10; };
  if (isGift(id)) {
    bump(); killAbove(tx, ty);
    if (id === GIFT_NIP) { L.grid[ty][tx] = USED; sfx('sprout'); spawnItem(p.big ? 'yarnItem' : 'nip', tx, ty); }
    else if (id === GIFT_LIFE) { L.grid[ty][tx] = USED; sfx('sprout'); spawnItem('gfish', tx, ty); }
    else if (id === GIFT_BELL) { L.grid[ty][tx] = USED; sfx('sprout'); spawnItem('bell', tx, ty); }
    else {
      if (id === GIFT_MULTI) {
        L.multi[key] = (L.multi[key] === undefined ? 8 : L.multi[key]) - 1;
        if (L.multi[key] <= 0) L.grid[ty][tx] = USED;
      } else L.grid[ty][tx] = USED;
      addParticle({ k: 'fish', x: tx * T + 16, y: ty * T - 4, vy: -8, g: 0.5, life: 30, max: 30 });
      collectFish(tx * T + 16, ty * T - 10);
    }
  } else if (id === CRATE) {
    if (p.big) {
      L.grid[ty][tx] = EMPTY; sfx('break'); Game.score += 50;
      for (let i = 0; i < 6; i++) addParticle({ k: 'frag', x: tx * T + 16, y: ty * T + 16, vx: rnd(-3, 3), vy: rnd(-9, -5), g: 0.5, life: 60, max: 60, vr: rnd(-0.3, 0.3), color: i % 2 ? '#d9a868' : '#b8844a' });
    } else { bump(); sfx('bump'); }
    killAbove(tx, ty);
  } else { sfx('bump'); }
}
function killEnemy(e, dir) {
  e.dead = 'flip'; e.vy = -6; e.vx = dir * 1.5;
  sfx('stomp');
}
function killAbove(tx, ty) {
  const L = Game.level, top = ty * T;
  for (const e of L.ents) {
    if (e.dead || e.remove) continue;
    if (!(e.x + e.w > tx * T && e.x < (tx + 1) * T && Math.abs(e.y + e.h - top) < 8)) continue;
    if (ENEMY.has(e.type)) { killEnemy(e, (e.x + e.w / 2 > tx * T + 16) ? 1 : -1); addScore(200, e.x + e.w / 2, e.y); }
    else if (e.type === 'fish') { collectFish(e.x + e.w / 2, e.y); e.remove = true; }
    else if (ITEMS.has(e.type) && !e.emerge) { e.vy = -7; }
  }
}

// ---------- 玩家 ----------
const KEYMAP = {
  left: ['ArrowLeft', 'KeyA', 'TLeft'], right: ['ArrowRight', 'KeyD', 'TRight'],
  jump: ['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'TJump'], run: ['ShiftLeft', 'ShiftRight', 'KeyX', 'TRun'],
  fire: ['KeyC', 'KeyJ', 'KeyF', 'TFire'],
};
function down(a) { for (const k of KEYMAP[a]) if (keys[k]) return true; return false; }

function hurtPlayer() {
  const p = Game.player;
  if (p.inv > 0 || p.dead || p.flash > 0 || p.star > 0) return;
  if (p.yarn) { p.yarn = false; p.ammo = 0; p.inv = 120; sfx('shrink'); }
  else if (p.big) { setBig(p, false); p.inv = 120; sfx('shrink'); }
  else { killPlayer(false); return; }
  p.vy = Math.min(p.vy, -4);
}
function killPlayer(fell) {
  const p = Game.player;
  if (p.dead) return;
  p.dead = true; p.vx = 0; p.vy = fell ? 0 : -9; p.star = 0;
  Game.state = 'dying'; Game.timer = 150; musicStop(); sfx('die');
}
function platCollide(p, prevBottom) {
  p.onPlat = null;
  if (p.vy < 0) return;
  for (const pl of Game.level.plats) {
    if (p.x + p.w > pl.x + 2 && p.x < pl.x + pl.w - 2) {
      const bottom = p.y + p.h;
      if (prevBottom <= pl.y + Math.abs(pl.dy) + 1 && bottom >= pl.y) {
        p.y = pl.y - p.h; p.vy = 0; p.onGround = true; p.onPlat = pl;
      }
    }
  }
}
function throwYarn(p) {
  const L = Game.level;
  if (!p.yarn || p.ammo <= 0 || L.shots.length >= 2 || p.fireCD > 0) return;
  L.shots.push({ x: p.face > 0 ? p.x + p.w - 4 : p.x - 8, y: p.y + p.h * 0.35, w: 12, h: 12, vx: p.face * 6.5 + p.vx * 0.3, vy: 1.5, t: 0, rot: 0, remove: false });
  p.fireCD = 12; p.throwT = 10; sfx('throw');
  p.ammo--;
  if (p.ammo <= 0) { p.ammo = 0; p.yarn = false; banner('毛線球用完了！再頂驚喜箱補充', '#ff9fd0', 110); }
}
function updatePlayer() {
  const p = Game.player, L = Game.level, lastPlat = p.onPlat;
  const left = down('left'), right = down('right'), run = down('run'), held = down('jump');
  const under = p.onGround ? tileAt(Math.floor((p.x + p.w / 2) / T), Math.floor((p.y + p.h + 1) / T)) : EMPTY;
  const icy = under === ICE, D = L.def, swim = !!D.swim, grav = D.gravity || 1;
  const max = swim ? (run ? 3.4 : 2.4) : run ? 5.2 : 3.1, acc = swim ? 0.16 : p.onGround ? (icy ? 0.1 : 0.38) : 0.24, rev = icy ? 1.2 : 2.2;
  if (left && !right) {
    p.face = -1;
    if (p.vx > -max) p.vx = Math.max(-max, p.vx - acc * (p.vx > 0 ? rev : 1));
    else p.vx = Math.min(-max, p.vx + 0.25);           // 放開衝刺時慢慢減速到走路速度
  } else if (right && !left) {
    p.face = 1;
    if (p.vx < max) p.vx = Math.min(max, p.vx + acc * (p.vx < 0 ? rev : 1));
    else p.vx = Math.max(max, p.vx - 0.25);
  } else if (p.onGround) { p.vx *= icy ? 0.985 : 0.8; if (Math.abs(p.vx) < 0.08) p.vx = 0; }
  else p.vx *= swim ? 0.94 : 0.995;                      // 空中放開方向鍵時幾乎保持原速，不會半路掉進洞
  if (icy && Math.abs(p.vx) > 2.5 && Game.frame % 5 === 0) sparkle(p.x + p.w / 2, p.y + p.h, 1, '#e8f8ff');

  if (swim) {
    // 游泳：按一下或按住「跳」就往上划水
    const pressed = input.jump; input.jump = false;
    if (p.swimCD > 0) p.swimCD--;
    if ((pressed || held) && !(p.swimCD > 0)) {
      p.vy = Math.min(p.vy, -4.6); p.swimCD = 16; p.onGround = false; p.onPlat = null; p.squash = 1.15; sfx('swim');
      for (let i = 0; i < 3; i++) addParticle({ k: 'bubble', x: p.x + p.w / 2 + rnd(-6, 6), y: p.y + p.h * 0.4, vx: rnd(-0.3, 0.3), vy: rnd(-1.6, -0.8), life: 50, max: 50, size: rnd(2, 4) });
    }
    if (p.springT > 0) p.springT--;
    p.vy = Math.min(p.vy + 0.16, 2.4);
    if (p.y < 70) { p.y = 70; if (p.vy < 0) p.vy = 0; }
    if (Game.frame % 40 === 0) addParticle({ k: 'bubble', x: p.x + p.w * 0.8, y: p.y + 6, vx: 0, vy: -0.9, life: 70, max: 70, size: 2.5 });
  } else {
    // 跳躍容錯：提早一點按（10 格內）或剛走出平台邊緣（10 格內）按，都算數
    if (input.jump) { p.jumpBuf = 10; input.jump = false; } else if (p.jumpBuf > 0) p.jumpBuf--;
    if (p.onGround) p.coyote = 10; else if (p.coyote > 0) p.coyote--;
    if (p.jumpBuf > 0 && p.coyote > 0) {
      p.vy = -(10.3 + Math.abs(p.vx) * 0.28); p.jumpBuf = 0; p.coyote = 0; p.onGround = false; p.onPlat = null;
      p.minHold = D.easy ? 14 : D.mild ? 12 : 10;                      // 輕點「跳」也保證跳到一定高度（手機上很常只點一下）
      p.squash = 1.3; sfx('jump'); dust(p.x + p.w / 2, p.y + p.h, 4);
    }
    if (p.springT > 0) p.springT--;
    if (p.minHold > 0) p.minHold--;
    const g = (p.vy < 0 ? ((held || p.springT > 0 || p.minHold > 0) ? 0.42 : 0.95) : 0.62) * grav;
    p.vy = Math.min(p.vy + g, grav < 1 ? 8 : 11);
  }
  if (input.fire) { input.fire = false; throwYarn(p); }
  if (p.fireCD > 0) p.fireCD--;
  if (p.throwT > 0) p.throwT--;

  let cdx = 0;
  if (p.onPlat) { cdx = p.onPlat.dx; p.y += p.onPlat.dy; }
  const prevBottom = p.y + p.h; p.prevBottom = prevBottom;
  const belt = under === BELT_R ? BELT_SPEED : under === BELT_L ? -BELT_SPEED : 0;
  if (moveX(p, p.vx + cdx + belt + (L.windNow || 0) + (p.carry || 0))) p.vx = 0;
  const wasGround = p.onGround, fallV = p.vy;
  p.onGround = false;
  const r = moveY(p, p.vy);
  if (r.landed) p.onGround = true;
  platCollide(p, prevBottom);
  // 從紙箱船上跳起來時，會保留船前進的速度（才不會被船丟在後面）
  if (p.onGround || p.onPlat) p.carry = 0;
  else if (lastPlat && lastPlat.kind === 'raft') p.carry = lastPlat.dx;
  if (p.onPlat && p.onPlat.kind === 'fall' && !p.onPlat.trig) p.onPlat.trig = 1;
  if (r.head.length) {
    const pc = (p.x + p.w / 2) / T;
    let best = r.head[0];
    for (const tx of r.head) if (Math.abs(tx + 0.5 - pc) < Math.abs(best + 0.5 - pc)) best = tx;
    hitBlock(best, r.headY);
  }
  if (p.onGround && !wasGround) { p.squash = 0.75; if (fallV > 5) dust(p.x + p.w / 2, p.y + p.h, 5); Game.combo = 0; }
  if (p.onGround) p.anim += Math.abs(p.vx) * 0.16;
  p.squash += (1 - p.squash) * 0.18;
  if (p.inv > 0) p.inv--;
  if (p.flash > 0) p.flash--;
  if (p.star > 0) {
    p.star--;
    if (Game.frame % 3 === 0) sparkle(p.x + rnd(0, p.w), p.y + rnd(0, p.h), 1, `hsl(${(Game.frame * 12) % 360},100%,70%)`);
    if (p.star === 0) musicStart();
  }
  if (p.onGround && Math.abs(p.vx) > 4.6 && Game.frame % 6 === 0) dust(p.x + p.w / 2, p.y + p.h, 1);

  // 自動捲動：畫面左邊的機械鼠車會推著你走，被夾到牆壁或被咬到就糟了
  const SC = L.scroll;
  if (SC && SC.on && !SC.done) {
    if (p.x < Game.camX) {
      moveX(p, Game.camX - p.x);
      if (p.x < Game.camX - 1) { banner('被機械鼠車追上了！', '#ff6b6b', 90); killPlayer(false); return; }
      if (p.vx < 0) p.vx = 0;
    }
    if (p.x + p.w > Game.camX + VW) p.x = Game.camX + VW - p.w;
    if (p.x < Game.camX + CHASER_REACH && p.inv === 0 && p.star === 0 && p.flash === 0) {
      hurtPlayer();
      if (p.dead) return;
      p.vx = 6; p.vy = -7;
    }
  }
  // 仙人掌
  const x1 = Math.floor(p.x / T), x2 = Math.floor((p.x + p.w) / T), y1 = Math.floor(p.y / T), y2 = Math.floor((p.y + p.h) / T);
  for (let ty = y1; ty <= y2; ty++) for (let tx = x1; tx <= x2; tx++) {
    if (tileAt(tx, ty) === CACTUS && overlap(p, { x: tx * T + 3, y: ty * T + 15, w: T - 6, h: 17 })) hurtPlayer();
  }
  if (L.theme.water && p.y + p.h > WATER_Y && p.y + p.h - p.vy <= WATER_Y) { drops(p.x + p.w / 2, WATER_Y, 12); sfx('splash'); }
  if (p.y > ROWS * T + 20) { killPlayer(true); return; }
  for (const c of L.checks) if (!c.on && p.x > c.x - 10) {
    c.on = true; Game.checkpoint = c.col; sfx('check'); popup('中繼點！', c.x, c.y - 100, '#ffd54a');
  }
  if (!bossActive() && p.x + p.w / 2 > L.goalX + 84) startClear();
}

// ---------- 敵人、道具、魔王 ----------
function walker(e, spd, edgeTurn = true) {
  if (Game.level.def.easy) spd *= 0.85;                  // 前 10 關敵人走慢一點
  else if (Game.level.def.mild) spd *= 0.92;             // 後 10 關稍微慢一點
  e.vx = e.dir * spd; e.vy = Math.min(e.vy + 0.5, 10);
  if (moveX(e, e.vx)) e.dir *= -1;
  const r = moveY(e, e.vy); e.onGround = r.landed;
  if (e.onGround && edgeTurn) {
    const ax = e.dir > 0 ? e.x + e.w + 2 : e.x - 2, tx = Math.floor(ax / T);
    const below = tileAt(tx, Math.floor((e.y + e.h + 2) / T)), same = tileAt(tx, Math.floor((e.y + e.h - 2) / T));
    if ((!isSolid(below) && below !== AWNING) || same === CACTUS) e.dir *= -1;
  }
}
function itemWalk(e, spd) {
  e.vx = e.dir * spd; e.vy = Math.min(e.vy + 0.45, 9);
  if (moveX(e, e.vx)) e.dir *= -1;
  return moveY(e, e.vy);
}
function updateEntities() {
  const L = Game.level, p = Game.player, cx = Game.camX;
  for (const e of L.ents) {
    if (!e.active) { if (e.x < cx + VW + 64 && e.x + e.w > cx - 64) e.active = true; else continue; }
    e.t++;
    if (e.turnCD > 0) e.turnCD--;
    if (e.dead === 'squish') { if (--e.deadT <= 0) e.remove = true; continue; }
    if (e.dead === 'flip') { e.vy += 0.5; e.y += e.vy; e.x += e.vx; if (e.y > VH + 64) e.remove = true; continue; }
    if (ITEMS.has(e.type) && e.emerge > 0) { e.emerge--; e.y -= 1; if (e.emerge === 0 && bossActive()) e.dir = p.x + p.w / 2 < e.x + e.w / 2 ? -1 : 1; continue; }   // 魔王戰：道具往貓咪跑；一般關卡照舊往右
    switch (e.type) {
      case 'mouse': walker(e, 1.0); break;
      case 'robot': walker(e, 0.75); break;
      case 'crab': walker(e, 1.15); break;
      case 'snowball': walker(e, 1.8, false); e.rot += e.vx / 14; break;
      case 'crow':
        e.x = e.bx + Math.sin(e.t * 0.025) * e.range;
        e.y = e.by + Math.sin(e.t * 0.08) * 16;
        e.dir = Math.cos(e.t * 0.025) >= 0 ? 1 : -1;
        break;
      case 'jfish':
        if (e.wait > 0) {
          e.wait--; e.y = ROWS * T + 20; e.x = e.bx;
          if (e.wait === 0) { e.vy = -15; e.vx = -e.vx; if (Math.abs(e.x - cx - VW / 2) < VW) { drops(e.x + e.w / 2, WATER_Y, 8); } }
        } else {
          const prevY = e.y;
          e.vy += 0.4; e.y += e.vy; e.x += e.vx;
          if (prevY > WATER_Y && e.y <= WATER_Y) drops(e.x + e.w / 2, WATER_Y, 6);
          if (e.vy > 0 && e.y > ROWS * T + 30) { e.wait = e.period; drops(e.x + e.w / 2, WATER_Y, 6); }
        }
        break;
      case 'icicle':
        if (!e.shake && Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)) < 44 && p.y > e.y) { e.shake = 1; }
        if (e.shake > 0 && e.shake <= 24) e.shake++;
        else if (e.shake > 24) {
          e.vy = Math.min(e.vy + 0.5, 12); e.y += e.vy;
          if (isSolid(tileAt(Math.floor((e.x + e.w / 2) / T), Math.floor((e.y + e.h) / T)))) {
            e.remove = true; sfx('crack');
            for (let i = 0; i < 6; i++) addParticle({ k: 'frag', x: e.x + e.w / 2, y: e.y + e.h - 4, vx: rnd(-2.5, 2.5), vy: rnd(-5, -2), g: 0.4, life: 40, max: 40, vr: 0.2, color: '#d8f4ff' });
          }
        }
        break;
      case 'bat':
        if (e.mode === 'hang') {
          e.y = e.by;
          if (e.st > 0) e.st--;
          else if (!p.dead && Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)) < 170 && p.y > e.y + 24) {
            e.mode = 'swoop'; e.st = 0; e.dir = p.x + p.w / 2 < e.x + e.w / 2 ? -1 : 1;
            e.depth = clamp(p.y + p.h / 2 - (e.by + e.h / 2), 50, 280);
          }
        } else if (e.mode === 'swoop') {
          e.st++; e.x += e.dir * 2.4; e.y = e.by + Math.sin(e.st / 110 * Math.PI) * e.depth;
          if (e.st >= 110) { e.mode = 'back'; e.y = e.by; }
        } else {
          const dx = e.hx - e.x; e.dir = dx < 0 ? -1 : 1; e.x += e.dir * Math.min(2, Math.abs(dx));
          if (Math.abs(dx) < 1) { e.x = e.hx; e.mode = 'hang'; e.st = 90; }
        }
        break;
      case 'jelly':
        e.y = e.by + Math.sin(e.t * 0.03 + e.seed) * e.range;
        e.x += Math.sin(e.t * 0.012 + e.seed) * 0.35;
        break;
      case 'bullet':
        e.x += e.vx;
        if (e.x < cx - 160 || e.x > cx + VW + 160) e.remove = true;
        break;
      case 'key': case 'clock': e.y = e.by + Math.sin(e.t * 0.07 + e.seed) * 3; break;
      case 'lamp': break;
      case 'nip': case 'gfish': case 'bell': {
        if (bossActive()) { const dx = p.x + p.w / 2 - (e.x + e.w / 2); if (Math.abs(dx) > 6) e.dir = Math.sign(dx); }   // 魔王戰：一路追著貓咪跑
        const r = itemWalk(e, e.type === 'nip' ? 1.6 : 2.0);
        if (e.type === 'bell' && r.landed) e.vy = -7;
        break;
      }
      case 'yarnItem': break;
      case 'cushion': if (e.comp > 0) e.comp--; break;
      case 'boss': updateBoss(e); break;
    }
    if (e.y > ROWS * T + 64 && e.type !== 'jfish') e.remove = true;
    if (!p.dead && !e.remove && overlap(p, e)) interact(p, e);
  }
  // 地面敵人互撞會轉向
  const ws = L.ents.filter(e => e.active && !e.dead && (e.type === 'mouse' || e.type === 'robot' || e.type === 'crab' || e.type === 'snowball'));
  for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) {
    const a = ws[i], b = ws[j];
    if (overlap(a, b) && a.turnCD === 0 && b.turnCD === 0) {
      if (a.x < b.x) { a.dir = -1; b.dir = 1; } else { a.dir = 1; b.dir = -1; }
      a.turnCD = b.turnCD = 20;
    }
  }
  L.ents = L.ents.filter(e => !e.remove);
}
function interact(p, e) {
  switch (e.type) {
    case 'fish': collectFish(e.x + e.w / 2, e.y); e.remove = true; break;
    case 'nip':
      e.remove = true; addScore(1000, e.x + e.w / 2, e.y); sfx('power'); sparkle(e.x + e.w / 2, e.y, 10, '#c9ff9a');
      if (!p.big) { setBig(p, true); p.flash = 40; }
      break;
    case 'yarnItem':
      e.remove = true; addScore(1000, e.x + e.w / 2, e.y); sfx('yarn'); sparkle(e.x + e.w / 2, e.y, 12, '#ffb3d9');
      if (!p.big) setBig(p, true);
      { const add = p.yarn ? YARN_PACK : YARN_FIRST; p.yarn = true; p.ammo += add; p.flash = 30; banner(`毛線球 +${add}！${TOUCH ? '按「丟」' : '按 C 或 J'}丟出去`, '#ff9fd0', 150); }
      break;
    case 'gfish':
      e.remove = true; Game.lives++; sfx('oneup'); popup('1UP!', e.x + e.w / 2, e.y - 10, '#7ee081'); sparkle(e.x + e.w / 2, e.y, 12, '#ffd54a');
      break;
    case 'key': {
      e.remove = true; Game.level.keyGot = true; addScore(2000, e.x + e.w / 2, e.y); sfx('key'); sparkle(e.x + e.w / 2, e.y, 14, '#ffd54a');
      const L = Game.level;
      if (L.lock) {
        for (let y = 0; y < ROWS; y++) if (L.grid[y][L.lock.col] === LOCK) { L.grid[y][L.lock.col] = EMPTY; addParticle({ k: 'frag', x: L.lock.col * T + 16, y: y * T + 16, vx: rnd(-3, 3), vy: rnd(-6, -2), g: 0.4, life: 50, max: 50, vr: 0.2, color: '#f2d06a' }); }
      }
      sfx('unlock'); banner('拿到鑰匙！終點的大門打開了', '#ffd54a', 150);
      break;
    }
    case 'clock': {
      const bonus = Game.level.def.clockBonus || 20;
      e.remove = true; Game.time += bonus; sfx('clock'); popup(`時間 +${bonus}`, e.x + e.w / 2, e.y - 6, '#7ee081'); sparkle(e.x + e.w / 2, e.y + 10, 8, '#bff7c0');
      break;
    }
    case 'lamp': break;
    case 'bell':
      e.remove = true; p.star = 600; addScore(1000, e.x + e.w / 2, e.y); sfx('bell'); banner('幸運貓鈴！無敵 10 秒', '#ffe066', 120);
      break;
    case 'cushion':
      if (p.vy > 0 && p.prevBottom <= e.y + 10) {
        p.y = e.y - p.h; p.vy = -16; p.springT = 40; e.comp = 14; p.onGround = false; p.onPlat = null; p.squash = 1.35; sfx('spring');
      }
      break;
    case 'icicle':
      if (p.star > 0) { e.remove = true; sfx('crack'); break; }
      hurtPlayer();
      break;
    case 'boss': bossContact(p, e); break;
    default:
      if (!ENEMY.has(e.type) || e.dead) break;
      if (p.star > 0) {
        killEnemy(e, p.face); Game.combo++;
        addScore([100, 200, 400, 800, 1000, 2000][Math.min(Game.combo - 1, 5)], e.x + e.w / 2, e.y);
      } else if (STOMPABLE.has(e.type) && p.vy > 0 && p.prevBottom <= e.y + 10) stomp(e);
      else hurtPlayer();
  }
}
function stomp(e) {
  const p = Game.player;
  if (e.type === 'crow' || e.type === 'jfish' || e.type === 'bat' || e.type === 'bullet') { e.dead = 'flip'; e.vy = 0; e.vx = 0; } else { e.dead = 'squish'; e.deadT = 30; }
  p.vy = down('jump') ? -11 : -7.5; p.y = e.y - p.h;
  Game.combo++;
  const pts = [100, 200, 400, 800, 1000, 2000, 4000, 8000][Math.min(Game.combo - 1, 7)];
  addScore(pts, e.x + e.w / 2, e.y); sfx('stomp');
  for (let i = 0; i < 6; i++) addParticle({ k: 'spark', x: e.x + e.w / 2, y: e.y, vx: rnd(-3, 3), vy: rnd(-2, 0.5), life: 18, max: 18, size: 4, color: '#ffffff' });
}
// ----- 魔王：鼠王 -----
function updateBoss(b) {
  if (!b.awake) return;
  const p = Game.player, pcx = p.x + p.w / 2, bcx = b.x + b.w / 2, rage = (b.max - b.hp) / b.max * (b.ufo || b.final ? 8 : 6);
  b.mt++; if (b.inv > 0) b.inv--;
  if (b.ufo) { updateUfo(b, p, rage); return; }
  b.vy = Math.min(b.vy + 0.6, 12);
  switch (b.mode) {
    case 'intro':
      b.vx = 0; b.dir = pcx < bcx ? -1 : 1;
      if (b.mt === 20) { sfx('roar'); Game.shake = 12; }
      if (b.mt > 80) { b.mode = 'walk'; b.mt = 0; }
      break;
    case 'walk':
      b.vx = b.dir * (0.9 + rage * 0.12);                 // 追貓咪的速度：約貓咪走路的一半（越生氣稍微快一點）
      if (b.mt % 45 === 0) b.dir = pcx < bcx ? -1 : 1;
      if (b.mt > 190 - rage * 8) {                         // 走一段時間才出招（丟起司不要太密集）
        const order = (b.final ? ['jump', 'throw', 'summon'] : ['jump', 'throw']).filter(m => !(b.noJump && m === 'jump'));
        b.cyc = (b.cyc + 1) % order.length; b.mode = order[b.cyc]; b.mt = 0;
      }
      break;
    case 'summon': {
      b.vx = 0; b.dir = pcx < bcx ? -1 : 1;
      if (b.mt === 20) {
        sfx('roar'); Game.shake = 10;
        const A = Game.level.arena, alive = Game.level.ents.filter(e => e.type === 'mouse' && !e.dead && e.x > A.x1 * T).length;
        if (alive <= 1) for (const tx of [A.x1 + 3, A.x2 - 4]) {
          Game.level.ents.push(mkEnt('mouse', tx * T, 2 * T, { active: true, dir: tx < (A.x1 + A.x2) / 2 ? 1 : -1 }));
          sparkle(tx * T + 14, 2 * T + 10, 8, '#ffd54a');
        }
      }
      if (b.mt > 70) { b.mode = 'walk'; b.mt = 0; }
      break;
    }
    case 'jump':
      if (b.mt === 1) { b.vy = -13.5; b.vx = clamp((pcx - bcx) / 42, -5.5, 5.5); b.dir = b.vx < 0 ? -1 : 1; }
      if (b.mt > 5 && b.onGround) {
        b.mode = 'walk'; b.mt = 0; b.vx = 0; Game.shake = 14; sfx('thud');
        dust(b.x + 8, b.y + b.h, 6); dust(b.x + b.w - 8, b.y + b.h, 6);
      }
      break;
    case 'throw': {
      b.vx = 0; b.dir = pcx < bcx ? -1 : 1;
      const throws = [20, 55, 90];                          // 一次丟 3 個
      if (throws.includes(b.mt)) throwCheese(b, p);
      if (b.mt > throws[throws.length - 1] + 25) { b.mode = 'walk'; b.mt = 0; }
      break;
    }
  }
  if (moveX(b, b.vx)) { b.dir *= -1; if (b.mode === 'jump') b.vx = -b.vx * 0.5; }
  b.onGround = moveY(b, b.vy).landed;
}
// 鼠博士的飛碟：在空中丟炸彈，累了會降到地面附近休息（這時可以踩它）
const UFO_LOW_Y = 14 * T - 58;
function updateUfo(b, p, rage) {
  const A = Game.level.arena, pcx = p.x + p.w / 2, minX = (A.x1 + 1) * T, maxX = A.x2 * T - b.w;
  const follow = spd => { const tx = pcx - b.w / 2 + Math.sin(b.mt * 0.03) * 60; b.vx = clamp((tx - b.x) * 0.05, -spd, spd); };
  b.vx = 0;
  switch (b.mode) {
    case 'intro':
      if (b.mt === 20) { sfx('roar'); Game.shake = 10; }
      b.y += (b.hoverY - b.y) * 0.04;
      if (b.mt > 90) { b.mode = 'hover'; b.mt = 0; }
      break;
    case 'hover': {
      follow(2 + rage * 0.2);
      b.y = b.hoverY + Math.sin(b.mt * 0.06) * 8;
      const every = Math.max(42, 80 - rage * 6);
      if (b.mt % every === every - 1) dropBomb(b);
      if (rage >= 4 && b.mt % every === Math.floor(every / 2)) dropBomb(b, b.dir * 1.6);
      if (b.mt > 300 - rage * 12) { b.mode = 'warn'; b.mt = 0; }
      break;
    }
    case 'warn':
      b.y = b.hoverY + Math.sin(b.mt * 0.9) * 3;
      if (b.mt > 36) { b.mode = 'dive'; b.mt = 0; sfx('thud'); }
      break;
    case 'dive':
      b.y = Math.min(UFO_LOW_Y, b.y + 4.5);
      if (b.y >= UFO_LOW_Y) { b.mode = 'low'; b.mt = 0; Game.shake = 8; dust(b.x + 20, 14 * T, 6); dust(b.x + b.w - 20, 14 * T, 6); }
      break;
    case 'low':
      follow(0.8);
      b.y = UFO_LOW_Y + Math.sin(b.mt * 0.1) * 3;
      if (b.mt > 150) { b.mode = 'rise'; b.mt = 0; }
      break;
    case 'rise':
      b.y -= 2.6;
      if (b.y <= b.hoverY) { b.y = b.hoverY; b.mode = 'hover'; b.mt = 0; }
      break;
  }
  if (b.vx) b.dir = b.vx < 0 ? -1 : 1;
  b.x = clamp(b.x + b.vx, minX, maxX);
}
function dropBomb(b, vx = 0) {
  Game.level.eshots.push({ bomb: true, x: b.x + b.w / 2 - 9, y: b.y + b.h - 6, w: 18, h: 18, vx: vx + b.vx * 0.5, vy: 0.5, rot: 0, remove: false });
  sfx('throw');
}
function throwCheese(b, p) {
  const bcx = b.x + b.w / 2, pcx = p.x + p.w / 2;
  if (b.topThrow) {                                          // 3-4：從頭頂往上拋，畫高高的弧線落向貓咪
    const vx = clamp((pcx - bcx) / 48 + rnd(-0.7, 0.7), -6.5, 6.5);
    Game.level.eshots.push({ x: bcx - 8, y: b.y + 4, w: 16, h: 12, vx, vy: -9 - rnd(0, 2), rot: 0, remove: false });
    sfx('throw'); return;
  }
  // 2-3：從前方（面向的那一側）、肩膀以下的高度丟出；弧線最高點也低於鼠王頭頂，踩頭時不會被起司打到
  const dir = pcx < bcx ? -1 : 1, sx = dir > 0 ? b.x + b.w - 2 : b.x - 14, sy = b.y + 24;
  const dist = Math.abs(pcx - (sx + 8));
  const vx = dir * clamp(dist / 26 + rnd(-0.4, 0.4), 2.6, 7.5);
  Game.level.eshots.push({ x: sx, y: sy, w: 16, h: 12, vx, vy: -3.4, rot: 0, remove: false });
  sfx('throw');
}
function damageBoss(b, n, invT) {
  if (b.inv > 0 || b.dead) return;
  b.hp -= n; b.inv = invT; sfx('bosshit'); Game.shake = 8; sparkle(b.x + b.w / 2, b.y + 10, 10, '#ffffff');
  if (b.hp <= 0) {
    b.hp = 0; b.dead = 'flip'; b.vy = -9; b.vx = 0;
    addScore(5000, b.x + b.w / 2, b.y); confetti(b.x + b.w / 2, b.y);
    Game.level.arena.defeatT = 120; Game.level.eshots = [];
    banner(bossMsg(1), '#ffd54a', 150); musicStop(); sfx('clear');
  }
}
function bossContact(p, b) {
  if (!b.awake || b.dead) return;
  if (p.star > 0) { damageBoss(b, 1, 40); return; }
  if (p.vy > 0 && p.prevBottom <= b.y + 18) {
    if (b.inv === 0) damageBoss(b, 2, 70);
    p.vy = -10.5; p.y = b.y - p.h; sfx('stomp');
    if (b.ufo && !b.dead && (b.mode === 'low' || b.mode === 'dive')) { b.mode = 'rise'; b.mt = 0; }
  } else if (b.inv < 40) hurtPlayer();
}
function updateArena() {
  const L = Game.level, A = L.arena, p = Game.player;
  if (!A) return;
  if (!A.active && !A.done && p.x + p.w / 2 > (A.x1 + 3) * T) {
    A.active = true;
    for (let y = 0; y < 14; y++) if (L.grid[y][A.x1] === EMPTY) L.grid[y][A.x1] = BARRIER;
    const b = L.ents.find(e => e.type === 'boss');
    if (b) { b.awake = true; b.active = true; b.mode = 'intro'; b.mt = 0; }
    banner(bossMsg(0), '#ff6b6b', 120);
    musicStart();
  }
  if (A.active && !A.done && A.defeatT === 0) updateArenaBoxes(L, A, p);
  if (A.defeatT > 0 && --A.defeatT === 0) {
    A.active = false; A.done = true;
    for (const bx of A.boxes || []) if (L.grid[bx.y][bx.x] === GIFT_NIP || L.grid[bx.y][bx.x] === USED) L.grid[bx.y][bx.x] = EMPTY;
    for (let y = 0; y < ROWS; y++) for (const c of [A.x1, A.x2]) if (L.grid[y][c] === BARRIER) L.grid[y][c] = EMPTY;
    banner(bossMsg(2), '#7ee081', 150); sfx('check'); musicStart();
  }
}
// 魔王戰：場上隨機冒出「升級箱」（頂一下：小貓 → 貓薄荷變大，大貓 → 毛線球）
// 一次最多 1 個；被頂開後 3 秒消失，再過 8～12 秒換個位置冒出新的；身上還有毛線球時不出新的，等用完才出
function updateArenaBoxes(L, A, p) {
  if (!A.boxes) { A.boxes = []; A.boxT = 45; }              // 開打約 0.75 秒後出現第一個
  for (const bx of A.boxes) {
    if (!bx.usedT && L.grid[bx.y][bx.x] === USED) bx.usedT = 180;
    if (bx.usedT && --bx.usedT === 0) { L.grid[bx.y][bx.x] = EMPTY; sparkle(bx.x * T + 16, bx.y * T + 16, 8, '#ffffff'); bx.gone = true; }
  }
  A.boxes = A.boxes.filter(bx => !bx.gone);
  if (A.boxes.some(bx => L.grid[bx.y][bx.x] === GIFT_NIP)) return;   // 場上還有沒頂開的
  A.boxT--;
  if (p.yarn && p.ammo > 0) { if (A.boxT < 90) A.boxT = 90; return; }   // 身上還有毛線球：等用完才出新的（用完約 1.5 秒後出現）
  if (A.boxT > 0) return;
  const b = L.ents.find(e => e.type === 'boss' && !e.dead), bc = b ? (b.x + b.w / 2) / T : -99, pc = (p.x + p.w / 2) / T;
  const cand = [], away = pc < bc ? -1 : 1;                   // 遠離鼠王的方向
  for (let x = A.x1 + 1; x <= A.x2 - 2; x++) {
    const sr = colSurface(L, x) / T, y = sr - 4;               // 地面上方第 4 格（跟一般驚喜箱一樣高）
    if (sr > ROWS || y < 2) continue;
    let ok = true;
    for (let yy = y - 1; yy < sr; yy++) if (L.grid[yy][x] !== EMPTY) ok = false;
    if (!ok || Math.abs(x + 0.5 - bc) < 4) continue;          // 不要出在魔王旁邊
    if (p.x + p.w > x * T - 4 && p.x < x * T + T + 4 && p.y < y * T + T + 4 && p.y + p.h > y * T - 4) continue;   // 不要卡在貓身上
    const off = (x + 0.5 - pc) * away;                        // >0：在貓咪遠離鼠王的那一側
    const tier = off >= 0.5 && off <= 6 ? 0                   // 第一優先：貓咪旁邊 1～6 格、遠離鼠王那側
      : off > -1.5 && off < 0.5 ? 1                           // 第二：貓咪正上方附近
      : off > -4 && Math.abs(x + 0.5 - bc) > Math.abs(pc - bc) - 2 ? 2 : 3;
    cand.push({ x, y, tier, d: Math.abs(off) });
  }
  A.boxT = 480 + Math.floor(Math.random() * 240);
  if (!cand.length) { A.boxT = 30; return; }
  const bestTier = Math.min(...cand.map(k => k.tier));
  let pool = cand.filter(k => k.tier === bestTier);
  if (bestTier === 3) pool = pool.sort((a, b) => a.d - b.d).slice(0, 3);   // 都不理想時選離貓最近的
  if (p.big) pool = cand;                                    // 已經是大貓：位置隨機（仍不會出在鼠王旁邊）
  const c = pool[Math.floor(Math.random() * pool.length)];
  L.grid[c.y][c.x] = GIFT_NIP; L.bumps[c.y * L.w + c.x] = 10;
  A.boxes.push({ x: c.x, y: c.y, usedT: 0 });
  sparkle(c.x * T + 16, c.y * T + 16, 14, '#ffe066'); sfx('sprout');
  if (!Game.banner || Game.banner.t < 30) banner(p.big ? '🎁 升級箱出現了！頂開拿毛線球' : '🎁 升級箱出現了！頂開變大貓', '#ffe066', 90);
}
function bossMsg(i) {
  const m = Game.level.def.bossMsg || ['鼠王出現了！', '打倒鼠王了！', '出口打開了，回家吧！'];
  return m[i];
}
// ----- 飛行物：毛線球與起司 -----
function updateShots() {
  const L = Game.level, p = Game.player;
  for (const s of L.shots) {
    s.t++; s.vy = Math.min(s.vy + 0.5, 8); s.rot += s.vx * 0.08;
    const puff = () => { s.remove = true; sparkle(s.x + 6, s.y + 6, 5, '#ffb3d9'); };
    if (moveX(s, s.vx)) { puff(); continue; }
    const r = moveY(s, s.vy);
    if (r.landed) s.vy = -5.5;
    if (s.t > 160 || s.x < Game.camX - 60 || s.x > Game.camX + VW + 60 || s.y > VH) { s.remove = true; continue; }
    for (const e of L.ents) {
      if (e.dead || e.remove || !e.active) continue;
      if (ENEMY.has(e.type) && overlap(s, e)) { killEnemy(e, s.vx > 0 ? 1 : -1); addScore(200, e.x + e.w / 2, e.y); puff(); break; }
      if (e.type === 'boss' && e.awake && overlap(s, e)) { damageBoss(e, 1, 20); puff(); break; }
    }
  }
  L.shots = L.shots.filter(s => !s.remove);
  for (const c of L.eshots) {
    c.vy += 0.35; c.x += c.vx; c.y += c.vy; c.rot += 0.2;
    if (isSolid(tileAt(Math.floor((c.x + c.w / 2) / T), Math.floor((c.y + c.h / 2) / T))) || c.y > VH + 40) {
      c.remove = true;
      if (c.bomb) {
        const bx = c.x + c.w / 2, by = c.y + c.h / 2;
        sfx('boom'); Game.shake = Math.max(Game.shake, 5);
        for (let i = 0; i < 10; i++) addParticle({ k: 'spark', x: bx, y: by, vx: rnd(-4, 4), vy: rnd(-5, 0), life: 24, max: 24, size: 5, color: i % 2 ? '#ffb347' : '#ff6b6b' });
        dust(bx, by + 8, 6);
        if (!p.dead && p.star === 0 && Math.abs(p.x + p.w / 2 - bx) < 46 && Math.abs(p.y + p.h / 2 - by) < 50) hurtPlayer();
        continue;
      }
      for (let i = 0; i < 4; i++) addParticle({ k: 'frag', x: c.x + 8, y: c.y + 6, vx: rnd(-2, 2), vy: rnd(-4, -1), g: 0.4, life: 30, max: 30, vr: 0.2, color: '#ffd23f' });
      continue;
    }
    if (!p.dead && overlap(c, p)) { c.remove = true; if (p.star === 0) hurtPlayer(); }
  }
  L.eshots = L.eshots.filter(c => !c.remove);
}
// 各關特殊機關：強風、節奏方塊、砲台
function updateMechanics() {
  const L = Game.level, p = Game.player, D = L.def;
  if (D.wind) {
    const wv = D.wind * (D.mild ? 0.85 : 1);                 // 普通模式風力小一點
    const ph = Game.frame % 480, w = ph < 200 ? wv : ph < 240 ? 0 : ph < 440 ? -wv : 0;
    if (w !== 0 && Math.sign(w) !== Math.sign(L.windNow)) banner(w > 0 ? '順風 ➜➜' : '⬅⬅ 逆風！', '#cfe8ff', 70);
    L.windNow = w;
  }
  if (D.rhythm) {
    const ph = rhythmPhase();
    if (ph !== L.rhyPhase) {
      L.rhyPhase = ph; sfx('beat');
      const id = ph === 0 ? RHY_A : RHY_B;                     // 剛出現的方塊如果卡到貓咪，把貓咪推到方塊上面
      for (let ty = Math.floor(p.y / T); ty <= Math.floor((p.y + p.h - 1) / T); ty++)
        for (let tx = Math.floor(p.x / T); tx <= Math.floor((p.x + p.w - 1) / T); tx++)
          if (tileAt(tx, ty) === id) { p.y = ty * T - p.h; p.vy = Math.min(p.vy, 0); }
    }
  }
  for (const c of L.cannons) {
    const x = c.tx * T;
    if (x < Game.camX - 64 || x > Game.camX + VW + 32) continue;
    if (++c.t >= c.period) {
      c.t = 0;
      L.ents.push(mkEnt('bullet', c.dir < 0 ? x - 30 : x + T, c.ty * T + 5, { vx: c.dir * 2.6, dir: c.dir, active: true }));
      sfx('cannon'); dust(c.dir < 0 ? x - 4 : x + T + 4, c.ty * T + 16, 5);
    }
  }
}
function updatePlats() {
  const L = Game.level;
  for (const pl of L.plats) {
    if (pl.kind === 'raft') {
      pl.dx = 0; pl.dy = 0; pl.t++;
      if (!pl.on && Game.player && Game.player.onPlat === pl) pl.on = true;
      if (pl.on && pl.x < pl.endX) { pl.dx = Math.min(pl.speed, pl.endX - pl.x); pl.x += pl.dx; if (Game.frame % 8 === 0) drops(pl.x + 4, pl.y + pl.h, 1, '#cfeeff'); }
      continue;
    }
    if (pl.kind === 'fall') {
      pl.dx = 0; pl.dy = 0;
      if (pl.trig > 0) {
        pl.trig++;
        if (pl.trig === 2) sfx('bump');
        if (pl.trig > 30) { pl.vy = Math.min(pl.vy + 0.35, 9); pl.dy = pl.vy; pl.y += pl.vy; }
      }
      continue;
    }
    pl.t += pl.speed;
    const nx = pl.axis === 'x' ? pl.ox + Math.sin(pl.t) * pl.range : pl.ox;
    const ny = pl.axis === 'y' ? pl.oy + Math.sin(pl.t) * pl.range : pl.oy;
    pl.dx = nx - pl.x; pl.dy = ny - pl.y; pl.x = nx; pl.y = ny;
  }
  L.plats = L.plats.filter(pl => pl.y < VH + 100);
}
function updateCamera() {
  const p = Game.player, L = Game.level, A = L.arena, SC = L.scroll;
  if (SC && !SC.done && Game.state === 'play') {
    const maxX = L.w * T - VW;
    if (!SC.on && p.x > SC.start) { SC.on = true; banner('機械鼠車追來了！快跑！', '#ff6b6b', 120); sfx('roar'); }
    if (SC.on) {
      Game.camX = Math.min(Game.camX + SC.speed, maxX);
      if (Game.camX >= maxX) { SC.done = true; banner('甩掉機械鼠車了！', '#7ee081', 120); sfx('check'); }
      return;
    }
  }
  if (SC && SC.on && !SC.done) return;
  const target = (A && A.active) ? A.x1 * T : p.x + p.w / 2 - VW * 0.42 + p.face * 50;
  Game.camX += (target - Game.camX) * 0.08;
  Game.camX = clamp(Game.camX, 0, L.w * T - VW);
}

// ---------- 過關、死亡 ----------
function startClear() {
  const p = Game.player;
  Game.state = 'clear'; Game.timer = 0; Game.power = p.yarn ? 2 : p.big ? 1 : 0; Game.ammo = p.yarn ? p.ammo : 0; p.star = 0;
  musicStop(); sfx('clear');
}
function updateClear() {
  const p = Game.player;
  updatePlats();
  if (p.alpha > 0) {
    p.vx = 2; p.face = 1; p.vy = Math.min(p.vy + 0.62, 11);
    moveX(p, p.vx); p.onGround = false;
    if (moveY(p, p.vy).landed) p.onGround = true;
    p.anim += 0.3;
    if (p.x + p.w / 2 > Game.level.goalX + 90) { p.alpha -= 0.05; if (Game.frame % 4 === 0) sparkle(p.x + p.w / 2, p.y + 10, 1, '#ffe9a0'); }
  } else if (Game.time > 0) {
    const n = Math.min(Game.time, 2); Game.time -= n; Game.score += n * 50;
    if (Game.frame % 3 === 0) sfx('tick');
  } else if (++Game.timer > 90) nextLevel();
  updateCamera();
}
function nextLevel() {
  Game.levelIndex++; Game.checkpoint = null;
  if (Game.levelIndex >= LEVELS.length) { Game.levelIndex = LEVELS.length - 1; Game.state = 'win'; saveHigh(); recordScore(true); sfx('clear'); }
  else { loadLevel(Game.levelIndex); Game.state = 'intro'; Game.timer = 150; }
}
function updateDying() {
  const p = Game.player;
  updatePlats();
  if (Game.timer < 120) { p.vy += 0.45; p.y += p.vy; }
  if (--Game.timer <= 0) {
    Game.lives--; Game.power = 0; Game.ammo = 0;
    if (Game.lives <= 0) { Game.state = 'gameover'; saveHigh(); recordScore(false); sfx('gameover'); }
    else { loadLevel(Game.levelIndex); Game.state = 'intro'; Game.timer = 120; }
  }
}

// ---------- 每格更新（固定 60 FPS） ----------
function step() {
  Game.frame++;
  const L = Game.level;
  switch (Game.state) {
    case 'title': case 'select':
      Game.selT = (Game.selT || 0) + 1;
      Game.titleCam += 1;
      if (Game.titleCam > L.w * T - VW) Game.titleCam = 0;
      break;
    case 'intro':
      if (--Game.timer <= 0) { Game.state = 'play'; input.jump = false; input.fire = false; musicStart(); }
      break;
    case 'play':
      updateMechanics(); updatePlats(); updatePlayer();
      if (Game.state === 'play') { updateArena(); updateEntities(); updateShots(); }
      updateCamera();
      if (Game.state === 'play' && ++Game.timeAcc >= 30) {
        Game.timeAcc = 0; Game.time--;
        if (Game.time === hurryAt() && !Game.hurried) { Game.hurried = true; sfx('hurry'); }
        if (Game.time <= 0) { Game.time = 0; killPlayer(false); }
      }
      break;
    case 'dying': updateDying(); break;
    case 'clear': updateClear(); break;
  }
  if (Game.shake > 0) Game.shake *= 0.85;
  if (Game.shake < 0.3) Game.shake = 0;
  if (Game.banner && --Game.banner.t <= 0) Game.banner = null;
  if (Game.musicNote && --Game.musicNote.t <= 0) Game.musicNote = null;
  if (L) for (const k in L.bumps) { if (--L.bumps[k] <= 0) delete L.bumps[k]; }
  for (const q of particles) { q.x += q.vx; q.y += q.vy; q.vy += q.g; q.life--; q.rot += q.vr; }
  particles = particles.filter(q => q.life > 0);
}

// =====================================================================
//  繪圖
// =====================================================================
function drawBackground(th, cx) {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  th.sky.forEach((c, i) => g.addColorStop(i / (th.sky.length - 1), c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  if (th.stars) {
    ctx.fillStyle = '#fff';
    for (const s of STARS) {
      ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(Game.frame * 0.03 + s.p));
      ctx.fillRect(((s.x - cx * 0.03) % VW + VW) % VW, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }
  const sx = th.sunX, sy = th.sunY;
  if (th.sun === 'sun') {
    const gr = ctx.createRadialGradient(sx, sy, 10, sx, sy, 110);
    gr.addColorStop(0, 'rgba(255,250,210,.9)'); gr.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = gr; circ(ctx, sx, sy, 110); ctx.fill();
    ctx.fillStyle = '#fff8d6'; circ(ctx, sx, sy, 34); ctx.fill();
  } else if (th.sun === 'sunset') {
    const gr = ctx.createRadialGradient(sx, sy, 20, sx, sy, 220);
    gr.addColorStop(0, 'rgba(255,220,150,.8)'); gr.addColorStop(1, 'rgba(255,170,120,0)');
    ctx.fillStyle = gr; circ(ctx, sx, sy, 220); ctx.fill();
    ctx.fillStyle = '#ffd08a'; circ(ctx, sx, sy, 70); ctx.fill();
  } else if (th.sun === 'moon') {
    const gr = ctx.createRadialGradient(sx, sy, 10, sx, sy, 90);
    gr.addColorStop(0, 'rgba(240,240,200,.5)'); gr.addColorStop(1, 'rgba(240,240,200,0)');
    ctx.fillStyle = gr; circ(ctx, sx, sy, 90); ctx.fill();
    ctx.fillStyle = '#f4f1d0'; circ(ctx, sx, sy, 30); ctx.fill();
    ctx.fillStyle = 'rgba(180,175,140,.45)'; circ(ctx, sx - 9, sy - 6, 6); ctx.fill(); circ(ctx, sx + 10, sy + 8, 4); ctx.fill(); circ(ctx, sx + 6, sy - 12, 3); ctx.fill();
  }
  if (th.sun === 'earth') {
    const gr = ctx.createRadialGradient(sx, sy, 20, sx, sy, 110);
    gr.addColorStop(0, 'rgba(120,190,255,.45)'); gr.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = gr; circ(ctx, sx, sy, 110); ctx.fill();
    ctx.fillStyle = vgrad(ctx, sy - 46, sy + 46, '#5fb4ff', '#1f5fb0'); circ(ctx, sx, sy, 46); ctx.fill();
    ctx.fillStyle = '#5fbf6a';
    for (const [dx, dy, rx, ry] of [[-14, -14, 16, 10], [12, 4, 14, 18], [-18, 18, 9, 7]]) { ell(ctx, sx + dx, sy + dy, rx, ry); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ell(ctx, sx + 4, sy - 28, 20, 5); ctx.fill(); ell(ctx, sx - 10, sy + 30, 16, 4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,30,.35)'; ctx.beginPath(); ctx.arc(sx, sy, 46, -Math.PI / 2, Math.PI / 2); ctx.arc(sx + 14, sy, 44, Math.PI / 2, -Math.PI / 2, true); ctx.fill();
  }
  if (th.cloud) {
    ctx.fillStyle = th.cloud;
    const n = th.weather === 'rain' ? 10 : 7;
    for (let i = 0; i < n; i++) {
      const cw = VW + 300, s = 0.7 + hash(i + 40) * 0.6 + (th.weather === 'rain' ? 0.5 : 0);
      const x = ((hash(i) * cw - cx * 0.06 - Game.frame * 0.15) % cw + cw) % cw - 150, y = 40 + hash(i + 20) * (th.weather === 'rain' ? 80 : 150);
      for (const [dx, dy, r] of [[0, 0, 22], [22, -12, 27], [48, -2, 22], [26, 6, 22], [-18, 6, 16]]) { circ(ctx, x + dx * s, y + dy * s, r * s); ctx.fill(); }
    }
  }
  for (const layer of getBg(th).layers) {
    const off = ((cx * layer.par) % LW + LW) % LW;
    ctx.drawImage(layer.img, -off, 0, LW, VH);
    if (LW - off < VW) ctx.drawImage(layer.img, LW - off, 0, LW, VH);
  }
  if (!th.water && !th.noPit) {
    const pit = ctx.createLinearGradient(0, 440, 0, VH);
    pit.addColorStop(0, 'rgba(0,0,0,0)'); pit.addColorStop(1, 'rgba(0,0,0,.6)');
    ctx.fillStyle = pit; ctx.fillRect(0, 440, VW, VH - 440);
  }
  ctx.fillStyle = th.stars || th.indoor || th.dark ? 'rgba(40,44,62,.12)' : 'rgba(58,64,84,.26)';
  ctx.fillRect(0, 0, VW, VH);
}
function drawWater(cx, front) {
  const f = Game.frame;
  ctx.beginPath(); ctx.moveTo(0, VH);
  for (let x = 0; x <= VW; x += 12) ctx.lineTo(x, WATER_Y + (front ? 10 : 0) + Math.sin((x + cx) * 0.03 + f * 0.05 + (front ? 2 : 0)) * 3);
  ctx.lineTo(VW, VH); ctx.closePath();
  const wc = Game.level.theme.waterCol || ['#3f8fb8', '#123850', 'rgba(40,110,150,.5)'];
  if (front) { ctx.fillStyle = wc[2]; ctx.fill(); return; }
  ctx.fillStyle = vgrad(ctx, WATER_Y, VH, wc[0], wc[1]); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
  for (let x = ((-cx * 0.5) % 80 + 80) % 80 - 80; x < VW; x += 80) ln(ctx, x, WATER_Y + 14, x + 26, WATER_Y + 14);
}
function drawWind(L, cx) {
  const w = L.windNow || 0;
  if (!w) return;
  ctx.strokeStyle = 'rgba(230,240,245,.5)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 28; i++) {
    const sp = 9 + hash(i) * 6, len = 30 + hash(i + 7) * 50;
    const x = ((hash(i * 3.3) * VW + Game.frame * sp * Math.sign(w) - cx * 0.4) % (VW + 100) + VW + 100) % (VW + 100) - 50;
    const y = 70 + hash(i * 1.7) * 400 + Math.sin(Game.frame * 0.05 + i) * 6;
    ln(ctx, x, y, x - Math.sign(w) * len, y);
  }
}
function drawWeather(th, cx) {
  if (th.weather === 'rain') {
    ctx.strokeStyle = 'rgba(200,220,240,.45)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (const d of RAIN) {
      const y = (d.y + Game.frame * d.s) % (VH + 40) - 20, x = ((d.x - Game.frame * 2 - cx * 0.3) % VW + VW) % VW;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14);
    }
    ctx.stroke();
  } else if (th.weather === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const d of FLAKES) {
      const y = (d.y + Game.frame * d.s) % (VH + 20) - 10, x = ((d.x + Math.sin(Game.frame * 0.02 + d.p) * 20 - cx * 0.2) % VW + VW) % VW;
      circ(ctx, x, y, d.r); ctx.fill();
    }
  } else if (th.weather === 'leaves') {
    for (const d of LEAVES) {
      const y = (d.y + Game.frame * d.s) % (VH + 30) - 15, x = ((d.x - Game.frame * 0.6 + Math.sin(Game.frame * 0.025 + d.p) * 30 - cx * 0.25) % VW + VW) % VW;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Game.frame * 0.03 + d.p); ctx.scale(1, 0.55 + 0.45 * Math.sin(Game.frame * 0.05 + d.p));
      ctx.fillStyle = d.c; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? d.r * 0.45 : d.r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  } else if (th.weather === 'bubbles') {
    ctx.strokeStyle = 'rgba(220,245,255,.55)'; ctx.lineWidth = 1.2;
    for (const d of FLAKES) {
      if (d.r > 2.4) continue;
      const y = VH - ((d.y + Game.frame * d.s * 0.8) % (VH + 20)), x = ((d.x + Math.sin(Game.frame * 0.03 + d.p) * 10 - cx * 0.3) % VW + VW) % VW;
      circ(ctx, x, y, d.r * 1.3); ctx.stroke();
    }
  } else if (th.weather === 'drip') {
    ctx.fillStyle = 'rgba(170,230,200,.6)';
    for (const d of DRIPS) {
      const t = (Game.frame + d.p) % 240, x = ((d.x - cx * 0.55) % VW + VW) % VW;
      if (t < 40) { const s = t / 40; ell(ctx, x, 66 + s * 3, 2 * s + 0.5, 3 * s + 0.5); ctx.fill(); }
      else { const y = 70 + (t - 40) * d.s; if (y < WATER_Y) { ell(ctx, x, y, 1.6, 4); ctx.fill(); } }
    }
  } else if (th.weather === 'embers') {
    for (const d of FLAKES) {
      if (d.r > 2.2) continue;
      const y = VH - ((d.y + Game.frame * d.s * 0.7) % (VH + 20)), x = ((d.x + Math.sin(Game.frame * 0.03 + d.p) * 16 - cx * 0.3) % VW + VW) % VW;
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(Game.frame * 0.06 + d.p));
      ctx.fillStyle = d.p > 3 ? '#ffb347' : '#ff7a3c'; circ(ctx, x, y, d.r * 0.8); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawTiles(L, cx) {
  const S = getTiles(L.theme), c0 = Math.max(0, Math.floor(cx / T)), c1 = Math.min(L.w - 1, c0 + Math.ceil(VW / T) + 1);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = c0; tx <= c1; tx++) {
    const id = L.grid[ty][tx]; if (!id) continue;
    let img;
    switch (id) {
      case GROUND: { const up = ty === 0 ? EMPTY : L.grid[ty - 1][tx]; img = (ty === 0 || (up !== GROUND && up !== BELT_L && up !== BELT_R)) ? S.top : S.dirt; break; }
      case BELT_L: case BELT_R: img = S.belt; break;
      case LOCK: img = S.lock; break;
      case CANNON_L: img = S.cannonL; break;
      case CANNON_R: img = S.cannonR; break;
      case RHY_A: case RHY_B: {
        const solidNow = isSolid(id), per = L.def.rhythm || 90, left = per - (Game.frame % per);
        const X = tx * T - cx, Y = ty * T;
        if (solidNow) {
          ctx.globalAlpha = left < 24 && Math.floor(left / 4) % 2 === 0 ? 0.45 : 1;
          ctx.drawImage(id === RHY_A ? S.rhyA : S.rhyB, X, Y, T, T); ctx.globalAlpha = 1;
        } else {
          ctx.strokeStyle = id === RHY_A ? 'rgba(255,143,216,.55)' : 'rgba(127,244,255,.55)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
          rrPath(ctx, X + 3, Y + 3, T - 6, T - 6, 6); ctx.stroke(); ctx.setLineDash([]);
        }
        continue;
      }
      case CRATE: case GIFT_LIFE: img = S.crate; break;
      case GIFT_FISH: case GIFT_NIP: case GIFT_MULTI: case GIFT_BELL: img = S.gift; break;
      case USED: img = S.used; break;
      case STONE: img = S.stone; break;
      case AWNING: img = S.awning; break;
      case CACTUS: img = S.cactus; break;
      case ICE: img = S.ice; break;
      case BARRIER: img = S.barrier; break;
    }
    const b = L.bumps[ty * L.w + tx], oy = b ? -Math.sin((1 - b / 10) * Math.PI) * 8 : 0;
    const X = tx * T - cx, Y = ty * T + oy;
    ctx.drawImage(img, X, Y, T, T);
    if (id === BELT_L || id === BELT_R) {
      const dir = id === BELT_R ? 1 : -1, off = ((Game.frame * BELT_SPEED * dir) % 16 + 16) % 16;
      ctx.save(); ctx.beginPath(); ctx.rect(X, Y, T, 12); ctx.clip();
      ctx.fillStyle = dir > 0 ? '#7ee081' : '#ff8a6b';
      for (let k = -16; k < T + 16; k += 16) {
        const cx0 = X + k + off;
        ctx.beginPath(); ctx.moveTo(cx0 - 4 * dir, Y + 2); ctx.lineTo(cx0 + 3 * dir, Y + 6); ctx.lineTo(cx0 - 4 * dir, Y + 10);
        ctx.lineTo(cx0 - 1 * dir, Y + 10); ctx.lineTo(cx0 + 6 * dir, Y + 6); ctx.lineTo(cx0 - 1 * dir, Y + 2); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    if (isGift(id) && id !== GIFT_LIFE) {
      ctx.fillStyle = `rgba(255,255,255,${0.1 + 0.1 * Math.sin(Game.frame * 0.08 + tx)})`;
      rrPath(ctx, X + 2, Y + 2, T - 4, T - 4, 4); ctx.fill();
    }
    if (id === GROUND) {
      if (tx > 0 && L.grid[ty][tx - 1] !== GROUND) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(X, Y, 3, T); }
      if (tx < L.w - 1 && L.grid[ty][tx + 1] !== GROUND) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(X + T - 3, Y, 3, T); }
      if (L.theme.flowers && img === S.top && (ty === 0 || L.grid[ty - 1][tx] === EMPTY)) {
        const h = hash(tx * 7.3 + ty);
        if (h < 0.22) {
          const fx = X + 6 + hash(tx) * 20;
          ctx.strokeStyle = '#3f7d2a'; ctx.lineWidth = 1.5; ln(ctx, fx, Y + 2, fx, Y - 6);
          ctx.fillStyle = ['#fff4f4', '#ffd84a', '#ff9fc4'][Math.floor(h * 100) % 3];
          for (let k = 0; k < 5; k++) { const a = k * 1.256; circ(ctx, fx + Math.cos(a) * 2.6, Y - 8 + Math.sin(a) * 2.6, 2); ctx.fill(); }
          ctx.fillStyle = '#f5a623'; circ(ctx, fx, Y - 8, 1.6); ctx.fill();
        } else if (h < 0.45) {
          ctx.strokeStyle = '#4e8f2c'; ctx.lineWidth = 1.5;
          const gx = X + 4 + hash(tx + 3) * 22; ln(ctx, gx, Y + 2, gx - 3, Y - 5); ln(ctx, gx + 2, Y + 2, gx + 2, Y - 7); ln(ctx, gx + 4, Y + 2, gx + 7, Y - 4);
        }
      }
      if (L.theme.leafLitter && img === S.top && (ty === 0 || L.grid[ty - 1][tx] === EMPTY)) {
        for (let k = 0; k < 3; k++) {
          const h = hash(tx * 3.1 + k * 7.7);
          ctx.fillStyle = ['#d9432f', '#f08a24', '#f5c037'][Math.floor(h * 30) % 3];
          ell(ctx, X + 4 + h * 24, Y + 2 + hash(tx + k) * 3, 3.2, 1.6, h * 3); ctx.fill();
        }
      }
    }
  }
}

// ----- 主角：橘貓麻糬 -----
function drawCat(p, cx, scale) {
  if (p.inv > 0 && !p.dead && Math.floor(p.inv / 4) % 2 === 0) return;
  let sc = scale || (p.big ? 1.8 : 1.2);
  if (!scale && p.flash > 0) sc = Math.floor(p.flash / 5) % 2 ? 1.8 : 1.35;
  const f = Game.frame, moving = Math.abs(p.vx) > 0.3, air = !p.onGround, a = p.anim;
  const bob = (!air && moving) ? -Math.abs(Math.sin(a)) * 1.4 : 0;
  const OR = '#f7a24c', ORD = '#d9772a', OUT = '#6b3a14', CREAM = '#fff4e2';
  ctx.save();
  ctx.globalAlpha = clamp(p.alpha, 0, 1);
  ctx.translate(Math.round(p.x + p.w / 2 - cx), Math.round(p.y + p.h));
  if (p.star > 0) {
    const gr = ctx.createRadialGradient(0, -14 * sc, 2, 0, -14 * sc, 26 * sc);
    gr.addColorStop(0, `hsla(${(f * 12) % 360},100%,70%,.6)`); gr.addColorStop(1, `hsla(${(f * 12 + 120) % 360},100%,60%,0)`);
    ctx.fillStyle = gr; circ(ctx, 0, -14 * sc, 26 * sc); ctx.fill();
  }
  if (p.dead) { ctx.translate(0, -13 * sc); ctx.scale(1, -1); ctx.translate(0, 13 * sc); }
  const sq = p.squash;
  ctx.scale(p.face * sc * (2 - sq), sc * sq);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // 尾巴
  const tw = Math.sin(f * 0.1) * 3 + (air ? -4 : 0);
  const tail = () => { ctx.beginPath(); ctx.moveTo(-9, -9 + bob); ctx.bezierCurveTo(-18, -8 + bob, -20, -17 + bob, -15 + tw, -24 + bob); };
  ctx.strokeStyle = OUT; ctx.lineWidth = 6.5; tail(); ctx.stroke();
  ctx.strokeStyle = OR; ctx.lineWidth = 4.3; tail(); ctx.stroke();
  ctx.fillStyle = ORD; circ(ctx, -15 + tw, -24 + bob, 2.2); ctx.fill();
  // 腳
  const leg = (x, ph, dark, raise) => {
    let lx = x, ly = 0;
    if (air) { ly = -2; lx = x + (x > 0 ? 3 : -3); }
    else if (moving) { lx = x + Math.sin(a + ph) * 3.5; ly = -Math.max(0, Math.cos(a + ph)) * 2.5; }
    if (raise) { lx = x + 6; ly = -8; }
    ctx.fillStyle = dark ? ORD : OR; rrPath(ctx, lx - 2.3, ly - 8, 4.6, 8, 2.2); ctx.fill();
    ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = CREAM; ell(ctx, lx, ly - 1, 2.6, 1.6); ctx.fill();
  };
  leg(-6, Math.PI, true); leg(6, 0, true);
  // 身體
  ctx.fillStyle = vgrad(ctx, -17, -3, OR, ORD); ell(ctx, 0, -10 + bob, 11.5, 6.8); ctx.fill();
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = ORD; ctx.lineWidth = 1.6;
  for (const s of [-6, -2, 2]) ln(ctx, s, -16.2 + bob, s + 1.2, -12.5 + bob);
  ctx.fillStyle = CREAM; ell(ctx, 2, -6.4 + bob, 7, 2.6); ctx.fill();
  leg(-4, 0, false); leg(8, Math.PI, false, p.throwT > 0);
  // 頭
  const hx = 10, hy = -17 + bob;
  ctx.fillStyle = OR; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(hx - 6.5, hy - 2.5); ctx.lineTo(hx - 5, hy - 12.5); ctx.lineTo(hx - 0.5, hy - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx + 1, hy - 6.5); ctx.lineTo(hx + 6.5, hy - 12); ctx.lineTo(hx + 7.8, hy - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff9fb2';
  ctx.beginPath(); ctx.moveTo(hx - 5, hy - 4); ctx.lineTo(hx - 4.4, hy - 9.5); ctx.lineTo(hx - 1.8, hy - 5.8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 2.5, hy - 6.2); ctx.lineTo(hx + 5.8, hy - 9.4); ctx.lineTo(hx + 6.5, hy - 3.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = vgrad(ctx, hy - 7, hy + 7, OR, ORD); ell(ctx, hx, hy, 8, 7); ctx.fill();
  ctx.strokeStyle = OUT; ctx.stroke();
  ctx.strokeStyle = ORD; ctx.lineWidth = 1.3;
  ln(ctx, hx - 2, hy - 6.4, hx - 1.6, hy - 3.8); ln(ctx, hx + 0.8, hy - 6.8, hx + 0.8, hy - 4.3);
  ctx.fillStyle = CREAM; ell(ctx, hx + 4.4, hy + 2.6, 4, 2.8); ctx.fill();
  ctx.fillStyle = '#ff7a95';
  ctx.beginPath(); ctx.moveTo(hx + 6.4, hy + 0.4); ctx.lineTo(hx + 8.8, hy + 0.4); ctx.lineTo(hx + 7.6, hy + 2); ctx.closePath(); ctx.fill();
  if (p.dead) {
    ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 1.2;
    ln(ctx, hx + 1.5, hy - 3, hx + 4.5, hy); ln(ctx, hx + 4.5, hy - 3, hx + 1.5, hy);
  } else if (f % 220 < 7) {
    ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 1.2; ln(ctx, hx + 1.6, hy - 1.4, hx + 4.6, hy - 1.4);
  } else {
    ctx.fillStyle = '#2a1a0e'; ell(ctx, hx + 3.1, hy - 1.5, 1.9, 2.4); ctx.fill();
    ctx.fillStyle = '#fff'; circ(ctx, hx + 3.7, hy - 2.4, 0.75); ctx.fill();
  }
  ctx.globalAlpha = clamp(p.alpha, 0, 1) * 0.6; ctx.fillStyle = '#ff9fb2'; ell(ctx, hx + 0.6, hy + 2.6, 1.8, 1.1); ctx.fill();
  ctx.globalAlpha = clamp(p.alpha, 0, 1);
  ctx.strokeStyle = 'rgba(90,55,30,.75)'; ctx.lineWidth = 0.7;
  ln(ctx, hx + 6, hy + 2.6, hx + 12.5, hy + 1.4); ln(ctx, hx + 6, hy + 3.2, hx + 12.5, hy + 4.2);
  // 毛線帽（毛線球狀態）
  if (p.yarn) {
    ctx.fillStyle = '#ff7eb6'; ctx.beginPath(); ctx.arc(hx - 0.5, hy - 3, 8.2, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e0559a'; rrPath(ctx, hx - 8.6, hy - 4.5, 16.2, 3.4, 1.6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 0.8;
    for (let k = -6; k <= 6; k += 3) ln(ctx, hx + k - 0.5, hy - 4.2, hx + k - 0.5, hy - 1.5);
    ctx.fillStyle = '#ffe0f0'; circ(ctx, hx - 1.5, hy - 11.5, 2.6); ctx.fill();
  }
  // 項圈與鈴鐺
  ctx.strokeStyle = '#e23d4a'; ctx.lineWidth = 2.6; ln(ctx, hx - 6, hy + 5.4, hx + 2.5, hy + 6.6);
  ctx.fillStyle = '#ffd23f'; circ(ctx, hx - 1.5, hy + 8.4, 2.3); ctx.fill();
  ctx.strokeStyle = '#a07a10'; ctx.lineWidth = 0.8; ctx.stroke(); ln(ctx, hx - 1.5, hy + 8.8, hx - 1.5, hy + 10.4);
  ctx.restore();
}

// ----- 敵人與道具 -----
function drawMouse(x, by, e) {
  const c = Game.level.theme.mouse, sq = e.dead === 'squish' ? 0.35 : 1, step = Math.sin(e.t * 0.35) * 2.5;
  ctx.save(); ctx.translate(x, by); ctx.scale(e.dir * 1.1, sq * 1.1);
  ctx.strokeStyle = '#e89aa8'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-11, -5); ctx.quadraticCurveTo(-20, -4 + step, -22, -12); ctx.stroke();
  ctx.fillStyle = '#e89aa8'; ell(ctx, -5 + step, -1, 3, 1.8); ctx.fill(); ell(ctx, 5 - step, -1, 3, 1.8); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -16, 0, c[0], c[1]); ell(ctx, -1, -7.5, 11.5, 7.5); ctx.fill();
  ctx.strokeStyle = 'rgba(40,40,60,.6)'; ctx.lineWidth = 1; ctx.stroke();
  ell(ctx, 8, -8, 6.5, 5.5); ctx.fill(); ctx.stroke();
  ell(ctx, 13, -7, 3.5, 2.6); ctx.fill();
  ctx.fillStyle = '#ff7a95'; circ(ctx, 16.2, -7.2, 1.6); ctx.fill();
  ctx.fillStyle = c[0]; circ(ctx, 5, -14, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffb3c2'; circ(ctx, 5, -14, 3); ctx.fill();
  if (e.dead === 'squish') { ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ln(ctx, 9, -10, 12, -10); }
  else { ctx.fillStyle = '#1a1a24'; circ(ctx, 10.4, -10, 1.5); ctx.fill(); ctx.fillStyle = '#fff'; circ(ctx, 10.9, -10.6, 0.5); ctx.fill(); }
  ctx.restore();
}
function drawCrow(x, y, e) {
  const flap = Math.sin(e.t * 0.35), gull = e.gull;
  const body = gull ? ['#ffffff', '#c9d2dc'] : ['#3a3a4e', '#1a1a24'], wing = gull ? '#8e9aa8' : '#2c2c3c';
  ctx.save(); ctx.translate(x, y); ctx.scale(e.dir * 1.1, 1.1);
  ctx.fillStyle = gull ? '#8e9aa8' : '#1f1f2b';
  ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-21, -4); ctx.lineTo(-20, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -8, 8, body[0], body[1]); ell(ctx, 0, 0, 13, 8); ctx.fill();
  if (gull) { ctx.strokeStyle = '#8e9aa8'; ctx.lineWidth = 1; ctx.stroke(); }
  circ(ctx, 11, -4, 6.5); ctx.fill(); if (gull) ctx.stroke();
  ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(24, -3); ctx.lineTo(16, -1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = gull ? '#222' : '#fff'; circ(ctx, 13, -6, gull ? 1.4 : 2.2); ctx.fill();
  if (!gull) { ctx.fillStyle = '#111'; circ(ctx, 13.6, -6, 1.1); ctx.fill(); }
  ctx.fillStyle = wing;
  ctx.beginPath(); ctx.moveTo(-6, -2); ctx.quadraticCurveTo(-4, -4 - 14 * flap, 6, -3 - 10 * flap); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb020'; ctx.fillRect(-2, 7, 1.5, 4); ctx.fillRect(3, 7, 1.5, 4);
  ctx.restore();
}
function drawRobot(x, by, e) {
  ctx.save(); ctx.translate(x, by); ctx.scale(e.dir * 1.15, 1.15);
  ctx.fillStyle = '#333'; circ(ctx, -9, -2.5, 2.5); ctx.fill(); circ(ctx, 9, -2.5, 2.5); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -16, -2, '#f0f2f5', '#a9b0bb'); ell(ctx, 0, -8, 15, 7.5); ctx.fill();
  ctx.strokeStyle = '#5c6370'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#5c6370'; ctx.fillRect(-15, -8, 30, 2);
  ctx.fillStyle = vgrad(ctx, -16, -10, '#7c8594', '#4b5260'); ell(ctx, 0, -12.5, 9, 3.8); ctx.fill();
  const r = e.t * 0.3;
  ctx.strokeStyle = '#e8463c'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) { const a = r + i * Math.PI / 4; ln(ctx, 0, -16, Math.cos(a) * 8, -16 + Math.sin(a) * 3.2 - 1.5); }
  ctx.fillStyle = '#e8463c'; circ(ctx, 0, -16.5, 2.4); ctx.fill();
  ctx.fillStyle = `rgba(80,200,255,${0.6 + 0.4 * Math.sin(e.t * 0.2)})`; circ(ctx, 11, -8.5, 2.2); ctx.fill();
  ctx.strokeStyle = '#8a8f99'; ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const a = -r * 2 + i * Math.PI / 3; ln(ctx, 13, -1.5, 13 + Math.cos(a) * 4, -1.5 + Math.sin(a) * 1.6); }
  ctx.restore();
}
function drawCrab(x, by, e) {
  const sq = e.dead === 'squish' ? 0.4 : 1, snap = Math.abs(Math.sin(e.t * 0.15)) * 0.6, step = Math.sin(e.t * 0.4) * 2;
  ctx.save(); ctx.translate(x, by); ctx.scale(1.05, sq * 1.05);
  ctx.strokeStyle = '#a8261e'; ctx.lineWidth = 2;
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) ln(ctx, s * (5 + k * 3), -5, s * (10 + k * 3), -1 + (k % 2 ? step : -step));
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * 13, -12); ctx.scale(s, 1);
    ctx.fillStyle = '#e8463c'; ell(ctx, 2, 0, 5, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -1); ctx.lineTo(10, -4 - snap * 6); ctx.lineTo(7, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, 1); ctx.lineTo(10, 3 + snap * 4); ctx.lineTo(7, 1); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = vgrad(ctx, -16, -2, '#ff7062', '#c42f24'); ell(ctx, 0, -8, 12, 7.5); ctx.fill();
  ctx.strokeStyle = '#8a1c14'; ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = '#c42f24'; ctx.lineWidth = 1.6; ln(ctx, -3, -14, -4, -19); ln(ctx, 3, -14, 4, -19);
  ctx.fillStyle = '#fff'; circ(ctx, -4, -20, 2.4); ctx.fill(); circ(ctx, 4, -20, 2.4); ctx.fill();
  ctx.fillStyle = '#111'; circ(ctx, -3.6, -20, 1.2); ctx.fill(); circ(ctx, 4.4, -20, 1.2); ctx.fill();
  ctx.strokeStyle = '#8a1c14'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, -8, 3, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.restore();
}
function drawJfish(x, y, e) {
  if (e.wait > 0 || y > VH + 20) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(e.vy, e.vx * 4) * 0.5); ctx.scale(e.vx >= 0 ? 1 : -1, 1);
  ctx.fillStyle = '#3b7fd1'; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-17, -8); ctx.lineTo(-15, 0); ctx.lineTo(-17, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -9, 9, '#7fc4ff', '#2a5fb0'); ell(ctx, 0, 0, 12, 8); ctx.fill();
  ctx.strokeStyle = '#1d3f7a'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(200,235,255,.8)'; ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(4, -15); ctx.lineTo(6, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; circ(ctx, 6, -2, 2.6); ctx.fill(); ctx.fillStyle = '#111'; circ(ctx, 6.6, -2, 1.3); ctx.fill();
  ctx.strokeStyle = '#1d3f7a'; ln(ctx, 9, 3, 12, 2);
  ctx.restore();
}
function drawBat(x, y, e) {
  ctx.save(); ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 2, 2, 0, 2, 26); glow.addColorStop(0, 'rgba(200,170,255,.35)'); glow.addColorStop(1, 'rgba(200,170,255,0)');
  ctx.fillStyle = glow; circ(ctx, 0, 2, 26); ctx.fill();
  const body = vgrad(ctx, -10, 10, '#9a72cc', '#5a3a80');
  if (e.mode === 'hang' && !e.dead) {
    const sway = Math.sin(e.t * 0.05 + e.seed) * 0.08;
    ctx.rotate(sway);
    ctx.strokeStyle = '#2a1a3a'; ctx.lineWidth = 1.5; ln(ctx, -3, -10, -3, -6); ln(ctx, 3, -10, 3, -6);
    ctx.fillStyle = '#7a55a8'; ell(ctx, 0, 1, 11, 10); ctx.fill();
    ctx.strokeStyle = '#2a1a3a'; ctx.lineWidth = 1; ctx.stroke();
    ln(ctx, -4, -6, -5, 8); ln(ctx, 4, -6, 5, 8);
    ctx.fillStyle = body; ell(ctx, 0, 6, 6, 5); ctx.fill();
    ctx.fillStyle = '#4e3274'; ctx.beginPath(); ctx.moveTo(-5, 10); ctx.lineTo(-7, 15); ctx.lineTo(-2, 11); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, 10); ctx.lineTo(7, 15); ctx.lineTo(2, 11); ctx.closePath(); ctx.fill();
    const blink = Math.floor((e.t + e.seed * 50) / 90) % 4 === 0 && (e.t % 90) < 6;
    ctx.fillStyle = '#ffe14a';
    if (!blink) { circ(ctx, -2.5, 6, 1.6); ctx.fill(); circ(ctx, 2.5, 6, 1.6); ctx.fill(); }
  } else {
    const flap = Math.sin(e.t * 0.5);
    ctx.scale(e.dir, 1);
    ctx.fillStyle = '#7a55a8';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(s * 10, -10 - flap * 8, s * 18, -4 - flap * 10);
      ctx.lineTo(s * 15, 1 - flap * 4); ctx.lineTo(s * 11, -1 - flap * 3); ctx.lineTo(s * 7, 3 - flap * 2);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = body; ell(ctx, 0, 0, 7, 7); ctx.fill();
    ctx.strokeStyle = '#2a1a3a'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#4e3274';
    ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(-6, -11); ctx.lineTo(-1, -6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, -4); ctx.lineTo(6, -11); ctx.lineTo(1, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe14a'; circ(ctx, 1.5, -1, 1.8); ctx.fill(); circ(ctx, 5, -1, 1.5); ctx.fill();
    ctx.fillStyle = '#c0392b'; circ(ctx, 2, -1, 0.8); ctx.fill(); circ(ctx, 5.3, -1, 0.7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(2, 3); ctx.lineTo(3, 6); ctx.lineTo(4, 3); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawChestnut(r, e) {
  ctx.save(); ctx.rotate(e.rot || 0);
  ctx.fillStyle = '#7a4a1e';
  for (let k = 0; k < 18; k++) {
    const a = k * Math.PI / 9;
    ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.15) * r * 0.85, Math.sin(a - 0.15) * r * 0.85);
    ctx.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5)); ctx.lineTo(Math.cos(a + 0.15) * r * 0.85, Math.sin(a + 0.15) * r * 0.85); ctx.closePath(); ctx.fill();
  }
  const gr = ctx.createRadialGradient(-4, -5, 2, 0, 0, r); gr.addColorStop(0, '#c98a4a'); gr.addColorStop(1, '#6a3c18');
  ctx.fillStyle = gr; circ(ctx, 0, 0, r - 1); ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,10,.6)'; ctx.lineWidth = 1;
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; ln(ctx, Math.cos(a) * 4, Math.sin(a) * 4, Math.cos(a) * (r - 3), Math.sin(a) * (r - 3)); }
  ctx.restore();
}
function drawSnowball(x, by, e) {
  const r = 14;
  ctx.save(); ctx.translate(x, by - r);
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ell(ctx, 0, r - 1, r, 3); ctx.fill();
  if (e.nut) {
    drawChestnut(r - 2, e);
    ctx.fillStyle = '#fff'; const lx = e.dir * 3;
    ell(ctx, lx - 4, -2, 2.6, 3); ctx.fill(); ell(ctx, lx + 4, -2, 2.6, 3); ctx.fill();
    ctx.fillStyle = '#2a1608'; circ(ctx, lx - 4 + e.dir, -1.5, 1.4); ctx.fill(); circ(ctx, lx + 4 + e.dir, -1.5, 1.4); ctx.fill();
    ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 1.6; ln(ctx, lx - 7, -7, lx - 2, -5); ln(ctx, lx + 7, -7, lx + 2, -5);
    ctx.fillStyle = '#5a8f2a'; ctx.beginPath(); ctx.moveTo(-2, -r - 2); ctx.quadraticCurveTo(6, -r - 10, 10, -r - 3); ctx.quadraticCurveTo(4, -r, -2, -r - 2); ctx.fill();
    ctx.restore(); return;
  }
  ctx.save(); ctx.rotate(e.rot || 0);
  const gr = ctx.createRadialGradient(-4, -5, 2, 0, 0, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#b9d3ec');
  ctx.fillStyle = gr; circ(ctx, 0, 0, r); ctx.fill();
  ctx.fillStyle = 'rgba(150,180,215,.6)';
  for (const [dx, dy] of [[5, 4], [-6, 3], [2, -7], [-3, 8]]) { circ(ctx, dx, dy, 2); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = '#2a3550'; const lx = e.dir * 3;
  circ(ctx, lx - 4, -3, 2); ctx.fill(); circ(ctx, lx + 4, -3, 2); ctx.fill();
  ctx.strokeStyle = '#2a3550'; ctx.lineWidth = 1.5; ln(ctx, lx - 7, -7, lx - 2, -5); ln(ctx, lx + 7, -7, lx + 2, -5);
  ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx + e.dir * 7, 1.5); ctx.lineTo(lx, 3); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawIcicle(x, y, e) {
  const sh = e.shake > 0 && e.shake <= 24 ? Math.sin(e.shake * 2) * 1.5 : 0;
  ctx.save(); ctx.translate(x + sh, y);
  ctx.fillStyle = vgrad(ctx, 0, 28, '#f2fbff', '#8fd0f0');
  ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.lineTo(0, 28); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5aa8d6'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(-1, 1); ctx.lineTo(-1, 16); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawFish(x, y, t, sc = 1, gold = false) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 0.08) * 2); ctx.rotate(Math.sin(t * 0.05) * 0.15); ctx.scale(sc, sc);
  const edge = gold ? '#8a5a00' : '#7a3208';
  ctx.fillStyle = gold ? '#e0a010' : '#ff8a3d'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-12.5, -6); ctx.lineTo(-11, 0); ctx.lineTo(-12.5, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.fillStyle = gold ? vgrad(ctx, -5, 5, '#fff3a0', '#f0b020') : vgrad(ctx, -5, 5, '#ffe2b8', '#ff8a3d'); ell(ctx, 0, 0, 8.5, 5); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = gold ? 'rgba(160,106,0,.6)' : 'rgba(122,50,8,.55)'; ctx.lineWidth = 1; ln(ctx, -3, -3.5, -3, 3.5);
  ctx.fillStyle = '#223'; circ(ctx, 4.5, -1, 1.2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ell(ctx, 0, -2.5, 3.5, 1, 0); ctx.fill();
  ctx.restore();
}
function drawNip(x, y, sc = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(Game.frame * 0.1) * 0.08); ctx.scale(sc, sc);
  ctx.strokeStyle = '#3f7d2a'; ctx.lineWidth = 2; ln(ctx, 0, 11, 0, -6);
  for (const [lx, ly, r] of [[-6, 4, -0.9], [6, 4, 0.9], [-5, -3, -0.6], [5, -3, 0.6], [0, -8, 0]]) {
    ctx.fillStyle = vgrad(ctx, ly - 4, ly + 4, '#9be66b', '#4fa83a'); ell(ctx, lx, ly, 6, 3.3, r + Math.PI / 2 * (lx === 0 ? 1 : 0)); ctx.fill();
    ctx.strokeStyle = '#2f6e22'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.fillStyle = '#c39bff'; circ(ctx, -2, -12, 1.8); ctx.fill(); circ(ctx, 2, -13, 1.8); ctx.fill(); circ(ctx, 0, -15, 1.8); ctx.fill();
  ctx.restore();
  if (Game.frame % 24 < 12) drawStar(x + 11 * sc, y - 10 * sc, 3.5 * sc, '#ffffff');
}
function drawYarnBall(x, y, r, rot, main = '#ff7eb6', dark = '#d94f92') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = vgrad(ctx, -r, r, main, dark); circ(ctx, 0, 0, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, r * 0.14);
  for (const k of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(0, 0, r * 0.95, r * (0.35 + Math.abs(k) * 0.5), k * 1.6, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = dark; ctx.lineWidth = 1; circ(ctx, 0, 0, r); ctx.stroke();
  ctx.restore();
}
function drawBell(x, y, t, sc = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(Math.sin(t * 0.2) * 0.25);
  const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 22); gr.addColorStop(0, `hsla(${(t * 10) % 360},100%,75%,.5)`); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; circ(ctx, 0, 0, 22); ctx.fill();
  ctx.fillStyle = '#e23d4a'; ell(ctx, -5, -11, 4, 2.5, -0.5); ctx.fill(); ell(ctx, 5, -11, 4, 2.5, 0.5); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -9, 9, '#fff2a0', '#e0a010');
  ctx.beginPath(); ctx.moveTo(-9, 6); ctx.quadraticCurveTo(-10, -10, 0, -10); ctx.quadraticCurveTo(10, -10, 9, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#9a6a00'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#c98a00'; rrPath(ctx, -10, 5, 20, 3.5, 1.5); ctx.fill();
  ctx.fillStyle = '#7a5200'; circ(ctx, 0, 10, 2.2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ell(ctx, -4, -4, 1.6, 3.5, 0.3); ctx.fill();
  ctx.restore();
}
function drawCushion(x, y, e) {
  const c = e.comp > 0 ? Math.sin(e.comp / 14 * Math.PI) * 7 : 0;
  ctx.fillStyle = '#6f7684'; rrPath(ctx, x + 2, y + 16, 26, 4, 2); ctx.fill();
  ctx.strokeStyle = '#b9c0cc'; ctx.lineWidth = 2; ctx.beginPath();
  const top = y + 8 + c, bot = y + 16;
  for (let i = 0; i <= 6; i++) ctx.lineTo(i % 2 ? x + 22 : x + 8, lerp(bot, top, i / 6));
  ctx.stroke();
  ctx.fillStyle = vgrad(ctx, y + c, y + c + 9, '#ffa8c8', '#e0588a'); rrPath(ctx, x - 1, y + c, 32, 9, 4.5); ctx.fill();
  ctx.strokeStyle = '#a8345e'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#fff'; circ(ctx, x + 15, y + c + 4.5, 1.4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)'; rrPath(ctx, x + 3, y + c + 1.5, 14, 2, 1); ctx.fill();
}
function drawBoss(x, by, e) {
  ctx.save();
  if (e.inv > 0 && !e.dead && Math.floor(e.inv / 4) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.translate(x, by); ctx.scale(e.dir, 1);
  const walk = e.onGround && Math.abs(e.vx) > 0.1 ? Math.sin(e.t * 0.3) * 3 : 0;
  const breathe = Math.sin(e.t * 0.08) * 1.2, sleep = !e.awake;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (e.final && e.awake && !e.dead) {
    const ag = ctx.createRadialGradient(0, -30, 10, 0, -30, 70);
    ag.addColorStop(0, `rgba(190,90,255,${0.25 + 0.15 * Math.sin(e.t * 0.12)})`); ag.addColorStop(1, 'rgba(190,90,255,0)');
    ctx.fillStyle = ag; circ(ctx, 0, -30, 70); ctx.fill();
  }
  ctx.strokeStyle = '#e89aa8'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-24, -14); ctx.bezierCurveTo(-44, -10, -52, -22, -46, -38 + Math.sin(e.t * 0.1) * 3); ctx.stroke();
  ctx.fillStyle = e.final ? '#5b2a86' : '#b3202f'; ctx.beginPath(); ctx.moveTo(-2, -46); ctx.quadraticCurveTo(-36, -32, -32, -4); ctx.lineTo(-6, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(-30, -8, 22, 3);
  ctx.fillStyle = '#e89aa8'; ell(ctx, -12 + walk, -3, 9, 4); ctx.fill(); ell(ctx, 12 - walk, -3, 9, 4); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -46, 0, '#a2a2b8', '#5e5e74'); ell(ctx, 0, -24 + breathe, 28, 22); ctx.fill();
  ctx.strokeStyle = '#3c3c50'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#dcd4e0'; ell(ctx, 6, -18 + breathe, 15, 12); ctx.fill();
  const hy = -38 + breathe;
  ctx.fillStyle = '#8e8ea6'; circ(ctx, 8, hy - 16, 11); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffb3c2'; circ(ctx, 8, hy - 16, 6.5); ctx.fill();
  ctx.fillStyle = vgrad(ctx, hy - 15, hy + 15, '#a8a8be', '#72728a'); ell(ctx, 20, hy, 17, 15); ctx.fill(); ctx.stroke();
  ell(ctx, 34, hy + 4, 9, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff7a95'; circ(ctx, 42, hy + 3, 3.5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(33, hy + 10, 3, 5); ctx.fillRect(37, hy + 10, 3, 5);
  if (sleep) { ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ln(ctx, 21, hy - 4, 28, hy - 4); }
  else {
    ctx.fillStyle = '#fff'; ell(ctx, 25, hy - 4, 4.5, 4); ctx.fill();
    ctx.fillStyle = e.inv > 0 ? '#222' : '#d62828'; circ(ctx, 26.5, hy - 3.5, 2.2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2.5; ln(ctx, 19, hy - 11, 30, hy - 7);
  }
  ctx.strokeStyle = 'rgba(40,40,50,.7)'; ctx.lineWidth = 1;
  ln(ctx, 36, hy + 6, 50, hy + 3); ln(ctx, 36, hy + 8, 50, hy + 10);
  ctx.fillStyle = vgrad(ctx, hy - 34, hy - 14, '#fff08a', '#e0a010'); ctx.strokeStyle = '#9a6a00'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(8, hy - 14); ctx.lineTo(8, hy - 28); ctx.lineTo(14, hy - 21); ctx.lineTo(20, hy - 32); ctx.lineTo(26, hy - 21); ctx.lineTo(32, hy - 28); ctx.lineTo(32, hy - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e23d4a'; circ(ctx, 20, hy - 19, 2.5); ctx.fill(); ctx.fillStyle = '#3fb3e8'; circ(ctx, 13, hy - 18, 1.8); ctx.fill(); circ(ctx, 27, hy - 18, 1.8); ctx.fill();
  if (e.mode === 'throw' && e.mt % 20 < 10) {
    ctx.strokeStyle = '#8e8ea6'; ctx.lineWidth = 6; ln(ctx, 10, -30, 22, -58);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(16, -60); ctx.lineTo(30, -66); ctx.lineTo(28, -54); ctx.closePath(); ctx.fill();
  }
  if (e.mode === 'summon' && e.mt < 40) {
    ctx.strokeStyle = '#8e8ea6'; ctx.lineWidth = 6; ln(ctx, 4, -30, 0, -62); ln(ctx, 18, -30, 30, -60);
    ctx.save(); ctx.scale(e.dir, 1); txt('！', 0, hy - 56, 26, '#ff6b6b', 'center', 4); ctx.restore();
  }
  if (sleep) txt('Z z', 30, hy - 40 + Math.sin(e.t * 0.05) * 3, 16, '#fff', 'center', 3);
  ctx.restore();
  ctx.globalAlpha = 1;
}
// ----- 第 4、5 大關的新角色與道具 -----
function drawJelly(x, y, e) {
  const f = Game.frame + e.seed * 30, pulse = Math.sin(f * 0.12);
  ctx.save(); ctx.translate(x, y);
  const g = ctx.createRadialGradient(0, -4, 2, 0, -4, 20); g.addColorStop(0, 'rgba(255,190,240,.55)'); g.addColorStop(1, 'rgba(255,190,240,0)');
  ctx.fillStyle = g; circ(ctx, 0, -4, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,230,.8)'; ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    const sx = -9 + k * 6; ctx.beginPath(); ctx.moveTo(sx, 0);
    for (let i = 1; i <= 4; i++) ctx.lineTo(sx + Math.sin(f * 0.15 + k + i) * 2.5, i * 4);
    ctx.stroke();
  }
  ctx.fillStyle = vgrad(ctx, -14, 2, 'rgba(255,215,245,.95)', 'rgba(230,120,200,.85)');
  ctx.beginPath(); ctx.moveTo(-13 - pulse, 2); ctx.quadraticCurveTo(-14 - pulse, -16, 0, -16); ctx.quadraticCurveTo(14 + pulse, -16, 13 + pulse, 2);
  ctx.quadraticCurveTo(6, -1, 0, 2); ctx.quadraticCurveTo(-6, -1, -13 - pulse, 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#b4458f'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ell(ctx, -5, -10, 4, 2.5); ctx.fill();
  ctx.fillStyle = '#5a1a48'; circ(ctx, -4, -6, 1.6); ctx.fill(); circ(ctx, 4, -6, 1.6); ctx.fill();
  ctx.restore();
}
function drawBullet(x, y, e) {
  ctx.save(); ctx.translate(x, y); ctx.scale(e.dir < 0 ? -1 : 1, 1);
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (let k = 1; k <= 3; k++) { circ(ctx, -14 - k * 7, Math.sin(Game.frame * 0.3 + k) * 2, 4 - k); ctx.fill(); }
  // 鼠博士的罐頭砲彈：一個會飛的魚罐頭
  ctx.rotate(Math.sin(Game.frame * 0.25) * 0.06);
  ctx.fillStyle = vgrad(ctx, -10, 10, '#eef1f5', '#8a93a0'); rrPath(ctx, -14, -10, 28, 20, 5); ctx.fill();
  ctx.strokeStyle = '#4c5460'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#e85d4a'; ctx.fillRect(-10, -7, 20, 14);
  ctx.fillStyle = '#fff3d6'; ell(ctx, 0, 0, 7, 3.6); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-10, -3.5); ctx.lineTo(-10, 3.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#333'; circ(ctx, 4, -0.8, 0.9); ctx.fill();
  ctx.fillStyle = '#b8c0cc'; ctx.fillRect(12, -9, 4, 18);
  ctx.fillStyle = 'rgba(255,255,255,.5)'; rrPath(ctx, -12, -9, 24, 2.5, 1.2); ctx.fill();
  ctx.restore();
}
function drawKey(x, y) {
  const f = Game.frame;
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(f * 0.05) * 0.15);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24); g.addColorStop(0, 'rgba(255,230,120,.6)'); g.addColorStop(1, 'rgba(255,230,120,0)');
  ctx.fillStyle = g; circ(ctx, 0, 0, 24); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -12, 12, '#fff0a0', '#d9a015'); ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1.5;
  circ(ctx, 0, -6, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a5a00'; circ(ctx, 0, -6, 2.6); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -12, 12, '#fff0a0', '#d9a015'); ctx.fillRect(-2, 0, 4, 13); ctx.strokeRect(-2, 0, 4, 13);
  ctx.fillRect(2, 6, 4, 3); ctx.fillRect(2, 10, 5, 3);
  ctx.restore();
  if (f % 30 < 15) drawStar(x + 9, y - 12, 3, '#fff');
}
function drawClock(x, y) {
  const f = Game.frame;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#e0483c'; circ(ctx, -8, -10, 4); ctx.fill(); circ(ctx, 8, -10, 4); ctx.fill();
  ctx.fillStyle = vgrad(ctx, -11, 11, '#ff7a6b', '#c62828'); circ(ctx, 0, 0, 11); ctx.fill();
  ctx.strokeStyle = '#7a1414'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fffbe8'; circ(ctx, 0, 0, 8); ctx.fill();
  ctx.strokeStyle = '#333'; ctx.lineWidth = 1.6;
  ln(ctx, 0, 0, 0, -5.5); const a = f * 0.1; ln(ctx, 0, 0, Math.cos(a) * 5, Math.sin(a) * 5);
  ctx.fillStyle = '#2f9e44'; rrPath(ctx, 5, 4, 14, 10, 4); ctx.fill();
  ctx.restore();
  txt('+', x + 12, y + 9, 11, '#fff', 'center', 0);
}
function drawLamp(x, y) {
  const f = Game.frame, sw = Math.sin(f * 0.04) * 0.08;
  ctx.fillStyle = '#4a3420'; ctx.fillRect(x - 2, y - 50, 4, 50); ctx.fillRect(x - 2, y - 50, 16, 3);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ell(ctx, x, y, 8, 2.5); ctx.fill();
  ctx.save(); ctx.translate(x + 12, y - 44); ctx.rotate(sw);
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.5; ln(ctx, 0, -3, 0, 0);
  const g = ctx.createRadialGradient(0, 14, 2, 0, 14, 30); g.addColorStop(0, 'rgba(255,200,90,.55)'); g.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = g; circ(ctx, 0, 14, 30); ctx.fill();
  ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-6, 0, 12, 3); ctx.fillRect(-6, 25, 12, 3);
  ctx.fillStyle = vgrad(ctx, 3, 25, '#ff6b4a', '#c0301e'); ell(ctx, 0, 14, 9, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(80,20,10,.6)'; ctx.lineWidth = 1; ln(ctx, -4, 4, -4, 24); ln(ctx, 4, 4, 4, 24);
  ctx.fillStyle = `rgba(255,240,170,${0.7 + 0.3 * Math.sin(f * 0.2)})`; ell(ctx, 0, 15, 3.5, 5); ctx.fill();
  ctx.restore();
}
function drawUfo(x, y, e) {
  const f = Game.frame;
  ctx.save();
  if (e.inv > 0 && !e.dead && Math.floor(e.inv / 4) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.translate(x, y);
  if (e.mode === 'warn') ctx.translate(Math.sin(f * 1.3) * 2, 0);
  if (e.awake && !e.dead && (e.mode === 'hover' || e.mode === 'intro')) {
    ctx.fillStyle = 'rgba(160,255,200,.10)'; ctx.beginPath(); ctx.moveTo(-22, 34); ctx.lineTo(22, 34); ctx.lineTo(44, 34 + 120); ctx.lineTo(-44, 34 + 120); ctx.closePath(); ctx.fill();
  }
  // 玻璃罩裡的鼠博士
  ctx.fillStyle = '#8e8ea6'; circ(ctx, -6, -2, 6); ctx.fill(); circ(ctx, 10, -2, 6); ctx.fill();
  ctx.fillStyle = '#ffb3c2'; circ(ctx, -6, -2, 3); ctx.fill(); circ(ctx, 10, -2, 3); ctx.fill();
  ctx.fillStyle = '#a8a8be'; ell(ctx, 2, 8, 11, 10); ctx.fill();
  ctx.fillStyle = '#fff'; circ(ctx, -2, 6, 4.5); ctx.fill(); circ(ctx, 7, 6, 4.5); ctx.fill();
  ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; circ(ctx, -2, 6, 4.5); ctx.stroke(); circ(ctx, 7, 6, 4.5); ctx.stroke(); ln(ctx, 2.5, 6, 2.5, 6);
  ctx.fillStyle = '#222'; circ(ctx, -1.5, 6.5, 1.6); ctx.fill(); circ(ctx, 7.5, 6.5, 1.6); ctx.fill();
  ctx.fillStyle = '#ff7a95'; circ(ctx, 2.5, 12, 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(-4, 15, 14, 3);
  ctx.fillStyle = 'rgba(190,240,255,.35)'; ctx.beginPath(); ctx.arc(2, 20, 24, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(230,250,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ell(ctx, -9, 4, 4, 7); ctx.fill();
  // 碟身
  ctx.fillStyle = vgrad(ctx, 18, 38, '#e6ebf2', '#7d8796'); ell(ctx, 0, 28, 44, 11); ctx.fill();
  ctx.strokeStyle = '#3e4652'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#4b5463'; ell(ctx, 0, 36, 26, 5); ctx.fill();
  for (let k = 0; k < 6; k++) {
    const lx = -35 + k * 14, on = (Math.floor(f / 8) + k) % 3 === 0;
    ctx.fillStyle = e.mode === 'warn' ? (f % 8 < 4 ? '#ff4040' : '#ffd0d0') : on ? '#ffe066' : '#7ee081'; circ(ctx, lx, 28, 3); ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  if (e.awake && !e.dead && e.mode === 'low' && Math.floor(f / 20) % 2 === 0) txt('踩它！', x, y - 32, 16, '#ffe066', 'center', 4);
}
function drawBomb(c, cx) {
  const x = c.x + c.w / 2 - cx, y = c.y + c.h / 2;
  ctx.fillStyle = vgrad(ctx, y - 9, y + 9, '#5d6472', '#1d2027'); circ(ctx, x, y, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)'; circ(ctx, x - 3, y - 3, 2.5); ctx.fill();
  ctx.fillStyle = '#9aa0aa'; ctx.fillRect(x - 3, y - 13, 6, 4);
  ctx.strokeStyle = '#c8a060'; ctx.lineWidth = 1.5; ln(ctx, x, y - 13, x + 4, y - 17);
  if (Game.frame % 6 < 3) drawStar(x + 4, y - 18, 3.5, '#ffb347');
}
function drawRaft(pl, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x + 4, y + pl.h + 2, pl.w - 4, 6);
  ctx.fillStyle = vgrad(ctx, y - 8, y + pl.h + 6, '#e8c08a', '#a8763e');
  ctx.beginPath(); ctx.moveTo(x - 4, y - 2); ctx.lineTo(x + pl.w + 4, y - 2); ctx.lineTo(x + pl.w - 6, y + pl.h + 6); ctx.lineTo(x + 6, y + pl.h + 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6e4a20'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(110,74,32,.6)'; ctx.lineWidth = 1; ln(ctx, x + 2, y + 6, x + pl.w - 2, y + 6);
  ctx.fillStyle = '#c4935a'; ctx.fillRect(x - 4, y - 4, pl.w + 8, 4);
  pawPrint(ctx, x + pl.w / 2, y + 11, 0.9, 'rgba(110,74,32,.6)');
  // 小桅杆與旗子
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2.5; ln(ctx, x + pl.w - 14, y - 4, x + pl.w - 14, y - 40);
  ctx.fillStyle = '#ff7a6b'; ctx.beginPath(); ctx.moveTo(x + pl.w - 13, y - 40); ctx.lineTo(x + pl.w + 6 + Math.sin(Game.frame * 0.2) * 2, y - 34); ctx.lineTo(x + pl.w - 13, y - 28); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
  const w = Math.sin(Game.frame * 0.1) * 3; ln(ctx, x - 10 + w, y + pl.h + 7, x + 4 + w, y + pl.h + 7); ln(ctx, x + pl.w - 4 - w, y + pl.h + 7, x + pl.w + 10 - w, y + pl.h + 7);
}
// 停電：整個畫面變暗，只剩貓咪和燈籠旁邊亮亮的
let darkCv = null, darkCtx = null;
function drawDarkness(L, cx) {
  if (!darkCv) { darkCv = document.createElement('canvas'); darkCv.width = VW * DPR; darkCv.height = VH * DPR; darkCtx = darkCv.getContext('2d'); }
  const d = darkCtx, f = Game.frame, flash = f % 480 < 10 ? 1 - (f % 480) / 10 : 0;
  if (f % 480 === 0 && Game.state === 'play') sfx('thunder');
  d.setTransform(DPR, 0, 0, DPR, 0, 0);
  d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, VW, VH);
  d.fillStyle = `rgba(5,6,20,${0.93 - flash * 0.8})`; d.fillRect(0, 0, VW, VH);
  d.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => { const g = d.createRadialGradient(x, y, r * 0.25, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.beginPath(); d.arc(x, y, r, 0, Math.PI * 2); d.fill(); };
  const p = Game.player;
  if (p && Game.state !== 'title') hole(p.x + p.w / 2 - cx, p.y + p.h / 2, (p.star > 0 ? 240 : 165) + Math.sin(f * 0.1) * 4);
  for (const e of L.ents) if ((e.type === 'lamp' || e.type === 'key') && e.x > cx - 160 && e.x < cx + VW + 160) hole(e.x + e.w / 2 - cx + (e.type === 'lamp' ? 12 : 0), e.type === 'lamp' ? e.y + e.h - 30 : e.y + e.h / 2, e.type === 'lamp' ? 125 + Math.sin(f * 0.13 + e.seed) * 5 : 60);
  for (const s of L.shots) hole(s.x + 6 - cx, s.y + 6, 50);
  if (Game.state === 'title') hole(VW / 2, VH / 2, 600);
  hole(L.goalX - cx + 84, L.goalY - 40, 150);
  ctx.drawImage(darkCv, 0, 0, VW, VH);
}
function drawEnt(e, cx) {
  const x = Math.round(e.x - cx), y = Math.round(e.y);
  ctx.save();
  if (e.dead === 'flip') { ctx.translate(x + e.w / 2, y + e.h / 2); ctx.scale(1, -1); ctx.translate(-(x + e.w / 2), -(y + e.h / 2)); }
  switch (e.type) {
    case 'fish': {
      const fx = x + e.w / 2, fy = y + e.h / 2, gl = ctx.createRadialGradient(fx, fy, 2, fx, fy, 19);
      gl.addColorStop(0, 'rgba(255,250,220,.75)'); gl.addColorStop(1, 'rgba(255,250,220,0)');
      ctx.fillStyle = gl; circ(ctx, fx, fy, 19); ctx.fill();
      drawFish(fx, fy, Game.frame + e.seed * 20, 1.3);
      if ((Game.frame + e.seed * 37 | 0) % 90 < 8) drawStar(fx + 8, fy - 8, 3, '#fff');
      break;
    }
    case 'gfish': drawFish(x + e.w / 2, y + e.h / 2, Game.frame, 1.9, true); if (Game.frame % 20 < 10) drawStar(x + e.w, y, 4, '#fff'); break;
    case 'nip': drawNip(x + e.w / 2, y + e.h / 2, 1.35); break;
    case 'yarnItem': drawYarnBall(x + e.w / 2, y + e.h / 2 + Math.sin(Game.frame * 0.1) * 1.5, 14, Game.frame * 0.03); if (Game.frame % 24 < 12) drawStar(x + e.w, y, 4.5, '#fff'); break;
    case 'bell': drawBell(x + e.w / 2, y + e.h / 2, Game.frame, 1.35); break;
    case 'cushion': drawCushion(x, y, e); break;
    case 'mouse': drawMouse(x + e.w / 2, y + e.h, e); break;
    case 'crow': drawCrow(x + e.w / 2, y + e.h / 2, e); break;
    case 'robot': drawRobot(x + e.w / 2, y + e.h, e); break;
    case 'crab': drawCrab(x + e.w / 2, y + e.h, e); break;
    case 'jfish': drawJfish(x + e.w / 2, y + e.h / 2, e); break;
    case 'snowball': drawSnowball(x + e.w / 2, y + e.h, e); break;
    case 'icicle': drawIcicle(x + e.w / 2, y, e); break;
    case 'bat': drawBat(x + e.w / 2, y + e.h / 2, e); break;
    case 'boss': if (e.ufo) drawUfo(x + e.w / 2, y, e); else drawBoss(x + e.w / 2, y + e.h, e); break;
    case 'jelly': drawJelly(x + e.w / 2, y + e.h * 0.6, e); break;
    case 'bullet': drawBullet(x + e.w / 2, y + e.h / 2, e); break;
    case 'key': drawKey(x + e.w / 2, y + e.h / 2); break;
    case 'clock': drawClock(x + e.w / 2, y + e.h / 2); break;
    case 'lamp': drawLamp(x + e.w / 2, y + e.h); break;
  }
  ctx.restore();
}
function drawShots(L, cx) {
  for (const s of L.shots) {
    ctx.strokeStyle = 'rgba(255,126,182,.6)'; ctx.lineWidth = 1.2;
    ln(ctx, s.x + 6 - cx, s.y + 6, s.x + 6 - cx - s.vx * 2.5, s.y + 6 - s.vy * 2);
    drawYarnBall(s.x + 6 - cx, s.y + 6, 6.5, s.rot);
  }
  for (const c of L.eshots) {
    if (c.bomb) { drawBomb(c, cx); continue; }
    ctx.save(); ctx.translate(c.x + 8 - cx, c.y + 6); ctx.rotate(c.rot);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(-9, 6); ctx.lineTo(9, 6); ctx.lineTo(9, -7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c98a00'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#e0a800'; circ(ctx, 4, 2, 1.8); ctx.fill(); circ(ctx, 6.5, -2.5, 1.2); ctx.fill(); circ(ctx, 0, 4, 1.2); ctx.fill();
    ctx.restore();
  }
}
function drawPlat(pl, cx) {
  const sh = pl.kind === 'fall' && pl.trig > 0 && pl.trig <= 30 ? Math.sin(pl.trig * 1.7) * 1.5 : 0;
  const x = Math.round(pl.x - cx + sh), y = Math.round(pl.y);
  if (x > VW || x + pl.w < 0) return;
  if (pl.kind === 'raft') { drawRaft(pl, x, y); return; }
  const fall = pl.kind === 'fall';
  if (!fall) { ctx.strokeStyle = 'rgba(70,45,20,.75)'; ctx.lineWidth = 1.5; ln(ctx, x + 8, y, x + 8, 0); ln(ctx, x + pl.w - 8, y, x + pl.w - 8, 0); }
  ctx.fillStyle = 'rgba(0,0,0,.2)'; rrPath(ctx, x + 3, y + 5, pl.w, pl.h, 4); ctx.fill();
  ctx.fillStyle = fall ? vgrad(ctx, y, y + pl.h, '#f0d49a', '#b08850') : vgrad(ctx, y, y + pl.h, '#dca46a', '#8a5a2b');
  rrPath(ctx, x, y, pl.w, pl.h, 4); ctx.fill();
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.2; ctx.stroke();
  for (let i = 32; i < pl.w; i += 32) ln(ctx, x + i + 0.5, y + 2, x + i + 0.5, y + pl.h - 2);
  if (fall) { ctx.strokeStyle = 'rgba(90,58,26,.8)'; ctx.beginPath(); ctx.moveTo(x + 12, y + 2); ctx.lineTo(x + 18, y + 7); ctx.lineTo(x + 14, y + 12); ctx.moveTo(x + pl.w - 14, y + 3); ctx.lineTo(x + pl.w - 20, y + 9); ctx.stroke(); }
  else { ctx.fillStyle = '#5a3a1a'; circ(ctx, x + 8, y + 7, 1.6); ctx.fill(); circ(ctx, x + pl.w - 8, y + 7, 1.6); ctx.fill(); }
}
const CHASER_REACH = 66;
function drawChaser() {
  const f = Game.frame, sx = -20 + Math.sin(f * 0.15) * 4, by = 448 + Math.sin(f * 0.3) * 2;
  ctx.save(); ctx.lineJoin = 'round';
  for (let k = 0; k < 3; k++) {
    const fy = by - 90 + k * 30, fl = 20 + Math.sin(f * 0.6 + k) * 8;
    ctx.fillStyle = 'rgba(255,150,60,.8)'; ctx.beginPath(); ctx.moveTo(sx - 96, fy - 7); ctx.lineTo(sx - 96 - fl, fy); ctx.lineTo(sx - 96, fy + 7); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#23262d'; rrPath(ctx, sx - 96, by - 22, 150, 24, 12); ctx.fill();
  for (let k = 0; k < 4; k++) {
    const wx = sx - 80 + k * 36, wy = by - 10;
    ctx.fillStyle = '#4b5260'; circ(ctx, wx, wy, 10); ctx.fill();
    ctx.strokeStyle = '#9aa1ad'; ctx.lineWidth = 2;
    for (let s = 0; s < 3; s++) { const a = f * 0.3 + s * 2.09; ln(ctx, wx, wy, wx + Math.cos(a) * 8, wy + Math.sin(a) * 8); }
  }
  ctx.fillStyle = vgrad(ctx, by - 150, by - 20, '#9aa3b3', '#545c6b'); rrPath(ctx, sx - 96, by - 150, 120, 132, 18); ctx.fill();
  ctx.strokeStyle = '#30353f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#f2c230'; ctx.fillRect(sx - 96, by - 60, 120, 12);
  ctx.fillStyle = '#2b2b33'; for (let k = 0; k < 120; k += 16) ctx.fillRect(sx - 96 + k, by - 60, 8, 12);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; for (const [rx, ry] of [[-84, -138], [8, -138], [-84, -72], [8, -72]]) { circ(ctx, sx + rx, by + ry, 3); ctx.fill(); }
  ctx.fillStyle = '#7c8594'; circ(ctx, sx - 10, by - 150, 26); ctx.fill(); ctx.strokeStyle = '#30353f'; ctx.stroke();
  ctx.fillStyle = '#ff9fb2'; circ(ctx, sx - 10, by - 150, 15); ctx.fill();
  const open = Math.abs(Math.sin(f * 0.22)) * 16;
  ctx.fillStyle = vgrad(ctx, by - 130, by - 60, '#b5bdcb', '#6d7584');
  ctx.beginPath(); ctx.moveTo(sx + 10, by - 130); ctx.quadraticCurveTo(sx + 70, by - 128, sx + 96, by - 92); ctx.lineTo(sx + 10, by - 86); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 10, by - 84 + open * 0.2); ctx.lineTo(sx + 88, by - 86 + open); ctx.quadraticCurveTo(sx + 60, by - 50 + open, sx + 10, by - 54); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  for (let k = 0; k < 5; k++) { const tx = sx + 20 + k * 14; ctx.beginPath(); ctx.moveTo(tx, by - 92); ctx.lineTo(tx + 6, by - 80); ctx.lineTo(tx + 12, by - 92); ctx.closePath(); ctx.fill(); }
  for (let k = 0; k < 4; k++) { const tx = sx + 22 + k * 15; ctx.beginPath(); ctx.moveTo(tx, by - 84 + open); ctx.lineTo(tx + 6, by - 96 + open); ctx.lineTo(tx + 12, by - 84 + open); ctx.closePath(); ctx.fill(); }
  const eg = ctx.createRadialGradient(sx + 48, by - 112, 1, sx + 48, by - 112, 18); eg.addColorStop(0, 'rgba(255,60,60,.9)'); eg.addColorStop(1, 'rgba(255,60,60,0)');
  ctx.fillStyle = eg; circ(ctx, sx + 48, by - 112, 18); ctx.fill();
  ctx.fillStyle = '#ffdddd'; circ(ctx, sx + 48, by - 112, 4); ctx.fill();
  ctx.fillStyle = f % 20 < 10 ? '#ff4040' : '#a01818'; circ(ctx, sx + 95, by - 93, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(40,40,50,.8)'; ctx.lineWidth = 1.5; ln(ctx, sx + 92, by - 96, sx + 112, by - 104); ln(ctx, sx + 92, by - 90, sx + 112, by - 88);
  ctx.restore();
}
function drawFlag(c, cx) {
  const x = c.x - cx, gy = c.y;
  if (x < -60 || x > VW + 60) return;
  ctx.fillStyle = '#6b5a48'; ctx.fillRect(x - 2, gy - 84, 4, 84);
  ctx.fillStyle = '#ffd23f'; circ(ctx, x, gy - 86, 3.5); ctx.fill();
  ctx.fillStyle = '#8a7a68'; rrPath(ctx, x - 8, gy - 6, 16, 6, 2); ctx.fill();
  const t = Game.frame * 0.15, len = 34, on = c.on;
  const yAt = (u, side) => side * (6 - u * 2) + (on ? Math.sin(t + u * 4) * 3 * u : u * u * 24);
  ctx.save(); ctx.translate(x + 2, gy - 78);
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) { const u = i / 8; ctx.lineTo(u * len, yAt(u, -1)); }
  for (let i = 8; i >= 0; i--) { const u = i / 8; ctx.lineTo(u * len, yAt(u, 1)); }
  ctx.closePath();
  ctx.fillStyle = on ? '#ff5a4f' : '#9aa0aa'; ctx.fill();
  ctx.strokeStyle = on ? '#a8261e' : '#5f6570'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#fff'; circ(ctx, 5, yAt(0.15, 0) - 1, 2.6); ctx.fill();
  ctx.fillStyle = '#222'; circ(ctx, 5.5, yAt(0.15, 0) - 1, 1.2); ctx.fill();
  ctx.restore();
}
function drawHouse(L, cx) {
  const x = Math.round(L.goalX - cx), gy = L.goalY;
  if (x < -220 || x > VW + 60) return;
  const w = 128, h = 100;
  ctx.fillStyle = '#9c5a3c'; ctx.fillRect(x + 90, gy - h - 46, 14, 34);
  const lg = ctx.createRadialGradient(x + 84, gy - 30, 10, x + 84, gy - 30, 120);
  lg.addColorStop(0, 'rgba(255,220,140,.35)'); lg.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = lg; circ(ctx, x + 84, gy - 30, 120); ctx.fill();
  ctx.fillStyle = vgrad(ctx, gy - h, gy, '#fff1d6', '#e6cfa6'); ctx.fillRect(x + 8, gy - h, w - 16, h);
  ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 2; ctx.strokeRect(x + 8, gy - h, w - 16, h);
  ctx.fillStyle = vgrad(ctx, gy - h - 56, gy - h, '#e2604a', '#b03e2c');
  ctx.beginPath(); ctx.moveTo(x - 8, gy - h + 4); ctx.lineTo(x + w / 2, gy - h - 58); ctx.lineTo(x + w + 8, gy - h + 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a2a1c'; ctx.stroke();
  if (L.theme.weather === 'snow') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 8, gy - h + 4); ctx.lineTo(x + w / 2, gy - h - 58); ctx.lineTo(x + w + 8, gy - h + 4); ctx.lineTo(x + w + 2, gy - h + 4); ctx.lineTo(x + w / 2, gy - h - 50); ctx.lineTo(x - 2, gy - h + 4); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#7a4a24'; rrPath(ctx, x + w / 2 - 32, gy - h - 26, 64, 22, 5); ctx.fill();
  txt(L.def.goalLabel, x + w / 2, gy - h - 15, 14, '#ffe9b0', 'center', 0);
  ctx.fillStyle = '#ffd77a'; ctx.fillRect(x + 20, gy - h + 22, 28, 26);
  ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 2; ctx.strokeRect(x + 20, gy - h + 22, 28, 26);
  ln(ctx, x + 34, gy - h + 22, x + 34, gy - h + 48); ln(ctx, x + 20, gy - h + 35, x + 48, gy - h + 35);
  ctx.fillStyle = '#8a5530'; rrPath(ctx, x + 64, gy - 64, 40, 64, 8); ctx.fill();
  ctx.strokeStyle = '#5a3418'; ctx.stroke();
  const glow = 0.6 + 0.4 * Math.sin(Game.frame * 0.08);
  ctx.fillStyle = `rgba(255,215,120,${glow})`; rrPath(ctx, x + 72, gy - 26, 24, 22, 7); ctx.fill();
  pawPrint(ctx, x + 84, gy - 46, 1.4, 'rgba(255,230,180,.75)');
}

function drawParticles(cx) {
  for (const q of particles) {
    const a = clamp(q.life / q.max, 0, 1), x = q.x - cx, y = q.y;
    switch (q.k) {
      case 'dust': ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#fff'; circ(ctx, x, y, q.size * (1.6 - a)); ctx.fill(); break;
      case 'spark': ctx.globalAlpha = a; drawStar(x, y, q.size * a + 1, q.color); break;
      case 'drop': ctx.globalAlpha = a; ctx.fillStyle = q.color; circ(ctx, x, y, q.size); ctx.fill(); break;
      case 'bubble': ctx.globalAlpha = a * 0.8; ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 1.2; circ(ctx, x + Math.sin(q.life * 0.2) * 1.5, y, q.size); ctx.stroke(); break;
      case 'frag': ctx.globalAlpha = Math.min(1, a * 2); ctx.save(); ctx.translate(x, y); ctx.rotate(q.rot); ctx.fillStyle = q.color; ctx.fillRect(-4, -4, 8, 8); ctx.restore(); break;
      case 'fish': ctx.globalAlpha = 1; drawFish(x, y, Game.frame * 3, 1.5); break;
      case 'text': ctx.globalAlpha = a; txt(q.text, x, y, 16, q.color, 'center', 3); break;
    }
  }
  ctx.globalAlpha = 1;
}

// ----- HUD 與畫面 -----
function catIcon(x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#f7a24c'; ctx.strokeStyle = '#6b3a14'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-7, -12); ctx.lineTo(-2, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(7, -12); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ell(ctx, 0, 0, 10, 8.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2a1a0e'; circ(ctx, -3.5, -1, 1.5); ctx.fill(); circ(ctx, 3.5, -1, 1.5); ctx.fill();
  ctx.fillStyle = '#ff7a95'; circ(ctx, 0, 2, 1.3); ctx.fill();
  ctx.restore();
}
function drawHUD() {
  const g = ctx.createLinearGradient(0, 0, 0, 58); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, 58);
  catIcon(30, 26); txt(`× ${Game.lives}`, 48, 26, 20, '#fff');
  drawFish(132, 26, 0, 1.2); txt(`× ${String(Game.fish).padStart(2, '0')}`, 150, 26, 20, '#fff');
  txt(`分數 ${String(Game.score).padStart(7, '0')}`, 250, 26, 20, '#fff');
  if (Game.practice) txt('🎯 練習模式', 250, 52, 14, '#ffb3d0', 'left', 3);
  const def = LEVELS[Game.levelIndex] || LEVELS[0];
  txt(`${def.id}  ${def.name}`, 620, 26, 20, '#ffd54a', 'center');
  txt(`時間 ${Game.time}`, 935, 26, 20, Game.time <= hurryAt() ? (Game.level && Game.level.def.clockBonus && Game.frame % 30 < 15 ? '#ffffff' : '#ff6b6b') : '#fff', 'right');
  const p = Game.player;
  if (p && p.yarn) { drawYarnBall(462, 26, 9, 0); txt(`× ${p.ammo}`, 476, 27, 18, p.ammo <= 2 ? '#ff9f9f' : '#ffd0e8'); }
  if (p && p.star > 0) { drawBell(530, 26, Game.frame); txt(`${Math.ceil(p.star / 60)}`, 544, 27, 16, '#ffe066'); }
  if (muted) txt('靜音', 935, 52, 14, '#ccc', 'right', 3);
  else if (!musicOn) txt('音樂關', 935, 52, 14, '#ccc', 'right', 3);
  const LL = Game.level;
  if (LL && LL.lock) {
    drawKey(30, 60);
    txt(LL.keyGot ? '鑰匙 ✔' : '找鑰匙！', 46, 61, 15, LL.keyGot ? '#7ee081' : '#ffe066', 'left', 3);
  }
  if (LL && LL.def.wind) {
    const w = LL.windNow;
    txt(w > 0 ? '風向 ➜➜ 順風' : w < 0 ? '逆風 ⬅⬅ 風向' : '風停了…', 620, 54, 15, w ? '#cfe8ff' : '#9fb0c0', 'center', 3);
  }
  // 魔王血條
  const L = Game.level, b = L && L.arena && L.arena.active ? L.ents.find(e => e.type === 'boss' && !e.dead) : null;
  if (b) {
    const bn = L.def.bossName || '鼠王';
    ctx.font = `900 16px ${FONT}`; const lw = ctx.measureText(bn).width;
    const px = VW / 2 - 100 - lw - 24;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; rrPath(ctx, px, 62, VW / 2 + 170 - px, 30, 10); ctx.fill();
    txt(bn, VW / 2 - 110, 77, 16, '#ffd54a', 'right');
    ctx.fillStyle = '#3a1010'; rrPath(ctx, VW / 2 - 100, 70, 255, 14, 6); ctx.fill();
    ctx.fillStyle = vgrad(ctx, 70, 84, '#ff7a6b', '#c62828'); rrPath(ctx, VW / 2 - 100, 70, Math.max(0.01, 255 * b.hp / b.max), 14, 6); ctx.fill();
  }
  if (Game.banner) {
    const B = Game.banner, a = Math.min(1, B.t / 20, (B.max - B.t) / 10);
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 150, VW, 70);
    txt(B.text, VW / 2, 185, 36, B.color, 'center', 6);
    ctx.restore();
  }
}
function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(20,16,40,.78)'; rrPath(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,213,74,.7)'; ctx.lineWidth = 2; ctx.stroke();
}
function drawTitle() {
  const f = Game.frame;
  ctx.fillStyle = 'rgba(10,8,30,.35)'; ctx.fillRect(0, 0, VW, VH);
  ctx.save(); ctx.translate(VW / 2, 80 + Math.sin(f * 0.04) * 4);
  ctx.font = `900 72px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = '#4a2410'; ctx.strokeText('小橘貓回家記', 0, 0);
  const tg = ctx.createLinearGradient(0, -36, 0, 36); tg.addColorStop(0, '#fff1a0'); tg.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = tg; ctx.fillText('小橘貓回家記', 0, 0);
  ctx.restore();
  txt(`${LEVELS.length} 個關卡＋3 場魔王戰！幫橘貓「麻糬」打倒鼠王、救出小貓湯圓！`, VW / 2, 138, 20, '#fff', 'center', 5);
  const mock = { x: 150, y: 296, w: 26, h: 30, face: 1, big: false, yarn: true, star: 0, squash: 1 + Math.sin(f * 0.08) * 0.03, onGround: true, vx: 0, anim: 0, inv: 0, dead: false, alpha: 1, flash: 0, throwT: 0 };
  drawCat(mock, 0, 3.2);
  panel(290, 168, 500, 268);
  const lines = [
    ['移動', '← →  或  A D'], ['跳躍', '空白鍵 / ↑ / W（長按跳更高）'], ['衝刺', 'Shift 或 X（衝刺可以跳更遠）'], ['丟毛線', 'C 或 J（第一次 10 顆，之後每次 +5）'], ['其他', 'P 暫停　M 靜音　N 背景音樂開關'],
  ];
  lines.forEach(([k, v], i) => { txt(k, 318, 196 + i * 29, 18, '#ffd54a', 'left', 3); txt(v, 395, 196 + i * 29, 18, '#fff', 'left', 3); });
  txt('🐭 踩老鼠、烏鴉、螃蟹、蝙蝠的頭可以打倒牠們', 318, 348, 16, '#cfe8ff', 'left', 3);
  txt('🤖 掃地機器人、雪球怪、刺栗子不能踩，用毛線球打！', 318, 373, 16, '#ffb3b3', 'left', 3);
  txt('🎁 驚喜箱：小魚乾、貓薄荷、毛線球、幸運貓鈴', 318, 398, 16, '#c9ff9a', 'left', 3);
  txt('📦 有些紙箱裡藏著金色魚（多一條命）', 318, 421, 15, '#ffe9a0', 'left', 3);
  if (Game.practice) {
    ctx.fillStyle = 'rgba(200,50,110,.9)'; rrPath(ctx, VW / 2 - 260, 442, 520, 54, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,235,.8)'; ctx.lineWidth = 2; ctx.stroke();
    txt(`🎯 練習模式：${practiceLabel()}`, VW / 2, 460, 21, '#ffffff', 'center', 4);
    txt(Math.floor(f / 30) % 2 === 0 ? '按 Enter 或點畫面開始（分數不列入排行榜）' : ' ', VW / 2, 484, 15, '#ffe9a0', 'center', 3);
  } else if (Math.floor(f / 30) % 2 === 0) txt('按 Enter 或空白鍵開始（手機請點畫面）', VW / 2, 470, 24, '#ffffff', 'center', 6);
  const top = (Online.status === 'ok' && Online.list && Online.list[0]) || rankList(loadBoard())[0];
  txt(`👤 玩家：${Game.name || '（未設定）'}　${TOUCH ? '點這裡更換' : '按 Q 更換'}`, VW / 2, 506, 18, '#ffe9a0', 'center', 4);
  if (top) txt(`${Online.status === 'ok' ? '🌏 線上' : '🏆 '}第一名 ${top.n}　${top.s} 分`, VW / 2, 530, 14, '#ffd54a', 'center', 3);
  txt(VERSION, VW - 12, VH - 14, 13, 'rgba(255,255,255,.6)', 'right', 3);
  txt(`♪ 背景音樂：${musicOn ? '開' : '關'}（${TOUCH ? '按 ♪ 鍵' : '按 N'}切換）`, 12, VH - 14, 13, musicOn ? 'rgba(255,255,255,.6)' : '#ffb3b3', 'left', 3);
}
function drawIntro() {
  const def = LEVELS[Game.levelIndex];
  ctx.fillStyle = '#0b0a1c'; ctx.fillRect(0, 0, VW, VH);
  txt(`世界 ${def.id}`, VW / 2, 180, 40, '#ffd54a', 'center', 6);
  txt(def.name, VW / 2, 235, 46, '#ffffff', 'center', 7);
  catIcon(VW / 2 - 40, 305, 1.8); txt(`× ${Game.lives}`, VW / 2 - 8, 305, 30, '#fff');
  if (def.feature) {
    ctx.font = `900 22px ${FONT}`; const w = ctx.measureText('本關玩法：' + def.feature).width + 48;
    ctx.fillStyle = 'rgba(255,126,182,.16)'; rrPath(ctx, VW / 2 - w / 2, 352, w, 44, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,160,200,.7)'; ctx.lineWidth = 2; ctx.stroke();
    txt('本關玩法：' + def.feature, VW / 2, 375, 22, '#ffd0e8', 'center', 4);
  }
  txt(def.tip, VW / 2, 432, 19, '#cfe8ff', 'center', 4);
}
function fitTxt(s, max, size) { ctx.font = `900 ${size}px ${FONT}`; while (size > 10 && ctx.measureText(s).width > max) { size--; ctx.font = `900 ${size}px ${FONT}`; } return size; }
function drawEndScreen(title, color, sub, hint) {
  ctx.fillStyle = 'rgba(8,6,24,.8)'; ctx.fillRect(0, 0, VW, VH);
  panel(60, 70, 840, 430);
  txt(title, VW / 2, 118, 46, color, 'center', 8);
  txt(sub, VW / 2, 160, 18, '#fff', 'center', 4);
  const R = Game.result || { name: Game.name || '無名貓', score: Game.score, level: LEVELS[Game.levelIndex].id, best: Game.score, rank: 1, isBest: false, list: [], total: 0 };
  // 左：這次的成績
  const lx = 245;
  txt(`👤 ${R.name}`, lx, 210, fitTxt(`👤 ${R.name}`, 300, 22), '#ffe9a0', 'center', 4);
  txt('這次分數', lx, 250, 18, '#cfe8ff', 'center', 3);
  txt(String(R.score), lx, 290, 44, '#fff', 'center', 6);
  txt(`到達 ${R.level}`, lx, 330, 17, '#cfe8ff', 'center', 3);
  txt(R.src === 'practice' ? '🎯 練習模式' : `你的最佳 ${R.best} 分`, lx, 364, 19, R.src === 'practice' ? '#ffb3d0' : '#ffd54a', 'center', 4);
  txt(R.src === 'practice' ? '練習模式：不列入排名' : R.src === 'loading' ? '排名計算中…' : R.rank > 0 ? `${R.src === 'online' ? '線上' : '本機'}排行第 ${R.rank} 名（共 ${R.total} 位）` : '線上排名：前 300 名以外', lx, 394, 17, '#ffd0e8', 'center', 3);
  if (R.isBest && Math.floor(Game.frame / 20) % 2 === 0) txt('🎉 新的個人紀錄！', lx, 430, 20, '#7ee081', 'center', 4);
  // 右：排行榜
  const x0 = 440, x1 = 870;
  ctx.fillStyle = 'rgba(255,255,255,.06)'; rrPath(ctx, x0 - 10, 190, x1 - x0 + 20, 266, 12); ctx.fill();
  txt(R.src === 'practice' ? '🏆 排行榜（練習不列入）' : R.src === 'online' ? '🌏 線上玩家排行榜' : R.src === 'loading' ? '🌏 線上排行榜連線中…' : '🏆 本機玩家排行榜', (x0 + x1) / 2, 210, 22, '#ffd54a', 'center', 4);
  if (R.src === 'offline') txt('（連不上網路，先顯示這台裝置的紀錄）', (x0 + x1) / 2, 446, 13, '#ffb3b3', 'center', 3);
  const medal = ['🥇', '🥈', '🥉'];
  if (!R.list.length) txt('還沒有紀錄', (x0 + x1) / 2, 300, 18, '#ccc', 'center', 3);
  R.list.forEach((r, i) => {
    const y = 244 + i * 27, me = r.n === R.name;
    if (me) { ctx.fillStyle = 'rgba(255,213,74,.22)'; rrPath(ctx, x0 - 4, y - 12, x1 - x0 + 8, 24, 8); ctx.fill(); }
    txt(medal[i] || `${i + 1}.`, x0 + 14, y, 17, '#fff', 'center', 3);
    txt(r.n, x0 + 36, y, fitTxt(r.n, 190, 18), me ? '#ffe066' : '#fff', 'left', 3);
    txt(r.l || '', x1 - 112, y, 14, '#9fb8d0', 'center', 3);
    txt(String(r.s), x1 - 4, y, 18, me ? '#ffe066' : '#fff', 'right', 3);
  });
  if (Math.floor(Game.frame / 30) % 2 === 0) txt(hint, VW / 2, 478, 18, '#cfe8ff', 'center', 4);
}

function render() {
  renderScene();
  if (Game.nameNote > 0) {
    Game.nameNote--;
    ctx.save(); ctx.globalAlpha = clamp(Game.nameNote / 20, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; rrPath(ctx, VW / 2 - 170, 44, 340, 36, 12); ctx.fill();
    txt(`歡迎，${Game.name}！`, VW / 2, 63, 20, '#7ee081', 'center', 3);
    ctx.restore();
  }
  // 切換背景音樂時的小提示（任何畫面都看得到）
  const N = Game.musicNote;
  if (N) {
    ctx.save(); ctx.globalAlpha = clamp(N.t / 20, 0, 1);
    const ty = Game.state === 'title' || Game.state === 'select' ? 4 : 96;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; rrPath(ctx, VW / 2 - 130, ty, 260, 36, 12); ctx.fill();
    txt(N.on ? '♪ 背景音樂：開' : '♪ 背景音樂：關', VW / 2, ty + 19, 20, N.on ? '#7ee081' : '#ffb3b3', 'center', 3);
    ctx.restore();
  }
}
function renderScene() {
  const L = Game.level;
  ctx.clearRect(0, 0, VW, VH);
  if (!L) return;
  if (Game.state === 'intro') { drawIntro(); return; }
  const cx = Math.round(Game.state === 'title' ? Game.titleCam : Game.camX);
  ctx.save();
  if (Game.shake > 0) ctx.translate(rnd(-1, 1) * Game.shake * 0.6, rnd(-1, 1) * Game.shake * 0.6);
  drawBackground(L.theme, cx);
  if (L.theme.water) drawWater(cx, false);
  drawHouse(L, cx);
  for (const c of L.checks) drawFlag(c, cx);
  for (const e of L.ents) if (ITEMS.has(e.type) && e.emerge > 0) drawEnt(e, cx);
  drawTiles(L, cx);
  for (const pl of L.plats) drawPlat(pl, cx);
  for (const e of L.ents) if (!(ITEMS.has(e.type) && e.emerge > 0) && e.x + e.w > cx - 40 && e.x < cx + VW + 40) drawEnt(e, cx);
  drawShots(L, cx);
  if (Game.state !== 'title' && Game.state !== 'select' && Game.player) drawCat(Game.player, cx);
  if (L.scroll && L.scroll.on && !L.scroll.done) drawChaser();
  drawParticles(cx);
  if (L.theme.water) drawWater(cx, true);
  drawWeather(L.theme, cx);
  if (L.def.wind) drawWind(L, cx);
  ctx.restore();
  if (L.def.dark) drawDarkness(L, cx);
  if (Game.state === 'title') { drawTitle(); return; }
  if (Game.state === 'select') { drawSelect(); return; }
  drawHUD();
  if (Game.state === 'paused') {
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, VW, VH);
    txt('暫停中', VW / 2, VH / 2 - 10, 48, '#fff', 'center', 7);
    txt(TOUCH ? '按 ⏸ 繼續' : '按 P 繼續', VW / 2, VH / 2 + 40, 20, '#ddd', 'center', 4);
    txt(`背景音樂：${musicOn ? '開' : '關'}（${TOUCH ? '按 ♪ 鍵' : '按 N'}切換）`, VW / 2, VH / 2 + 76, 17, musicOn ? '#cfe8ff' : '#ffb3b3', 'center', 3);
  }
  if (Game.state === 'clear' && Game.player.alpha <= 0) txt('過關！', VW / 2, 200, 56, '#ffd54a', 'center', 8);
  const lid = LEVELS[Game.levelIndex].id;
  if (Game.state === 'gameover') drawEndScreen('遊戲結束', '#ff6b6b', '麻糬累了…再試一次吧！', TOUCH ? `點畫面：從 ${lid} 接關　⏸：回到標題` : `Enter：從 ${lid} 接關　Esc：回到標題`);
  if (Game.state === 'win') drawEndScreen('回到家了！', '#ffd54a', '打倒鼠博士，救回小貓湯圓，大家一起回家了！🐾', TOUCH ? '點畫面回到標題' : '按 Enter 回到標題');
}

// =====================================================================
//  輸入
// =====================================================================
// ----- 選關密技：在標題畫面輸入 ◀ ◀ ▶ ▶ 衝 -----
const SECRET = 'LLRRB';
const WORLD_NAMES = ['回家之路', '港口與雪夜', '鼠王的地盤', '新的冒險', '鼠博士的天空'];
const WORLD_START = LEVELS.map((d, i) => (d.id.endsWith('-1') ? i : -1)).filter(i => i >= 0);
function codeInput(c) {
  if (Game.state !== 'title') return;
  Game.code = ((Game.code || '') + c).slice(-SECRET.length);
  if (Game.code === SECRET) { Game.code = ''; Game.state = 'select'; Game.sel = 0; Game.selT = 0; sfx('oneup'); }
  else sfx('tick');
}
function moveSel(d) { Game.sel = (Game.sel + d + WORLD_START.length) % WORLD_START.length; Game.selT = 0; sfx('tick'); }
function startAt(w) {
  startGame();
  Game.levelIndex = WORLD_START[w] || 0; loadLevel(Game.levelIndex);
  input.jump = false; input.fire = false;
}
function selectBack() { Game.state = 'title'; Game.code = ''; sfx('bump'); }
function selCardAt(x, y) {
  for (let i = 0; i < WORLD_START.length; i++) { const cx = 40 + i * 180; if (x >= cx && x <= cx + 160 && y >= 180 && y <= 400) return i; }
  return -1;
}
function drawSelect() {
  const f = Game.frame;
  ctx.fillStyle = 'rgba(10,8,30,.6)'; ctx.fillRect(0, 0, VW, VH);
  txt('🐾 選擇世界 🐾', VW / 2, 90, 46, '#ffd54a', 'center', 7);
  txt('秘密通道打開了！要從哪一個大關開始呢？', VW / 2, 140, 20, '#fff', 'center', 4);
  const cols = ['#ff9a3c', '#4fb3e8', '#9a6ad8', '#e0c050', '#7ee0c8'];
  WORLD_START.forEach((li, i) => {
    const on = i === Game.sel, x = 40 + i * 180, y = 190 - (on ? 8 + Math.sin(f * 0.12) * 3 : 0);
    const last = (WORLD_START[i + 1] || LEVELS.length) - 1;
    ctx.fillStyle = on ? 'rgba(60,40,90,.95)' : 'rgba(25,20,50,.85)'; rrPath(ctx, x, y, 160, 200, 16); ctx.fill();
    ctx.strokeStyle = on ? '#ffd54a' : 'rgba(255,255,255,.3)'; ctx.lineWidth = on ? 4 : 2; ctx.stroke();
    ctx.fillStyle = cols[i]; circ(ctx, x + 80, y + 52, 32); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3; ctx.stroke();
    txt(String(i + 1), x + 80, y + 54, 38, '#fff', 'center', 5);
    txt(`世界 ${i + 1}`, x + 80, y + 108, 20, '#ffd54a', 'center', 3);
    txt(WORLD_NAMES[i] || '', x + 80, y + 136, 17, '#fff', 'center', 3);
    txt(`${LEVELS[li].id} ～ ${LEVELS[last].id}`, x + 80, y + 162, 14, '#cfe8ff', 'center', 3);
    if (on) txt(`從 ${LEVELS[li].id} 開始`, x + 80, y + 186, 15, '#7ee081', 'center', 3);
    if (on) catIcon(x + 80, y - 18 + Math.sin(f * 0.2) * 2, 1.2);
  });
  const hint = TOUCH ? '◀ ▶ 選擇　「跳」開始　「丟」返回（也可以直接點卡片）' : '← → 或 1～5 選擇　Enter / 空白鍵 開始　Esc 返回';
  if (Math.floor(f / 30) % 2 === 0) txt(hint, VW / 2, 450, 20, '#fff', 'center', 5);
  txt('命數會重新變成 4 條，從選擇的世界第一關開始', VW / 2, 492, 16, '#ffd0e8', 'center', 3);
}
function confirmAction() {
  if (Game.state === 'title') { if (Game.practice) startPractice(); else startGame(); input.jump = false; }
  else if (Game.state === 'select') startAt(Game.sel);
  else if (Game.state === 'gameover') continueGame();
  else if (Game.state === 'win') toTitle();
}
function togglePause() {
  if (Game.state === 'play') { Game.state = 'paused'; musicStop(); }
  else if (Game.state === 'paused') { Game.state = 'play'; musicStart(); }
  else if (Game.state === 'gameover') toTitle();
  else if (Game.state === 'select') selectBack();
}
window.addEventListener('keydown', e => {
  if (Game.naming) return;                                   // 正在輸入玩家名稱
  initAudio();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (Game.state === 'title') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') codeInput('L');
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') codeInput('R');
    else if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') codeInput('B');
  } else if (Game.state === 'select') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveSel(-1);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveSel(1);
    else if (/^Digit[1-9]$/.test(e.code) && +e.code.slice(5) <= WORLD_START.length) { startAt(+e.code.slice(5) - 1); return; }
    else if (KEYMAP.fire.includes(e.code)) { selectBack(); return; }
    else if (KEYMAP.jump.includes(e.code) && e.code !== 'Space') { startAt(Game.sel); return; }
  }
  if (KEYMAP.jump.includes(e.code)) input.jump = true;
  if (KEYMAP.fire.includes(e.code)) input.fire = true;
  if (e.code === 'Enter' || e.code === 'Space') confirmAction();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyN') toggleMusic();
  if (e.code === 'KeyQ' && Game.state === 'title') openNameBox();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
cv.addEventListener('pointerdown', ev => {
  if (Game.naming) return;
  initAudio();
  if (Game.state === 'title') {
    const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * VW, y = (ev.clientY - r.top) / r.height * VH;
    if (y > 488 && x > VW / 2 - 230 && x < VW / 2 + 230) { openNameBox(); return; }   // 點「玩家：xxx」那一行
  }
  if (Game.state === 'select') {
    const r = cv.getBoundingClientRect(), i = selCardAt((ev.clientX - r.left) / r.width * VW, (ev.clientY - r.top) / r.height * VH);
    if (i >= 0) startAt(i);
    return;
  }
  confirmAction();
});
// 觸控按鈕：每根手指各自追蹤，手指滑到別的按鈕也會跟著切換（例如 ◀ 滑到 ▶）
const touchPtrs = new Map();
function tbAt(x, y) { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('.tb') : null; }
function refreshTouch() {
  const held = new Set(touchPtrs.values());
  document.querySelectorAll('.tb').forEach(b => {
    const on = held.has(b); b.classList.toggle('on', on);
    if (b.dataset.k) keys[b.dataset.k] = on;
  });
}
function pressTb(b) {
  if (b.dataset.act === 'pause') { togglePause(); return; }
  if (b.dataset.act === 'music') { initAudio(); toggleMusic(); return; }
  const k = b.dataset.k;
  if (Game.state === 'title' && (k === 'TLeft' || k === 'TRight' || k === 'TRun')) { codeInput(k === 'TLeft' ? 'L' : k === 'TRight' ? 'R' : 'B'); return; }
  if (Game.state === 'select') {
    if (k === 'TLeft' || k === 'TRight') moveSel(k === 'TLeft' ? -1 : 1);
    else if (k === 'TFire') selectBack();
    else if (k === 'TJump') startAt(Game.sel);
    return;
  }
  if (k === 'TJump') input.jump = true;
  if (k === 'TFire') input.fire = true;
  confirmAction();
}
document.addEventListener('pointerdown', ev => {
  if (Game.naming) return;
  const b = tbAt(ev.clientX, ev.clientY); if (!b) return;
  ev.preventDefault(); initAudio();
  touchPtrs.set(ev.pointerId, b); pressTb(b); refreshTouch();
}, { passive: false });
document.addEventListener('pointermove', ev => {
  if (!touchPtrs.has(ev.pointerId)) return;
  ev.preventDefault();
  const b = tbAt(ev.clientX, ev.clientY), old = touchPtrs.get(ev.pointerId);
  if (b === old) return;
  if (b && !b.dataset.act) { touchPtrs.set(ev.pointerId, b); if (b.dataset.k === 'TJump' || b.dataset.k === 'TFire') pressTb(b); }
  else touchPtrs.set(ev.pointerId, null);
  refreshTouch();
}, { passive: false });
const releasePtr = ev => { if (touchPtrs.delete(ev.pointerId)) refreshTouch(); };
document.addEventListener('pointerup', releasePtr);
document.addEventListener('pointercancel', releasePtr);
document.addEventListener('contextmenu', ev => { if (tbAt(ev.clientX, ev.clientY)) ev.preventDefault(); });
const inNameBox = ev => !!(ev.target && ev.target.closest && ev.target.closest('#nameBox'));
for (const tp of ['touchstart', 'touchmove', 'touchend']) document.addEventListener(tp, ev => { if (!inNameBox(ev) && ev.cancelable) ev.preventDefault(); }, { passive: false });
for (const tp of ['dblclick', 'gesturestart', 'gesturechange', 'selectstart']) document.addEventListener(tp, ev => { if (!inNameBox(ev)) ev.preventDefault(); }, { passive: false });
try {
  const form = document.getElementById('nameForm');
  if (form && form.addEventListener) form.addEventListener('submit', ev => { ev.preventDefault(); submitName(); });
} catch (e) { /* 忽略 */ }

// =====================================================================
//  主迴圈（固定時間步長）
// =====================================================================
let acc = 0, last = performance.now();
function loop(now) {
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  while (acc >= 1 / 60) { step(); acc -= 1 / 60; }
  render();
  requestAnimationFrame(loop);
}
fit();
window.addEventListener('resize', fit);
toTitle();
syncMusicButton();
if (!Game.name) openNameBox();                               // 第一次玩：先輸入玩家名稱
requestAnimationFrame(loop);

// 供 Node 自動測試使用（瀏覽器中不會執行）
if (typeof module !== 'undefined') module.exports = { Game, LEVELS, step, render, startGame, loadLevel, keys, input, T, ROWS, VW, isSolid, colSurface, recordScore, rankList, loadBoard, Online, fetchOnline, continueGame, startAt, rollBells };
