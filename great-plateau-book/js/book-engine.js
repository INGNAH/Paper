// great-plateau-book/js/book-engine.js
// Unified continuous bookPos (0.0 .. 4.0) 3D Pop-up Book Engine built on official papercraft lib.
// Key guarantees:
// - Single source of truth: bookPos in [0, 4]. Story interactions never mutate bookPos.
// - Instant interruption: dragging slider or book page immediately cancels any auto-turn;
//   releasing stops dead at the exact mid-fold position so the user can orbit and inspect.
// - Zero z-fighting: stacked page blocks sit strictly below static page planes; turning leaf
//   uses twin matched PlaneGeometries (front = right UV, back = left UV rotated PI) + thin core.
// - Distinct input zones: starry void drags orbit camera; book surface horizontal drag turns page;
//   clean tap (<= 8px jitter) triggers story hotspots on complete spreads only.
import * as THREE from 'three';
import {
  paperTextures,
  paperMaterial,
  PAPER_LIGHT,
  enableSoftShadows,
  paperLights,
} from 'papercraft/lib/paperkit-3d.js';
import { rng } from 'papercraft/lib/paperkit-2d.js';

export const BOOK_HALF_W = 14.5;
export const BOOK_W = BOOK_HALF_W * 2; // 29.0
export const BOOK_D = 19.6;
export const PAGE_Y = 0.96;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutSine = (t) => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;

/** Set an official papercraft hinge() directly to fold progress p in [0..1] (with follow callbacks). */
export function setHingeDirect(h, p) {
  const cp = clamp(p, 0, 1);
  h.reset(cp);
  const child = h.pivot.children[0];
  if (child && child.userData && child.userData.follow) {
    child.userData.follow(cp);
  }
}

export class GreatPlateauBookEngine {
  constructor(container, { audio, whitebox = false, onStateChange, onInteract, onManualControl } = {}) {
    this.container = container;
    this.audio = audio;
    this.whitebox = whitebox;
    this.onStateChange = onStateChange || (() => {});
    this.onInteract = onInteract || (() => {});
    this.onManualControl = onManualControl || (() => {});
    this.inputLocked = false;

    this.spreads = [];
    this.bookPos = 0.0; // Continuous [0, 4]
    this.autoAnim = null; // { target, speed } or null
    this.lastActivePage = 0;

    this.clock = new THREE.Clock();
    this.elapsed = 0;

    // Camera orbit parameters (recalculated dynamically for landscape vs portrait)
    this.defaultOrbit = this._computeDefaultOrbit();
    this.orbit = { ...this.defaultOrbit };
    this.targetOrbit = { ...this.defaultOrbit };

    // Input tracking
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dragMode = null; // 'orbit' | 'page' | null
    this.downPos = { x: 0, y: 0 };
    this.lastPos = { x: 0, y: 0 };
    this.movedDist = 0;

    this._initRenderer();
    this._initSceneAndLights();
    this._initPaperStock();
    this._initStarfield();
    this._initBookBase();
    this._initTurnLeaf();
    this._initEvents();

    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  _computeDefaultOrbit() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;
    if (aspect < 0.95) {
      // Exact perspective fit for narrow / portrait screens so full book width & both front corners stay inside frame!
      const halfFovRad = THREE.MathUtils.degToRad(31 / 2);
      const neededRadius = 17.6 / (Math.tan(halfFovRad) * Math.max(0.35, aspect));
      const radius = clamp(neededRadius, 52, 138);
      return { theta: 0.0, phi: 0.98, radius, targetY: 2.0 };
    }
    // Landscape framing: full hardcover spine, BOTH front corners, tall landmarks, and starry margin clearly framed!
    return { theta: 0.0, phi: 1.00, radius: 42.5, targetY: 2.1 };
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // ensures clean screenshot / canvas capture
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap; // patched into PCSS by paperkit-3d
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.container.appendChild(this.renderer.domElement);

    const aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(31, aspect, 0.3, 280);
    this._updateCamera();
  }

  _initSceneAndLights() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050810');

    // Single upper-left-front directional key throughout the entire book (consistent shadows)
    this.lights = paperLights(this.scene, {
      key: '#ffe5bf',
      keyIntensity: 2.85,
      keyDir: [-0.74, 0.94, 0.56],
      fill: '#f5e4ca',
      fillIntensity: 0.85,
      fillDir: [0.46, 0.54, 1.0],
      sky: '#f8efdf',
      ground: '#8b775b',
      skyIntensity: 0.46,
      target: new THREE.Vector3(0, 1.4, 0),
      shadowExtent: 25,
      mapSize: 2048,
      distance: 48,
    });

    enableSoftShadows(this.lights.key, {
      softness: 0.25,
      maxPenumbra: 1.25,
      minPenumbra: 0.025,
      sheet: 0.26,
      blockerSamples: 14,
      filterSamples: 20,
    });

    // Subtle cool starlight rim from behind so paper silhouettes read cleanly against black sky
    this.rimLight = new THREE.DirectionalLight('#a7c4e4', 0.42);
    this.rimLight.position.set(2, 14, -26);
    this.scene.add(this.rimLight);

    // Local warm campfire practical light (short distance decay: only lights nearby figure & stone)
    this.localLight = new THREE.PointLight('#ff9436', 0, 10.5, 2.0);
    this.localLight.position.set(0, 2.2, 2.0);
    this.scene.add(this.localLight);
  }

  _initPaperStock() {
    // Clean, refined fine-fibre warm ivory cardstock (low mottle, silky storybook matte surface)
    this.paper = paperTextures(this.renderer, {
      color: '#faf5ea',
      seed: 23,
      size: 512,
      unitsPerTile: 10.0,
      normalStrength: 1.15,
      fibres: 0.42,
      mottle: 0.018,
    });
  }

  _initStarfield() {
    const r = rng(1024);
    const count = 2400;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const pal = [
      new THREE.Color('#fff7e6'),
      new THREE.Color('#dbe9ff'),
      new THREE.Color('#f7d99b'),
      new THREE.Color('#c2d8f7'),
      new THREE.Color('#ffffff'),
    ];
    for (let i = 0; i < count; i++) {
      const rad = 58 + r() * 120;
      const u = r() * 2 - 1;
      const th = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos[i * 3] = rad * s * Math.cos(th);
      pos[i * 3 + 1] = rad * u;
      pos[i * 3 + 2] = rad * s * Math.sin(th);
      const c = pal[Math.floor(r() * pal.length)];
      const k = 0.35 + r() * 0.65;
      col[i * 3] = c.r * k;
      col[i * 3 + 1] = c.g * k;
      col[i * 3 + 2] = c.b * k;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.28, 'rgba(255,250,238,0.85)');
    gr.addColorStop(0.65, 'rgba(205,228,255,0.2)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);

    this.starField = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.95,
        map: new THREE.CanvasTexture(c),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.starField);
  }

  _initBookBase() {
    this.bookGroup = new THREE.Group();
    this.scene.add(this.bookGroup);

    const coverW = BOOK_W + 1.65;
    const coverD = BOOK_D + 1.45;

    // Deep forest-slate hardcover board with gold brass corner caps
    const coverMat = paperMaterial({
      color: this.whitebox ? '#dcd8ce' : '#1d312c',
      map: this.whitebox ? null : this.paper.map,
      normalMap: this.paper.normalMap,
      normalScale: 0.4,
    });
    const cover = new THREE.Mesh(new THREE.BoxGeometry(coverW, 0.36, coverD), coverMat);
    cover.position.y = 0.08;
    cover.receiveShadow = cover.castShadow = true;
    cover.name = 'bookCover';
    this.bookGroup.add(cover);

    const goldMat = paperMaterial({
      color: this.whitebox ? '#ebe7de' : '#caa35a',
      normalMap: this.paper.normalMap,
      normalScale: 0.25,
    });
    for (const [cx, cz] of [
      [-coverW / 2 + 0.58, -coverD / 2 + 0.58],
      [coverW / 2 - 0.58, -coverD / 2 + 0.58],
      [-coverW / 2 + 0.58, coverD / 2 - 0.58],
      [coverW / 2 - 0.58, coverD / 2 - 0.58],
    ]) {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.4, 1.18), goldMat);
      corner.position.set(cx, 0.08, cz);
      this.bookGroup.add(corner);
    }

    // Stacked page edge blocks: top sits strictly at 0.26 + 0.58 = 0.84 (< PAGE_Y 0.96 -> ZERO z-fighting!)
    const edgeC = document.createElement('canvas');
    edgeC.width = 256; edgeC.height = 64;
    const eg = edgeC.getContext('2d');
    eg.fillStyle = '#ece2cc'; eg.fillRect(0, 0, 256, 64);
    for (let y = 0; y < 64; y += 3) {
      eg.fillStyle = y % 6 === 0 ? '#d2c2a1' : '#f4ecd8';
      eg.fillRect(0, y, 256, 1.5);
    }
    const edgeTex = new THREE.CanvasTexture(edgeC);
    edgeTex.colorSpace = THREE.SRGBColorSpace;
    const stackMat = paperMaterial({
      color: this.whitebox ? '#f1ede4' : '#f4ebd6',
      map: this.whitebox ? null : edgeTex,
      normalMap: this.paper.normalMap,
      normalScale: 0.25,
    });

    const stackH = 0.58;
    const leftBlock = new THREE.Mesh(new THREE.BoxGeometry(BOOK_HALF_W - 0.06, stackH, BOOK_D), stackMat);
    leftBlock.position.set(-BOOK_HALF_W / 2 - 0.03, 0.26 + stackH / 2, 0);
    leftBlock.receiveShadow = leftBlock.castShadow = true;
    this.bookGroup.add(leftBlock);

    const rightBlock = new THREE.Mesh(new THREE.BoxGeometry(BOOK_HALF_W - 0.06, stackH, BOOK_D), stackMat);
    rightBlock.position.set(BOOK_HALF_W / 2 + 0.03, 0.26 + stackH / 2, 0);
    rightBlock.receiveShadow = rightBlock.castShadow = true;
    this.bookGroup.add(rightBlock);

    // Recessed bound spine bar
    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, BOOK_D + 0.35, 16),
      paperMaterial({ color: this.whitebox ? '#d2cec4' : '#3a2d21' })
    );
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, 0.44, 0);
    this.bookGroup.add(spine);

    // Static open left & right base pages at PAGE_Y = 0.96
    const leftGeo = new THREE.PlaneGeometry(BOOK_HALF_W, BOOK_D);
    leftGeo.rotateX(-Math.PI / 2);
    this.leftPageMat = paperMaterial({
      color: '#ffffff',
      normalMap: this.paper.normalMap,
      normalScale: 0.36,
      side: THREE.FrontSide,
    });
    this.leftPageMesh = new THREE.Mesh(leftGeo, this.leftPageMat);
    this.leftPageMesh.position.set(-BOOK_HALF_W / 2, PAGE_Y, 0);
    this.leftPageMesh.receiveShadow = true;
    this.bookGroup.add(this.leftPageMesh);

    const rightGeo = new THREE.PlaneGeometry(BOOK_HALF_W, BOOK_D);
    rightGeo.rotateX(-Math.PI / 2);
    this.rightPageMat = paperMaterial({
      color: '#ffffff',
      normalMap: this.paper.normalMap,
      normalScale: 0.36,
      side: THREE.FrontSide,
    });
    this.rightPageMesh = new THREE.Mesh(rightGeo, this.rightPageMat);
    this.rightPageMesh.position.set(BOOK_HALF_W / 2, PAGE_Y, 0);
    this.rightPageMesh.receiveShadow = true;
    this.bookGroup.add(this.rightPageMesh);

    // Book hit plane for distinguishing book-drag vs starry-space orbit
    this.bookHitMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(BOOK_W + 1.5, BOOK_D + 1.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.bookHitMesh.rotation.x = -Math.PI / 2;
    this.bookHitMesh.position.y = PAGE_Y;
    this.bookGroup.add(this.bookHitMesh);

    // Static pop-up mounts
    this.staticLeftMount = new THREE.Group();
    this.staticLeftMount.position.set(0, PAGE_Y + 0.015, 0);
    this.bookGroup.add(this.staticLeftMount);

    this.staticRightMount = new THREE.Group();
    this.staticRightMount.position.set(0, PAGE_Y + 0.015, 0);
    this.bookGroup.add(this.staticRightMount);

    this.ambientMount = new THREE.Group();
    this.ambientMount.position.set(0, PAGE_Y + 0.015, 0);
    this.bookGroup.add(this.ambientMount);
  }

  _initTurnLeaf() {
    // Twin-plane turning leaf hinged cleanly along spine x = 0, +0.065 above static pages
    this.turnPivot = new THREE.Group();
    this.turnPivot.position.set(0, PAGE_Y + 0.065, 0);
    this.turnPivot.visible = false;
    this.bookGroup.add(this.turnPivot);

    // Front face (+Y): identical PlaneGeometry orientation to static rightPageMesh
    const frontGeo = new THREE.PlaneGeometry(BOOK_HALF_W, BOOK_D);
    frontGeo.rotateX(-Math.PI / 2);
    frontGeo.translate(BOOK_HALF_W / 2, 0.024, 0);
    this.leafFrontMat = paperMaterial({
      color: '#ffffff',
      normalMap: this.paper.normalMap,
      normalScale: 0.36,
      side: THREE.FrontSide,
    });
    this.leafFrontMesh = new THREE.Mesh(frontGeo, this.leafFrontMat);
    this.leafFrontMesh.castShadow = true;
    this.leafFrontMesh.receiveShadow = true;
    this.turnPivot.add(this.leafFrontMesh);

    // Back face (-Y): mounted inside turnBackMount (rotated PI around Z -> identical UV to static leftPageMesh!)
    this.turnBackMount = new THREE.Group();
    this.turnBackMount.position.set(0, -0.024, 0);
    this.turnBackMount.rotation.z = Math.PI;
    this.turnPivot.add(this.turnBackMount);

    const backGeo = new THREE.PlaneGeometry(BOOK_HALF_W, BOOK_D);
    backGeo.rotateX(-Math.PI / 2);
    backGeo.translate(-BOOK_HALF_W / 2, 0, 0);
    this.leafBackMat = paperMaterial({
      color: '#ffffff',
      normalMap: this.paper.normalMap,
      normalScale: 0.36,
      side: THREE.FrontSide,
    });
    this.leafBackMesh = new THREE.Mesh(backGeo, this.leafBackMat);
    this.leafBackMesh.castShadow = true;
    this.leafBackMesh.receiveShadow = true;
    this.turnBackMount.add(this.leafBackMesh);

    // Thin cardstock core edge between front and back faces
    const coreGeo = new THREE.BoxGeometry(BOOK_HALF_W, 0.04, BOOK_D);
    coreGeo.translate(BOOK_HALF_W / 2, 0, 0);
    const coreMesh = new THREE.Mesh(coreGeo, paperMaterial({ color: this.whitebox ? '#e2ded5' : '#decfa9' }));
    this.turnPivot.add(coreMesh);

    // Front pop-up mount (rides top face of turning leaf)
    this.turnFrontMount = new THREE.Group();
    this.turnFrontMount.position.set(0, 0.028, 0);
    this.turnPivot.add(this.turnFrontMount);

    // Back pop-up mount sits inside turnBackMount at y = +0.004 (flush with back face)
    this.turnBackPopMount = new THREE.Group();
    this.turnBackPopMount.position.set(0, 0.004, 0);
    this.turnBackMount.add(this.turnBackPopMount);
  }

  registerSpreads(builders) {
    this.spreads = builders.map((build, idx) => {
      const sp = build({ paper: this.paper, renderer: this.renderer, index: idx, whitebox: this.whitebox });
      sp.leftGroup.visible = false;
      sp.rightGroup.visible = false;
      sp.ambientGroup.visible = false;
      this.staticLeftMount.add(sp.leftGroup);
      this.staticRightMount.add(sp.rightGroup);
      this.ambientMount.add(sp.ambientGroup);
      return sp;
    });

    if (this.whitebox) {
      this._applyWhiteboxOverride();
    }

    this.bookPos = 0.0;
    this._applyBookPos(0.0);
  }

  /** Strip printed textures & emissives in ?whitebox=1 mode to inspect pure paper forms, silhouettes & folds. */
  _applyWhiteboxOverride() {
    const whiteFront = paperMaterial({ color: '#f6f2e8', normalMap: this.paper.normalMap, normalScale: 0.22 });
    const whiteSide = paperMaterial({ color: '#ddd7ca' });
    this.spreads.forEach((sp) => {
      [sp.leftGroup, sp.rightGroup, sp.ambientGroup].forEach((grp) => {
        grp.traverse((obj) => {
          if (obj.isMesh && obj.material) {
            if (Array.isArray(obj.material)) {
              obj.material = obj.material.map((_, i) => (i === 1 ? whiteSide : whiteFront));
            } else {
              obj.material = whiteFront;
            }
          }
        });
      });
    });
  }

  /** Refresh static/leaf page textures whenever language or dynamic map changes (e.g., 4th orb lit). */
  refreshPageTextures() {
    this._applyBookPos(this.bookPos, { silent: true });
  }

  /**
   * Immediately set continuous bookPos from slider or manual drag.
   * Crucially cancels any running auto-turn animation so releasing stops dead in place!
   */
  setBookPosManual(pos) {
    this.autoAnim = null;
    const prev = this.bookPos;
    const next = clamp(pos, 0, Math.max(0, this.spreads.length - 1));
    if (Math.abs(next - prev) > 0.045 && this.audio) {
      this.audio.playPageRustle(next > prev ? 0.18 : -0.18, next > prev);
    }
    this.bookPos = next;
    this._applyBookPos(this.bookPos);
  }

  /** Smoothly animate to a specific integer spread (clicking ticks, map cards, or prev/next arrows). */
  animateToPage(targetIdx) {
    const t = clamp(Math.round(targetIdx), 0, Math.max(0, this.spreads.length - 1));
    if (Math.abs(t - this.bookPos) < 0.002) {
      this.autoAnim = null;
      this.bookPos = t;
      this._applyBookPos(t);
      return;
    }
    if (this.audio) {
      this.audio.unlock();
      this.audio.playPageRustle(t > this.bookPos ? 0.2 : -0.2, true);
    }
    const dist = Math.abs(t - this.bookPos);
    // Single turn ~1.15s; multi-page jump smoothly scales speed so it feels brisk without queuing
    const speed = dist <= 1.01 ? 0.88 : Math.min(2.6, dist / 1.05);
    this.autoAnim = { target: t, speed };
  }

  /** From half-page (e.g. 1.5), prev goes to floor (1); from full page (2.0), prev goes to 1. */
  stepPrev() {
    const frac = this.bookPos - Math.floor(this.bookPos);
    const target = frac > 0.015 ? Math.floor(this.bookPos) : Math.max(0, Math.round(this.bookPos) - 1);
    this.animateToPage(target);
  }

  /** From half-page (e.g. 1.5), next goes to ceil (2); from full page (2.0), next goes to 3. */
  stepNext() {
    const frac = this.bookPos - Math.floor(this.bookPos);
    const target = frac > 0.015 ? Math.ceil(this.bookPos) : Math.min(this.spreads.length - 1, Math.round(this.bookPos) + 1);
    this.animateToPage(target);
  }

  resetView() {
    this.defaultOrbit = this._computeDefaultOrbit();
    this.targetOrbit = { ...this.defaultOrbit };
  }

  isSettledPage() {
    const nearest = Math.round(this.bookPos);
    return Math.abs(this.bookPos - nearest) < 0.008;
  }

  getCurrentSpreadIndex() {
    return clamp(Math.round(this.bookPos), 0, Math.max(0, this.spreads.length - 1));
  }

  _applyMood(moodA, moodB, k) {
    if (!moodA) return;
    const mB = moodB || moodA;
    const mixCol = (cA, cB, out) => {
      const a = new THREE.Color(cA);
      const b = new THREE.Color(cB || cA);
      out.copy(a).lerp(b, k);
    };
    mixCol(moodA.key, mB.key, this.lights.key.color);
    this.lights.key.intensity = lerp(moodA.ki, mB.ki, k);
    mixCol(moodA.fill, mB.fill, this.lights.fill.color);
    this.lights.fill.intensity = lerp(moodA.fi, mB.fi, k);
    mixCol(moodA.sky, mB.sky, this.lights.sky.color);
    mixCol(moodA.skyG, mB.skyG, this.lights.sky.groundColor);
    this.lights.sky.intensity = lerp(moodA.si, mB.si, k);

    mixCol(moodA.leak, mB.leak, PAPER_LIGHT.leak.value);
    PAPER_LIGHT.wrap.value = lerp(moodA.wrap ?? 0.3, mB.wrap ?? 0.3, k);
    PAPER_LIGHT.trans.value = lerp(moodA.trans ?? 0.28, mB.trans ?? 0.28, k);
    mixCol(moodA.transTint || '#ffb470', mB.transTint || '#ffb470', PAPER_LIGHT.transTint.value);

    const accA = moodA.localIntensity || 0;
    const accB = mB.localIntensity || 0;
    this.localLight.intensity = lerp(accA, accB, k);
    const chosen = accB >= accA ? mB : moodA;
    if (chosen.localColor) this.localLight.color.set(chosen.localColor);
    if (chosen.localPos) this.localLight.position.set(...chosen.localPos);
  }

  /**
   * Stateless solver: given ANY bookPos in [0, 4], mounts & folds the exact 1 or 2 spreads immediately.
   * Zero stale animation queue even on rapid multi-page scrubbing!
   */
  _applyBookPos(pos, { silent = false } = {}) {
    if (!this.spreads.length) return;
    const maxIdx = this.spreads.length - 1;
    const cp = clamp(pos, 0, maxIdx);
    const nearest = Math.round(cp);
    const settled = Math.abs(cp - nearest) < 0.004;

    // First reset visibility of all spreads and return non-active groups cleanly to static mounts
    for (let i = 0; i < this.spreads.length; i++) {
      const sp = this.spreads[i];
      sp.leftGroup.visible = false;
      sp.rightGroup.visible = false;
      sp.ambientGroup.visible = false;
    }

    if (settled) {
      const sp = this.spreads[nearest];
      this.turnPivot.visible = false;

      if (sp.leftGroup.parent !== this.staticLeftMount) this.staticLeftMount.add(sp.leftGroup);
      if (sp.rightGroup.parent !== this.staticRightMount) this.staticRightMount.add(sp.rightGroup);

      sp.leftGroup.visible = true;
      sp.rightGroup.visible = true;
      sp.ambientGroup.visible = true;

      for (const h of sp.leftHinges) setHingeDirect(h, 1);
      for (const h of sp.rightHinges) setHingeDirect(h, 1);

      this.leftPageMat.map = this.whitebox ? null : sp.leftTex;
      this.rightPageMat.map = this.whitebox ? null : sp.rightTex;
      this.leftPageMat.color.set(this.whitebox ? '#f6f2e8' : '#ffffff');
      this.rightPageMat.color.set(this.whitebox ? '#f6f2e8' : '#ffffff');
      this.leftPageMat.needsUpdate = true;
      this.rightPageMat.needsUpdate = true;

      this._applyMood(sp.mood, sp.mood, 0);

      if (nearest !== this.lastActivePage) {
        const prevSp = this.spreads[this.lastActivePage];
        if (prevSp && prevSp.onLeave) prevSp.onLeave();
        this.lastActivePage = nearest;
      }
    } else {
      // Mid-turn between spread a and spread b = a + 1
      const a = Math.min(maxIdx - 1, Math.floor(cp));
      const b = a + 1;
      const frac = clamp(cp - a, 0, 1);
      const A = this.spreads[a];
      const B = this.spreads[b];

      // Reparent halves onto static bases & turning leaf front/back
      if (A.leftGroup.parent !== this.staticLeftMount) this.staticLeftMount.add(A.leftGroup);
      if (B.rightGroup.parent !== this.staticRightMount) this.staticRightMount.add(B.rightGroup);
      if (A.rightGroup.parent !== this.turnFrontMount) this.turnFrontMount.add(A.rightGroup);
      if (B.leftGroup.parent !== this.turnBackPopMount) this.turnBackPopMount.add(B.leftGroup);

      this.leftPageMat.map = this.whitebox ? null : A.leftTex;
      this.rightPageMat.map = this.whitebox ? null : B.rightTex;
      this.leafFrontMat.map = this.whitebox ? null : A.rightTex;
      this.leafBackMat.map = this.whitebox ? null : B.leftTex;
      this.leftPageMat.needsUpdate = true;
      this.rightPageMat.needsUpdate = true;
      this.leafFrontMat.needsUpdate = true;
      this.leafBackMat.needsUpdate = true;

      this.turnPivot.visible = true;
      this.turnPivot.rotation.z = easeInOutSine(frac) * Math.PI;

      // Smooth fold choreography: every piece folds completely flat before passing the spine plane!
      const foldARight = 1 - smoothstep(0.0, 0.44, frac);   // rides turning front face
      const foldALeft = 1 - smoothstep(0.08, 0.56, frac);   // static left covered by falling leaf
      const foldBRight = smoothstep(0.12, 0.88, frac);      // revealed static right rises underneath
      const foldBLeft = smoothstep(0.54, 0.98, frac);       // rides turning back face only after crossing vertical

      A.rightGroup.visible = frac < 0.46;
      A.leftGroup.visible = frac < 0.64;
      B.rightGroup.visible = frac > 0.06;
      B.leftGroup.visible = frac >= 0.53;

      for (const h of A.rightHinges) setHingeDirect(h, foldARight);
      for (const h of A.leftHinges) setHingeDirect(h, foldALeft);
      for (const h of B.rightHinges) setHingeDirect(h, foldBRight);
      for (const h of B.leftHinges) setHingeDirect(h, foldBLeft);

      this._applyMood(A.mood, B.mood, smoothstep(0.22, 0.78, frac));
    }

    if (!silent) {
      this.onStateChange({
        bookPos: cp,
        settled,
        pageIndex: settled ? nearest : Math.floor(cp),
        nextIndex: settled ? nearest : Math.min(maxIdx, Math.floor(cp) + 1),
        frac: settled ? 0 : cp - Math.floor(cp),
      });
    }
  }

  _updateCamera() {
    const { theta, phi, radius, targetY } = this.orbit;
    const x = radius * Math.sin(phi) * Math.sin(theta);
    const y = targetY + radius * Math.cos(phi);
    const z = radius * Math.sin(phi) * Math.cos(theta);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, targetY, 0);
  }

  _updatePointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _hitHotspot() {
    if (!this.isSettledPage()) return null;
    const sp = this.spreads[this.getCurrentSpreadIndex()];
    if (!sp || !sp.interactives || !sp.interactives.length) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const objs = sp.interactives.filter((it) => it.enabled !== false).map((it) => it.object);
    if (!objs.length) return null;
    const hits = this.raycaster.intersectObjects(objs, true);
    if (!hits.length) return null;
    let cur = hits[0].object;
    while (cur) {
      const found = sp.interactives.find((it) => it.object === cur && it.enabled !== false);
      if (found) return found;
      cur = cur.parent;
    }
    return null;
  }

  _hitBookSurface() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.bookHitMesh, false);
    return hits.length > 0;
  }

  _initEvents() {
    const dom = this.renderer.domElement;

    const onDown = (e) => {
      if (this.inputLocked) return;
      if (this.audio) this.audio.unlock();
      this._updatePointer(e);
      this.downPos = { x: e.clientX, y: e.clientY };
      this.lastPos = { x: e.clientX, y: e.clientY };
      this.movedDist = 0;

      // Clear zone separation:
      // - Clicking any story hotspot (even tall rear figures like the lookout Bokoblin) always enters 'bookPending'!
      // - Starry space outside the book -> always orbit camera (even mid-fold!)
      // - Book surface -> tap triggers hotspot (when settled); deliberate horizontal drag turns page
      const onHotspot = !!this._hitHotspot();
      const onBook = onHotspot || this._hitBookSurface();
      this.dragMode = onBook ? 'bookPending' : 'orbit';
    };

    const onMove = (e) => {
      if (this.inputLocked) return;
      this._updatePointer(e);
      if (!this.dragMode) {
        const hit = this._hitHotspot();
        dom.style.cursor = hit ? 'pointer' : (this._hitBookSurface() ? 'ew-resize' : 'grab');
        return;
      }

      const dx = e.clientX - this.lastPos.x;
      const dy = e.clientY - this.lastPos.y;
      this.lastPos = { x: e.clientX, y: e.clientY };
      this.movedDist += Math.hypot(dx, dy);

      if (this.dragMode === 'bookPending' && this.movedDist > 9) {
        // Decide between horizontal page-turn drag vs vertical/diagonal orbit
        const totalDx = Math.abs(e.clientX - this.downPos.x);
        const totalDy = Math.abs(e.clientY - this.downPos.y);
        this.dragMode = totalDx >= totalDy * 1.15 ? 'page' : 'orbit';
      }

      if (this.dragMode === 'orbit') {
        this.targetOrbit.theta = clamp(this.targetOrbit.theta - dx * 0.0062, -1.35, 1.35);
        this.targetOrbit.phi = clamp(this.targetOrbit.phi - dy * 0.0052, 0.36, 1.24);
      } else if (this.dragMode === 'page') {
        // Horizontal drag across book preempts auto-tour, scrubs bookPos directly and stops on release
        this.onManualControl('pageDrag');
        const deltaPos = -dx / Math.max(240, this.container.clientWidth * 0.36);
        this.setBookPosManual(this.bookPos + deltaPos);
      }
    };

    const onUp = (e) => {
      if (this.inputLocked) { this.dragMode = null; return; }
      if (this.dragMode === 'bookPending' && this.movedDist <= 9 && this.isSettledPage()) {
        this._updatePointer(e);
        const hit = this._hitHotspot();
        if (hit) {
          const idx = this.getCurrentSpreadIndex();
          const res = hit.onClick(this.audio, this);
          this.onInteract(idx, hit.id, res);
        }
      }
      this.dragMode = null;
    };

    const onWheel = (e) => {
      if (this.inputLocked) return;
      e.preventDefault();
      this.targetOrbit.radius = clamp(this.targetOrbit.radius + e.deltaY * 0.025, 22, 140);
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    window.addEventListener('resize', () => {
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.defaultOrbit = this._computeDefaultOrbit();
      this.targetOrbit.radius = this.defaultOrbit.radius;
      this.targetOrbit.targetY = this.defaultOrbit.targetY;
    });
  }

  _animate() {
    requestAnimationFrame(this._animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Smooth camera orbit damping
    this.orbit.theta = lerp(this.orbit.theta, this.targetOrbit.theta, 0.09);
    this.orbit.phi = lerp(this.orbit.phi, this.targetOrbit.phi, 0.09);
    this.orbit.radius = lerp(this.orbit.radius, this.targetOrbit.radius, 0.09);
    this.orbit.targetY = lerp(this.orbit.targetY, this.targetOrbit.targetY, 0.09);
    this._updateCamera();

    // Subtle starry cosmos drift
    this.starField.rotation.y += dt * 0.007;

    // Advance auto-turn animation only if not interrupted by user drag
    if (this.autoAnim) {
      const diff = this.autoAnim.target - this.bookPos;
      const step = Math.sign(diff) * this.autoAnim.speed * dt;
      if (Math.abs(diff) <= Math.abs(step) + 0.002) {
        this.bookPos = this.autoAnim.target;
        this.autoAnim = null;
        this._applyBookPos(this.bookPos);
        if (this.audio) this.audio.playFlap(0.42, false, 0);
      } else {
        this.bookPos += step;
        this._applyBookPos(this.bookPos);
      }
    }

    // Update settled spread's independent story animations & natural micro-hints
    if (this.isSettledPage()) {
      const sp = this.spreads[this.getCurrentSpreadIndex()];
      if (sp && sp.update) {
        sp.update(dt, this.elapsed, this);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}
