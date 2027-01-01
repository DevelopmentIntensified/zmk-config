const DATA=__DATA__;
const SRC={v52:"Sunaku's v52",goexp:'Your Go60 export',corne:'Your Corne keymap',new:'New in this merge',moergo:"MoErgo's stock Go60 config",export:'Your Glove80 export',gaming:'Your old Corne Gaming layer'};
const NOTE={
corne:{_:'All of these layers are your existing Corne keymap. The only edits: Gaming and Gaming2 were removed, and three Movement keys were added (select all, word left, word right).'},
go60:{Base:'Corne base laid onto the Go60 grid, with the Corne thumb order and holds: Esc, Backspace, Del on the left and Tab, Space, Enter on the right. The two bottom-row keys next to the thumb clusters are spare 4th thumb keys: Backspace (holds Numbers) on the left and the Windows key on the right. The number row and bracket row are new shortcuts.',Gaming:'Your old Corne Gaming layer, moved onto the Go60 grid. Toggle it from the Lower layer.','Trackpad click':'New. It switches on while you touch either trackpad and off 300 ms after the last touch. The thumb keys click.',Lower:'Corne Lower layer plus new toggles for Emoji, World, System, Mouse keys and Age of Empires.',AoE:'Age of Empires, set up for playing with the left hand only: plain A S D F G, Shift and Ctrl on the left thumbs, idle keys on the outer edge. The inner left thumb holds the AoE second layer. Leave AoE with the innermost right thumb key (Tab on Base), which goes back to Base.','AoE second layer':'Hold the inner left thumb while in AoE: control groups 6 to 9 and 0 on the Q row, F1 to F5 on the A row, F6 to F10 on the Z row.',Magic:"Sunaku's v52 Magic layer from the Go60 example, with the keys that switched to Colemak and macOS removed.",Emoji:"Sunaku's v52 Emoji layer, unchanged.",World:"Sunaku's v52 World layer (accents and symbols for other languages), unchanged.",System:"Sunaku's v52 System layer, unchanged.",'Mouse keys':"Sunaku's v52 keyboard mouse layer, unchanged.",Factory:"Sunaku's v52 Factory layer, unchanged.",_:'Corne layer laid onto the Go60 grid. Keys outside the Corne core are new shortcuts or empty.'},
glove80:{Base:'Corne base laid onto the Glove80 grid. F-keys, number row, arrows, Page Up/Down and brackets are new shortcuts. Space and Backspace are on the outermost lower thumb keys.',Gaming:'Your old Corne Gaming layer, moved onto the Glove80 grid.',Lower:'Corne Lower layer plus new toggles for Emoji, World, System, Mouse keys and Age of Empires.',AoE:'Age of Empires keys from your Glove80 export (reusing the old Colemak slot).',Magic:"Sunaku's v52 Magic layer, with the keys that switched to Dvorak, Colemak, Enthium and macOS removed.",Emoji:"Sunaku's v52 Emoji layer, unchanged.",World:"Sunaku's v52 World layer, unchanged.",System:"Sunaku's v52 System layer, unchanged.",'Mouse keys':"Sunaku's v52 keyboard mouse layer, unchanged.",Factory:"Sunaku's v52 Factory layer, unchanged.",_:'Corne layer laid onto the Glove80 grid. Keys outside the Corne core are new shortcuts or empty.'}};
const $=i=>document.getElementById(i);
let bi=0,view=0,sel=-1,swapMode=false,swapTo=-1;
let active=[]; // extra layer indices held/toggled, on top of the base layer
let notes=[]; // feedback docs
let db=null;
const bd=()=>DATA.boards[bi];
const lidx=n=>{const L=bd().layers;let i=L.findIndex(l=>l.name===n);if(i<0&&n==='Querty')i=0;return i};
function lab(k){const m={ESCAPE:'Esc',BACKSPACE:'⌫',BSPC:'⌫',DELETE:'Del',DEL:'Del',SPACE:'Space',ENTER:'Enter',RET:'Enter',TAB:'Tab',LEFT_GUI:'Gui',LEFT_ALT:'Alt',LEFT_CONTROL:'Ctrl',RIGHT_GUI:'Gui',RIGHT_ALT:'Alt',RCTRL:'Ctrl',LSHIFT:'Shift',RIGHT_SHIFT:'Shift',LSHFT:'Shift',RSHFT:'Shift',SEMICOLON:';',SEMI:';',COMMA:',',DOT:'.',PERIOD:'.',FSLH:'/',BSLH:'\\',MINUS:'-',EQUAL:'=',GRAVE:'`',SQT:"'",APOS:"'",LBKT:'[',RBKT:']',LEFT_BRACKET:'[',RIGHT_BRACKET:']',UP_ARROW:'↑',DOWN_ARROW:'↓',UP:'↑',DOWN:'↓',LEFT:'←',RIGHT:'→',PG_UP:'PgUp',PG_DN:'PgDn',NUMBER_0:'0',CAPS:'Caps',STAR:'*',PERCENT:'%',AMPERSAND:'&',AMPS:'&',EXCLAMATION:'!',EXCL:'!',ASTERISK:'*',DOLLAR:'$',DLLR:'$',POUND:'#',HASH:'#',AT_SIGN:'@',AT:'@',CARET:'^',PIPE:'|',COLON:':',PLUS:'+',GREATER_THAN:'>',LESS_THAN:'<',UNDERSCORE:'_',LEFT_PARENTHESIS:'(',RIGHT_PARENTHESIS:')',commaperiod:', .',PRCNT:'%',TILDE:'~',LBRC:'{',RBRC:'}'};
 if(!k)return '';let s=k.replace(/^N(\d)$/,'$1').replace(/^NUMBER_/,'');return m[s]||m[k]||s}
// effective key at position: topmost active layer (highest index) with a non-trans key, else base
function effLayer(i){const L=bd().layers;const stack=[...active].sort((a,b)=>b-a);for(const li of stack){const k=L[li].keys[i];if(k&&k.t!=='trans')return li}return view}
function toast(m){const t=$('toast');t.textContent=m;t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',2600)}
function holdInfo(k){ // classify what a hold does
 if(!k.h)return null;const h=k.h;
 let m=h.match(/^(hold|go|toggle|sticky) (.+)$/);
 if(m){const li=lidx(m[2]);return li>=0?{kind:m[1],li}:null}
 const li=lidx(h);return li>=0?{kind:'holdtap',li}:null}
const KIND={hold:'Hold',holdtap:'Hold',go:'Tap to switch with',toggle:'Tap to toggle with',sticky:'Tap (one-shot) with'};
function reachList(target){const b=bd(),out=[];b.layers.forEach((L,from)=>{L.keys.forEach((k,pos)=>{const h=holdInfo(k);if(h&&h.li===target&&from!==target)out.push({from:L.name,fromIdx:from,pos,kind:h.kind,key:k})})});
 // collapse the same key repeated on many layers
 const seen={},res=[];out.forEach(o=>{const id=o.pos+'|'+o.kind;if(seen[id]){seen[id].layers.push(o.from)}else{seen[id]={...o,layers:[o.from]};res.push(seen[id])}});return res}
function reachHtml(target){const b=bd(),r=reachList(target);if(target===0)return '';if(!r.length)return '<br><span class="mut">How to reach it: no key on this board opens this layer.</span>';
 return '<br><strong>How to reach it:</strong><ul class="reach">'+r.map(o=>{const kl=lab(o.key.k)||'layer';const where=o.layers.length>3?'on every layer that has this key':'from '+o.layers.join(', ');return `<li>${KIND[o.kind]||o.kind} the <b>${kl}</b> key ${o.pos}${b.main.includes(o.pos)?' (main thumb key)':''}, ${where}</li>`}).join('')+'</ul>'}
function render(){
 const b=bd(),Lall=b.layers;
 $('boards').innerHTML='';DATA.boards.forEach((x,i)=>{const e=document.createElement('button');e.className='t';e.textContent=x.name;e.setAttribute('aria-pressed',i==bi);e.onclick=()=>{bi=i;view=0;active=[];sel=-1;swapMode=false;render()};$('boards').append(e)});
 $('layers').innerHTML='';Lall.forEach((x,i)=>{const e=document.createElement('button');e.className='t';e.textContent=x.name;e.setAttribute('aria-pressed',i==view&&active.length==0);e.onclick=()=>{view=i;active=[];render()};$('layers').append(e)});
 const L=Lall[view];
 const shown=new Set(b.layers[view].keys.map(k=>k.s)); $('legend').innerHTML='<span style="--c:#999;background:var(--core)">core key</span><span class="sw" style="--c:#999">extra key</span><span style="outline:3px solid var(--main);outline-offset:-2px;--c:#999">main thumb key</span>'+Object.keys(SRC).filter(s=>shown.has(s)).map(s=>`<span style="--c:${{corne:'#2e7d32',new:'#e8a100',moergo:'#7b1fa2',goexp:'#00897b',v52:'#8e24aa',export:'#0277bd',gaming:'#c2185b'}[s]}">${SRC[s]}</span>`).join('');
 $('state').textContent='Showing: '+(active.length?[...active].sort((a,b)=>a-b).map(i=>Lall[i].name).join(' + ')+' over '+Lall[view].name:Lall[view].name);
 const core=new Set(b.core),main=new Set(b.main);
 let mx=0,my=0;b.geo.forEach(([x,y,r])=>{mx=Math.max(mx,x);my=Math.max(my,y)});
 const bdv=$('board');bdv.style.width=(mx*56+52)+'px';bdv.style.height=(my*56+54)+'px';bdv.innerHTML='';
 const bl=bd().id;
 b.geo.forEach(([x,y,r],i)=>{const li=effLayer(i),k=Lall[li].keys[i];const e=document.createElement('div');
  e.className='key'+(core.has(i)?'':' extra')+(main.has(i)?' main':'')+(k.t=='trans'?' trans':'')+(k.t=='none'?' none':'')+(i==sel?' sel':'')+(i==swapTo?' swapto':'');
  const hi=holdInfo(k);if(hi){e.classList.add('trig');e.dataset.leads=Lall[hi.li].name}e.dataset.s=k.s;e.dataset.pos=i;e.style.left=x*56+'px';e.style.top=y*56+'px';if(r)e.style.transform='rotate('+r+'deg)';
  const name=`${b.name.split(' (')[0]} · ${Lall[li].name} · pos ${i}`+(hi?` · opens ${Lall[hi.li].name}`:'');e.setAttribute('aria-label',name);e.title=name;
  e.innerHTML=(k.t=='trans'?'<b>▽</b>':`<b>${lab(k.k)}</b>`)+(k.h?`<i>${lab(k.h)}</i>`:'')+(notes.some(n=>n.board==bl&&n.pos==i)?'<span class="dot" title="has your feedback"></span>':'');
  wire(e,i,k);bdv.append(e)});
 const n=(NOTE[b.id][L.name]||NOTE[b.id]._);$('layerNote').innerHTML='<strong>'+L.name+'</strong>: '+n+reachHtml(view);
 if(sel>=0)info(sel);
 renderFb();
}
let press=null;
function wire(e,i,k){
 e.addEventListener('pointerdown',ev=>{ev.preventDefault();
  if(swapMode){swapTo=i;render();finishSwap();return}
  const h=holdInfo(k);press={i,h,t:null,on:false};
  if(h&&h.kind==='hold'){active=[...new Set([...active,h.li])];press.on=true;render()}
  else if(h&&h.kind==='holdtap'){press.t=setTimeout(()=>{press.on=true;active=[...new Set([...active,h.li])];render()},180)}
 });
}
function endPress(i,k,left){
 if(!press||press.i!==i)return;const p=press;press=null;clearTimeout(p.t);
 const h=p.h;
 if(h&&(h.kind==='hold'||h.kind==='holdtap')&&p.on){active=active.filter(x=>x!==h.li);render();return}
 if(left)return;
 if(h&&h.kind==='go'){view=h.li;active=[];sel=i;render();info(i);return}
 if(h&&h.kind==='toggle'){active=active.includes(h.li)?active.filter(x=>x!==h.li):[...active,h.li];sel=i;render();info(i);return}
 sel=i;render();info(i);openFb(i);
}
function info(i){const b=bd(),li=effLayer(i),L=b.layers[li],k=L.keys[i];const core=b.core.includes(i);
 $('info').innerHTML=`<strong>${b.name.split(' (')[0]} · ${L.name} · pos ${i}</strong><br>Tap: ${k.t=='trans'?'passes through to the layer below':(k.k||'nothing')}${k.h?` · Hold/action: ${k.h}`:''}${(()=>{const h=holdInfo(k);return h?`<br><strong>${KIND[h.kind]||h.kind} → ${b.layers[h.li].name} layer</strong>`:''})()}<br><span class="mut">${core?'Corne core key':'Extra key, not on the Corne'}${b.main.includes(i)?' · main thumb key':''} · source: ${SRC[k.s]}</span>`}
addEventListener('pointerup',()=>{if(press)endPress(press.i,null)});addEventListener('pointercancel',()=>{if(press)endPress(press.i,null,true)});
// PC keyboard
const PCMAP={' ':'Space',Enter:'Enter',Tab:'Tab',Backspace:'⌫',Delete:'Del',Escape:'Esc',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',PageUp:'PgUp',PageDown:'PgDn',CapsLock:'Caps'};
addEventListener('keydown',ev=>{
 if(/TEXTAREA|INPUT/.test(document.activeElement.tagName)||ev.ctrlKey||ev.metaKey||ev.altKey||ev.repeat)return;
 const want=PCMAP[ev.key]||(ev.key.length==1?ev.key.toUpperCase():null);if(!want)return;
 const b=bd();let found=null;
 const tryLayer=li=>{const ks=b.layers[li].keys;for(let i=0;i<ks.length;i++){const k=ks[i];if(k.t==='trans'||k.t==='none')continue;if(lab(k.k).toUpperCase()===want.toUpperCase()&&(!k.h||true)){return i}}return -1};
 let li=null,pos=-1;
 for(let i=0;i<b.geo.length;i++){const l=effLayer(i),k=b.layers[l].keys[i];if(k.t!=='trans'&&k.t!=='none'&&lab(k.k).toUpperCase()===want.toUpperCase()){pos=i;break}}
 if(pos>=0){const el=document.querySelector(`.key[data-pos="${pos}"]`);if(el){el.classList.add('hit');setTimeout(()=>el.classList.remove('hit'),180)}ev.preventDefault();return}
 for(let l=0;l<b.layers.length;l++){const p=tryLayer(l);if(p>=0){toast(`"${want}" is on the ${b.layers[l].name} layer (pos ${p}), not on the layer you are showing.`);ev.preventDefault();return}}
 toast(`"${want}" is not on any ${b.name.split(' (')[0]} layer.`);
});
$('reset').onclick=()=>{view=0;active=[];swapMode=false;swapTo=-1;render()};
// feedback
function keyName(board,layer,pos){return `${board} · ${layer} · pos ${pos}`}
function openFb(i){const b=bd(),li=effLayer(i),L=b.layers[li],k=L.keys[i];
 $('fbBox').hidden=false;$('fbTitle').textContent='Feedback on '+keyName(b.name.split(' (')[0],L.name,i)+' ("'+(lab(k.k)||k.h||'empty')+'")';
 const ex=notes.find(n=>n.board==b.id&&n.pos==i&&n.layer==L.name&&n.kind=='note');$('fbText').value=ex?ex.text:'';$('fbText').dataset.pos=i;$('fbText').dataset.layer=L.name;$('fbHint').textContent=''}
$('fbSave').onclick=async()=>{const b=bd(),pos=+$('fbText').dataset.pos,layer=$('fbText').dataset.layer,text=$('fbText').value.trim();if(!text)return;
 const L=b.layers.find(l=>l.name==layer),k=L.keys[pos];
 const id=`note_${b.id}_${layer}_${pos}`.replace(/\W/g,'_');
 await saveNote({id,kind:'note',board:b.id,boardName:b.name.split(' (')[0],layer,pos,label:lab(k.k)||k.h||'empty',text});
 $('fbHint').textContent='Saved.'};
$('fbSwap').onclick=()=>{if(sel<0)return;swapMode=true;$('fbHint').textContent='Now click the key to swap with.'};
async function finishSwap(){const b=bd(),a=sel,c=swapTo;swapMode=false;
 if(a<0||c<0||a===c){swapTo=-1;render();return}
 const la=effLayer(a),L=b.layers[la],lc=effLayer(c);
 const ka=L.keys[a],kc=b.layers[lc].keys[c];
 const id=`swap_${b.id}_${L.name}_${a}_${c}`.replace(/\W/g,'_');
 const text=`Swap ${lab(ka.k)||ka.h||'empty'} (pos ${a}) with ${lab(kc.k)||kc.h||'empty'} (pos ${c}) on ${L.name}`;
 await saveNote({id,kind:'swap',board:b.id,boardName:b.name.split(' (')[0],layer:L.name,pos:a,swapWith:c,label:lab(ka.k)||ka.h||'empty',text});
 swapTo=-1;toast('Swap suggestion saved.');render()}
async function saveNote(n){n.ts=Date.now();const i=notes.findIndex(x=>x.id===n.id);if(i>=0)notes[i]=n;else notes.push(n);
 persistLocal();
 if(db){try{await db.doc('feedback/'+n.id).set(n)}catch(e){$('fbStore').textContent='(could not save to the page, kept in this browser)'}}
 render()}
async function delNote(id){notes=notes.filter(n=>n.id!==id);persistLocal();if(db){try{await db.doc('feedback/'+id).delete()}catch(e){}}render()}
function persistLocal(){try{localStorage.setItem('kfb',JSON.stringify(notes))}catch(e){}}
function renderFb(){const el=$('fbList');if(!notes.length){el.textContent='Nothing yet.';return}
 el.innerHTML='';notes.slice().sort((a,b)=>a.ts-b.ts).forEach(n=>{const d=document.createElement('div');d.className='fb';const s=document.createElement('span');s.textContent=`${n.kind=='swap'?'↔ ':''}${keyName(n.boardName,n.layer,n.pos)}: ${n.text}`;const x=document.createElement('button');x.className='s';x.textContent='Remove';x.onclick=()=>delNote(n.id);d.append(s,x);el.append(d)})}
$('fbCopy').onclick=async()=>{const txt='Keymap feedback:\n'+notes.slice().sort((a,b)=>a.ts-b.ts).map(n=>`- ${n.kind=='swap'?'[swap] ':''}${keyName(n.boardName,n.layer,n.pos)}: ${n.text}`).join('\n');
 try{await navigator.clipboard.writeText(txt);toast('Copied. Paste it into the chat.')}catch(e){window.prompt?0:0;$('fbList').insertAdjacentHTML('beforeend','<pre>'+txt.replace(/</g,'&lt;')+'</pre>');toast('Copy was blocked; the text is shown above to copy by hand.')}};
try{notes=JSON.parse(localStorage.getItem('kfb')||'[]')}catch(e){}
render();
(async()=>{try{if(!self.claude||!claude.use)return;db=await claude.use('db');if(!db)return;
 const t=setTimeout(()=>{},10000);
 db.collection('feedback').onSnapshot(s=>{clearTimeout(t);const rows=s.docs.map(d=>d.data());if(s.metadata&&s.metadata.fromCache&&!rows.length)return;notes=rows.map(r=>({...r}));persistLocal();$('fbStore').textContent='(saved on the page)';render()},e=>{$('fbStore').textContent='(saving to the page failed, kept in this browser)'})}catch(e){}})();
