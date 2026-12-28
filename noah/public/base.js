// 노아 : 저장, 닉네임, 첫 화면, 방(멀티플레이). 게임 자체는 game.js 에 있다
const $=id=>document.getElementById(id)
// 기록은 이 브라우저에 남는다. 저장이 막힌 곳에서는 켜 둔 동안만 기억한다
const CLOUD=self.NoahCloud||null,VIEWS=self.NoahViews||{},mem={},ls=new Proxy({},{get(_,k){if(CLOUD&&CLOUD.has(k))return CLOUD.get(k);try{let v=localStorage.getItem('noah.'+String(k));if(v!=null)return v}catch(e){}return mem[k]},set(_,k,v){if(CLOUD&&CLOUD.has(k)){CLOUD.set(k,String(v));return true}mem[k]=String(v);try{localStorage.setItem('noah.'+String(k),String(v))}catch(e){}return true},deleteProperty(_,k){delete mem[k];try{localStorage.removeItem('noah.'+String(k))}catch(e){}return true}})
let code='',side=0,page=0
const SAFE={t:0,r:0,b:0,l:0}
// 알림 : 게임 안, 창 안, 첫 화면의 알림을 모두 여기서 띄운다. 최대 세 장까지 쌓이고, 연출이 나오는 동안에는 기다렸다가 보여 준다
const NTK=['warn','info','mail','trade','duel','hot','folk','room','gear','up','coin','heart','cos','ok'],NTR=[['trade',/못한 물건을 돌려/],['hot',/핫타임.*(도착|보냈|켜졌)/],['warn',/없어요|모자라|못했|못해|않아서|않아요|필요해요|안 돼|막혔|끊|취소|그만뒀|멈췄|끝났어요|나중에|다음에|싶대요|가득 차|주세요|한 번 더|끼리만|만 보낼 수|까지 (담|올릴)|뒤에 신청|있을 때 (신청|볼)|아니에요|중이에요[.!]?$|중에는|아직|이미|예요\.$|먼저 .*해야|보기만|다 썼|잠근|가장 높은|지금 쓰는/],['trade',/교환|물건/],['duel',/대결|결투|기권[했해]/],['mail',/우편|편지|선물/],['folk',/지었어요|식구|놓았어요|건물|땅을/],['up',/강화|배웠|옵션이|더 좋은|번 칸에|승급|컬렉션|%를 받아요/],['heart',/쉬었|체력|일으켜|일어나|♥|같이 사냥|도와 달라/],['cos',/차림|칭호|닉네임|데미지 스킨|님이에요/],['room',/방[을에이 ]|들어왔|나갔|음성|마이크|모두에게|불렀|온대요|채팅|듣기만/],['coin',/동전|골드|젤리|장을 [샀썼]|무료 입장|뽑기권/],['gear',/무기|장비|갑옷|얻었어요/],['ok',/저장|가장 좋아요|바꿨어요|보냈|켰어요|껐어요|설치|거뒀|이겼|복사/]]
const ntKind=t=>{for(let [k,r] of NTR)if(r.test(t))return k;return 'info'},ntIc=k=>'<i class="ni" style="--n:'+Math.max(0,NTK.indexOf(k))+'"></i>'
const Nt={L:[],h:0,at:0,dk:'',
 where(){let d=document.querySelectorAll('dialog[open]'),f=document.activeElement,t=$('tkBox'),ty=!!f&&/^(INPUT|TEXTAREA)$/.test(f.tagName)&&!/range|checkbox|radio/.test(f.type);return ty||t&&!t.hidden?'top':d.length?'win':view==='play'?'play':'top'},
 wait(){let v=$('hView');return view==='play'&&!document.querySelector('dialog[open]')&&!!v&&(v.classList.contains('cine')||v.classList.contains('pgon'))},
 put(){let e=$('toast'),w=this.where(),k=[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join(),q=this.wait();if(e.dataset.w!==w)e.dataset.w=w;e.classList.toggle('off',q)
  if(w==='play'){let H=innerHeight,a=$('hAuto'),r=a&&a.getBoundingClientRect(),l=$('hLog'),y=r&&r.height&&r.top>H*.45?H-r.top+12:H*.38;if(document.documentElement.classList.contains('u-land'))y=l&&l.children.length?H-l.getBoundingClientRect().top+8:SAFE.b+46;e.style.setProperty('--ny',Math.round(y)+'px')}
  if(w==='win'){let b=[...document.querySelectorAll('dialog[open]')].pop().getBoundingClientRect();e.style.setProperty('--nx',Math.round(b.left+b.width/2)+'px');e.style.setProperty('--nw',Math.round(b.width-24)+'px')}
  if(e.showPopover){if(!e.hasAttribute('popover'))e.setAttribute('popover','manual');let o=e.matches(':popover-open');if(!o||k!==this.dk)try{if(o)e.hidePopover();e.showPopover()}catch(x){}}
  else{let d=[...document.querySelectorAll('dialog[open]')].pop()||document.body;if(e.parentNode!==d)d.append(e)}
  this.dk=k;return q},
 tick(ms){let q=this.put();if(!q)for(let c of this.L)if((c.left-=ms)<=0&&!c.out){c.out=1;c.e.classList.add('out');setTimeout(()=>{c.e.remove();this.L=this.L.filter(x=>x!==c);if(!this.L.length)this.stop()},matchMedia('(prefers-reduced-motion:reduce)').matches?0:210)}},
 stop(){clearInterval(this.h);this.h=0;let e=$('toast');try{if(e.hidePopover&&e.matches(':popover-open'))e.hidePopover()}catch(x){}e.hidden=true},
 clear(){for(let c of this.L)c.e.remove();this.L=[];this.stop()},
 add(t,k){t=String(t==null?'':t);if(!t)return this.clear();let e=$('toast'),ms=Math.min(6000,2500+t.length*58),c=this.L.find(c=>c.t===t&&!c.out);if(c){c.left=ms;c.n++;let b=c.e.lastElementChild;b.hidden=false;b.textContent='×'+Math.min(99,c.n);b.animate&&b.animate([{transform:'scale(1.5)'},{transform:'none'}],180);return}
  while(this.L.filter(c=>!c.out).length>=(innerHeight<700?2:3)){let o=this.L.find(c=>!c.out);o.e.remove();this.L=this.L.filter(x=>x!==o)}
  let d=document.createElement('div');d.className='nt in';d.innerHTML=ntIc(k||ntKind(t))+'<span></span><b hidden></b>';d.children[1].textContent=t;e.hidden=false;e.append(d);c={t,e:d,left:ms,n:1};this.L.push(c);this.put()
  if(d.offsetHeight>44){let r=document.createRange();r.selectNodeContents(d.children[1]);let w=Math.ceil(r.getBoundingClientRect().width)+1;if(w>40)d.children[1].style.width=w+'px'}
  let h=d.offsetHeight+6,s=e.dataset.w==='top'?-1:1;if(d.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches)for(let o of this.L)if(o!==c&&!o.out)o.e.animate([{transform:'translateY('+h*s+'px)'},{transform:'none'}],{duration:200,easing:'ease-out'})
  setTimeout(()=>d.classList.remove('in'),260);if(!this.h){this.at=Date.now();this.h=setInterval(()=>{let n=Date.now(),q=n-this.at;this.at=n;this.tick(Math.min(q,1000))},100)}}}
function toast(t,k){Nt.add(t,k)}
function tidyName(v){return typeof v==='string'?Array.from(v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g,'').trim()).slice(0,8).join(''):''}
const me=()=>tidyName(ls.nick)||'나',hx=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
// 되돌릴 수 없는 일은 같은 단추를 한 번 더 눌러야 한다 (웹에서는 확인 창이 막힐 수 있다)
let askT=0,askQ='';function confirm2(q){let t=Date.now();if(askQ===q&&t-askT<5000){askQ='';return true}askQ=q;askT=t;toast(q+' 한 번 더 누르면 진행해요.');return false}
// 아이폰의 노치와 아래 막대를 피한다
function insets(){let c=getComputedStyle($('probe')),n=['Top','Right','Bottom','Left'].map(k=>Math.round(parseFloat(c['padding'+k])||0)),S0=document.documentElement.style;[['st',0],['sr',1],['sb',2],['sl',3],['gt',0],['gr',1],['gb',2],['gl',3]].forEach(([k,i])=>S0.setProperty('--'+k,n[i]+'px'));S0.setProperty('--ct','0px');SAFE.t=n[0];SAFE.r=n[1];SAFE.b=n[2];SAFE.l=n[3]}
insets();addEventListener('resize',insets);for(let k of ['gesturestart','dblclick'])document.addEventListener(k,e=>e.preventDefault(),{passive:false})
function goFull(){}

// ───── 방 : 같은 방 코드를 넣은 사람을 열 명까지 잇는다. 혼자 있어도 방은 그대로 열려 있다
const CAP=10,NET={room:null,ch:null,st:'wait',t0:0,ids:new Set(),ppl:[],q:[],busy:0,last:0,tokens:30,at:0,parts:new Map(),err:'',open:0,key:'',rooms:[],mid:''}
const uid=()=>{if(CLOUD)return CLOUD.pid;let u=ls.uid;if(!/^[a-z0-9]{10}$/.test(u||''))ls.uid=u=Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>(b%36).toString(36)).join('');return u}
const bytes=s=>new TextEncoder().encode(s).length
const RCH='ABCDEFGHJKMNPQRSTUVWXYZ23456789',newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),b=>RCH[b%RCH.length]).join(''),tidyCode=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5)
NET.ready=(async()=>{let r=null;try{r=self.claude&&claude.use?await claude.use('room'):typeof Relay!=='undefined'?await Relay.open():null}catch(e){}NET.room=r;NET.st=r?'ok':'none';if(r){r.onConnection(()=>paintLobby(),()=>{NET.st='none';dropRoom()});r.on('g',hear,()=>{});r.onPeers(({peers})=>meet(peers),()=>{});meet(r.peers())}paintLobby();return r})()
const inRoom=(l,c)=>l.filter(p=>p.kind==='viewer'&&!p.sameTab&&p.presence&&p.presence.c===c&&Number.isFinite(p.presence.t)).sort((a,b)=>a.presence.t-b.presence.t||(a.peer<b.peer?-1:1)).slice(0,CAP+1)
// 누구나 들어갈 수 있게 열어 둔 방의 목록
function listRooms(peers){if(NET.room.rooms)return NET.room.rooms();let m=new Map();for(let p of peers){let v=p.presence;if(p.kind!=='viewer'||p.sameTab||!v||v.o!==1||tidyCode(v.c)!==v.c||v.c.length!==5||!Number.isFinite(v.t))continue;let r=m.get(v.c);if(!r)m.set(v.c,r={c:v.c,k:0,t:Infinity,n:''});r.k++;if(v.t<r.t){r.t=v.t;r.n=tidyName(v.n)}}return [...m.values()]}
async function joinRoom(c,open){
 if(!NET.room)return false;if(NET.ch)await leaveRoom();NET.err='';NET.st='in';paintLobby()
 try{if(NET.room.settle)await NET.room.settle(c,open);let l=inRoom(NET.room.peers(),c);if(l.length>=CAP){NET.st='ok';NET.err='full';ls.room='';paintLobby();return false}
  NET.open=l.length?l.some(p=>p.presence.o===1)?1:0:open?1:0;NET.ch=NET.room;NET.t0=Date.now();NET.ids=new Set();NET.ppl=[];NET.key='';NET.q=[];NET.parts.clear();code=c;ls.room=c;ls.roomO=NET.open
  await NET.room.presence({c,t:NET.t0,n:me(),u:uid(),o:NET.open})}catch(e){NET.ch=null;code='';ls.room='';NET.st='ok';NET.err=e&&e.code==='not_granted'?'no':e&&e.code==='full'?'full':'fail';paintLobby();return false}
 NET.st='ok';meet(NET.room.peers());paintLobby();return true}
function alone(){NET.ids=new Set();NET.ppl=[];NET.key='';NET.q=[];hunt.peers([],NET.mid,uid())}
function dropRoom(){if(!NET.ch)return;NET.ch=null;code='';alone();NET.st=NET.room?'ok':'none';NET.err='fail';paintLobby()}
async function leaveRoom(){let c=NET.ch;NET.ch=null;code='';ls.room='';alone();NET.st=NET.room?'ok':'none';if(c)c.presence({c:null,t:null,o:null}).catch(()=>{});paintLobby()}
function meet(peers){let s=peers.find(p=>p.sameTab);if(s)NET.mid=s.peer;NET.rooms=listRooms(peers).filter(r=>r.c!==code).sort((a,b)=>b.k-a.k||(a.c<b.c?-1:1)).slice(0,20)
 if(NET.ch){let l=inRoom(peers,code),key=l.map(p=>p.peer+tidyName(p.presence.n)).join('|');if(key!==NET.key){let old=NET.ids,first=!NET.key&&Date.now()-NET.t0<1500,add=l.filter(p=>!old.has(p.peer));NET.key=key;NET.ids=new Set(l.map(p=>p.peer));NET.ppl=l.map(p=>({peer:p.peer,n:tidyName(p.presence.n)||'친구',u:/^[a-z0-9]{10}$/.test(p.presence.u||'')?p.presence.u:p.peer}))
  hunt.peers(NET.ppl,NET.mid,uid());if(add.length){if(!first)toast((tidyName(add[0].presence.n)||'친구')+'님이 방에 들어왔어요!');hello1()}}}paintLobby()}
// 여럿이 한꺼번에 들어와도 인사는 한 번만 한다
let helT=0;function hello1(){if(helT)return;helT=setTimeout(()=>{helT=0;if(NET.ch)hunt.hello()},250+Math.random()*350)}
function send(kind,data){if(!NET.ch||!NET.ids.size)return;if(kind==='hunt'&&data&&(data.k==='p'||data.k==='m'))NET.q=NET.q.filter(o=>!(o.k==='hunt'&&o.d.k===data.k));NET.q.push({k:kind,d:data});if(NET.q.length>120)NET.q.splice(0,60);flush()}
// 한 번에 4KB, 1초에 서른 번까지만 보낸다. 짧은 소식은 묶고 긴 소식은 나눈다
function flush(){if(NET.busy)return;let t=performance.now(),w=Math.max(0,(NET.ids.size>3?80:50)-(t-NET.last));NET.busy=setTimeout(()=>{NET.busy=0;if(!NET.ch||!NET.ids.size){NET.q=[];return}let t=performance.now();NET.tokens=Math.min(30,NET.tokens+(t-NET.at)*.03);NET.at=t;NET.last=t;let b=[],n=8,out=()=>{if(b.length){put({r:code,b});b=[];n=8}}
 while(NET.q.length&&NET.tokens>=1){let o=NET.q.shift(),s=JSON.stringify(o),z=bytes(s);if(z>3500){out();let k=Math.ceil(s.length/1000),id=Math.random().toString(36).slice(2,8);for(let i=0;i<k;i++)put({r:code,c:[id,i,k,s.slice(i*1000,i*1000+1000)]});continue}if(n+z>3600)out();b.push(o);n+=z+1}out();if(NET.q.length)flush()},w)}
function put(d){NET.tokens--;NET.ch.emit('g',d).catch(e=>{if(e.code==='not_permitted'&&NET.err!=='no'){NET.err='no';toast('이 계정은 보기만 할 수 있어요. 방 주인이 공유에서 참여 권한을 주면 함께할 수 있어요.');paintLobby()}})}
function hear(m){if(!NET.ch||m.sameTab||!NET.ids.has(m.peer)||!m.data||typeof m.data!=='object'||m.data.r!==code)return;let d=m.data;if(Array.isArray(d.b)&&d.b.length<=200)d.b.forEach(o=>got1(o,m.peer))
 else if(Array.isArray(d.c)&&d.c.length===4){let [id,i,k,s]=d.c;if(typeof id!=='string'||!Number.isInteger(i)||!Number.isInteger(k)||k<1||k>80||i<0||i>=k||typeof s!=='string')return;id=m.peer+id;let e=NET.parts.get(id);if(!e){if(NET.parts.size>24)NET.parts.delete(NET.parts.keys().next().value);NET.parts.set(id,e=Array(k).fill(null))}if(e.length!==k)return;e[i]=s;if(!e.includes(null)){NET.parts.delete(id);try{got1(JSON.parse(e.join('')),m.peer)}catch(x){}}}}
function got1(o,peer){if(o&&typeof o==='object'&&o.k==='hunt')hunt.net(o.d,peer)}

// ───── 첫 화면
let view='',raf0=0
function show(v){view=v;Nt.clear();$('title').hidden=v==='play';document.body.classList.toggle('titled',v!=='play');if(v==='play'){cancelAnimationFrame(raf0);page=7;hunt.enter(true)}else{if(page===7){page=0;hunt.enter(false)}drawTitle();paintLobby();scrollTo(0,0)}}
function drawTitle(){cancelAnimationFrame(raf0);let c=$('sea'),still=matchMedia('(prefers-reduced-motion:reduce)').matches,run=t=>{if(view==='play')return;let w=innerWidth,h=innerHeight,wide=w>h&&h<620||w>=900,u=wide?Math.max(1,h/250):Math.max(1,w/190),W=Math.round(w/u),H=Math.round(h/u),k=3;if(c.width!==W*k||c.height!==H*k){c.width=W*k;c.height=H*k}hunt.title(c.getContext('2d'),W,H,still?2:t/1000,wide);raf0=requestAnimationFrame(run)};run(performance.now())}
const btn=(t,f,p,off)=>'<button class="hbn'+(p?' go':'')+'" onclick="'+f+'"'+(off?' disabled':'')+'>'+t+'</button>'
let lobbyK=''
function paintLobby(){if(view==='play'||!view)return;let b=$('lobby'),nm=tidyName(ls.nick),h='',L=hunt.level(),k
 if(VIEWS[view]){k=view;h=VIEWS[view]()}
 else if(view==='nick'){k='nick';h='<h2>'+(nm?'닉네임 바꾸기':'닉네임을 정해 주세요')+'</h2><p>함께하는 친구에게 보이는 이름이에요. 여덟 글자까지 쓸 수 있어요.</p><form onsubmit="setNick(event)"><input id="nick" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="닉네임" aria-label="닉네임"><button class="hbn go">'+(nm?'바꾸기':'시작하기')+'</button></form>'+(nm?btn('돌아가기',"show('home')"):'')}
 else if(view==='join'){k='join';h='<h2>방 들어가기</h2><p>친구에게 받은 다섯 글자 방 코드를 넣어 주세요.</p><form onsubmit="enterCode(event)"><input id="rcode" class="cd" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="예: K7PMD" aria-label="방 코드"><button class="hbn go">들어가기</button></form>'+btn('돌아가기',"show('home')")}
 else if(view==='make'){k='make';h='<h2>방 만들기</h2><p>한 방에 열 명까지 들어올 수 있어요. 아무도 없을 때는 혼자 즐기면 돼요.</p>'+btn('모두에게 열린 방','makeRoom(1)',1)+'<p>첫 화면의 방 목록에 보이고, 누구나 들어올 수 있어요.</p>'+btn('코드로만 들어오는 방','makeRoom(0)')+'<p>방 코드를 아는 친구만 들어올 수 있어요.</p>'+btn('돌아가기',"show('home')")}
 else{let on=!!NET.ch,ok=NET.st==='ok';k='home'
  h='<div class="who"><strong></strong>'+(CLOUD?'<button class="lk0" onclick="openCh()">캐릭터 바꾸기</button>':'')+'<button class="lk0" onclick="show(\''+(CLOUD?'acct':'nick')+'\')">'+(CLOUD?'내 계정':'닉네임 바꾸기')+'</button></div>'
  if(on)h+='<div class="rm"><small>'+(NET.open?'열린 방':'코드 방')+'</small><b>'+code+'</b><button class="lk0" onclick="copyCode()">복사</button></div><p class="ppl"><b>'+(NET.ppl.length+1)+' / '+CAP+'명</b> '+['나',...NET.ppl.map(p=>hx(p.n))].join(', ')+'</p>'+btn(L?'이어서 하기 · 레벨 '+L:'모험 시작',"show('play')",1)+btn('방에서 나가기','leaveRoom()')+(NET.ppl.length?'':'<p>혼자 시작해도 돼요. 하는 동안에도 친구가 들어올 수 있어요.</p>')
  else{h+=btn('모두와 함께하기','quick()',1,!ok)+btn(L?'혼자 이어서 하기 · 레벨 '+L:'혼자 시작하기',"show('play')")+'<div class="hTwo">'+btn('방 만들기',"show('make')",0,!ok)+btn('코드로 들어가기',"show('join')",0,!ok)+'</div>'
   if(ok&&NET.rooms.length)h+='<div class="rms"><h3>열린 방</h3>'+NET.rooms.map((r,i)=>'<button onclick="goRoom('+i+')"'+(r.k>=CAP?' disabled':'')+'><strong>'+hx(r.n||'친구')+'님의 방</strong><small>'+(r.k>=CAP?'가득 찼어요':r.k+' / '+CAP+'명')+'</small></button>').join('')+'</div>'}
  let e={full:'그 방은 열 명이 모두 찼어요. 다른 방에 들어가거나 새로 만들어 주세요.',no:'이 계정은 이 방에 들어갈 권한이 없어요. 게임 주인에게 참여 권한을 부탁해 주세요.',fail:'방에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.'}[NET.err]
  h+=e?'<p class="er">'+e+'</p>':NET.st==='wait'?'<p>멀티플레이에 연결하는 중이에요.</p>':NET.st==='in'?'<p>방에 들어가는 중이에요.</p>':NET.st==='none'?'<p>지금은 혼자 할 수 있어요. '+(self.claude?'함께하려면 claude.ai에 로그인한 상태로 열어 주세요.':'인터넷 연결을 확인해 주세요.')+'</p>':''
  if(!on&&ok&&self.claude)h+='<claude-share hidden><button class="hbn">친구 초대 (공유)</button></claude-share>'}
 let key=h;if(key===lobbyK)return;let f=document.activeElement&&b.contains(document.activeElement)?document.activeElement.id:'',v=f&&$(f)?$(f).value:null;lobbyK=key;b.innerHTML=h;if(k==='home'){b.querySelector('.who strong').textContent=nm+'님';}if(k==='nick'&&nm&&v==null)$('nick').value=nm;if(k==='join'&&v==null){let q=tidyCode((location.hash.match(/^#room-([a-z0-9]{5})$/i)||[])[1]);if(q)$('rcode').value=q}if(f&&$(f)){if(v!=null)$(f).value=v;$(f).focus()}if(self.NoahAfter)NoahAfter(k)}
function setNick(e){e.preventDefault();let v=tidyName($('nick').value);if(!v){toast('닉네임을 한 글자 이상 넣어 주세요.');return $('nick').focus()}ls.nick=v;if(NET.ch)NET.ch.presence({n:v}).catch(()=>{});$('nick').blur();lobbyK='';show('home')}
async function makeRoom(o){show('home');await joinRoom(newCode(),o)}
function goRoom(i){let r=NET.rooms[i];if(r)joinRoom(r.c,1)}
// 열린 방 가운데 자리가 있는 곳으로, 없으면 새로 열고 바로 시작한다
async function quick(){let r=NET.rooms.find(r=>r.k<CAP);if(await joinRoom(r?r.c:newCode(),1))show('play')}
async function enterCode(e){e.preventDefault();let c=tidyCode($('rcode').value);if(c.length!==5)return toast('방 코드 다섯 글자를 넣어 주세요.');$('rcode').blur();lobbyK='';show('home');await joinRoom(c)}
function copyCode(){let ok=()=>toast('방 코드 '+code+'를 복사했어요.'),no=()=>toast('방 코드는 '+code+'예요.');try{navigator.clipboard.writeText(code).then(ok,no)}catch(e){no()}}
function start0(){show(tidyName(ls.nick)?'home':'nick');let c=tidyCode(ls.room);if(c.length===5)NET.ready.then(r=>{if(r&&!NET.ch)joinRoom(c,ls.roomO==='1')})}
