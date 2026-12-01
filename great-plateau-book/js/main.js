// great-plateau-book/js/main.js
// Main controller: unified bookPos (0..4) slider, optional reader-triggered Story Tour with
// token-safe pause/resume & instant manual preemption, isolated explicit demo recorder with Escape/Stop,
// decoupled story interactions, and synchronized bilingual UI + printed folio textures.
import { GreatPlateauAudio } from './audio.js';
import { GreatPlateauBookEngine } from './book-engine.js';
import { createAllSpreads } from './spreads.js';
import { UI_TEXT, CHAPTERS } from './story-data.js';

const params = new URLSearchParams(window.location.search);
const isWhitebox = params.get('whitebox') === '1';
const hideHudInit = params.get('nohud') === '1';
const startPageParam = Number(params.get('page') || 0);
const startGliding = params.get('glide') === '1';
const showRecordControl = params.get('captureDemo') === '1';

const $ = (sel) => document.querySelector(sel);

// Shared persistent story state across the book (strictly separate from bookPos!)
const appState = {
  lang: params.get('lang') === 'en' ? 'en' : 'zh',
  fourthShrineCleared: false,
  pageHintDismissed: [false, false, false, false, false],
  page5Ended: startGliding,
  activeReply: null, // { pageIdx, key }
};

// Story Tour playback state (NEVER starts automatically on page load)
const DEFAULT_TOUR_DWELL_MS = 4500;
let touring = false;
let tourTimer = null;
let tourToken = 0; // Monotonic guard: stale timers can NEVER reclaim control!
let tourDwellMs = DEFAULT_TOUR_DWELL_MS;

// Explicit demo recording state (strictly isolated from reader controls)
let recordingDemo = false;
let activeRecorder = null;
let recordBtn = null;

let replyTimer = null;
let sliderActive = false;

const audio = new GreatPlateauAudio();

const engine = new GreatPlateauBookEngine($('#stage'), {
  audio,
  whitebox: isWhitebox,
  onStateChange: (st) => {
    syncSliderAndPageLabel(st);
    syncChapterHUD(st);
  },
  onManualControl: () => {
    // Any direct drag on the 3D book surface immediately preempts story tour!
    stopTour({ clearAutoAnim: false });
  },
  onInteract: (pageIdx, _id, res) => {
    if (!res) return;
    if (res.done) appState.pageHintDismissed[pageIdx] = true;
    if (res.ending) {
      appState.page5Ended = true;
      $('#btnReplay').classList.add('visible');
    }
    if (res.key) {
      appState.activeReply = { pageIdx, key: res.key };
      renderSubtitle();
      clearTimeout(replyTimer);
      if (!res.ending) {
        replyTimer = setTimeout(() => {
          appState.activeReply = null;
          renderSubtitle();
        }, 4200);
      }
    }
    syncHintVisibility(pageIdx);
    renderOrbsBadge();
  },
});

const builders = createAllSpreads({
  state: appState,
  startGliding,
  onMapUpdated: () => {
    engine.refreshPageTextures();
    renderOrbsBadge();
  },
});
engine.registerSpreads(builders);

if (hideHudInit) {
  document.body.classList.add('no-hud');
}
if (startPageParam > 0 && startPageParam <= 4) {
  engine.setBookPosManual(startPageParam);
}

// ---------------------------------------------------------------------------
// Story Tour Playback (Reader-triggered, token-guarded, zero backward jumps)
// ---------------------------------------------------------------------------
function renderTourButton() {
  const ui = UI_TEXT[appState.lang];
  const btn = $('#btnTour');
  if (!btn) return;
  btn.textContent = touring ? ui.tourPause : ui.tourStart;
  btn.setAttribute('aria-pressed', String(touring));
  btn.classList.toggle('tour-active', touring);
}

function stopTour({ clearAutoAnim = true } = {}) {
  const wasTouring = touring;
  tourToken += 1;
  touring = false;
  clearTimeout(tourTimer);
  tourTimer = null;
  if (clearAutoAnim) {
    engine.autoAnim = null;
  }
  if (wasTouring) renderTourButton();
}

function scheduleNextTourTick(myToken) {
  if (!touring || myToken !== tourToken) return;

  // Wait until any ongoing page-turn animation finishes settling
  if (engine.autoAnim) {
    tourTimer = setTimeout(() => scheduleNextTourTick(myToken), 80);
    return;
  }

  // Reached final spread (05 / 05): stop gracefully and restore button to Start
  if (engine.bookPos >= 3.996) {
    stopTour({ clearAutoAnim: true });
    return;
  }

  // Dwell on the fully open spread, then smoothly turn to the next spread
  tourTimer = setTimeout(() => {
    if (!touring || myToken !== tourToken) return;
    engine.stepNext();
    scheduleNextTourTick(myToken);
  }, tourDwellMs);
}

function startTour({ dwellMs = DEFAULT_TOUR_DWELL_MS } = {}) {
  if (recordingDemo && dwellMs === DEFAULT_TOUR_DWELL_MS) return;
  stopTour({ clearAutoAnim: false });
  tourToken += 1;
  const myToken = tourToken;
  touring = true;
  tourDwellMs = dwellMs;
  audio.unlock();

  // If already at the final spread, wrap cleanly back to spread 1;
  // if paused mid-turn (e.g. 1.4), continue forward to ceil(bookPos) = 2.0 (NEVER move backward!)
  if (engine.bookPos >= 3.996) {
    engine.setBookPosManual(0);
  } else if (!engine.isSettledPage()) {
    engine.animateToPage(Math.ceil(engine.bookPos));
  }
  renderTourButton();
  scheduleNextTourTick(myToken);
}

// ---------------------------------------------------------------------------
// Recording Isolation (prevents dual drivers + provides explicit Exit / Esc)
// ---------------------------------------------------------------------------
function setRecordingLock(locked) {
  recordingDemo = locked;
  engine.inputLocked = locked;
  document.body.classList.toggle('is-recording', locked);
  const lockIds = ['#btnTour', '#bookSlider', '#btnPrev', '#btnNext', '#btnMap', '#btnReplay', '#btnReset'];
  lockIds.forEach((sel) => {
    const el = $(sel);
    if (el) el.disabled = locked;
  });
  document.querySelectorAll('.tick-btn').forEach((btn) => { btn.disabled = locked; });
  renderRecordButton();
}

function renderRecordButton() {
  if (!recordBtn) return;
  const ui = UI_TEXT[appState.lang];
  recordBtn.textContent = recordingDemo ? ui.recordStop : ui.recordStart;
  recordBtn.classList.toggle('recording-active', recordingDemo);
}

// ---------------------------------------------------------------------------
// HUD Rendering & Bilingual Synchronization (including printed folio textures!)
// ---------------------------------------------------------------------------
function syncSliderAndPageLabel(st) {
  const slider = $('#bookSlider');
  if (slider && !sliderActive) {
    slider.value = String(Math.round(st.bookPos * 100));
  }

  const label = st.settled
    ? `${CHAPTERS[st.pageIndex].num} / 05`
    : `${CHAPTERS[st.pageIndex].num} → ${CHAPTERS[st.nextIndex].num}`;
  $('#pageLabel').textContent = label;

  if (!recordingDemo) {
    $('#btnPrev').disabled = st.bookPos <= 0.004;
    $('#btnNext').disabled = st.bookPos >= 3.996;
  }

  document.querySelectorAll('.tick-btn').forEach((btn, idx) => {
    const dist = Math.abs(st.bookPos - idx);
    btn.classList.toggle('active', dist < 0.25);
  });
}

function syncHintVisibility(pageIdx) {
  const hintEl = $('#chapterHint');
  const settled = engine.isSettledPage();
  const dismissed = appState.pageHintDismissed[pageIdx];
  hintEl.classList.toggle('hidden', !settled || dismissed);
}

function renderSubtitle() {
  const idx = engine.getCurrentSpreadIndex();
  const ch = CHAPTERS[idx][appState.lang];
  const bodyEl = $('#storyBody');

  if (idx === 4 && appState.page5Ended) {
    bodyEl.textContent = UI_TEXT[appState.lang].endingCaption;
    bodyEl.classList.add('ending');
    return;
  }
  bodyEl.classList.remove('ending');

  if (appState.activeReply && appState.activeReply.pageIdx === idx && ch[appState.activeReply.key]) {
    bodyEl.textContent = ch[appState.activeReply.key];
    bodyEl.classList.add('reply');
  } else {
    bodyEl.textContent = ch.body;
    bodyEl.classList.remove('reply');
  }
}

function renderOrbsBadge() {
  const count = appState.fourthShrineCleared ? 4 : 3;
  $('#orbBadge').textContent = UI_TEXT[appState.lang].shrineCounter(count);
  $('#orbBadge').classList.toggle('complete', count === 4);
}

function syncChapterHUD(st) {
  renderTourButton();
  renderRecordButton();
  const ui = UI_TEXT[appState.lang];
  const idx = st.settled ? st.pageIndex : (st.frac >= 0.5 ? st.nextIndex : st.pageIndex);
  const ch = CHAPTERS[idx][appState.lang];

  document.documentElement.lang = appState.lang === 'zh' ? 'zh-CN' : 'en';
  $('#brandTitle').textContent = ui.bookTitle;
  $('#brandSub').textContent = ui.bookSub;
  $('#btnLang').textContent = ui.langBtn;
  $('#btnReset').textContent = ui.resetView;
  $('#btnMap').textContent = ui.map;
  $('#btnMute').textContent = audio.muted ? ui.soundOff : ui.soundOn;
  $('#btnReplay').textContent = ui.replay;
  $('#btnReplay').classList.toggle('visible', idx === 4 && appState.page5Ended);

  $('#chapterTag').textContent = ch.tag;
  $('#chapterTitle').textContent = ch.title;
  $('#chapterHint').textContent = ch.hint;
  $('#rotateTip').textContent = ui.rotateTip;

  document.querySelectorAll('.tick-btn').forEach((btn, i) => {
    btn.textContent = ui.ticks[i];
  });

  $('#mapModalTitle').textContent = ui.mapTitle;
  $('#mapModalSub').textContent = ui.mapSub;
  $('#btnCloseMap').textContent = ui.close;

  syncHintVisibility(idx);
  renderSubtitle();
  renderOrbsBadge();
}

function renderMapModal() {
  const curIdx = engine.getCurrentSpreadIndex();
  const grid = $('#mapGrid');
  grid.innerHTML = CHAPTERS.map((ch, idx) => {
    const t = ch[appState.lang];
    return `
      <button class="map-card ${idx === curIdx ? 'active' : ''}" data-idx="${idx}">
        <span class="map-num">PLATE ${ch.num}</span>
        <strong>${t.title}</strong>
        <small>${t.place}</small>
      </button>
    `;
  }).join('');

  grid.querySelectorAll('.map-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (recordingDemo) return;
      stopTour({ clearAutoAnim: true });
      const idx = Number(btn.dataset.idx);
      $('#mapModal').classList.remove('open');
      engine.animateToPage(idx);
    });
  });
}

function switchLanguage() {
  appState.lang = appState.lang === 'zh' ? 'en' : 'zh';
  engine.spreads.forEach((sp) => {
    if (sp.rebuildTextures) sp.rebuildTextures(appState.lang);
  });
  engine.refreshPageTextures();
  syncChapterHUD({
    bookPos: engine.bookPos,
    settled: engine.isSettledPage(),
    pageIndex: Math.floor(engine.bookPos),
    nextIndex: Math.min(4, Math.floor(engine.bookPos) + 1),
    frac: engine.bookPos - Math.floor(engine.bookPos),
  });
  renderMapModal();
}

// ---------------------------------------------------------------------------
// Input Wiring: Unified 0..4 Slider + Instant Manual Preemption (Mouse & Touch)
// ---------------------------------------------------------------------------
const sliderDock = $('.bottom-dock');
['pointerdown', 'pointermove', 'touchstart', 'touchmove'].forEach((ev) => {
  sliderDock.addEventListener(ev, (e) => e.stopPropagation());
});

const bookSlider = $('#bookSlider');
const grabSlider = (e) => {
  if (recordingDemo) return;
  e.stopPropagation();
  sliderActive = true;
  // Cancel tour timer & autoAnim WITHOUT overwriting slider's new target position!
  stopTour({ clearAutoAnim: true });
};
bookSlider.addEventListener('pointerdown', grabSlider);
bookSlider.addEventListener('touchstart', grabSlider, { passive: true });
bookSlider.addEventListener('input', (e) => {
  if (recordingDemo) return;
  sliderActive = true;
  stopTour({ clearAutoAnim: true });
  engine.setBookPosManual(Number(e.target.value) / 100);
});
const releaseSlider = () => {
  // Crucially: DO NOT snap or resume tour! Book stays right where user let go.
  sliderActive = false;
};
bookSlider.addEventListener('pointerup', releaseSlider);
bookSlider.addEventListener('touchend', releaseSlider);
bookSlider.addEventListener('change', releaseSlider);
window.addEventListener('pointerup', releaseSlider);
window.addEventListener('touchend', releaseSlider);

// Five chapter tick buttons: preempt tour & snap smoothly to chapter
document.querySelectorAll('.tick-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (recordingDemo) return;
    stopTour({ clearAutoAnim: true });
    const idx = Number(btn.dataset.page);
    engine.animateToPage(idx);
  });
});

// Prev / Next arrows: preempt tour; from half-page (e.g. 1.5), prev -> 1, next -> 2!
$('#btnPrev').addEventListener('click', () => {
  if (recordingDemo) return;
  stopTour({ clearAutoAnim: true });
  engine.stepPrev();
});
$('#btnNext').addEventListener('click', () => {
  if (recordingDemo) return;
  stopTour({ clearAutoAnim: true });
  engine.stepNext();
});

// Tour play / pause button (strictly reader-initiated)
$('#btnTour').addEventListener('click', () => {
  if (recordingDemo) return;
  if (touring) stopTour({ clearAutoAnim: true });
  else startTour();
});

// Non-destructive utility buttons (keep bookPos intact!)
$('#btnReset').addEventListener('click', () => {
  if (recordingDemo) return;
  engine.resetView();
});
$('#btnLang').addEventListener('click', switchLanguage);
$('#btnMute').addEventListener('click', () => {
  audio.toggleMute();
  $('#btnMute').textContent = audio.muted ? UI_TEXT[appState.lang].soundOff : UI_TEXT[appState.lang].soundOn;
});

$('#btnReplay').addEventListener('click', () => {
  if (recordingDemo) return;
  const sp5 = engine.spreads[4];
  if (sp5 && sp5.replayFlight) {
    audio.stopAllCues();
    appState.page5Ended = false;
    appState.pageHintDismissed[4] = false;
    appState.activeReply = null;
    sp5.replayFlight();
    $('#btnReplay').classList.remove('visible');
    renderSubtitle();
    syncHintVisibility(4);
  }
});

$('#btnMap').addEventListener('click', () => {
  if (recordingDemo) return;
  stopTour({ clearAutoAnim: true });
  renderMapModal();
  $('#mapModal').classList.add('open');
});
$('#btnCloseMap').addEventListener('click', () => $('#mapModal').classList.remove('open'));
$('#mapModal').addEventListener('click', (e) => {
  if (e.target.id === 'mapModal') $('#mapModal').classList.remove('open');
});

// Keyboard navigation: arrows step full pages, Shift+arrows nudge by 0.15, Escape exits recording or modal
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (recordingDemo && activeRecorder) {
      activeRecorder.cancel();
      return;
    }
    $('#mapModal').classList.remove('open');
    return;
  }
  if (recordingDemo) return;
  if (e.target === bookSlider) {
    stopTour({ clearAutoAnim: true });
    return;
  }
  if (document.getElementById('mapModal').classList.contains('open')) return;

  if (e.key === 'ArrowRight') {
    stopTour({ clearAutoAnim: true });
    if (e.shiftKey) engine.setBookPosManual(engine.bookPos + 0.15);
    else engine.stepNext();
  } else if (e.key === 'ArrowLeft') {
    stopTour({ clearAutoAnim: true });
    if (e.shiftKey) engine.setBookPosManual(engine.bookPos - 0.15);
    else engine.stepPrev();
  }
});

// Pause tour cleanly when tab moves to background (never resumes unexpectedly on return!)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopTour({ clearAutoAnim: true });
  }
});

// Explicit QA Recording Button (only visible when ?captureDemo=1; NEVER auto-runs on page load!)
if (showRecordControl) {
  recordBtn = document.createElement('button');
  recordBtn.id = 'btnRecordDemo';
  recordBtn.className = 'pill-btn';
  $('#btnTour').after(recordBtn);
  renderRecordButton();

  recordBtn.addEventListener('click', async () => {
    if (recordingDemo && activeRecorder) {
      activeRecorder.cancel();
      return;
    }
    stopTour({ clearAutoAnim: true });
    setRecordingLock(true);
    try {
      const { startDemoCapture } = await import('./demo-recorder.js');
      activeRecorder = startDemoCapture({
        engine,
        appState,
        tourControls: {
          start: (opts) => startTour(opts),
          stop: () => stopTour({ clearAutoAnim: true }),
        },
        triggerHotspot: (p, id) => window.__gpBook.triggerHotspot(p, id),
      });
      await activeRecorder.done;
    } finally {
      activeRecorder = null;
      setRecordingLock(false);
      // Restore prev/next disabled states cleanly based on resting bookPos
      syncSliderAndPageLabel({
        bookPos: engine.bookPos,
        settled: engine.isSettledPage(),
        pageIndex: Math.floor(engine.bookPos),
        nextIndex: Math.min(4, Math.floor(engine.bookPos) + 1),
        frac: engine.bookPos - Math.floor(engine.bookPos),
      });
    }
  });
}

// ---------------------------------------------------------------------------
// Clean Verification API (window.__gpBook)
// ---------------------------------------------------------------------------
window.__gpBook = {
  engine,
  appState,
  setPos: (p) => { stopTour({ clearAutoAnim: true }); engine.setBookPosManual(p); },
  animateTo: (i) => { stopTour({ clearAutoAnim: true }); engine.animateToPage(i); },
  stepPrev: () => { stopTour({ clearAutoAnim: true }); engine.stepPrev(); },
  stepNext: () => { stopTour({ clearAutoAnim: true }); engine.stepNext(); },
  startTour: (opts) => startTour(opts),
  stopTour: () => stopTour({ clearAutoAnim: true }),
  setOrbit: (theta, phi, radius) => {
    engine.orbit.theta = engine.targetOrbit.theta = theta;
    engine.orbit.phi = engine.targetOrbit.phi = phi;
    if (radius != null) engine.orbit.radius = engine.targetOrbit.radius = radius;
  },
  resetView: () => engine.resetView(),
  toggleHud: (show) => document.body.classList.toggle('no-hud', !show),
  setLang: (l) => { if (appState.lang !== l) switchLanguage(); },
  triggerHotspot: (pageIdx, id) => {
    const sp = engine.spreads[pageIdx];
    const hit = sp?.interactives?.find((it) => it.id === id);
    if (!hit) return null;
    const res = hit.onClick(audio, engine);
    engine.onInteract(pageIdx, hit.id, res);
    return res;
  },
  getState: () => ({
    bookPos: Number(engine.bookPos.toFixed(3)),
    settled: engine.isSettledPage(),
    touring,
    recordingDemo,
    autoAnim: engine.autoAnim ? { ...engine.autoAnim } : null,
    fourthShrineCleared: appState.fourthShrineCleared,
    lang: appState.lang,
    pageLabel: $('#pageLabel').textContent,
    subtitle: $('#storyBody').textContent,
  }),
};

// Initial sync (strictly idle on Page 1 waiting for reader!)
syncSliderAndPageLabel({ bookPos: engine.bookPos, settled: true, pageIndex: Math.round(engine.bookPos), nextIndex: Math.round(engine.bookPos), frac: 0 });
syncChapterHUD({ bookPos: engine.bookPos, settled: true, pageIndex: Math.round(engine.bookPos), nextIndex: Math.round(engine.bookPos), frac: 0 });
renderMapModal();
