const $ = s => document.querySelector(s);

const CFG = {
  ext: '.png',
  photos: 'assets/photos/',
  decor: 'assets/decor/'
};

const DECOR = [
  '2_capy_tot_nghiep', 'bang_tot_nghiep', 'bo_hoa', 'bong_bay',
  'capy_cam_bang_ngang', 'capy_cam_bang_trong', 'capy_dung_cam_bang',
  'capy_vui_cam_bang', 'chu_graduation_ceremony', 'co_tam_giac',
  'confetti_cam', 'confetti_hong', 'confetti_tim', 'confetti_vang_1',
  'confetti_vang_2', 'confetti_xanh_1', 'confetti_xanh_2', 'confetti_xanh_3',
  'confetti_xanh_4', 'confetti_xanh_la', 'cup_vang_capy', 'cup_vang_lon',
  'vit_vang_tot_nghiep'
];

const D = JSON.parse($('#data').textContent);
if (!D.layout) D.layout = { cw: 660, ch: 1000, bh: 500, fh: 440 };

const spin = $('#spin');
const card = $('#card');
const stackOverlay = $('#stackOverlay');
const hint = $('#hint');
const viewBtns = $('#viewBtns');
const resetBtn = $('#resetPhotos');
const againBtn = $('#again');
const mapModal = $('#mapModal');
const mapBackdrop = $('#mapBackdrop');
const openMapModalBtn = $('#openMapModalBtn');
const closeMapModalBtn = $('#closeMapModalBtn');
const mapPreviewImg = $('#mapPreviewImg');
const mapBtn = $('#mapBtn');

let K = 1;
let open = false;
let stackEls = []; // [0] là map (dưới cùng), [length-1] là tấm trên cùng
let dismissedCount = 0;

/* ---------- Popup xem ảnh sơ đồ trường ---------- */
function openMapModal() {
  if (!mapModal) return;
  const imgName = D.mapImage || 'map ute';
  const base = CFG.photos + imgName;
  const exts = ['.png', '.jpg', '.jpeg', '.webp'];
  let idx = 0;
  mapPreviewImg.onerror = () => {
    idx++;
    if (idx < exts.length) mapPreviewImg.src = base + exts[idx];
  };
  mapPreviewImg.src = base + exts[0];
  if (mapBtn && D.mapUrl) mapBtn.href = D.mapUrl;
  mapModal.hidden = false;
}

function closeMapModal() {
  if (!mapModal) return;
  mapModal.hidden = true;
}

if (openMapModalBtn) openMapModalBtn.onclick = openMapModal;
if (closeMapModalBtn) closeMapModalBtn.onclick = closeMapModal;
if (mapBackdrop) mapBackdrop.onclick = closeMapModal;

/* ---------- Áp dụng kích thước khung ---------- */
function applyLayout() {
  const L = D.layout;
  const root = document.documentElement.style;
  root.setProperty('--cw', L.cw + 'px');
  root.setProperty('--ch', L.ch + 'px');
  root.setProperty('--bh', L.bh + 'px');
  root.setProperty('--fh', L.fh + 'px');
  draw();
}

/* ---------- Ảnh bìa ---------- */
function renderCoverItems() {
  const box = $('#coverItems');
  box.innerHTML = '';
  (D.cover.items || []).forEach((it, i) => {
    const d = document.createElement('div');
    d.className = 'pop';
    Object.assign(d.style, {
      left: it.x + 'px',
      top: it.y + 'px',
      width: it.w + 'px',
      height: it.h + 'px',
      zIndex: i + 5
    });
    const im = new Image();
    im.src = (DECOR.includes(it.src) ? CFG.decor : CFG.photos) + it.src + CFG.ext;
    im.alt = it.src;
    im.draggable = false;
    d.appendChild(im);
    box.appendChild(d);
  });
}

/* ---------- Chồng ảnh nổi phía trước (Card Stack) ---------- */
function renderStack() {
  const box = $('#inItems');
  box.innerHTML = '';
  stackEls = [];
  dismissedCount = 0;

  const list = D.inside.stack || [];
  list.forEach((it, idx) => {
    const d = document.createElement('div');
    const isMap = !!it.isMap;
    d.className = 'stack-card' + (isMap ? ' is-map' : '');
    d.dataset.idx = idx;
    d.style.zIndex = idx + 10;
    d.style.setProperty('--rot', (it.rot || 0) + 'deg');
    d.style.setProperty('--tx', '0px');
    d.style.setProperty('--ty', '0px');

    const im = new Image();
    const base = (DECOR.includes(it.src) ? CFG.decor : CFG.photos) + it.src;
    const exts = ['.png', '.jpg', '.jpeg', '.webp'];
    let k = 0;
    im.src = base + exts[0];
    im.alt = it.src;
    im.draggable = false;
    im.onerror = () => {
      k++;
      if (k < exts.length) im.src = base + exts[k];
      else im.style.opacity = .35;
    };
    d.appendChild(im);

    if (isMap) {
      const actions = document.createElement('div');
      actions.className = 'map-card-actions';

      const btnZoom = document.createElement('button');
      btnZoom.type = 'button';
      btnZoom.className = 'map-mini-btn alt';
      btnZoom.textContent = '🔍 Phóng to sơ đồ';
      btnZoom.onclick = e => { e.stopPropagation(); openMapModal(); };

      const btnGo = document.createElement('a');
      btnGo.className = 'map-mini-btn';
      btnGo.href = D.mapUrl;
      btnGo.target = '_blank';
      btnGo.rel = 'noopener noreferrer';
      btnGo.textContent = '📍 Mở Google Maps';
      btnGo.onclick = e => e.stopPropagation();

      actions.appendChild(btnZoom);
      actions.appendChild(btnGo);
      d.appendChild(actions);

      d.addEventListener('click', () => openMapModal());
    } else {
      d.addEventListener('pointerdown', e => startStackDrag(e, d, it));
    }

    box.appendChild(d);
    stackEls.push(d);
  });

  updateTopCard();
}

function updateTopCard() {
  const remaining = stackEls.length - dismissedCount;
  stackEls.forEach((el, idx) => {
    const isTop = idx === stackEls.length - 1 - dismissedCount;
    el.classList.toggle('not-top', !isTop && !el.classList.contains('is-map'));
  });

  if (open) {
    if (remaining <= 1) {
      hint.textContent = '🎉 Đã lộ sơ đồ trường! Chạm vào để phóng to hoặc mở Google Maps';
    } else {
      hint.textContent = `✋ Kéo tấm ảnh văng đi bất kỳ góc nào (${remaining - 1} ảnh nữa tới bản đồ)`;
    }
  }
}

function renderText() {
  const c = D.cover;
  const n = D.inside;
  $('#cIntro').textContent = c.intro;
  $('#cTitle').textContent = c.title;
  $('#cName').textContent = c.name;
  $('#cSchool').textContent = c.school;
  $('#cMajor').textContent = c.major;
  $('#cTime').textContent = c.time;
  $('#cPlace').textContent = c.place;

  $('#inTo').textContent = n.to;
  $('#inMsg').textContent = n.message;

  const banner = $('#inBanner');
  banner.textContent = n.banner || '';
  banner.hidden = !n.banner || !n.banner.trim();

  if (mapBtn && D.mapUrl) {
    mapBtn.href = D.mapUrl;
  }
}

function render() {
  renderText();
  renderCoverItems();
  renderStack();
}

/* ---------- Kéo ảnh ra bất kỳ góc nào để văng khỏi chồng ---------- */
let dragState = null;

function startStackDrag(e, el, it) {
  if (!open || el.classList.contains('dismissed') || el.classList.contains('is-map')) return;
  e.stopPropagation();

  el.classList.add('dragging');
  if (el.setPointerCapture) {
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
  }

  dragState = {
    pointerId: e.pointerId,
    el,
    baseRot: it.rot || 0,
    sx: e.clientX,
    sy: e.clientY,
    dx: 0,
    dy: 0
  };
}

addEventListener('pointermove', e => {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  const dx = e.clientX - dragState.sx;
  const dy = e.clientY - dragState.sy;
  dragState.dx = dx;
  dragState.dy = dy;

  const rot = dragState.baseRot + dx * 0.06;
  dragState.el.style.setProperty('--tx', dx.toFixed(1) + 'px');
  dragState.el.style.setProperty('--ty', dy.toFixed(1) + 'px');
  dragState.el.style.setProperty('--rot', rot.toFixed(1) + 'deg');
});

function endStackDrag(e) {
  if (!dragState || (e && e.pointerId !== dragState.pointerId)) return;
  const { el, baseRot, dx, dy } = dragState;
  el.classList.remove('dragging');
  dragState = null;

  const dist = Math.hypot(dx, dy);
  if (dist > 110) {
    // Đủ xa -> văng bay ra khỏi màn hình theo đúng hướng tay kéo
    const factor = 900 / Math.max(dist, 1);
    const outX = dx * factor;
    const outY = dy * factor;
    const outRot = baseRot + (dx >= 0 ? 35 : -35);

    el.style.setProperty('--tx', Math.round(outX) + 'px');
    el.style.setProperty('--ty', Math.round(outY) + 'px');
    el.style.setProperty('--rot', outRot + 'deg');
    el.classList.add('dismissed');

    dismissedCount++;
    updateTopCard();
  } else {
    // Kéo nhẹ chưa đủ -> đàn hồi trở về giữa chồng
    el.style.setProperty('--tx', '0px');
    el.style.setProperty('--ty', '0px');
    el.style.setProperty('--rot', baseRot + 'deg');
  }
}

addEventListener('pointerup', endStackDrag);
addEventListener('pointercancel', endStackDrag);

resetBtn.onclick = () => {
  renderStack();
};

/* ---------- Ngả thiệp & lật mở 3D ---------- */
let TH = 0;
let cardGesture = null;

function draw() {
  const L = D.layout;
  const isMobile = innerWidth < 680;
  if (open) {
    const padX = isMobile ? 48 : 120;
    const padY = isMobile ? 180 : 240;
    K = Math.min(innerWidth / (L.cw + padX), innerHeight / (L.bh + padY), 1.35);
    spin.style.transform = `scale(${K})`;
    card.style.transform = `translateY(${Math.round(-L.fh * 0.44)}px) rotateX(${TH}deg)`;
  } else {
    const padX = isMobile ? 44 : 100;
    const padY = isMobile ? 70 : 80;
    K = Math.min(innerWidth / (L.cw + padX), innerHeight / (L.ch + padY), 0.96);
    spin.style.transform = `scale(${K})`;
    card.style.transform = `translateY(0px) rotateX(${TH}deg)`;
  }
}

function setTh(t) {
  TH = Math.max(0, Math.min(90, t));
  draw();
}

function openCard() {
  if (open) return;
  open = true;
  spin.classList.remove('drag');
  setTh(72);
  spin.classList.add('open');
  viewBtns.hidden = false;
  draw();
  setTimeout(() => {
    if (open) {
      stackOverlay.hidden = false;
      updateTopCard();
    }
  }, 450);
}

function closeCard() {
  closeMapModal();
  stackOverlay.hidden = true;
  spin.classList.remove('open');
  viewBtns.hidden = true;
  setTimeout(() => {
    open = false;
    setTh(0);
    renderStack();
    hint.textContent = 'Vuốt / kéo ngang để ngả thiệp và lật mở 🚀';
  }, 650);
}

spin.addEventListener('pointerdown', e => {
  if (open) return;
  cardGesture = { pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, t0: TH, moved: false };
  spin.classList.add('drag');
  if (spin.setPointerCapture) {
    try { spin.setPointerCapture(e.pointerId); } catch (_) {}
  }
});

spin.addEventListener('pointermove', e => {
  if (!cardGesture || e.pointerId !== cardGesture.pointerId) return;
  const dx = e.clientX - cardGesture.sx;
  const dy = e.clientY - cardGesture.sy;
  if (Math.hypot(dx, dy) > 8) cardGesture.moved = true;

  const progress = Math.max(Math.abs(dx), dy);
  setTh(cardGesture.t0 + progress * 0.42);
  if (TH >= 78 && !open) {
    cardGesture = null;
    openCard();
  }
});

function finishCardDrag(e) {
  if (!cardGesture || (e && e.pointerId !== cardGesture.pointerId)) return;
  const wasTap = !cardGesture.moved;
  cardGesture = null;
  spin.classList.remove('drag');

  if (!open) {
    if (wasTap || TH >= 42) openCard();
    else setTh(0);
  }
}

spin.addEventListener('pointerup', finishCardDrag);
spin.addEventListener('pointercancel', finishCardDrag);

spin.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeMapModal();
  if (open) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
    setTh(TH + 20);
    if (TH >= 78 || e.key === 'Enter' || e.key === ' ') openCard();
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    setTh(TH - 15);
  }
});

againBtn.onclick = closeCard;
onresize = draw;

applyLayout();
render();
draw();
