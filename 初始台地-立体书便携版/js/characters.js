// great-plateau-book/js/characters.js
// Articulated 3D papercraft puppets built with official papercraft makeCard + layered printing:
// - Link (hero, ~3.45 units): head with pointed ears, blond hair + short ponytail, old tunic with
//   belt & layered hem, glowing Sheikah Slate at hip, separate upper/lower arms, legs, wood shield & sword.
// - Old Man / King Rhoam Spirit: layered hood brim, full white beard, staff arm, head turn,
//   and Page 5 flip-back hood mechanism revealing King Rhoam's luminous spirit.
// - Red Bokoblins: unmistakable big ears, long snout, head horn, club arm, lookout & combat poses.
import * as THREE from 'three';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';
import { shape, shade, mix } from 'papercraft/lib/paperkit-2d.js';

const T = 0.068; // Crisp cardstock thickness for ~3.45 unit hero
const BASE_CARD = { thickness: T, edgeWidth: 0.036, pxPerUnit: 84, back: 'mirror', contact: { amount: 0.08, height: 0.2 } };

// ---------------------------------------------------------------------------
// 1. LINK — Articulated 3D Papercraft Hero Puppet
// ---------------------------------------------------------------------------
export function createLinkPuppet(paper, { seed = 10, withShield = false, withSword = false, withTorch = false, withHeldApple = false } = {}) {
  const root = new THREE.Group();
  root.name = 'LinkPuppet';

  // Body container (allows crouching drop & forward lean without detaching feet)
  const bodyRoot = new THREE.Group();
  bodyRoot.position.y = 1.25; // Hip height when standing
  root.add(bodyRoot);

  // ---- Legs (attached at hip y = 1.25, boots reach cleanly down to y = 0) ----
  const makeLeg = (s, name) => {
    const legPivot = new THREE.Group();
    legPivot.name = name;
    const pts = [
      [-0.19, -1.25], [0.21, -1.25], [0.24, -1.06], [0.18, -0.58], [0.20, 0.05], [-0.20, 0.05], [-0.18, -0.58], [-0.22, -1.06],
    ];
    const card = makeCard(pts, {
      ...BASE_CARD, paper, seed: seed + s, folds: ['top'],
      paint: (P) => {
        // Worn tan trousers
        P.gradient('#c8b68e', '#aa9670', 0.35);
        // Dark brown traveler boot from knee down
        P.layer((g) => {
          g.fillRect(-0.26, -1.27, 0.52, 0.62);
        }, '#5d422c', { lip: 0.8, depth: 0.6 });
        // Boot cuff & wrap
        P.layer((g) => {
          g.fillRect(-0.26, -0.74, 0.52, 0.14);
        }, '#7d5b3e', { lip: 0.85, depth: 0.55 });
      },
    });
    card.name = `${name}Card`;
    legPivot.add(card);
    return legPivot;
  };

  const leftLeg = makeLeg(1, 'leftLeg');
  leftLeg.position.set(-0.25, 0, -0.02);
  const rightLeg = makeLeg(2, 'rightLeg');
  rightLeg.position.set(0.25, 0, -0.02);
  bodyRoot.add(leftLeg, rightLeg);

  // ---- Torso (Initial Old Shirt, diagonal leather belt, layered tunic hem) ----
  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'torsoPivot';
  bodyRoot.add(torsoPivot);

  const torsoPts = [
    [-0.46, -0.22], [0.46, -0.22], [0.40, 0.28], [0.45, 0.96], [0.22, 1.12], [-0.22, 1.12], [-0.45, 0.96], [-0.40, 0.28],
  ];
  const torsoFront = makeCard(torsoPts, {
    ...BASE_CARD, paper, seed: seed + 3,
    paint: (P) => {
      // Worn ivory-sage old shirt from the Shrine of Resurrection
      P.gradient('#dfd5bc', '#c4b798', 0.4);
      // Collar notch & warm tunic under-vest
      P.layer((g) => {
        g.beginPath(); g.moveTo(-0.24, 1.12); g.lineTo(0.24, 1.12); g.lineTo(0.18, 0.78); g.lineTo(0, 0.66); g.lineTo(-0.18, 0.78); g.closePath(); g.fill();
      }, '#a99776', { lip: 0.75, depth: 0.55 });
      // Layered waist sash & leather belt
      P.layer((g) => {
        g.fillRect(-0.46, 0.14, 0.92, 0.18);
      }, '#6e4c30', { lip: 0.9, depth: 0.65 });
      // Cross-body strap
      P.layer((g) => {
        g.beginPath(); g.moveTo(-0.34, 1.06); g.lineTo(-0.18, 1.06); g.lineTo(0.36, 0.22); g.lineTo(0.20, 0.22); g.closePath(); g.fill();
      }, '#835c3a', { lip: 0.85, depth: 0.6 });
      // Brass belt buckle
      P.layer((g) => { g.fillRect(-0.08, 0.16, 0.16, 0.14); }, '#d9b159', { lip: 0.9, depth: 0.5 });
      // Worn hem stitching
      P.draw((g) => {
        g.strokeStyle = 'rgba(92,74,52,0.45)'; g.lineWidth = P.px * 1.4;
        g.beginPath(); g.moveTo(-0.42, -0.14); g.lineTo(0.42, -0.14); g.stroke();
      });
    },
  });
  torsoFront.position.z = 0.06;
  torsoPivot.add(torsoFront);

  // T-profile depth card behind torso (classic papercraft volume from 3/4 & side angles!)
  const torsoSide = makeCard([[-0.24, -0.18], [0.24, -0.18], [0.20, 1.04], [-0.20, 1.04]], {
    ...BASE_CARD, paper, seed: seed + 4,
    paint: (P) => {
      P.gradient('#cfc2a5', '#b3a384', 0.3);
      P.layer((g) => { g.fillRect(-0.26, 0.14, 0.52, 0.18); }, '#66462b', { lip: 0.7, depth: 0.5 });
    },
  });
  torsoSide.rotation.y = Math.PI / 2;
  torsoSide.position.z = -0.16;
  torsoPivot.add(torsoSide);

  // ---- Sheikah Slate at right hip (signature glowing blue eye icon!) ----
  const slateCard = makeCard(shape.roundedRect(0.28, 0.38, 0.05), {
    ...BASE_CARD, paper, seed: seed + 5, thickness: 0.05, glowColor: '#48d6ff', glow: 1.45,
    paint: (P) => {
      P.gradient('#49505a', '#2e343c', 0.3);
      // Frame border
      P.layer((g) => { g.fillRect(-0.11, 0.05, 0.22, 0.28); }, '#242b33', { lip: 0.6, depth: 0.45 });
      // Sheikah blue eye glyph
      P.draw((g) => {
        g.strokeStyle = '#5ee0ff'; g.lineWidth = P.px * 1.8;
        g.beginPath(); g.ellipse(0, 0.19, 0.075, 0.045, 0, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#a8f0ff'; g.beginPath(); g.arc(0, 0.19, 0.025, 0, Math.PI * 2); g.fill();
      });
      P.glow((g) => {
        g.beginPath(); g.ellipse(0, 0.19, 0.07, 0.045, 0, 0, Math.PI * 2); g.fill();
      });
    },
  });
  slateCard.position.set(0.46, 0.02, 0.02);
  slateCard.rotation.y = Math.PI * 0.42;
  slateCard.rotation.z = -0.14;
  torsoPivot.add(slateCard);

  // ---- Head, Pointed Hylian Ears, Blond Bangs & Short Ponytail ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.12, 0.06);
  torsoPivot.add(headPivot);

  // Head silhouette WITH unmistakable pointed Hylian ears sticking out sideways!
  const headPts = [
    [-0.24, 0.0], [0.24, 0.0], [0.36, 0.18], [0.39, 0.36],
    [0.64, 0.44], [0.39, 0.54], // Right pointed ear
    [0.34, 0.78], [0.16, 0.90], [-0.16, 0.90], [-0.34, 0.78],
    [-0.39, 0.54], [-0.64, 0.44], // Left pointed ear
    [-0.39, 0.36], [-0.36, 0.18],
  ];
  const headCard = makeCard(headPts, {
    ...BASE_CARD, paper, seed: seed + 6, back: 'kraft',
    paint: (P) => {
      // Warm fair skin
      P.gradient('#f2ccab', '#e2b28b', 0.3);
      // Warm rosy cheeks
      P.draw((g) => {
        g.fillStyle = 'rgba(218,120,96,0.34)';
        g.beginPath(); g.ellipse(-0.21, 0.28, 0.065, 0.04, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(0.21, 0.28, 0.065, 0.04, 0, 0, Math.PI * 2); g.fill();
        // Determined bright blue Hylian eyes
        g.fillStyle = '#25394d';
        g.beginPath(); g.ellipse(-0.14, 0.40, 0.045, 0.058, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(0.14, 0.40, 0.045, 0.058, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#6db6db';
        g.beginPath(); g.arc(-0.14, 0.38, 0.022, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(0.14, 0.38, 0.022, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff9ee';
        g.beginPath(); g.arc(-0.125, 0.425, 0.015, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(0.155, 0.425, 0.015, 0, Math.PI * 2); g.fill();
        // Subtle nose & calm mouth
        g.strokeStyle = '#9a684d'; g.lineWidth = P.px * 1.4;
        g.beginPath(); g.moveTo(-0.05, 0.18); g.quadraticCurveTo(0, 0.15, 0.05, 0.18); g.stroke();
      });
      // Blond sideburns framing ears
      P.layer((g) => {
        g.beginPath(); g.moveTo(-0.40, 0.62); g.lineTo(-0.30, 0.24); g.lineTo(-0.24, 0.52); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(0.40, 0.62); g.lineTo(0.30, 0.24); g.lineTo(0.24, 0.52); g.closePath(); g.fill();
      }, '#d9b159', { lip: 0.85, depth: 0.55 });
    },
  });
  headCard.position.z = 0.04;
  headPivot.add(headCard);

  // Layered Blond Front Bangs card (proud in front of forehead for real paper shadow!)
  const bangsPts = [
    [-0.42, 0.48], [-0.32, 0.58], [-0.14, 0.44], [0.0, 0.58], [0.16, 0.42], [0.32, 0.56], [0.42, 0.46],
    [0.44, 0.76], [0.22, 0.96], [-0.22, 0.96], [-0.44, 0.76],
  ];
  const bangsCard = makeCard(bangsPts, {
    ...BASE_CARD, paper, seed: seed + 7, thickness: 0.055,
    paint: (P) => {
      P.gradient('#ecd079', '#cca046', 0.45);
      P.draw((g) => {
        g.strokeStyle = 'rgba(132,92,28,0.35)'; g.lineWidth = P.px * 1.5;
        g.beginPath(); g.moveTo(-0.12, 0.9); g.lineTo(-0.14, 0.48); g.moveTo(0.14, 0.9); g.lineTo(0.16, 0.46); g.stroke();
      });
    },
  });
  bangsCard.position.z = 0.13;
  headPivot.add(bangsCard);

  // Back Blond Hair + Distinctive Short Ponytail (crucial for Page 1 3/4 rear silhouette!)
  const backHairPts = [
    [-0.40, 0.14], [0.40, 0.14], [0.44, 0.72], [0.22, 0.95], [-0.22, 0.95], [-0.44, 0.72],
  ];
  const backHairCard = makeCard(backHairPts, {
    ...BASE_CARD, paper, seed: seed + 8, thickness: 0.06,
    paint: (P) => {
      P.gradient('#e0be66', '#ba8d3a', 0.35);
      // Ponytail tie band at nape
      P.layer((g) => { g.fillRect(-0.12, 0.22, 0.24, 0.09); }, '#4a7ea8', { lip: 0.8, depth: 0.5 });
    },
  });
  backHairCard.position.z = -0.10;
  headPivot.add(backHairCard);

  // Standing 3D Short Ponytail fin projecting rearward from back of head!
  const ponyPts = [
    [0.0, 0.32], [0.46, 0.16], [0.54, -0.08], [0.34, -0.22], [0.14, -0.02], [0.0, 0.14],
  ];
  const ponyCard = makeCard(ponyPts, {
    ...BASE_CARD, paper, seed: seed + 9, thickness: 0.055,
    paint: (P) => {
      P.gradient('#e6c66f', '#bf923d', 0.4);
    },
  });
  ponyCard.rotation.y = Math.PI / 2; // extends along -Z (rear of head)
  ponyCard.position.set(0, 0.06, -0.14);
  headPivot.add(ponyCard);

  // ---- Articulated Two-Segment Arms (upper arm + forearm elbow pivot) ----
  const makeArm = (sideSign, s) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideSign * 0.52, 0.94, 0.06);

    const upper = makeCard([[-0.13, -0.46], [0.13, -0.46], [0.15, 0.08], [-0.15, 0.08]], {
      ...BASE_CARD, paper, seed: seed + s, thickness: 0.055,
      paint: (P) => { P.gradient('#dcd1b7', '#bfb294', 0.35); },
    });
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.42, 0.02);
    shoulder.add(elbow);

    const forearm = makeCard([[-0.12, -0.46], [0.12, -0.46], [0.12, 0.06], [-0.12, 0.06]], {
      ...BASE_CARD, paper, seed: seed + s + 10, thickness: 0.055,
      paint: (P) => {
        P.gradient('#e8c19e', '#d6a680', 0.3);
        // Leather wrist bracer
        P.layer((g) => { g.fillRect(-0.13, -0.32, 0.26, 0.16); }, '#6b4c32', { lip: 0.8, depth: 0.45 });
      },
    });
    elbow.add(forearm);

    const handMount = new THREE.Group();
    handMount.position.set(0, -0.44, 0.04);
    elbow.add(handMount);

    torsoPivot.add(shoulder);
    return { shoulder, elbow, handMount };
  };

  const leftArm = makeArm(-1, 20);
  const rightArm = makeArm(1, 25);

  // ---- Optional Wooden Shield (left hand) & Traveler's Sword (right hand) ----
  let shieldMesh = null;
  if (withShield) {
    const shPts = shape.radial(new Function('return 0.5'), { cx: 0, cy: 0, rx: 0.58, ry: 0.64, lobes: 8, depth: 0.02, wobble: 0, n: 32 });
    shieldMesh = makeCard(shPts, {
      ...BASE_CARD, paper, seed: seed + 40, thickness: 0.075,
      paint: (P) => {
        P.gradient('#a97b4c', '#825a32', 0.35);
        // Wooden plank seams
        P.draw((g) => {
          g.strokeStyle = 'rgba(62,38,18,0.45)'; g.lineWidth = P.px * 1.8;
          for (const x of [-0.22, 0, 0.22]) { g.beginPath(); g.moveTo(x, -0.6); g.lineTo(x, 0.6); g.stroke(); }
        });
        // Iron rim & center boss
        P.layer((g) => { g.beginPath(); g.arc(0, 0, 0.16, 0, Math.PI * 2); g.fill(); }, '#788087', { lip: 0.9, depth: 0.6 });
        P.draw((g) => {
          g.strokeStyle = '#6c737a'; g.lineWidth = P.px * 3.5;
          g.beginPath(); g.ellipse(0, 0, 0.53, 0.59, 0, 0, Math.PI * 2); g.stroke();
        });
      },
    });
    shieldMesh.position.set(-0.08, 0.02, 0.14);
    leftArm.handMount.add(shieldMesh);
  }

  let swordMesh = null;
  if (withSword) {
    const swPts = [
      [-0.06, -0.22], [0.06, -0.22], [0.06, 0.02], [0.24, 0.02], [0.24, 0.10],
      [0.09, 0.10], [0.07, 1.32], [0.0, 1.56], [-0.07, 1.32], [-0.09, 0.10],
      [-0.24, 0.10], [-0.24, 0.02], [-0.06, 0.02],
    ];
    swordMesh = makeCard(swPts, {
      ...BASE_CARD, paper, seed: seed + 45, thickness: 0.05,
      paint: (P) => {
        P.gradient('#dce6e4', '#b2c2c0', 0.3);
        P.layer((g) => { g.fillRect(-0.24, 0.02, 0.48, 0.09); }, '#8a6b3e', { lip: 0.8, depth: 0.45 });
        P.layer((g) => { g.fillRect(-0.06, -0.22, 0.12, 0.24); }, '#5c3f27', { lip: 0.7, depth: 0.4 });
      },
    });
    swordMesh.position.set(0.02, -0.02, 0.08);
    swordMesh.rotation.z = -0.35;
    rightArm.handMount.add(swordMesh);
  }

  // ---- Optional Wooden Torch (Page 4 Snow Mountain ignition & shrine run!) ----
  let torchGroup = null;
  let torchFlameA = null;
  let torchFlameB = null;
  if (withTorch) {
    torchGroup = new THREE.Group();
    const stickPts = [
      [-0.06, -0.14], [0.06, -0.14], [0.09, 0.78], [0.16, 0.96], [0.14, 1.18],
      [-0.14, 1.18], [-0.16, 0.96], [-0.09, 0.78],
    ];
    const stick = makeCard(stickPts, {
      ...BASE_CARD, paper, seed: seed + 48, thickness: 0.06,
      paint: (P) => {
        P.gradient('#805734', '#57391f', 0.35);
        // Wrapped pitch-soaked torch head
        P.layer((g) => { g.fillRect(-0.16, 0.86, 0.32, 0.32); }, '#3d2c20', { lip: 0.75, depth: 0.5 });
      },
    });
    torchGroup.add(stick);

    const makeMiniFlame = (w, h, colA, colB, sOff) => makeCard([
      [-w * 0.45, 0], [w * 0.45, 0], [w * 0.52, h * 0.36], [0, h], [-w * 0.52, h * 0.36],
    ], {
      ...BASE_CARD, paper, seed: seed + sOff, thickness: 0.04, glowColor: '#ffad36', glow: 2.0,
      paint: (P) => {
        P.gradient(colA, colB, 0.2);
        P.layer((g) => {
          g.beginPath(); g.moveTo(-w * 0.24, 0.04); g.quadraticCurveTo(0, h * 0.8, w * 0.24, 0.04); g.closePath(); g.fill();
        }, '#ffe88a', { lip: 0.7, depth: 0.4 });
        P.glow((g) => { g.beginPath(); g.ellipse(0, h * 0.42, w * 0.36, h * 0.38, 0, 0, Math.PI * 2); g.fill(); });
      },
    });
    torchFlameA = makeMiniFlame(0.46, 0.78, '#ff6822', '#cf3812', 49);
    torchFlameA.position.set(0, 1.14, 0.02);
    torchFlameA.visible = false;
    torchFlameB = makeMiniFlame(0.38, 0.66, '#ffa22e', '#de5318', 50);
    torchFlameB.rotation.y = Math.PI * 0.48;
    torchFlameB.position.set(0, 1.14, -0.02);
    torchFlameB.visible = false;
    torchGroup.add(torchFlameA, torchFlameB);

    torchGroup.position.set(0.02, -0.02, 0.10);
    // Rotate +85 deg around X in handMount so when the forearm is raised forward (~-80 deg),
    // the torch stands straight UPRIGHT with the burning flame high on top!
    torchGroup.rotation.x = 1.48;
    torchGroup.visible = false;
    rightArm.handMount.add(torchGroup);
  }

  // ---- Optional Held Roasted Apple (Page 2 eating animation!) ----
  let heldAppleMesh = null;
  if (withHeldApple) {
    const aPts = [
      [-0.14, 0], [0.14, 0], [0.26, 0.12], [0.27, 0.32], [0.15, 0.44], [0, 0.41],
      [-0.15, 0.44], [-0.27, 0.32], [-0.26, 0.12],
    ];
    heldAppleMesh = makeCard(aPts, {
      ...BASE_CARD, paper, seed: seed + 52, thickness: 0.055,
      paint: (P) => {
        P.gradient('#8a2d1b', '#56180e', 0.35);
        P.layer((g) => { g.beginPath(); g.ellipse(-0.06, 0.25, 0.09, 0.12, -0.2, 0, Math.PI * 2); g.fill(); }, '#c77a3a', { lip: 0.7, depth: 0.4 });
      },
    });
    heldAppleMesh.position.set(0, -0.08, 0.12);
    heldAppleMesh.visible = false;
    rightArm.handMount.add(heldAppleMesh);
  }

  function setEquip({ shield, sword, torch, torchLit, heldApple } = {}) {
    if (shield !== undefined && shieldMesh) shieldMesh.visible = !!shield;
    if (sword !== undefined && swordMesh) swordMesh.visible = !!sword;
    if (torch !== undefined && torchGroup) torchGroup.visible = !!torch;
    if (torchLit !== undefined && torchFlameA && torchFlameB) {
      torchFlameA.visible = !!torchLit;
      torchFlameB.visible = !!torchLit;
    }
    if (heldApple !== undefined && heldAppleMesh) heldAppleMesh.visible = !!heldApple;
  }

  function updateTorchFlame(t) {
    if (torchFlameA && torchFlameA.visible) {
      torchFlameA.rotation.z = Math.sin(t * 13) * 0.16;
      torchFlameA.scale.y = 1 + Math.sin(t * 16) * 0.14;
      torchFlameB.rotation.z = -Math.cos(t * 15) * 0.16;
      torchFlameB.scale.y = 1 + Math.cos(t * 14) * 0.14;
    }
  }

  // ---- Pose Controller covering all 5 required action silhouettes ----
  function setPose(name, phase = 0) {
    // Reset defaults cleanly
    bodyRoot.position.set(0, 1.25, 0);
    torsoPivot.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    leftLeg.rotation.set(0, 0, 0);
    rightLeg.rotation.set(0, 0, 0);
    leftArm.shoulder.rotation.set(0, 0, 0);
    leftArm.elbow.rotation.set(0, 0, 0);
    rightArm.shoulder.rotation.set(0, 0, 0);
    rightArm.elbow.rotation.set(0, 0, 0);

    if (name === 'run') {
      const s = Math.sin(phase);
      bodyRoot.position.y = 1.25 + Math.abs(s) * 0.1;
      torsoPivot.rotation.x = 0.14;
      leftLeg.rotation.x = s * 0.55;
      rightLeg.rotation.x = -s * 0.55;
      leftArm.shoulder.rotation.x = -s * 0.6;
      rightArm.shoulder.rotation.x = s * 0.6;
      leftArm.elbow.rotation.x = -0.45;
      rightArm.elbow.rotation.x = -0.45;
    } else if (name === 'lookout') {
      torsoPivot.rotation.x = 0.04;
      headPivot.rotation.x = -0.06;
      leftArm.shoulder.rotation.z = -0.1;
      rightArm.shoulder.rotation.z = 0.12;
      leftArm.elbow.rotation.x = -0.18;
      rightArm.elbow.rotation.x = -0.22;
    } else if (name === 'reachApple') {
      // phase 0 = standing looking down at apple; phase 1 = leaning & reaching arm right onto the apple!
      const k = Math.max(0, Math.min(1, phase));
      bodyRoot.position.y = 1.25 - k * 0.18;
      torsoPivot.rotation.x = 0.18 + k * 0.28;
      headPivot.rotation.x = 0.22;
      leftArm.shoulder.rotation.z = -0.15;
      rightArm.shoulder.rotation.x = -0.45 - k * 0.72;
      rightArm.shoulder.rotation.z = -0.14 * k;
      rightArm.elbow.rotation.x = -0.25 + k * 0.18;
    } else if (name === 'combat') {
      // phase 0 = low guarded stance; phase 1 = shield snaps up to parry club & sword sweeps
      const k = Math.max(0, Math.min(1, phase));
      bodyRoot.position.y = 1.06;
      leftLeg.rotation.x = -0.28;
      rightLeg.rotation.x = 0.32;
      torsoPivot.rotation.x = 0.18 - k * 0.12;
      torsoPivot.rotation.y = -0.22 + k * 0.26;
      // Left arm brings wooden shield squarely across chest/front!
      leftArm.shoulder.rotation.x = -0.85 - k * 0.55;
      leftArm.shoulder.rotation.z = 0.42 + k * 0.18;
      leftArm.elbow.rotation.x = -0.45;
      // Right arm holds traveler's sword poised and slashes on parry
      rightArm.shoulder.rotation.x = -0.45 - k * 0.65;
      rightArm.shoulder.rotation.z = 0.35 - k * 0.2;
      rightArm.elbow.rotation.x = -0.35;
    } else if (name === 'crouchWarm') {
      // Snowbank crouch: boots planted firmly in snow, shoulders hunched, BOTH hands clasped close together near fire!
      const rub = Math.sin(phase) * 0.08;
      bodyRoot.position.y = 0.92;
      leftLeg.rotation.x = -0.26;
      rightLeg.rotation.x = -0.18;
      torsoPivot.rotation.x = 0.36;
      headPivot.rotation.x = 0.24;
      // Bring both upper arms forward & forearms angled inward so hands meet cleanly in front of chest
      leftArm.shoulder.rotation.set(-1.12 + rub, 0.28, 0.36);
      leftArm.elbow.rotation.set(-0.62, 0.35, 0.38);
      rightArm.shoulder.rotation.set(-1.12 - rub, -0.28, -0.36);
      rightArm.elbow.rotation.set(-0.62, -0.35, -0.38);
    } else if (name === 'eatApple') {
      // phase 0..1: lifts roasted apple right to mouth and munches happily!
      const k = Math.max(0, Math.min(1, phase));
      const munch = k > 0.35 ? Math.sin((k - 0.35) * Math.PI * 6) : 0;
      bodyRoot.position.y = 1.25;
      torsoPivot.rotation.x = 0.06;
      headPivot.rotation.x = 0.08 + munch * 0.14;
      leftArm.shoulder.rotation.z = -0.14;
      rightArm.shoulder.rotation.set(-1.35 * Math.min(1, k * 2.4), -0.25, -0.25);
      rightArm.elbow.rotation.set(-1.15 * Math.min(1, k * 2.4) + munch * 0.18, 0, -0.32);
    } else if (name === 'drawWeapon') {
      // Brisk unsheathing motion pulling shield & sword out into combat stance
      const k = Math.max(0, Math.min(1, phase));
      bodyRoot.position.y = 1.25 - k * 0.19;
      leftLeg.rotation.x = -0.28 * k;
      rightLeg.rotation.x = 0.32 * k;
      torsoPivot.rotation.x = 0.18 * k;
      torsoPivot.rotation.y = -0.22 * k;
      leftArm.shoulder.rotation.set(-0.85 * k, 0, 0.42 * k);
      leftArm.elbow.rotation.x = -0.45 * k;
      rightArm.shoulder.rotation.set(-0.45 * k, 0, 0.35 * k);
      rightArm.elbow.rotation.x = -0.35 * k;
    } else if (name === 'slash') {
      // Decisive sword follow-through slash knocking down the Bokoblin!
      const k = Math.max(0, Math.min(1, phase));
      const swing = Math.sin(k * Math.PI);
      bodyRoot.position.y = 1.04;
      leftLeg.rotation.x = -0.36;
      rightLeg.rotation.x = 0.42;
      torsoPivot.rotation.x = 0.22;
      torsoPivot.rotation.y = -0.35 + k * 0.85;
      leftArm.shoulder.rotation.set(-0.95, 0, 0.58);
      leftArm.elbow.rotation.x = -0.5;
      rightArm.shoulder.rotation.set(-1.75 + k * 1.45, -0.35 + k * 0.75, 0.65 - swing * 1.2);
      rightArm.elbow.rotation.x = -0.22;
    } else if (name === 'reachTorch') {
      // Leaning forward, extending the torch head slightly forward-up directly into the campfire flames!
      const k = Math.max(0, Math.min(1, phase));
      bodyRoot.position.y = 1.04;
      leftLeg.rotation.x = -0.22;
      rightLeg.rotation.x = 0.22;
      torsoPivot.rotation.x = 0.30;
      headPivot.rotation.x = 0.16;
      leftArm.shoulder.rotation.set(-0.52, 0, 0.18);
      rightArm.shoulder.rotation.set(-0.78 - k * 0.18, -0.14, -0.06);
      rightArm.elbow.rotation.x = -0.22;
    } else if (name === 'carryTorch') {
      // Running briskly up the snowy trail holding the burning torch straight UPRIGHT in front (flame on top!)
      const s = Math.sin(phase);
      bodyRoot.position.y = 1.25 + Math.abs(s) * 0.1;
      torsoPivot.rotation.x = 0.10;
      leftLeg.rotation.x = s * 0.56;
      rightLeg.rotation.x = -s * 0.56;
      leftArm.shoulder.rotation.x = -s * 0.58;
      leftArm.elbow.rotation.x = -0.45;
      rightArm.shoulder.rotation.set(-0.96 + Math.sin(phase * 0.5) * 0.06, 0, 0.14);
      rightArm.elbow.rotation.x = -0.46;
    } else if (name === 'glider') {
      // Both arms raised straight overhead grasping the SAME horizontal glider bar!
      bodyRoot.position.y = 1.20;
      torsoPivot.rotation.x = -0.10;
      headPivot.rotation.x = -0.12;
      leftLeg.rotation.x = 0.24 + Math.sin(phase) * 0.06;
      rightLeg.rotation.x = 0.36 - Math.sin(phase) * 0.06;
      // Raise shoulders ~165 deg overhead and angle slightly inward toward the bar grips
      leftArm.shoulder.rotation.set(0.08, 0, -2.92);
      leftArm.elbow.rotation.set(-0.18, 0, -0.08);
      rightArm.shoulder.rotation.set(0.08, 0, 2.92);
      rightArm.elbow.rotation.set(-0.18, 0, 0.08);
    }
  }

  setPose('lookout', 0);
  root.userData = {
    bodyRoot, torsoPivot, headPivot, leftLeg, rightLeg, leftArm, rightArm,
    shieldMesh, swordMesh, slateCard, torchGroup, torchFlameA, torchFlameB, heldAppleMesh,
    setPose, setEquip, updateTorchFlame,
  };
  return root;
}

// ---------------------------------------------------------------------------
// 2. MYSTERIOUS OLD MAN + KING RHOAM SPIRIT (Page 2 & Page 5)
// ---------------------------------------------------------------------------
export function createOldManPuppet(paper, { seed = 60, seated = false, revealableKing = false } = {}) {
  const root = new THREE.Group();
  root.name = 'OldManPuppet';

  const bodyH = seated ? 2.65 : 3.35;

  // Heavy hooded cloak body (front + side depth T-card)
  const cloakPts = [
    [-0.78, 0], [0.78, 0], [0.68, bodyH * 0.62], [0.54, bodyH * 0.84], [-0.54, bodyH * 0.84], [-0.68, bodyH * 0.62],
  ];
  const cloakFront = makeCard(cloakPts, {
    ...BASE_CARD, paper, seed: seed + 1,
    paint: (P) => {
      P.gradient('#695d4c', '#4c4236', 0.35);
      // Warm mantle folds & rope belt
      P.layer((g) => {
        g.beginPath(); g.moveTo(-0.56, bodyH * 0.82); g.lineTo(0.56, bodyH * 0.82); g.lineTo(0.68, bodyH * 0.56); g.lineTo(0, bodyH * 0.46); g.lineTo(-0.68, bodyH * 0.56); g.closePath(); g.fill();
      }, '#7d6e59', { lip: 0.85, rim: 0.6, depth: 0.7 });
      P.layer((g) => { g.fillRect(-0.66, bodyH * 0.36, 1.32, 0.16); }, '#9e8863', { lip: 0.75, depth: 0.55 });
    },
  });
  cloakFront.position.z = 0.05;
  root.add(cloakFront);

  const cloakSide = makeCard([[-0.38, 0], [0.38, 0], [0.28, bodyH * 0.78], [-0.28, bodyH * 0.78]], {
    ...BASE_CARD, paper, seed: seed + 2,
    paint: (P) => { P.gradient('#5b5042', '#42392e', 0.3); },
  });
  cloakSide.rotation.y = Math.PI / 2;
  cloakSide.position.z = -0.22;
  root.add(cloakSide);

  // Head pivot (turns smoothly toward Link on Page 2!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, bodyH * 0.80, 0.06);
  root.add(headPivot);

  // Face & layered full white beard
  const faceCard = makeCard([
    [-0.36, -0.35], [0.36, -0.35], [0.42, 0.25], [0.32, 0.72], [-0.32, 0.72], [-0.42, 0.25],
  ], {
    ...BASE_CARD, paper, seed: seed + 3,
    paint: (P) => {
      P.gradient('#dfb38b', '#c9976f', 0.3);
      // Warm eyes & heavy white eyebrows
      P.draw((g) => {
        g.fillStyle = '#2d2219';
        g.beginPath(); g.arc(-0.14, 0.34, 0.04, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(0.14, 0.34, 0.04, 0, Math.PI * 2); g.fill();
      });
      P.layer((g) => {
        g.fillRect(-0.26, 0.42, 0.20, 0.07);
        g.fillRect(0.06, 0.42, 0.20, 0.07);
      }, '#efe8d4', { lip: 0.85, depth: 0.5 });
      // Thick flowing white beard & mustache
      P.layer((g) => {
        g.beginPath();
        g.moveTo(-0.36, 0.24); g.quadraticCurveTo(0, -0.44, 0.36, 0.24);
        g.lineTo(0.24, 0.14); g.lineTo(-0.24, 0.14); g.closePath(); g.fill();
      }, '#f1ead7', { lip: 0.9, rim: 0.6, depth: 0.8 });
    },
  });
  faceCard.position.z = 0.06;
  headPivot.add(faceCard);

  // Layered Hood Brim (on Page 5 this entire hood flap hinges back to reveal King Rhoam!)
  const hoodFlipPivot = new THREE.Group();
  hoodFlipPivot.position.set(0, 0.74, -0.02);
  headPivot.add(hoodFlipPivot);

  const hoodPts = [
    [-0.58, -0.68], [-0.42, -0.72], [-0.38, -0.22], [0, -0.10], [0.38, -0.22], [0.42, -0.72],
    [0.58, -0.68], [0.56, -0.06], [0.32, 0.24], [-0.32, 0.24], [-0.56, -0.06],
  ];
  const hoodCard = makeCard(hoodPts, {
    ...BASE_CARD, paper, seed: seed + 4, thickness: 0.075,
    paint: (P) => {
      P.gradient('#5b5040', '#3f362b', 0.4);
      P.layer((g) => {
        g.beginPath(); g.moveTo(-0.54, -0.12); g.quadraticCurveTo(0, 0.12, 0.54, -0.12);
        g.lineTo(0.46, -0.24); g.quadraticCurveTo(0, -0.04, -0.46, -0.24); g.closePath(); g.fill();
      }, '#766852', { lip: 0.9, depth: 0.65 });
    },
  });
  hoodCard.position.z = 0.18;
  hoodFlipPivot.add(hoodCard);

  // Staff-holding / offering arm
  const armPivot = new THREE.Group();
  armPivot.position.set(0.56, bodyH * 0.68, 0.10);
  const armCard = makeCard([[-0.15, -0.65], [0.15, -0.65], [0.18, 0.1], [-0.18, 0.1]], {
    ...BASE_CARD, paper, seed: seed + 5,
    paint: (P) => {
      P.gradient('#6c5f4d', '#504538', 0.35);
      P.layer((g) => { g.beginPath(); g.arc(0, -0.58, 0.11, 0, Math.PI * 2); g.fill(); }, '#dfb38b', { lip: 0.8, depth: 0.45 });
    },
  });
  armPivot.add(armCard);
  root.add(armPivot);

  // ---- Optional King Rhoam Luminous Spirit Layer (revealed behind flipped hood on Page 5!) ----
  let kingSpirit = null;
  if (revealableKing) {
    kingSpirit = new THREE.Group();
    kingSpirit.position.set(0, 0, -0.26);
    kingSpirit.visible = false;

    const spiritPts = [
      [-1.08, 0], [1.08, 0], [1.18, 2.2], [0.76, 3.15], [0.46, 3.85],
      [0.34, 4.35], [0.16, 4.10], [0, 4.46], [-0.16, 4.10], [-0.34, 4.35], // Golden crown spires!
      [-0.46, 3.85], [-0.76, 3.15], [-1.18, 2.2],
    ];
    const spiritCard = makeCard(spiritPts, {
      ...BASE_CARD, paper, seed: seed + 12, thickness: 0.065, glowColor: '#7be2ff', glow: 1.15,
      paint: (P) => {
        P.gradient('#8dd8e8', '#4d8ca8', 0.3);
        // Regal golden mantle & crown detail
        P.layer((g) => {
          g.beginPath(); g.moveTo(-0.34, 4.35); g.lineTo(-0.16, 4.10); g.lineTo(0, 4.46); g.lineTo(0.16, 4.10); g.lineTo(0.34, 4.35);
          g.lineTo(0.36, 3.88); g.lineTo(-0.36, 3.88); g.closePath(); g.fill();
        }, '#f3d17a', { lip: 0.9, depth: 0.65 });
        // Royal crest & shoulder trim
        P.layer((g) => {
          g.beginPath(); g.moveTo(-0.92, 2.75); g.lineTo(0.92, 2.75); g.lineTo(0.68, 2.2); g.lineTo(-0.68, 2.2); g.closePath(); g.fill();
        }, '#d6b667', { lip: 0.85, depth: 0.6 });
        P.glow((g) => {
          g.beginPath(); g.ellipse(0, 2.6, 0.85, 1.55, 0, 0, Math.PI * 2); g.fill();
        });
      },
    });
    kingSpirit.add(spiritCard);
    root.add(kingSpirit);
  }

  root.userData = { headPivot, hoodFlipPivot, armPivot, kingSpirit };
  return root;
}

// ---------------------------------------------------------------------------
// 3. RED BOKOBLIN — Distinct Ears, Snout, Horn & Club Arm (Page 3)
// ---------------------------------------------------------------------------
export function createBokoblinPuppet(paper, { seed = 90, role = 'attacker' } = {}) {
  const root = new THREE.Group();
  root.name = `Bokoblin_${role}`;

  const bodyRoot = new THREE.Group();
  bodyRoot.position.y = 0.85;
  root.add(bodyRoot);

  // Short sturdy legs
  for (const sx of [-0.24, 0.24]) {
    const leg = makeCard([[-0.15, -0.85], [0.15, -0.85], [0.16, 0.05], [-0.16, 0.05]], {
      ...BASE_CARD, paper, seed: seed + (sx < 0 ? 1 : 2),
      paint: (P) => { P.gradient('#c64b3b', '#983326', 0.35); },
    });
    leg.position.set(sx, 0, -0.02);
    bodyRoot.add(leg);
  }

  // Torso with tattered loincloth
  const torso = makeCard([[-0.48, -0.14], [0.48, -0.14], [0.44, 0.82], [-0.44, 0.82]], {
    ...BASE_CARD, paper, seed: seed + 3,
    paint: (P) => {
      P.gradient('#d4523f', '#a63628', 0.4);
      P.layer((g) => { g.fillRect(-0.50, -0.16, 1.0, 0.32); }, '#6b5740', { lip: 0.8, depth: 0.6 });
      P.layer((g) => { g.fillRect(-0.50, 0.08, 1.0, 0.11); }, '#8f7553', { lip: 0.75, depth: 0.5 });
    },
  });
  torso.position.z = 0.04;
  bodyRoot.add(torso);

  // Iconic Bokoblin Head: HUGE flared pointed ears + curved central horn + wide snout + bright yellow eyes!
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.82, 0.08);
  bodyRoot.add(headPivot);

  const bokoHeadPts = [
    [-0.36, 0.02], [0.36, 0.02], [0.46, 0.28],
    [1.06, 0.56], [0.96, 0.74], [0.44, 0.62], // Huge right ear!
    [0.24, 0.84], [0.06, 1.24], [-0.08, 1.22], [-0.06, 0.86], // Curved top horn!
    [-0.44, 0.62], [-0.96, 0.74], [-1.06, 0.56], // Huge left ear!
    [-0.46, 0.28],
  ];
  const headCard = makeCard(bokoHeadPts, {
    ...BASE_CARD, paper, seed: seed + 4,
    paint: (P) => {
      P.gradient('#dc5a46', '#ad3a2a', 0.4);
      // Darker horn tip
      P.layer((g) => {
        g.beginPath(); g.moveTo(-0.08, 0.84); g.lineTo(0.18, 0.84); g.lineTo(0.06, 1.26); g.lineTo(-0.09, 1.23); g.closePath(); g.fill();
      }, '#3f3530', { lip: 0.85, depth: 0.6 });
      // Inner ear hollows
      P.layer((g) => {
        g.beginPath(); g.moveTo(0.50, 0.40); g.lineTo(0.94, 0.60); g.lineTo(0.52, 0.56); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(-0.50, 0.40); g.lineTo(-0.94, 0.60); g.lineTo(-0.52, 0.56); g.closePath(); g.fill();
      }, '#8e2d22', { lip: 0.5, depth: 0.5 });
      // Prominent long pig-like snout
      P.layer((g) => { g.beginPath(); g.ellipse(0, 0.24, 0.22, 0.14, 0, 0, Math.PI * 2); g.fill(); }, '#e87f68', { lip: 0.9, depth: 0.65 });
      P.draw((g) => {
        // Nostrils
        g.fillStyle = '#4e1d16';
        g.beginPath(); g.arc(-0.07, 0.25, 0.032, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(0.07, 0.25, 0.032, 0, Math.PI * 2); g.fill();
        // Big mischievous yellow eyes
        g.fillStyle = '#ffe072';
        g.beginPath(); g.arc(-0.20, 0.48, 0.085, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(0.20, 0.48, 0.085, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#241410';
        g.beginPath(); g.arc(-0.19, 0.48, 0.038, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(0.19, 0.48, 0.038, 0, Math.PI * 2); g.fill();
      });
    },
  });
  headPivot.add(headCard);

  // Left waving / balancing arm
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.50, 0.70, 0.06);
  leftArmPivot.add(makeCard([[-0.12, -0.62], [0.12, -0.62], [0.14, 0.06], [-0.14, 0.06]], {
    ...BASE_CARD, paper, seed: seed + 5,
    paint: (P) => { P.gradient('#d4523f', '#a63628', 0.35); },
  }));
  bodyRoot.add(leftArmPivot);

  // Right arm holding a gnarled wooden Boko Club!
  const clubArmPivot = new THREE.Group();
  clubArmPivot.position.set(0.50, 0.72, 0.08);
  clubArmPivot.add(makeCard([[-0.12, -0.62], [0.12, -0.62], [0.14, 0.06], [-0.14, 0.06]], {
    ...BASE_CARD, paper, seed: seed + 6,
    paint: (P) => { P.gradient('#d4523f', '#a63628', 0.35); },
  }));

  let clubMesh = null;
  if (role === 'attacker' || role === 'peek' || role === 'lookout') {
    const clubPts = [
      [-0.08, -0.18], [0.08, -0.18], [0.14, 0.45], [0.28, 0.95], [0.22, 1.38], [0.0, 1.48], [-0.24, 1.32], [-0.26, 0.88], [-0.12, 0.42],
    ];
    clubMesh = makeCard(clubPts, {
      ...BASE_CARD, paper, seed: seed + 7, thickness: 0.075,
      paint: (P) => {
        P.gradient('#855c38', '#5c3c20', 0.35);
        P.draw((g) => {
          g.fillStyle = '#3d2614';
          g.beginPath(); g.arc(0.06, 1.08, 0.07, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(-0.08, 0.76, 0.055, 0, Math.PI * 2); g.fill();
        });
      },
    });
    clubMesh.position.set(0.04, -0.58, 0.08);
    clubMesh.rotation.z = -0.35;
    clubArmPivot.add(clubMesh);
  }
  bodyRoot.add(clubArmPivot);

  // Separate dropped club resting flat on the ground when Bokoblin panics & drops weapon!
  const droppedClub = clubMesh ? clubMesh.clone() : null;
  if (droppedClub) {
    droppedClub.visible = false;
    droppedClub.rotation.set(-Math.PI / 2, 0.4, 0.8);
    droppedClub.position.set(0.35, 0.12, 0.35);
    root.add(droppedClub);
  }

  root.userData = { bodyRoot, headPivot, leftArmPivot, clubArmPivot, clubMesh, droppedClub };
  return root;
}
