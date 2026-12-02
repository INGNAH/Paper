// Each chapter is an illustrated spread. Flat cut stock carries block-printed ink;
// the cliff, shrine entrance and ruined chapel are folded constructions with open sides.
import * as T from 'three';

const modelCache = new Map(), materialCache = new Map();
const PI = Math.PI;
function random(seed) {
  let n = seed >>> 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function group() {return new T.Group();}
function solid(color) {
  if (!materialCache.has(color)) materialCache.set(color,new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide}));
  return materialCache.get(color);
}
function ink(g,points,color) {
  g.beginPath();g.moveTo(...points[0]);
  for (let i=1;i<points.length;i++) g.lineTo(...points[i]);
  g.closePath();g.fillStyle=color;g.fill();
}
function line(g,pts,color,width) {
  g.beginPath();g.moveTo(...pts[0]);for (const p of pts.slice(1)) g.lineTo(...p);
  g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.stroke();
}
function disk(g,x,y,rx,ry,fill) {
  g.fillStyle=fill;g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*PI);g.fill();
}
function rect(x,y,w,h) {return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];}
function place(parent,obj,x=0,y=0,z=0) {obj.position.set(x,y,z);parent.add(obj);return obj;}
function model(key,make) {
  if(!modelCache.has(key)) modelCache.set(key,make());
  return modelCache.get(key).clone(true);
}
function card(contour,base,paint,depth=.045) {
  const xs=contour.map(p=>p[0]),ys=contour.map(p=>p[1]);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const width=Math.max(.01,xmax-xmin),height=Math.max(.01,ymax-ymin);
  const shape=new T.Shape(contour.map(([x,y])=>new T.Vector2(x,y)));
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:2});
  let face=solid(base);
  if(paint) {
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(64,Math.min(512,Math.ceil(width*105)));
    canvas.height=Math.max(64,Math.min(512,Math.ceil(height*105)));
    const g=canvas.getContext('2d');g.fillStyle=base;g.fillRect(0,0,canvas.width,canvas.height);
    g.setTransform(canvas.width/width,0,0,-canvas.height/height,-xmin*canvas.width/width,ymax*canvas.height/height);
    paint(g);line(g,[...contour,contour[0]],'#493e392c',.028);
    const r=random(Math.round(width*853+height*293));
    for(let n=0;n<canvas.width*canvas.height/75;n++) {
      const x=xmin+r()*width,y=ymin+r()*height;
      line(g,[[x,y],[x+.008+r()*.019,y+.003]],n%2?'#fffae528':'#302f2922',.006);
    }
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    face=new T.MeshStandardMaterial({map:tex,roughness:1,side:T.DoubleSide});
    for(let n=0;n<geo.attributes.position.count;n++){
      const vx=geo.attributes.position.getX(n),vy=geo.attributes.position.getY(n);
      geo.attributes.uv.setXY(n,(vx-xmin)/width,(vy-ymin)/height);
    }
  }
  const mesh=new T.Mesh(geo,[face,solid('#987e57')]);
  mesh.castShadow=mesh.receiveShadow=true;return mesh;
}
function text(g,str,x,y,size,color) {
  g.save();g.translate(x,y);g.scale(1,-1);g.fillStyle=color;g.textAlign='center';
  g.font='bold '+size+'px Georgia,serif';g.fillText(str,0,0);g.restore();
}
function oval(rx,ry,n=24,cx=0,cy=0) {
  return Array.from({length:n},(_,i)=>[cx+rx*Math.cos(i*2*PI/n),cy+ry*Math.sin(i*2*PI/n)]);
}
function leaf(g,x,y,s,a,col) {
  g.save();g.translate(x,y);g.rotate(a);ink(g,[[-s*.6,0],[-s*.2,s*.28],[s*.55,s*.15],[s*.77,0],[s*.25,-s*.23],[-s*.27,-s*.21]],col);g.restore();
}
const greens=[
 ['#365d58','#4e7a67','#739569','#b5be73','#d9b465'],
 ['#476254','#708664','#a5a967','#d2bb70','#d88f56'],
 ['#344e51','#4f6761','#71866b','#b2a779','#c99467'],
 ['#507276','#79969a','#a9bab3','#d5d8c0','#d1b77b']
];
function crown(seed,palette) {
  const r=random(seed), a=greens[palette],outline=[];
  const lobes=10;for(let j=0;j<lobes;j++){
    let rad=.85+r()*.17;
    for(const [f,offset] of [[0,-.04],[.35,.12],[.7,.1]]){
      const angle=(j+f)*2*PI/lobes;
      outline.push([Math.cos(angle)*(rad+offset),Math.sin(angle)*(rad+offset)*.83]);
    }
  }
  return card(outline,a[0],g=>{
    ink(g,outline.map(([x,y])=>[x*.92-.055,y*.91+.065]),a[1]);
    ink(g,[[-.98,.23],[-.82,.59],[-.4,.71],[-.05,.75],[.38,.67],[.69,.44],[.42,.56],[.1,.44],[-.26,.56],[-.61,.32],[-.75,.36]],a[2]);
    for(let n=0;n<29;n++){const theta=r()*PI*2,rad=Math.sqrt(r())*.76,x=Math.cos(theta)*rad,y=Math.sin(theta)*rad*.82;leaf(g,x,y,.12+r()*.15,x*1.45+.15,a[n%7===0?4:n%3===0?3:2]);}
    line(g,[[-.45,-.53],[-.13,-.23],[-.03,-.03],[.18,.14]],a[0],.033);
  });
}
function tree(type,variant=0,pal=0) {
  return model('tree'+type+variant+pal,()=>{
    const r=random(89+variant*17),a=greens[pal],tree=group();
    if(type==='pine') {
      const shape=[[-.09,0],[.09,0],[.1,.34],[.72,.25],[.59,.48],[.45,.62],[.59,.6],[.43,.87],[.3,1.03],[.44,1],[.29,1.28],[.17,1.47],[.28,1.43],[.05,1.99],[-.08,1.78],[-.23,1.52],[-.16,1.54],[-.39,1.16],[-.25,1.21],[-.58,.78],[-.39,.82],[-.74,.38],[-.13,.46]];
      const sheet=card(shape,a[0],g=>{
        ink(g,rect(-.07,0,.15,.62),'#80644a');
        for(const [x,y,w,h] of [[-.01,.33,.71,.6],[.025,.69,.56,.55],[.025,1.04,.42,.49],[.025,1.39,.26,.56]]){
          ink(g,[[x-w,y+.045],[x,y+h],[x+w,y],[x+w*.43,y+.09],[x+.05,y+.012],[x-w*.5,y+.12]],a[1]);
          ink(g,[[x-w,y+.045],[x,y+h],[x-.07,y+.13],[x-w*.4,y+.16]],a[2]);
          for(let n=0;n<4;n++){const xx=x+(r()-.5)*w*.87;leaf(g,xx,y+.15+r()*.07,.1+r()*.06,xx<0?.66:-.66,a[3]);}
        }
      });
      tree.add(sheet);let cross=sheet.clone();cross.rotation.y=PI/2;cross.scale.x=.86;tree.add(cross);
    }else{
      const trunk=card([[-.16,0],[.16,0],[.15,.44],[.07,.91],[.39,1.25],[.45,1.57],[.31,1.4],[.08,1.21],[.04,1.72],[-.08,1.69],[-.13,1.22],[-.37,1.5],[-.52,1.59],[-.45,1.36],[-.21,1.08],[-.18,.63]],'#79583d',g=>{
        ink(g,[[-.15,0],[-.04,0],[-.09,.65],[-.05,1.3],[-.14,1.16],[-.18,.69]],'#b38c5b');
        for(let j=0;j<4;j++)line(g,[[-.03,.15+j*.2],[.035,.16+j*.2],[.09,.19+j*.2]],'#4e4937',.018);
      });tree.add(trunk);const cross=trunk.clone();cross.rotation.y=PI*.49;tree.add(cross);
      for(const [n,x,y,z,s,turn] of [[0,0,1.82,-.13,.87,.1],[1,-.48,1.53,.09,.64,-.3],[2,.49,1.56,.07,.65,.34],[3,.04,1.86,0,.77,1.2]]){
        let c=place(tree,crown(variant*27+n+82,pal),x,y,z);c.scale.setScalar(s);c.rotation.y=turn;
      }
    }
    return tree;
  });
}
function sprig(v,snow=false) {
  return model('sprig'+v+snow,()=>{
    const r=random(251+v),colors=snow?['#71989a','#b0c7c3','#e0ded0']:['#657e56','#a7aa68','#e6bc67'];
    const contour=[[-.45,0],[-.39,.13],[-.47,.19],[-.27,.17],[-.3,.32],[-.18,.39],[-.08,.24],[.05,.49],[.14,.44],[.13,.26],[.33,.39],[.39,.3],[.27,.16],[.47,.21],[.45,.08],[.3,0]];
    return card(contour,colors[0],g=>{for(let i=0;i<9;i++)leaf(g,(r()-.5)*.62,.08+r()*.17,.12,i%2?.8:-.8,colors[1]);for(let i=0;i<4;i++)disk(g,(r()-.5)*.51,.09+r()*.15,.029,.032,colors[2]);});
  });
}
function peak(seed,ice=false) {
  return model('peak'+seed+ice,()=>{
    let r=random(seed),h=.78+r()*.24,k=.06+r()*.2;
    const form=[[-1,0],[-.76,.22],[-.56,.35],[-.48,.48],[-.36,.43],[k,h],[k+.14,h*.77],[.46,.57],[.52,.6],[.7,.32],[1,0]];
    return card(form,ice?'#a5bfc6':'#909f89',g=>{
      ink(g,[[k,h],[k+.14,h*.77],[.46,.57],[.52,.6],[.7,.32],[1,0],[.13,0],[k+.07,.32],[k-.012,.53]],ice?'#7094a7':'#69867e');
      ink(g,[[-.88,0],[-.48,.48],[-.44,.28],[-.58,0]],ice?'#c9d7d4':'#afba9f');
      ink(g,[[k,h],[k+.14,h*.77],[.31,.65],[.23,.69],[.12,.62],[.09,.71],[-.01,.67],[-.03,.75],[-.15,.65]],ice?'#eee9da':'#dbd7b5');
      for(let n=0;n<9;n++){const x=-.42+r()*.81,y=.13+r()*.17;line(g,[[x,y],[x+.045,y+.056],[x+.061,y+.048],[x+.098,y+.094]],ice?'#688b995e':'#466c675e',.012);}
    });
  });
}
function castle(){
  return model('castle',()=>{const m=group(),walls='#777a7a',roof='#565b66';
    for(const [x,y,w,h] of [[-1,0,.51,1.2],[-.51,0,.44,1.75],[0,0,.64,2.8],[.51,0,.43,1.85],[1,0,.55,1.12]]){
      let tower=card([[-w/2,0],[w/2,0],[w/2,h*.66],[w*.69,h*.67],[0,h],[-w*.69,h*.67],[-w/2,h*.65]],walls,g=>{
        ink(g,[[-w*.69,h*.67],[0,h],[w*.69,h*.67]],roof);ink(g,rect(-w*.48,0,w*.12,h*.64),'#adb0a2');
        for(let n=0;n<3;n++)ink(g,rect(-.03,.32+n*.16,.055,.1),'#4e5f61');
      });place(m,tower,x,y,-Math.abs(x)*.12);
    }return m;
  });
}
function pennant(color='#c9774c'){
  let p=group();place(p,card(rect(-.025,0,.05,1.15),'#795a40'));place(p,card([[0,1.14],[.53,1.05],[.39,.97],[.5,.88],[0,.94]],color,g=>line(g,[[.06,1.1],[.38,1.04]],'#e5c18b',.035)));return p;
}
function volcano(){
  return model('volcano',()=>card([[-1.65,0],[-1.14,.39],[-.89,.59],[-.76,.57],[-.49,1.09],[-.2,1.47],[.08,1.37],[.37,1.49],[.69,.93],[.85,.86],[1.04,.49],[1.64,0]],'#957e70',g=>{
    ink(g,[[-.21,1.47],[.08,1.37],[.37,1.49],[.5,1.23],[.29,1.29],[.18,1.19],[-.08,1.32],[-.4,1.23]],'#d19b72');
    ink(g,[[.38,1.45],[.67,.95],[.87,.83],[1.07,.45],[1.6,0],[.33,0],[.45,.45],[.2,.79]],'#726d6c');
    line(g,[[-.06,1.28],[-.21,.95],[-.17,.81],[-.39,.61]],'#e3a475',.043);
  }));
}
function grassDeck(){
  const deck=group();
  const pts=[[-3.15,-1.02],[-2.79,-1.35],[-1.08,-1.48],[.05,-1.25],[.67,-.99],[1.06,-.48],[1.45,-.24],[1.31,.2],[1.92,.47],[1.25,.89],[.73,.87],[.36,1.17],[-.5,1.32],[-1.44,1.09],[-2.13,1.23],[-3.11,.78]];
  const top=card(pts,'#91a270',g=>{
     const r=random(51);for(let n=0;n<160;n++){let x=r()*5.3-3.2,y=r()*3-1.5;leaf(g,x,y,r()*.12+.035,-.4,'#bbbc83');}
     line(g,pts.slice(4,14),'#d5c88f',.085);
  });top.rotation.x=-PI/2;place(deck,top,0,.96,0);
  for(let j=0;j<pts.length;j++){
    const a=pts[j],b=pts[(j+1)%pts.length],dx=b[0]-a[0],dz=a[1]-b[1],w=Math.hypot(dx,dz),rng=random(j+92);
    if(w<.05)continue;
    const h=.61+rng()*.3;
    const wall=card([[0,0],[w,0],[w,-h*.72],[w*.71,-h*.83],[w*.35,-h],[0,-h*.82]],j%3===1?'#897b64':'#a09071',g=>{
       ink(g,[[0,-.1],[w,-.11],[w,-.19],[w*.4,-.15],[0,-.21]],'#c4af87');
       line(g,[[w*.47,-.17],[w*.36,-.43],[w*.52,-h*.78]],'#766b59',.024);
    });place(deck,wall,a[0],.973,-a[1]);wall.rotation.y=-Math.atan2(dz,dx);
  }
  return deck;
}
function cave(){
  const m=group();
  // The recessed arch has its own jambs and a return wall behind the doorway.
  place(m,card([[-2.15,0],[-2.38,.48],[-1.93,1.31],[-1.63,1.35],[-1.22,2.19],[-.49,2.51],[.32,2.28],[.79,2.43],[1.48,1.83],[1.96,1.48],[2.2,.33],[1.8,0]],'#82907d',g=>{
     ink(g,[[-2.2,.45],[-1.92,1.31],[-1.56,1.39],[-1.22,2.18],[-.49,2.51],[-.69,2.07],[-.94,1.83],[-.78,1.36],[-1.13,.73]],'#aeb096');
     ink(g,[[.28,2.22],[.79,2.43],[1.48,1.83],[1.96,1.48],[2.2,.33],[1.36,0],[.77,.76],[.94,1.31]],'#596e65');
  }),0,0,-.34);
  place(m,card([[-.98,0],[.99,0],[.99,.98],[.7,1.51],[.25,1.75],[-.33,1.72],[-.77,1.46],[-.98,1.08]],'#28474a',g=>{
    ink(g,[[-.87,0],[.94,0],[.94,1],[.61,1.44],[.24,1.64],[-.24,1.61],[-.73,1.31],[-.87,1]],'#1c363b');
    for(let i=0;i<3;i++)line(g,[[-.52+i*.15,.12],[-.51+i*.15,.47],[-.33+i*.13,.59],[-.33+i*.13,.8]],'#538b84',.035);
  }),0,0,-.1);
  const door=group();
  for(let s of [-1,1]){
    const col=card([[.83,0],[1.2,0],[1.24,.97],[1.08,1.39],[.92,1.18],[.87,.91]],'#b0a58a',g=>{
      line(g,[[.99,.08],[1.03,.47],[1.14,.6],[1.11,.78]],'#538b83',.065);line(g,[[1.13,.05],[1.15,.48]],'#e1cfaa',.05);
    });col.scale.x=s;door.add(col);
  }
  const cap=card([[-1.21,1.17],[-.94,1.7],[-.34,2.03],[.38,2],[.92,1.69],[1.2,1.16],[.95,1.03],[.68,1.46],[.23,1.7],[-.26,1.71],[-.7,1.46],[-.95,1.03]],'#a39b81',g=>{
    line(g,[[-1.04,1.29],[-.78,1.64],[-.31,1.86],[.35,1.85],[.75,1.64],[1.04,1.29]],'#6fa8a0',.055);
    ink(g,[[-.15,1.88],[0,1.96],[.15,1.88],[0,1.78]],'#95d1c2');
  });door.add(cap);place(m,door,0,0,.48);return m;
}
function masonry(g,x,y,w,h){
  for(let row=0;row<h/.27;row++){
    const yy=y+row*.27;
    line(g,[[x,yy],[x+w,yy]],'#695f4e70',.015);
    for(let xx=x+(row%2?.24:0);xx<x+w;xx+=.52)line(g,[[xx,yy],[xx+.015,yy+.25]],'#695f4e70',.017);
  }
}
function gothicFrame(w,h,color='#c6b697'){
  const outer=[[-w/2,0],[-w/2,h*.53],[-w*.43,h*.73],[-w*.27,h*.88],[0,h],[w*.28,h*.87],[w*.44,h*.71],[w/2,h*.53],[w/2,0]];
  const inner=outer.map(([x,y])=>[x*.74,y*.86]);
  return card([...outer,...inner.reverse()],color,g=>{
    line(g,outer.map(([x,y])=>[x*.94,y*.969]),'#ebdbb8',.045);
    for(let side of [-1,1]){
      line(g,[[side*w*.44,h*.64],[side*w*.35,h*.6]],'#8a8069',.025);
      line(g,[[side*w*.28,h*.859],[side*w*.18,h*.791]],'#92846a',.022);
      for(let level of [.12,.27,.43])line(g,[[side*w*.49,h*level],[side*w*.37,h*level]],'#9e9075',.02);
    }
  },.105);
}
function chapel(){
  return model('temple-of-time',()=>{
    const m=group(),clay='#baac8d',shade='#9b947e';const front=group();
    // Full pointed arch through the entrance; its carved edges catch the key light.
    place(front,gothicFrame(2.85,2.7),0,0,.08);
    for(let sign of [-1,1]){
      const pillar=card([[-.45,0],[.45,0],[.36,2.56],[.4,2.71],[.25,2.76],[.24,3.1],[.06,3.04],[-.06,3.17],[-.3,3.09],[-.31,2.74],[-.43,2.67]],clay,g=>{
        masonry(g,-.43,0,.86,3);ink(g,[[-.39,0],[-.28,0],[-.22,2.63],[-.35,2.6]],'#e1cfa9');
        ink(g,rect(-.36,.15,.72,.15),'#a0977d');ink(g,rect(-.37,2.55,.74,.12),'#d8c6a4');
      },.28);place(front,pillar,sign*1.73,0,0);
      const buttress=card([[-.25,0],[.28,0],[.23,.43],[.18,.5],[.13,1.48],[.04,1.65],[-.15,1.49]],'#beb295',g=>{
        line(g,[[-.18,.05],[-.12,1.3],[.02,1.54]],'#e1ceac',.057);
      },.42);place(front,buttress,sign*1.8,0,.22);
    }
    const gable=card([[-2.07,2.42],[-2.02,2.89],[-1.58,3.14],[-1.26,3.16],[-1.27,3.39],[-.93,3.55],[-.7,3.45],[-.6,3.65],[-.18,3.89],[.06,3.81],[.29,3.9],[.68,3.65],[1.02,3.67],[1.01,3.45],[1.46,3.19],[1.79,3.09],[2.04,2.79],[2.07,2.43],[1.46,2.4],[1.09,2.41],[.6,2.64],[0,2.87],[-.6,2.63],[-1.02,2.42]],'#b2a589',g=>{
      masonry(g,-2.06,2.42,4.13,1.43);
      line(g,[[-1.86,2.72],[-.15,3.72]],'#daccaa',.065);
      for(let j=0;j<6;j++){
        const a=j*PI/3;let p=[0,3.16],q=[.28*Math.cos(a),3.16+.28*Math.sin(a)],u=[.28*Math.cos(a+.64),3.16+.28*Math.sin(a+.64)];
        ink(g,[p,q,u],j%2?'#7f9b8e':'#687d79');
      }disk(g,0,3.16,.06,.06,'#e2cda6');
    },.15);
    place(front,gable,0,0,.01);m.add(front);
    const rear=group();
    place(rear,gothicFrame(2.68,3.65,'#a6a18d'),-.15,0,0);
    for(let u of [-1.67,1.65]) place(rear,gothicFrame(.91,2.85,'#ada58c'),u,0,0);
    place(m,rear,0,0,-2.16);
    for(let side of [-1,1]){
      const wall=group();
      const base=card(rect(-1.09,0,2.18,.71),shade,g=>masonry(g,-1.1,0,2.2,.7),.085);
      wall.add(base);
      for(let j of [-.55,.54])place(wall,gothicFrame(1.13,1.67,'#b6aa90'),j,.69,0);
      const beam=card(rect(-1.14,2.31,2.28,.13),'#8e7d62');wall.add(beam);
      wall.rotation.y=PI/2;place(m,wall,side*1.95,0,-1.08);
    }
    const rafters=group();
    for(let z of [-.72,-1.76]){
      let b=card([[-1.87,2.45],[-1.78,2.38],[0,3.54],[1.71,2.48],[1.83,2.53],[0,3.7]],'#806d50');
      place(rafters,b,0,0,z);
    }
    m.add(rafters);return m;
  });
}
function campfire(){
  const m=group(),dancing=group();
  for(let i=0;i<6;i++){
    const a=i*PI/3;
    const stone=card([[-.16,0],[.16,0],[.13,.14],[.01,.2],[-.12,.15]],i%2?'#90836c':'#b0a087',null,.13);
    place(m,stone,.47*Math.cos(a),0,.32*Math.sin(a));stone.rotation.y=-a;
  }
  for(let i=0;i<3;i++){
    const log=card([[-.54,-.045],[.46,-.055],[.54,.069],[-.47,.091]],'#735438',g=>{
      line(g,[[-.46,.042],[.37,.033]],'#b18859',.029);
    },.14);log.rotation.y=i*PI/3;place(m,log,0,.13,0);
  }
  for(let i=0;i<3;i++){
    let flame=card([[-.34,0],[-.39,.18],[-.22,.45],[-.23,.64],[-.09,.53],[.07,1.05],[.17,.86],[.16,.72],[.31,.8],[.26,.49],[.39,.28],[.25,.01]],'#ce6241',g=>{
      ink(g,[[-.22,.02],[-.23,.21],[-.09,.41],[.01,.67],[.08,.51],[.18,.68],[.14,.37],[.23,.22],[.17,.03]],'#ed9e4d');
      ink(g,[[-.09,.02],[-.07,.24],[.03,.41],[.05,.28],[.13,.33],[.11,.15],[.07,.02]],'#ffe19a');
    },.025);
    flame.rotation.y=i*PI/3;flame.scale.setScalar(1-i*.1);
    dancing.add(flame);
  }
  place(m,dancing,0,.17,0);
  return {m,dancing};
}
function stone(){
  return model('flat-stone',()=>card([[-.45,0],[.43,0],[.55,.19],[.33,.29],[-.27,.26],[-.51,.16]],'#a4997f',g=>{
    ink(g,[[-.45,.16],[-.27,.26],[.33,.29],[.51,.2],[.1,.16]],'#c8bea2');
  },.34));
}
function apple(){
  const m=group();
  const body=card([[-.04,.02],[-.14,0],[-.28,.15],[-.3,.32],[-.2,.43],[-.05,.4],[0,.36],[.11,.42],[.24,.39],[.3,.29],[.23,.12],[.12,.01]],'#b74832',g=>{
    ink(g,[[-.24,.16],[-.26,.31],[-.17,.39],[-.05,.36],[-.13,.29],[-.14,.17]],'#e48651');
    ink(g,[[.08,.04],[.18,.04],[.26,.19],[.26,.28],[.19,.2]],'#893b2d');
  },.09);m.add(body);
  place(m,card([[0,.36],[.02,.52],[.065,.54],[.045,.38]],'#695038'));
  place(m,card([[.03,.47],[.13,.56],[.23,.56],[.19,.49],[.1,.45]],'#7e905a'));
  return m;
}
function crate(){
  const m=group();const sheet=card(rect(-.48,0,.96,.79),'#af8052',g=>{
    for(let j=0;j<5;j++)line(g,[[-.45+j*.19,.01],[-.44+j*.19,.77]],'#795d43',.025);
    ink(g,rect(-.48,.63,.96,.13),'#cfab75');ink(g,rect(-.48,.03,.96,.13),'#c49e69');
    ink(g,[[-.47,.17],[-.36,.13],[.44,.61],[.46,.69],[.32,.68]],'#dcc08b');
    for(const x of [-.38,.38])for(const y of [.1,.7])disk(g,x,y,.025,.025,'#635642');
  });
  for(const z of [-.4,.4])place(m,sheet.clone(),0,0,z);
  for(const x of [-.46,.46]){const side=sheet.clone();side.rotation.y=PI/2;side.scale.x=.83;place(m,side,x,0,0);}
  const lid=card(rect(-.48,-.42,.96,.84),'#baa077',g=>{for(let j=0;j<5;j++)line(g,[[-.38+j*.2,-.42],[-.38+j*.2,.43]],'#8e704e',.021);});
  lid.rotation.x=-PI/2;place(m,lid,0,.78,0);return m;
}
function warningTotem(){
  const m=group();
  m.add(card([[-.14,0],[.12,0],[.08,2.25],[-.08,2.19]],'#7c6548'));
  place(m,card([[-.61,1.12],[-.45,1.66],[-.14,1.79],[.14,1.75],[.55,1.66],[.68,1.17],[.55,.93],[.16,.89],[.06,.73],[-.16,.76],[-.23,.9],[-.5,.92]],'#d3bc91',g=>{
    ink(g,[[-.48,1.31],[-.13,1.24],[-.23,1.08],[-.44,1.13]],'#5d5948');
    ink(g,[[.16,1.24],[.51,1.37],[.46,1.12],[.26,1.1]],'#5d5948');
    ink(g,[[-.08,.98],[.02,1.11],[.11,.99]],'#8c7157');
    for(let n=0;n<4;n++)line(g,[[-.2+n*.1,.94],[-.18+n*.1,.83]],'#82694e',.023);
  }),0,0,.1);
  return m;
}
function shrine(){
  const m=group();const print=card([[-1.18,0],[1.18,0],[1.15,.35],[.96,.49],[.79,1.11],[.68,1.23],[.58,1.76],[.3,2.15],[-.13,2.3],[-.45,1.98],[-.49,1.74],[-.72,1.49],[-.85,.87],[-1.03,.62]],'#66797d',g=>{
    ink(g,[[-1.12,.16],[-.87,.56],[-.65,1.38],[-.24,1.68],[-.12,2.17],[-.04,1.69],[-.36,1.36],[-.52,.68],[-.75,.18]],'#94a2a0');
    for(let s of [-1,1]){
      line(g,[[s*.81,.25],[s*.78,.61],[s*.54,.79],[s*.48,1.17],[s*.28,1.32],[s*.15,1.59]],'#daa06b',.054);
      line(g,[[s*.95,.22],[s*.91,.52],[s*.71,.67]],'#b7aa8f',.036);
    }
  },.41);m.add(print);place(m,card([[-.43,0],[.43,0],[.41,.63],[.23,.83],[0,.9],[-.25,.8],[-.43,.62]],'#334a52'),0,0,.44);
  let eye=place(m,card([[-.4,1.17],[0,1.42],[.4,1.17],[0,.98]],'#d99d66',g=>disk(g,0,1.18,.097,.105,'#704f43')),0,0,.46);
  let lit=place(m,card([[-.41,1.17],[0,1.44],[.41,1.17],[0,.98]],'#8ad8ce',g=>disk(g,0,1.18,.102,.112,'#458e91')),0,0,.5);lit.visible=false;
  return {m,lit,eye};
}
function mapCard(){
  const m=group();
  const stock=card([[-1.2,0],[1.12,0],[1.2,.08],[1.2,1],[-1.13,1],[-1.2,.91]],'#d9caa2',g=>{
    line(g,[[-1.13,.08],[1.11,.08],[1.12,.91],[-1.12,.91],[-1.13,.08]],'#9a8157',.028);
    ink(g,[[-.82,.39],[-.67,.72],[-.35,.8],[-.1,.7],[.16,.84],[.45,.64],[.65,.71],[.83,.47],[.63,.28],[.17,.38],[-.07,.25],[-.32,.38],[-.5,.26]],'#a5aa82');
    line(g,[[-.71,.47],[-.38,.59],[-.16,.48],[.07,.61],[.24,.47],[.51,.55]],'#e6d9b1',.043);
    for(const [x,y] of [[-.62,.43],[-.22,.65],[.23,.36],[.63,.63]])disk(g,x,y,.082,.082,'#4c7375');
    text(g,'I   ·   II   ·   III   ·   IV',0,.13,.095,'#746648');
  });m.add(stock);
  const dot=place(m,card(oval(.076,.076,12),'#dd955a'),.63,.63,.065);
  const blue=place(m,card(oval(.076,.076,12),'#6ebdb4'),.63,.63,.081);blue.visible=false;m.rotation.x=-.7;
  return {m,dot,blue};
}

export function buildWorld(i,ctx){
  const targets={},r=random(291+i),snow=i===3;
  const plant=(o,x,z,s=1,y=0)=>{o.scale.multiplyScalar(s);ctx.place(o,x,z,{y});return o};
  for(const side of ['left','right'])ctx.ground(side,g=>{
    g.save();g.scale(1000/9,100);g.translate(side==='left'?9:0,5);
    const fills=['#bdc49c','#c5ba89','#9caa86','#cfdee0','#c8c79b'];
    g.fillStyle=fills[i];g.fillRect(-9,-5,18,9.4);
    g.beginPath();g.moveTo(-8,-5);g.bezierCurveTo(-4,-3,5,-3,2,-.3);g.bezierCurveTo(-1,1,3,2,7,4.4);g.lineTo(4,4.4);g.bezierCurveTo(-3,1,-1,0,0,-1.5);g.bezierCurveTo(2,-3,-6,-3,-9,-4);g.fillStyle=snow?'#8eafb8':'#daca9e';g.fill();
    const rand=random(420+i);
    for(let k=0;k<330;k++){const x=rand()*18-9,z=rand()*9.4-5;g.fillStyle=snow?'#eef2e4':'#73855b65';g.fillRect(x,z,.025+rand()*.06,.012)}
    g.restore();
  });
  for(let k=0;k<8;k++){const x=-7.7+2.2*k;plant(peak(k%4+1,snow),x,-4.2+r()*.6,(snow?2.75:1.33)+r()*.7)}
  if(i===0||i===4){plant(castle(),3.3,-4,1.05);plant(volcano(),6.8,-4.4,1.03)}
  const sky=group();
  const orb=snow?'#d2e0d7':'#e5b65c';
  place(sky,card(rect(-.023,0,.046,4.0),'#ab9168'),0,0,-.06);
  place(sky,card(oval(.65,.65,40),orb,g=>{
    for(let n=0;n<20;n++){const a=n*PI/10;line(g,[[.49*Math.cos(a),.49*Math.sin(a)],[.57*Math.cos(a),.57*Math.sin(a)]],'#f6d79b',.026)}
  }),0,4.05,0);plant(sky,i===4?6:-5.8,-4.5);
  for(let q=0;q<3;q++){
    const x=[-7.3,5.0,7.25][q],z=[2.6,-1,2.2][q];
    plant(tree(snow?'pine':'oak',q+1,snow?2:0),x,z,snow?.8:.72);
    for(let k=0;k<4;k++)plant(sprig(k,snow),x+(r()-.5)*1.5,z+r()*.7,.8+r()*.5);
  }
  let fire,fruit,altar,map,gate,glow;
  if(i===0){plant(grassDeck(),-2.25,1.4,1);gate=plant(cave(),-5.3,-.55,1.05);targets.shrine=gate;
    glow=place(gate,card(oval(.10,.15),'#6bdacb'),0,.62,.65);plant(chapel(),2.6,-2.15,.55)}
  if(i===1){plant(tree('oak',2,0),-3.75,-.6,1.62);plant(chapel(),4,-3,.80);plant(stone(),-.75,1.6);fruit=plant(apple(),-.75,1.6,1,.31);targets.apple=fruit}
  if(i===2){plant(crate(),2,-.55);plant(crate(),3,-1.35,.8);plant(warningTotem(),-3,.2);plant(pennant(),3.9,-2,1.45)}
  if(i===3){altar=shrine();targets.shrine=plant(altar.m,3.6,-2.4,1.4);map=mapCard();plant(map.m,-5.4,2.9,1.12)}
  if(i===4){plant(grassDeck(),-3.5,.55,1.2);plant(chapel(),-4.75,-1.02,1.32,1.12)}
  if(i===1||i===3){fire=campfire();targets.fire=plant(fire.m,i===1?-1.25:.35,1.1)}
  for(let k=0;k<31;k++){const x=-8.2+r()*16.4,z=-3.65+r()*6.85;
    if(Math.abs(x)<2.9||Math.abs(x)<6.5&&z>-.9&&z<2.7||i===4&&x<0||i===1&&x<0&&z<1||i===0&&x<0&&z> -1.8)continue;
    plant(tree(snow||k%3?'pine':'oak',k%5,snow?2:i===2?1:0),x,z,(i===4?.38:.55)+r()*.48)}
  for(let k=0;k<39;k++){let x=r()*16.5-8.25,z=r()*8-4; if(Math.abs(x)<2.5&&Math.abs(z-1.5)<1.1)continue;plant(sprig(k%5,snow),x,z,.6+r()*.6)}
  return {targets,update(t,state){
    if(fire)fire.dancing.rotation.z=Math.sin(t*3)*.05;
    if(fruit){fruit.visible=!(state.action==='apple'&&state.progress>.52);fruit.rotation.z=.05*Math.sin(t)}
    if(altar){altar.lit.visible=state.cleared;map.blue.visible=state.cleared}
    if(glow)glow.scale.setScalar(state.action==='shrine'?1+.4*Math.sin(t*3):1);
  }};
}

