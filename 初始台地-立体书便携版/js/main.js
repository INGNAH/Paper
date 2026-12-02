// great-plateau-book/js/main.js
// Main controller: unified bookPos (0..4) slider, Automated Story Tour director (automatically triggers
// each spread's interactions in sequence -> turns page -> closes hardcover to show Zelda cover!),
// token-safe pause/resume & instant manual preemption, isolated QA demo recorder, and bilingual UI sync.
import { GreatPlateauAudio } from './audio.js';
import { GreatPlateauBookEngine } from './book-engine.js';
import { createAllSpreads } from './spreads.js';
import { UI_TEXT, CHAPTERS } from './story-data.js';

const params = new URLSearchParams(window.location.search);
const isWhitebox = params.get('whitebox') === '1';
const hideHudInit = params.get('nohud') === '1';
const startPageParam = Number(params.get('page') || 0);
const startGliding = params.get('glide') === '1';
const startClosed = params.get('cover') === '1';
const showRecordControl = params.get('captureDemo') === '1';

const $ = (sel) => document.querySelector(sel);

// Shared persistent story state across the book (strictly separate from bookPos!)
const appState = {
  lang: params.get('lang') === 'en' ? 'en' : 'zh',
  fourthShrineCleared: false,
  pageHintDismissed: [false, false, false, false, false],
  page5Ended: startGliding,
  bookClosed: false,
  activeReply: null, // { pageIdx, key }
};

// Story Tour director state (NEVER starts automatically on page load)
let touring = false;
let tourTimer = null;
let tourToken = 0; // Monotonic guard: stale timers can NEVER reclaim control!
let closeDelayTimer = null;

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
  onCloseStateChange: (cp) => {
    const wasClosed = appState.bookClosed;
    appState.bookClosed = cp > 0.5;
    if (wasClosed !== appState.bookClosed) {
      syncChapterHUD({
        bookPos: engine.bookPos,
        settled: engine.isSettledPage(),
        pageIndex: Math.floor(engine.bookPos),
        nextIndex: Math.min(4, Math.floor(engine.bookPos) + 1),
        frac: engine.bookPos - Math.floor(engine.bookPos),
      });
    }
  },
  onManualControl: () => {
    // Any direct drag on the 3D book surface immediately preempts story tour!
    clearTimeout(closeDelayTimer);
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
        }, 4600);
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
  onFlightFinished: () => {
    // Once Link finishes soaring toward Hyrule Castle on Page 5, smoothly close the book to reveal the Zelda cover!
    if (recordingDemo || startGliding) return;
    clearTimeout(closeDelayTimer);
    closeDelayTimer = setTimeout(() => {
      if (engine.getCurrentSpreadIndex() === 4 && engine.isSettledPage() && appState.page5Ended && !engine.isBookClosed()) {
        engine.closeBook({
          speed: 0.42,
          onDone: () => {
            if (touring) stopTour({ clearAutoAnim: true });
          },
        });
      }
    }, 1500);
  },
});
engine.registerSpreads(builders);

if (hideHudInit) {
  document.body.classList.add('no-hud');
}
if (startPageParam > 0 && startPageParam <= 4) {
  engine.setBookPosManual(startPageParam);
}
if (startClosed) {
  engine.setBookPosManual(4);
  engine.closeBook({ speed: 10.0 });
}

// ---------------------------------------------------------------------------
// Automated Story Tour Director
// Automatically triggers every interactive animation on each page -> turns page ->
// flies off on Page 5 -> closes the hardcover to reveal the Zelda cover!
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

function resetAllBookProgress() {
  clearTimeout(closeDelayTimer);
  appState.fourthShrineCleared = false;
  appState.pageHintDismissed = [false, false, false, false, false];
  appState.page5Ended = false;
  appState.activeReply = null;
  appState.bookClosed = false;
  engine.spreads.forEach((sp) => {
    if (sp.resetSpread) sp.resetSpread();
  });
  $('#btnReplay').classList.remove('visible');
  renderOrbsBadge();
}

function runSpreadAutoSequence(myToken, pageIdx, stepIdx) {
  if (!touring || myToken !== tourToken) return;

  // Wait until any page-turn or book-open animation finishes settling
  if (engine.autoAnim || engine.closeAnim) {
    tourTimer = setTimeout(() => runSpreadAutoSequence(myToken, pageIdx, stepIdx), 80);
    return;
  }

  const sp = engine.spreads[pageIdx];
  const steps = sp?.autoSteps || [];

  // Execute the next interactive cue on this spread
  if (stepIdx < steps.length) {
    const step = steps[stepIdx];
    window.__gpBook.triggerHotspot(pageIdx, step.id);
    tourTimer = setTimeout(() => {
      runSpreadAutoSequence(myToken, pageIdx, stepIdx + 1);
    }, step.waitMs);
    return;
  }

  // All interactive cues on this spread have finished!
  if (pageIdx < engine.spreads.length - 1) {
    // Smoothly turn to the next spread, then wait briefly for entrance choreography before triggering its cues
    engine.stepNext();
    const nextIdx = pageIdx + 1;
    const waitSettled = () => {
      if (!touring || myToken !== tourToken) return;
      if (engine.autoAnim) {
        tourTimer = setTimeout(waitSettled, 80);
        return;
      }
      // Give Page 3 slightly longer entrance pause so Link walks out from bushes & Bokoblins charge out first!
      const settleDwell = nextIdx === 2 ? 2400 : 1000;
      tourTimer = setTimeout(() => runSpreadAutoSequence(myToken, nextIdx, 0), settleDwell);
    };
    tourTimer = setTimeout(waitSettled, 120);
  } else {
    // Page 5 finished: smoothly close the book to showcase the Zelda: Breath of the Wild cover!
    clearTimeout(closeDelayTimer);
    engine.closeBook({
      speed: 0.42,
      onDone: () => {
        if (myToken === tourToken) stopTour({ clearAutoAnim: true });
      },
    });
  }
}

function startTour({ dwellMs = null } = {}) {
  if (recordingDemo && dwellMs === null) return;
  clearTimeout(closeDelayTimer);
  stopTour({ clearAutoAnim: false });
  tourToken += 1;
  const myToken = tourToken;
  touring = true;
  audio.unlock();

  // If book is closed on cover or already finished at final spread, reopen cleanly & start full show from Page 1!
  if (engine.isBookClosed() || (engine.bookPos >= 3.996 && appState.page5Ended)) {
    resetAllBookProgress();
    engine.setBookPosManual(0);
    engine.resetView();
  } else if (!engine.isSettledPage()) {
    // If paused mid-turn, continue forward to ceil(bookPos) (NEVER move backward!)
    engine.animateToPage(Math.ceil(engine.bookPos));
  }
  renderTourButton();

  const waitAndStart = () => {
    if (!touring || myToken !== tourToken) return;
    if (engine.autoAnim || engine.closeAnim) {
      tourTimer = setTimeout(waitAndStart, 80);
      return;
    }
    const curIdx = engine.getCurrentSpreadIndex();
    const initialDwell = dwellMs != null ? dwellMs : (curIdx === 2 ? 2200 : 900);
    tourTimer = setTimeout(() => runSpreadAutoSequence(myToken, curIdx, 0), initialDwell);
  };
  waitAndStart();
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
  hintEl.classList.toggle('hidden', !settled || dismissed || appState.bookClosed);
}

function renderSubtitle() {
  const idx = engine.getCurrentSpreadIndex();
  const ui = UI_TEXT[appState.lang];
  const ch = CHAPTERS[idx][appState.lang];
  const bodyEl = $('#storyBody');

  if (appState.bookClosed) {
    bodyEl.textContent = ui.coverCaption;
    bodyEl.classList.add('ending');
    bodyEl.classList.remove('reply');
    return;
  }

  if (idx === 4 && appState.page5Ended) {
    bodyEl.textContent = ui.endingCaption;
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
  $('#btnReplay').classList.toggle('visible', appState.bookClosed || (idx === 4 && appState.page5Ended));

  $('#chapterTag').textContent = appState.bookClosed ? ui.coverTag : ch.tag;
  $('#chapterTitle').textContent = appState.bookClosed ? ui.coverTitle : ch.title;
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
      clearTimeout(closeDelayTimer);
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
  clearTimeout(closeDelayTimer);
  stopTour({ clearAutoAnim: true });
};
bookSlider.addEventListener('pointerdown', grabSlider);
bookSlider.addEventListener('touchstart', grabSlider, { passive: true });
bookSlider.addEventListener('input', (e) => {
  if (recordingDemo) return;
  sliderActive = true;
  clearTimeout(closeDelayTimer);
  stopTour({ clearAutoAnim: true });
  engine.setBookPosManual(Number(e.target.value) / 100);
});
const releaseSlider = () => {
  sliderActive = false;
};
bookSlider.addEventListener('pointerup', releaseSlider);
bookSlider.addEventListener('touchend', releaseSlider);
bookSlider.addEventListener('change', releaseSlider);
window.addEventListener('pointerup', releaseSlider);
window.addEventListener('touchend', releaseSlider);

document.querySelectorAll('.tick-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (recordingDemo) return;
    clearTimeout(closeDelayTimer);
    stopTour({ clearAutoAnim: true });
    const idx = Number(btn.dataset.page);
    engine.animateToPage(idx);
  });
});

$('#btnPrev').addEventListener('click', () => {
  if (recordingDemo) return;
  clearTimeout(closeDelayTimer);
  stopTour({ clearAutoAnim: true });
  engine.stepPrev();
});
$('#btnNext').addEventListener('click', () => {
  if (recordingDemo) return;
  clearTimeout(closeDelayTimer);
  stopTour({ clearAutoAnim: true });
  engine.stepNext();
});

// Tour play / pause button (strictly reader-initiated)
$('#btnTour').addEventListener('click', () => {
  if (recordingDemo) return;
  if (touring) stopTour({ clearAutoAnim: true });
  else startTour();
});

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
  clearTimeout(closeDelayTimer);
  stopTour({ clearAutoAnim: true });
  audio.stopAllCues();
  if (engine.isBookClosed()) {
    resetAllBookProgress();
    engine.openBook({
      speed: 0.78,
      onDone: () => {
        engine.animateToPage(0);
      },
    });
    return;
  }
  const sp5 = engine.spreads[4];
  if (sp5 && sp5.replayFlight) {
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
  clearTimeout(closeDelayTimer);
  stopTour({ clearAutoAnim: true });
  renderMapModal();
  $('#mapModal').classList.add('open');
});
$('#btnCloseMap').addEventListener('click', () => $('#mapModal').classList.remove('open'));
$('#mapModal').addEventListener('click', (e) => {
  if (e.target.id === 'mapModal') $('#mapModal').classList.remove('open');
});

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
    clearTimeout(closeDelayTimer);
    stopTour({ clearAutoAnim: true });
    if (e.shiftKey) engine.setBookPosManual(engine.bookPos + 0.15);
    else engine.stepNext();
  } else if (e.key === 'ArrowLeft') {
    clearTimeout(closeDelayTimer);
    stopTour({ clearAutoAnim: true });
    if (e.shiftKey) engine.setBookPosManual(engine.bookPos - 0.15);
    else engine.stepPrev();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopTour({ clearAutoAnim: true });
  }
});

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
    clearTimeout(closeDelayTimer);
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
// Verification & Automation API (window.__gpBook)
// ---------------------------------------------------------------------------
window.__gpBook = {
  engine,
  appState,
  setPos: (p) => { clearTimeout(closeDelayTimer); stopTour({ clearAutoAnim: true }); engine.setBookPosManual(p); },
  animateTo: (i) => { clearTimeout(closeDelayTimer); stopTour({ clearAutoAnim: true }); engine.animateToPage(i); },
  stepPrev: () => { clearTimeout(closeDelayTimer); stopTour({ clearAutoAnim: true }); engine.stepPrev(); },
  stepNext: () => { clearTimeout(closeDelayTimer); stopTour({ clearAutoAnim: true }); engine.stepNext(); },
  startTour: (opts) => startTour(opts),
  stopTour: () => stopTour({ clearAutoAnim: true }),
  closeBook: (opts) => engine.closeBook(opts),
  openBook: (opts) => engine.openBook(opts),
  resetAll: () => { resetAllBookProgress(); engine.setBookPosManual(0); engine.resetView(); },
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
    closeProgress: Number(engine.closeProgress.toFixed(3)),
    bookClosed: appState.bookClosed,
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
