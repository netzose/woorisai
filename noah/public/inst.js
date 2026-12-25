// 앱 설치와 바로가기 : 브라우저가 설치 창을 띄울 수 있으면 바로 띄우고, 아니면 그 브라우저에서 누를 곳을 차례대로 보여 준다
const Inst={ev:null,k:'app',from:'login',done:0,
 // 이미 앱으로 열었으면 단추가 필요 없다
 get app(){return navigator.standalone===true||['standalone','fullscreen','minimal-ui'].some(m=>matchMedia('(display-mode:'+m+')').matches)&&!document.fullscreenElement},
 // 펼친 폴드는 스스로를 컴퓨터라고 알리기도 해서 손가락 화면인지도 본다
 get os(){let u=navigator.userAgent,t=navigator.maxTouchPoints>1;return /iP(hone|ad|od)/.test(u)||/Macintosh/.test(u)&&t?'ios':/Android/.test(u)||/Linux/.test(u)&&t?'and':'pc'},
 get br(){let u=navigator.userAgent;return /KAKAOTALK|NAVER\(inapp|Instagram|FBA[NV]|\bLine\/|DaumApps|; wv\)/i.test(u)?'in':/SamsungBrowser/.test(u)?'sam':/Firefox|FxiOS/.test(u)?'ff':/Edg/.test(u)?'edge':/Chrome|CriOS/.test(u)?'chr':/Safari/.test(u)?'saf':'etc'},
 ic(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+{app:'<path d="M12 4v10M7.5 10l4.5 4.5L16.5 10M5 19.5h14"/>',link:'<path d="M14 5h5v5M19 5l-8 8M10 6H6.5A1.5 1.5 0 0 0 5 7.5v10A1.5 1.5 0 0 0 6.5 19h10a1.5 1.5 0 0 0 1.5-1.5V14"/>',dots:'<path d="M12 5.5v.01M12 12v.01M12 18.5v.01" stroke-width="3.6"/>',bars:'<path d="M5 7h14M5 12h14M5 17h14"/>',plus:'<rect x="4.5" y="4.5" width="15" height="15" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',share:'<path d="M12 14.5V4M8.5 7L12 3.5 15.5 7M8 10.5H6.5V20h11v-9.5H16"/>',home:'<path d="M4.5 11.5L12 5l7.5 6.5M7 10v9h10v-9"/>',ok:'<path d="M5.5 12.5l4 4 9-9.5"/>',bar:'<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M7 12h.01" stroke-width="3.6"/>'}[n]+'</svg>'},
 row(){return this.app?'':'<div class="inst"><button type="button" onclick="Inst.go(\'app\')">'+this.ic('app')+'앱 설치</button><button type="button" onclick="Inst.go(\'link\')">'+this.ic('link')+'바로가기 설치</button></div>'},
 go(k){this.k=k;if(view!=='inst')this.from=view;if(k==='app'&&this.ev)return this.ask();lobbyK='';show('inst')},
 async ask(){let e=this.ev;if(!e)return this.go('app');this.ev=null;try{e.prompt();let r=await e.userChoice;if(r&&r.outcome==='accepted'){toast('설치하고 있어요. 잠시만 기다려 주세요.');return}}catch(x){}this.paint()},
 paint(){if(view==='inst'){lobbyK='';show('inst')}},
 chrome(){return 'intent://'+location.host+'/?app=1#Intent;scheme=https;package=com.android.chrome;end'},
 steps(){let A=this.k==='app',o=this.os,b=this.br,add=['plus','<b>홈 화면에 추가</b>를 눌러요.'];
  if(b==='in')return [['dots',o==='ios'?'화면 아래나 위의 <b>더보기(⋯)</b> 또는 공유 단추를 눌러요.':'오른쪽 위나 아래의 <b>메뉴(⋮)</b>를 눌러요.'],['link','<b>다른 브라우저로 열기</b>를 눌러요.'],['home','새로 열린 화면에서 이 단추를 다시 눌러 주세요.']];
  if(o==='ios')return [['share',b==='saf'?'화면의 <b>공유</b> 단추를 눌러요. 안 보이면 <b>⋯</b>을 먼저 눌러요.':'주소창 옆의 <b>공유</b> 단추를 눌러요.'],add,['ok','오른쪽 위의 <b>추가</b>를 눌러요.']];
  if(o==='and'&&b==='sam')return [['bars','오른쪽 아래의 <b>메뉴(≡)</b>를 눌러요.'],['plus','<b>현재 페이지 추가</b>를 눌러요.'],['home','<b>홈 화면</b>을 고르고 <b>추가</b>를 눌러요.']];
  if(o==='and')return [['dots','오른쪽 위의 <b>메뉴(⋮)</b>를 눌러요.'],add,b==='ff'?['ok','<b>추가</b>를 눌러요.']:A?['app','<b>설치</b>를 눌러요.']:['link','<b>바로가기 만들기</b>를 눌러요.']];
  if(b==='saf')return [['bars','화면 맨 위 메뉴에서 <b>파일</b>을 눌러요.'],['plus','<b>Dock에 추가</b>를 눌러요.']];
  if(b==='ff')return [['link','크롬이나 엣지로 이 주소를 열어 주세요.'],['app','<b>앱 설치</b> 단추를 다시 눌러요.']];
  return A?[['bar','주소창 오른쪽 끝의 <b>설치</b> 그림을 눌러요.'],['app','<b>설치</b>를 눌러요.']]:[['bar','브라우저 창을 조금 줄여 바탕화면이 보이게 해요.'],['link','주소창 맨 왼쪽 그림을 <b>바탕화면으로 끌어다</b> 놓아요.']]},
 view(){let A=this.k==='app',o=this.os,b=this.br,pre='<div class="icn"><img src="icon192.png" alt="" width="64" height="64"><div><h2>'+(A?'노아 앱 설치':'바로가기 설치')+'</h2><p>',end='</p></div></div>';
  if(this.done&&A)return pre+'앱을 설치했어요!'+end+'<p>바탕화면에 <b>노아</b>가 없으면, 전체 앱 목록에서 노아를 길게 눌러 바탕화면으로 옮겨 주세요.</p>'+btn('돌아가기','Inst.back()',1);
  let h=pre+(A?'주소창 없이 앱처럼 넓게 열려요.':'바탕화면에서 한 번에 열 수 있어요.')+end;
  if(A&&this.ev)return h+btn('지금 설치','Inst.ask()',1)+btn('돌아가기','Inst.back()');
  if(o==='and'&&(b==='in'||b==='sam'&&A))h+='<a class="hbn go" href="'+this.chrome()+'">크롬으로 열어서 설치</a><h3>'+(b==='in'?'열리지 않으면':'삼성 인터넷에서 바로 하려면')+'</h3>';
  h+='<ol class="stp">'+this.steps().map(s=>'<li><i>'+this.ic(s[0])+'</i><span>'+s[1]+'</span></li>').join('')+'</ol>';
  if(o==='ios'&&b!=='in')h+='<p class="nt">아이폰은 앱과 바로가기가 같아요. 처음 열 때 한 번 더 로그인해요.</p>';else if(o==='and'&&b!=='in')h+='<p class="nt">바탕화면에 안 보이면 전체 앱 목록에서 노아를 길게 눌러 옮겨 주세요.</p>';
  return h+btn('돌아가기','Inst.back()')},
 back(){lobbyK='';show(this.from||'login')},
 // 크롬으로 넘어온 사람에게는 설치 화면을 한 번 먼저 보여 준다
 auto(){let k='noah.inst';try{if(!/[?&]app=1/.test(location.search)||this.app||sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1')}catch(e){return}this.go('app')}}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();Inst.ev=e;Inst.done=0;if(Inst.k==='app')Inst.paint()})
addEventListener('appinstalled',()=>{Inst.ev=null;Inst.done=1;Inst.k='app';Inst.paint();toast('노아 앱을 설치했어요!')})
