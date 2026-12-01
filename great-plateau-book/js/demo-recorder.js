// great-plateau-book/js/demo-recorder.js
// Explicit-trigger QA demo recorder (NEVER auto-runs on page load).
// Returns { done, cancel } so the reader can cleanly abort at any time via the button or Escape.
// Captures a 1280x720 WebM showcasing: Start Tour -> mid-turn Pause & Resume -> Manual Slider Preemption
// & Hold -> Reverse Drag -> Snow Peak 4th Shrine Clear -> Page 5 King Reveal & Paraglider Takeoff!

export function startDemoCapture({ engine, appState, tourControls, triggerHotspot, onFinish }) {
  const W = 1280;
  const H = 720;
  const comp = document.createElement('canvas');
  comp.width = W;
  comp.height = H;
  const ctx = comp.getContext('2d');

  const webglCanvas = engine.renderer.domElement;
  const stream = comp.captureStream(30);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_200_000 });
  const chunks = [];
  let canceled = false;
  let rafId = 0;

  recorder.ondataavailable = (e) => {
    if (!canceled && e.data && e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise((resolve) => {
    recorder.onstop = () => {
      cancelAnimationFrame(rafId);
      if (canceled) {
        document.body.dataset.demoRecorded = 'canceled';
        if (onFinish) onFinish({ canceled: true });
        resolve({ canceled: true, bytes: 0 });
        return;
      }
      const blob = new Blob(chunks, { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'great-plateau-playback-demo.webm';
      document.body.appendChild(a);
      a.click();
      document.body.dataset.demoRecorded = 'true';
      document.body.dataset.demoBytes = String(blob.size);
      if (onFinish) onFinish({ canceled: false, bytes: blob.size });
      resolve({ canceled: false, bytes: blob.size });
    };
  });

  function cancel() {
    if (canceled) return;
    canceled = true;
    cancelAnimationFrame(rafId);
    if (tourControls) tourControls.stop();
    if (recorder.state !== 'inactive') recorder.stop();
  }

  let statusBanner = '开始播放 · 自动顺翻';

  function drawComposite() {
    ctx.drawImage(webglCanvas, 0, 0, W, H);

    const title = document.querySelector('#chapterTitle')?.textContent || '';
    const tag = document.querySelector('#chapterTag')?.textContent || '';
    const orb = document.querySelector('#orbBadge')?.textContent || '';
    const tourBtnText = document.querySelector('#btnTour')?.textContent || '';
    const isTouring = document.querySelector('#btnTour')?.getAttribute('aria-pressed') === 'true';
    const body = document.querySelector('#storyBody')?.textContent || '';
    const pageLabel = document.querySelector('#pageLabel')?.textContent || '';

    ctx.save();
    // Top-left chapter title
    ctx.fillStyle = 'rgba(228, 190, 115, 0.92)';
    ctx.font = '600 12px Georgia, "Songti SC", serif';
    ctx.fillText(`✦ 初始台地 · ${tag}`, 28, 34);

    ctx.fillStyle = '#f6eed9';
    ctx.font = '500 28px Georgia, "Songti SC", serif';
    ctx.fillText(title, 28, 68);

    // Live operation step badge under title
    ctx.fillStyle = 'rgba(13, 21, 34, 0.84)';
    ctx.strokeStyle = 'rgba(228, 190, 115, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(28, 82, 290, 28, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe39e';
    ctx.font = '600 12.5px Georgia, "Songti SC", serif';
    ctx.fillText(`● ${statusBanner}`, 42, 100);

    // Top-right Tour button indicator + Spirit Orbs badge
    ctx.fillStyle = isTouring ? 'rgba(68, 52, 24, 0.92)' : 'rgba(14, 20, 32, 0.82)';
    ctx.strokeStyle = isTouring ? '#f5d488' : 'rgba(228,190,115,0.4)';
    ctx.beginPath(); ctx.roundRect(W - 308, 20, 114, 32, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = isTouring ? '#ffe6a3' : '#f6eed9';
    ctx.font = '600 12.5px Georgia, "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(tourBtnText, W - 251, 41);

    ctx.fillStyle = 'rgba(14, 20, 32, 0.82)';
    ctx.strokeStyle = appState.fourthShrineCleared ? 'rgba(91,217,255,0.65)' : 'rgba(232,134,52,0.55)';
    ctx.beginPath(); ctx.roundRect(W - 182, 20, 154, 32, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = appState.fourthShrineCleared ? '#9be8ff' : '#f3c685';
    ctx.fillText(orb, W - 105, 41);
    ctx.textAlign = 'left';

    // Bottom-left caption box
    ctx.fillStyle = 'rgba(11, 16, 25, 0.80)';
    ctx.strokeStyle = 'rgba(228, 190, 115, 0.34)';
    ctx.beginPath(); ctx.roundRect(26, H - 86, 520, 62, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3e7cc';
    ctx.font = '500 14px Georgia, "Songti SC", serif';
    const maxChars = 32;
    if (body.length > maxChars) {
      ctx.fillText(body.slice(0, maxChars), 42, H - 58);
      ctx.fillText(body.slice(maxChars, maxChars * 2), 42, H - 36);
    } else {
      ctx.fillText(body, 42, H - 50);
    }

    // Bottom-right live whole-book 0..4 slider bar
    const sx = W - 456, sy = H - 86, sw = 430, sh = 62;
    ctx.fillStyle = 'rgba(11, 16, 25, 0.82)';
    ctx.strokeStyle = 'rgba(228, 190, 115, 0.34)';
    ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, 12); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#e4be73';
    ctx.font = '600 13px Georgia, serif';
    ctx.fillText(pageLabel, sx + sw - 78, sy + 22);
    ctx.fillStyle = 'rgba(215, 204, 178, 0.78)';
    ctx.font = '500 11px Georgia, "Songti SC", serif';
    ctx.fillText('全书进度滑杆 (0–4)', sx + 16, sy + 22);

    const tx = sx + 18, ty = sy + 36, tw = sw - 36;
    ctx.fillStyle = 'rgba(255, 245, 222, 0.2)';
    ctx.beginPath(); ctx.roundRect(tx, ty - 3, tw, 6, 3); ctx.fill();

    const u = Math.max(0, Math.min(1, engine.bookPos / 4));
    ctx.fillStyle = '#e4be73';
    ctx.beginPath(); ctx.roundRect(tx, ty - 3, tw * u, 6, 3); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + tw * u, ty, 7.5, 0, Math.PI * 2); ctx.fill();

    const ticks = ['苏醒', '营火', '遭遇', '雪山', '启程'];
    ctx.font = '500 11px Georgia, "Songti SC", serif';
    ticks.forEach((lbl, i) => {
      const lx = tx + (tw * i) / 4;
      ctx.fillStyle = Math.abs(engine.bookPos - i) < 0.25 ? '#ffe39e' : '#a89f8b';
      ctx.textAlign = i === 0 ? 'left' : i === 4 ? 'right' : 'center';
      ctx.fillText(lbl, lx, sy + 56);
    });
    ctx.restore();
  }

  // Real playback + pause + resume + manual slider takeover + Page 4 shrine + Page 5 flight (24s)
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const fired = new Set();
  const once = (id, fn) => { if (!fired.has(id)) { fired.add(id); fn(); } };

  // Start cleanly from Page 1
  engine.setBookPosManual(0);
  engine.resetView();

  let startTime = null;
  let takeoverStartPos = 1.45;
  recorder.start();

  function tick(now) {
    if (canceled) return;
    if (startTime === null) startTime = now;
    const t = (now - startTime) / 1000;

    if (t < 1.2) {
      statusBanner = '第一页静置 · 点击“开始播放”';
      if (t > 0.6) once('start_tour', () => tourControls.start({ dwellMs: 1400 }));
    } else if (t < 3.0) {
      statusBanner = '故事顺播中 · 01 → 02';
    } else if (t < 5.0) {
      // Mid-turn or on Page 2: pause playback cleanly!
      if (t > 3.2) once('pause_tour', () => {
        statusBanner = '点击“暂停播放” · 稳停当前页';
        tourControls.stop();
      });
    } else if (t < 7.2) {
      // Resume playback forward (must NOT move backward!)
      once('resume_tour', () => {
        statusBanner = '点击“开始播放” · 平滑续播';
        tourControls.start({ dwellMs: 1100 });
      });
    } else if (t < 10.6) {
      // Manual slider preemption mid-turn: grab slider, drag backward, release & hold steady!
      once('manual_grab', () => {
        statusBanner = '手动抢占滑杆 · 反向拖回并松手';
        tourControls.stop();
        takeoverStartPos = Math.max(1.2, engine.bookPos);
      });
      if (t < 8.4) {
        engine.setBookPosManual(lerp(takeoverStartPos, 0.56, (t - 7.2) / 1.15));
      } else {
        statusBanner = '松手定格半折 · 旋转查看纸背';
        const u = (t - 8.4) / 2.2;
        engine.targetOrbit.theta = Math.sin(u * Math.PI) * 0.65;
        engine.targetOrbit.phi = 1.0 - Math.sin(u * Math.PI) * 0.14;
      }
    } else if (t < 13.6) {
      statusBanner = '滑杆快进至雪山 · 纸背台地地图';
      engine.targetOrbit.theta = 0;
      engine.targetOrbit.phi = 1.0;
      const u = (t - 10.6) / 2.8;
      const pos = u < 0.7 ? lerp(0.56, 2.68, u / 0.7) : lerp(2.68, 3.0, (u - 0.7) / 0.3);
      engine.setBookPosManual(pos);
    } else if (t < 16.4) {
      statusBanner = '雪山添柴 & 点亮第四座神庙 (4/4)';
      engine.setBookPosManual(3.0);
      if (t > 14.0) once('p4_fire', () => triggerHotspot(3, 'snow_fire'));
      if (t > 14.6) once('p4_shrine', () => triggerHotspot(3, 'final_shrine'));
    } else if (t < 18.0) {
      statusBanner = '翻至第五页 · 时之神殿';
      engine.setBookPosManual(lerp(3.0, 4.0, (t - 16.4) / 1.4));
    } else if (t < 23.8) {
      engine.setBookPosManual(4.0);
      if (t > 18.4) once('p5_king', () => {
        statusBanner = '点老人翻转兜帽 · 显海拉鲁国王';
        triggerHotspot(4, 'oldman_king');
      });
      if (t > 19.7) once('p5_glider', () => {
        statusBanner = '点帆交接起飞 · 单林克滑翔远方';
        triggerHotspot(4, 'folded_glider');
      });
    }

    drawComposite();

    if (t < 24.0) {
      rafId = requestAnimationFrame(tick);
    } else {
      recorder.stop();
    }
  }

  rafId = requestAnimationFrame(tick);
  return { done, cancel };
}
