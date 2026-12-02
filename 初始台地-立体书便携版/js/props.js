// great-plateau-book/js/props.js
// Subject-specific 3D papercraft architecture, terrain, differentiated foliage,
// one-piece curved paraglider, and dynamic Great Plateau map inset.
import * as THREE from 'three';
import {
  makeCard,
  crossCard,
  platform,
  fanCard,
  paperMaterial,
} from 'papercraft/lib/paperkit-3d.js';
import {
  shape,
  rng,
  shade,
  mix,
  rgba,
  roughen,
  fillLeaf,
} from 'papercraft/lib/paperkit-2d.js';

const T = 0.075;

// ---------------------------------------------------------------------------
// 1. Hand-printed Folio Page Canvas Builder (with optional dynamic Plateau Map)
// ---------------------------------------------------------------------------
export function buildSpreadPageTextures(paper, {
  baseColor,
  plateNum,
  leftTitle,
  rightTitle,
  drawArt,
  plateauMap = null, // { fourthCleared: bool, lang: 'zh'|'en' }
}) {
  const W = 1280;
  const H = 868;
  const full = document.createElement('canvas');
  full.width = W;
  full.height = H;
  const ctx = full.getContext('2d');

  // Clean warm ivory / snow base (low mottle, crisp art)
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, W, H);

  drawArt(ctx, W, H);

  // Subtle fine-fibre cotton sheet multiply (gentle, never muddy dark blotches!)
  if (paper && paper.sheet) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.42;
    const pat = ctx.createPattern(paper.sheet, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // Optional Great Plateau dynamic map inset in the bottom-left quadrant of the LEFT page!
  // Visible on the turning page back after crossing midpoint (3->4) AND remains clearly visible
  // at bottom-left once Page 4 opens so the user watches the 4th orange shrine turn Sheikah blue.
  if (plateauMap) {
    drawPlateauMapInset(ctx, 56, H - 292, 310, 212, plateauMap);
  }

  // Refined antique atlas folio border
  ctx.strokeStyle = 'rgba(86,68,46,0.30)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.strokeStyle = 'rgba(86,68,46,0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  // Spine fold valley shading
  const sg = ctx.createLinearGradient(W / 2 - 52, 0, W / 2 + 52, 0);
  sg.addColorStop(0, 'rgba(56,38,20,0)');
  sg.addColorStop(0.45, 'rgba(56,38,20,0.16)');
  sg.addColorStop(0.5, 'rgba(42,26,12,0.30)');
  sg.addColorStop(0.55, 'rgba(56,38,20,0.16)');
  sg.addColorStop(1, 'rgba(56,38,20,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(W / 2 - 52, 0, 104, H);

  // Printed page footer titles (dynamically updated on ZH/EN switch!)
  ctx.fillStyle = 'rgba(72,56,38,0.74)';
  ctx.font = '600 15px Georgia, "Songti SC", serif';
  ctx.fillText(leftTitle, 48, H - 42);
  const plateStr = `PLATE  0${plateNum}`;
  ctx.fillText(plateStr, W - 48 - ctx.measureText(plateStr).width, H - 42);
  if (rightTitle) {
    ctx.fillText(rightTitle, W / 2 + 38, H - 42);
  }

  const makeHalf = (sx) => {
    const c = document.createElement('canvas');
    c.width = W / 2;
    c.height = H;
    c.getContext('2d').drawImage(full, sx, 0, W / 2, H, 0, 0, W / 2, H);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = paper?.map?.anisotropy || 4;
    tex.needsUpdate = true;
    return tex;
  };
  return { leftTex: makeHalf(0), rightTex: makeHalf(W / 2) };
}

function drawPlateauMapInset(ctx, x, y, w, h, { fourthCleared = false, lang = 'zh' }) {
  ctx.save();
  ctx.translate(x, y);

  // Parchment cartouche card background
  ctx.fillStyle = 'rgba(244, 236, 214, 0.94)';
  ctx.strokeStyle = '#756248';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 10);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(117, 98, 72, 0.42)';
  ctx.lineWidth = 1;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  // Title banner
  ctx.fillStyle = '#4e3f2d';
  ctx.font = '600 13px Georgia, "Songti SC", serif';
  const title = lang === 'zh' ? '初始台地 · 试炼图' : 'GREAT PLATEAU · TRIALS';
  ctx.fillText(title, 18, 28);

  const countStr = fourthCleared ? '4 / 4' : '3 / 4';
  ctx.fillStyle = fourthCleared ? '#1e88b8' : '#c96b24';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText(countStr, w - 50, 28);

  // Great Plateau stylized contour silhouette
  ctx.fillStyle = '#d8d5b8';
  ctx.strokeStyle = '#8b7b60';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(42, 168);
  ctx.quadraticCurveTo(32, 108, 78, 62);
  ctx.quadraticCurveTo(154, 42, 240, 62);
  ctx.quadraticCurveTo(286, 102, 268, 162);
  ctx.quadraticCurveTo(182, 190, 96, 184);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Snow mountain region (southwest quadrant of plateau)
  ctx.fillStyle = '#dce8ec';
  ctx.beginPath();
  ctx.moveTo(44, 156);
  ctx.quadraticCurveTo(56, 104, 126, 114);
  ctx.quadraticCurveTo(136, 164, 92, 178);
  ctx.closePath();
  ctx.fill();

  // Dashed pilgrimage route connecting the 4 shrines
  const shrines = [
    { px: 196, py: 76, blue: true, label: 'I' },       // Oman Au (Magnesis)
    { px: 232, py: 136, blue: true, label: 'II' },     // Ja Baij (Bombs)
    { px: 158, py: 152, blue: true, label: 'III' },    // Owa Daim (Stasis)
    { px: 88, py: 136, blue: fourthCleared, label: 'IV' }, // Keh Namut (Mount Hylia Cryonis)
  ];

  ctx.strokeStyle = 'rgba(104, 86, 62, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  shrines.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.px, s.py);
    else ctx.lineTo(s.px, s.py);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Temple of Time central diamond marker
  ctx.fillStyle = '#8d7452';
  ctx.beginPath();
  ctx.moveTo(156, 98); ctx.lineTo(164, 106); ctx.lineTo(156, 114); ctx.lineTo(148, 106); ctx.closePath();
  ctx.fill();

  // Draw the 4 Shrine beacons (3 Sheikah blue + 4th orange -> turns glowing Sheikah blue with Spirit Orb ring!)
  shrines.forEach((s, idx) => {
    const col = s.blue ? '#28b4e8' : '#e87822';
    const glow = s.blue ? 'rgba(40, 180, 232, 0.34)' : 'rgba(232, 120, 34, 0.38)';
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.px, s.py, idx === 3 ? 16 : 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(s.px, s.py, idx === 3 ? 8.5 : 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fff9eb';
    ctx.lineWidth = 2;
    ctx.stroke();

    // If 4th shrine is cleared, draw embedded Spirit Orb crest ring around it!
    if (idx === 3 && fourthCleared) {
      ctx.strokeStyle = '#28b4e8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(s.px, s.py, 13, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  // Legend line at bottom of inset
  ctx.fillStyle = '#5e4f3b';
  ctx.font = '500 11px Georgia, "Songti SC", serif';
  const legend = lang === 'zh'
    ? (fourthCleared ? '四枚试练通过证已集齐' : '雪山最后一座神庙尚待点亮')
    : (fourthCleared ? 'All 4 Spirit Orbs collected' : 'Final Mount Hylia trial awaits');
  ctx.fillText(legend, 18, h - 15);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. Irregular Layered Grass Cliff (Page 1 centerpiece — NO boxy platform!)
// ---------------------------------------------------------------------------
export function makeLayeredGrassCliff(paper, { w = 10.6, d = 6.8, h = 2.65, seed = 11 } = {}) {
  // Custom irregular rocky face with stepped underside air overhang + layered rock strata!
  const facePts = [
    [-w * 0.48, 0], [-w * 0.08, 0], [w * 0.06, h * 0.30], [w * 0.34, h * 0.42], // air gap under overhang!
    [w * 0.50, h * 0.82], [w * 0.52, h], [-w * 0.52, h], [-w * 0.50, h * 0.48],
  ];
  const deckPts = [
    [-w * 0.52, 0], [w * 0.52, 0], [w * 0.48, d * 0.45], [w * 0.36, d * 0.96],
    [w * 0.05, d], [-w * 0.32, d * 0.94], [-w * 0.50, d * 0.55],
  ];

  const cliff = platform({
    w, d, h, paper, seed, thickness: 0.085, edgeWidth: 0.055,
    facePts, deckPts,
    paints: {
      face: (P) => {
        P.gradient('#8f846f', '#6b6251', 0.3);
        // Layered rocky strata bands
        P.layer((g) => {
          g.beginPath(); g.moveTo(-w * 0.52, h * 0.72); g.lineTo(w * 0.50, h * 0.65); g.lineTo(w * 0.54, h * 1.02); g.lineTo(-w * 0.54, h * 1.02); g.closePath(); g.fill();
        }, '#9d927b', { lip: 0.85, depth: 0.8 });
        // Exposed rock cracks
        P.draw((g) => {
          g.strokeStyle = 'rgba(54,46,35,0.42)'; g.lineWidth = P.px * 2;
          g.beginPath(); g.moveTo(-2.2, h * 0.9); g.lineTo(-1.8, h * 0.42); g.lineTo(-2.1, 0.1);
          g.moveTo(1.2, h * 0.92); g.lineTo(0.8, h * 0.48); g.stroke();
        });
        // Overhanging irregular grassy turf lip along top edge!
        P.layer((g) => {
          g.beginPath();
          g.moveTo(-w * 0.54, h + 0.05); g.lineTo(w * 0.54, h + 0.05);
          g.lineTo(w * 0.52, h - 0.36); g.quadraticCurveTo(w * 0.18, h - 0.62, -w * 0.05, h - 0.38);
          g.quadraticCurveTo(-w * 0.3, h - 0.58, -w * 0.54, h - 0.34);
          g.closePath(); g.fill();
        }, '#90ad6e', { lip: 0.95, rim: 0.7, depth: 0.85 });
      },
      deck: (P) => {
        P.gradient('#a4bc7d', '#86a265', 0.4);
        // Dirt footpath leading from the cave mouth toward the dramatic right cliff nose
        P.layer((g) => {
          g.beginPath();
          g.moveTo(-w * 0.38, d * 0.82);
          g.quadraticCurveTo(-w * 0.05, d * 0.56, w * 0.32, d * 0.36);
          g.quadraticCurveTo(w * 0.38, d * 0.18, w * 0.20, d * 0.14);
          g.quadraticCurveTo(-w * 0.10, d * 0.38, -w * 0.46, d * 0.65);
          g.closePath(); g.fill();
        }, '#d9c89f', { lip: 0.45, shadow: 0.45, depth: 0.55 });
      },
      support: (P) => { P.fill('#726958'); },
    },
  });

  // Add stepped protruding rock slab layers in front & side so the cliff reads as cut stacked strata!
  const stratum1 = makeCard([
    [-w * 0.46, 0], [-w * 0.04, 0], [w * 0.04, h * 0.62], [-w * 0.24, h * 0.74], [-w * 0.48, h * 0.55],
  ], {
    paper, seed: seed + 12, pxPerUnit: 56, thickness: 0.08, edgeWidth: 0.05, back: 'kraft',
    paint: (P) => {
      P.gradient('#817662', '#615848', 0.35);
      P.layer((g) => {
        g.beginPath(); g.moveTo(-w * 0.48, h * 0.55); g.lineTo(-w * 0.24, h * 0.74); g.lineTo(w * 0.04, h * 0.62);
        g.lineTo(0, h * 0.46); g.lineTo(-w * 0.26, h * 0.54); g.lineTo(-w * 0.48, h * 0.38); g.closePath(); g.fill();
      }, '#7fa062', { lip: 0.9, depth: 0.7 });
    },
  });
  stratum1.position.set(0, 0, 0.34);
  cliff.add(stratum1);

  return cliff;
}

// ---------------------------------------------------------------------------
// 3. Shrine of Resurrection Cave Entrance (Page 1 — glowing Sheikah blue grooves!)
// ---------------------------------------------------------------------------
export function makeResurrectionShrine(paper, { seed = 21 } = {}) {
  const g = new THREE.Group();
  const r = rng(seed);

  const rockPts = roughen([
    [-3.9, 0], [3.9, 0], [3.5, 3.2], [2.1, 5.2], [-0.3, 5.8], [-2.5, 4.7], [-3.7, 2.5],
  ], r, { amp: 0.05, step: 0.35 });

  // Cut arch doorway hole
  const hole = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    hole.push([Math.cos(a) * 1.42, 0.08 + Math.sin(a) * 2.75]);
  }

  // Deep Sheikah chamber backdrop card tucked tightly behind front arch (no top gap!)
  const innerPts = rockPts.map(([x, y]) => [x * 0.90, y * 0.92]);
  const innerCard = makeCard(innerPts, {
    paper, seed: seed + 1, pxPerUnit: 48, thickness: 0.075, back: 'kraft',
    glowColor: '#48d6ff', glow: 1.25,
    paint: (P) => {
      P.gradient('#1b2e3c', '#0e1a24', 0.2);
      P.layer((ctx) => {
        ctx.beginPath(); ctx.ellipse(0, 1.45, 1.05, 1.65, 0, 0, Math.PI * 2); ctx.fill();
      }, '#2c6888', { lip: 0, shadow: 0, depth: 0.4 });
      P.glow((ctx) => {
        ctx.beginPath(); ctx.ellipse(0, 1.45, 0.85, 1.38, 0, 0, Math.PI * 2); ctx.fill();
      });
    },
  });
  innerCard.position.z = -0.52;
  g.add(innerCard);

  // Carved stone hillside entrance with real die-cut opening
  const frontCard = makeCard(rockPts, {
    paper, seed: seed + 2, pxPerUnit: 56, thickness: 0.11, edgeWidth: 0.06, holes: [hole], back: 'kraft',
    paint: (P) => {
      P.gradient('#8f8b7d', '#6b675b', 0.4);
      // Carved stone arch rim
      P.layer((ctx) => {
        ctx.beginPath();
        ctx.arc(0, 0.1, 1.82, 0, Math.PI, false);
        ctx.lineTo(-1.42, 0.1);
        ctx.arc(0, 0.1, 1.42, Math.PI, 0, true);
        ctx.closePath(); ctx.fill();
      }, '#737673', { lip: 0.85, depth: 0.75 });
      // Grassy hillside crest hugging the cave top
      P.layer((ctx) => {
        ctx.beginPath();
        ctx.moveTo(-3.6, 3.1); ctx.lineTo(-1.5, 5.2); ctx.lineTo(1.8, 5.0); ctx.lineTo(3.5, 3.0);
        ctx.lineTo(2.4, 3.6); ctx.lineTo(0.0, 4.1); ctx.lineTo(-2.4, 3.4);
        ctx.closePath(); ctx.fill();
      }, '#8ea86d', { lip: 0.9, rim: 0.65, depth: 0.85 });
    },
  });
  g.add(frontCard);

  // 4 sequential glowing Sheikah stone groove bars + luminous arch beacon (flashes clearly on Page 1!)
  const runeMeshes = [];
  const runeCoords = [
    [-1.72, 0.72, 0.18], [-1.52, 1.98, 0.42], [1.52, 1.98, -0.42], [1.72, 0.72, -0.18],
  ];
  runeCoords.forEach(([rx, ry, rz]) => {
    const mat = paperMaterial({
      color: '#6ce4ff',
      emissive: '#38d2ff',
      emissiveIntensity: 0.9,
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 0.08), mat);
    bar.position.set(rx, ry, 0.09);
    bar.rotation.z = rz;
    g.add(bar);
    runeMeshes.push(bar);
  });

  // Glowing Sheikah Eye keystone crest right above the cave arch for unmistakable flashing pulse!
  const keystoneMat = paperMaterial({
    color: '#7eeeff',
    emissive: '#3cd8ff',
    emissiveIntensity: 1.2,
  });
  const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), keystoneMat);
  keystone.scale.set(1.35, 0.85, 0.35);
  keystone.position.set(0, 3.12, 0.10);
  g.add(keystone);
  runeMeshes.push(keystone);

  // Soft cyan doorway pulse light ring inside arch
  const caveGlowMat = paperMaterial({
    color: '#46d8ff',
    emissive: '#2ec8ff',
    emissiveIntensity: 0.85,
  });
  const caveGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.75), caveGlowMat);
  caveGlow.position.set(0, 1.45, -0.42);
  g.add(caveGlow);

  g.userData = { runeMeshes, innerCard, caveGlow };
  return g;
}

// ---------------------------------------------------------------------------
// 4. COMPLETE TEMPLE OF TIME (Page 5 Left Centerpiece — Front/Back Arches, Foldable Walls, Broken Rafters!)
// ---------------------------------------------------------------------------
export function makeTempleOfTime(paper, { seed = 500 } = {}) {
  const g = new THREE.Group();
  const w = 8.4;
  const d = 6.2;
  const baseH = 2.0; // Elevated stone terrace platform for Link & Old Man
  const archH = 6.4;

  // 1) Elevated Stone Platform Terrace (parallel fold!)
  const terrace = platform({
    w: w + 1.0, d: d + 0.8, h: baseH, paper, seed: seed + 1, thickness: 0.09, edgeWidth: 0.055,
    paints: {
      face: (P) => {
        P.gradient('#c6bea8', '#a39a84', 0.35);
        P.marks('brick', { color: '#6b6352', alpha: 0.34, size: 0.22 });
        // Weathered cracks & mossy stones at foot
        P.draw((ctx) => {
          ctx.strokeStyle = 'rgba(64,57,46,0.48)'; ctx.lineWidth = P.px * 2.2;
          ctx.beginPath(); ctx.moveTo(-2.4, baseH); ctx.lineTo(-2.1, baseH * 0.45); ctx.lineTo(-2.35, 0.1);
          ctx.moveTo(2.8, baseH * 0.9); ctx.lineTo(2.4, baseH * 0.3); ctx.stroke();
        });
      },
      deck: (P) => {
        P.gradient('#d4ccb8', '#beb59e', 0.4);
        P.marks('panel', { color: '#8a816e', alpha: 0.32, size: 0.16 });
      },
      support: (P) => { P.fill('#9a927e'); },
    },
  });
  g.add(terrace);

  // Build gothic pointed arch wall outline + pointed arch hole
  const makeArchWall = (sOff, brokenTop = false) => {
    const hw = w / 2;
    const outer = brokenTop
      ? [[-hw, 0], [hw, 0], [hw, archH * 0.72], [hw * 0.78, archH * 0.84], [hw * 0.42, archH * 0.76], [0, archH], [-hw * 0.52, archH * 0.86], [-hw * 0.82, archH * 0.94], [-hw, archH * 0.76]]
      : [[-hw, 0], [hw, 0], [hw, archH * 0.78], [hw * 0.56, archH * 0.92], [0, archH * 1.04], [-hw * 0.56, archH * 0.92], [-hw, archH * 0.78]];

    // Pointed gothic opening hole (generous frame so Link, Old Man, and folded glider read clearly inside!)
    const hole = [
      [-2.25, 0.08], [2.25, 0.08], [2.25, 2.75], [1.95, 3.65], [1.15, 4.45],
      [0, 5.02], [-1.15, 4.45], [-1.95, 3.65], [-2.25, 2.75],
    ];

    return makeCard(outer, {
      paper, seed: seed + sOff, pxPerUnit: 56, thickness: 0.11, edgeWidth: 0.06, holes: [hole], back: 'kraft',
      paint: (P) => {
        P.gradient('#cfc7b2', '#ada48e', 0.38);
        P.marks('brick', { color: '#706857', alpha: 0.32, size: 0.13 });
        // Carved arch voussoir molding
        P.draw((ctx) => {
          ctx.strokeStyle = '#6f6654'; ctx.lineWidth = P.px * 2.5;
          ctx.beginPath();
          ctx.moveTo(-2.45, 0.1); ctx.lineTo(-2.45, 2.8); ctx.quadraticCurveTo(-2.15, 4.3, 0, 5.28);
          ctx.quadraticCurveTo(2.15, 4.3, 2.45, 2.8); ctx.lineTo(2.45, 0.1); ctx.stroke();
          // Weathering fissures
          ctx.strokeStyle = 'rgba(58,51,42,0.45)'; ctx.lineWidth = P.px * 2.0;
          ctx.beginPath(); ctx.moveTo(-3.4, 4.2); ctx.lineTo(-2.9, 3.4); ctx.lineTo(-3.2, 2.5);
          ctx.moveTo(3.3, 3.9); ctx.lineTo(2.85, 3.0); ctx.stroke();
        });
        // Clinging moss tufts on ruin shoulder
        P.layer((ctx) => {
          for (let i = 0; i < 5; i++) fillLeaf(ctx, -3.5 + i * 0.25, 4.2 + (i % 2) * 0.35, 0.55, -1.2 + i * 0.2, 0.32);
        }, '#648256', { lip: 0.8, depth: 0.65 });
      },
    });
  };

  // Mount Front Arch, Back Arch, Foldable Stone Side Walls & Broken Rafters onto the terrace deck!
  const deck = terrace.userData.deck;
  const frontArch = makeArchWall(10, true);
  frontArch.position.set(0, 0, -0.35);
  deck.add(frontArch);

  const backArch = makeArchWall(20, false);
  backArch.position.set(0, 0, -d + 0.55);
  deck.add(backArch);

  // Two foldable stone side walls hinged on the front arch outer edges!
  const sideWallLen = d - 0.9;
  const makeSideWall = (sideSign, sOff) => {
    const pts = [
      [0, 0], [sideWallLen * sideSign, 0], [sideWallLen * sideSign, archH * 0.76],
      [sideWallLen * 0.58 * sideSign, archH * 0.62], [sideWallLen * 0.28 * sideSign, archH * 0.78], [0, archH * 0.72],
    ];
    const ordered = sideSign > 0 ? pts : pts.slice().reverse();
    const card = makeCard(ordered, {
      paper, seed: seed + sOff, pxPerUnit: 52, thickness: 0.095, edgeWidth: 0.055, back: 'kraft',
      paint: (P) => {
        P.gradient('#c4bca6', '#9e9580', 0.35);
        P.marks('brick', { color: '#6b6352', alpha: 0.32, size: 0.14 });
        // Tall arched side lancet window printed in warm shadow
        P.layer((ctx) => {
          const cx = sideSign * sideWallLen * 0.52;
          ctx.beginPath(); ctx.roundRect(cx - 0.62, 1.35, 1.24, 2.55, 0.58); ctx.fill();
        }, '#5c5548', { lip: 0.75, depth: 0.7 });
      },
    });
    const pv = new THREE.Group();
    pv.position.set(sideSign * (w / 2 - 0.05), 0, -0.45);
    pv.add(card);
    deck.add(pv);
    return { pv, sideSign };
  };
  const leftSide = makeSideWall(-1, 30);
  const rightSide = makeSideWall(1, 35);

  // Broken timber roof rafters bridging front and back arches (dramatic silhouette!)
  const raftersGroup = new THREE.Group();
  raftersGroup.position.set(0, archH * 0.78, -d * 0.5);
  const beamPts = shape.rect(0.32, d - 0.6);
  for (const [bx, by, rotZ, lenScale] of [
    [-2.5, 0.2, 0.42, 0.95], [-1.2, 0.85, 0.38, 0.62], [1.4, 0.78, -0.4, 0.88], [2.6, 0.15, -0.42, 0.72],
  ]) {
    const beam = makeCard(beamPts, {
      paper, seed: seed + 40 + Math.round(bx * 10), pxPerUnit: 48, thickness: 0.08, back: 'kraft',
      paint: (P) => { P.gradient('#785b3f', '#523b26', 0.3); },
    });
    beam.rotation.x = Math.PI / 2;
    beam.rotation.y = rotZ * 0.18;
    beam.scale.y = lenScale;
    beam.position.set(bx, by, -d * 0.48 * lenScale);
    raftersGroup.add(beam);
  }
  deck.add(raftersGroup);

  // Coordinated fold-flat animation for platform + arches + hinged side walls!
  const baseFollow = terrace.userData.follow;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  g.userData.follow = (p) => {
    baseFollow(p);
    const kArch = sm(0.15, 0.88, p);
    const kSide = sm(0.22, 0.92, p);
    const flatArch = -Math.PI / 2 + 0.02;
    frontArch.rotation.x = flatArch * (1 - kArch);
    backArch.rotation.x = flatArch * (1 - kArch);
    leftSide.pv.rotation.y = -Math.PI + (Math.PI / 2) * kSide;
    rightSide.pv.rotation.y = Math.PI - (Math.PI / 2) * kSide;
    leftSide.pv.rotation.x = flatArch * (1 - kArch);
    rightSide.pv.rotation.x = flatArch * (1 - kArch);
    raftersGroup.visible = p > 0.58;
  };
  g.userData.follow(1);
  g.userData.deck = deck;
  g.userData.baseH = baseH;
  return g;
}

// ---------------------------------------------------------------------------
// 5. ONE-PIECE CURVED PARAGLIDER (Continuous arched contour, center spine fold, radial ribs & bar!)
// ---------------------------------------------------------------------------
export function makeParaglider(paper, { seed = 560, span = 7.4, chord = 3.1 } = {}) {
  const g = new THREE.Group();
  g.name = 'Paraglider';

  // Continuous half-wing silhouette starting right along the center spine x = 0!
  // Forms a sweeping curved bat/kite canopy when left & right halves meet cleanly along x = 0.
  const halfSpan = span / 2;
  const makeHalfWingOutline = (sideSign) => {
    const pts = [
      [0, chord * 0.52],                                 // Front nose at center spine
      [sideSign * halfSpan * 0.34, chord * 0.46],
      [sideSign * halfSpan * 0.68, chord * 0.30],
      [sideSign * halfSpan * 0.96, chord * 0.04],        // Swept wingtip
      [sideSign * halfSpan * 1.00, -chord * 0.24],
      [sideSign * halfSpan * 0.74, -chord * 0.32],       // Scalloped trailing edge
      [sideSign * halfSpan * 0.50, -chord * 0.44],
      [sideSign * halfSpan * 0.24, -chord * 0.36],
      [0, -chord * 0.48],                                // Rear tail along center spine
    ];
    return sideSign > 0 ? pts : pts.slice().reverse();
  };

  const paintWing = (sideSign) => (P) => {
    // Warm cream-linen canopy with rich terracotta-red trim & golden Hylian fan ribs
    P.gradient('#efe4c6', '#dccaa0', 0.25);
    // Warm terracotta leading-edge border band
    P.layer((ctx) => {
      ctx.beginPath();
      ctx.moveTo(0, chord * 0.54);
      ctx.lineTo(sideSign * halfSpan * 0.98, chord * 0.05);
      ctx.lineTo(sideSign * halfSpan * 0.88, -chord * 0.14);
      ctx.lineTo(0, chord * 0.24);
      ctx.closePath(); ctx.fill();
    }, '#b84c35', { lip: 0.85, depth: 0.65 });

    // Golden fan fold lines & structural ribs radiating from center spine
    P.draw((ctx) => {
      ctx.strokeStyle = 'rgba(136, 98, 48, 0.58)';
      ctx.lineWidth = P.px * 2.2;
      for (const [tx, ty] of [
        [sideSign * halfSpan * 0.32, -chord * 0.36],
        [sideSign * halfSpan * 0.62, -chord * 0.38],
        [sideSign * halfSpan * 0.92, -chord * 0.22],
      ]) {
        ctx.beginPath(); ctx.moveTo(0, chord * 0.46); ctx.lineTo(tx, ty); ctx.stroke();
      }
      // Subtle stitched trailing hem
      ctx.strokeStyle = 'rgba(166, 78, 46, 0.55)';
      ctx.lineWidth = P.px * 2.0;
      ctx.setLineDash([0.14, 0.1]);
      ctx.beginPath();
      ctx.moveTo(0, -chord * 0.36);
      ctx.quadraticCurveTo(sideSign * halfSpan * 0.5, -chord * 0.26, sideSign * halfSpan * 0.92, -chord * 0.18);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Stylized golden Hylian crest feather motif on each wing
    P.layer((ctx) => {
      fillLeaf(ctx, sideSign * halfSpan * 0.28, -0.02, 0.88, sideSign > 0 ? -0.22 : Math.PI + 0.22, 0.28);
    }, '#d8a648', { lip: 0.8, depth: 0.5 });
  };

  // Canopy pivot sits at y = 1.75 above the grip bar (which is at y = 0)
  const canopyCenter = new THREE.Group();
  canopyCenter.position.set(0, 1.75, 0);
  g.add(canopyCenter);

  // Wooden spine rod
  const spineRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, chord * 1.05, 8),
    paperMaterial({ color: '#6b492c' })
  );
  spineRod.rotation.x = Math.PI / 2;
  canopyCenter.add(spineRod);

  const makeWingHalf = (sideSign, sOff) => {
    const piv = new THREE.Group();
    const card = makeCard(makeHalfWingOutline(sideSign), {
      paper, seed: seed + sOff, pxPerUnit: 64, thickness: 0.06, edgeWidth: 0.04, back: 'mirror',
      folds: [sideSign > 0 ? 'left' : 'right'],
      paint: paintWing(sideSign),
    });
    // Lay wing card flat in XZ plane (facing +Y up, leading edge toward +Z or -Z)
    card.rotation.x = -Math.PI / 2;
    piv.add(card);
    canopyCenter.add(piv);
    return piv;
  };

  const leftWingPivot = makeWingHalf(-1, 1);
  const rightWingPivot = makeWingHalf(1, 2);

  // Horizontal wooden grip bar at y = 0 (Link's raised hands grasp THIS EXACT BAR!)
  const gripBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 2.25, 10),
    paperMaterial({ color: '#6e4c2e' })
  );
  gripBar.rotation.z = Math.PI / 2;
  gripBar.castShadow = true;
  g.add(gripBar);

  // 4 taut load-bearing suspension cords connecting arched wing ribs straight to the grip bar!
  const cordMat = paperMaterial({ color: '#4d3d2c' });
  const cordSpecs = [
    { top: [-2.15, 1.38, 0.25], bot: [-0.88, 0, 0] },
    { top: [-2.15, 1.38, -0.45], bot: [-0.88, 0, 0] },
    { top: [2.15, 1.38, 0.25], bot: [0.88, 0, 0] },
    { top: [2.15, 1.38, -0.45], bot: [0.88, 0, 0] },
  ];
  const cordsGroup = new THREE.Group();
  cordSpecs.forEach(({ top, bot }) => {
    const a = new THREE.Vector3(...top);
    const b = new THREE.Vector3(...bot);
    const dir = new THREE.Vector3().subVectors(a, b);
    const len = dir.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 5), cordMat);
    mesh.position.copy(b).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    cordsGroup.add(mesh);
  });
  g.add(cordsGroup);

  // Open/fold controller: k = 0 folded compactly along spine; k = 1 open with natural arched dihedral!
  function setOpen(k) {
    const ck = Math.max(0, Math.min(1, k));
    // Natural arch dihedral when open (~-14 deg droop), folded down (~-78 deg) when closed
    const wingAngle = -1.32 + ck * 1.08;
    leftWingPivot.rotation.z = -wingAngle;
    rightWingPivot.rotation.z = wingAngle;
    cordsGroup.visible = ck > 0.32;
    cordsGroup.scale.set(0.35 + ck * 0.65, 1, 1);
  }
  setOpen(1);

  g.userData = { leftWingPivot, rightWingPivot, canopyCenter, gripBar, setOpen };
  return g;
}

// ---------------------------------------------------------------------------
// 6. Differentiated Foliage (Broadleaf Sheltering Tree, Crooked Forest Tree, Wind-Swept Pine, Valley Clusters)
// ---------------------------------------------------------------------------

/** Broadleaf sheltering tree for Page 2 Campfire (layered lush green canopy over stout trunk). */
export function makeBroadleafTree(paper, { w = 6.2, h = 6.8, seed = 200 } = {}) {
  const r = rng(seed);
  const pts = shape.radial(r, {
    cx: 0, cy: h * 0.66, rx: w * 0.48, ry: h * 0.34, lobes: 9, depth: 0.14, wobble: 0.04,
    stalk: { w: w * 0.16, base: 0 },
  });
  return crossCard(pts, {
    paper, seed, pxPerUnit: 52, thickness: 0.08, edgeWidth: 0.055,
    paint: (P) => {
      P.gradient('#628a56', '#466a40', 0.4);
      // Warm gnarled trunk and spreading limbs
      P.layer((g) => {
        g.beginPath();
        g.moveTo(-0.55, 0); g.lineTo(0.55, 0); g.lineTo(0.38, h * 0.46);
        g.lineTo(1.55, h * 0.64); g.lineTo(1.32, h * 0.72); g.lineTo(0.18, h * 0.56);
        g.lineTo(-0.18, h * 0.56); g.lineTo(-1.45, h * 0.70); g.lineTo(-1.62, h * 0.60);
        g.lineTo(-0.38, h * 0.46); g.closePath(); g.fill();
      }, '#6e4e34', { lip: 0.85, depth: 0.8 });
      // Layered foliage puffs in 3 contrasting sunlit tones
      const puffs = [
        [-1.35, h * 0.62, 1.05, '#769f61'], [1.28, h * 0.60, 1.0, '#557c4b'],
        [0.0, h * 0.74, 1.25, '#86ae69'], [-0.65, h * 0.78, 0.92, '#99bc75'], [0.85, h * 0.75, 0.88, '#739c5f'],
      ];
      puffs.forEach(([px, py, pr, col]) => {
        P.layer((g) => { g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill(); }, col, { lip: 0.9, rim: 0.6, depth: 0.85 });
      });
    },
  });
}

/** Crooked woodland tree with gnarled roots for Page 3 Ambush. */
export function makeCrookedWoodTree(paper, { w = 4.4, h = 6.2, lean = 0.55, seed = 300 } = {}) {
  const pts = [
    [-0.95, 0], [0.95, 0], [0.46, 0.65], [0.40 + lean * 0.4, 2.4],
    [1.65 + lean, 3.6], [1.95 + lean, 4.9], [0.95 + lean, h], [-0.85 + lean, h * 0.96],
    [-1.85 + lean, 4.7], [-1.35 + lean * 0.5, 3.3], [-0.42 + lean * 0.2, 2.1], [-0.52, 0.55],
  ];
  return makeCard(pts, {
    paper, seed, pxPerUnit: 52, thickness: 0.085, edgeWidth: 0.055, back: 'mirror',
    paint: (P) => {
      P.gradient('#4c6b4b', '#334d36', 0.4);
      // Twisted trunk & splayed roots
      P.layer((g) => {
        g.beginPath();
        g.moveTo(-0.92, 0); g.lineTo(0.92, 0); g.lineTo(0.42, 0.75); g.lineTo(0.42 + lean * 0.5, 3.4);
        g.lineTo(-0.38 + lean * 0.5, 3.4); g.lineTo(-0.48, 0.68); g.closePath(); g.fill();
      }, '#5d442f', { lip: 0.8, depth: 0.75 });
      // Dense leaf clusters
      P.layer((g) => {
        g.beginPath(); g.ellipse(lean, 4.85, 1.75, 1.15, 0.1, 0, Math.PI * 2); g.fill();
      }, '#5e7f54', { lip: 0.9, rim: 0.6, depth: 0.85 });
    },
  });
}

/** Wind-swept snowline conifer for Page 4 Mount Hylia (snow drifted on one side). */
export function makeWindSweptPine(paper, { w = 3.0, h = 5.0, seed = 400 } = {}) {
  const pts = [
    [-0.26, 0], [0.26, 0], [0.28, 0.75],
    [1.48, 0.92], [0.75, 1.95], [1.22, 2.12], [0.58, 3.15], [0.86, 3.32],
    [0.24, h], // wind-bent tip leaning right!
    [-0.78, 3.42], [-0.45, 3.22], [-1.18, 2.25], [-0.62, 2.02], [-1.38, 1.05], [-0.28, 0.75],
  ];
  return crossCard(pts, {
    paper, seed, pxPerUnit: 52, thickness: 0.075, edgeWidth: 0.05,
    paint: (P) => {
      P.gradient('#496a74', '#314c57', 0.35);
      P.layer((g) => { g.fillRect(-0.26, 0, 0.52, 0.85); }, '#594230', { lip: 0.7, depth: 0.6 });
      // Crisp snow blankets sitting cleanly on top of each bough
      for (const [y0, y1, hw] of [[1.0, 1.85, 1.25], [2.15, 3.05, 0.98], [3.28, h, 0.65]]) {
        P.layer((g) => {
          g.beginPath();
          g.moveTo(0.18, y1); g.lineTo(hw, y0 + 0.25);
          g.quadraticCurveTo(0.05, y0 + 0.05, -hw * 0.85, y0 + 0.32);
          g.closePath(); g.fill();
        }, '#eef4f7', { lip: 0.95, rim: 0.55, depth: 0.75 });
      }
    },
  });
}

/** Diminishing valley tree cluster card (clean soft layered foliage, no harsh outline halos!). */
export function makeValleyTreeCluster(paper, { w = 5.4, h = 2.6, tone = '#5a835a', seed = 180 } = {}) {
  const r = rng(seed);
  const pts = shape.mound(r, { w, h, lobes: 7, depth: 0.22, n: 90 });
  return fanCard(pts, {
    paper, seed, pxPerUnit: 48, thickness: 0.07, edgeWidth: 0.032,
    rear: { scale: 1.12, shift: 0.14, dz: -0.45, tone: 0.86 },
    paint: (P) => {
      P.gradient(shade(tone, 0.1), shade(tone, -0.14), 0.35);
      for (let i = 0; i < 4; i++) {
        const cx = -w * 0.30 + i * (w * 0.21);
        const cy = h * (0.42 + (i % 2) * 0.16);
        const rad = h * (0.34 + (i % 2) * 0.07);
        P.layer((g) => { g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill(); },
          i % 2 === 0 ? shade(tone, 0.08) : mix(tone, '#b5bd74', 0.14),
          { lip: 0.45, rim: 0, shadow: 0.65, depth: 0.55 });
      }
    },
  });
}

/** Slender crossed valley conifer / cypress for rich silhouette mix alongside broadleaf mounds! */
export function makeValleyConifer(paper, { w = 1.9, h = 3.4, tone = '#3d6b52', seed = 190 } = {}) {
  const pts = [
    [-w * 0.1, 0], [w * 0.1, 0], [w * 0.11, h * 0.16],
    [w * 0.50, h * 0.22], [w * 0.26, h * 0.48], [w * 0.40, h * 0.52],
    [w * 0.18, h * 0.76], [w * 0.26, h * 0.79], [0, h],
    [-w * 0.26, h * 0.79], [-w * 0.18, h * 0.76], [-w * 0.40, h * 0.52],
    [-w * 0.26, h * 0.48], [-w * 0.50, h * 0.22], [-w * 0.11, h * 0.16],
  ];
  return crossCard(pts, {
    paper, seed, pxPerUnit: 52, thickness: 0.065, edgeWidth: 0.032,
    paint: (P) => {
      P.gradient(shade(tone, 0.12), shade(tone, -0.16), 0.35);
      P.layer((g) => { g.fillRect(-w * 0.11, 0, w * 0.22, h * 0.22); }, '#644830', { lip: 0.5, depth: 0.45 });
      P.layer((g) => {
        g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.34, h * 0.52); g.lineTo(-w * 0.34, h * 0.52); g.closePath(); g.fill();
      }, shade(tone, 0.1), { lip: 0.5, rim: 0, depth: 0.55 });
    },
  });
}

/** Weathered stone ruin pillar / broken temple column for Page 5 architectural depth. */
export function makeRuinPillar(paper, { w = 1.15, h = 3.2, seed = 590 } = {}) {
  const pts = [
    [-w * 0.56, 0], [w * 0.56, 0], [w * 0.56, 0.32], [w * 0.42, 0.36],
    [w * 0.40, h * 0.82], [w * 0.15, h * 0.92], [-w * 0.18, h], [-w * 0.42, h * 0.78],
    [-w * 0.42, 0.36], [-w * 0.56, 0.32],
  ];
  return crossCard(pts, {
    paper, seed, pxPerUnit: 56, thickness: 0.08, edgeWidth: 0.04,
    paint: (P) => {
      P.gradient('#ccc4ae', '#a59c86', 0.35);
      P.marks('brick', { color: '#6e6655', alpha: 0.3, size: 0.18 });
      P.layer((g) => { g.fillRect(-w * 0.56, 0, w * 1.12, 0.32); }, '#b5ad98', { lip: 0.7, depth: 0.55 });
    },
  });
}

// ---------------------------------------------------------------------------
// 7. Distant Hyrule Landmarks (Shared Visual Echo between Page 1 & Page 5!)
// ---------------------------------------------------------------------------
export function makeHyruleHorizon(paper, { kind = 'castle', w = 7.6, h = 6.2, seed = 700 } = {}) {
  if (kind === 'castle') {
    // Iconic Breath of the Wild Hyrule Castle: central cathedral keep + flanking slender spires!
    const pts = [
      [-w * 0.50, 0], [w * 0.50, 0], [w * 0.45, h * 0.28], [w * 0.34, h * 0.34],
      [w * 0.32, h * 0.64], [w * 0.27, h * 0.78], [w * 0.22, h * 0.62], [w * 0.18, h * 0.48],
      [w * 0.14, h * 0.68], [w * 0.10, h * 0.82], [w * 0.06, h * 0.72],
      [0, h], // Central towering spire!
      [-w * 0.06, h * 0.72], [-w * 0.10, h * 0.82], [-w * 0.14, h * 0.68],
      [-w * 0.18, h * 0.48], [-w * 0.22, h * 0.62], [-w * 0.27, h * 0.78], [-w * 0.32, h * 0.64],
      [-w * 0.34, h * 0.34], [-w * 0.45, h * 0.28],
    ];
    return makeCard(pts, {
      paper, seed, pxPerUnit: 48, thickness: 0.07, edgeWidth: 0.038, back: 'kraft',
      paint: (P) => {
        P.gradient('#8fa5b6', '#697f92', 0.35);
        // Clean flat architectural castle silhouettes (large color planes, low noise!)
        P.layer((g) => {
          g.beginPath();
          g.moveTo(-w * 0.20, 0); g.lineTo(w * 0.20, 0); g.lineTo(w * 0.16, h * 0.64);
          g.lineTo(0, h); g.lineTo(-w * 0.16, h * 0.64); g.closePath(); g.fill();
        }, '#7a92a6', { lip: 0.65, rim: 0, depth: 0.6 });
        // Faint Calamity dusk-rose mist ribbon near the central keep
        P.draw((g) => {
          g.strokeStyle = 'rgba(155, 86, 112, 0.32)'; g.lineWidth = P.px * 4.0;
          g.beginPath(); g.moveTo(-w * 0.22, h * 0.56); g.quadraticCurveTo(0, h * 0.78, w * 0.22, h * 0.58); g.stroke();
        });
      },
    });
  } else if (kind === 'deathMountain') {
    // Death Mountain caldera silhouette with warm volcanic plume!
    const pts = [
      [-w * 0.5, 0], [w * 0.5, 0], [w * 0.36, h * 0.55], [w * 0.16, h * 0.92],
      [0.12, h * 0.84], [-0.14, h * 0.94], [-w * 0.34, h * 0.52],
    ];
    return makeCard(pts, {
      paper, seed, pxPerUnit: 44, thickness: 0.07, edgeWidth: 0.045, back: 'kraft',
      glowColor: '#ff7a38', glow: 0.55,
      paint: (P) => {
        P.gradient('#9a8078', '#705a56', 0.35);
        P.layer((g) => {
          g.beginPath(); g.moveTo(0, h * 0.88); g.lineTo(w * 0.5, 0); g.lineTo(w * 0.08, 0); g.closePath(); g.fill();
        }, '#6c5654', { lip: 0.5, depth: 0.7 });
        // Faint warm caldera ember rim
        P.glow((g) => { g.beginPath(); g.ellipse(0, h * 0.86, w * 0.14, h * 0.08, 0, 0, Math.PI * 2); g.fill(); });
      },
    });
  } else {
    // Distant Temple of Time spire & gable silhouette
    const pts = [
      [-w * 0.48, 0], [w * 0.48, 0], [w * 0.46, h * 0.52], [w * 0.24, h * 0.66],
      [w * 0.14, h * 0.66], [w * 0.10, h * 0.86], [0, h], [-w * 0.10, h * 0.86],
      [-w * 0.14, h * 0.66], [-w * 0.24, h * 0.66], [-w * 0.46, h * 0.52],
    ];
    return makeCard(pts, {
      paper, seed, pxPerUnit: 48, thickness: 0.07, edgeWidth: 0.045, back: 'kraft',
      paint: (P) => {
        P.gradient('#c2baa4', '#9e9680', 0.35);
        // Pointed arch silhouette
        P.layer((g) => {
          g.beginPath(); g.moveTo(-0.42, 0); g.lineTo(-0.42, h * 0.32); g.quadraticCurveTo(0, h * 0.52, 0.42, h * 0.32); g.lineTo(0.42, 0); g.closePath(); g.fill();
        }, '#6a6354', { lip: 0.7, depth: 0.6 });
      },
    });
  }
}

// ---------------------------------------------------------------------------
// 8. Interactive Story Props (Dual-Flap Campfire, Baked Apple, Wooden Crate, Trial Shrine)
// ---------------------------------------------------------------------------

/** Campfire with TWO independent flapping paper flames + spark emitters (Page 2 & Page 4). */
export function makeCampfireProp(paper, { scale = 1.0, seed = 250 } = {}) {
  const g = new THREE.Group();

  // Crossed wood logs
  for (let i = 0; i < 3; i++) {
    const log = makeCard(shape.roundedRect(1.65 * scale, 0.30 * scale, 0.07), {
      paper, seed: seed + i, pxPerUnit: 56, thickness: 0.14 * scale, back: 'kraft',
      paint: (P) => { P.gradient('#785235', '#52341e', 0.35); },
    });
    log.rotation.y = (i * Math.PI) / 3;
    g.add(log);
  }

  // Two separate hinged flame cards that flutter & cross-flap interactively!
  const makeFlameCard = (w, h, colA, colB, sOff) => makeCard([
    [-w * 0.48, 0], [w * 0.48, 0], [w * 0.56, h * 0.34], [w * 0.22, h * 0.68], [0, h], [-w * 0.28, h * 0.62], [-w * 0.54, h * 0.30],
  ], {
    paper, seed: seed + sOff, pxPerUnit: 72, thickness: 0.05, edgeWidth: 0.035, back: 'mirror',
    glowColor: '#ffaa38', glow: 1.65,
    paint: (P) => {
      P.gradient(colA, colB, 0.2);
      P.layer((ctx) => {
        ctx.beginPath(); ctx.moveTo(-w * 0.28, 0.04); ctx.quadraticCurveTo(0, h * 0.85, w * 0.28, 0.04); ctx.closePath(); ctx.fill();
      }, '#ffe178', { lip: 0.8, depth: 0.5 });
      P.glow((ctx) => { ctx.beginPath(); ctx.ellipse(0, h * 0.38, w * 0.34, h * 0.36, 0, 0, Math.PI * 2); ctx.fill(); });
    },
  });

  const flameA = makeFlameCard(1.32 * scale, 1.85 * scale, '#e65a24', '#c23c1a', 10);
  flameA.position.set(0, 0.12 * scale, 0.06);
  const flameB = makeFlameCard(1.15 * scale, 1.58 * scale, '#f28b2c', '#d4511e', 11);
  flameB.rotation.y = Math.PI * 0.45;
  flameB.position.set(0, 0.12 * scale, -0.04);
  g.add(flameA, flameB);

  // Small rising paper embers (activated on stoke/click)
  const embers = [];
  const emberMat = paperMaterial({ color: '#ffde7a', emissive: '#ff9428', emissiveIntensity: 2.0 });
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 * scale, 0), emberMat);
    m.visible = false;
    g.add(m);
    embers.push({ mesh: m, life: 0, vx: (Math.random() - 0.5) * 0.8, vy: 1.8 + Math.random() * 1.4, vz: (Math.random() - 0.5) * 0.8 });
  }

  g.userData = { flameA, flameB, embers };
  return g;
}

/** Flat warm hearthstone with steaming fresh apple -> POOF -> dark roasted baked apple (Page 2). */
export function makeBakedAppleProp(paper, { seed = 260 } = {}) {
  const g = new THREE.Group();

  // Flat hearth stone slab
  const stone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.08, 0.34, 8),
    paperMaterial({ color: '#8f8778', normalMap: paper.normalMap, normalScale: 0.4 })
  );
  stone.position.y = 0.17;
  stone.castShadow = stone.receiveShadow = true;
  g.add(stone);

  const applePivot = new THREE.Group();
  applePivot.position.set(0, 0.34, 0);
  const applePts = [
    [-0.18, 0], [0.18, 0], [0.36, 0.16], [0.38, 0.44], [0.21, 0.60], [0.04, 0.56],
    [0.08, 0.74], [0.0, 0.76], [-0.04, 0.56], [-0.21, 0.60], [-0.38, 0.44], [-0.36, 0.16],
  ];

  // 1) Fresh bright red apple (initial state roasting beside fire)
  const freshCard = crossCard(applePts, {
    paper, seed: seed + 2, pxPerUnit: 90, thickness: 0.055, edgeWidth: 0.03,
    paint: (P) => {
      P.gradient('#e64533', '#b82419', 0.35);
      P.layer((ctx) => { ctx.beginPath(); ctx.ellipse(-0.10, 0.38, 0.11, 0.15, -0.25, 0, Math.PI * 2); ctx.fill(); }, '#ff9e78', { lip: 0.7, depth: 0.4 });
      // Fresh green leaf beside stem
      P.layer((ctx) => { fillLeaf(ctx, 0.11, 0.63, 0.24, 0.45, 0.42); }, '#6ea352', { lip: 0.8, depth: 0.45 });
    },
  });
  applePivot.add(freshCard);

  // 2) Darker caramelized baked apple (shown right after the "POOF!" pop!)
  const bakedCard = crossCard(applePts, {
    paper, seed: seed + 3, pxPerUnit: 90, thickness: 0.055, edgeWidth: 0.03,
    paint: (P) => {
      P.gradient('#8c2c18', '#52150b', 0.38);
      // Warm caramelized roast patch & crisp roast streaks
      P.layer((ctx) => { ctx.beginPath(); ctx.ellipse(-0.06, 0.34, 0.14, 0.17, -0.2, 0, Math.PI * 2); ctx.fill(); }, '#cc7a38', { lip: 0.8, depth: 0.5 });
      P.draw((ctx) => {
        ctx.strokeStyle = 'rgba(42, 12, 6, 0.6)'; ctx.lineWidth = P.px * 2.0;
        ctx.beginPath(); ctx.arc(0.06, 0.26, 0.14, 0.4, 2.2); ctx.stroke();
      });
    },
  });
  bakedCard.visible = false;
  applePivot.add(bakedCard);
  g.add(applePivot);

  // Generous invisible hitbox covering both the apple and rising steam for effortless tapping
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 0.9, 0);
  g.add(hitProxy);

  // Continuous rising white paper steam puffs above the roasting apple!
  const steamPuffs = [];
  const steamMat = paperMaterial({ color: '#faf6ec', emissive: '#e8e2d4', emissiveIntensity: 0.22 });
  const steamGeo = new THREE.OctahedronGeometry(0.14, 1);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(steamGeo, steamMat);
    m.position.set((i % 2 ? 0.14 : -0.14), 0.75 + i * 0.26, (i % 3 - 1) * 0.08);
    g.add(m);
    steamPuffs.push({ mesh: m, phase: i * 0.22 });
  }

  // "POOF!" burst puff ring when apple pops into a baked apple!
  const poofPuffs = [];
  const poofMat = paperMaterial({ color: '#fff3d6', emissive: '#ffbe66', emissiveIntensity: 0.65 });
  const poofGeo = new THREE.OctahedronGeometry(0.20, 1);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m = new THREE.Mesh(poofGeo, poofMat);
    m.visible = false;
    g.add(m);
    poofPuffs.push({ mesh: m, life: 0, vx: Math.cos(a) * 1.85, vy: 0.75 + (i % 2) * 0.65, vz: Math.sin(a) * 1.85 });
  }

  function setMode(mode) {
    freshCard.visible = mode === 'fresh';
    bakedCard.visible = mode === 'baked';
    applePivot.visible = mode !== 'eaten';
  }

  function triggerPoof() {
    poofPuffs.forEach((p) => {
      p.life = 1.0;
      p.mesh.visible = true;
      p.mesh.position.set(0, 0.65, 0);
      p.mesh.scale.setScalar(1.0);
    });
  }

  g.userData = { applePivot, appleCard: freshCard, freshCard, bakedCard, steamPuffs, poofPuffs, setMode, triggerPoof };
  return g;
}

/** Sturdy wooden Bokoblin camp crate (Page 3). */
export function makeWoodenCrate(paper, { size = 1.65, seed = 320 } = {}) {
  const g = new THREE.Group();
  const facePaint = (P) => {
    P.gradient('#a97d4d', '#825c34', 0.35);
    P.marks('panel', { color: '#593b1e', alpha: 0.45, size: 0.25 });
    P.draw((ctx) => {
      ctx.strokeStyle = '#5c3c1e'; ctx.lineWidth = P.px * 3.5;
      ctx.strokeRect(-size / 2 + 0.12, 0.12, size - 0.24, size - 0.24);
      ctx.beginPath(); ctx.moveTo(-size / 2 + 0.14, 0.14); ctx.lineTo(size / 2 - 0.14, size - 0.14); ctx.stroke();
    });
  };
  const front = makeCard(shape.rect(size, size), { paper, seed, pxPerUnit: 56, thickness: 0.08, back: 'kraft', paint: facePaint });
  front.position.z = size / 2;
  const top = makeCard(shape.rect(size, size), { paper, seed: seed + 1, pxPerUnit: 56, thickness: 0.08, back: 'kraft', paint: facePaint });
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, size, size / 2);
  const side = makeCard(shape.rect(size, size), { paper, seed: seed + 2, pxPerUnit: 56, thickness: 0.08, back: 'kraft', paint: facePaint });
  side.rotation.y = Math.PI / 2;
  side.position.set(size / 2, 0, 0);
  g.add(front, top, side);
  return g;
}

/** Mount Hylia Final Trial Shrine (Page 4 — orange -> Sheikah blue beacon + pop-out trial flap!). */
export function makeTrialShrine(paper, { seed = 460 } = {}) {
  const g = new THREE.Group();

  // Iconic angular Sheikah Shrine shell silhouette
  const pts = [
    [-1.45, 0], [1.45, 0], [1.62, 1.25], [1.18, 2.55], [0.68, 3.45],
    [0.24, 3.85], [-0.24, 3.85], [-0.68, 3.45], [-1.18, 2.55], [-1.62, 1.25],
  ];

  // Outer stone shell with dynamic emissive beacon bars (orange initially -> Sheikah blue when cleared!)
  const shell = makeCard(pts, {
    paper, seed, pxPerUnit: 64, thickness: 0.12, edgeWidth: 0.055, back: 'kraft',
    paint: (P) => {
      P.gradient('#5c636b', '#3a4047', 0.35);
      // Angular Sheikah stone facets
      P.layer((ctx) => {
        ctx.beginPath(); ctx.moveTo(-1.1, 0.2); ctx.lineTo(1.1, 0.2); ctx.lineTo(0.7, 3.1); ctx.lineTo(-0.7, 3.1); ctx.closePath(); ctx.fill();
      }, '#495058', { lip: 0.75, depth: 0.65 });
      // Dark arched shrine entrance
      P.layer((ctx) => {
        ctx.beginPath(); ctx.moveTo(-0.48, 0); ctx.lineTo(-0.48, 1.15); ctx.quadraticCurveTo(0, 1.72, 0.48, 1.15); ctx.lineTo(0.48, 0); ctx.closePath(); ctx.fill();
      }, '#1c2329', { lip: 0.6, depth: 0.6 });
    },
  });
  g.add(shell);

  // Glowing beacon strips (dynamically switch color from Trial Orange '#ff8024' to Sheikah Blue '#36d4ff'!)
  const beaconMat = paperMaterial({
    color: '#ff9638',
    emissive: '#ff7a1c',
    emissiveIntensity: 1.5,
  });
  const beaconStrips = [];
  for (const [bx, by, bw, bh, rz] of [
    [-0.95, 1.65, 0.16, 1.45, -0.22],
    [0.95, 1.65, 0.16, 1.45, 0.22],
    [0, 3.25, 0.56, 0.24, 0],
  ]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.08), beaconMat);
    strip.position.set(bx, by, 0.08);
    strip.rotation.z = rz;
    g.add(strip);
    beaconStrips.push(strip);
  }

  // Interactive inner trial flap hinged on right edge of shrine (swings open briefly to reveal Cryonis trial silhouette!)
  const flapPivot = new THREE.Group();
  flapPivot.position.set(1.25, 0.2, 0.10);
  const flapCard = makeCard([[0, 0], [2.15, 0], [2.15, 2.65], [0, 2.65]], {
    paper, seed: seed + 12, pxPerUnit: 64, thickness: 0.055, edgeWidth: 0.035, back: 'mirror',
    glowColor: '#4ad8ff', glow: 1.3,
    paint: (P) => {
      P.gradient('#1b3344', '#10202c', 0.25);
      // Glowing Cryonis ice-pillar trial silhouette & Spirit Orb crest!
      P.layer((ctx) => {
        ctx.fillRect(0.32, 0.22, 0.52, 1.15);
        ctx.fillRect(1.12, 0.22, 0.58, 1.72);
      }, '#5ec8e8', { lip: 0.9, depth: 0.55 });
      P.glow((ctx) => {
        ctx.beginPath(); ctx.arc(1.08, 2.22, 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(0.36, 0.28, 0.44, 1.05);
        ctx.fillRect(1.16, 0.28, 0.50, 1.62);
      });
    },
  });
  flapPivot.add(flapCard);
  flapPivot.rotation.y = -Math.PI + 0.06; // Closed flat behind/against shrine
  flapPivot.visible = false;
  g.add(flapPivot);

  function setCleared(cleared) {
    beaconMat.color.set(cleared ? '#5ce2ff' : '#ff9638');
    beaconMat.emissive.set(cleared ? '#2ecbff' : '#ff7a1c');
    beaconMat.emissiveIntensity = cleared ? 1.85 : 1.5;
  }

  g.userData = { beaconMat, flapPivot, setCleared };
  return g;
}

// ---------------------------------------------------------------------------
// 9. New Living World & Terrain Props (Pond Fish, Critters, Bush, Big Hills, Snow Mountain)
// ---------------------------------------------------------------------------

/** Miniature layered papercraft pond fish with wagging tail fin (Page 2 pond). */
export function makePondFish(paper, { color = '#e58644', accent = '#f7e6c4', seed = 280 } = {}) {
  const g = new THREE.Group();
  const bodyPts = [
    [-0.36, 0.08], [-0.12, 0.28], [0.24, 0.26], [0.46, 0.10],
    [0.24, -0.04], [-0.12, -0.04],
  ];
  const body = makeCard(bodyPts, {
    paper, seed, pxPerUnit: 96, thickness: 0.045, edgeWidth: 0.025, back: 'mirror',
    paint: (P) => {
      P.gradient(color, shade(color, -0.22), 0.35);
      P.layer((ctx) => { ctx.beginPath(); ctx.ellipse(0.06, 0.12, 0.16, 0.08, 0, 0, Math.PI * 2); ctx.fill(); }, accent, { lip: 0.65, depth: 0.4 });
      P.draw((ctx) => {
        ctx.fillStyle = '#1f2326';
        ctx.beginPath(); ctx.arc(0.28, 0.14, 0.032, 0, Math.PI * 2); ctx.fill();
      });
    },
  });
  body.rotation.x = -Math.PI * 0.32; // Slightly tilted so fish silhouette reads cleanly from above!
  g.add(body);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.34, 0.08, 0);
  const tail = makeCard([[0, 0], [-0.28, 0.18], [-0.22, 0], [-0.28, -0.18]], {
    paper, seed: seed + 1, pxPerUnit: 96, thickness: 0.04, edgeWidth: 0.02, back: 'mirror',
    paint: (P) => { P.gradient(accent, color, 0.4); },
  });
  tail.rotation.x = -Math.PI * 0.32;
  tailPivot.add(tail);
  g.add(tailPivot);

  g.userData = { tailPivot };
  return g;
}

/** Spectator woodland critters watching the ambush on Page 3 ('squirrel' | 'fox' | 'bird'). */
export function makeWoodlandCritter(paper, { kind = 'squirrel', seed = 370 } = {}) {
  const g = new THREE.Group();
  if (kind === 'fox') {
    const pts = [
      [-0.58, 0], [0.52, 0], [0.64, 0.38], [0.58, 0.78], [0.42, 1.06], [0.28, 0.86],
      [0.14, 1.04], [0.06, 0.74], [-0.18, 0.62], [-0.52, 0.92], [-0.82, 0.78], [-0.74, 0.34],
    ];
    const card = makeCard(pts, {
      paper, seed, pxPerUnit: 72, thickness: 0.06, edgeWidth: 0.03, back: 'mirror',
      paint: (P) => {
        P.gradient('#d86c36', '#a8471f', 0.35);
        // Cream chest & bushy white tail tip
        P.layer((ctx) => {
          ctx.beginPath(); ctx.ellipse(0.32, 0.34, 0.18, 0.28, 0.1, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(-0.66, 0.76, 0.16, 0.14, -0.3, 0, Math.PI * 2); ctx.fill();
        }, '#f6ecd8', { lip: 0.8, depth: 0.5 });
        P.draw((ctx) => {
          ctx.fillStyle = '#251914';
          ctx.beginPath(); ctx.arc(0.46, 0.72, 0.04, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0.60, 0.60, 0.04, 0, Math.PI * 2); ctx.fill();
        });
      },
    });
    g.add(card);
  } else if (kind === 'bird') {
    const pts = [
      [-0.36, 0], [0.28, 0], [0.44, 0.24], [0.56, 0.42], [0.40, 0.50], [0.28, 0.66],
      [0.06, 0.64], [-0.14, 0.44], [-0.48, 0.32], [-0.42, 0.16],
    ];
    const card = makeCard(pts, {
      paper, seed, pxPerUnit: 84, thickness: 0.05, edgeWidth: 0.025, back: 'mirror',
      paint: (P) => {
        P.gradient('#5b94b8', '#3c6e8e', 0.35);
        P.layer((ctx) => { ctx.beginPath(); ctx.ellipse(0.16, 0.26, 0.20, 0.16, 0.1, 0, Math.PI * 2); ctx.fill(); }, '#efe4cc', { lip: 0.75, depth: 0.45 });
        P.layer((ctx) => { ctx.beginPath(); ctx.ellipse(-0.04, 0.32, 0.20, 0.11, -0.25, 0, Math.PI * 2); ctx.fill(); }, '#7ab4d4', { lip: 0.85, depth: 0.5 });
        P.draw((ctx) => {
          ctx.fillStyle = '#e8a842';
          ctx.beginPath(); ctx.moveTo(0.40, 0.44); ctx.lineTo(0.56, 0.42); ctx.lineTo(0.40, 0.36); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#1f1c18';
          ctx.beginPath(); ctx.arc(0.28, 0.48, 0.036, 0, Math.PI * 2); ctx.fill();
        });
      },
    });
    g.add(card);
  } else {
    // Squirrel with fluffy curled tail
    const pts = [
      [-0.44, 0], [0.38, 0], [0.46, 0.26], [0.42, 0.62], [0.28, 0.86], [0.12, 0.72],
      [-0.02, 0.52], [-0.22, 0.88], [-0.52, 0.96], [-0.66, 0.64], [-0.54, 0.24],
    ];
    const card = makeCard(pts, {
      paper, seed, pxPerUnit: 80, thickness: 0.055, edgeWidth: 0.028, back: 'mirror',
      paint: (P) => {
        P.gradient('#a8683a', '#7c4824', 0.35);
        P.layer((ctx) => { ctx.beginPath(); ctx.ellipse(0.24, 0.28, 0.14, 0.22, 0, 0, Math.PI * 2); ctx.fill(); }, '#ebd8b8', { lip: 0.75, depth: 0.45 });
        P.layer((ctx) => { ctx.beginPath(); ctx.ellipse(-0.42, 0.68, 0.18, 0.26, -0.2, 0, Math.PI * 2); ctx.fill(); }, '#c27e4c', { lip: 0.85, depth: 0.55 });
        P.draw((ctx) => {
          ctx.fillStyle = '#241812';
          ctx.beginPath(); ctx.arc(0.32, 0.62, 0.038, 0, Math.PI * 2); ctx.fill();
        });
      },
    });
    g.add(card);
  }
  return g;
}

/** Lush foreground bush card for Page 3 (Link walks out from behind it!). */
export function makeBushCluster(paper, { w = 4.6, h = 2.5, tone = '#4b784c', seed = 385 } = {}) {
  const r = rng(seed);
  const pts = shape.mound(r, { w, h, lobes: 6, depth: 0.26, n: 80 });
  return fanCard(pts, {
    paper, seed, pxPerUnit: 52, thickness: 0.075, edgeWidth: 0.036,
    rear: { scale: 1.1, shift: 0.12, dz: -0.38, tone: 0.82 },
    paint: (P) => {
      P.gradient(shade(tone, 0.12), shade(tone, -0.18), 0.35);
      for (let i = 0; i < 5; i++) {
        const cx = -w * 0.34 + i * (w * 0.17);
        const cy = h * (0.36 + (i % 2) * 0.22);
        P.layer((ctx) => { ctx.beginPath(); ctx.arc(cx, cy, h * 0.32, 0, Math.PI * 2); ctx.fill(); },
          i % 2 === 0 ? shade(tone, 0.14) : mix(tone, '#b8c474', 0.18),
          { lip: 0.65, rim: 0.35, depth: 0.6 });
      }
      // A few tiny golden wildflowers for cozy storybook detail
      P.draw((ctx) => {
        ctx.fillStyle = '#f2dc86';
        for (const [fx, fy] of [[-w * 0.22, h * 0.45], [w * 0.12, h * 0.62], [w * 0.26, h * 0.34]]) {
          ctx.beginPath(); ctx.arc(fx, fy, 0.11, 0, Math.PI * 2); ctx.fill();
        }
      });
    },
  });
}

/** Layered nested-sail papercraft hill / mountain range (Page 2 big right mountain & Page 3 roadside hill). */
export function makeHillMound(paper, { w = 9.0, h = 5.2, colors = ['#789668', '#5c7a52', '#9db37e'], seed = 290 } = {}) {
  const g = new THREE.Group();
  const r = rng(seed);
  const layers = [
    { sw: 1.0, sh: 1.0, dz: -0.65, col: colors[1], hi: colors[0], skew: -0.08 },
    { sw: 0.86, sh: 0.78, dz: 0.0, col: colors[0], hi: colors[2], skew: 0.10 },
    { sw: 0.68, sh: 0.50, dz: 0.62, col: colors[2], hi: shade(colors[2], 0.12), skew: -0.12 },
  ];
  layers.forEach((L, i) => {
    const lw = w * L.sw;
    const lh = h * L.sh;
    const pk = L.skew * lw;
    const pts = roughen([
      [-lw * 0.5, 0], [lw * 0.5, 0], [lw * 0.42, lh * 0.45], [pk + lw * 0.18, lh * 0.84],
      [pk, lh], [pk - lw * 0.22, lh * 0.80], [-lw * 0.42, lh * 0.42],
    ], r, { amp: 0.04, step: 0.4 });
    const c = makeCard(pts, {
      paper, seed: seed + i * 5, pxPerUnit: 46, thickness: 0.085, edgeWidth: 0.045, back: 'kraft',
      paint: (P) => {
        P.gradient(L.hi, L.col, 0.35);
        P.layer((ctx) => {
          ctx.beginPath();
          ctx.moveTo(pk, lh + 0.06); ctx.lineTo(lw * 0.54, -0.05); ctx.lineTo(pk + lw * 0.04, -0.05);
          ctx.lineTo(pk - lw * 0.06, lh * 0.55); ctx.closePath(); ctx.fill();
        }, shade(L.col, -0.14), { lip: 0.55, depth: 0.75 });
      },
    });
    c.position.z = L.dz;
    g.add(c);
  });
  return g;
}

/** Layered papercraft Snow Mountain Platform supporting the Page 4 Final Trial Shrine + winding snow path! */
export function makeSnowMountainBase(paper, { w = 8.8, d = 6.2, h = 2.75, seed = 470 } = {}) {
  const facePts = [
    [-w * 0.52, 0], [w * 0.52, 0], [w * 0.46, h * 0.56], [w * 0.38, h],
    [-w * 0.34, h], [-w * 0.46, h * 0.52],
  ];
  const deckPts = [
    [-w * 0.38, 0], [w * 0.42, 0], [w * 0.44, d * 0.52], [w * 0.34, d],
    [-w * 0.32, d * 0.96], [-w * 0.44, d * 0.48],
  ];

  const mtn = platform({
    w, d, h, paper, seed, thickness: 0.09, edgeWidth: 0.055,
    facePts, deckPts,
    paints: {
      face: (P) => {
        P.gradient('#c4d8e4', '#8eaac0', 0.35);
        // Faceted snow cliffs & icy shadow ribs
        P.layer((ctx) => {
          ctx.beginPath();
          ctx.moveTo(-w * 0.52, 0); ctx.lineTo(-w * 0.16, h * 0.78); ctx.lineTo(w * 0.12, h * 0.45);
          ctx.lineTo(w * 0.48, 0); ctx.closePath(); ctx.fill();
        }, '#9db9cc', { lip: 0.65, depth: 0.75 });
        // Crisp snow overhanging drift along summit rim
        P.layer((ctx) => {
          ctx.beginPath();
          ctx.moveTo(-w * 0.38, h + 0.05); ctx.lineTo(w * 0.40, h + 0.05);
          ctx.lineTo(w * 0.38, h - 0.45); ctx.quadraticCurveTo(0, h - 0.72, -w * 0.38, h - 0.38);
          ctx.closePath(); ctx.fill();
        }, '#f4f9fb', { lip: 0.95, rim: 0.6, depth: 0.85 });
        // Winding snowy path etched up the front-left shoulder!
        P.layer((ctx) => {
          ctx.beginPath();
          ctx.moveTo(-w * 0.48, 0.08);
          ctx.quadraticCurveTo(-w * 0.22, h * 0.46, -w * 0.06, h + 0.04);
          ctx.lineTo(w * 0.08, h + 0.04);
          ctx.quadraticCurveTo(-w * 0.08, h * 0.42, -w * 0.34, 0.08);
          ctx.closePath(); ctx.fill();
        }, '#e2eef4', { lip: 0.6, depth: 0.5 });
      },
      deck: (P) => {
        P.gradient('#eef5f8', '#d4e3ec', 0.35);
        // Snowy foot trail leading straight across summit terrace to shrine door
        P.layer((ctx) => {
          ctx.beginPath();
          ctx.moveTo(-w * 0.16, d * 0.04);
          ctx.quadraticCurveTo(-w * 0.04, d * 0.34, 0.0, d * 0.68);
          ctx.lineTo(w * 0.16, d * 0.68);
          ctx.quadraticCurveTo(w * 0.10, d * 0.32, w * 0.02, d * 0.04);
          ctx.closePath(); ctx.fill();
        }, '#c7dae6', { lip: 0.4, shadow: 0.4, depth: 0.45 });
      },
      support: (P) => { P.fill('#8aa5b8'); },
    },
  });

  // Layered snowy shoulder crag flanking the front face for rich papercraft mountain volume!
  const shoulder = makeCard([
    [-w * 0.56, 0], [-w * 0.10, 0], [-w * 0.22, h * 0.66], [-w * 0.44, h * 0.54],
  ], {
    paper, seed: seed + 12, pxPerUnit: 52, thickness: 0.085, edgeWidth: 0.05, back: 'kraft',
    paint: (P) => {
      P.gradient('#d9e8f0', '#a7c1d2', 0.35);
      P.layer((ctx) => {
        ctx.beginPath(); ctx.moveTo(-w * 0.44, h * 0.54); ctx.lineTo(-w * 0.22, h * 0.66);
        ctx.lineTo(-w * 0.18, h * 0.44); ctx.lineTo(-w * 0.46, h * 0.36); ctx.closePath(); ctx.fill();
      }, '#f6fafc', { lip: 0.9, depth: 0.7 });
    },
  });
  shoulder.position.set(0, 0, 0.36);
  mtn.add(shoulder);

  return mtn;
}
