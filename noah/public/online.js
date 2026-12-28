// 노아 온라인 : 로그인, 캐릭터 저장, 실시간 방 연결. 서버는 같은 주소의 /api 와 /ws 이다
const VER=55,Srv={me:null,c:+(()=>{try{return sessionStorage.getItem('noah.c')}catch(e){}})()||0,sid:'',rev:0,data:'',dirty:0,busy:0,at:0,stop:'',err:''}
// 캐릭터 자리 : 서버에 물을 때마다 지금 쓰는 자리(1~3)를 함께 알린다. 0 은 마지막에 고른 자리
// 창마다 고른 자리를 기억해서, 두 창에서 다른 캐릭터를 켜도 새로 고칠 때 섞이지 않는다
const slotSet=c=>{try{c?sessionStorage.setItem('noah.c',c):sessionStorage.removeItem('noah.c')}catch(e){}}
const fetch0=self.fetch.bind(self);self.fetch=(u,o)=>typeof u==='string'&&u.startsWith('/api/')?fetch0(u,{...o,headers:{...(o&&o.headers),'x-char':String(Srv.c)}}):fetch0(u,o)
let gotHero;Srv.hero=new Promise(ok=>gotHero=ok)
async function call(p,b){let r=await fetch('/api/'+p,b?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}:{cache:'no-store'}),d=null;try{d=await r.json()}catch(e){}return d||{err:'server'}}
// 비밀번호는 이 폰 안에서만 쓰고, 여러 번 갈아 만든 열쇠만 보낸다
async function keyOf(id,pw){let t=new TextEncoder(),k=await crypto.subtle.importKey('raw',t.encode(pw.normalize('NFC')),'PBKDF2',false,['deriveBits']),b=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:t.encode('noah1|'+id),iterations:310000},k,256));return btoa(String.fromCharCode(...b))}
// ── 기록 : 게임이 저장하면 이 폰에 먼저 적어 두고, 20초마다 서버로 보낸다
const bakK=()=>'noah.bak.'+Srv.me.pid,bak=()=>{if(Srv.me&&Srv.data)try{localStorage.setItem(bakK(),JSON.stringify({sid:Srv.sid,dirty:Srv.dirty,data:Srv.data}))}catch(e){}}
self.NoahCloud={get pid(){return Srv.me?Srv.me.pid:''},has:k=>k==='hunt'||k==='nick',ask(){setTimeout(askHot,300+Math.random()*1500)},async nick(n,paid){let r=await call('nick',{nick:n});if(r.err)return r;Srv.me.nick=r.nick;paid();await push();lobbyK='';if(NET.ch){let c=code,o=NET.open;await leaveRoom();await joinRoom(c,o)}return r},async hot(g){try{let r=await call('hot',{g});if(r.ok)await askHot();return r}catch(e){return {err:'net'}}},get(k){return k==='nick'?Srv.me&&Srv.me.nick||undefined:Srv.data||undefined},find(n){return call('find?n='+encodeURIComponent(n)).catch(()=>null)},now:()=>askHot(1),async flush(){for(let i=0;i<60&&Srv.busy;i++)await new Promise(r=>setTimeout(r,100));Srv.dirty=1;await push()},set(k,v){if(k==='hunt'&&Srv.me&&v!==Srv.data){Srv.data=v;Srv.dirty=1;Srv.x=typeof hunt!=='undefined'&&hunt.px?hunt.px():null;if(Srv.x)Srv.x=JSON.parse(JSON.stringify(Srv.x));if(!Srv.bt)Srv.bt=setTimeout(()=>{Srv.bt=0;bak()},1500)}}}
async function push(last){if(typeof hunt==='undefined'||typeof hunt.hotQ!=='function'||!Srv.me||!Srv.dirty||Srv.stop||!Srv.data||Srv.busy&&!last)return;let data=Srv.data,rev=Srv.rev+1,x=Srv.x,body=JSON.stringify({sid:Srv.sid,rev,data,hq:hunt.hotQ(),...(x&&x.po.length?{po:x.po}:{}),...(x&&x.ack.length?{ack:x.ack}:{}),...(x&&x.rej.length?{rej:x.rej}:{})});Srv.dirty=0;Srv.busy=1;Srv.at=Date.now()
 try{let r=await(await fetch('/api/save',{method:'POST',headers:{'content-type':'application/json'},body,keepalive:!!last&&body.length<60000})).json();if(r.ok||r.err==='rev'&&r.rev===rev){if(!r.ok&&data!==Srv.data)Srv.dirty=1;Srv.rev=rev;Srv.seen=Date.now();news(r)}else if(r.err==='moved'||r.err==='rev')halt('moved');else if(r.err==='login')halt('login');else Srv.dirty=1}catch(e){Srv.dirty=1}
 Srv.busy=0;bak()}
setInterval(()=>{if(Date.now()-Srv.at>20000)push()},1000)
// 핫타임과 새 버전 소식 : 저장할 때 함께 받고, 저장할 것이 없으면 1분마다 묻는다
function news(r){if(!r)return;if(r.in||r.sent||r.back||r.ok)hunt.parcel(r);if(hunt.px().po.length)Srv.dirty=1;if(Array.isArray(r.hot)&&r.hot.length)hunt.gotHot(r.hot);if(r.v&&r.v!==VER&&!$('upd')){let b=document.createElement('button');b.id='upd';b.innerHTML=ntIc('up')+'<span>새 버전이 나왔어요</span><b>새로 고침</b>';b.onclick=async()=>{b.disabled=true;await push();location.reload()};document.body.append(b)}}
async function askHot(f){if(!Srv.me||!Srv.me.nick||Srv.stop||document.hidden&&!f||typeof hunt==='undefined')return;Srv.seen=Date.now();try{news(await call('hot?q='+hunt.hotQ()))}catch(e){}}
setInterval(()=>{if(Date.now()-(Srv.seen||0)>60000)askHot()},3000)
// 게임 오류 기록 : 오류 글과 난 자리만 보낸다. 아이디나 닉네임, 대화는 담지 않는다. 같은 오류는 한 번, 한 번 켤 때 다섯 개까지
const erS=new Set,erGo=(m,st)=>{try{m=String(m||'').slice(0,200);if(!m||/ResizeObserver|^Script error|AbortError|NotAllowedError|Load failed|Failed to fetch|NetworkError/.test(m)||erS.has(m)||erS.size>4||!Srv.me||Srv.stop)return;erS.add(m);let z='';try{z=hunt.zone()}catch(e){}call('err',{m,s:String(st||'').replace(/https?:\/\/[^/\s]+\//g,'').split('\n').slice(0,5).join(' | ').slice(0,500),z:String(z),v:VER}).catch(()=>0)}catch(e){}}
addEventListener('error',e=>{if(e.message)erGo(e.message,e.error&&e.error.stack||(e.filename||'')+':'+e.lineno+':'+e.colno)});addEventListener('unhandledrejection',e=>{let r=e.reason;if(r instanceof Error)erGo(r.name+' '+r.message,r.stack)})
const leaving=()=>{bak();push(1)};addEventListener('pagehide',leaving);document.addEventListener('visibilitychange',()=>{if(document.hidden)leaving();else Link.wake()})
function halt(why){if(Srv.stop)return;Srv.stop=why;Link.quit();lobbyK='';show('halt')}
// ── 실시간 방
const Link={ws:null,c:'',o:0,p:'',l:[],try:0,h:0,pf:[],ev:[],list:[],listAt:0,wait:null,
 row(a,me){return {peer:a[0],kind:'viewer',sameTab:me,isMe:me,guest:false,presence:this.c?{c:this.c,n:a[1],u:a[2],t:a[3],o:this.o,v:a[4]?1:0}:{}}},
 peers(){let m=this.l.find(a=>a[0]===this.p)||[this.p||'me',Srv.me?Srv.me.nick:'',Srv.me?Srv.me.pid:'',0];return [this.row(m,true),...this.l.filter(a=>a[0]!==this.p).map(a=>this.row(a,false))]},
 raw(s){let w=this.ws;if(w&&w.readyState===1&&this.c){w.send(s);return true}return false},
 fire(){if(self.Talk)Talk.sync();let l=this.peers();for(let f of this.pf)f({peers:l})},
 dial(c,o){return new Promise((ok,no)=>{let w=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws/'+c+'?o='+(o?1:0)+'&c='+(Srv.c||1)),t=setTimeout(()=>{try{w.close()}catch(e){}no({code:'fail'})},9000),up=0;this.ws=w
  w.onmessage=e=>{let m=e.data;if(this.ws!==w||typeof m!=='string')return;this.seen=Date.now();let k=m[0];if(k==='e'){let d;try{d=JSON.parse(m.slice(9))}catch(x){return}for(let f of this.ev)f({peer:m.slice(1,9),kind:'viewer',sameTab:false,data:d});return}
   if(k==='c'||k==='C'||k==='n'||k==='t'){if(self.Talk)Talk.hear(k,m);return}
   if(k==='h'){try{let d=JSON.parse(m.slice(1));this.p=d.p;this.o=d.o}catch(x){}return}
   if(k==='l'){try{this.l=JSON.parse(m.slice(1))}catch(x){return}if(!up){up=1;clearTimeout(t);this.c=c;this.try=0;ok()}this.fire()}}
  w.onclose=e=>{clearTimeout(t);if(this.ws!==w)return;this.ws=null;this.l=[];if(e.code===4002)return halt('moved');if(!up)return no({code:e.code===4001?'full':'fail'});this.fire();this.again()}})},
 // 끊기면 조용히 다시 잇는다. 화면이 꺼져 있을 때는 다시 켜질 때 잇는다
 again(){clearTimeout(this.h);if(!this.c||Srv.stop)return;if(this.try===1)toast('연결이 끊겨서 다시 잇고 있어요.');this.h=setTimeout(()=>{if(!this.c||this.ws||document.hidden)return;this.dial(this.c,this.o).catch(e=>{if(e.code==='full'){this.c='';this.lost&&this.lost()}else this.again()})},Math.min(8000,400*2**this.try++))},
 wake(){if(this.c&&!this.ws){this.try=0;this.again()}else if(this.ws)this.ping()},
 ping(){let w=this.ws;if(!w||w.readyState!==1)return;let t=Date.now();w.send('ping');clearTimeout(this.pt);this.pt=setTimeout(()=>{if(this.ws===w&&this.seen<t){this.ws=null;this.l=[];try{w.close()}catch(e){}this.fire();this.again()}},6000)},
 quit(){clearTimeout(this.h);let w=this.ws;this.ws=null;this.c='';this.l=[];this.p='';if(w)try{w.close(1000)}catch(e){}},
 async rooms1(){if(!Srv.me||!Srv.me.nick||Srv.stop||document.hidden||view!=='home'||this.c||Date.now()-this.listAt<7000)return;this.listAt=Date.now();try{let r=await call('rooms');if(Array.isArray(r.l)){this.list=r.l.map(v=>({c:tidyCode(v.c),k:+v.k||1,n:tidyName(v.n)}));this.fire()}}catch(e){}}}
setInterval(()=>Link.ping(),12000);setInterval(()=>Link.rooms1(),700)
const Relay={async open(){await Srv.hero;return {peers:()=>Link.peers(),rooms:()=>Link.list,connected:()=>!!Link.ws,onConnection(f,g){Link.lost=g;return()=>{}},onPeers(f){Link.pf.push(f);return()=>{}},on(t,f){Link.ev.push(f);return()=>{}}
 ,async settle(c,o){Link.quit();await Link.dial(c,o)}
 ,async presence(v){if(v.c===null)Link.quit()}
 ,async emit(t,d){let w=Link.ws;if(w&&w.readyState===1&&w.bufferedAmount<60000)w.send('e'+JSON.stringify(d))}}}}
// ── 화면
const ERR={taken:'이미 있는 이름이에요. 다른 것으로 정해 주세요.',wrong:'아이디나 비밀번호가 맞지 않아요.',slow:'여러 번 틀려서 잠시 쉬어야 해요. 10분 뒤에 다시 해 주세요.',bad:'쓸 수 없는 글자가 있어요.',reserved:'이 닉네임은 쓸 수 없어요. 다른 것으로 정해 주세요.',login:'다시 로그인해 주세요.',server:'서버가 답하지 않아요. 잠시 뒤 다시 해 주세요.',net:'인터넷 연결을 확인해 주세요.',owner:'서버 주인의 계정은 지울 수 없어요.'}
const say0=t=>{let e=$('ferr');if(e)e.textContent=t||''},busy0=v=>{for(let b of $('lobby').querySelectorAll('button'))b.disabled=v}
async function act0(f){if(Srv.act)return;Srv.act=1;busy0(true);say0('');try{let e=await f();if(e)say0(ERR[e]||e)}catch(e){say0(ERR.net)}Srv.act=0;busy0(false)}
const pwIn=(id,l,a)=>'<label class="fl"><span>'+l+'</span><input id="'+id+'" type="password" maxlength="64" autocomplete="'+a+'"></label>',idIn=l=>'<label class="fl"><span>아이디</span><input id="uid" name="username" maxlength="16" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" inputmode="email" placeholder="'+l+'"></label>',err0='<p class="er" id="ferr" role="alert"></p>'
const idV=()=>$('uid').value.trim().toLowerCase()
function logIn(e){e.preventDefault();act0(async()=>{slotSet(0);let id=idV(),pw=$('pw').value;if(!id||!pw)return '아이디와 비밀번호를 모두 넣어 주세요.';if(!/^[a-z0-9_]{4,16}$/.test(id))return 'wrong';let r=await call('login',{id,key:await keyOf(id,pw)});if(r.err)return r.err;location.reload();await new Promise(()=>{})})}
function signUp(e){e.preventDefault();act0(async()=>{let id=idV(),pw=$('pw').value;if(!/^[a-z0-9_]{4,16}$/.test(id))return '아이디는 영어 소문자와 숫자로 4~16글자예요.';if(pw.length<8)return '비밀번호는 8글자 이상으로 해 주세요.';if(pw.toLowerCase().includes(id))return '비밀번호에 아이디를 넣지 말아 주세요.';if(pw!==$('pw2').value)return '두 비밀번호가 서로 달라요.';let r=await call('signup',{id,key:await keyOf(id,pw)});if(r.err)return r.err==='taken'?'이미 있는 아이디예요. 다른 것으로 정해 주세요.':r.err==='slow'?'이곳에서 가입이 너무 많았어요. 한 시간 뒤에 다시 해 주세요.':r.err;location.reload();await new Promise(()=>{})})}
const HR={f:0,b:0,job:0}
// ── 캐릭터 고르기 : 한 계정에 셋까지
let CH=null
const chOn=n=>JOBN[n.job?1:0]+' Lv.'+(n.lv||1)+(n.tl?' <b>★'+n.tl+'</b>':'')
const JOBN=['전사','마법사']
function charUI(){if(!CH){loadCh();return '<h2>캐릭터 고르기</h2><p>불러오는 중이에요.</p>'+err0+back('home')}
 let h='<h2>캐릭터 고르기</h2><p>한 계정에 <b>세 명</b>까지 키울 수 있어요. 레벨, 재화, 장비는 캐릭터마다 따로예요.</p><div class="chs">';for(let c=1;c<=3;c++){let n=CH.l.find(v=>v.c===c),me=c===Srv.c;h+=n?'<button type="button" class="ch'+(me?' on':'')+'" onclick="'+(me?"show('home')":'goChar('+c+')')+'"><i>'+(n.f&&hunt.charPic?hunt.charPic(n.f,n.b,n.job):'')+'</i><span><strong>'+(n.nick?hx(n.nick):'이름을 정하지 않았어요')+'</strong><small>'+(n.nick?chOn(n):'눌러서 캐릭터를 완성하세요')+'</small></span><em>'+(me?'플레이 중':'고르기')+'</em></button>':'<button type="button" class="ch new" onclick="goChar('+c+')"><i>+</i><span><strong>새 캐릭터 만들기</strong><small>'+c+'번째 자리가 비어 있어요</small></span></button>'}
 return h+'</div>'+err0+back('home')}
async function loadCh(){try{let r=await call('chars');if(r.err)return say0(ERR[r.err]||ERR.server);CH=r;if(view==='chars'){lobbyK='';show('chars')}}catch(e){say0(ERR.net)}}
function openCh(){CH=null;lobbyK='';show('chars')}
// 바꾸기 전에 지금 캐릭터를 꼭 저장하고, 저장하지 못했으면 바꾸지 않는다
function goChar(c){act0(async()=>{if(NET.ch)await leaveRoom();for(let i=0;i<60&&Srv.busy;i++)await new Promise(r=>setTimeout(r,100));await push();if(Srv.dirty)return '기록을 아직 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.';let r=await call('char',{c});if(r.err)return r.err==='first'?'첫 캐릭터를 먼저 만들어 주세요.':r.err;slotSet(c);Srv.stop='out';Link.quit();location.reload();await new Promise(()=>{})})}
function heroUI(){let L=hunt.heroList(),pk=(k,l)=>l.map((v,i)=>'<button type="button" class="'+(HR[k]===i?'on':'')+'" onclick="heroSet(\''+k+'\','+i+')" aria-label="'+v.n+'">'+v.h+'</button>').join('');return '<h2>캐릭터 만들기</h2><canvas id="heroC" width="640" height="250" aria-label="내 캐릭터 미리보기"></canvas><form class="one" onsubmit="heroGo(event)"><label class="fl"><span>닉네임</span><input id="hnick" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="한글, 영어, 숫자 2~8글자"></label><div class="hTwo jb"><button type="button" data-j="0" onclick="heroSet(\'job\',0)"><b>전사</b><small>가까이에서 강하게</small></button><button type="button" data-j="1" onclick="heroSet(\'job\',1)"><b>마법사</b><small>멀리서 넓게</small></button></div><h3>머리</h3><div class="pk" data-k="f">'+pk('f',L.f)+'</div>'+err0+'<button class="hbn go">이 캐릭터로 시작</button></form>'+(Srv.c>1?btn('다른 캐릭터로 돌아가기','goChar(1)'):'')}
function heroSet(k,i){HR[k]=i;HR.b=HR.job;heroMark()}
self.heroPics=()=>{let g=document.querySelector('.pk[data-k=f]');if(view==='hero'&&g&&typeof hunt!=='undefined'){let l=hunt.heroList().f;[...g.children].forEach((b,i)=>{if(l[i])b.innerHTML=l[i].h})}}
function heroMark(){for(let b of document.querySelectorAll('.jb button'))b.classList.toggle('on',+b.dataset.j===HR.job);for(let g of document.querySelectorAll('.pk'))[...g.children].forEach((b,i)=>b.classList.toggle('on',i===HR[g.dataset.k]))}
let hraf=0;function heroDraw(){cancelAnimationFrame(hraf);let f=t=>{let c=$('heroC');if(view!=='hero'||!c)return;hunt.heroDraw(c,HR,t/1000);hraf=requestAnimationFrame(f)};hraf=requestAnimationFrame(f)}
const nickOK=n=>/^[가-힣A-Za-z0-9]{2,8}$/.test(n)
function heroGo(e){e.preventDefault();act0(async()=>{let n=$('hnick').value.normalize('NFC').trim();if(!nickOK(n))return '닉네임은 한글, 영어, 숫자로 2~8글자예요.';let r=await call('nick',{nick:n});if(r.err)return r.err==='taken'?'이미 있는 닉네임이에요. 다른 것으로 정해 주세요.':r.err;Srv.me.nick=r.nick;hunt.heroMake(HR);await push();gotHero();$('hnick').blur();lobbyK='';show('home');toast(r.nick+'님, 노아에 오신 걸 환영해요!')})}
function reNick(e){e.preventDefault();act0(async()=>{let n=$('hnick').value.normalize('NFC').trim();if(!nickOK(n))return '닉네임은 한글, 영어, 숫자로 2~8글자예요.';if(n===Srv.me.nick)return '지금 쓰는 닉네임이에요.';if(hunt.coin()<1e4)return '골드가 모자라요. 닉네임을 바꾸려면 10,000 골드가 필요해요.';let r=await NoahCloud.nick(n,()=>hunt.spend(1e4));if(r.err)return r.err==='taken'?'이미 있는 닉네임이에요. 다른 것으로 정해 주세요.':r.err;toast('닉네임을 '+r.nick+'(으)로 바꿨어요.');lobbyK='';show('acct')})}
function rePw(e){e.preventDefault();act0(async()=>{let o=$('pw').value,n=$('pw2').value;if(n.length<8)return '새 비밀번호는 8글자 이상으로 해 주세요.';let r=await call('password',{old:await keyOf(Srv.me.id,o),key:await keyOf(Srv.me.id,n)});if(r.err)return r.err==='wrong'?'지금 비밀번호가 맞지 않아요.':r.err;toast('비밀번호를 바꿨어요. 다른 기기에서는 다시 로그인해야 해요.');lobbyK='';show('acct')})}
function logOut(){act0(async()=>{if(NET.ch)await leaveRoom();await push();if(Srv.dirty)return '기록을 아직 저장하지 못했어요. 인터넷 연결을 확인해 주세요.';await call('logout',{});slotSet(0);try{localStorage.removeItem(bakK())}catch(e){}Srv.stop='out';location.reload();await new Promise(()=>{})})}
function wipe(e){e.preventDefault();act0(async()=>{let r=await call('delete',{key:await keyOf(Srv.me.id,$('pw').value)});if(r.err)return r.err==='wrong'?'비밀번호가 맞지 않아요.':r.err;try{localStorage.removeItem(bakK())}catch(x){}Srv.stop='out';slotSet(0);Link.quit();location.reload();await new Promise(()=>{})})}
const back=(v,t)=>btn(t||'돌아가기',"show('"+v+"')")
self.NoahViews={
 login:()=>'<h2>로그인</h2><form class="one" onsubmit="logIn(event)">'+idIn('아이디')+pwIn('pw','비밀번호','current-password')+err0+'<button class="hbn go">로그인</button></form>'+btn('처음이에요 · 회원가입',"show('signup')")+Inst.row(),
 inst:()=>Inst.view(),
 signup:()=>'<h2>회원가입</h2><form class="one" onsubmit="signUp(event)">'+idIn('영어 소문자와 숫자 4~16글자')+pwIn('pw','비밀번호 (8글자 이상)','new-password')+pwIn('pw2','비밀번호 한 번 더','new-password')+'<p>이메일을 받지 않아서 <b>비밀번호를 잊으면 찾을 수 없어요.</b> 다른 곳에서 쓰지 않는 비밀번호로 정해 주세요.</p>'+err0+'<button class="hbn go">가입하고 캐릭터 만들기</button></form>'+back('login','이미 아이디가 있어요'),
 hero:heroUI,
 chars:charUI,
 acct:()=>'<h2>내 계정</h2><p>아이디 <b>'+hx(Srv.me.id)+'</b> · 닉네임 <b>'+hx(Srv.me.nick)+'</b></p>'+btn('캐릭터 바꾸기 · 새로 만들기','openCh()',1)+btn('닉네임 바꾸기',"show('renick')")+btn('비밀번호 바꾸기',"show('repw')")+(Inst.app?'':btn('앱 설치 · 바로가기',"Inst.go('app')"))+btn('로그아웃','logOut()')+err0+back('home')+(Srv.me.owner?'':'<button class="lk0 dl" onclick="show(\'wipe\')">계정 지우기</button>'),
 renick:()=>'<h2>닉네임 바꾸기</h2><form class="one" onsubmit="reNick(event)"><label class="fl"><span>새 닉네임</span><input id="hnick" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="한글, 영어, 숫자 2~8글자"></label><p>바꿀 때 <b>10,000 골드</b>를 써요. 지금 '+hunt.coin().toLocaleString('ko-KR')+' 골드가 있어요.'+(['전설','악마'].includes(Srv.me.nick)?' 이 닉네임의 핫타임 권한은 바꾸면 사라져요.':'')+'</p>'+err0+'<button class="hbn go">1만 골드로 바꾸기</button></form>'+back('acct'),
 repw:()=>'<h2>비밀번호 바꾸기</h2><form class="one" onsubmit="rePw(event)">'+pwIn('pw','지금 비밀번호','current-password')+pwIn('pw2','새 비밀번호 (8글자 이상)','new-password')+err0+'<button class="hbn go">바꾸기</button></form>'+back('acct'),
 wipe:()=>'<h2>계정 지우기</h2><p>이 계정의 <b>모든 캐릭터</b>와 기록이 사라지고 <b>되돌릴 수 없어요.</b> 지우려면 비밀번호를 넣어 주세요.</p><form class="one" onsubmit="wipe(event)">'+pwIn('pw','비밀번호','current-password')+err0+'<button class="hbn">계정과 기록 지우기</button></form>'+btn('그만두기',"show('acct')",1),
 halt:()=>Srv.stop==='login'?'<h2>다시 로그인해 주세요</h2><p>이 기기의 로그인이 끝났어요.</p>'+btn('로그인하기','location.reload()',1):'<h2>다른 곳에서 접속했어요</h2><p>같은 아이디로 다른 기기나 창에서 노아를 열어서 여기서는 멈췄어요. 기록은 저장돼 있어요.</p>'+btn('여기서 계속하기','location.reload()',1),
 down:()=>'<h2>서버에 연결하지 못했어요</h2><p>인터넷 연결을 확인하고 다시 눌러 주세요. 오늘 쓸 수 있는 무료 서버 양을 다 썼다면 아침 9시에 다시 열려요.</p>'+btn('다시 연결','location.reload()',1)}
self.NoahAfter=v=>{if(v==='hero'){heroMark();heroDraw()}}
// ── 시작 : 로그인돼 있는지 먼저 묻고, 기록을 받은 뒤에 게임을 읽는다
async function online(){let v='login';try{let r=await call('me');if(r.err)v='down';else if(r.in){Srv.me=r;Srv.c=r.c||1;slotSet(Srv.c);Srv.sid=r.sid;Srv.rev=r.rev;Srv.data=r.save||'';let b=null;try{b=JSON.parse(localStorage.getItem(bakK())||'null')}catch(e){}if(b&&b.dirty&&b.sid&&b.sid===r.prev&&typeof b.data==='string'&&b.data[0]==='{'){Srv.data=b.data;Srv.dirty=1}bak();v=r.nick?'':'hero'}}catch(e){v='down'}
 await new Promise((ok,no)=>{let e=document.createElement('script');e.src='game.js';e.onload=ok;e.onerror=no;document.body.append(e)});document.body.classList.add('ready');Talk.init();if(v){show(v);if(v==='login')Inst.auto();return}gotHero();if(!hunt.level())return show('hero');start0();Srv.seen=Date.now();news(Srv.me);if(view==='home')Inst.auto()}
