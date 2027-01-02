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
const baseImageOverlay = $('#baseImageOverlay');
const baseImagePreview = $('#baseImagePreview');
const hint = $('#hint');
const viewBtns = $('#viewBtns');
const againBtn = $('#again');
const mapModal = $('#mapModal');
const mapBackdrop = $('#mapBackdrop');
const openMapModalBtn = $('#openMapModalBtn');
const closeMapModalBtn = $('#closeMapModalBtn');
const mapPreviewImg = $('#mapPreviewImg');
const mapBtn = $('#mapBtn');
const routeMapPreviewBtn = $('#routeMapPreviewBtn');
const routeMapLink = $('#routeMapLink');
const routeEntranceBtn = $('#routeEntranceBtn');
const routeDirectionBtn = $('#routeDirectionBtn');
const routeModal = $('#routeModal');
const closeRouteBtn = $('#closeRouteBtn');
const openRouteBtn = $('#openRouteBtn');
const thankModal = $('#thankModal');
const thankCard = $('#thankCard');
const skipThankBtn = $('#skipThankBtn');
const recipientGate = $('#recipientGate');
const recipientForm = $('#recipientForm');
const recipientNameInput = $('#recipientName');
const recipientError = $('#recipientError');

let K = 1;
let open = false;
let recipientName = '';
let activeRecipientData = null;
let thanksTimer = null;
let stackEls = [];
let dismissedCount = 0;
let dragState = null;
let recipientAudio = null;

function normalizeName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function applyRecipient(name) {
  recipientName = String(name || '').replace(/\s+/g, ' ').trim();
  if (!recipientName) {
    activeRecipientData = null;
    $('#thankTitle').textContent = D.inside.to;
    $('#thankMessage').textContent = D.inside.message;
    return;
  }
  const normalized = normalizeName(recipientName);
  const recipients = D.inside.recipientMessages || {};
  const recipientKey = findRecipientKey(recipients, normalized);
  const custom = recipientKey ? recipients[recipientKey] : null;
  activeRecipientData = custom;
  const defaultMessage = D.inside.message || '';
  $('#thankTitle').textContent = custom?.to || `💌 Lời cảm ơn gửi ${recipientName}`;
  const personalizedDefault = defaultMessage.replace(/^Hiiii\s*/i, '');
  $('#thankMessage').textContent = custom?.message || `Hiiii ${recipientName}, ${personalizedDefault}`;
  if (thankCard) thankCard.dataset.frame = custom?.frame || 'default';
}

function findRecipientKey(recipients, normalizedName) {
  return Object.keys(recipients).find(key => {
    const custom = recipients[key];
    const aliases = Array.isArray(custom?.aliases) ? custom.aliases : [];
    return normalizeName(key) === normalizedName ||
      aliases.some(alias => normalizeName(alias) === normalizedName);
  });
}

function isInvitedName(name) {
  const normalized = normalizeName(name);
  const recipients = D.inside.recipientMessages || {};
  return !!findRecipientKey(recipients, normalized);
}

function resolveAudioSource(source) {
  const value = String(source || '').trim();
  if (!value) return '';
  if (/^(?:https?:|blob:|data:)/i.test(value) || value.startsWith('assets/')) return value;
  return `assets/music/${value}`;
}

function playRecipientAudio() {
  const source = resolveAudioSource(activeRecipientData?.audio || D.inside.commonAudio);
  if (!source) return;
  if (!recipientAudio) recipientAudio = new Audio();
  recipientAudio.loop = false;
  const fallback = /\.mp3$/i.test(source) ? source.replace(/\.mp3$/i, '.ogg') : '';
  const playSource = value => {
    recipientAudio.src = value;
    recipientAudio.load();
    return recipientAudio.play();
  };
  playSource(source).catch(error => {
    if (!fallback) {
      console.error('Không thể phát nhạc của người nhận:', error);
      return;
    }
    console.warn('MP3 không được hỗ trợ, đang thử fallback OGG:', error);
    playSource(fallback).catch(fallbackError => {
      console.error('Không thể phát nhạc MP3 hoặc OGG:', fallbackError);
    });
  });
}

function submitRecipient(event) {
  event.preventDefault();
  const name = recipientNameInput.value.replace(/\s+/g, ' ').trim();
  if (!name) {
    recipientError.textContent = 'Nhập tên người nhận để mở thiệp nhé.';
    recipientNameInput.focus();
    return;
  }
  if (!isInvitedName(name)) {
    recipientError.textContent = 'Tên này chưa có trong danh sách người được mời.';
    recipientNameInput.focus();
    return;
  }
  applyRecipient(name);
  recipientGate.hidden = true;
  spin.focus();
  playRecipientAudio();
}

recipientForm.addEventListener('submit', submitRecipient);

const queryName = new URLSearchParams(location.search).get('name');
if (queryName && isInvitedName(queryName)) {
  applyRecipient(queryName);
  recipientGate.hidden = true;
} else {
  recipientGate.hidden = false;
}

/* ---------- Popup xem ảnh sơ đồ trường ---------- */
function openMapModal() {
  if (!mapModal) return;
  const imgName = D.mapImage || 'map ute';
  const base = CFG.photos + imgName;
  const exts = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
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

function showRouteOverlay() {
  if (!routeModal) return;
  clearTimeout(thanksTimer);
  routeModal.hidden = false;
}

function showBaseImage(baseImage) {
  if (!baseImageOverlay || !baseImagePreview) return;
  if (!baseImage?.src) {
    baseImageOverlay.hidden = true;
    return;
  }
  const exts = ['.png', '.jpg', '.jpeg', '.webp'];
  let idx = 0;
  const base = CFG.photos + baseImage.src;
  baseImagePreview.onerror = () => {
    idx++;
    if (idx < exts.length) baseImagePreview.src = base + exts[idx];
  };
  baseImagePreview.src = base + exts[0];
  baseImagePreview.alt = baseImage.src;
  baseImageOverlay.style.setProperty('--base-rot', (baseImage.rot || 0) + 'deg');
  baseImageOverlay.style.setProperty('--base-w', (baseImage.w || 460) + 'px');
  baseImageOverlay.style.setProperty('--base-h', (baseImage.h || 620) + 'px');
  baseImageOverlay.hidden = false;
}

function hideRouteOverlay() {
  if (routeModal) routeModal.hidden = true;
  if (stackOverlay) stackOverlay.hidden = false;
  updateTopCard();
}

function startRouteFromThanks() {
  if (thankModal) thankModal.hidden = true;
  showRouteOverlay();
}

function startThanksTimer() {
  clearTimeout(thanksTimer);
  thanksTimer = setTimeout(startRouteFromThanks, 14000);
}

if (closeMapModalBtn) closeMapModalBtn.onclick = closeMapModal;
if (mapBackdrop) mapBackdrop.onclick = closeMapModal;
if (closeRouteBtn) closeRouteBtn.onclick = hideRouteOverlay;
if (openRouteBtn) openRouteBtn.onclick = showRouteOverlay;
if (skipThankBtn) skipThankBtn.onclick = startRouteFromThanks;
function setRouteStepComplete(step) {
  const buttons = {
    1: routeEntranceBtn,
    2: routeDirectionBtn,
    3: routeMapPreviewBtn
  };
  const button = buttons[step];
  if (button) {
    button.classList.add('completed');
    button.querySelector('.route-step').textContent = '✓';
  }
}

if (routeEntranceBtn) {
  routeEntranceBtn.onclick = () => setRouteStepComplete(1);
}
if (routeDirectionBtn) {
  routeDirectionBtn.onclick = () => setRouteStepComplete(2);
}
if (routeMapPreviewBtn) {
  routeMapPreviewBtn.onclick = () => {
    setRouteStepComplete(3);
    openMapModal();
  };
}
if (routeMapLink) {
  routeMapLink.onclick = () => {
    routeModal.hidden = true;
    stackOverlay.hidden = false;
    updateTopCard();
  };
}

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

  $('#thankTitle').textContent = n.to;
  $('#thankMessage').textContent = n.message;

  if (mapBtn && D.mapUrl) {
    mapBtn.href = D.mapUrl;
  }

  function renderStack() {
    const box = $('#inItems');
    box.innerHTML = '';
    stackEls = [];
    dismissedCount = 0;
    (D.inside.stack || []).forEach((it, idx) => {
      const d = document.createElement('div');
      const isMap = !!it.isMap;
      d.className = 'stack-card' + (isMap ? ' is-map' : '');
      d.dataset.idx = idx;
      d.style.zIndex = idx + 10;
      d.style.setProperty('--rot', (it.rot || 0) + 'deg');
      d.style.setProperty('--tx', '0px');
      d.style.setProperty('--ty', '0px');
      d.style.width = (it.w || 460) + 'px';
      d.style.height = (it.h || 460) + 'px';
      const im = new Image();
      const base = CFG.photos + it.src;
      const exts = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
      let k = 0;
      im.src = base + exts[0];
      im.alt = it.src;
      im.draggable = false;
      im.style.width = '100%';
      im.style.height = '100%';
      im.style.objectFit = 'contain';
      im.onerror = () => {
        k++;
        if (k < exts.length) im.src = base + exts[k];
        else im.style.opacity = .35;
      };
      d.appendChild(im);
      if (isMap) d.addEventListener('click', () => openMapModal());
      else d.addEventListener('pointerdown', e => startStackDrag(e, d, it));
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
      hint.textContent = remaining <= 1
        ? '🎉 Vé mời nha có mới cho đi á!'
        : `✋ Kéo tấm ảnh văng đi (${remaining - 1} )`;
    }
    if (remaining === 0) {
      showBaseImage(activeRecipientData?.baseImage || null);
    }
  }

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
    const rot = dragState.baseRot + dx * .06;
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
      const factor = 900 / Math.max(dist, 1);
      el.style.setProperty('--tx', Math.round(dx * factor) + 'px');
      el.style.setProperty('--ty', Math.round(dy * factor) + 'px');
      el.style.setProperty('--rot', (baseRot + (dx >= 0 ? 35 : -35)) + 'deg');
      el.classList.add('dismissed');
      dismissedCount++;
      updateTopCard();
    } else {
      el.style.setProperty('--tx', '0px');
      el.style.setProperty('--ty', '0px');
      el.style.setProperty('--rot', baseRot + 'deg');
    }
  }

  addEventListener('pointerup', endStackDrag);
  addEventListener('pointercancel', endStackDrag);
  if (routeMapLink && D.mapUrl) {
    routeMapLink.href = D.mapUrl;
  }
  if (recipientName) applyRecipient(recipientName);
  else applyRecipient('');
  window.renderStack = renderStack;
}

function render() {
  renderText();
  renderCoverItems();
  window.renderStack();
}

/* ---------- Ngả thiệp & lật mở 3D ---------- */
let TH = 0;
let cardGesture = null;

function draw() {
  const L = D.layout;
  const isMobile = innerWidth < 680;
  if (open) {
    const padX = isMobile ? 24 : 80;
    const padY = isMobile ? 120 : 160;
    K = Math.min(innerWidth / (L.cw + padX), innerHeight / (L.bh + padY), 1.5);
    spin.style.transform = `scale(${K})`;
    card.style.transform = `translateY(0px) rotateX(${TH}deg)`;
  } else {
    const padX = isMobile ? 24 : 60;
    const padY = isMobile ? 40 : 50;
    K = Math.min(innerWidth / (L.cw + padX), innerHeight / (L.ch + padY), 1.08);
    spin.style.transform = `scale(${K})`;
    card.style.transform = `translateY(0px) rotateX(${TH}deg)`;
  }
  document.documentElement.style.setProperty('--card-scale', K);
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
  if (thankModal) thankModal.hidden = false;
  startThanksTimer();
}

function closeCard() {
  clearTimeout(thanksTimer);
  closeMapModal();
  if (thankModal) thankModal.hidden = true;
  if (routeModal) routeModal.hidden = true;
  if (baseImageOverlay) baseImageOverlay.hidden = true;
  if (stackOverlay) stackOverlay.hidden = true;
  spin.classList.remove('open');
  viewBtns.hidden = true;
  setTimeout(() => {
    open = false;
    setTh(0);
    window.renderStack();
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
addEventListener('resize', () => {
  if (routeModal && !routeModal.hidden) showRouteOverlay();
});

applyLayout();
render();
draw();
