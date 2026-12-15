'use strict';
const modes={easy:'Лёгкий',medium:'Средний',hard:'Сложный',mix:'Все адреса',retry:'Повторение'};
const modal=$('modal'),details=$('details');
let mode,queue,answers,idx,toastTimer;
function toast(message){
 clearTimeout(toastTimer);$('msg').hidden=!message;$('msg').textContent=message;
 if(message)toastTimer=setTimeout(()=>toast(''),2700)
}
const pools=training.buildPools(homes);
let currentLevel;
function start(m,custom){
 modal.close();
 if(m==='retry')queue=training.shuffle([...custom]);
 else{
  currentLevel=m;
  queue=training.sample(pools,m)
 }
 mode=m;
 idx=0;answers=[];
 $('levelName').textContent=modes[currentLevel];$('level').className=currentLevel;
 $('panel').hidden=false;
 question()
}
function short(b){
 return b.street.replace('улица ','ул. ').replace('проспект','пр.')+', '+b.num.replace(/ /g,'\u00a0')
}
function question(){
 toast('');selected=hover=hintParts=null;revealed=false;goal=queue[idx];
 $('target').textContent=short(goal);$('label').textContent='Найди дом на карте';$('label').className='';
 $('feedback').hidden=true;$('actions').hidden=false;
 $('check').textContent='Проверить';$('hint').disabled=false;
 $('count').textContent=(mode==='retry'?'Повтор ':'Задание ')+(idx+1)+' из '+queue.length;
 $('panel').scrollTop=0;update();layout(true)
}
function update(){
 $('right').textContent=answers.filter(Boolean).length;$('wrong').textContent=answers.filter(x=>!x).length;
 for(const button of scoreButtons)button.setAttribute('aria-label',button.dataset.tip+' — '+button.textContent);
 $('progress').style.gap=Math.min(4,100/queue.length)+'px';
 $('progress').innerHTML=queue.map((_,i)=>'<i class="'+(i<answers.length?(answers[i]?'ok':'bad'):i===idx?'now':'')+'"></i>').join('');
 paint()
}
function choose(x,y,margin){
 const isBase=baseVisible&&!hintParts&&!selected&&Math.abs(x-screenX(base.x))<18&&Math.abs(y-screenY(base.y)+27)<18;
 let b=isBase?base.parts[0]:pick(x,y,margin);
 if(hintParts&&!hintParts.has(b)){toast('Выбери один из жёлтых домов');return}
 if(!b){toast('Нажми на контур дома. Можно приблизить карту.');return}
 toast('');selected=b;hover=null;paint()
}
function answer(skip){
 if(revealed)return;
 if(skip)selected=null;
 if(!skip&&!selected){toast('Сначала выбери дом на карте');return}
 toast('');revealed=true;hover=null;canvas.style.cursor='grab';
 const ok=goal.parts.includes(selected);
 answers.push(ok);
 $('label').textContent=skip?'Пропущено':ok?'Верно!':'Ошибка';
 $('label').className=ok?'ok':'bad';
 $('feedback').textContent=ok?(hintParts?'Дом найден с подсказкой.':'Ты нашёл нужный дом!'):skip?'Правильный дом отмечен зелёным.':(selected.street&&selected.num?'Твой выбор — '+short(selected)+'. ':'')+'Нужный дом отмечен зелёным.';
 $('feedback').hidden=false;$('actions').hidden=true;
 $('check').textContent=idx===queue.length-1?'Показать результат':'Следующий адрес';
 update();layout();focusResult()
}
$('check').onclick=()=>{
 if(!revealed)return answer(false);
 if(idx===queue.length-1)return summary();
 idx++;question()
};
$('skipBtn').onclick=()=>answer(true);
$('hint').onclick=()=>{
 if(hintParts||revealed)return;
 const options=training.hintOptions(goal,hintHomes);
 hintParts=new Set(options.flatMap(home=>home.parts));
 selected=hover=null;
 $('hint').disabled=true;
 $('label').textContent='Выбери один из жёлтых домов';
 focusHint();
};
function dialog(title,html,required=false){
 $('close').hidden=required;
 modal.oncancel=required?e=>e.preventDefault():null;
 toast('');details.innerHTML='<h2>'+title+'</h2>'+html;if(!modal.open)modal.showModal();modal.scrollTop=0
}
function button(label,fn,kind='primary'){
 const el=document.createElement('button');el.className=kind;el.textContent=label;el.onclick=fn;details.append(el);return el
}
const close=()=>{if(!$('close').hidden)modal.close()};
$('close').onclick=close;
modal.onclick=e=>{
 const b=modal.getBoundingClientRect();
 if(e.target===modal&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))close()
};
function levels(){
 dialog('Выбери сложность','',true);
 const items=[['easy','частые адреса'],['medium','более редкие'],['hard','самые редкие'],['mix','10 случайных адресов со всех уровней']];
 for(const [m,d] of items){
  const btn=button(modes[m],()=>start(m),'option');
  let span=document.createElement('small');span.textContent=d;btn.append(span)
 }
 const heading=details.querySelector('h2');
 heading.tabIndex=-1;
 heading.focus()
}
$('help').onclick=()=>{
 dialog('Как играть','<p>Найди заданный дом в Невском районе Санкт-Петербурга. Номера скрыты до проверки.</p><p><b>Двигай карту</b> пальцем или мышью. Меняй масштаб двумя пальцами или колёсиком мыши.</p><p><b>Нажми на здание</b> и выбери «Проверить». До проверки можно поменять выбор. Зелёная метка покажет верный ответ, красная — ошибку.</p><p>Фиолетовая метка «Старт» — ориентир у пр. Большевиков, 11 к2. Подсказка выделит пять домов жёлтым. Выбери один из них. Выбранный дом станет фиолетовым. Пропуск считается ошибкой.</p><p>Чтобы сменить сложность или начать заново, нажми «Перезапуск», подтверди действие и выбери уровень.</p><small>На компьютере можно выбрать карту клавишей Tab, двигать стрелками, менять масштаб клавишами + и − и отмечать дом клавишей Enter.</small>');
 button('Понятно',close);
};
function summary(){
 const bad=queue.filter((b,i)=>!answers[i]);
 dialog('Тренировка завершена','<p>Уровень — <b>'+modes[currentLevel]+'</b><br>Верных ответов — <b>'+(queue.length-bad.length)+' из '+queue.length+'</b></p>');
 button('Попробовать ещё раз',levels);
 if(bad.length)button('Повторить ошибки ('+bad.length+')',()=>start('retry',bad),'text')
}
$('restart').onclick=()=>{
 dialog('Начать заново?','<p>Прогресс текущей тренировки будет потерян. Ты сможешь заново выбрать сложность.</p>');
 button('Начать заново',levels);
 button('Отмена',close,'text').focus()
};
const scoreButtons=document.querySelectorAll('#score button');
const scoreTip=$('scoreTip');
let activeScore=null;
function hideScoreTip(){
 if(!activeScore)return;
 activeScore.setAttribute('aria-expanded','false');
 activeScore=null;
 scoreTip.hidden=true
}
document.addEventListener('click',e=>{
 const button=e.target.closest('#score button');
 const previous=activeScore;
 hideScoreTip();
 if(!button||button===previous)return;
 activeScore=button;
 button.setAttribute('aria-expanded','true');
 scoreTip.textContent=button.dataset.tip;
 scoreTip.hidden=false;
 const mid=$('score').offsetLeft+button.offsetLeft+button.offsetWidth/2;
 const left=Math.max(8,Math.min(mid-scoreTip.offsetWidth/2,scoreTip.offsetParent.clientWidth-scoreTip.offsetWidth-8));
 scoreTip.style.left=left+'px';
 scoreTip.style.top=($('score').offsetTop+$('score').offsetHeight+8)+'px';
 scoreTip.style.setProperty('--pointer',(mid-left)+'px')
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideScoreTip()});
window.addEventListener('resize',hideScoreTip);
levels();
new ResizeObserver(()=>layout()).observe(canvas);
new ResizeObserver(()=>layout()).observe($('panel'));
document.fonts.ready.then(()=>{layout();paint()})
