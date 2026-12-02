import { createBook } from './book.js';

const $ = (selector) => document.querySelector(selector);
const pages = [
  { zh:['苏醒','初见海拉鲁','晨风穿过岩壁。林克踏出复苏神庙，在崖边第一次望见远方。'],
    en:['Awakening','A First Glimpse of Hyrule','Link leaves the blue-lit shrine. Beyond the broken ledge, Hyrule stretches into morning.'],
    actions:[['link','走向崖边','Walk to the ledge','他又向前迈了几步。草叶之下，是整个海拉鲁。','A few steps more. All Hyrule lies beyond the grass.'],['shrine','触碰神庙','Touch the shrine','石纹从指尖下亮起，一线蓝光沿着石壁穿行。','A thread of blue wakes and runs along the carved stone.']] },
  { zh:['营火','树荫下的陌生人','篝火噼啪作响。一颗烤苹果搁在石头上，老人抬起了头。'],
    en:['Campfire','The Stranger by the Fire','A baked apple rests on the warm stone. Beneath his hood, the stranger looks up.'],
    actions:[['apple','拿起苹果','Take the apple','林克伸出手。老人转过头来，胡子下面藏着一点笑意。','Link reaches for the apple. A smile stirs beneath the old man’s beard.'],['fire','拨动火堆','Stir the fire','火星从扁石旁飞起，照亮了两个人的脸。','Embers rise between them and warm their faces.']] },
  { zh:['遭遇','林间的脚步','一根木棒从树干后探出。林克停下脚步，把木盾移到身前。'],
    en:['Encounter','Footsteps in the Wood','A club appears beyond a fallen branch. Link stops and raises his wooden shield.'],
    actions:[['scout','惊动哨兵','Alert the lookout','望风的波克布林竖起长耳，回头招呼同伴。','The lookout pricks up its ears and calls over its shoulder.'],['fight','举盾迎击','Raise the shield','木棒撞上盾面，树枝弹开。雪峰上露出一点橙光。','Wood strikes wood. Through the branches, an amber light appears on the snowy ridge.']] },
  { zh:['雪山','冰河上的余火','雪水从岸下流过。林克蹲下来搓暖双手，最后一座神庙就在山腰。'],
    en:['Snowlight','Embers on Mount Hylia','Ice cracks in the river. Link warms his hands beneath the last shrine on the ridge.'],
    actions:[['fire','添一根柴','Feed the fire','冻僵的手指重新暖了起来。','Warmth returns to his fingertips.'],['shrine','走入试炼','Enter the shrine','最后一盏橙灯转为蓝色。四枚试练通过证终于集齐。','The last amber light turns blue. Four Spirit Orbs, together at last.']] },
  { zh:['启程','乘帆向远方','残破的尖拱下，老人把折好的滑翔帆递向林克。崖外，是他曾遥望的海拉鲁。'],
    en:['Departure','Over the Edge','Under the ruined arches, the old man offers a folded paraglider. Hyrule awaits below.'],
    actions:[['elder','听老人告别','Hear the farewell','兜帽向后翻去。海拉鲁国王将滑翔帆交给了林克。','The hood falls back. The King of Hyrule entrusts Link with the paraglider.'],['glider','展开滑翔帆','Unfurl the glider','这一次，他向远方飞去。','This time, he flies toward the horizon.'],['replay','重看启程','Replay departure','山风吹过尖拱，老人再次抬起头。','Wind passes through the arches. The old man raises his head once more.']] }
];
const text = {
  zh:{title:'初始台地',sub:'THE GREAT PLATEAU',atlas:'章节目录',close:'关闭',reset:'复位视角',mute:'关闭纸声',unmute:'开启纸声',prev:'上一页',next:'下一页',progress:'全书进度',play:'开始播放',pause:'暂停播放',again:'从头播放',stage:'初始台地立体书，可轻点纸景或使用下方机关按钮',actions:'纸景机关',nav:'翻页',fold:'纸页正停在折痕上。拖动滑杆，或翻到下一页。'},
  en:{title:'The Great Plateau',sub:'初 始 台 地',atlas:'Chapters',close:'Close',reset:'Reset view',mute:'Mute paper sounds',unmute:'Enable paper sounds',prev:'Previous page',next:'Next page',progress:'Book progress',play:'Start playback',pause:'Pause playback',again:'Play again',stage:'Interactive pop-up book. Touch the scene or use the action buttons below.',actions:'Scene interactions',nav:'Page navigation',fold:'The leaf rests mid-fold. Drag the slider or turn the page.'}
};
let lang = 'zh', book, pos = 0, page = 0, settled = true, touring = false, muted = false;
let frame = 0, tourPage = -1, beat = 0, clock = 0, lastTick = 0;
let revealed = false, flown = false, currentReply = '', replyTimer = 0, soundCtx, lastPaper = 0;
const completed = new Set();
const ticks = $('#ticks'), actions = $('#actions'), slider = $('#progress');
const pad = i => String(i).padStart(2,'0');
const caption = () => currentReply || (settled ? pages[page][lang][2] : text[lang].fold);

function drawNight() {
  const canvas = $('#night'), ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  let seed = 90210;
  const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const n = Math.round(canvas.width*canvas.height/3700);
  for(let i=0;i<n;i++){
    const x=rand()*canvas.width,y=rand()*canvas.height,r=rand();
    ctx.fillStyle='rgba(227,218,187,'+(0.19+r*.55)+')';
    ctx.beginPath();ctx.arc(x,y,0.3+r*.7,0,Math.PI*2);ctx.fill();
    if(r>.966){ctx.fillRect(x-.4,y-3,.8,6);ctx.fillRect(x-2,y-.4,4,.8);}
  }
}
drawNight();window.addEventListener('resize',drawNight);

function unlockSound(){
  if(muted) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if(!Audio) return;
    soundCtx ??= new Audio();
    if(soundCtx.state==='suspended') soundCtx.resume().catch(()=>{});
  } catch {}
}
// A quiet, short band of paper noise, generated locally.
function paperSound(soft=false){
  if(!soundCtx||muted||soundCtx.state!=='running') return;
  const now=soundCtx.currentTime;
  if(now-lastPaper<.24) return;
  lastPaper=now;
  const dur=soft?.12:.24;
  const buffer=soundCtx.createBuffer(1,Math.round(soundCtx.sampleRate*dur),soundCtx.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  const source=soundCtx.createBufferSource(),filter=soundCtx.createBiquadFilter(),gain=soundCtx.createGain();
  source.buffer=buffer;filter.type='bandpass';filter.frequency.setValueAtTime(820,now);filter.frequency.exponentialRampToValueAtTime(480,now+dur);
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(soft?.052:.075,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+dur);
  source.connect(filter).connect(gain).connect(soundCtx.destination);source.start();source.stop(now+dur);
  source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
}

function renderTour(){
  const t=text[lang], el=$('#tour');
  el.querySelector('span').textContent=touring?t.pause:(pos>=4-1e-6?t.again:t.play);
  el.querySelector('use').setAttribute('href',touring?'#i-pause':'#i-play');
  el.setAttribute('aria-pressed',String(touring));
}
function renderActions(){
  actions.replaceChildren();
  for(const item of pages[page].actions){
    if(page===4 && (item[0]==='glider'&&(!revealed||flown)||item[0]==='replay'&&!flown))continue;
    if(page===4 && item[0]==='elder'&&flown)continue;
    const btn=document.createElement('button');
    btn.type='button';btn.textContent=item[lang==='zh'?1:2];btn.disabled=!settled;
    btn.addEventListener('click',()=>{stopTour();unlockSound();book?.act(item[0]);});
    actions.append(btn);
  }
}
function drawChapter(){
  $('#chapter-no').textContent=['I','II','III','IV','V'][page];
  $('#scene-title').textContent=pages[page][lang][1];
  $('#caption').textContent=caption(); renderActions();
}
function pageChanged(p){
  const oldPos=pos,oldPage=page,oldSettled=settled;
  pos=Math.min(4,Math.max(0,p));
  page=Math.round(pos);settled=Math.abs(pos-page)<1e-5;
  slider.value=String(pos);slider.style.setProperty('--filled',pos*25+'%');
  const label=settled?pad(page+1)+' / 05':pad(Math.floor(pos)+1)+' → '+pad(Math.ceil(pos)+1);
  $('#page-label').textContent=label;
  slider.setAttribute('aria-valuetext',settled?pages[page][lang][1]:label);
  $('#previous').disabled=pos<1e-5;$('#next').disabled=pos>4-1e-5;
  if(oldPage!==page||oldSettled!==settled){
    currentReply='';clearTimeout(replyTimer);drawChapter();
    if(!settled&&oldSettled&&Math.abs(pos-oldPos)<1)paperSound();
  }
  [...ticks.children].forEach((btn,i)=>btn.setAttribute('aria-current',String(settled&&i===page)));
  renderTour();
}
function acted(id,i){
  if(i==null) i=page;
  const item=pages[i]?.actions.find(a=>a[0]===id); if(!item)return;
  if(i===4&&id==='elder')revealed=true;
  if(i===4&&id==='glider'){revealed=true;flown=true;}
  if(i===4&&id==='replay'){revealed=false;flown=false;completed.delete('4-elder');completed.delete('4-glider');}
  completed.add(i+'-'+id);paperSound(true);
  if(i!==page||!settled)return;
  currentReply=item[lang==='zh'?3:4];$('#caption').textContent=caption();
  clearTimeout(replyTimer);
  if(id!=='glider')replyTimer=setTimeout(()=>{currentReply='';$('#caption').textContent=caption();},5200);
  renderActions();
}
function localize(){
  const t=text[lang];
  document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  document.title=t.title+' · Interactive Pop-Up Book';
  $('#brand').textContent=t.title;$('#brand-sub').textContent=t.sub;$('#brand-sub').lang=lang==='en'?'zh':'en';
  $('#language').textContent=lang==='zh'?'EN':'中文';$('#language').lang=lang==='zh'?'en':'zh';
  $('#language').setAttribute('aria-label',lang==='zh'?'Switch to English':'切换为中文');
  $('#chapters span').textContent=t.atlas;$('#atlas-title').textContent=t.atlas;
  for(const [id,label] of [['chapters',t.atlas],['close-atlas',t.close],['reset',t.reset],['sound',muted?t.unmute:t.mute],['previous',t.prev],['next',t.next],['progress',t.progress],['stage',t.stage],['actions',t.actions]]){
    const e=document.getElementById(id);e.setAttribute('aria-label',label);if(e.tagName==='BUTTON')e.title=label;
  }
  $('.navigation').setAttribute('aria-label',t.nav);
  $('#sound').querySelector('use').setAttribute('href',muted?'#i-mute':'#i-sound');$('#sound').setAttribute('aria-pressed',String(!muted));
  ticks.replaceChildren();$('#atlas-pages').replaceChildren();
  pages.forEach((entry,i)=>{
    const tick=document.createElement('button');tick.type='button';tick.textContent=entry[lang][0];tick.title=entry[lang][1];tick.onclick=()=>navigate(i);ticks.append(tick);
    const tile=document.createElement('button');tile.type='button';const no=document.createElement('span');no.textContent=pad(i+1);
    tile.append(no,document.createTextNode(entry[lang][1]));tile.onclick=()=>{$('#atlas').close();navigate(i);};$('#atlas-pages').append(tile);
  });
  drawChapter();pageChanged(pos);
}

function navigate(p){stopTour();unlockSound();book?.go(Math.max(0,Math.min(4,p)));}
function stopTour(){
  if(!touring)return;
  touring=false;cancelAnimationFrame(frame);book?.stop();renderTour();
}
const beats=[[[.7,'link'],[3.5,'shrine']],[[.8,'apple'],[3.2,'fire']],[[.7,'scout'],[2.8,'fight']],[[.7,'fire'],[3.1,'shrine']],[[.65,'elder'],[4.1,'glider']]];
const holds=[6.4,6.3,7.4,7.9,11.8];
function tickTour(now){
  if(!touring) return;
  const dt=lastTick?Math.min(.12,(now-lastTick)/1000):0;lastTick=now;
  if(settled){
    if(page!==tourPage){tourPage=page;clock=0;beat=0;}
    clock+=dt;
    const sequence=beats[page];
    if(beat<sequence.length && clock>=sequence[beat][0]){
      const id=sequence[beat++][1];
      if(!completed.has(page+'-'+id))book.act(id);
    }
    if(clock>=holds[page]){
      if(page===4){stopTour();return;}
      book.go(page+1);clock=0;
    }
  }
  frame=requestAnimationFrame(tickTour);
}
$('#tour').addEventListener('click',()=>{
  if(touring){stopTour();return;}
  if(!book)return;
  unlockSound();
  if(pos>=4-1e-6){book.act('replay');completed.clear();book.setPos(0);}
  else book.stop();
  touring=true;tourPage=-1;clock=0;beat=0;lastTick=0;renderTour();
  if(!settled)book.go(Math.ceil(pos));
  frame=requestAnimationFrame(tickTour);
});
function interrupt(){stopTour();unlockSound();}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#tour'))interrupt();},true);
document.addEventListener('wheel',stopTour,{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden) stopTour();});
slider.addEventListener('pointerdown',()=>{interrupt();book?.stop();});
slider.addEventListener('input',()=>{interrupt();book?.setPos(Number(slider.value));});
$('#previous').addEventListener('click',()=>navigate(Math.ceil(pos-1e-6)-1));
$('#next').addEventListener('click',()=>navigate(Math.floor(pos+1e-6)+1));
$('#reset').onclick=()=>{interrupt();book?.resetView();};
$('#sound').onclick=()=>{stopTour();muted=!muted;if(!muted)unlockSound();localize();};
$('#language').onclick=()=>{stopTour();lang=lang==='zh'?'en':'zh';currentReply='';book?.setLang(lang);localize();};
$('#chapters').onclick=()=>{
  stopTour();[...$('#atlas-pages').children].forEach((btn,i)=>btn.setAttribute('aria-current',String(i===page&&settled)));$('#atlas').showModal();
};
$('#atlas').addEventListener('click',e=>{if(e.target===$('#atlas')&&!e.target.getBoundingClientRect().toJSON)return; if(e.target!==$('#atlas'))return; const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();});
$('#close-atlas').onclick=()=>$('#atlas').close();
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||$('#atlas').open)return;
  if(e.target===slider){stopTour();return;}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();if(e.key==='ArrowLeft')$('#previous').click();else $('#next').click();
  }
});
localize();
try{
  book=await createBook($('#stage'),{onChange:pageChanged,onAction:acted,onManual:interrupt});
  $('#loading').hidden=true;pageChanged(book.getPos());
}catch(error){$('#loading').textContent='立体书加载失败，请刷新页面重试。';console.error(error);}
