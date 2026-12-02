// great-plateau-book/js/spreads.js
// Five narrative 3D papercraft spreads for "The Great Plateau" (《初始台地》):
// 01 Awaken -> 02 Campfire -> 03 Ambush -> 04 Snow Peak -> 05 Departure (First Flight -> Book Close Cover)
// Every spread keeps its interactive story state strictly decoupled from bookPos,
// and exposes autoSteps + onEnter + resetSpread for seamless automated Story Tour playback.
import * as THREE from 'three';
import {
  makeCard,
  hinge,
  windSway,
  paperMaterial,
} from 'papercraft/lib/paperkit-3d.js';
import { shape, rng, roughen } from 'papercraft/lib/paperkit-2d.js';
import {
  createLinkPuppet,
  createOldManPuppet,
  createBokoblinPuppet,
} from './characters.js';
import {
  buildSpreadPageTextures,
  makeLayeredGrassCliff,
  makeResurrectionShrine,
  makeTempleOfTime,
  makeParaglider,
  makeBroadleafTree,
  makeCrookedWoodTree,
  makeWindSweptPine,
  makeValleyTreeCluster,
  makeValleyConifer,
  makeRuinPillar,
  makeHyruleHorizon,
  makeCampfireProp,
  makeBakedAppleProp,
  makeWoodenCrate,
  makeTrialShrine,
  makePondFish,
  makeWoodlandCritter,
  makeBushCluster,
  makeHillMound,
  makeSnowMountainBase,
} from './props.js';
import { CHAPTERS } from './story-data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };

function createSpreadContext() {
  const leftGroup = new THREE.Group();
  const rightGroup = new THREE.Group();
  const ambientGroup = new THREE.Group();
  const leftHinges = [];
  const rightHinges = [];
  const interactives = [];

  function mount(child, { x = 0, y = 0, z = 0, yaw = 0, size = 0.5, rest = 0, flat = -Math.PI / 2 + 0.02, side = null } = {}) {
    const isLeft = side ? side === 'left' : x < 0;
    const h = hinge(child, { at: new THREE.Vector3(x, y, z), yaw, open: 1, size, flat, rest, delay: 0 });
    if (isLeft) {
      leftGroup.add(h.group);
      leftHinges.push(h);
    } else {
      rightGroup.add(h.group);
      rightHinges.push(h);
    }
    return h;
  }

  function mountOnDeck(deckFrame, side, child, { x = 0, y = 0, z = 0, yaw = 0, size = 0.42, rest = 0 } = {}) {
    const h = hinge(child, { at: new THREE.Vector3(x, y, z), yaw, open: 1, size, flat: -Math.PI / 2 + 0.02, rest, delay: 0 });
    deckFrame.add(h.group);
    if (side === 'left') leftHinges.push(h);
    else rightHinges.push(h);
    return h;
  }

  return { leftGroup, rightGroup, ambientGroup, leftHinges, rightHinges, interactives, mount, mountOnDeck };
}

/** Shared soft layered cloud & morning sun cutouts for sky depth */
function makeSunCard(paper, { height = 8.4, seed = 80 } = {}) {
  const r = rng(seed);
  const pts = shape.radial(r, { cx: 0, cy: height - 1.25, rx: 1.22, ry: 1.22, lobes: 14, depth: 0.14, spiky: true, wobble: 0.02, n: 120, stalk: { w: 0.12, base: 0 } });
  return makeCard(pts, {
    paper, seed, pxPerUnit: 56, thickness: 0.06, edgeWidth: 0.04, back: 'mirror', glowColor: '#ffe08a', glow: 0.55,
    paint: (P) => {
      P.fill('#f0c264');
      P.draw((g) => { g.fillStyle = '#c8b48e'; g.fillRect(-0.12, 0, 0.24, height - 2.2); });
      P.layer((g) => { g.beginPath(); g.arc(0, height - 1.25, 0.88, 0, Math.PI * 2); g.fill(); }, '#fae19c', { lip: 0.9, depth: 0.6 });
      P.glow((g) => { g.beginPath(); g.arc(0, height - 1.25, 0.72, 0, Math.PI * 2); g.fill(); });
    },
  });
}

function makeCloudCard(paper, { w = 3.8, h = 1.5, stemH = 5.4, seed = 85 } = {}) {
  const g = new THREE.Group();
  const r = rng(seed);
  // Crisp thin cardstock stem behind the cloud cutout (never distorts cloud silhouette!)
  const stem = makeCard([[-0.055, 0], [0.055, 0], [0.055, stemH + 0.35], [-0.055, stemH + 0.35]], {
    paper, seed: seed + 1, pxPerUnit: 48, thickness: 0.04, edgeWidth: 0.02, back: 'kraft',
    paint: (P) => { P.fill('#bfb296'); },
  });
  stem.position.z = -0.04;
  g.add(stem);

  const body = shape.cloud(r, { w, h, puffs: 4, n: 80 });
  const cloud = makeCard(body, {
    paper, seed, pxPerUnit: 48, thickness: 0.055, edgeWidth: 0.036, back: 'mirror',
    paint: (P) => {
      P.gradient('#faf4e4', '#ece2ca', 0.35);
      P.layer((ctx) => { ctx.beginPath(); ctx.ellipse(0, h * 0.56, w * 0.34, h * 0.32, 0, 0, Math.PI * 2); ctx.fill(); }, '#fffaf0', { lip: 0.85, depth: 0.55 });
    },
  });
  cloud.position.y = stemH;
  g.add(cloud);
  return g;
}

/** Faceted irregular snow/mountain peak card */
function makeRidgeCard(paper, { w = 7.4, h = 6.2, colors = ['#8ba395', '#617a6f', '#f4f0e2'], seed = 10, skew = 0.0 } = {}) {
  const r = rng(seed);
  const pk = skew * w;
  const pts = roughen([
    [-w * 0.5, 0], [w * 0.5, 0], [w * 0.38, h * 0.42], [pk + w * 0.16, h * 0.72],
    [pk, h], [pk - w * 0.18, h * 0.68], [-w * 0.42, h * 0.38],
  ], r, { amp: 0.04, step: 0.35 });
  return makeCard(pts, {
    paper, seed, pxPerUnit: 44, thickness: 0.085, edgeWidth: 0.05, back: 'kraft',
    paint: (P) => {
      P.gradient(colors[0], colors[0], 0.3);
      P.layer((g) => {
        g.beginPath(); g.moveTo(pk, h + 0.08); g.lineTo(w * 0.56, -0.05); g.lineTo(pk + w * 0.05, -0.05); g.lineTo(pk - w * 0.04, h * 0.48); g.closePath(); g.fill();
      }, colors[1], { lip: 0.55, depth: 0.85 });
      if (colors[2]) {
        P.layer((g) => {
          g.beginPath(); g.moveTo(pk, h + 0.08); g.lineTo(pk + w * 0.22, h * 0.62); g.lineTo(pk + w * 0.08, h * 0.69);
          g.lineTo(pk, h * 0.56); g.lineTo(pk - w * 0.10, h * 0.68); g.lineTo(pk - w * 0.22, h * 0.58); g.closePath(); g.fill();
        }, colors[2], { lip: 0.9, rim: 0.6, depth: 0.75 });
      }
    },
  });
}

// ===========================================================================
// 01 AWAKENING · HYRULE AHEAD (苏醒 · 初见海拉鲁)
// - Link starts INSIDE the flashing Shrine of Resurrection cave;
// - Click Shrine or Link -> Link runs out of the cave slowly up onto the cliff edge;
// - Multiple drifting clouds in the sky; Hyrule Castle centered amidst the right forest!
// ===========================================================================
function buildSpread1({ paper, state }) {
  const ctx = createSpreadContext();

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#ede3cb',
    plateNum: 1,
    leftTitle: CHAPTERS[0][lang].pageLeft,
    rightTitle: CHAPTERS[0][lang].pageRight,
    drawArt: (g, w, h) => {
      // Morning sunlit highland grass slope (left) transitioning into Hyrule valley forest (right)
      g.fillStyle = '#c4cfa0';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.52, 0); g.quadraticCurveTo(w * 0.58, h * 0.48, w * 0.46, h); g.lineTo(0, h); g.closePath(); g.fill();

      g.fillStyle = '#a3b98a';
      g.beginPath(); g.moveTo(w * 0.49, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.44, h); g.quadraticCurveTo(w * 0.56, h * 0.48, w * 0.49, 0); g.fill();

      // Golden dawn glow behind Hyrule Castle in middle of right forest
      const dawn = g.createRadialGradient(w * 0.74, h * 0.34, 24, w * 0.74, h * 0.34, 460);
      dawn.addColorStop(0, 'rgba(255, 242, 192, 0.56)');
      dawn.addColorStop(1, 'rgba(255, 242, 192, 0)');
      g.fillStyle = dawn; g.fillRect(0, 0, w, h);

      // Subtle forest clearing halo around Hyrule Castle center
      g.strokeStyle = 'rgba(78, 70, 48, 0.16)'; g.lineWidth = 1.6; g.setLineDash([7, 7]);
      g.beginPath(); g.ellipse(w * 0.74, h * 0.44, 195, 130, -0.08, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(w * 0.74, h * 0.44, 110, 74, -0.08, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    },
  });
  let tex = renderPages(state.lang);

  // LEFT PAGE: Shrine of Resurrection cave + Layered Grass Cliff
  const shrine = makeResurrectionShrine(paper, { seed: 105 });
  ctx.mount(shrine, { x: -9.0, z: -4.2, yaw: 0.24, size: 0.75, side: 'left' });

  ctx.mount(makeRidgeCard(paper, { w: 5.8, h: 4.8, colors: ['#909e82', '#6a7c66', null], seed: 108, skew: -0.15 }), { x: -11.8, z: -6.4, size: 0.65, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 5.2, h: 3.6, colors: ['#9aa884', '#728369', null], seed: 109, skew: 0.12 }), { x: -3.2, z: -6.2, size: 0.6, side: 'left' });

  // Irregular layered grass cliff protruding toward the valley
  const cliff = makeLayeredGrassCliff(paper, { w: 10.2, d: 6.6, h: 2.6, seed: 112 });
  ctx.mount(cliff, { x: -5.8, z: 5.5, yaw: -0.05, size: 0.78, side: 'left' });

  // Link starts INSIDE the Shrine of Resurrection cave arch, then runs out slowly onto the cliff edge!
  const link = createLinkPuppet(paper, { seed: 115 });
  const linkCavePos = { x: -9.05, y: 0.02, z: -4.45 };
  const linkCaveExit = { x: -8.1, y: 0.45, z: -2.0 };
  const linkCliffMid = { x: -6.2, y: 2.62, z: 0.6 };
  const linkCliffEdge = { x: -1.9, y: 2.62, z: 2.4 };
  const linkHinge = ctx.mount(link, {
    x: linkCavePos.x, y: linkCavePos.y, z: linkCavePos.z, yaw: 0.28, size: 0.42, side: 'left',
  });

  // Highland foliage near cave
  ctx.mount(makeBroadleafTree(paper, { w: 4.4, h: 5.2, seed: 118 }), { x: -12.0, z: 1.0, yaw: 0.2, size: 0.55, side: 'left' });
  ctx.mount(makeValleyConifer(paper, { w: 1.9, h: 3.5, tone: '#3b6850', seed: 119 }), { x: -2.2, z: -2.8, yaw: 0.25, size: 0.44, side: 'left' });
  ctx.mount(makeValleyTreeCluster(paper, { w: 4.2, h: 1.7, tone: '#678c59', seed: 120 }), { x: -10.8, z: 6.4, yaw: 0.14, size: 0.42, side: 'left' });

  // RIGHT PAGE: Hyrule Castle centered right in the MIDDLE of the right-side forest!
  // Front & flanking forest rings surround Hyrule Castle at (7.0, -2.0)
  const valleyLayers = [
    ctx.mount(makeValleyTreeCluster(paper, { w: 6.0, h: 2.35, tone: '#4c7954', seed: 121 }), { x: 4.0, z: 6.0, yaw: -0.1, size: 0.5, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 2.2, h: 3.8, tone: '#39654e', seed: 122 }), { x: 2.0, z: 3.8, yaw: 0.2, size: 0.48, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 2.0, h: 3.4, tone: '#4a7656', seed: 123 }), { x: 9.8, z: 5.4, yaw: -0.15, size: 0.46, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 5.0, h: 1.95, tone: '#5e885d', seed: 124 }), { x: 11.2, z: 2.8, yaw: 0.14, size: 0.46, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 1.8, h: 2.9, tone: '#527e5d', seed: 125 }), { x: 3.0, z: -0.4, yaw: 0.12, size: 0.42, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 4.4, h: 1.7, tone: '#648f62', seed: 126 }), { x: 11.0, z: -1.4, yaw: -0.12, size: 0.42, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 4.2, h: 1.5, tone: '#5a8458', seed: 127 }), { x: 6.8, z: 2.2, yaw: 0.04, size: 0.4, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 1.5, h: 2.5, tone: '#6c926d', seed: 128 }), { x: 3.2, z: -4.4, yaw: -0.18, size: 0.38, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 4.4, h: 1.45, tone: '#7a9e74', seed: 129 }), { x: 10.4, z: -4.8, yaw: 0.08, size: 0.38, side: 'right' }),
  ];

  // Hyrule Castle commanding the CENTER of the right forest!
  ctx.mount(makeHyruleHorizon(paper, { kind: 'castle', w: 6.4, h: 6.2, seed: 131 }), { x: 7.0, z: -2.0, yaw: -0.06, size: 0.68, side: 'right' });
  // Distant Temple spire on near-left valley ridge & Death Mountain behind far-right skyline
  ctx.mount(makeHyruleHorizon(paper, { kind: 'temple', w: 3.2, h: 3.4, seed: 130 }), { x: 2.4, z: -6.4, yaw: -0.12, size: 0.5, side: 'right' });
  ctx.mount(makeHyruleHorizon(paper, { kind: 'deathMountain', w: 6.2, h: 5.6, seed: 132 }), { x: 11.6, z: -7.2, yaw: -0.1, size: 0.68, side: 'right' });

  // Dawn sun + 5 layered clouds drifting gently across the sky!
  ctx.mount(makeSunCard(paper, { height: 8.8, seed: 135 }), { x: 12.6, z: -7.9, size: 0.46, side: 'right' });
  const clouds = [
    { h: ctx.mount(makeCloudCard(paper, { w: 3.8, h: 1.35, stemH: 6.6, seed: 136 }), { x: -6.8, z: -7.4, size: 0.44, side: 'left' }), bx: -6.8, amp: 0.75, spd: 0.28, ph: 0.0 },
    { h: ctx.mount(makeCloudCard(paper, { w: 3.0, h: 1.15, stemH: 7.4, seed: 137 }), { x: -1.8, z: -7.8, size: 0.42, side: 'left' }), bx: -1.8, amp: 0.62, spd: 0.34, ph: 1.4 },
    { h: ctx.mount(makeCloudCard(paper, { w: 4.1, h: 1.45, stemH: 6.4, seed: 138 }), { x: 3.2, z: -7.2, size: 0.44, side: 'right' }), bx: 3.2, amp: 0.85, spd: 0.26, ph: 2.2 },
    { h: ctx.mount(makeCloudCard(paper, { w: 3.3, h: 1.25, stemH: 7.6, seed: 139 }), { x: 7.8, z: -7.9, size: 0.42, side: 'right' }), bx: 7.8, amp: 0.7, spd: 0.31, ph: 3.9 },
    { h: ctx.mount(makeCloudCard(paper, { w: 2.9, h: 1.1, stemH: 5.9, seed: 140 }), { x: 11.4, z: -5.4, size: 0.4, side: 'right' }), bx: 11.4, amp: 0.55, spd: 0.36, ph: 5.1 },
  ];

  // Story state: 0 = inside cave; running -> 0..1 slowly exiting cave to cliff edge gazing at Hyrule Castle!
  let linkRunT = 0;
  let linkRunning = false;
  let shrineTriggered = false;
  let shrineLitT = 0;

  function resetSpread() {
    linkRunT = 0;
    linkRunning = false;
    shrineTriggered = false;
    shrineLitT = 0;
    linkHinge.group.position.set(linkCavePos.x, linkCavePos.y, linkCavePos.z);
    linkHinge.group.rotation.y = 0.28;
    link.userData.setPose('lookout', 0);
  }

  const triggerAwaken = (audio) => {
    shrineTriggered = true;
    shrineLitT = 0.01;
    linkRunning = true;
    if (linkRunT >= 0.98) linkRunT = 0;
    if (audio) {
      audio.playSheikahChime(true);
      audio.playStep('grass', 0);
    }
    return { key: 'replyLink', done: true };
  };

  ctx.interactives.push({ id: 'shrine_resurrection', object: shrine, onClick: triggerAwaken });
  ctx.interactives.push({ id: 'link_awaken', object: link, onClick: triggerAwaken });

  return {
    ...ctx,
    autoSteps: [{ id: 'shrine_resurrection', waitMs: 4200 }],
    resetSpread,
    get leftTex() { return tex.leftTex; },
    get rightTex() { return tex.rightTex; },
    rebuildTextures(lang) { tex = renderPages(lang); },
    mood: {
      key: '#ffe5bd', ki: 2.9, fill: '#f6e6cc', fi: 0.88, sky: '#faf0dd', skyG: '#8f7d5d', si: 0.48,
      leak: '#9c6b3b', wrap: 0.30, trans: 0.30, transTint: '#ffbd76', localIntensity: 0,
    },
    update(dt, t) {
      // Drifting sky clouds & valley breeze
      clouds.forEach((c) => {
        c.h.group.position.x = c.bx + Math.sin(t * c.spd + c.ph) * c.amp;
      });
      valleyLayers.forEach((vh, i) => { vh.sway = windSway(t, i * 2, i, { amp: 0.018 }); });

      // Prominent Sheikah flashing beacon on the Shrine of Resurrection!
      if (!shrineTriggered) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 4.8);
        shrine.userData.runeMeshes.forEach((bar, i) => {
          const wave = 0.5 + 0.5 * Math.sin(t * 5.2 - i * 0.65);
          bar.material.emissiveIntensity = 0.35 + wave * 2.25;
          bar.material.color.set(wave > 0.35 ? '#78ecff' : '#3a7a96');
        });
        if (shrine.userData.caveGlow) {
          shrine.userData.caveGlow.material.emissiveIntensity = 0.45 + pulse * 1.65;
        }
      } else {
        shrineLitT = Math.min(2.0, shrineLitT + dt * 1.25);
        shrine.userData.runeMeshes.forEach((bar, i) => {
          const on = clamp((shrineLitT - i * 0.14) * 3.8, 0, 1);
          bar.material.emissiveIntensity = 0.6 + on * (2.1 + Math.sin(t * 3.6 + i) * 0.35);
          bar.material.color.set('#80f0ff');
        });
        if (shrine.userData.caveGlow) {
          shrine.userData.caveGlow.material.emissiveIntensity = 1.65 + Math.sin(t * 3.0) * 0.35;
        }
      }

      // Link emerges smoothly from inside the cave and runs steadily to the cliff edge gazing at Hyrule Castle!
      if (linkRunning) {
        linkRunT = Math.min(1, linkRunT + dt * 0.34); // Calm ~2.9s run so reader watches him exit cave & climb cliff
        if (linkRunT < 0.30) {
          const k = smooth01(linkRunT / 0.30);
          linkHinge.group.position.set(
            lerp(linkCavePos.x, linkCaveExit.x, k),
            lerp(linkCavePos.y, linkCaveExit.y, k),
            lerp(linkCavePos.z, linkCaveExit.z, k)
          );
          linkHinge.group.rotation.y = lerp(0.28, 0.52, k);
          link.userData.setPose('run', linkRunT * 26);
        } else if (linkRunT < 0.58) {
          const k = smooth01((linkRunT - 0.30) / 0.28);
          linkHinge.group.position.set(
            lerp(linkCaveExit.x, linkCliffMid.x, k),
            lerp(linkCaveExit.y, linkCliffMid.y, k),
            lerp(linkCaveExit.z, linkCliffMid.z, k)
          );
          linkHinge.group.rotation.y = lerp(0.52, 0.92, k);
          link.userData.setPose('run', linkRunT * 28);
        } else {
          const k = smooth01((linkRunT - 0.58) / 0.42);
          linkHinge.group.position.set(
            lerp(linkCliffMid.x, linkCliffEdge.x, k),
            linkCliffEdge.y,
            lerp(linkCliffMid.z, linkCliffEdge.z, k)
          );
          linkHinge.group.rotation.y = lerp(0.92, Math.PI * 0.62, k);
          if (linkRunT < 0.98) {
            link.userData.setPose('run', linkRunT * 28);
          } else {
            linkRunning = false;
            link.userData.setPose('lookout', 0);
          }
        }
      } else if (linkRunT >= 0.98) {
        // Gazing afar at Hyrule Castle in the middle of the right forest
        link.userData.headPivot.rotation.y = -0.14 + Math.sin(t * 0.85) * 0.12;
      } else {
        // Subtly peering out from inside the pulsing cave doorway
        link.userData.headPivot.rotation.y = Math.sin(t * 1.2) * 0.16;
      }
    },
  };
}

// ===========================================================================
// 02 CAMPFIRE · MYSTERIOUS OLD MAN (营火 · 神秘老人)
// - Fresh steaming apple beside campfire -> POOF! transforms into darker baked apple -> Link picks up & eats it;
// - Campfire clicks to burn brighter;
// - Temple of Time stands behind the Old Man; small pond with swimming fish; LARGE layered mountain on the right!
// ===========================================================================
function buildSpread2({ paper, state }) {
  const ctx = createSpreadContext();

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#ebe0c5',
    plateNum: 2,
    leftTitle: CHAPTERS[1][lang].pageLeft,
    rightTitle: CHAPTERS[1][lang].pageRight,
    drawArt: (g, w, h) => {
      // Warm meadow floor
      g.fillStyle = '#c4c897';
      g.fillRect(0, 0, w, h);

      // Sheltered warm hearth clearing around campfire (left)
      const gr = g.createRadialGradient(w * 0.28, h * 0.56, 30, w * 0.28, h * 0.56, 250);
      gr.addColorStop(0, '#e0cca1'); gr.addColorStop(1, 'rgba(196,200,151,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);

      // Small peaceful clear pond beside the camp (front-center-right meadow!)
      g.save();
      g.fillStyle = '#6da6b8';
      g.beginPath(); g.ellipse(w * 0.56, h * 0.72, 138, 76, -0.12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#89c0cf';
      g.beginPath(); g.ellipse(w * 0.55, h * 0.71, 108, 56, -0.12, 0, Math.PI * 2); g.fill();
      // Subtle pond shoreline & water ripples
      g.strokeStyle = '#c6be9c'; g.lineWidth = 5;
      g.beginPath(); g.ellipse(w * 0.56, h * 0.72, 140, 78, -0.12, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(240, 250, 255, 0.58)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(w * 0.54, h * 0.70, 56, 26, -0.12, 0.2, 2.3); g.stroke();
      g.beginPath(); g.ellipse(w * 0.58, h * 0.74, 42, 20, -0.12, 3.4, 5.5); g.stroke();
      g.restore();

      // Dirt trail winding toward the mountain pass
      g.strokeStyle = '#dfd0a8'; g.lineWidth = 42; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * 0.28, h * 0.62); g.quadraticCurveTo(w * 0.46, h * 0.50, w * 0.74, h * 0.44); g.stroke();
    },
  });
  let tex = renderPages(state.lang);

  // LEFT PAGE: Temple of Time standing BEHIND the Old Man!
  ctx.mount(makeHyruleHorizon(paper, { kind: 'temple', w: 5.2, h: 6.4, seed: 245 }), { x: -7.4, z: -6.4, yaw: 0.14, size: 0.68, side: 'left' });

  const bigTree = makeBroadleafTree(paper, { w: 7.0, h: 7.4, seed: 205 });
  const bigTreeH = ctx.mount(bigTree, { x: -11.2, z: -2.2, yaw: 0.18, size: 0.72, side: 'left' });

  ctx.mount(makeRidgeCard(paper, { w: 4.6, h: 2.5, colors: ['#948c7a', '#6d6658', null], seed: 208, skew: -0.1 }), { x: -10.8, z: 3.0, yaw: 0.32, size: 0.5, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 4.0, h: 2.1, colors: ['#8a8373', '#676154', null], seed: 209, skew: 0.15 }), { x: -4.6, z: -3.6, yaw: -0.12, size: 0.46, side: 'left' });

  // Old Man seated by the fire with Temple of Time right behind him
  const oldMan = createOldManPuppet(paper, { seed: 215, seated: true });
  ctx.mount(oldMan, { x: -7.3, z: 1.6, yaw: 0.52, size: 0.45, side: 'left' });

  const staffCard = makeCard([[-0.09, 0], [0.09, 0], [0.11, 3.3], [-0.11, 3.3]], {
    paper, seed: 217, pxPerUnit: 64, thickness: 0.08, back: 'kraft',
    paint: (P) => { P.gradient('#785536', '#4f351f', 0.3); },
  });
  ctx.mount(staffCard, { x: -8.7, z: 1.4, yaw: 0.2, rest: 0.22, size: 0.36, side: 'left' });

  // Campfire + steaming Apple on hearthstone + Link (with heldApple for eating!)
  const fire = makeCampfireProp(paper, { scale: 1.05, seed: 220 });
  ctx.mount(fire, { x: -4.2, z: 2.3, size: 0.42, side: 'left' });

  const appleProp = makeBakedAppleProp(paper, { seed: 225 });
  ctx.mount(appleProp, { x: -2.45, z: 2.85, size: 0.36, side: 'left' });

  const link = createLinkPuppet(paper, { seed: 230, withHeldApple: true });
  link.userData.setPose('reachApple', 0);
  ctx.mount(link, { x: -1.15, z: 2.65, yaw: -Math.PI * 0.28, size: 0.44, side: 'left' });

  // SMALL POND WITH SWIMMING FISH (ambient swimming fish gliding over the printed pond at x ≈ +1.7, z ≈ +4.4)
  const pondCenter = { x: 1.7, z: 4.3 };
  const fishList = [
    { mesh: makePondFish(paper, { color: '#e67c3e', accent: '#f8e6c2', seed: 281 }), rx: 1.85, rz: 0.95, spd: 0.95, ph: 0.0 },
    { mesh: makePondFish(paper, { color: '#4d98b5', accent: '#cde8f2', seed: 282 }), rx: 1.35, rz: 0.72, spd: -1.15, ph: 2.1 },
    { mesh: makePondFish(paper, { color: '#e2a644', accent: '#fff2cf', seed: 283 }), rx: 1.15, rz: 0.55, spd: 1.32, ph: 4.2 },
  ];
  fishList.forEach((f) => {
    f.mesh.position.set(pondCenter.x, 0.14, pondCenter.z);
    ctx.ambientGroup.add(f.mesh);
  });

  // RIGHT PAGE: LARGE imposing multi-layered papercraft mountain (fixing "右边山太小"!)
  ctx.mount(makeHillMound(paper, { w: 12.2, h: 8.8, colors: ['#6f8c66', '#536e50', '#8fa878'], seed: 250 }), { x: 7.4, z: -4.8, yaw: -0.06, size: 0.82, side: 'right' });
  ctx.mount(makeRidgeCard(paper, { w: 8.8, h: 7.4, colors: ['#869e7c', '#61795f', '#e7e4d3'], seed: 251, skew: 0.14 }), { x: 10.6, z: -6.4, size: 0.78, side: 'right' });
  ctx.mount(makeRidgeCard(paper, { w: 7.6, h: 6.2, colors: ['#7d9672', '#5b7359', null], seed: 252, skew: -0.18 }), { x: 3.4, z: -6.0, size: 0.72, side: 'right' });
  // Foothill trees framing the big mountain & pond shore
  ctx.mount(makeBroadleafTree(paper, { w: 4.8, h: 5.8, seed: 242 }), { x: 11.4, z: 1.4, yaw: -0.22, size: 0.62, side: 'right' });
  ctx.mount(makeValleyConifer(paper, { w: 2.1, h: 3.8, tone: '#446f53', seed: 243 }), { x: 4.8, z: -1.6, yaw: 0.14, size: 0.5, side: 'right' });
  ctx.mount(makeValleyTreeCluster(paper, { w: 5.0, h: 2.0, tone: '#628a58', seed: 240 }), { x: 8.6, z: 5.2, yaw: -0.1, size: 0.48, side: 'right' });

  // Story state for Page 2:
  // applePhase: 0 = idle steaming fresh apple; >0 = sequence:
  //   0.0..0.65 intense steam -> 0.65 POOF into darker baked apple! -> 1.1..1.85 Link picks it up -> 1.85..3.4 Link eats it + Old Man speaks!
  let appleState = 0;
  let appleActive = false;
  let poofFired = false;
  let munchFired = false;
  let fireStoke = 0;

  function resetSpread() {
    appleState = 0;
    appleActive = false;
    poofFired = false;
    munchFired = false;
    fireStoke = 0;
    appleProp.userData.setMode('fresh');
    appleProp.userData.applePivot.position.set(0, 0.34, 0);
    appleProp.userData.applePivot.scale.setScalar(1);
    link.userData.setEquip({ heldApple: false });
    link.userData.setPose('reachApple', 0);
    oldMan.userData.headPivot.rotation.set(0, 0, 0);
  }

  const triggerApple = (audio) => {
    appleActive = true;
    appleState = 0.01;
    poofFired = false;
    munchFired = false;
    appleProp.userData.setMode('fresh');
    appleProp.userData.applePivot.position.set(0, 0.34, 0);
    appleProp.userData.applePivot.scale.setScalar(1);
    link.userData.setEquip({ heldApple: false });
    if (audio) audio.playFireCrackle();
    return { key: 'replyApple', done: true };
  };

  ctx.interactives.push({ id: 'baked_apple', object: appleProp, onClick: triggerApple });
  ctx.interactives.push({ id: 'link_p2', object: link, onClick: triggerApple });

  ctx.interactives.push({
    id: 'campfire_p2',
    object: fire,
    onClick: (audio) => {
      fireStoke = 1.45;
      if (audio) audio.playFireCrackle();
      fire.userData.embers.forEach((em) => {
        em.life = 1.0;
        em.mesh.visible = true;
        em.mesh.position.set((Math.random() - 0.5) * 0.45, 0.7, (Math.random() - 0.5) * 0.45);
      });
      return { key: 'replyFire', done: true };
    },
  });

  return {
    ...ctx,
    autoSteps: [
      { id: 'campfire_p2', waitMs: 1600 },
      { id: 'baked_apple', waitMs: 4200 },
    ],
    resetSpread,
    get leftTex() { return tex.leftTex; },
    get rightTex() { return tex.rightTex; },
    rebuildTextures(lang) { tex = renderPages(lang); },
    mood: {
      key: '#ffdfb0', ki: 2.55, fill: '#f0dbc0', fi: 0.82, sky: '#e8e8ee', skyG: '#786349', si: 0.44,
      leak: '#9c6233', wrap: 0.32, trans: 0.30, transTint: '#ffa95c',
      localColor: '#ff9638', localIntensity: 18, localPos: [-4.2, 2.2, 2.4],
    },
    update(dt, t, engine) {
      bigTreeH.sway = windSway(t, -9, -2, { amp: 0.014 });

      // Swimming pond fish gliding cleanly around the pond!
      fishList.forEach((f) => {
        const a = t * f.spd + f.ph;
        const nx = pondCenter.x + Math.cos(a) * f.rx;
        const nz = pondCenter.z + Math.sin(a) * f.rz;
        const dx = -Math.sin(a) * f.rx * f.spd;
        const dz = Math.cos(a) * f.rz * f.spd;
        f.mesh.position.set(nx, 0.14 + Math.sin(t * 2.5 + f.ph) * 0.03, nz);
        f.mesh.rotation.y = Math.atan2(-dz, dx);
        f.mesh.userData.tailPivot.rotation.y = Math.sin(t * 11 + f.ph) * 0.38;
      });

      // Campfire flames (stronger stoke burst on click)
      fireStoke = Math.max(0, fireStoke - dt * 0.42);
      const flSpd = 6.5 + fireStoke * 8;
      const amp = 0.08 + fireStoke * 0.22;
      fire.userData.flameA.rotation.z = Math.sin(t * flSpd) * amp;
      fire.userData.flameB.rotation.z = -Math.sin(t * flSpd + 0.9) * amp;
      fire.userData.flameA.scale.set(1 + fireStoke * 0.22, 1 + Math.sin(t * 11) * 0.07 + fireStoke * 0.55, 1);
      fire.userData.flameB.scale.set(1 + fireStoke * 0.18, 1 + Math.cos(t * 13) * 0.07 + fireStoke * 0.48, 1);
      engine.localLight.intensity = 18 + fireStoke * 24 + Math.sin(t * 9) * 2;

      fire.userData.embers.forEach((em) => {
        if (em.life > 0) {
          em.life = Math.max(0, em.life - dt * 0.72);
          em.mesh.position.x += em.vx * dt;
          em.mesh.position.y += em.vy * dt;
          em.mesh.position.z += em.vz * dt;
          em.mesh.scale.setScalar(clamp(em.life * 1.4, 0.01, 1));
          if (em.life <= 0.01) em.mesh.visible = false;
        }
      });

      // Continuous rising white steam above apple while it's on the hearthstone!
      const showSteam = !appleActive || appleState < 1.5;
      const steamSpeed = appleActive && appleState < 0.7 ? 1.55 : 0.65;
      appleProp.userData.steamPuffs.forEach((sp, i) => {
        sp.mesh.visible = showSteam;
        if (!showSteam) return;
        const u = (t * steamSpeed + sp.phase) % 1;
        sp.mesh.position.set(Math.sin(t * 2.6 + i * 1.7) * 0.22, 0.78 + u * 1.35, Math.cos(t * 2.1 + i) * 0.14);
        sp.mesh.scale.setScalar(0.55 + Math.sin(u * Math.PI) * 0.65);
      });

      // Update POOF burst puffs
      appleProp.userData.poofPuffs.forEach((p) => {
        if (p.life > 0) {
          p.life = Math.max(0, p.life - dt * 1.65);
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.scale.setScalar(clamp(p.life * 1.35, 0.01, 1.35));
          if (p.life <= 0.01) p.mesh.visible = false;
        }
      });

      // Apple roasting -> POOF! -> Link picks up baked apple & eats it!
      if (!appleActive) {
        appleProp.userData.applePivot.rotation.z = Math.sin(t * 2.8) * 0.06;
        oldMan.userData.headPivot.rotation.x = Math.sin(t * 0.75) > 0.7 ? -0.12 : 0.02;
        oldMan.userData.headPivot.rotation.y = 0;
      } else {
        appleState = Math.min(4.2, appleState + dt);
        if (appleState < 0.65) {
          // Sizzling & trembling right before POOF
          appleProp.userData.applePivot.rotation.z = Math.sin(appleState * 42) * 0.16;
          appleProp.userData.applePivot.scale.setScalar(1 + Math.sin(appleState * 28) * 0.08);
        } else if (appleState < 1.35) {
          // POOF! Turns darker caramelized baked apple with bounce!
          if (!poofFired) {
            poofFired = true;
            appleProp.userData.setMode('baked');
            appleProp.userData.triggerPoof();
            if (engine.audio && engine.audio.playPoof) engine.audio.playPoof();
          }
          const b = smooth01((appleState - 0.65) / 0.4);
          appleProp.userData.applePivot.rotation.z = 0;
          appleProp.userData.applePivot.position.y = 0.34 + Math.sin(b * Math.PI) * 0.55;
          appleProp.userData.applePivot.scale.setScalar(1 + Math.sin(b * Math.PI) * 0.25);
        } else if (appleState < 2.05) {
          // Link leans down and picks up the roasted apple!
          const reach = smooth01((appleState - 1.35) / 0.55);
          link.userData.setPose('reachApple', reach);
          if (appleState > 1.85) {
            appleProp.userData.setMode('eaten'); // Transferred into Link's hand!
            link.userData.setEquip({ heldApple: true });
          }
        } else {
          // Link lifts roasted apple to mouth & eats it happily while Old Man turns & speaks!
          if (!munchFired) {
            munchFired = true;
            if (engine.audio && engine.audio.playMunch) engine.audio.playMunch();
          }
          const eatK = smooth01((appleState - 2.05) / 1.45);
          link.userData.setPose('eatApple', eatK);
          if (eatK > 0.72) {
            link.userData.setEquip({ heldApple: false }); // Eaten!
          }
          if (appleState > 3.65) {
            link.userData.setPose('lookout', 0);
          }
          const turn = smooth01((appleState - 2.15) / 0.55);
          oldMan.userData.headPivot.rotation.y = turn * 0.48;
          oldMan.userData.headPivot.rotation.x = appleState > 2.8 ? Math.sin((appleState - 2.8) * 6.5) * 0.08 : -0.05 * turn;
        }
      }
    },
  };
}

// ===========================================================================
// 03 AMBUSH · WOODLAND BOKOBLINS (遭遇 · 林间的波克布林)
// - Entrance: Link walks out from bushes -> Bokoblins rush out shaking heads & weapons -> Link draws sword & shield!
// - Click Link or closest Bokoblin: Bokoblin charges & swings -> Link parries with shield -> Link slashes & knocks him down ->
//   other 2 Bokoblins panic, DROP their weapons, and flee!
// - Click rear lookout Bokoblin: still turns and waves!
// - Scene: roadside river, cozy hill mound, and spectator woodland critters (fox, squirrel, birds)!
// ===========================================================================
function buildSpread3({ paper, state }) {
  const ctx = createSpreadContext();

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#d7d5b5',
    plateNum: 3,
    leftTitle: CHAPTERS[2][lang].pageLeft,
    rightTitle: CHAPTERS[2][lang].pageRight,
    drawArt: (g, w, h) => {
      g.fillStyle = '#9cab83'; g.fillRect(0, 0, w, h);

      // Forest trail crossing right across the spine
      g.strokeStyle = '#d8c79d'; g.lineWidth = 60; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * 0.08, h * 0.62); g.quadraticCurveTo(w * 0.48, h * 0.54, w * 0.86, h * 0.36); g.stroke();

      // Roadside sparkling river meandering alongside the trail (front-left to front-right!)
      g.save();
      g.strokeStyle = '#6ea8bc'; g.lineWidth = 52; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, h * 0.88); g.quadraticCurveTo(w * 0.36, h * 0.78, w * 0.68, h * 0.86); g.quadraticCurveTo(w * 0.86, h * 0.90, w, h * 0.80); g.stroke();
      g.strokeStyle = '#93c8d8'; g.lineWidth = 26;
      g.beginPath(); g.moveTo(0, h * 0.88); g.quadraticCurveTo(w * 0.36, h * 0.78, w * 0.68, h * 0.86); g.quadraticCurveTo(w * 0.86, h * 0.90, w, h * 0.80); g.stroke();
      g.strokeStyle = 'rgba(246, 252, 255, 0.7)'; g.lineWidth = 2.2; g.setLineDash([14, 16]);
      g.beginPath(); g.moveTo(30, h * 0.87); g.quadraticCurveTo(w * 0.36, h * 0.77, w * 0.68, h * 0.85); g.stroke();
      g.setLineDash([]);
      g.restore();

      // Campfire dirt ring on right side
      g.fillStyle = '#cbb88f';
      g.beginPath(); g.ellipse(w * 0.72, h * 0.46, 155, 105, 0.12, 0, Math.PI * 2); g.fill();
    },
  });
  let tex = renderPages(state.lang);

  // LEFT PAGE: Crooked trees, cozy hillside mound, lush bush cluster (Link walks out from behind it!)
  ctx.mount(makeCrookedWoodTree(paper, { w: 4.5, h: 6.2, lean: 0.65, seed: 301 }), { x: -11.4, z: -2.6, yaw: 0.15, size: 0.65, side: 'left' });
  ctx.mount(makeCrookedWoodTree(paper, { w: 4.0, h: 5.6, lean: -0.45, seed: 302 }), { x: -6.2, z: -5.6, yaw: -0.1, size: 0.6, side: 'left' });
  // Cozy roadside hill behind the river/trail
  ctx.mount(makeHillMound(paper, { w: 6.4, h: 3.2, colors: ['#799464', '#5c784c', '#95ad76'], seed: 305 }), { x: -8.6, z: -4.2, yaw: 0.1, size: 0.58, side: 'left' });
  // Foreground bush cluster that Link walks out from!
  ctx.mount(makeBushCluster(paper, { w: 4.6, h: 2.5, tone: '#487549', seed: 306 }), { x: -8.6, z: 2.4, yaw: 0.12, size: 0.46, side: 'left' });

  const link = createLinkPuppet(paper, { seed: 310, withShield: true, withSword: true });
  const linkStartPos = { x: -8.2, z: 1.9 };
  const linkCombatPos = { x: -3.1, z: 1.8 };
  const linkHinge = ctx.mount(link, { x: linkStartPos.x, z: linkStartPos.z, yaw: Math.PI * 0.36, size: 0.46, side: 'left' });

  // Spectator woodland critters watching from the hill & riverbank!
  const critters = [
    { h: ctx.mount(makeWoodlandCritter(paper, { kind: 'fox', seed: 371 }), { x: -6.4, z: -2.0, yaw: 0.42, size: 0.36, side: 'left' }), by: 0, ph: 0.2 },
    { h: ctx.mount(makeWoodlandCritter(paper, { kind: 'squirrel', seed: 372 }), { x: -4.8, z: 5.6, yaw: 0.35, size: 0.32, side: 'left' }), by: 0, ph: 1.5 },
    { h: ctx.mount(makeWoodlandCritter(paper, { kind: 'bird', seed: 373 }), { x: 2.6, z: 6.2, yaw: -0.48, size: 0.3, side: 'right' }), by: 0, ph: 2.8 },
    { h: ctx.mount(makeWoodlandCritter(paper, { kind: 'bird', seed: 374 }), { x: 8.6, z: 5.8, yaw: -0.65, size: 0.3, side: 'right' }), by: 0, ph: 4.1 },
  ];

  // RIGHT PAGE: Crates + 3 Red Bokoblins (charge out waving clubs & bobbing heads!)
  ctx.mount(makeWoodenCrate(paper, { size: 1.8, seed: 320 }), { x: 5.2, z: 1.6, yaw: -0.22, size: 0.46, side: 'right' });
  ctx.mount(makeWoodenCrate(paper, { size: 1.5, seed: 321 }), { x: 7.8, z: -1.8, yaw: 0.18, size: 0.44, side: 'right' });

  const bokoAttack = createBokoblinPuppet(paper, { seed: 330, role: 'attacker' });
  const bokoAttackHide = { x: 5.6, z: 2.0 };
  const bokoAttackReady = { x: 2.05, z: 1.85 };
  const bokoAttackH = ctx.mount(bokoAttack, { x: bokoAttackHide.x, z: bokoAttackHide.z, yaw: -Math.PI * 0.44, size: 0.44, side: 'right' });

  const bokoPeek = createBokoblinPuppet(paper, { seed: 335, role: 'peek' });
  const bokoPeekHide = { x: 8.6, z: 0.2 };
  const bokoPeekReady = { x: 5.8, z: 0.3 };
  const bokoPeekH = ctx.mount(bokoPeek, { x: bokoPeekHide.x, z: bokoPeekHide.z, yaw: -Math.PI * 0.32, size: 0.42, side: 'right' });

  const bokoLookout = createBokoblinPuppet(paper, { seed: 340, role: 'lookout' });
  const bokoLookoutHide = { x: 10.6, z: -2.6 };
  const bokoLookoutReady = { x: 8.4, z: -2.2 };
  const bokoLookoutH = ctx.mount(bokoLookout, { x: bokoLookoutHide.x, z: bokoLookoutHide.z, yaw: -0.45, size: 0.42, side: 'right' });

  ctx.mount(makeCrookedWoodTree(paper, { w: 4.4, h: 6.2, lean: -0.55, seed: 345 }), { x: 11.4, z: 1.6, yaw: -0.18, size: 0.62, side: 'right' });
  ctx.mount(makeValleyTreeCluster(paper, { w: 4.0, h: 1.6, tone: '#496846', seed: 346 }), { x: 10.2, z: 5.2, yaw: -0.12, size: 0.42, side: 'right' });

  // Distant Snow Peak + Orange Shrine preview hidden behind parting foliage boughs
  const previewSnow = makeRidgeCard(paper, { w: 6.8, h: 5.8, colors: ['#cfe2e9', '#88adc0', '#f6fafb'], seed: 350, skew: 0.08 });
  ctx.mount(previewSnow, { x: 5.6, z: -7.6, size: 0.62, side: 'right' });
  const miniBeacon = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.05, 5),
    paperMaterial({ color: '#ff8a2a', emissive: '#ff7014', emissiveIntensity: 1.6 })
  );
  miniBeacon.position.set(0, 1.8, 0.25);
  previewSnow.add(miniBeacon);

  const makeBranchCurtain = (sideSign, sOff) => {
    const pts = sideSign > 0
      ? [[0, 0], [1.2, 0], [2.4, 0.9], [3.6, 2.2], [3.8, 3.6], [2.8, 4.9], [1.4, 5.2], [0.2, 4.4], [0, 2.4]]
      : [[-1.2, 0], [0, 0], [0, 2.4], [-0.2, 4.4], [-1.4, 5.2], [-2.8, 4.9], [-3.8, 3.6], [-3.6, 2.2], [-2.4, 0.9]];
    return makeCard(pts, {
      paper, seed: sOff, pxPerUnit: 48, thickness: 0.075, edgeWidth: 0.036, back: 'mirror',
      paint: (P) => {
        P.gradient('#486c48', '#304c34', 0.35);
        P.layer((g) => {
          g.beginPath(); g.arc(sideSign * 1.8, 3.4, 1.35, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(sideSign * 2.5, 2.2, 0.95, 0, Math.PI * 2); g.fill();
        }, '#5c8254', { lip: 0.55, rim: 0, depth: 0.65 });
      },
    });
  };
  const boughL = ctx.mount(makeBranchCurtain(1, 355), { x: 2.2, z: -5.4, size: 0.55, side: 'right' });
  const boughR = ctx.mount(makeBranchCurtain(-1, 356), { x: 9.0, z: -5.4, size: 0.55, side: 'right' });

  // Story states:
  // introT (0..1): Link walks out from bush -> Bokoblins rush out shaking heads/weapons -> Link draws sword & shield!
  // clashT (0..3.0): Attacker charges -> Shield Parry -> Sword Slash knocks Attacker flat -> Other 2 drop clubs & flee!
  let introT = 0;
  let lookoutWave = 0;
  let clashActive = false;
  let clashT = 0;
  let slashSfxFired = false;
  let fleeDropped = false;
  let branchesParted = false;
  let critterStartle = 0;

  function resetSpread() {
    introT = 0;
    lookoutWave = 0;
    clashActive = false;
    clashT = 0;
    slashSfxFired = false;
    fleeDropped = false;
    branchesParted = false;
    critterStartle = 0;
    link.userData.setEquip({ shield: false, sword: false });
    linkHinge.group.position.set(linkStartPos.x, 0, linkStartPos.z);
    linkHinge.group.rotation.y = Math.PI * 0.36;
    [bokoAttack, bokoPeek, bokoLookout].forEach((b) => {
      b.userData.bodyRoot.rotation.set(0, 0, 0);
      b.userData.bodyRoot.position.set(0, 0.85, 0);
      if (b.userData.clubMesh) b.userData.clubMesh.visible = true;
      if (b.userData.droppedClub) b.userData.droppedClub.visible = false;
    });
    bokoAttackH.group.position.set(bokoAttackHide.x, 0, bokoAttackHide.z);
    bokoAttackH.group.rotation.y = -Math.PI * 0.44;
    bokoPeekH.group.position.set(bokoPeekHide.x, 0, bokoPeekHide.z);
    bokoPeekH.group.rotation.y = -Math.PI * 0.32;
    bokoLookoutH.group.position.set(bokoLookoutHide.x, 0, bokoLookoutHide.z);
    bokoLookoutH.group.rotation.y = -0.45;
  }
  resetSpread();

  ctx.interactives.push({
    id: 'boko_lookout',
    object: bokoLookout,
    onClick: (audio) => {
      lookoutWave = 1.65;
      if (audio) audio.playFlap(0.45, true, 0.25);
      return { key: 'replyLookout', done: false };
    },
  });

  const triggerClash = (audio) => {
    introT = 1.0; // Finish entrance immediately if user clicks early
    link.userData.setEquip({ shield: true, sword: true });
    linkHinge.group.position.set(linkCombatPos.x, 0, linkCombatPos.z);
    clashActive = true;
    clashT = 0.01;
    slashSfxFired = false;
    fleeDropped = false;
    branchesParted = true;
    critterStartle = 1.4;
    if (audio) audio.playShieldParry();
    return { key: 'replyClash', done: true };
  };
  ctx.interactives.push({ id: 'link_combat', object: link, onClick: triggerClash });
  ctx.interactives.push({ id: 'boko_attacker', object: bokoAttack, onClick: triggerClash });

  return {
    ...ctx,
    autoSteps: [
      { id: 'boko_lookout', waitMs: 1800 },
      { id: 'link_combat', waitMs: 4000 },
    ],
    onEnter() {
      if (!clashActive) resetSpread();
    },
    resetSpread,
    get leftTex() { return tex.leftTex; },
    get rightTex() { return tex.rightTex; },
    rebuildTextures(lang) { tex = renderPages(lang); },
    mood: {
      key: '#f4e0bc', ki: 2.35, fill: '#d8dec9', fi: 0.80, sky: '#dce6dc', skyG: '#596348', si: 0.45,
      leak: '#5d6b47', wrap: 0.34, trans: 0.25, transTint: '#e8c488', localIntensity: 0,
    },
    update(dt, t, engine) {
      // Spectator critters gently watch & hop in surprise during battle!
      critterStartle = Math.max(0, critterStartle - dt);
      critters.forEach((c) => {
        const hop = critterStartle > 0 ? Math.abs(Math.sin(t * 14 + c.ph)) * 0.48 : Math.abs(Math.sin(t * 2.2 + c.ph)) * 0.06;
        c.h.group.position.y = c.by + hop;
      });

      // Entrance choreography: Link walks out from bushes -> Bokoblins rush out shaking heads/weapons -> Link draws sword & shield!
      if (!clashActive && introT < 1.0) {
        introT = Math.min(1.0, introT + dt * 0.45);
        // 0..0.55: Link emerges from bush onto trail
        const walkK = smooth01(introT / 0.55);
        linkHinge.group.position.set(lerp(linkStartPos.x, linkCombatPos.x, walkK), 0, lerp(linkStartPos.z, linkCombatPos.z, walkK));
        if (introT < 0.55) {
          link.userData.setEquip({ shield: false, sword: false });
          link.userData.setPose('run', introT * 22);
        } else {
          // 0.55..1.0: Link draws wooden shield & traveler's sword!
          const drawK = smooth01((introT - 0.55) / 0.45);
          link.userData.setEquip({ shield: drawK > 0.2, sword: drawK > 0.2 });
          link.userData.setPose('drawWeapon', drawK);
        }
        // 0.15..0.75: Bokoblins rush out from behind crates & trees waving clubs!
        const rushK = smooth01((introT - 0.15) / 0.60);
        bokoAttackH.group.position.set(lerp(bokoAttackHide.x, bokoAttackReady.x, rushK), 0, lerp(bokoAttackHide.z, bokoAttackReady.z, rushK));
        bokoPeekH.group.position.set(lerp(bokoPeekHide.x, bokoPeekReady.x, rushK), 0, lerp(bokoPeekHide.z, bokoPeekReady.z, rushK));
        bokoLookoutH.group.position.set(lerp(bokoLookoutHide.x, bokoLookoutReady.x, rushK), 0, lerp(bokoLookoutHide.z, bokoLookoutReady.z, rushK));
      }

      // Idle Bokoblin weapon-waving & head-shaking taunt (before battle!)
      if (!clashActive) {
        bokoAttack.userData.headPivot.rotation.z = Math.sin(t * 7.5) * 0.22;
        bokoAttack.userData.clubArmPivot.rotation.set(-1.3 + Math.sin(t * 9) * 0.25, 0, -0.25 + Math.cos(t * 9) * 0.18);
        bokoPeek.userData.headPivot.rotation.z = Math.cos(t * 6.8) * 0.24;
        bokoPeek.userData.clubArmPivot.rotation.set(-0.9 + Math.cos(t * 8) * 0.3, 0, 0.2);
      }

      // Lookout wave reaction (works both before and after clash!)
      if (lookoutWave > 0) {
        lookoutWave = Math.max(0, lookoutWave - dt);
        bokoLookout.userData.headPivot.rotation.y = Math.sin(t * 14) * 0.48;
        bokoLookout.userData.leftArmPivot.rotation.z = -2.4 + Math.sin(t * 18) * 0.45;
        bokoLookout.userData.clubArmPivot.rotation.z = 2.4 - Math.sin(t * 18) * 0.45;
      } else if (!clashActive) {
        bokoLookout.userData.headPivot.rotation.y = Math.sin(t * 1.4) * 0.28;
        bokoLookout.userData.headPivot.rotation.z = Math.sin(t * 5.2) * 0.14;
        bokoLookout.userData.leftArmPivot.rotation.z = 0;
        bokoLookout.userData.clubArmPivot.rotation.z = 0;
      }

      // Battle sequence: Attacker rushes & swings -> Link parries with shield -> Link slashes & knocks him down -> other 2 drop clubs & flee!
      if (clashActive) {
        clashT = Math.min(3.4, clashT + dt);
        if (clashT < 0.55) {
          // 1) Front Bokoblin charges in & swings club down; Link snaps shield up to parry!
          const k = smooth01(clashT / 0.55);
          bokoAttackH.group.position.set(lerp(bokoAttackReady.x, -0.55, k), 0, lerp(bokoAttackReady.z, 1.85, k));
          bokoAttack.userData.clubArmPivot.rotation.set(lerp(-1.45, -0.1, k), 0, -0.35);
          link.userData.setPose('combat', k);
        } else if (clashT < 1.15) {
          // 2) Shield deflection bounce -> Link swings sword forward in decisive slash!
          if (!slashSfxFired) {
            slashSfxFired = true;
            if (engine.audio && engine.audio.playSwordSlash) engine.audio.playSwordSlash();
          }
          const k = smooth01((clashT - 0.55) / 0.60);
          linkHinge.group.position.x = lerp(linkCombatPos.x, linkCombatPos.x + 1.1, Math.sin(k * Math.PI));
          link.userData.setPose('slash', k);
          // Front Bokoblin gets knocked backward & topples flat onto the grass, dropping club!
          bokoAttackH.group.position.set(lerp(-0.55, 2.8, k), Math.sin(k * Math.PI) * 0.6, lerp(1.85, 2.2, k));
          bokoAttack.userData.bodyRoot.rotation.z = -k * (Math.PI * 0.48);
          bokoAttack.userData.bodyRoot.position.y = lerp(0.85, 0.32, k);
          if (k > 0.35 && bokoAttack.userData.clubMesh) {
            bokoAttack.userData.clubMesh.visible = false;
            if (bokoAttack.userData.droppedClub) bokoAttack.userData.droppedClub.visible = true;
          }
        } else {
          // 3) Link settles victoriously; the other TWO Bokoblins drop their clubs & flee toward the back woods!
          link.userData.setPose('combat', 0.25);
          linkHinge.group.position.x = linkCombatPos.x;
          if (!fleeDropped) {
            fleeDropped = true;
            [bokoPeek, bokoLookout].forEach((b) => {
              if (b.userData.clubMesh) b.userData.clubMesh.visible = false;
              if (b.userData.droppedClub) b.userData.droppedClub.visible = true;
            });
          }
          const fleeK = smooth01((clashT - 1.15) / 1.45);
          // Peek & Lookout spin away and sprint back behind crates & trees with arms flailing!
          bokoPeekH.group.rotation.y = lerp(-Math.PI * 0.32, Math.PI * 0.62, Math.min(1, fleeK * 2.5));
          bokoPeekH.group.position.set(lerp(bokoPeekReady.x, 12.2, fleeK), Math.abs(Math.sin(t * 16)) * 0.25 * (1 - fleeK), lerp(bokoPeekReady.z, -2.4, fleeK));
          bokoPeek.userData.leftArmPivot.rotation.z = -2.2 + Math.sin(t * 20) * 0.4;
          bokoPeek.userData.clubArmPivot.rotation.z = 2.2 - Math.sin(t * 20) * 0.4;

          bokoLookoutH.group.rotation.y = lerp(-0.45, Math.PI * 0.58, Math.min(1, fleeK * 2.5));
          bokoLookoutH.group.position.set(lerp(bokoLookoutReady.x, 12.8, fleeK), Math.abs(Math.sin(t * 17)) * 0.25 * (1 - fleeK), lerp(bokoLookoutReady.z, -4.8, fleeK));
          if (lookoutWave <= 0) {
            bokoLookout.userData.leftArmPivot.rotation.z = -2.2 + Math.cos(t * 19) * 0.4;
            bokoLookout.userData.clubArmPivot.rotation.z = 2.2 - Math.cos(t * 19) * 0.4;
          }
        }
      }

      // Branches smoothly part to reveal Mount Hylia snow peak preview
      const partTarget = branchesParted ? 1 : 0;
      boughL.group.rotation.y = lerp(boughL.group.rotation.y, -partTarget * 1.18, dt * 4.5);
      boughR.group.rotation.y = lerp(boughR.group.rotation.y, partTarget * 1.18, dt * 4.5);
    },
  };
}

// ===========================================================================
// 04 SNOW PEAK · FINAL TRIAL SHRINE (雪山 · 最后一座神庙)
// - NO bottom-left plateau map;
// - Right Trial Shrine stands atop a layered Snow Mountain with a clear snow trail leading up;
// - Click campfire -> burns much brighter;
// - Click Link (or Shrine) -> Link pulls out wooden torch -> ignites it at campfire -> runs up snowy trail into shrine ->
//   shrine lights up Sheikah Blue (4 / 4)!
// ===========================================================================
function buildSpread4({ paper, state, onMapUpdated }) {
  const ctx = createSpreadContext();
  const r = rng(404);

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#e4ecef',
    plateNum: 4,
    leftTitle: CHAPTERS[3][lang].pageLeft,
    rightTitle: CHAPTERS[3][lang].pageRight,
    plateauMap: null, // Explicitly removed bottom-left map per design direction!
    drawArt: (g, w, h) => {
      g.fillStyle = '#d3e1e8'; g.fillRect(0, 0, w, h * 0.44);

      // Sunken icy glacier channel flowing down the center
      g.fillStyle = '#9ec2d4';
      g.beginPath();
      g.moveTo(w * 0.44, 0);
      g.bezierCurveTo(w * 0.56, h * 0.34, w * 0.44, h * 0.68, w * 0.58, h);
      g.lineTo(w * 0.42, h);
      g.bezierCurveTo(w * 0.30, h * 0.66, w * 0.42, h * 0.34, w * 0.30, 0);
      g.closePath(); g.fill();

      // Clear winding snow mountain trail from Link's camp across an ice bridge straight to the snow mountain!
      g.save();
      g.strokeStyle = '#f3f8fa'; g.lineWidth = 52; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(w * 0.24, h * 0.62);
      g.quadraticCurveTo(w * 0.44, h * 0.66, w * 0.64, h * 0.56);
      g.quadraticCurveTo(w * 0.74, h * 0.50, w * 0.78, h * 0.42);
      g.stroke();
      // Subtle footprints / snow-trail edge dashes
      g.strokeStyle = 'rgba(116, 148, 170, 0.42)'; g.lineWidth = 2.4; g.setLineDash([8, 9]);
      g.beginPath();
      g.moveTo(w * 0.24, h * 0.62);
      g.quadraticCurveTo(w * 0.44, h * 0.66, w * 0.64, h * 0.56);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    },
  });
  let tex = renderPages(state.lang);

  // Towering clean snow mountain ridges along horizon
  const snowCols = ['#d5e5ec', '#94b3c7', '#f7fafb'];
  ctx.mount(makeRidgeCard(paper, { w: 7.4, h: 7.8, colors: snowCols, seed: 405, skew: -0.14 }), { x: -9.8, z: -6.8, size: 0.74, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 6.8, h: 8.6, colors: snowCols, seed: 406, skew: 0.10 }), { x: -3.8, z: -7.4, size: 0.78, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 7.2, h: 8.2, colors: snowCols, seed: 407, skew: -0.08 }), { x: 4.4, z: -7.4, size: 0.76, side: 'right' });
  ctx.mount(makeRidgeCard(paper, { w: 7.0, h: 7.2, colors: snowCols, seed: 408, skew: 0.16 }), { x: 10.6, z: -6.6, size: 0.72, side: 'right' });

  // Snowline pines (including left-front now that bottom-left map is gone!)
  ctx.mount(makeWindSweptPine(paper, { w: 3.0, h: 5.0, seed: 412 }), { x: -11.0, z: -2.0, yaw: 0.14, size: 0.52, side: 'left' });
  ctx.mount(makeWindSweptPine(paper, { w: 2.6, h: 4.3, seed: 415 }), { x: -10.4, z: 4.6, yaw: 0.22, size: 0.48, side: 'left' });
  ctx.mount(makeWindSweptPine(paper, { w: 2.8, h: 4.6, seed: 413 }), { x: 11.4, z: 3.6, yaw: -0.2, size: 0.5, side: 'right' });
  ctx.mount(makeWindSweptPine(paper, { w: 2.6, h: 4.2, seed: 414 }), { x: 11.8, z: -1.8, yaw: -0.1, size: 0.48, side: 'right' });

  // Sheltering snowbank behind Link's camp
  const snowBank = makeRidgeCard(paper, { w: 5.6, h: 2.4, colors: ['#eaf1f4', '#b9cedb', '#ffffff'], seed: 416 });
  ctx.mount(snowBank, { x: -6.6, z: -1.8, yaw: 0.18, size: 0.48, side: 'left' });

  // Link crouching by the snow campfire (with wooden torch!)
  const link = createLinkPuppet(paper, { seed: 420, withTorch: true });
  link.userData.setPose('crouchWarm', 0);
  const linkCampPos = { x: -5.4, y: 0, z: 1.35 };
  const linkHinge = ctx.mount(link, { x: linkCampPos.x, y: 0, z: linkCampPos.z, yaw: Math.PI * 0.46, size: 0.44, side: 'left' });

  // Warm snowbank campfire RIGHT beside Link
  const fire = makeCampfireProp(paper, { scale: 1.0, seed: 425 });
  ctx.mount(fire, { x: -3.45, z: 1.55, size: 0.42, side: 'left' });

  // RIGHT PAGE: Layered Snow Mountain supporting the Final Trial Shrine at its summit!
  const snowMtn = makeSnowMountainBase(paper, { w: 8.8, d: 6.2, h: 2.75, seed: 470 });
  ctx.mount(snowMtn, { x: 7.4, z: 1.8, yaw: -0.10, size: 0.78, side: 'right' });

  const shrine = makeTrialShrine(paper, { seed: 430 });
  shrine.userData.setCleared(state.fourthShrineCleared);
  ctx.mountOnDeck(snowMtn.userData.deck, 'right', shrine, { x: 0.35, y: 0, z: -3.25, yaw: -0.12, size: 0.58 });

  // Falling paper snow flakes
  const flakes = [];
  const flakeMat = paperMaterial({ color: '#ffffff', emissive: '#e0f0ff', emissiveIntensity: 0.25 });
  const flakeGeo = new THREE.OctahedronGeometry(0.10, 0);
  for (let i = 0; i < 65; i++) {
    const fl = new THREE.Mesh(flakeGeo, flakeMat);
    fl.position.set((r() - 0.5) * 25, 0.5 + r() * 10, (r() - 0.5) * 16);
    ctx.ambientGroup.add(fl);
    flakes.push({ mesh: fl, spd: 1.1 + r() * 1.3, ph: r() * Math.PI * 2 });
  }

  // Story state:
  // torchPhase: 0 = warming by fire; >0 = pulls out torch -> ignites at fire -> runs along snow path up mountain into shrine -> shrine turns Sheikah Blue!
  let fireStoke = 0;
  let torchRunActive = false;
  let torchRunT = 0;
  let torchIgnited = false;
  let shrineLitDone = false;
  let flapTimer = 0;

  function resetSpread() {
    fireStoke = 0;
    torchRunActive = false;
    torchRunT = 0;
    torchIgnited = false;
    shrineLitDone = false;
    flapTimer = 0;
    link.visible = true;
    link.userData.setEquip({ torch: false, torchLit: false });
    link.userData.setPose('crouchWarm', 0);
    linkHinge.group.position.set(linkCampPos.x, 0, linkCampPos.z);
    linkHinge.group.rotation.y = Math.PI * 0.46;
    shrine.userData.setCleared(state.fourthShrineCleared);
  }

  ctx.interactives.push({
    id: 'snow_fire',
    object: fire,
    onClick: (audio) => {
      fireStoke = 1.6;
      if (audio) audio.playFireCrackle();
      fire.userData.embers.forEach((em) => {
        em.life = 1.0; em.mesh.visible = true;
        em.mesh.position.set((Math.random() - 0.5) * 0.4, 0.65, (Math.random() - 0.5) * 0.4);
      });
      return { key: 'replyFire', done: false };
    },
  });

  const startTorchQuest = (audio) => {
    if (torchRunActive && !shrineLitDone) {
      return { key: 'replyTorch', done: true };
    }
    torchRunActive = true;
    torchRunT = 0.01;
    torchIgnited = false;
    shrineLitDone = false;
    link.visible = true;
    link.userData.setEquip({ torch: true, torchLit: false });
    linkHinge.group.position.set(linkCampPos.x, 0, linkCampPos.z);
    if (audio) audio.playFlap(0.4, true, -0.2);
    return { key: 'replyTorch', done: true };
  };

  ctx.interactives.push({ id: 'link_torch', object: link, onClick: startTorchQuest });
  ctx.interactives.push({ id: 'final_shrine', object: shrine, onClick: startTorchQuest });

  return {
    ...ctx,
    autoSteps: [
      { id: 'snow_fire', waitMs: 1600 },
      { id: 'link_torch', waitMs: 5600 },
    ],
    onLeave() {
      // Keep Link cleanly tucked on the left side or inside shrine before page folds
      if (torchRunActive && !shrineLitDone) {
        linkHinge.group.position.set(linkCampPos.x, 0, linkCampPos.z);
      }
    },
    resetSpread,
    get leftTex() { return tex.leftTex; },
    get rightTex() { return tex.rightTex; },
    rebuildTextures(lang) { tex = renderPages(lang); },
    mood: {
      key: '#dfeffc', ki: 2.3, fill: '#cee2f2', fi: 0.88, sky: '#cde2f5', skyG: '#738ca6', si: 0.54,
      leak: '#7390bd', wrap: 0.34, trans: 0.20, transTint: '#cce4ff',
      localColor: '#ff902e', localIntensity: 24, localPos: [-3.45, 1.85, 1.55],
    },
    update(dt, t, engine) {
      fireStoke = Math.max(0, fireStoke - dt * 0.36);

      fire.userData.flameA.rotation.z = Math.sin(t * 9) * (0.08 + fireStoke * 0.22);
      fire.userData.flameB.rotation.z = -Math.cos(t * 11) * (0.08 + fireStoke * 0.22);
      fire.userData.flameA.scale.set(1 + fireStoke * 0.22, 1 + fireStoke * 0.55 + Math.sin(t * 12) * 0.08, 1);
      fire.userData.flameB.scale.set(1 + fireStoke * 0.18, 1 + fireStoke * 0.48 + Math.cos(t * 14) * 0.08, 1);

      // Update Link's torch ignition & snow mountain trail run into the Trial Shrine!
      if (!torchRunActive) {
        const rubRate = 6.5 + fireStoke * 7;
        link.userData.setPose('crouchWarm', t * rubRate);
        engine.localLight.position.set(-3.45, 1.85, 1.55);
        engine.localLight.intensity = 24 + fireStoke * 32 + Math.sin(t * 10) * 2.5;
      } else {
        torchRunT = Math.min(5.2, torchRunT + dt);
        link.userData.updateTorchFlame(t);

        if (torchRunT < 1.15) {
          // 1) Step slightly closer to campfire & extend torch into flames -> IGNITE!
          const k = smooth01(torchRunT / 0.85);
          linkHinge.group.position.set(lerp(linkCampPos.x, -4.45, k), 0, lerp(linkCampPos.z, 1.5, k));
          linkHinge.group.rotation.y = Math.PI * 0.48;
          link.userData.setPose('reachTorch', k);
          if (torchRunT > 0.72 && !torchIgnited) {
            torchIgnited = true;
            link.userData.setEquip({ torch: true, torchLit: true });
            fireStoke = Math.max(fireStoke, 0.9);
            if (engine.audio && engine.audio.playTorchLight) engine.audio.playTorchLight();
          }
          engine.localLight.position.set(-3.45, 1.9, 1.55);
          engine.localLight.intensity = 34 + fireStoke * 28;
        } else if (torchRunT < 4.1) {
          // 2) Carry burning torch across icy snow trail & climb UP the snowy mountain path to the shrine doorway!
          const u = smooth01((torchRunT - 1.15) / 2.95);
          // 4-point polyline along the printed snow trail & mountain ramp
          let px, py, pz, yaw;
          if (u < 0.42) {
            const s = u / 0.42;
            px = lerp(-4.45, 2.2, s);
            py = 0.0;
            pz = lerp(1.5, 2.3, s);
            yaw = Math.PI * 0.46;
          } else if (u < 0.78) {
            const s = (u - 0.42) / 0.36;
            px = lerp(2.2, 6.2, s);
            py = lerp(0.0, 2.76, smooth01(s));
            pz = lerp(2.3, 0.45, s);
            yaw = Math.PI * 0.62;
          } else {
            const s = (u - 0.78) / 0.22;
            px = lerp(6.2, 7.65, s);
            py = 2.76;
            pz = lerp(0.45, -1.45, s);
            yaw = Math.PI * 0.72;
          }
          linkHinge.group.position.set(px, py, pz);
          linkHinge.group.rotation.y = yaw;
          link.userData.setPose('carryTorch', torchRunT * 14);
          // Practical warm torchlight travels along with Link!
          engine.localLight.position.set(px + 0.5, py + 2.2, pz + 0.2);
          engine.localLight.intensity = 30 + Math.sin(t * 14) * 4;
        } else {
          // 3) Link enters the shrine -> vanishes inside -> Shrine bursts into dazzling Sheikah Blue!
          link.visible = false;
          engine.localLight.position.set(7.6, 4.4, -1.4);
          engine.localLight.color.set('#46d6ff');
          engine.localLight.intensity = 34 + Math.sin(t * 5) * 6;
          if (!shrineLitDone) {
            shrineLitDone = true;
            state.fourthShrineCleared = true;
            shrine.userData.setCleared(true);
            flapTimer = 2.6;
            if (engine.audio) engine.audio.playSheikahChime(true);
            if (onMapUpdated) onMapUpdated();
            if (engine.onInteract) {
              engine.onInteract(3, 'final_shrine', { key: 'replyShrine', done: true });
            }
          }
        }
      }

      fire.userData.embers.forEach((em) => {
        if (em.life > 0) {
          em.life = Math.max(0, em.life - dt * 0.8);
          em.mesh.position.x += em.vx * dt;
          em.mesh.position.y += em.vy * dt;
          em.mesh.position.z += em.vz * dt;
          em.mesh.scale.setScalar(clamp(em.life * 1.4, 0.01, 1));
          if (em.life <= 0.01) em.mesh.visible = false;
        }
      });

      const flap = shrine.userData.flapPivot;
      if (flapTimer > 0) {
        flapTimer = Math.max(0, flapTimer - dt);
        flap.visible = true;
        const openK = flapTimer > 0.55 ? smooth01((2.6 - flapTimer) / 0.45) : smooth01(flapTimer / 0.55);
        flap.rotation.y = lerp(-Math.PI + 0.06, -0.25, openK);
      } else {
        flap.visible = false;
      }

      flakes.forEach((f) => {
        f.mesh.position.y -= f.spd * dt;
        f.mesh.position.x += Math.sin(t * 1.4 + f.ph) * 0.6 * dt;
        if (f.mesh.position.y < 0.15) f.mesh.position.y = 10.5;
      });
    },
  };
}

// ===========================================================================
// 05 DEPARTURE · FIRST FLIGHT (启程 · 第一次滑翔) -> CLOSES TO COVER!
// - Click Old Man -> transforms into King Rhoam Spirit & places folded paraglider on the ground;
// - Click Link or Paraglider -> Link picks it up, unfolds it, and soars toward Hyrule Castle in the MIDDLE of right map;
// - Right map mirrors Page 1's forest with Hyrule Castle right in the center!
// - Calls onFlightFinished once Link reaches the soaring finale so the book can gracefully close!
// ===========================================================================
function buildSpread5({ paper, state, startGliding = false, onFlightFinished = null }) {
  const ctx = createSpreadContext();

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#ede1c4',
    plateNum: 5,
    leftTitle: CHAPTERS[4][lang].pageLeft,
    rightTitle: CHAPTERS[4][lang].pageRight,
    drawArt: (g, w, h) => {
      // Left: elevated Temple of Time stone terrace ground
      g.fillStyle = '#d3ccb4';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.50, 0); g.quadraticCurveTo(w * 0.54, h * 0.5, w * 0.47, h); g.lineTo(0, h); g.closePath(); g.fill();
      // Right: matching Page 1 Hyrule valley forest with Hyrule Castle in the middle!
      g.fillStyle = '#9bb683';
      g.beginPath(); g.moveTo(w * 0.49, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.46, h); g.quadraticCurveTo(w * 0.54, h * 0.5, w * 0.49, 0); g.fill();

      const sunWash = g.createRadialGradient(w * 0.74, h * 0.36, 20, w * 0.74, h * 0.36, 460);
      sunWash.addColorStop(0, 'rgba(255, 238, 178, 0.58)');
      sunWash.addColorStop(1, 'rgba(255, 238, 178, 0)');
      g.fillStyle = sunWash; g.fillRect(0, 0, w, h);

      // Dashed flight trajectory leading straight toward Hyrule Castle in middle of right map!
      g.strokeStyle = 'rgba(182, 82, 50, 0.46)'; g.lineWidth = 3.5; g.setLineDash([10, 8]);
      g.beginPath(); g.moveTo(w * 0.42, h * 0.52); g.quadraticCurveTo(w * 0.58, h * 0.46, w * 0.74, h * 0.40); g.stroke();
      g.setLineDash([]);
    },
  });
  let tex = renderPages(state.lang);

  // LEFT PAGE: Monumental Temple of Time
  const temple = makeTempleOfTime(paper, { seed: 502 });
  temple.scale.setScalar(1.06);
  ctx.mount(temple, { x: -6.6, z: 3.8, yaw: 0.14, size: 0.88, side: 'left' });

  ctx.mount(makeBroadleafTree(paper, { w: 5.2, h: 6.2, seed: 506 }), { x: -12.0, z: -1.8, yaw: 0.2, size: 0.6, side: 'left' });
  ctx.mount(makeRuinPillar(paper, { w: 1.15, h: 3.3, seed: 507 }), { x: -11.4, z: 4.8, yaw: 0.22, size: 0.46, side: 'left' });
  ctx.mount(makeRuinPillar(paper, { w: 0.95, h: 2.1, seed: 508 }), { x: -2.2, z: 6.2, yaw: -0.18, size: 0.42, side: 'left' });
  ctx.mount(makeValleyTreeCluster(paper, { w: 5.0, h: 1.9, tone: '#588254', seed: 509 }), { x: -10.4, z: 6.6, yaw: 0.12, size: 0.44, side: 'left' });
  ctx.mount(makeValleyConifer(paper, { w: 1.8, h: 3.4, tone: '#436e54', seed: 510 }), { x: -1.8, z: -4.2, yaw: 0.15, size: 0.46, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 6.6, h: 4.8, colors: ['#a6b296', '#7b8a74', null], seed: 511 }), { x: -6.0, z: -7.0, size: 0.6, side: 'left' });

  // Inside Temple of Time Deck: Old Man / King Rhoam, Folded Glider (placed on ground AFTER reveal!), and Link
  const deck = temple.userData.deck;
  const oldMan = createOldManPuppet(paper, { seed: 512, seated: false, revealableKing: true });
  ctx.mountOnDeck(deck, 'left', oldMan, { x: -1.45, y: 0, z: -3.2, yaw: Math.PI * 0.18, size: 0.45 });

  const foldedGlider = makeParaglider(paper, { seed: 516, span: 5.2, chord: 2.1 });
  foldedGlider.userData.setOpen(0.08);
  foldedGlider.scale.setScalar(0.56);
  // Generous invisible tap proxy so clicking the paraglider inside the Temple arch is always effortless
  const gliderHit = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  gliderHit.position.set(0, 0.9, 0.4);
  foldedGlider.add(gliderHit);
  const foldedGliderH = ctx.mountOnDeck(deck, 'left', foldedGlider, { x: 0.25, y: 0.35, z: -2.75, yaw: 0.12, size: 0.36 });
  foldedGliderH.group.visible = false; // Appears & sets down on ground when Old Man transforms into King Rhoam!

  const deckLink = createLinkPuppet(paper, { seed: 520 });
  deckLink.userData.setPose('lookout', 0);
  const deckLinkH = ctx.mountOnDeck(deck, 'left', deckLink, { x: 1.85, y: 0, z: -3.1, yaw: -Math.PI * 0.34, size: 0.44 });

  // RIGHT PAGE: Mirrors Page 1's Hyrule forest with Hyrule Castle right in the MIDDLE of the right map!
  const valleyLayers = [
    ctx.mount(makeValleyTreeCluster(paper, { w: 6.0, h: 2.35, tone: '#497852', seed: 530 }), { x: 3.6, z: 6.2, yaw: -0.08, size: 0.5, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 2.2, h: 3.8, tone: '#38634c', seed: 531 }), { x: 1.8, z: 4.2, yaw: 0.18, size: 0.48, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 2.0, h: 3.4, tone: '#467355', seed: 532 }), { x: 9.8, z: 5.6, yaw: -0.14, size: 0.46, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 5.2, h: 2.0, tone: '#558458', seed: 533 }), { x: 11.2, z: 3.0, yaw: 0.12, size: 0.46, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 1.7, h: 2.8, tone: '#537e5d', seed: 534 }), { x: 3.0, z: -0.4, yaw: 0.1, size: 0.44, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 4.6, h: 1.7, tone: '#679364', seed: 535 }), { x: 11.0, z: -1.4, yaw: -0.1, size: 0.42, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 4.2, h: 1.45, tone: '#5c875a', seed: 536 }), { x: 6.8, z: 2.4, yaw: 0.04, size: 0.4, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 1.5, h: 2.4, tone: '#6d936d', seed: 537 }), { x: 3.2, z: -4.6, yaw: -0.15, size: 0.38, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 4.4, h: 1.4, tone: '#84a87a', seed: 538 }), { x: 10.4, z: -4.8, yaw: 0.06, size: 0.38, side: 'right' }),
  ];

  // Hyrule Castle centered cleanly in the middle of the right map (matching Page 1!)
  ctx.mount(makeHyruleHorizon(paper, { kind: 'castle', w: 6.4, h: 6.2, seed: 540 }), { x: 7.0, z: -2.0, yaw: -0.06, size: 0.68, side: 'right' });
  ctx.mount(makeHyruleHorizon(paper, { kind: 'deathMountain', w: 6.4, h: 5.6, seed: 541 }), { x: 11.6, z: -7.2, yaw: -0.08, size: 0.68, side: 'right' });

  ctx.mount(makeSunCard(paper, { height: 9.0, seed: 545 }), { x: 12.6, z: -7.9, size: 0.48, side: 'right' });
  const clouds = [
    { h: ctx.mount(makeCloudCard(paper, { w: 3.8, h: 1.4, stemH: 6.8, seed: 546 }), { x: 2.4, z: -7.0, size: 0.44, side: 'right' }), bx: 2.4, amp: 0.65, spd: 0.3, ph: 0 },
    { h: ctx.mount(makeCloudCard(paper, { w: 3.3, h: 1.25, stemH: 7.6, seed: 547 }), { x: 7.6, z: -7.6, size: 0.42, side: 'right' }), bx: 7.6, amp: 0.6, spd: 0.34, ph: 2.1 },
    { h: ctx.mount(makeCloudCard(paper, { w: 3.2, h: 1.2, stemH: 6.8, seed: 548 }), { x: -3.2, z: -7.5, size: 0.42, side: 'left' }), bx: -3.2, amp: 0.55, spd: 0.28, ph: 4.0 },
  ];

  // SOARING PARAGLIDER + LINK ASSEMBLY — flies backward/rightward straight toward Hyrule Castle at (7.0, -2.0)!
  const flightUnit = new THREE.Group();
  const openGlider = makeParaglider(paper, { seed: 550, span: 8.2, chord: 3.2 });
  openGlider.position.set(0, 2.92, 0);
  flightUnit.add(openGlider);

  const airLink = createLinkPuppet(paper, { seed: 555 });
  airLink.userData.setPose('glider', 0);
  airLink.position.set(0, 0.02, 0);
  flightUnit.add(airLink);

  flightUnit.position.set(0, 4.7, 0);
  flightUnit.visible = false;
  const flightHinge = ctx.mount(flightUnit, { x: 4.8, z: 2.4, yaw: Math.PI * 0.72, size: 0.62, side: 'right' });

  // phase: 0 = waiting at temple; 1 = King revealed & glider placed on ground; 2 = Link picks up & flies toward Hyrule Castle!
  let phase = 0;
  let kingRevealT = 0;
  let flightT = 0;
  let finishedNotified = false;

  function applyPhaseInstant(targetPhase) {
    phase = targetPhase;
    finishedNotified = false;
    if (phase === 0) {
      kingRevealT = 0;
      flightT = 0;
      oldMan.userData.hoodFlipPivot.rotation.x = 0;
      oldMan.userData.armPivot.rotation.x = 0;
      if (oldMan.userData.kingSpirit) {
        oldMan.userData.kingSpirit.visible = false;
        oldMan.userData.kingSpirit.scale.setScalar(0.85);
      }
      foldedGliderH.group.visible = false;
      foldedGliderH.group.position.set(-0.6, 1.5, -3.0);
      foldedGlider.userData.setOpen(0.08);
      deckLinkH.group.visible = true;
      deckLinkH.group.position.set(1.85, 0, -3.1);
      deckLinkH.group.rotation.y = -Math.PI * 0.34;
      deckLink.userData.setPose('lookout', 0);
      flightUnit.visible = false;
      flightUnit.scale.setScalar(1);
    } else if (phase === 2) {
      kingRevealT = 1.0;
      flightT = 1.0;
      oldMan.userData.hoodFlipPivot.rotation.x = -2.65;
      oldMan.userData.armPivot.rotation.x = -1.05;
      if (oldMan.userData.kingSpirit) {
        oldMan.userData.kingSpirit.visible = true;
        oldMan.userData.kingSpirit.scale.setScalar(1.0);
      }
      foldedGliderH.group.visible = false;
      deckLinkH.group.visible = false;
      flightUnit.visible = true;
      openGlider.userData.setOpen(1.0);
      flightHinge.group.position.set(6.2, 0, -0.6);
      flightHinge.group.rotation.y = Math.PI * 0.72;
      flightUnit.position.set(0, 5.2, 0);
      flightUnit.scale.setScalar(0.82);
      flightUnit.rotation.set(0.08, 0, -0.06);
      airLink.userData.setPose('glider', 0);
    }
  }

  if (startGliding) applyPhaseInstant(2);

  ctx.interactives.push({
    id: 'oldman_king',
    object: oldMan,
    onClick: (audio) => {
      if (phase === 0) {
        phase = 1;
        kingRevealT = 0.01;
        foldedGliderH.group.visible = true;
        if (audio) audio.playStoryBeat(523.25);
        return { key: 'replyKing', done: false };
      }
      if (audio) audio.playStoryBeat(523.25);
      return { key: 'replyKing', done: false };
    },
  });

  const triggerTakeoff = (audio) => {
    if (phase === 2) {
      return { key: 'replyFlight', done: true, ending: true };
    }
    if (phase < 1) {
      phase = 1;
      kingRevealT = 1.0;
      oldMan.userData.hoodFlipPivot.rotation.x = -2.65;
      if (oldMan.userData.kingSpirit) {
        oldMan.userData.kingSpirit.visible = true;
        oldMan.userData.kingSpirit.scale.setScalar(1.0);
      }
    }
    phase = 2;
    flightT = 0.01;
    finishedNotified = false;
    if (audio) audio.playGliderWind();
    return { key: 'replyFlight', done: true, ending: true };
  };

  ctx.interactives.push({ id: 'folded_glider', object: foldedGlider, onClick: triggerTakeoff });
  ctx.interactives.push({ id: 'deck_link', object: deckLink, onClick: triggerTakeoff });

  return {
    ...ctx,
    autoSteps: [
      { id: 'oldman_king', waitMs: 2500 },
      { id: 'folded_glider', waitMs: 4200 },
    ],
    resetSpread() { applyPhaseInstant(0); },
    get leftTex() { return tex.leftTex; },
    get rightTex() { return tex.rightTex; },
    rebuildTextures(lang) { tex = renderPages(lang); },
    replayFlight() { applyPhaseInstant(0); },
    setShowcaseGliding() { applyPhaseInstant(2); },
    mood: {
      key: '#ffe6b8', ki: 2.95, fill: '#f6e6c8', fi: 0.90, sky: '#faf1de', skyG: '#917f5a', si: 0.50,
      leak: '#a36b36', wrap: 0.28, trans: 0.34, transTint: '#ffc072', localIntensity: 0,
    },
    update(dt, t) {
      clouds.forEach((c) => {
        c.h.group.position.x = c.bx + Math.sin(t * c.spd + c.ph) * c.amp;
      });
      valleyLayers.forEach((vh, i) => { vh.sway = windSway(t, i * 2.5, i, { amp: 0.022 }); });

      // Phase 1: Old Man transforms into King Rhoam Spirit & places the folded paraglider cleanly on the ground!
      if (phase >= 1 && kingRevealT < 1) {
        kingRevealT = Math.min(1, kingRevealT + dt * 1.15);
        const k = smooth01(kingRevealT);
        oldMan.userData.hoodFlipPivot.rotation.x = -2.65 * k;
        oldMan.userData.armPivot.rotation.x = -1.12 * Math.sin(k * Math.PI * 0.85);
        if (oldMan.userData.kingSpirit) {
          oldMan.userData.kingSpirit.visible = k > 0.20;
          oldMan.userData.kingSpirit.scale.setScalar(0.82 + 0.20 * k);
        }
        if (phase === 1) {
          foldedGliderH.group.visible = k > 0.28;
          const placeK = smooth01((k - 0.28) / 0.72);
          // Smooth arc from King's hands down onto the stone floor between King and Link!
          foldedGliderH.group.position.set(
            lerp(-0.75, 0.28, placeK),
            lerp(1.55, 0.36, placeK) + Math.sin(placeK * Math.PI) * 0.42,
            -2.75
          );
        }
      }

      if (phase === 1 && foldedGliderH.group.visible) {
        foldedGlider.userData.setOpen(0.08 + Math.sin(t * 3.6) * 0.05);
      }

      // Phase 2: Link bends to pick up glider -> runs off terrace -> unfolds & flies toward Hyrule Castle in middle of right map!
      if (phase === 2) {
        if (flightT < 1) {
          flightT = Math.min(1, flightT + dt * 0.36); // ~2.8s cinematic flight
          if (flightT < 0.22) {
            // Link steps toward glider on the ground & picks it up
            const pickK = smooth01(flightT / 0.22);
            deckLinkH.group.visible = true;
            deckLinkH.group.position.x = lerp(1.85, 0.95, pickK);
            deckLink.userData.setPose('reachApple', pickK);
            foldedGliderH.group.visible = pickK < 0.75;
            flightUnit.visible = false;
          } else if (flightT < 0.38) {
            // Link runs rightward out of Temple arch to launch!
            const runK = smooth01((flightT - 0.22) / 0.16);
            deckLinkH.group.visible = true;
            deckLinkH.group.rotation.y = Math.PI * 0.52;
            deckLinkH.group.position.x = lerp(0.95, 3.85, runK);
            deckLink.userData.setPose('run', runK * 10);
            foldedGliderH.group.visible = false;
            flightUnit.visible = false;
          } else {
            // Unfold paraglider & soar backward/rightward straight toward Hyrule Castle in the middle of the right map!
            deckLinkH.group.visible = false;
            foldedGliderH.group.visible = false;
            flightUnit.visible = true;

            const airK = smooth01((flightT - 0.38) / 0.62);
            openGlider.userData.setOpen(smooth01((flightT - 0.38) / 0.24));
            // Trajectory arcs smoothly from plateau edge (1.8, 3.4, 3.2) deeper toward Hyrule Castle (6.3, 5.2, -0.7)!
            flightHinge.group.position.set(lerp(1.8, 6.3, airK), 0, lerp(3.2, -0.7, airK));
            flightHinge.group.rotation.y = lerp(Math.PI * 0.58, Math.PI * 0.76, airK);
            flightUnit.position.set(0, lerp(3.5, 5.25, airK) + Math.sin(airK * Math.PI) * 0.75, 0);
            flightUnit.scale.setScalar(lerp(1.0, 0.78, airK)); // Perspective recession toward distant castle!
            flightUnit.rotation.set(lerp(0.02, 0.10, airK), 0, lerp(-0.18, -0.05, airK));
            airLink.userData.setPose('glider', t * 2.5);
          }
        } else {
          // Gentle soaring glide hovering toward Hyrule Castle, then notify for smooth book close!
          deckLinkH.group.visible = false;
          foldedGliderH.group.visible = false;
          flightUnit.visible = true;
          openGlider.userData.setOpen(1.0);
          flightHinge.group.position.set(6.3 + Math.sin(t * 0.85) * 0.32, 0, -0.7 + Math.cos(t * 0.65) * 0.22);
          flightUnit.position.set(0, 5.25 + Math.sin(t * 1.4) * 0.18, 0);
          flightUnit.scale.setScalar(0.78);
          flightUnit.rotation.set(0.10 + Math.sin(t * 1.1) * 0.03, 0, -0.05 + Math.cos(t * 0.85) * 0.04);
          airLink.userData.setPose('glider', t * 2.4);

          if (!finishedNotified && !startGliding) {
            finishedNotified = true;
            if (onFlightFinished) onFlightFinished();
          }
        }
      }
    },
  };
}

export function createAllSpreads({ state, onMapUpdated, onFlightFinished = null, startGliding = false }) {
  return [
    (ctx) => buildSpread1({ ...ctx, state }),
    (ctx) => buildSpread2({ ...ctx, state }),
    (ctx) => buildSpread3({ ...ctx, state }),
    (ctx) => buildSpread4({ ...ctx, state, onMapUpdated }),
    (ctx) => buildSpread5({ ...ctx, state, startGliding, onFlightFinished }),
  ];
}
