import * as T from 'three';

// All printed stock is cut to its drawn silhouette. Each joint carries its own
// piece; the thicker concertina cores sit behind the illustrated front layer.
const paperLibrary = new Map();
const sailLibrary = new Map();
const EDGE = new T.MeshStandardMaterial({ color: '#9b7956', roughness: 1 });
const C = {
  hair: '#cf982e', sun: '#edd063', darkHair: '#926723', skin: '#e3aa76',
  skinLight: '#f2c89b', skinDark: '#bb805c', eye: '#31505b', ivory: '#e6d9ae',
  linen: '#cabb90', ink: '#4e493b', brown: '#79553b', dark: '#493e36',
  sage: '#808060', leather: '#a16e43', brass: '#d0aa63'
};
function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  parent?.add(node);
  return node;
}
const line = (path, color, width = 3) => ({ path, color, width });
const ellipse = (cx,cy,rx,ry) =>
  `M ${cx-rx} ${cy} Q ${cx-rx} ${cy-ry} ${cx} ${cy-ry} Q ${cx+rx} ${cy-ry} ${cx+rx} ${cy} Q ${cx+rx} ${cy+ry} ${cx} ${cy+ry} Q ${cx-rx} ${cy+ry} ${cx-rx} ${cy} Z`;
const fill = (path, color) => ({ path, color });

function outline(path) {
  const shape = new T.Shape();
  const commands = path.match(/[MLQCZ][^MLQCZ]*/g);
  for (const command of commands) {
    const pts = (command.slice(1).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    for (let i = 1; i < pts.length; i += 2) pts[i] = 100 - pts[i];
    switch (command[0]) {
      case 'M': shape.moveTo(...pts); break;
      case 'L': shape.lineTo(...pts); break;
      case 'Q': shape.quadraticCurveTo(...pts); break;
      case 'C': shape.bezierCurveTo(...pts); break;
      case 'Z': shape.closePath(); break;
    }
  }
  return shape;
}

function printedTexture(path, color, motifs) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const g = canvas.getContext('2d');
  g.scale(1.92, 1.92);
  g.fillStyle = color;
  g.fillRect(0, 0, 100, 100);
  g.save();
  g.clip(new Path2D(path));
  for (const m of motifs) {
    const region = new Path2D(m.path);
    if (m.width) {
      g.lineWidth = m.width;
      g.strokeStyle = m.color;
      g.lineJoin = g.lineCap = 'round';
      g.stroke(region);
    } else {
      g.shadowColor = 'rgba(87, 53, 27, .23)';
      g.shadowBlur = 1.4;
      g.shadowOffsetY = 1.1;
      g.fillStyle = m.color;
      g.fill(region);
      g.shadowColor = 'transparent';
    }
  }
  g.translate(0.6,1.1);
  g.lineWidth = 1.25;
  g.strokeStyle = 'rgba(255,245,199,.52)';
  g.stroke(new Path2D(path));
  g.restore();
  // A light speckle, not a dark mottled texture, keeps the faces readable.
  let seed = 824;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for (let n = 0; n < 370; n++) {
    g.fillStyle = n%2 ? '#fff8d61c' : '#4f372716';
    g.fillRect(random()*100, random()*100, .24+random()*.6, .2+random()*.3);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function card(parent, key, path, base, motifs, x, y, z, width, height, depth = .055) {
  if (!paperLibrary.has(key)) {
    const geo = new T.ExtrudeGeometry(outline(path), {
      depth: 1, bevelEnabled: false, curveSegments: 7
    });
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, pos.getX(j)/100, pos.getY(j)/100);
    geo.translate(-50,-50,-.5);
    const material = new T.MeshStandardMaterial({
      map: printedTexture(path,base,motifs), roughness: 1
    });
    paperLibrary.set(key, [geo, [material, EDGE]]);
  }
  const mesh = new T.Mesh(...paperLibrary.get(key));
  mesh.position.set(x,y,z);
  mesh.scale.set(width/100,height/100,depth);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const sleeveShape = 'M 20 6 Q 47 -3 78 9 L 92 78 L 72 91 L 13 99 L 5 74 Z';
const bootShape = 'M 24 7 L 76 3 L 80 57 Q 81 68 94 76 L 97 91 Q 84 99 21 97 L 8 87 L 16 65 Z';
const palmShape = 'M 31 3 Q 55 -3 73 12 L 74 54 Q 93 45 96 60 L 76 88 Q 62 99 33 95 Q 17 89 18 73 L 21 32 Z';
const faceShape = 'M 14 30 Q 14 8 46 7 Q 75 4 89 28 L 90 53 L 84 79 L 64 92 Q 51 103 37 94 L 18 80 L 11 54 Z';
const torchShape = 'M 4 9 L 90 1 L 98 86 L 26 99 Z';
const wrapPath = 'M 6 51 L 95 30 L 96 40 L 10 62 Z';
const hem = 'M 6 74 L 51 83 L 90 71 L 91 80 L 49 93 L 5 84 Z';

function makeArm(body, side) {
  const shoulder = group(body, side*.282,1.07,.05);
  const elbow = group(shoulder,0,-.255,.045);
  card(shoulder,'link-sleeve',sleeveShape,C.ivory,[
    fill(hem,C.linen),line('M 15 21 L 20 61','#afad86',3)
  ],0,-.14,0,.25,.32,.13);
  card(elbow,'link-wrist','M 21 0 L 78 4 L 82 47 L 72 89 L 24 94 L 14 43 Z',C.skin,[
    fill('M 14 32 L 83 27 L 82 75 L 20 84 Z',C.leather),fill(wrapPath,C.ivory)
  ],0,-.11,.022,.15,.26,.085);
  const palm = group(elbow,0,-.235,.05);
  card(palm,'link-hand',palmShape,C.skinLight,[
    fill('M 24 76 Q 48 92 81 70 L 78 94 L 27 100 Z',C.skin)
  ],0,-.035,.015,.17,.17,.09);
  return { shoulder,elbow,palm };
}
function makeLeg(body,side) {
  const hip = group(body,side*.125,.62,-.025);
  const knee = group(hip,0,-.26,.015);
  card(hip,'link-trousers','M 10 5 L 86 7 L 88 71 L 67 96 L 15 93 L 8 58 Z','#94876b',[
    fill('M 13 45 L 71 62 L 62 73 L 9 65 Z','#aa9b7a')],0,-.13,0,.205,.34,.14);
  card(knee,'link-boots',bootShape,C.brown,[
    fill('M 13 13 L 85 5 L 83 25 L 11 34 Z',C.leather),fill('M 7 83 Q 48 93 94 80 L 98 94 L 9 99 Z',C.dark),
    line('M 25 39 L 69 30 M 25 48 L 68 39','#ccaf80',3)
  ],0,-.15,.02,.21,.34,.16);
  return {hip,knee};
}

function makeHero() {
  const actor=group(), body=group(actor), head=group(body,0,1.42,.035);
  card(body,'link-neck',faceShape,C.skin,[],0,1.20,0,.24,.22,.12);
  card(body,'link-back-tunic','M 17 8 L 59 2 L 85 10 L 84 55 L 96 86 L 65 99 L 6 89 L 17 55 Z',C.linen,[
    fill('M 15 13 L 83 68 L 78 76 L 11 23 Z',C.brown),fill(hem,C.ivory)
  ],0,.876,-.09,.65,.79,.18);
  card(body,'link-tunic','M 21 8 L 40 3 L 51 14 L 62 3 L 82 10 L 85 47 L 96 85 L 63 97 L 49 90 L 33 98 L 4 88 L 15 52 Z',C.ivory,[
    fill('M 17 7 L 34 8 L 82 63 L 71 66 Z',C.brown),
    fill('M 11 62 L 87 60 L 90 73 L 9 75 Z',C.brown),
    fill('M 45 62 L 58 62 L 58 71 L 45 71 Z',C.brass),
    line('M 44 12 L 56 18 M 43 18 L 55 23',C.brown,3),fill(hem,C.linen),
  ],0,.883,.025,.62,.80,.14);
  const slate=card(body,'slate',torchShape,'#345457',[
    line('M 18 22 L 40 16 L 72 16 L 82 28 L 77 71 L 35 82 L 24 69 Z','#b59468',4),
    fill(ellipse(54,47,14,12),'#79c3bb'),fill(ellipse(54,47,6,8),'#2d6067')
  ],.252,.70,.145,.14,.235,.055);
  slate.rotation.z=-.20;
  // Separate cardstock hair cap and ponytail are visible from the opening rear view.
  card(head,'link-pony','M 25 11 Q 70 -2 93 23 L 80 51 L 79 79 L 44 97 L 44 69 L 17 80 L 21 45 L 5 52 Z',C.hair,[
    fill('M 25 21 L 77 13 L 84 28 L 20 38 Z','#367b80'),line('M 42 46 Q 36 65 28 74',C.sun,4)
  ],-.11,-.08,-.23,.36,.51,.17);
  card(head,'link-cap','M 4 45 Q 2 8 46 2 Q 89 -2 97 33 L 94 76 L 80 95 L 60 90 L 45 98 L 18 90 L 6 70 Z',C.hair,[
    fill('M 12 25 Q 35 5 63 11 Q 38 20 16 46 Z',C.sun),
    line('M 88 28 Q 82 64 63 83',C.darkHair,3), line('M 69 39 Q 58 70 43 83',C.darkHair,3)
  ],0,.01,-.07,.708,.60,.26);
  for(const side of [-1,1]){
    const ear=card(head,'link-ear','M 3 8 L 99 39 L 61 86 Q 38 97 29 78 Z',C.skinLight,[
      fill('M 18 24 L 74 44 L 42 66 Z',C.skinDark),
      fill(ellipse(50,78,9,9),'#67a8af')
    ],side*.33,-.017,.04,.285,.24,.075);
    ear.scale.x*= -side;
  }
  card(head,'link-face',faceShape,C.skinLight,[
    fill('M 10 56 L 24 51 Q 32 81 58 94 L 36 99 L 15 77 Z',C.skin),
    line('M 22 46 Q 31 39 42 44 M 59 44 Q 69 37 79 41',C.darkHair,4),
    fill('M 24 53 Q 32 45 43 51 Q 40 62 28 60 Z','#ffeed8'),
    fill('M 59 51 Q 66 44 78 49 Q 74 59 63 59 Z','#ffeed8'),
    fill(ellipse(35,54,4.6,6.2),C.eye),fill(ellipse(69,52,4.8,6.2),C.eye),
    line('M 50 59 L 47 66 L 51 68','#cd966d',2.5),line('M 47 78 Q 53 80 60 76','#975f4b',2.8)
  ],0,-.034,.098,.63,.57,.14);
  card(head,'link-fringe','M 2 48 Q 3 15 36 7 Q 58 -3 77 7 L 89 2 L 86 14 Q 98 27 98 47 L 92 80 L 85 61 L 81 77 L 77 39 Q 64 54 44 59 L 55 38 Q 45 51 28 60 L 35 44 L 17 73 L 15 91 L 5 77 Z',C.hair,[
    fill('M 9 37 Q 24 12 47 11 Q 27 23 12 48 Z',C.sun),
    fill('M 38 35 Q 52 13 72 11 Q 66 25 43 43 Z',C.sun),
    line('M 73 24 Q 69 38 60 45',C.darkHair,2.1),line('M 16 55 L 13 71',C.sun,2.6)
  ],0,.081,.174,.707,.55,.085);
  const arms=[makeArm(body,-1),makeArm(body,1)],legs=[makeLeg(body,-1),makeLeg(body,1)];
  return {actor,body,head,arms,legs};
}

function makeElder() {
  const actor=group(), figure=group(actor), head=group(figure,0,1.30,.06);
  card(figure,'elder-cloak','M 39 4 L 64 5 Q 86 18 87 56 L 99 94 L 79 98 L 61 93 L 43 99 L 6 94 L 17 60 L 20 28 Z','#66513d',[
    fill('M 40 9 L 22 79 L 8 94 L 31 96 L 48 53 Z','#887554'),
    fill('M 65 8 L 79 29 L 79 78 L 63 92 L 53 89 Z','#4d4538'),
    line('M 16 83 Q 45 93 86 83','#b99c6c',4),line('M 51 26 L 42 48 L 58 57 L 47 75','#a08251',3)
  ],0,.7,0,.97,1.41,.28);
  card(figure,'elder-shoulders','M 20 14 L 48 4 L 73 9 L 98 68 L 84 85 L 53 71 L 36 89 L 3 70 Z','#897354',[
    fill('M 12 59 L 42 69 L 51 56 L 81 68 L 91 59 L 95 73 L 82 84 L 52 71 L 37 86 L 6 72 Z','#c0a070'),
    line('M 16 53 L 30 58 L 37 52 M 67 54 L 75 61 L 84 58','#d0b382',3)
  ],0,1.05,.09,.94,.55,.17);
  const sleeve=card(figure,'elder-arm',sleeveShape,'#756448',[fill(hem,'#bd9f6c')],.33,.84,.17,.28,.49,.13);
  sleeve.rotation.z=.36;
  card(figure,'elder-hand',palmShape,C.skin,[],.43,.66,.2,.16,.17,.08);
  card(head,'elder-beard','M 7 9 L 24 17 Q 48 26 72 13 L 95 7 L 91 43 L 77 66 L 75 80 L 61 76 L 45 99 L 34 80 L 19 84 L 22 66 L 8 49 Z','#ded3b4',[
    fill('M 10 24 L 32 45 L 39 73 L 44 85 L 35 75 L 18 66 Z','#b4af9c'),
    line('M 56 45 Q 62 59 53 77','#f6e7bf',4)
  ],0,-.16,.17,.59,.55,.10);
  card(head,'elder-face',faceShape,'#c99a74',[
    fill(ellipse(31,52,4,5),C.dark),fill(ellipse(67,51,4,5),C.dark),
    line('M 18 45 Q 27 36 42 43 M 57 43 Q 69 34 79 41','#dbcfac',6),
    fill('M 46 53 Q 55 47 61 64 L 49 71 L 39 65 Z','#dda981')
  ],0,.03,.135,.56,.49,.11);
  const hood=group(head,0,.19,.06);
  card(hood,'elder-hood','M 2 61 Q 6 29 33 15 L 61 1 L 83 27 L 97 59 L 98 97 L 84 83 L 78 54 L 57 38 L 35 41 L 22 58 L 18 86 L 2 98 Z','#61513f',[
    fill('M 5 65 Q 19 31 56 13 L 63 9 L 33 42 L 17 73 Z','#9f8760'),
    line('M 20 73 Q 31 35 55 35 Q 78 39 86 65','#b39b73',3.5)
  ],0,-.11,.16,.80,.77,.13);
  const crown=group(head,0,.24,-.01);
  card(crown,'king-crown','M 4 20 L 29 43 L 49 5 L 72 39 L 94 18 L 88 78 Q 48 91 13 78 Z','#ddba68',[
    fill('M 13 65 L 49 69 L 89 63 L 87 76 L 50 82 L 15 77 Z','#8c7250'),
    fill('M 43 49 L 51 38 L 58 50 L 51 61 Z','#68a4a4')
  ],0,.04,.10,.52,.31,.11);
  crown.visible=false;
  return {actor,figure,head,hood,crown};
}

function makeBok(variant) {
  const actor=group(), figure=group(actor);
  const red=['#ba5944','#ae5342','#9f4e40'][variant];
  for(const side of [-1,1]){
    card(figure,'bok-boot',bootShape,'#584539',[fill(hem,'#a37c53')],side*.19,.17,-.035,.27,.33,.17);
  }
  card(figure,'bok-shirt'+variant,'M 24 7 L 75 4 L 90 31 L 82 57 L 96 87 L 53 97 L 8 87 L 20 50 L 12 35 Z',red,[
    fill('M 15 63 L 83 60 L 91 87 L 58 98 L 13 90 Z','#6e5742'),
    fill('M 20 62 L 84 58 L 87 69 L 15 73 Z','#ccb779'),
    fill('M 33 16 L 75 55 L 64 61 L 22 25 Z','#896747')
  ],0,.61,0,.63,.88,.22);
  const head=group(figure,0,1.13,.06);
  for(const side of [-1,1]){
    const ear=card(head,'bok-ear'+variant,'M 2 8 Q 55 6 97 46 L 73 84 Q 22 72 2 8 Z',red,[
      fill('M 18 21 Q 50 20 81 48 L 67 65 Q 42 53 18 21 Z','#d29375')
    ],side*.41,.03,-.02,.48,.37,.08);
    ear.scale.x*=-side;
  }
  card(head,'bok-head'+variant,'M 10 29 Q 20 7 49 8 Q 83 6 94 35 L 86 70 Q 83 94 51 96 Q 18 96 12 72 Z',red,[
    fill('M 10 40 Q 26 40 43 52 L 28 55 L 13 48 Z','#773e35'),
    fill('M 57 50 Q 73 37 91 35 L 85 47 L 66 55 Z','#773e35'),
    fill(ellipse(31,53,8,8),'#eab97b'),fill(ellipse(70,50,8,8),'#eab97b'),
    fill(ellipse(32,54,3.5,5),'#467d94'),fill(ellipse(68,51,3.5,5),'#467d94')
  ],0,0,0,.70,.63,.20);
  card(head,'bok-snout','M 11 23 Q 27 5 58 13 Q 89 9 94 35 L 87 68 Q 57 91 21 75 L 8 55 Z','#d28b7a',[
    fill(ellipse(31,44,8,11),'#77473f'),fill(ellipse(67,44,8,11),'#77473f')
  ],0,-.13,.145,.39,.25,.14);
  for(const side of [-1,1]){
    const fang=card(head,'bok-fang','M 7 8 Q 56 26 84 82 L 45 95 Q 17 61 7 8 Z','#e8dcb9',[],side*.23,-.18,.17,.12,.17,.05);
    fang.scale.x*=-side;
  }
  card(head,'bok-horn','M 19 93 Q 40 53 58 11 L 72 2 Q 86 54 81 84 L 68 99 Z','#d6b27c',[
    line('M 36 64 L 78 70 M 50 44 L 78 48','#a0805b',6)
  ],.03,.34,-.02,.21,.31,.10);
  const arm=group(figure,-.29,.80,.12);
  card(arm,'bok-fist'+variant,palmShape,red,[fill(wrapPath,'#c4ab77')],0,-.15,.01,.22,.39,.12);
  card(figure,'bok-fist'+variant,palmShape,red,[fill(wrapPath,'#c4ab77')],.33,.63,.08,.24,.36,.14);
  if(variant===0) {
    const club=card(arm,'bok-club','M 30 5 L 68 0 L 90 14 L 86 35 L 58 63 L 51 98 L 31 96 L 38 61 L 13 33 L 12 17 Z','#835e42',[
      fill('M 25 17 L 43 9 L 39 40 L 29 46 L 19 33 Z','#ad8759'),line('M 44 74 L 58 76 M 41 82 L 55 84','#c2a16b',5)
    ],0,.12,.08,.36,.91,.15);
    club.rotation.z=.28;
  }
  return {actor,figure,head,arm};
}
function equip(hero) {
  const shield=card(hero.arms[0].palm,'travel-shield','M 4 16 Q 28 11 52 2 Q 75 11 96 16 L 88 64 Q 78 86 50 99 Q 21 88 12 62 Z','#906741',[
    fill('M 8 19 L 90 17 L 87 31 L 11 34 Z','#7d8179'),
    line('M 19 19 L 27 72 M 40 17 L 44 86 M 68 16 L 63 81 M 81 24 L 73 68','#ba8f5c',2.8),
    fill('M 29 47 L 51 31 L 72 47 L 52 71 Z','#daae66'),
    fill('M 40 47 L 51 41 L 60 48 L 51 60 Z','#48635e'),
    fill(ellipse(16,23,2,2),'#e8d3a0'),fill(ellipse(83,22,2,2),'#e8d3a0')
  ],-.015,-.02,.14,.415,.55,.085);
  const weapon=group(hero.arms[1].palm,0,0,.055);
  card(weapon,'traveler-blade','M 51 0 L 71 17 L 64 67 L 87 66 L 96 73 L 61 77 L 58 96 L 40 99 L 37 77 L 7 74 L 13 66 L 36 67 L 30 20 Z','#d3d9ce',[
    fill('M 51 2 L 70 18 L 63 66 L 50 68 Z','#889d9f'),
    fill('M 9 67 L 89 65 L 95 73 L 62 77 L 57 98 L 39 98 L 36 76 L 7 74 Z','#a88752'),
    line('M 42 82 L 55 84 M 42 87 L 55 89','#52483c',2.3)
  ],0,.31,0,.26,.91,.058);
  return {shield,weapon};
}
function canopyPaint() {
  const c=document.createElement('canvas'); c.width=768;c.height=288;
  const g=c.getContext('2d');
  g.scale(7.68,2.88);
  g.fillStyle='#af583f';g.fillRect(0,0,100,100);
  for(let j=0;j<10;j++){
    g.fillStyle=j%2?'#b96243':'#c37750';
    g.fillRect(j*10,0,10,100);
  }
  const draw = (path,color) => {g.fillStyle=color;g.fill(new Path2D(path));};
  draw('M0 0H100V20L87 27 72 18 51 27 29 18 13 27 0 19Z','#71624a');
  draw('M0 9L13 16 28 9 50 18 73 8 88 16 100 8V13L88 21 73 14 50 23 28 14 13 22 0 15Z','#e2b77a');
  draw('M0 70L13 84 24 73 36 85 49 72 62 85 74 73 88 84 100 70V100H0Z','#765945');
  draw('M0 77L13 89 24 79 36 91 49 79 62 91 74 79 88 89 100 77V82L88 95 74 84 62 97 49 85 36 97 24 84 13 95 0 82Z','#e2b77a');
  // A hand-printed winged sun describes a single connected sail across both ribs.
  draw('M48 55Q34 37 16 37L29 47 19 46 32 57 25 55 39 65 48 65Z','#e9c789');
  draw('M52 55Q66 37 84 37L71 47 81 46 68 57 75 55 61 65 52 65Z','#e9c789');
  draw('M50 30L55 45 51 55 46 44Z M44 52Q50 42 57 53Q51 66 44 52Z M46 63L50 58 54 63 50 74Z','#f1ce8a');
  g.strokeStyle='#e7ba75';g.lineWidth=.24;
  for(let j=1;j<10;j++) {g.beginPath();g.moveTo(j*10,0);g.lineTo(j*10,100);g.stroke();}
  let seed=44;
  for(let k=0;k<1500;k++){
    const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    g.fillStyle=r()<.5?'#ffe8ad22':'#543a2c1b';
    g.fillRect(r()*100,r()*100,.13,.18);
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshStandardMaterial({map:tex,roughness:1,side:T.DoubleSide});
  return mat;
}
function stick(a,b,rad,color,parent) {
  const delta=b.clone().sub(a);
  const mat=typeof color==='string'?new T.MeshStandardMaterial({color,roughness:1}):color;
  const obj=new T.Mesh(new T.CylinderGeometry(rad,rad,.999,5),mat);
  obj.scale.y=delta.length();
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  obj.position.copy(a).lerp(b,.5);
  obj.castShadow=true;
  parent.add(obj);return obj;
}
const v=(x,y,z)=>new T.Vector3(x,y,z);
function wingPoint(sign,u,forward){
  const x=2.02*u;
  const y=.04+.24*Math.sin(u*Math.PI)-.20*u*u;
  const zFront=.60-.36*u*u;
  const zBack=-.63+.43*u*u;
  return v(sign*x, y-(forward?0:.17),forward?zFront:zBack);
}
function makeGlider() {
  const rig=group(),wings=[],lines=[];
  const spar=new T.MeshStandardMaterial({color:'#a47c49',roughness:1});
  const cord=new T.MeshStandardMaterial({color:'#795e41',roughness:1});
  if(!sailLibrary.has('canopy')) sailLibrary.set('canopy',canopyPaint());
  const mat=sailLibrary.get('canopy');
  stick(v(-.44,0,0),v(.44,0,0),.034,spar,rig);
  for(const sign of [-1,1]){
    const wing=group(rig,0,.83,0);wings.push(wing);
    const positions=[],uvs=[],idx=[];
    const slices=6;
    for(let j=0;j<=slices;j++){
      const u=j/slices,a=wingPoint(sign,u,true),b=wingPoint(sign,u,false);
      positions.push(a.x,a.y,a.z,b.x,b.y,b.z);
      uvs.push(.5+sign*u*.5,1,.5+sign*u*.5,0);
      if(j>0){const k=2*j;idx.push(k-2,k-1,k,k,k-1,k+1);}
      if(j>0)stick(wingPoint(sign,(j-1)/slices,true),a,.021,spar,wing);
      if(j%2===0)stick(a,b,.012,spar,wing);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;wing.add(mesh);
    for(const forward of [true,false]){
      const tip=wingPoint(sign,.82,forward),base=v(sign*.39,0,0);
      const thread=stick(base,tip.clone().add(wing.position),.015,cord,rig);
      lines.push({tip,base,thread,wing});
    }
  }
  const up=v(0,1,0),end=v(0,0,0),d=v(0,0,0);
  function setFold(openness) {
    wings.forEach((w,i)=>{w.rotation.z=(i?1:-1)*(1-openness)*1.38;});
    for(const {tip,base,thread,wing} of lines){
      end.copy(tip).applyQuaternion(wing.quaternion).add(wing.position);
      d.copy(end).sub(base);
      thread.scale.y=d.length();
      thread.position.copy(base).lerp(end,.5);
      thread.quaternion.setFromUnitVectors(up,d.normalize());
    }
  }
  return {rig,setFold};
}
const smooth=(n)=>{ const x=T.MathUtils.clamp(n,0,1); return x*x*(3-2*x); };
const envelope=(p)=>Math.sin(Math.PI*T.MathUtils.clamp(p,0,1));
function setArm(arm,shoulder,elbow,lean=0) {
  arm.shoulder.rotation.set(lean,0,shoulder);
  arm.elbow.rotation.set(0,0,elbow);
}
function setLeg(leg,stride,bend) {
  leg.hip.rotation.x=stride;leg.knee.rotation.x=bend;
}
function mount(ctx,obj,x,z,y=0) {
  const base=group();
  base.add(obj);
  ctx.place(base,x,z,{y,side:x<0?'left':'right'});
}
function createStaff() {
  const staff=group();
  card(staff,'elder-staff','M 39 100 L 45 36 L 41 23 L 57 8 L 77 5 L 87 12 L 64 16 L 59 27 L 61 38 L 49 99 Z','#896344',[
    line('M 51 35 L 47 72','#d0a876',4)
  ],0,.72,0,.61,1.46,.08);
  return staff;
}

export function buildActors(i,ctx) {
  const targets={},hero=makeHero();
  const pos=[[-1.6,1.4,1],[.7,2,0],[-1.1,1.4,0],[-.9,1.8,0],[-2.9,.8,1.2]][i];
  mount(ctx,hero.actor,...pos);
  if(i===0) targets.link=hero.actor;
  let elder=null, foes=[], gear=null, glider=null;
  if(i===1 || i===4) {
    elder=makeElder();
    const staff=createStaff();
    elder.actor.add(staff);
    staff.position.set(i===1?-.48:-.53,0,.05);
    staff.rotation.z=-.10;
    if(i===1)mount(ctx,elder.actor,-2.2,1.2);
    else {mount(ctx,elder.actor,-4.6,0,1.2);targets.elder=elder.actor;}
  }
  if(i===2) {
    gear=equip(hero);targets.fight=hero.actor;
    [[1.3,.8],[3,-.7],[5,-2]].forEach(([x,z],j)=>{
      const foe=makeBok(j);
      foe.actor.scale.setScalar([.99,.91,.82][j]);
      mount(ctx,foe.actor,x,z);foes.push(foe);
    });
    // One shared combat target lets both front guards answer the same interaction.
    targets.scout=foes[2].actor;
    targets.fightEnemy=foes[0].actor;
    targets.fightGuard=foes[1].actor;
  }
  if(i===4){
    glider=makeGlider();
    mount(ctx,glider.rig,...pos);
    targets.glider=glider.rig;
  }
  let walked=false;
  function update(t,state) {
    const {action,progress=0}=state;
    const p=T.MathUtils.clamp(progress,0,1);
    const sway=Math.sin(t*1.6);
    // Pivots are measured from the sole and set every frame: reversing the page
    // never leaves a weapon floating at its last world-space position.
    const [a,b]=hero.arms,[l,r]=hero.legs;
    let bounce=0;
    if(i===0){
      if(action==='link')walked=true;
      const s=action==='link'?smooth(p):walked?1:0;
      const stride=action==='link'?Math.sin(p*Math.PI*5)*envelope(p):0;
      hero.actor.rotation.y=2.54;
      hero.actor.position.set(-.60+.77*s,.035*Math.abs(stride),-.36+.26*s);
      hero.head.rotation.y=.16*Math.sin(s*Math.PI*.8);
      hero.head.rotation.x=-.035*s;
      setArm(a,-.10,.08,-.29*stride);setArm(b,.13,-.08,.29*stride);
      setLeg(l,.29*stride,Math.max(0,-stride)*.19);setLeg(r,-.29*stride,Math.max(0,stride)*.19);
    } else if(i===1) {
      const reach=action==='apple'?Math.min(smooth(p/.36),smooth((1-p)/.40)):0;
      hero.actor.rotation.y=-.85;
      hero.head.rotation.set(.14+.1*reach,-.16,0);
      hero.body.rotation.z=.04+.12*reach;
      hero.actor.position.x=-.54*reach;
      setArm(a,-.18-.91*reach,-.22-.38*reach,-.2-.38*reach);
      setArm(b,.08,-.13);
      elder.actor.rotation.y=.61;
      elder.figure.scale.y=.84;
      elder.head.rotation.y=.18+(action==='apple'?smooth((p-.22)/.3)*.28:0);
      elder.head.rotation.x=.12;
    } else if(i===2) {
      const hit=action==='fight'?Math.sin(smooth(p/.47)*Math.PI)*envelope(p):0;
      const repel=action==='fight'?smooth((p-.33)/.40):0;
      hero.actor.rotation.y=.74;
      hero.actor.position.x=.20*hit;
      hero.body.rotation.z=-.14+.19*hit;
      setArm(a,-.41,-1.06,-.40-.25*hit);setArm(b,.88,1.06+.35*hit,-.54);
      gear.weapon.rotation.z=-1.55+.63*hit;
      gear.shield.rotation.z=1.34;
      setLeg(l,.25,-.32);setLeg(r,-.20,.27);
      foes.forEach((mob,j)=>{
        const alert=action==='scout'&&j===2?envelope(p):0;
        mob.actor.rotation.y=[-.92,-.56,-.81][j];
        mob.head.rotation.y=.08*sway-.69*alert;
        mob.figure.rotation.z=(j===0?.10:.02)+.02*sway-(j===0?.38*repel:0);
        mob.arm.rotation.z=j===0?-.83+1.49*hit: -.27-.96*alert;
        mob.actor.position.x=j===0?-.57*hit+.70*repel:0;
        mob.actor.position.y=j===0?.15*hit+.13*envelope(repel):0;
      });
    } else if(i===3) {
      const stoke=action==='fire'?envelope(p):0;
      const rub=Math.sin(t*(stoke?9:5));
      hero.actor.rotation.y=.82;
      hero.actor.position.y=-.13;
      hero.body.rotation.x=.13+.13*stoke;
      hero.head.rotation.set(.22,0,.045*sway);
      setLeg(l,-.70,1.10);setLeg(r,-.65,1.04);
      setArm(a,.50,.62+.08*rub,-.77);setArm(b,-.52,-.68+.08*rub,-.76);
    } else {
      const fly=action==='glider'?smooth(p):state.flown?1:0;
      const launch=smooth((fly-.11)/.89);
      const open=smooth((fly-.04)/.38);
      const revealed=action==='elder'?smooth(p/.65):(state.revealed||state.flown?1:0);
      elder.actor.rotation.y=.54;
      elder.hood.rotation.x=-revealed*2.38;
      elder.crown.visible=revealed>.32;
      elder.head.rotation.y=.17*sway;
      // Move the *same* puppet continuously from the platform through the arch.
      hero.actor.position.set(8.42*launch,1.58*Math.sin(launch*Math.PI*.88)+.47*launch,1.18*launch);
      hero.actor.rotation.y=-.68+1.32*smooth(fly/.34);
      hero.body.rotation.z=-.08*Math.sin(launch*Math.PI);
      setArm(a,-.12-2.78*open,-.04-.26*open,-.05*open);
      setArm(b,.13+2.76*open,.04+.26*open,-.05*open);
      setLeg(l,-.32*open,.47*open);setLeg(r,-.05*open,.26*open);
      const air=glider.rig;
      const restX=-.85+.38*revealed;
      air.position.set(hero.actor.position.x+restX*(1-open),hero.actor.position.y+.35*(1-open)+1.58*open,hero.actor.position.z+.10);
      air.rotation.set(.09*open,hero.actor.rotation.y,-.035*Math.sin(launch*Math.PI));
      air.scale.setScalar(.38+.62*open);
      glider.setFold(open);
    }
    if(i!==0&&i!==4)hero.body.position.y=bounce+.008*sway;
  }
  update(0,{action:'',progress:0});
  return {targets,update};
}
