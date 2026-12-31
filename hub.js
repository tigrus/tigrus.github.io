'use strict';
const $ = s=>document.querySelector(s);
const stage=$('#stage'), modal=$('dialog');
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const definitions={
 keys:['МяуКлав','Учись печатать','/catkey/',48],
 pairs:['МяуПары','Найди все пары','#pairs',6],
 math:['МяуСчёт','Решай примеры','#math',6]
};
const toys=['letters-1','letters-2','letters-4','letters-5','letters-8','letters-11','numbers-2','numbers-5','numbers-7','words-3','words-10','words-11'];
const labels=['Клубок','Рыбка','Колокольчик','Бабочка','Божья коровка','Змей','Лягушка','Мяч','Самолёт','Робот','Пончик','Ракета'];
const levels=[2,3,4,6,8,10];
const mathRules=[[5,'+'],[5,'−'],[10,'+'],[10,'−'],[10,'±'],[20,'±']];
const key='meow.games.v1';
function read(k){try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}}
let state=read(key);
if(typeof state!=='object'||Array.isArray(state))state={};
for(const id of ['pairs','math']){
 const old=state[id];
 if(!old||!Number.isInteger(old.level)||old.level<0||old.level>5||!Array.isArray(old.done))state[id]={level:0,done:[],round:null};
}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
let context;
function pop(right=true){
 if(state.mute||!window.AudioContext)return;
 try{
  context??=new AudioContext();
  if(context.state==='suspended')context.resume().catch(()=>{});
  const t=context.currentTime,o=context.createOscillator(),v=context.createGain();
  o.frequency.setValueAtTime(right?540:295,t);
  o.frequency.exponentialRampToValueAtTime(right?960:205,t+.095);
  v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(.055,t+.009);
  v.gain.exponentialRampToValueAtTime(.0001,t+.14);o.connect(v).connect(context.destination);o.start();o.stop(t+.15);
 }catch{}
}
function soundButton(){
 const b=$('#audio');
 b.innerHTML=icon(state.mute?'mute':'sound');
 b.title=state.mute?'Включить звук':'Выключить звук';
 b.setAttribute('aria-label',b.title);
}
$('#audio').onclick=()=>{state.mute=!state.mute;save();soundButton();pop()};
const rand=max=>Math.floor(Math.random()*max);
function shuffle(items){
 const a=items.slice();
 for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
function progress(id){
 if(id==='keys'){
  const t=read('myauklav.progress.v2');
  const units=Array.isArray(t.progress)?t.progress.slice(0,4).flat().filter(Boolean):[];
  const won=units.filter(a=>a.earned===true).length;
  return {won,started:!!won||units.some(a=>a.index||a.pos)};
 }
 const data=state[id];
 return {won:data.done.filter(Boolean).length,started:!!data.round};
}
function meter(id){
 const n=progress(id).won,total=definitions[id][3];
 return '<div class="meter" aria-label="Пройдено уровней '+n+' из '+total+'">'+icon('star')+'<div class="track"><i style="width:'+100*n/total+'%"></i></div>'+n+' / '+total+'</div>';
}
const glints='<i>'+icon('spark')+icon('spark')+'</i>';
const heading=s=>'<div class="sparkles">'+glints+'<h1>'+s+'</h1>'+glints+'</div>';
function dashboard(stats){
 const count=Object.keys(definitions).reduce((sum,id)=>sum+progress(id).won,0);
 const cards=Object.entries(definitions).map(([id,[title,desc,url,total]])=>{
  const {won,started}=progress(id);
  const cta=won===total?'Ещё раз':started?'Продолжить':'Играть';
  const picture='<img class="cover" alt="" src="covers/'+id+'.webp">';
  if(stats)return '<a class="line '+id+'" href="'+url+'">'+picture+'<div><h3>'+title+'</h3>'+meter(id)+'<small>'+(id==='keys'?'Наклейки за уроки':'Звёзды за уровни')+'</small></div>'+icon('play')+'</a>';
  return '<a class="card '+id+'" href="'+url+'" aria-label="'+title+'. '+cta+'">'+picture+'<div class="details"><h2>'+title+'</h2><p>'+desc+'</p>'+meter(id)+'<span class="go">'+icon('play')+cta+'</span></div></a>';
 }).join('');
 stage.innerHTML=stats?'<section class="sheet"><h1>Мои успехи</h1><p>Пройдено уровней — '+count+' из 60</p>'+cards+'<p>Прогресс хранится в этом браузере.</p></section>':heading('Во что сыграем?')+'<div class="games">'+cards+'</div>';
}
let page='home',timer,locked=false,first=null;
function resetUI(){clearTimeout(timer);first=null;locked=false;modal.close()}
function showPage(){
 resetUI();
 page=location.hash.slice(1);
 if(!['pairs','math','progress'].includes(page))page='home';
 $('#stats').hidden=page!=='home';
 $('#homeLink').hidden=page==='home';
 document.title=page==='home'?'МяуИгры — играем и учимся':(definitions[page]?.[0]||'Мои успехи')+' · МяуИгры';
 if(page==='home'||page==='progress')dashboard(page==='progress');
 else start();
 window.scrollTo(0,0);
}
function questions(n){
 const [max,sign]=mathRules[n],all=[];
 for(let a=1;a<=max;a++)for(let b=1;b<=max;b++){
  if(sign!=='−'&&a+b<=max)all.push([a,'+',b,a+b]);
  if(sign!=='+'&&a>=b)all.push([a,'−',b,a-b]);
 }
 return shuffle(all).slice(0,8).map(([a,s,b,v])=>{
  const distractors=Array.from({length:max+1},(_,i)=>i).filter(i=>i!==v&&Math.abs(i-v)<=4);
  return {expr:a+' '+s+' '+b,answer:v,choices:shuffle([v,...shuffle(distractors).slice(0,2)])};
 });
}
function newRound(id,n){
 if(id==='pairs'){
  const cards=shuffle(toys).slice(0,levels[n]);
  return {cards:shuffle([...cards,...cards]),found:[],moves:0};
 }
 return {list:questions(n),i:0,misses:0};
}
function start(replay=false){
 resetUI();
 const d=state[page],n=d.level;
 if(replay||!d.round)d.round=newRound(page,n);
 save();
 stage.innerHTML='<section class="sheet '+page+'"><div class="topline"><h1>'+definitions[page][0]+'</h1><button id="choose">Уровень '+(n+1)+icon('drop')+'</button></div><div id="gameArea"></div></section>';
 $('#choose').onclick=choose;
 if(page==='pairs')pairs();else math();
}
function choose(){
 const d=state[page];
 if(locked)return;
 $('#options').innerHTML='<h2 id="dialogTitle">Выбери уровень</h2><div class="levels '+page+'">'+levels.map((_,i)=>'<button class="level" aria-label="Уровень '+(i+1)+'">'+(d.done[i]?icon('star'):'')+(i+1)+'</button>').join('')+'</div><button class="secondary" id="restart">'+icon('again')+'Начать заново</button>';
 modal.showModal();
 modal.querySelectorAll('.level').forEach((b,i)=>b.onclick=()=>{if(i===d.level){modal.close();return}d.level=i;start(true)});
 $('#restart').onclick=()=>start(true);
}
$('.close').onclick=()=>modal.close();
function pairs(){
 const r=state.pairs.round;
 $('#gameArea').innerHTML='<p id="hint" role="status">Найди одинаковые картинки</p><div class="grid"></div><div class="summary"></div>';
 const grid=$('.grid');
 const len=r.cards.length;
 grid.style.gridTemplateColumns='repeat('+(len===4?2:len===6?3:len===20?5:4)+',1fr)';
 if(len<=6)grid.style.width='min(93%,42vh)';
 function summary(){$('.summary').textContent='Найдено пар — '+r.found.length+' из '+len/2+' · Ходов — '+r.moves}
 function reveal(el,value){
  el.classList.add('open');
  el.innerHTML='<img alt="'+labels[toys.indexOf(value)]+'" src="art/'+value+'.webp">';
  el.removeAttribute('aria-label');
 }
 function hide(el,i){
  el.className='tile';el.setAttribute('aria-label','Карточка '+(i+1));el.innerHTML=icon('paw');
 }
 function mark(el){el.disabled=true;el.classList.add('matched')}
 r.cards.forEach((value,i)=>{
  const el=document.createElement('button');grid.append(el);hide(el,i);
  if(r.found.includes(value)){reveal(el,value);mark(el)}
  el.onclick=()=>{
   if(locked||el===first?.el||el.disabled)return;
   reveal(el,value);
   if(!first){first={el,value,i};$('#hint').textContent='Где вторая такая же?';pop();return}
   const previous=first;first=null;r.moves++;
   if(previous.value===value){
    mark(previous.el);mark(el);r.found.push(value);pop();
    $('#hint').textContent='Есть пара!';
    if(r.found.length*2===len){finish('Все пары найдены!','Ходов — '+r.moves);return}
   }else{
    pop(false);locked=true;$('#hint').textContent='Запомни картинки и попробуй ещё';
    timer=setTimeout(()=>{hide(previous.el,previous.i);hide(el,i);locked=false},850);
   }
   summary();save();
  };
 });
 summary();
}
function math(){
 const r=state.math.round,q=r.list[r.i];
 const holder=$('#gameArea');
 holder.innerHTML='<p id="hint" role="status">Выбери ответ</p><div class="formula"></div><div class="numbers"></div><div class="summary">Пример '+(r.i+1)+' из '+r.list.length+'</div>';
 $('.formula').textContent=q.expr+' = ';
 const result=document.createElement('b');result.textContent='?';$('.formula').append(result);
 q.choices.forEach(value=>{
  const btn=document.createElement('button');btn.className='answer';btn.textContent=value;
  $('.numbers').append(btn);
  btn.onclick=()=>{
   if(locked||btn.disabled)return;
   btn.disabled=true;
   if(value!==q.answer){
    r.misses++;btn.classList.add('miss');$('#hint').textContent='Попробуй ещё!';pop(false);save();return;
   }
   pop();btn.classList.add('good');result.textContent=value;locked=true;
   $('#hint').textContent='Верно!';r.i++;
   if(r.i===r.list.length){finish('Всё решено!',r.misses?'Верных ответов — 8. Ошибок — '+r.misses:'Все 8 примеров без ошибок!');return}
   save();timer=setTimeout(()=>{locked=false;math()},550);
  };
 });
}
function finish(title,details){
 locked=true;
 const d=state[page],previous=d.level;
 d.done[previous]=true;
 const next=levels.findIndex((_,i)=>!d.done[i]);
 d.level=next<0?previous:next;d.round=null;save();
 $('#choose').disabled=true;
 timer=setTimeout(()=>{
  locked=false;
  stage.innerHTML='<section class="sheet '+page+'"><img class="winpic" src="art/letters-12.webp" alt="Кубок"><h2>'+title+'</h2><p></p><div class="wins">'+levels.map((_,i)=>'<span style="opacity:'+(d.done[i]?1:.21)+'">'+icon('star')+'</span>').join('')+'</div><div class="actions"><button id="redo" class="secondary">Ещё раз</button>'+(next<0?'<a class="go" href="#home">Все игры</a>':'<button id="next" class="go">Уровень '+(next+1)+'</button>')+'</div></section>';
  $('.sheet p').textContent=details+(next<0?' · Все уровни пройдены!':'');
  $('#redo').onclick=()=>{d.level=previous;start(true)};
  if($('#next'))$('#next').onclick=()=>start(true);
 },650);
}
window.addEventListener('hashchange',showPage);
window.addEventListener('pageshow',e=>{if(e.persisted)showPage()});
window.addEventListener('storage',e=>{if(e.key==='myauklav.progress.v2'&&['home','progress'].includes(page))dashboard(page==='progress')});
soundButton();showPage();
