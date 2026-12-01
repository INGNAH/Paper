// great-plateau-book/js/spreads.js
// Five narrative 3D papercraft spreads for "The Great Plateau" (《初始台地》):
// 01 Awaken -> 02 Campfire -> 03 Ambush -> 04 Snow Peak (with persistent Plateau Map) -> 05 Departure (First Flight)
// Every spread keeps its interactive story state strictly decoupled from bookPos!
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
  const r = rng(seed);
  const body = shape.cloud(r, { w, h, puffs: 4, n: 80 }).map(([x, y]) => [x, y + stemH]);
  // Connect flat base to a thin center paper stem down to y = 0
  const pts = [[-0.08, 0], [0.08, 0], [0.08, stemH], ...body.slice(1, -1), [-0.08, stemH]];
  return makeCard(pts, {
    paper, seed, pxPerUnit: 48, thickness: 0.055, edgeWidth: 0.04, back: 'mirror',
    paint: (P) => {
      P.fill('#f4ecd8');
      P.draw((g) => { g.fillStyle = '#c5b79a'; g.fillRect(-0.12, 0, 0.24, stemH + 0.08); });
      P.layer((g) => { g.beginPath(); g.ellipse(0, stemH + h * 0.55, w * 0.34, h * 0.32, 0, 0, Math.PI * 2); g.fill(); }, '#fff9ec', { lip: 0.85, depth: 0.55 });
    },
  });
}

/** Faceted irregular snow/mountain peak card (varied proportions, never uniform triangles!) */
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
// ===========================================================================
function buildSpread1({ paper, state }) {
  const ctx = createSpreadContext();

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#ede3cb',
    plateNum: 1,
    leftTitle: CHAPTERS[0][lang].pageLeft,
    rightTitle: CHAPTERS[0][lang].pageRight,
    drawArt: (g, w, h) => {
      // Morning sunlit highland grass slope (left) transitioning down into misty Hyrule valley (right)
      g.fillStyle = '#c4cfa0';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.52, 0); g.quadraticCurveTo(w * 0.58, h * 0.48, w * 0.46, h); g.lineTo(0, h); g.closePath(); g.fill();

      // Deeper green sunlit valley floor (right)
      g.fillStyle = '#a3b98a';
      g.beginPath(); g.moveTo(w * 0.49, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.44, h); g.quadraticCurveTo(w * 0.56, h * 0.48, w * 0.49, 0); g.fill();

      // Subtle golden dawn rays fanning across the valley
      const dawn = g.createRadialGradient(w * 0.78, h * 0.16, 20, w * 0.78, h * 0.16, 480);
      dawn.addColorStop(0, 'rgba(255, 240, 190, 0.52)');
      dawn.addColorStop(1, 'rgba(255, 240, 190, 0)');
      g.fillStyle = dawn; g.fillRect(0, 0, w, h);

      // Gentle contour ink lines showing elevation drop below cliff
      g.strokeStyle = 'rgba(78, 70, 48, 0.18)'; g.lineWidth = 1.6; g.setLineDash([7, 7]);
      g.beginPath(); g.ellipse(w * 0.72, h * 0.56, 220, 155, -0.15, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(w * 0.72, h * 0.56, 130, 92, -0.15, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    },
  });
  let tex = renderPages(state.lang);

  // LEFT PAGE: Shrine of Resurrection embedded in left-rear hillside + Irregular Layered Grass Cliff!
  const shrine = makeResurrectionShrine(paper, { seed: 105 });
  ctx.mount(shrine, { x: -8.6, z: -4.2, yaw: 0.24, size: 0.75, side: 'left' });

  // Hillside rocky shoulders flanking the shrine
  ctx.mount(makeRidgeCard(paper, { w: 5.8, h: 4.8, colors: ['#909e82', '#6a7c66', null], seed: 108, skew: -0.15 }), { x: -11.4, z: -6.4, size: 0.65, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 5.2, h: 3.6, colors: ['#9aa884', '#728369', null], seed: 109, skew: 0.12 }), { x: -3.2, z: -6.2, size: 0.6, side: 'left' });

  // Irregular layered grass cliff protruding toward the valley (NO boxy platform!)
  const cliff = makeLayeredGrassCliff(paper, { w: 10.6, d: 6.8, h: 2.65, seed: 112 });
  ctx.mount(cliff, { x: -6.0, z: 5.4, yaw: -0.06, size: 0.78, side: 'left' });

  // Link standing in 3/4 rear view on the cliff edge gazing across Temple of Time -> Hyrule Castle & Death Mountain!
  const link = createLinkPuppet(paper, { seed: 115 });
  const linkStart = { x: 1.5, z: -3.5 };
  const linkEdge = { x: 3.65, z: -2.55 };
  const linkHinge = ctx.mountOnDeck(cliff.userData.deck, 'left', link, {
    x: linkStart.x, y: 0, z: linkStart.z, yaw: Math.PI * 0.62, size: 0.42, // Rich 3/4 rear silhouette!
  });

  // Highland tree & bushes near the cave slope (varied heights, not a uniform grid)
  ctx.mount(makeBroadleafTree(paper, { w: 4.6, h: 5.4, seed: 118 }), { x: -11.6, z: 0.8, yaw: 0.2, size: 0.55, side: 'left' });
  ctx.mount(makeValleyConifer(paper, { w: 1.9, h: 3.6, tone: '#3b6850', seed: 119 }), { x: -2.2, z: -2.8, yaw: 0.25, size: 0.44, side: 'left' });
  ctx.mount(makeValleyTreeCluster(paper, { w: 4.4, h: 1.75, tone: '#678c59', seed: 120 }), { x: -10.8, z: 6.4, yaw: 0.14, size: 0.42, side: 'left' });

  // RIGHT PAGE: Deep Hyrule Vista — mixed diminishing valley foliage (broadleaf mounds + tapered conifers) -> landmarks!
  const valleyLayers = [
    ctx.mount(makeValleyTreeCluster(paper, { w: 6.4, h: 2.5, tone: '#4c7954', seed: 121 }), { x: 4.4, z: 5.8, yaw: -0.1, size: 0.5, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 2.2, h: 4.0, tone: '#39654e', seed: 122 }), { x: 2.2, z: 4.2, yaw: 0.2, size: 0.48, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 2.0, h: 3.5, tone: '#4a7656', seed: 123 }), { x: 8.6, z: 5.2, yaw: -0.15, size: 0.46, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 5.2, h: 2.0, tone: '#5e885d', seed: 124 }), { x: 10.6, z: 3.6, yaw: 0.14, size: 0.46, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 1.6, h: 2.8, tone: '#588261', seed: 125 }), { x: 5.2, z: 1.6, yaw: 0.1, size: 0.42, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 4.6, h: 1.65, tone: '#71986a', seed: 126 }), { x: 8.8, z: 0.2, yaw: -0.12, size: 0.42, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 1.3, h: 2.1, tone: '#709471', seed: 127 }), { x: 3.0, z: -0.8, yaw: -0.2, size: 0.38, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 3.8, h: 1.25, tone: '#85a67b', seed: 128 }), { x: 6.4, z: -2.8, yaw: 0.05, size: 0.38, side: 'right' }),
  ];

  // Sightline landmarks: Temple of Time mid-distance, Hyrule Castle center-far, Death Mountain right-far!
  ctx.mount(makeHyruleHorizon(paper, { kind: 'temple', w: 3.8, h: 4.0, seed: 130 }), { x: 3.0, z: -4.4, yaw: -0.12, size: 0.52, side: 'right' });
  ctx.mount(makeHyruleHorizon(paper, { kind: 'castle', w: 6.6, h: 6.4, seed: 131 }), { x: 6.6, z: -7.6, size: 0.68, side: 'right' });
  ctx.mount(makeHyruleHorizon(paper, { kind: 'deathMountain', w: 6.4, h: 5.6, seed: 132 }), { x: 11.4, z: -6.8, yaw: -0.1, size: 0.68, side: 'right' });

  // Dawn Sun tucked cleanly behind far-right skyline + drifting morning cloud
  ctx.mount(makeSunCard(paper, { height: 8.6, seed: 135 }), { x: 12.2, z: -7.8, size: 0.46, side: 'right' });
  const c1 = ctx.mount(makeCloudCard(paper, { w: 3.8, h: 1.4, stemH: 6.0, seed: 136 }), { x: 2.6, z: -7.0, size: 0.44, side: 'right' });

  // Independent story states (strictly separate from bookPos!)
  let linkRunT = 0; // 0 = start, animates to 1 when clicked
  let linkRunning = false;
  let shrineLitT = 0; // 0 = dim, animates 0 -> 1 lighting grooves sequentially
  let shrineTriggered = false;

  ctx.interactives.push({
    id: 'link_awaken',
    object: link,
    onClick: (audio) => {
      linkRunning = true;
      if (linkRunT >= 0.98) linkRunT = 0; // Allow clean replay!
      if (audio) audio.playStep('grass', 0);
      return { key: 'replyLink', done: true };
    },
  });

  ctx.interactives.push({
    id: 'shrine_resurrection',
    object: shrine,
    onClick: (audio) => {
      shrineTriggered = true;
      shrineLitT = 0.01;
      if (audio) audio.playSheikahChime(true);
      return { key: 'replyShrine', done: true };
    },
  });

  return {
    ...ctx,
    get leftTex() { return tex.leftTex; },
    get rightTex() { return tex.rightTex; },
    rebuildTextures(lang) { tex = renderPages(lang); },
    mood: {
      key: '#ffe5bd', ki: 2.9, fill: '#f6e6cc', fi: 0.88, sky: '#faf0dd', skyG: '#8f7d5d', si: 0.48,
      leak: '#9c6b3b', wrap: 0.30, trans: 0.30, transTint: '#ffbd76', localIntensity: 0,
    },
    update(dt, t) {
      // Gentle cloud drift & valley breeze
      c1.group.position.x = 2.8 + Math.sin(t * 0.35) * 0.45;
      valleyLayers.forEach((vh, i) => { vh.sway = windSway(t, i * 2, i, { amp: 0.018 }); });

      // Link's final steps to the cliff edge (independent of bookPos)
      if (linkRunning) {
        linkRunT = Math.min(1, linkRunT + dt * 0.82);
        const k = smooth01(linkRunT);
        linkHinge.group.position.x = lerp(linkStart.x, linkEdge.x, k);
        linkHinge.group.position.z = lerp(linkStart.z, linkEdge.z, k);
        if (linkRunT < 0.96) {
          link.userData.setPose('run', linkRunT * 18);
        } else {
          linkRunning = false;
          link.userData.setPose('lookout', 0);
        }
      } else {
        // Subtle living idle hint: Link gently shifts gazing toward the horizon
        link.userData.headPivot.rotation.y = Math.sin(t * 0.9) * 0.14;
      }

      // Sequential Sheikah blue grooves lighting up along the cave arch
      if (shrineTriggered) {
        shrineLitT = Math.min(1.6, shrineLitT + dt * 1.15);
        shrine.userData.runeMeshes.forEach((bar, i) => {
          const on = clamp((shrineLitT - i * 0.22) * 3.5, 0, 1);
          bar.material.emissiveIntensity = 0.15 + on * (1.85 + Math.sin(t * 3.2 + i) * 0.25);
          bar.material.color.set(on > 0.3 ? '#6ce4ff' : '#4f6270');
        });
      } else {
        // Soft breathing invitation pulse in the cave mouth
        shrine.userData.runeMeshes.forEach((bar, i) => {
          bar.material.emissiveIntensity = 0.18 + Math.sin(t * 2.0 + i * 0.8) * 0.12;
        });
      }
    },
  };
}

// ===========================================================================
// 02 CAMPFIRE · MYSTERIOUS OLD MAN (营火 · 神秘老人)
// ===========================================================================
function buildSpread2({ paper, state }) {
  const ctx = createSpreadContext();

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#ebe0c5',
    plateNum: 2,
    leftTitle: CHAPTERS[1][lang].pageLeft,
    rightTitle: CHAPTERS[1][lang].pageRight,
    drawArt: (g, w, h) => {
      // Warm sunlit meadow clearing
      g.fillStyle = '#c4c897';
      g.fillRect(0, 0, w, h);
      // Sheltered warm earth clearing around the campfire on left page
      const gr = g.createRadialGradient(w * 0.28, h * 0.56, 30, w * 0.28, h * 0.56, 260);
      gr.addColorStop(0, '#e0cca1'); gr.addColorStop(1, 'rgba(196,200,151,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // Dirt trail winding rightward past the spine toward distant Temple arch
      g.strokeStyle = '#dfd0a8'; g.lineWidth = 46; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * 0.32, h * 0.62); g.quadraticCurveTo(w * 0.58, h * 0.54, w * 0.82, h * 0.32); g.stroke();
    },
  });
  let tex = renderPages(state.lang);

  // LEFT PAGE: Sheltering Broadleaf Tree + Broken Stones + Old Man + Campfire + Baked Apple + Link within arm's reach!
  const bigTree = makeBroadleafTree(paper, { w: 7.4, h: 7.8, seed: 205 });
  const bigTreeH = ctx.mount(bigTree, { x: -9.4, z: -2.4, yaw: 0.16, size: 0.72, side: 'left' });

  // Broken sheltering rocks curving behind the Old Man
  const rock1 = makeRidgeCard(paper, { w: 4.8, h: 2.6, colors: ['#948c7a', '#6d6658', null], seed: 208, skew: -0.1 });
  ctx.mount(rock1, { x: -10.2, z: 2.6, yaw: 0.32, size: 0.5, side: 'left' });
  const rock2 = makeRidgeCard(paper, { w: 4.2, h: 2.2, colors: ['#8a8373', '#676154', null], seed: 209, skew: 0.15 });
  ctx.mount(rock2, { x: -5.4, z: -3.2, yaw: -0.12, size: 0.46, side: 'left' });

  // Old Man seated by the fire + wooden staff leaning against the sheltering stone!
  const oldMan = createOldManPuppet(paper, { seed: 215, seated: true });
  ctx.mount(oldMan, { x: -7.2, z: 1.8, yaw: 0.52, size: 0.45, side: 'left' });

  const staffCard = makeCard([[-0.09, 0], [0.09, 0], [0.11, 3.3], [-0.11, 3.3]], {
    paper, seed: 217, pxPerUnit: 64, thickness: 0.08, back: 'kraft',
    paint: (P) => { P.gradient('#785536', '#4f351f', 0.3); },
  });
  ctx.mount(staffCard, { x: -8.6, z: 1.5, yaw: 0.2, rest: 0.22, size: 0.36, side: 'left' });

  // Dual-flapping paper flame Campfire
  const fire = makeCampfireProp(paper, { scale: 1.05, seed: 220 });
  ctx.mount(fire, { x: -4.2, z: 2.4, size: 0.42, side: 'left' });

  // Baked Apple resting on flat stone right beside the fire (Link stands right next to it within arm's reach!)
  const appleProp = makeBakedAppleProp(paper, { seed: 225 });
  ctx.mount(appleProp, { x: -2.45, z: 2.95, size: 0.36, side: 'left' });

  // Link leaning slightly & looking down at the baked apple (3/4 frontal angle so face & reach read clearly!)
  const link = createLinkPuppet(paper, { seed: 230 });
  link.userData.setPose('reachApple', 0);
  ctx.mount(link, { x: -1.15, z: 2.75, yaw: -Math.PI * 0.28, size: 0.44, side: 'left' });

  // RIGHT PAGE: Grassy slope, framing trees, and a glimpse of the Temple of Time pointed arch through the branches!
  ctx.mount(makeValleyTreeCluster(paper, { w: 5.6, h: 2.4, tone: '#628a58', seed: 240 }), { x: 4.2, z: 4.8, yaw: -0.1, size: 0.48, side: 'right' });
  ctx.mount(makeBroadleafTree(paper, { w: 5.2, h: 6.2, seed: 242 }), { x: 10.6, z: 0.8, yaw: -0.22, size: 0.62, side: 'right' });
  ctx.mount(makeBroadleafTree(paper, { w: 4.6, h: 5.6, seed: 243 }), { x: 4.4, z: -2.6, yaw: 0.14, size: 0.56, side: 'right' });
  // Distant pointed arch of Temple of Time peeking cleanly through the right-rear tree gap!
  ctx.mount(makeHyruleHorizon(paper, { kind: 'temple', w: 4.4, h: 5.4, seed: 245 }), { x: 7.8, z: -6.2, yaw: -0.14, size: 0.6, side: 'right' });
  ctx.mount(makeRidgeCard(paper, { w: 6.4, h: 4.2, colors: ['#9eb08c', '#76896d', null], seed: 246 }), { x: 3.4, z: -7.2, size: 0.58, side: 'right' });
  ctx.mount(makeRidgeCard(paper, { w: 6.2, h: 4.5, colors: ['#95a888', '#6f826a', null], seed: 247 }), { x: 10.6, z: -6.8, size: 0.58, side: 'right' });

  // Independent story states
  let appleState = 0; // 0 = idle, >0 = reaching & holding, old man turns after a half-beat!
  let appleActive = false;
  let fireStoke = 0;

  ctx.interactives.push({
    id: 'baked_apple',
    object: appleProp,
    onClick: (audio) => {
      appleActive = true;
      appleState = 0.01;
      if (audio) audio.playStoryBeat(440);
      return { key: 'replyApple', done: true };
    },
  });

  ctx.interactives.push({
    id: 'campfire_p2',
    object: fire,
    onClick: (audio) => {
      fireStoke = 1.0;
      if (audio) audio.playFireCrackle();
      fire.userData.embers.forEach((em) => {
        em.life = 1.0;
        em.mesh.visible = true;
        em.mesh.position.set((Math.random() - 0.5) * 0.4, 0.7, (Math.random() - 0.5) * 0.4);
      });
      return { key: 'replyFire', done: true };
    },
  });

  return {
    ...ctx,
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

      // Two paper flames flutter past each other; stoking intensifies cross-flap & lifts embers!
      fireStoke = Math.max(0, fireStoke - dt * 0.65);
      const flSpd = 6.5 + fireStoke * 10;
      const amp = 0.08 + fireStoke * 0.24;
      fire.userData.flameA.rotation.z = Math.sin(t * flSpd) * amp;
      fire.userData.flameB.rotation.z = -Math.sin(t * flSpd + 0.9) * amp;
      fire.userData.flameA.scale.y = 1 + Math.sin(t * 11) * 0.06 + fireStoke * 0.28;
      fire.userData.flameB.scale.y = 1 + Math.cos(t * 13) * 0.06 + fireStoke * 0.24;
      engine.localLight.intensity = 18 + fireStoke * 16 + Math.sin(t * 9) * 2;

      fire.userData.embers.forEach((em) => {
        if (em.life > 0) {
          em.life = Math.max(0, em.life - dt * 0.75);
          em.mesh.position.x += em.vx * dt;
          em.mesh.position.y += em.vy * dt;
          em.mesh.position.z += em.vz * dt;
          em.mesh.scale.setScalar(clamp(em.life * 1.4, 0.01, 1));
          if (em.life <= 0.01) em.mesh.visible = false;
        }
      });

      // Natural diegetic hints when idle: apple wobbles gently; Old Man occasionally lifts his head
      if (!appleActive) {
        appleProp.userData.applePivot.rotation.z = Math.sin(t * 2.8) * 0.07;
        appleProp.userData.applePivot.position.y = 0.34;
        oldMan.userData.headPivot.rotation.x = Math.sin(t * 0.75) > 0.7 ? -0.12 : 0.02;
        oldMan.userData.headPivot.rotation.y = 0;
      } else {
        appleState = Math.min(3.0, appleState + dt * 1.15);
        // 0..0.7: Link reaches down & lifts apple
        const reach = smooth01(appleState / 0.7);
        link.userData.setPose('reachApple', reach < 0.95 ? reach : 1 - smooth01((appleState - 1.4) / 0.6) * 0.35);
        // Apple lifts smoothly with Link's hand once touched!
        const lift = smooth01((appleState - 0.55) / 0.45);
        appleProp.userData.applePivot.position.y = 0.34 + lift * 0.95;
        appleProp.userData.applePivot.position.x = lift * 0.48;
        // Old Man turns toward Link, pauses half a beat, then nods as he speaks!
        const turn = smooth01((appleState - 0.85) / 0.55);
        oldMan.userData.headPivot.rotation.y = turn * 0.46;
        oldMan.userData.headPivot.rotation.x = appleState > 1.8 ? Math.sin((appleState - 1.8) * 7) * 0.08 : -0.05 * turn;
      }
    },
  };
}

// ===========================================================================
// 03 AMBUSH · WOODLAND BOKOBLINS (遭遇 · 林间的波克布林)
// ===========================================================================
function buildSpread3({ paper, state }) {
  const ctx = createSpreadContext();

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#d7d5b5',
    plateNum: 3,
    leftTitle: CHAPTERS[2][lang].pageLeft,
    rightTitle: CHAPTERS[2][lang].pageRight,
    drawArt: (g, w, h) => {
      // Shaded woodland floor
      g.fillStyle = '#9cab83'; g.fillRect(0, 0, w, h);
      // Forest trail crossing right across the spine!
      g.strokeStyle = '#d8c79d'; g.lineWidth = 64; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * 0.08, h * 0.72); g.quadraticCurveTo(w * 0.48, h * 0.58, w * 0.86, h * 0.38); g.stroke();
      // Campfire dirt ring on right side
      g.fillStyle = '#cbb88f';
      g.beginPath(); g.ellipse(w * 0.72, h * 0.52, 165, 115, 0.12, 0, Math.PI * 2); g.fill();
    },
  });
  let tex = renderPages(state.lang);

  // LEFT PAGE: Crooked forest trees, low shrubs, and Link in low defensive stance (shield + sword) facing RIGHT!
  ctx.mount(makeCrookedWoodTree(paper, { w: 4.6, h: 6.4, lean: 0.65, seed: 301 }), { x: -10.8, z: -2.2, yaw: 0.15, size: 0.65, side: 'left' });
  ctx.mount(makeCrookedWoodTree(paper, { w: 4.2, h: 5.8, lean: -0.45, seed: 302 }), { x: -6.4, z: -5.4, yaw: -0.1, size: 0.6, side: 'left' });
  ctx.mount(makeValleyTreeCluster(paper, { w: 4.4, h: 1.75, tone: '#4c6d4a', seed: 303 }), { x: -9.8, z: 4.4, yaw: 0.12, size: 0.44, side: 'left' });

  const link = createLinkPuppet(paper, { seed: 310, withShield: true, withSword: true });
  link.userData.setPose('combat', 0);
  ctx.mount(link, { x: -3.2, z: 2.2, yaw: Math.PI * 0.28, size: 0.46, side: 'left' });

  // RIGHT PAGE: Wooden crates + 3 distinct Red Bokoblins with clear narrative roles (NOT lined up facing viewer!)
  const crateFront = makeWoodenCrate(paper, { size: 1.85, seed: 320 });
  ctx.mount(crateFront, { x: 4.8, z: 1.6, yaw: -0.22, size: 0.46, side: 'right' });
  const crateStack = makeWoodenCrate(paper, { size: 1.55, seed: 321 });
  ctx.mount(crateStack, { x: 7.4, z: -1.8, yaw: 0.18, size: 0.44, side: 'right' });

  // 1) Front Attacker Bokoblin swinging club toward Link!
  const bokoAttack = createBokoblinPuppet(paper, { seed: 330, role: 'attacker' });
  bokoAttack.userData.clubArmPivot.rotation.set(-1.35, 0, -0.35);
  const bokoAttackH = ctx.mount(bokoAttack, { x: 2.15, z: 2.25, yaw: -Math.PI * 0.44, size: 0.44, side: 'right' });

  // 2) Peeking Bokoblin leaning out from behind the crate
  const bokoPeek = createBokoblinPuppet(paper, { seed: 335, role: 'peek' });
  const bokoPeekH = ctx.mount(bokoPeek, { x: 6.1, z: 0.4, yaw: -Math.PI * 0.32, size: 0.42, side: 'right' });

  // 3) Lookout Bokoblin behind/above watching the trail
  const bokoLookout = createBokoblinPuppet(paper, { seed: 340, role: 'lookout' });
  const bokoLookoutH = ctx.mount(bokoLookout, { x: 8.8, z: -2.4, yaw: -0.45, size: 0.42, side: 'right' });

  // Crooked trees framing right edge
  ctx.mount(makeCrookedWoodTree(paper, { w: 4.4, h: 6.2, lean: -0.55, seed: 345 }), { x: 11.2, z: 1.6, yaw: -0.18, size: 0.62, side: 'right' });
  ctx.mount(makeValleyTreeCluster(paper, { w: 4.2, h: 1.65, tone: '#496846', seed: 346 }), { x: 9.8, z: 5.2, yaw: -0.12, size: 0.42, side: 'right' });

  // ---- VISUAL PREVIEW OF NEXT PAGE: Distant Snow Peak + Orange Shrine hidden behind parting branches! ----
  const previewSnow = makeRidgeCard(paper, { w: 6.8, h: 5.8, colors: ['#cfe2e9', '#88adc0', '#f6fafb'], seed: 350, skew: 0.08 });
  ctx.mount(previewSnow, { x: 5.6, z: -7.6, size: 0.62, side: 'right' });

  // Tiny orange shrine glow perched on the distant snowy slope!
  const miniBeacon = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.05, 5),
    paperMaterial({ color: '#ff8a2a', emissive: '#ff7014', emissiveIntensity: 1.6 })
  );
  miniBeacon.position.set(0, 1.8, 0.25);
  previewSnow.add(miniBeacon);

  // Two organic leafy bough curtains standing in front of the snow peak — they part outward after Link parries!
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

  // Independent story states
  let lookoutWave = 0;
  let clashT = 0;
  let clashActive = false;
  let branchesParted = false;

  ctx.interactives.push({
    id: 'boko_lookout',
    object: bokoLookout,
    onClick: (audio) => {
      lookoutWave = 1.6;
      if (audio) audio.playFlap(0.45, true, 0.25);
      return { key: 'replyLookout', done: false };
    },
  });

  const triggerClash = (audio) => {
    clashActive = true;
    clashT = 0.01;
    branchesParted = true;
    if (audio) audio.playShieldParry();
    return { key: 'replyClash', done: true };
  };
  ctx.interactives.push({ id: 'link_combat', object: link, onClick: triggerClash });
  ctx.interactives.push({ id: 'boko_attacker', object: bokoAttack, onClick: triggerClash });

  return {
    ...ctx,
    get leftTex() { return tex.leftTex; },
    get rightTex() { return tex.rightTex; },
    rebuildTextures(lang) { tex = renderPages(lang); },
    mood: {
      key: '#f4e0bc', ki: 2.35, fill: '#d8dec9', fi: 0.80, sky: '#dce6dc', skyG: '#596348', si: 0.45,
      leak: '#5d6b47', wrap: 0.34, trans: 0.25, transTint: '#e8c488', localIntensity: 0,
    },
    update(dt, t) {
      // Lookout reaction
      if (lookoutWave > 0) {
        lookoutWave = Math.max(0, lookoutWave - dt);
        bokoLookout.userData.headPivot.rotation.y = Math.sin(t * 14) * 0.45;
        bokoLookout.userData.leftArmPivot.rotation.z = -2.4 + Math.sin(t * 18) * 0.45;
        bokoLookout.userData.clubArmPivot.rotation.z = 2.4 - Math.sin(t * 18) * 0.45;
      } else {
        bokoLookout.userData.headPivot.rotation.y = Math.sin(t * 1.1) * 0.25;
        bokoLookout.userData.leftArmPivot.rotation.z = 0;
        bokoLookout.userData.clubArmPivot.rotation.z = 0;
      }

      // Peeking Bokoblin subtly bobs behind crate
      bokoPeekH.group.position.x = 6.1 + Math.sin(t * 1.8) * 0.18;

      // Parry clash animation: club swings down -> Link's wooden shield snaps up -> attacker bounces behind crate -> branches open!
      if (clashActive) {
        clashT = Math.min(2.2, clashT + dt * 1.45);
        if (clashT < 0.45) {
          const k = smooth01(clashT / 0.45);
          bokoAttack.userData.clubArmPivot.rotation.x = lerp(-1.35, -0.15, k);
          link.userData.setPose('combat', k);
        } else {
          const bounce = smooth01((clashT - 0.45) / 0.65);
          link.userData.setPose('combat', Math.max(0.25, 1 - bounce * 0.65));
          bokoAttackH.group.position.x = lerp(2.15, 5.4, bounce);
          bokoAttackH.group.position.z = lerp(2.25, 0.2, bounce);
          bokoAttack.userData.bodyRoot.rotation.z = -bounce * 0.28;
          bokoAttack.userData.clubArmPivot.rotation.x = -1.6;
        }
      }

      // Smoothly swing foliage branches aside once parried to reveal Mount Hylia & orange shrine preview!
      const partTarget = branchesParted ? 1 : 0;
      boughL.group.rotation.y = lerp(boughL.group.rotation.y, -partTarget * 1.18, dt * 4.5);
      boughR.group.rotation.y = lerp(boughR.group.rotation.y, partTarget * 1.18, dt * 4.5);
    },
  };
}

// ===========================================================================
// 04 SNOW PEAK · FINAL TRIAL SHRINE (雪山 · 最后一座神庙)
// ===========================================================================
function buildSpread4({ paper, state, onMapUpdated }) {
  const ctx = createSpreadContext();
  const r = rng(404);

  const renderPages = (lang) => buildSpreadPageTextures(paper, {
    baseColor: '#e4ecef',
    plateNum: 4,
    leftTitle: CHAPTERS[3][lang].pageLeft,
    rightTitle: CHAPTERS[3][lang].pageRight,
    plateauMap: { fourthCleared: state.fourthShrineCleared, lang },
    drawArt: (g, w, h) => {
      // Clean pale snow slopes
      g.fillStyle = '#d3e1e8'; g.fillRect(0, 0, w, h * 0.42);
      // Lower sunken icy glacier channel meandering across the middle-right (Link crouches cleanly on the dry snow bank!)
      g.fillStyle = '#9ec2d4';
      g.beginPath();
      g.moveTo(w * 0.42, 0);
      g.bezierCurveTo(w * 0.62, h * 0.34, w * 0.46, h * 0.68, w * 0.66, h);
      g.lineTo(w * 0.46, h);
      g.bezierCurveTo(w * 0.30, h * 0.66, w * 0.46, h * 0.34, w * 0.28, 0);
      g.closePath(); g.fill();

      // Subtle pale glacial ice cracks
      g.strokeStyle = 'rgba(248,253,255,0.8)'; g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(w * 0.44, h * 0.34); g.lineTo(w * 0.50, h * 0.46); g.lineTo(w * 0.46, h * 0.58);
      g.moveTo(w * 0.52, h * 0.68); g.lineTo(w * 0.58, h * 0.80);
      g.stroke();
    },
  });
  let tex = renderPages(state.lang);

  // Towering clean snow ridges framing the glacier valley (varied heights, cool lilac-blue shadow facets)
  const snowCols = ['#d5e5ec', '#94b3c7', '#f7fafb'];
  ctx.mount(makeRidgeCard(paper, { w: 7.4, h: 7.8, colors: snowCols, seed: 405, skew: -0.14 }), { x: -9.8, z: -6.8, size: 0.74, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 6.8, h: 8.6, colors: snowCols, seed: 406, skew: 0.10 }), { x: -3.8, z: -7.4, size: 0.78, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 7.2, h: 8.2, colors: snowCols, seed: 407, skew: -0.08 }), { x: 4.4, z: -7.2, size: 0.76, side: 'right' });
  ctx.mount(makeRidgeCard(paper, { w: 7.0, h: 7.2, colors: snowCols, seed: 408, skew: 0.16 }), { x: 10.4, z: -6.5, size: 0.72, side: 'right' });

  // Wind-swept snowline pines (kept CLEAR of the bottom-left Plateau Map inset!)
  ctx.mount(makeWindSweptPine(paper, { w: 3.0, h: 5.0, seed: 412 }), { x: -10.8, z: -2.0, yaw: 0.14, size: 0.52, side: 'left' });
  ctx.mount(makeWindSweptPine(paper, { w: 2.8, h: 4.6, seed: 413 }), { x: 10.6, z: 3.4, yaw: -0.2, size: 0.5, side: 'right' });
  ctx.mount(makeWindSweptPine(paper, { w: 2.6, h: 4.2, seed: 414 }), { x: 11.2, z: -1.4, yaw: -0.1, size: 0.48, side: 'right' });

  // Sheltering snowbank drift behind Link (wind-lee on the snow shore, well above bottom-left map area!)
  const snowBank = makeRidgeCard(paper, { w: 5.4, h: 2.35, colors: ['#eaf1f4', '#b9cedb', '#ffffff'], seed: 416 });
  ctx.mount(snowBank, { x: -6.2, z: -2.6, yaw: 0.18, size: 0.48, side: 'left' });

  // Link crouching in the lee of the snowbank: boots planted in snow, hunched, hands clasped rubbing close to the fire!
  const link = createLinkPuppet(paper, { seed: 420 });
  link.userData.setPose('crouchWarm', 0);
  ctx.mount(link, { x: -4.25, z: -0.25, yaw: Math.PI * 0.42, size: 0.44, side: 'left' });

  // Warm snowbank campfire RIGHT in front of Link's clasped hands (distance ~1.65 units -> lights fingers, nose & cheek!)
  const fire = makeCampfireProp(paper, { scale: 0.96, seed: 425 });
  ctx.mount(fire, { x: -2.35, z: 0.05, size: 0.42, side: 'left' });

  // RIGHT PAGE: Mount Hylia Final Trial Shrine perched on snowy slope!
  const shrine = makeTrialShrine(paper, { seed: 430 });
  shrine.userData.setCleared(state.fourthShrineCleared);
  ctx.mount(shrine, { x: 6.4, z: -1.6, yaw: -0.24, size: 0.62, side: 'right' });

  // Gentle falling paper snow flakes in ambient layer
  const flakes = [];
  const flakeMat = paperMaterial({ color: '#ffffff', emissive: '#e0f0ff', emissiveIntensity: 0.25 });
  const flakeGeo = new THREE.OctahedronGeometry(0.10, 0);
  for (let i = 0; i < 65; i++) {
    const fl = new THREE.Mesh(flakeGeo, flakeMat);
    fl.position.set((r() - 0.5) * 25, 0.5 + r() * 10, (r() - 0.5) * 16);
    ctx.ambientGroup.add(fl);
    flakes.push({ mesh: fl, spd: 1.1 + r() * 1.3, ph: r() * Math.PI * 2 });
  }

  let fireStoke = 0;
  let flapTimer = 0; // Briefly opens inner trial silhouette flap when shrine is tapped

  ctx.interactives.push({
    id: 'snow_fire',
    object: fire,
    onClick: (audio) => {
      fireStoke = 1.0;
      if (audio) audio.playFireCrackle();
      fire.userData.embers.forEach((em) => {
        em.life = 1.0; em.mesh.visible = true;
        em.mesh.position.set((Math.random() - 0.5) * 0.35, 0.6, (Math.random() - 0.5) * 0.35);
      });
      return { key: 'replyFire', done: true };
    },
  });

  ctx.interactives.push({
    id: 'final_shrine',
    object: shrine,
    onClick: (audio) => {
      const wasCleared = state.fourthShrineCleared;
      state.fourthShrineCleared = true;
      shrine.userData.setCleared(true);
      flapTimer = 2.6;
      if (audio) audio.playSheikahChime(true);
      // Rebuild Page 4 textures so the bottom-left Plateau Map (and Page 3->4 back!) immediately turns 4th dot blue!
      tex = renderPages(state.lang);
      if (onMapUpdated) onMapUpdated();
      return { key: wasCleared ? 'replyShrineDone' : 'replyShrine', done: true };
    },
  });

  return {
    ...ctx,
    get leftTex() { return tex.leftTex; },
    get rightTex() { return tex.rightTex; },
    rebuildTextures(lang) { tex = renderPages(lang); },
    mood: {
      key: '#dfeffc', ki: 2.3, fill: '#cee2f2', fi: 0.88, sky: '#cde2f5', skyG: '#738ca6', si: 0.54,
      leak: '#7390bd', wrap: 0.34, trans: 0.20, transTint: '#cce4ff',
      localColor: '#ff902e', localIntensity: 24, localPos: [-2.35, 1.85, 0.05],
    },
    update(dt, t, engine) {
      fireStoke = Math.max(0, fireStoke - dt * 0.45);
      const rubRate = 6.5 + fireStoke * 7;
      link.userData.setPose('crouchWarm', t * rubRate);
      // When stoking, Link leans slightly closer and right hand reaches slightly forward with kindling
      if (fireStoke > 0.25) {
        link.userData.rightArm.shoulder.rotation.x = -1.42;
      }

      fire.userData.flameA.rotation.z = Math.sin(t * 9) * (0.08 + fireStoke * 0.2);
      fire.userData.flameB.rotation.z = -Math.cos(t * 11) * (0.08 + fireStoke * 0.2);
      fire.userData.flameA.scale.y = 1 + fireStoke * 0.42 + Math.sin(t * 12) * 0.07;
      fire.userData.flameB.scale.y = 1 + fireStoke * 0.36 + Math.cos(t * 14) * 0.07;
      // Local campfire glow washes over Link's hands, nose and cheek without flooding the snow mountain!
      engine.localLight.intensity = 22 + fireStoke * 28 + Math.sin(t * 10) * 2.5;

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

      // Shrine inner trial silhouette flap opens gracefully for ~2.6s then folds back in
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
// 05 DEPARTURE · FIRST FLIGHT (启程 · 第一次滑翔) — Benchmark Hero Composition!
// ===========================================================================
function buildSpread5({ paper, state, startGliding = false }) {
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
      // Right: sweeping golden-lit Hyrule valley below the plateau rim!
      g.fillStyle = '#9bb683';
      g.beginPath(); g.moveTo(w * 0.49, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.46, h); g.quadraticCurveTo(w * 0.54, h * 0.5, w * 0.49, 0); g.fill();

      // Warm golden sun wash on distant horizon
      const sunWash = g.createRadialGradient(w * 0.80, h * 0.22, 20, w * 0.80, h * 0.22, 460);
      sunWash.addColorStop(0, 'rgba(255, 238, 178, 0.58)');
      sunWash.addColorStop(1, 'rgba(255, 238, 178, 0)');
      g.fillStyle = sunWash; g.fillRect(0, 0, w, h);

      // Subtle dashed flight trajectory leading from Temple rim toward distant Hyrule Castle
      g.strokeStyle = 'rgba(182, 82, 50, 0.48)'; g.lineWidth = 3.5; g.setLineDash([10, 8]);
      g.beginPath(); g.moveTo(w * 0.42, h * 0.44); g.quadraticCurveTo(w * 0.65, h * 0.36, w * 0.86, h * 0.26); g.stroke();
      g.setLineDash([]);
    },
  });
  let tex = renderPages(state.lang);

  // ---- LEFT PAGE: Monumental Temple of Time (Front/Back Pointed Arches, Foldable Side Walls, Broken Rafters!) ----
  const temple = makeTempleOfTime(paper, { seed: 502 });
  temple.scale.setScalar(1.06);
  ctx.mount(temple, { x: -6.6, z: 3.8, yaw: 0.14, size: 0.88, side: 'left' });

  // Architectural ruin columns, sheltering tree & lush foreground foliage anchoring Left Page
  ctx.mount(makeBroadleafTree(paper, { w: 5.2, h: 6.2, seed: 506 }), { x: -12.0, z: -1.8, yaw: 0.2, size: 0.6, side: 'left' });
  ctx.mount(makeRuinPillar(paper, { w: 1.15, h: 3.3, seed: 507 }), { x: -11.4, z: 4.8, yaw: 0.22, size: 0.46, side: 'left' });
  ctx.mount(makeRuinPillar(paper, { w: 0.95, h: 2.1, seed: 508 }), { x: -2.2, z: 6.2, yaw: -0.18, size: 0.42, side: 'left' });
  ctx.mount(makeValleyTreeCluster(paper, { w: 5.0, h: 1.9, tone: '#588254', seed: 509 }), { x: -10.4, z: 6.6, yaw: 0.12, size: 0.44, side: 'left' });
  ctx.mount(makeValleyConifer(paper, { w: 1.8, h: 3.4, tone: '#436e54', seed: 510 }), { x: -1.8, z: -4.2, yaw: 0.15, size: 0.46, side: 'left' });
  ctx.mount(makeRidgeCard(paper, { w: 6.6, h: 4.8, colors: ['#a6b296', '#7b8a74', null], seed: 511 }), { x: -6.0, z: -7.0, size: 0.6, side: 'left' });

  // Inside Temple of Time Deck: Old Man (3/4 frontal angle so hood & King Rhoam spirit read unmistakably!)
  const deck = temple.userData.deck;
  const oldMan = createOldManPuppet(paper, { seed: 512, seated: false, revealableKing: true });
  ctx.mountOnDeck(deck, 'left', oldMan, { x: -1.35, y: 0, z: -3.2, yaw: Math.PI * 0.16, size: 0.45 });

  // Folded Paraglider resting between Old Man and Link (edge flutters softly in wind as diegetic cue!)
  const foldedGlider = makeParaglider(paper, { seed: 516, span: 5.4, chord: 2.2 });
  foldedGlider.userData.setOpen(0.08);
  foldedGlider.scale.setScalar(0.56);
  const foldedGliderH = ctx.mountOnDeck(deck, 'left', foldedGlider, { x: 0.25, y: 0.25, z: -3.0, yaw: 0.12, size: 0.36 });

  // SINGLE Link Puppet on the deck — transitions cleanly through arch pillar cover into soaring flight (NEVER 2 Links!)
  const deckLink = createLinkPuppet(paper, { seed: 520 });
  deckLink.userData.setPose('lookout', 0);
  const deckLinkH = ctx.mountOnDeck(deck, 'left', deckLink, { x: 1.85, y: 0, z: -3.1, yaw: -Math.PI * 0.34, size: 0.44 });

  // ---- RIGHT PAGE: Rich Mixed Valley Forest Below + Echoed Hyrule Castle & Death Mountain Skyline! ----
  const valleyLayers = [
    ctx.mount(makeValleyTreeCluster(paper, { w: 6.4, h: 2.4, tone: '#497852', seed: 530 }), { x: 3.4, z: 6.4, yaw: -0.08, size: 0.5, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 2.2, h: 3.9, tone: '#38634c', seed: 531 }), { x: 1.8, z: 4.8, yaw: 0.18, size: 0.48, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 2.0, h: 3.4, tone: '#467355', seed: 532 }), { x: 8.6, z: 6.0, yaw: -0.14, size: 0.46, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 5.8, h: 2.1, tone: '#558458', seed: 533 }), { x: 10.6, z: 4.6, yaw: 0.12, size: 0.46, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 1.7, h: 2.8, tone: '#537e5d', seed: 534 }), { x: 4.6, z: 2.0, yaw: 0.1, size: 0.44, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 5.0, h: 1.75, tone: '#679364', seed: 535 }), { x: 9.2, z: 1.2, yaw: -0.1, size: 0.42, side: 'right' }),
    ctx.mount(makeValleyConifer(paper, { w: 1.35, h: 2.1, tone: '#6d936d', seed: 536 }), { x: 2.4, z: -0.8, yaw: -0.15, size: 0.38, side: 'right' }),
    ctx.mount(makeValleyTreeCluster(paper, { w: 4.2, h: 1.35, tone: '#84a87a', seed: 537 }), { x: 6.2, z: -2.6, yaw: 0.04, size: 0.38, side: 'right' }),
  ];

  // Echoing Page 1's iconic Hyrule Castle & Death Mountain skyline!
  ctx.mount(makeHyruleHorizon(paper, { kind: 'castle', w: 6.8, h: 6.6, seed: 540 }), { x: 5.6, z: -7.6, size: 0.7, side: 'right' });
  ctx.mount(makeHyruleHorizon(paper, { kind: 'deathMountain', w: 6.6, h: 5.8, seed: 541 }), { x: 11.2, z: -6.8, yaw: -0.08, size: 0.68, side: 'right' });

  // Golden sun tucked cleanly on far-right behind Death Mountain (NEVER intersecting paraglider!)
  ctx.mount(makeSunCard(paper, { height: 9.0, seed: 545 }), { x: 12.4, z: -7.8, size: 0.48, side: 'right' });
  const c1 = ctx.mount(makeCloudCard(paper, { w: 4.0, h: 1.5, stemH: 6.6, seed: 546 }), { x: 2.2, z: -6.6, size: 0.44, side: 'right' });

  // ---- SOARING PARAGLIDER + LINK ASSEMBLY (commanding midground over valley, clear air below boots!) ----
  const flightUnit = new THREE.Group();
  const openGlider = makeParaglider(paper, { seed: 550, span: 8.4, chord: 3.3 });
  openGlider.position.set(0, 2.92, 0);
  flightUnit.add(openGlider);

  const airLink = createLinkPuppet(paper, { seed: 555 });
  airLink.userData.setPose('glider', 0);
  airLink.position.set(0, 0.02, 0);
  flightUnit.add(airLink);

  // Positioned cleanly in midground-front over the valley trees, separated from distant castle & mountains!
  flightUnit.position.set(0, 4.75, 0);
  flightUnit.visible = false;
  const flightHinge = ctx.mount(flightUnit, { x: 4.8, z: 2.4, yaw: 0.26, size: 0.62, side: 'right' });

  // Independent story phase state (strictly decoupled from bookPos!)
  // phase: 0 = waiting at temple; 1 = King revealed & glider offered; 2 = handoff & soaring flight!
  let phase = 0;
  let kingRevealT = 0;
  let flightT = 0;

  function applyPhaseInstant(targetPhase) {
    phase = targetPhase;
    if (phase === 0) {
      kingRevealT = 0;
      flightT = 0;
      oldMan.userData.hoodFlipPivot.rotation.x = 0;
      oldMan.userData.armPivot.rotation.x = 0;
      if (oldMan.userData.kingSpirit) oldMan.userData.kingSpirit.visible = false;
      foldedGliderH.group.visible = true;
      foldedGliderH.group.position.set(0, 0.25, -3.0);
      foldedGlider.userData.setOpen(0.08);
      deckLinkH.group.visible = true;
      deckLinkH.group.position.set(1.75, 0, -3.1);
      deckLinkH.group.rotation.y = -Math.PI * 0.45;
      deckLink.userData.setPose('lookout', 0);
      flightUnit.visible = false;
    } else if (phase === 2) {
      // Instant showcase state for benchmark verification (?glide=1)
      kingRevealT = 1.0;
      flightT = 1.0;
      oldMan.userData.hoodFlipPivot.rotation.x = -2.65;
      oldMan.userData.armPivot.rotation.x = -1.05;
      if (oldMan.userData.kingSpirit) oldMan.userData.kingSpirit.visible = true;
      foldedGliderH.group.visible = false;
      deckLinkH.group.visible = false; // NEVER two Links on screen!
      flightUnit.visible = true;
      openGlider.userData.setOpen(1.0);
      flightHinge.group.position.set(4.8, 0, 2.4);
      flightUnit.position.set(0, 4.75, 0);
      flightUnit.rotation.set(0.05, 0, -0.08);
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
        if (audio) audio.playStoryBeat(523.25);
        return { key: 'replyKing', done: false };
      }
      if (audio) audio.playStoryBeat(523.25);
      return { key: 'replyKing', done: false };
    },
  });

  ctx.interactives.push({
    id: 'folded_glider',
    object: foldedGlider,
    onClick: (audio) => {
      if (phase === 2) {
        // Prevent jump-cut restart if user rapidly double-clicks during takeoff!
        return { key: 'replyFlight', done: true, ending: true };
      }
      if (phase < 1) {
        phase = 1;
        kingRevealT = 1.0;
        oldMan.userData.hoodFlipPivot.rotation.x = -2.65;
        if (oldMan.userData.kingSpirit) oldMan.userData.kingSpirit.visible = true;
      }
      phase = 2;
      flightT = 0.01;
      if (audio) audio.playGliderWind();
      return { key: 'replyFlight', done: true, ending: true };
    },
  });

  return {
    ...ctx,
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
      c1.group.position.x = 2.6 + Math.sin(t * 0.32) * 0.5;
      valleyLayers.forEach((vh, i) => { vh.sway = windSway(t, i * 2.5, i, { amp: 0.022 }); });

      // Natural diegetic cue: folded glider edge flutters gently in the mountain breeze
      if (phase < 2) {
        foldedGlider.userData.setOpen(0.08 + Math.sin(t * 3.4) * 0.05);
      }

      // Phase 1: Old Man's hood flips back revealing King Rhoam Spirit + offers glider forward
      if (phase >= 1 && kingRevealT < 1) {
        kingRevealT = Math.min(1, kingRevealT + dt * 1.4);
        const k = smooth01(kingRevealT);
        oldMan.userData.hoodFlipPivot.rotation.x = -2.65 * k;
        oldMan.userData.armPivot.rotation.x = -1.05 * k;
        if (oldMan.userData.kingSpirit) {
          oldMan.userData.kingSpirit.visible = k > 0.25;
          oldMan.userData.kingSpirit.scale.setScalar(0.85 + 0.15 * k);
        }
        if (phase === 1) {
          foldedGliderH.group.position.set(lerp(0, 0.55, k), lerp(0.25, 1.05, k), -3.0);
        }
      }

      // Phase 2: Seamless single-Link handoff behind Temple arch pillar -> Paraglider unfolds -> Soaring flight!
      if (phase === 2) {
        if (flightT < 1) {
          flightT = Math.min(1, flightT + dt * 0.52);
          if (flightT < 0.28) {
            // Link steps briskly rightward into the Temple right-arch pillar shadow (occluded handoff!)
            const runK = smooth01(flightT / 0.28);
            deckLinkH.group.visible = true;
            deckLinkH.group.rotation.y = Math.PI * 0.52;
            deckLinkH.group.position.x = lerp(1.75, 3.85, runK);
            deckLink.userData.setPose('run', runK * 10);
            foldedGliderH.group.visible = runK < 0.55;
            flightUnit.visible = false;
          } else {
            // Handoff complete behind pillar: hide deckLink, show soaring Link + unfolding one-piece canopy!
            deckLinkH.group.visible = false;
            foldedGliderH.group.visible = false;
            flightUnit.visible = true;

            const airK = smooth01((flightT - 0.28) / 0.72);
            // Paraglider canopy unfolds smoothly from center spine!
            openGlider.userData.setOpen(smooth01((flightT - 0.28) / 0.34));
            flightHinge.group.position.set(lerp(1.4, 4.8, airK), 0, lerp(3.0, 2.4, airK));
            flightUnit.position.set(0, lerp(3.6, 4.75, airK) + Math.sin(airK * Math.PI) * 0.65, 0);
            flightUnit.rotation.set(0.05, 0, lerp(-0.20, -0.08, airK));
            airLink.userData.setPose('glider', t * 2.5);
          }
        } else {
          // Graceful soaring hold over the plateau rim gazing toward distant Hyrule!
          deckLinkH.group.visible = false;
          foldedGliderH.group.visible = false;
          flightUnit.visible = true;
          openGlider.userData.setOpen(1.0);
          flightHinge.group.position.set(4.8 + Math.sin(t * 0.85) * 0.42, 0, 2.4 + Math.cos(t * 0.65) * 0.25);
          flightUnit.position.set(0, 4.75 + Math.sin(t * 1.4) * 0.20, 0);
          flightUnit.rotation.set(0.05 + Math.sin(t * 1.1) * 0.03, 0, -0.08 + Math.cos(t * 0.85) * 0.04);
          airLink.userData.setPose('glider', t * 2.4);
        }
      }
    },
  };
}

export function createAllSpreads({ state, onMapUpdated, startGliding = false }) {
  return [
    (ctx) => buildSpread1({ ...ctx, state }),
    (ctx) => buildSpread2({ ...ctx, state }),
    (ctx) => buildSpread3({ ...ctx, state }),
    (ctx) => buildSpread4({ ...ctx, state, onMapUpdated }),
    (ctx) => buildSpread5({ ...ctx, state, startGliding }),
  ];
}
