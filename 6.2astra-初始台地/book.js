import * as T from 'three';
import { buildWorld } from './world.js';
import { buildActors } from './actors.js';

/*
  Mountain folio. Two 9 × 10 leaves, 0.06-unit stock, linen boards, 5 sewn signatures.
  Ivory paper #eadcb9, sage #879773, pine #314d44, clay #ad6743, ochre #deb767,
  glacier #a2c5cd, midnight #243541, ink #403728. Warm directional key from upper left.
  Camera 30° vertical FOV, 33° elevation; the covers and the air around them belong in frame.
  Four reversible 180° folds driven only by the absolute 0–4 reading position.
*/
const clamp = (x,a=0,b=1) => Math.min(b,Math.max(a,x));
const smooth = x => { x=clamp(x); return x*x*(3-2*x); };
const roman=['I','II','III','IV','V'];
const titles=[
  ['复苏神庙','Shrine of Resurrection'],['台地营火','Plateau Campfire'],
  ['精灵之森','Forest of Spirits'],['海利亚山','Mount Hylia'],['时之神殿','Temple of Time']
];
const sheets=['#e6d8b3','#e9d6ad','#d7d0a7','#d9e4df','#eddbb7'];
const matCache=new Map();
function mat(color){
  if(matCache.has(color))return matCache.get(color);
  const m=new T.MeshLambertMaterial({color,side:T.DoubleSide});
  // Object-space flecks stay registered to each cutout as its hinge turns.
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 stockPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stockPoint=position;');
    shader.fragmentShader='varying vec3 stockPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 grain=floor((stockPoint.xy+stockPoint.z*0.31)*125.);
      float fleck=fract(sin(dot(grain,vec2(12.9898,78.233)))*4375.5453);
      diffuseColor.rgb*=0.95+0.085*fleck;`);
  };
  matCache.set(color,m);
  return m;
}

function cut(points,color,depth=.055){
  const shape=new T.Shape();
  points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:6});
  const card=new T.Mesh(geo,[mat(color),mat('#917751')]);
  card.castShadow=true;
  card.receiveShadow=true;
  return card;
}
function slab(parent,w,h,d,x,y,z,color){
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat(color));
  o.position.set(x,y,z);o.receiveShadow=true;parent.add(o);return o;
}
function binding(scene){
  const cover='#314e46',gold='#ae8f55';
  for(const side of [-1,1]){
    const x=side*4.55;
    slab(scene,9.25,.19,10.48,x,-.55,0,cover);
    slab(scene,9.12,.034,10.34,x,-.438,0,gold);
    slab(scene,9.03,.32,10.06,x,-.263,0,'#cbaf81');
    // Gilt edges, with a shallow shadow at every sewn gathering.
    for(let i=0;i<6;i++){
      slab(scene,9.05,.016,10.08,x,-.4+i*.052,0,i%2?'#ebd9ae':'#ad926e');
    }
    slab(scene,9.02,.08,10.04,x,-.062,0,'#efe1bd');
  }
  slab(scene,.22,.51,10.45,0,-.32,0,cover);
  const ribbon=cut([[-.23,0],[.23,0],[.23,-1],[0,-.84],[-.23,-1]],'#985344',.016);
  ribbon.rotation.x=-Math.PI/2;ribbon.rotation.z=.09;ribbon.position.set(1.2,-.36,4.95);scene.add(ribbon);
}

function pageSurface(i,side){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1000;
  const g=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const material=new T.MeshLambertMaterial({map:tex,side:T.FrontSide});
  const page=new T.Mesh(new T.PlaneGeometry(9,10),material);
  page.rotation.x=-Math.PI/2;page.position.x=side==='left'?-4.5:4.5;page.receiveShadow=true;
  const printers=[];
  const draw=lang=>{
    g.fillStyle=sheets[i];g.fillRect(0,0,1000,1000);
    for(const fn of printers){g.save();fn(g,lang);g.restore()}
    let seed=67+i;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let k=0;k<7800;k++){g.fillStyle=k%3?'#7157300c':'#fff8df22';g.fillRect(rand()*1000,rand()*1000,1+rand()*2.5,1)}
    g.strokeStyle='#8a764a60';g.lineWidth=1.3;
    g.beginPath();g.moveTo(side==='left'?28:8,960);g.lineTo(side==='left'?992:972,960);g.stroke();
    g.font='17px Georgia, "Songti SC", serif';g.fillStyle='#5c503a';g.textAlign=side==='left'?'left':'right';
    g.fillText(side==='left'?titles[i][lang==='en'?1:0]:'✧   '+roman[i],side==='left'?36:964,984);
    const crease=g.createLinearGradient(side==='left'?928:72,0,side==='left'?1000:0,0);
    crease.addColorStop(0,'#79613600');crease.addColorStop(1,'#79613645');g.fillStyle=crease;g.fillRect(0,0,1000,1000);tex.needsUpdate=true;
  };
  return {page,draw,printers};
}
function makeSpread(i,root){
  const leaves={},hinges=[], surfaces={};
  for(const side of ['left','right']){
    const leaf=new T.Group();leaves[side]=leaf;root.add(leaf);
    const surface=pageSurface(i,side);surfaces[side]=surface;leaf.add(surface.page);
  }
  const ctx={cut,mat,
    place(obj,x,z,{y=0,side=x<0?'left':'right',delay=0}={}){
      const anchor=new T.Group();anchor.position.set(x,y+.016,z);anchor.add(obj);
      leaves[side].add(anchor);hinges.push({anchor,side,y:y+.016,delay});return anchor;
    },
    ground(side,draw){surfaces[side].printers.push(draw)}
  };
  const world=buildWorld(i,ctx), actors=buildActors(i,ctx);
  return {leaves,hinges,surfaces,world,actors,targets:{...world.targets,...actors.targets}};
}

export function createBook(stage,hooks={}){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);renderer.domElement.style.cssText='display:block;width:100%;height:100%;touch-action:none';
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,180);
  scene.add(new T.HemisphereLight(0xfff0d8,0xb7a88f,1.70));
  const sun=new T.DirectionalLight(0xffe7bc,2.18);sun.position.set(-9,17,8);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:12,bottom:-12,near:.5,far:46});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.023;sun.shadow.bias=-.00022;scene.add(sun);
  const fill=new T.DirectionalLight(0xccd8dc,.48);fill.position.set(6,4,12);scene.add(fill);
  binding(scene);
  let pos=0,lang='zh',motion=null,az=-.075,pitch=.57,zoom=1;
  let active=[],tick=0,prevTime=0;
  const spreads=new Array(5);
  const states=Array.from({length:5},()=>({action:'',progress:0,timeSinceAction:0,cleared:false,revealed:false,flown:false}));
  function get(i){
    if(!spreads[i]){
      spreads[i]=makeSpread(i,scene);
      for(const surf of Object.values(spreads[i].surfaces))surf.draw(lang);
    }
    return spreads[i];
  }
  function leafPose(sp,side,angle,open,level){
    const leaf=sp.leaves[side];leaf.visible=true;leaf.position.y=level;leaf.rotation.z=angle;
    for(const h of sp.hinges){
      if(h.side!==side)continue;
      const u=smooth((open-.075*clamp(h.delay,0,1))/(1-.075*clamp(h.delay,0,1)));
      h.anchor.rotation.x=-(1-u)*Math.PI*.487;
      h.anchor.position.y=.012+(h.y-.012)*u;
    }
  }
  function apply(){
    for(const i of active){const s=spreads[i];s.leaves.left.visible=false;s.leaves.right.visible=false}
    const a=Math.floor(pos),f=pos-a,s=get(a);
    active=[a];
    if(f<.00001||a===4){
      leafPose(s,'left',0,1,0);leafPose(s,'right',0,1,0);
    }else{
      const b=get(a+1);active.push(a+1);
      leafPose(s,'left',0,1-smooth((f-.45)/.55),0);
      leafPose(b,'right',0,smooth(f/.55),0);
      leafPose(s,'right',Math.PI*f,1-smooth(f/.53),.014);
      leafPose(b,'left',-Math.PI*(1-f),smooth((f-.47)/.53),.014);
      // Coincident turning faces have opposite normals. Bias mounts to their own face.
      const n=.012*Math.cos(Math.PI*f);
      s.leaves.right.position.y+=n;b.leaves.left.position.y-=n;
      s.leaves.right.position.x=-.012*Math.sin(Math.PI*f);
      b.leaves.left.position.x=.012*Math.sin(Math.PI*f);
    }
    hooks.onChange?.(pos);
  }
  function setPos(value){motion=null;pos=clamp(value,0,4);apply()}
  function go(value){
    const dest=clamp(Math.round(value),0,4);
    if(Math.abs(dest-pos)<.00001){setPos(dest);return}
    motion={from:pos,to:dest,start:performance.now(),duration:Math.max(320,Math.min(2400,1100*Math.abs(dest-pos)))};
  }
  function stop(){motion=null}
  const timings={link:2,shrine:2.2,apple:2.1,fire:1.8,scout:1.7,fight:2.1,elder:2.4,glider:4.6};
  function act(id){
    if(Math.abs(pos-Math.round(pos))>.00001)return;
    const i=Math.round(pos),state=states[i];
    if(id==='replay'&&i===4){
      Object.assign(state,{revealed:false,flown:false,action:'',progress:0,timeSinceAction:0}); hooks.onAction?.('replay',i); return;
    }
    if(id==='glider'&&!state.revealed){act('elder');return}
    if(id==='elder'&&state.flown)return;
    if(id==='elder')state.revealed=true;
    if(id==='glider')state.flown=true;
    if(i===3&&id==='shrine')state.cleared=true;
    Object.assign(state,{action:id,progress:0,timeSinceAction:0});
    hooks.onAction?.(id,i);
  }
  function view(){
    const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
    cam.aspect=w/h;cam.updateProjectionMatrix();
    const center=new T.Vector3(0,1.7,0);
    const dir=new T.Vector3(Math.sin(az)*Math.cos(pitch),Math.sin(pitch),Math.cos(az)*Math.cos(pitch));
    cam.position.copy(center).addScaledVector(dir,40);cam.lookAt(center);cam.updateMatrixWorld();
    const right=new T.Vector3(1,0,0).applyQuaternion(cam.quaternion),up=new T.Vector3(0,1,0).applyQuaternion(cam.quaternion);
    const tan=Math.tan(T.MathUtils.degToRad(cam.fov/2));let distance=0;
    for(const x of [-9.45,9.45])for(const z of [-5.4,5.4])for(const y of [-.6,5.9]){
      const p=new T.Vector3(x,y,z).sub(center);
      distance=Math.max(distance,p.dot(dir)+Math.max(Math.abs(p.dot(right))/(tan*cam.aspect),Math.abs(p.dot(up))/tan));
    }
    cam.position.copy(center).addScaledVector(dir,distance*1.025*zoom);cam.lookAt(center);
  }
  function resize(){renderer.setSize(stage.clientWidth||1,stage.clientHeight||1,false);view()}
  new ResizeObserver(resize).observe(stage);resize();
  const ray=new T.Raycaster(),pointer=new T.Vector2();
  function objectAt(e){
    if(!Number.isInteger(pos))return null;
    const bounds=renderer.domElement.getBoundingClientRect();
    pointer.set(2*(e.clientX-bounds.left)/bounds.width-1,1-2*(e.clientY-bounds.top)/bounds.height);
    ray.setFromCamera(pointer,cam);
    const targets=get(pos).targets,ids=new Map();
    for(const [id,o] of Object.entries(targets)){
      for(const item of Array.isArray(o)?o:[o])if(item?.isObject3D)ids.set(item,id);
    }
    for(const hit of ray.intersectObjects([...ids.keys()],true)){
      let node=hit.object,id=null,visible=true;
      while(node){if(!node.visible)visible=false;if(!id&&ids.has(node))id=ids.get(node);node=node.parent}
      if(visible&&id)return id;
    }
    return null;
  }
  let drag=null;
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    hooks.onManual?.();stop();const b=canvas.getBoundingClientRect();
    // Dragging over a leaf turns it. Dragging over the surrounding sky orbits.
    pointer.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
    ray.setFromCamera(pointer,cam);const p=new T.Vector3();
    const floor=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),p);
    const over=floor&&Math.abs(p.x)<=9.2&&Math.abs(p.z)<=5.2;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,pos,az,pitch,mode:over?'turn':'orbit',moved:false};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<6&&!drag.moved)return;
    drag.moved=true;
    if(drag.mode==='turn')setPos(drag.pos-dx/(stage.clientWidth*.53));
    else{az=clamp(drag.az-dx*.004,-.85,.85);pitch=clamp(drag.pitch+dy*.004,.30,1.08);view()}
  });
  canvas.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.moved){const id=objectAt(e);if(id)act(id)}
    drag=null;
  });
  canvas.addEventListener('pointercancel',()=>{drag=null});
  canvas.addEventListener('wheel',e=>{e.preventDefault();hooks.onManual?.();zoom=clamp(zoom*Math.exp(e.deltaY*.001),.75,1.28);view()},{passive:false});
  function resetView(){az=-.075;pitch=.57;zoom=1;view()}
  function setLang(code){lang=code;for(const sp of spreads)if(sp)for(const s of Object.values(sp.surfaces))s.draw(lang)}
  function frame(now){
    const dt=Math.min((now-(prevTime||now))/1000,.06);prevTime=now;tick+=dt;
    if(motion){
      const u=clamp((now-motion.start)/motion.duration);
      pos=motion.from+(motion.to-motion.from)*smooth(u);
      if(u===1){pos=motion.to;motion=null}apply();
    }
    for(const i of active){
      const st=states[i];
      if(st.action&&Number.isInteger(pos)){
        st.timeSinceAction+=dt;st.progress=clamp(st.timeSinceAction/(timings[st.action]||2));
      }
      get(i).world.update?.(tick,st);get(i).actors.update?.(tick,st);
    }
    renderer.render(scene,cam);
  }
  // Initial notification follows construction so the reader can first bind its controls.
  queueMicrotask(()=>{apply();renderer.setAnimationLoop(frame)});
  return {setPos,go,stop,getPos:()=>pos,act,resetView,setLang};
}

