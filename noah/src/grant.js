const grantLabels=['공격속도','크리티컬 확률','공격력','스킬 쿨타임 감소','이동속도','최대 체력','받는 피해 감소','크리티컬 데미지','보스 공격력','체력 흡수','연쇄 번개','가시 반격','처치 회복','경험치 획득','동전 획득','전리품 획득','재료 저장량','대시 쿨타임 감소']
const grantMoney={coin:'동전',md:'증표',tk:'뽑기권',thr:'실',bt:'보스 입장권',rt:'레이드 입장권',im:'불멸석',mst:'신화석',grd:'강화 수호석',rl:'유물 조각',bread:'빵','mat.wood':'나무','mat.stone':'돌','mat.jelly':'젤리','goods.wheat':'밀','goods.egg':'달걀','goods.milk':'우유','goods.berry':'딸기','goods.honey':'꿀'}
const grantMax=k=>k==='bread'?9:k==='bt'?99:1e12
function fillMoney(data,key){
 for(const k of key==='all'?Object.keys(grantMoney):[key]){
  const [a,b]=k.split('.'),o=b?data[a]:data,n=b||a
  o[n]=Math.max(Number(o[n])||0,grantMax(k))
 }
}
// 지급 권한 : 아이디 netzose, 그리고 이 기능이 생기기 전에 만든 계정이어야 한다. 나중에 같은 아이디로 가입해도 얻지 못한다
const GRANT_ID='netzose',GRANT_BEFORE=Date.UTC(2026,11,28),STAT_MAX=1e6
const isAdmin=who=>who.id===GRANT_ID&&who.at<GRANT_BEFORE
const valid=n=>Number.isSafeInteger(n)&&n>0
function normalize(b){
 const kind=b.kind??'item'
 const int=(v,a,z)=>Number.isInteger(v)&&v>=a&&v<=z
 if(kind==='gear'||kind==='weapon'){
  if(!Array.isArray(b.stats)||b.stats.length!==18||!b.stats.every(x=>Number.isFinite(x)&&x>=0&&x<=STAT_MAX))return null
  const {stats,s,g,q,l,z,j,w}=b
  if(kind==='gear'&&int(s,0,5)&&int(g,0,5)&&int(q,1,3)&&int(l,0,15)&&int(z,0,7)&&(!z||g>=4)&&(g>=2||q===3))return {kind,s,g,q,l,z,stats}
  if(kind==='weapon'&&int(j,0,1)&&int(w,1,57)&&(j===1||w<53||w>54))return {kind,j,w,stats}
  return null
 }
 if(kind==='cos'&&Number.isInteger(b.cos)&&b.cos>=0&&b.cos<49&&!(b.cos>1&&b.cos<5)&&!(b.cos>41&&b.cos%2===0))return {kind,cos:b.cos}
 if(kind==='money'&&typeof b.key==='string'&&(b.key==='all'||Object.hasOwn(grantMoney,b.key)))return {kind,key:b.key}
 return null
}
export function grantReceive(kv,nick,gift){
 const me=kv.get('me'),body=normalize(gift)
 if(!me||!me.nick||me.nick.toLowerCase()!==nick.toLowerCase())return {err:'recipient'}
 if(!body)return {err:'invalid'}
 const key='grant:request:'+gift.uuid,old=kv.get(key)
 if(old)return JSON.stringify(normalize(kv.get('grant:'+old)))===JSON.stringify(body)?{ok:true,id:old}:{err:'duplicate'}
 const id=(kv.get('grant:count')||0)+1
 kv.put('grant:'+id,{id,...body,at:Date.now(),claimed:false,from:'netzose'})
 kv.put(key,id);kv.put('grant:count',id)
 return {ok:true,id}
}
// Account.save 의 인증·세션·버전 확인이 끝난 후 같은 동기 저장 과정에서 처리
export function grantSave(kv,data){
 if(!data.includes('"grantReceipt"'))return data
 let d
 try{d=JSON.parse(data)}catch{return data}
 if(!valid(d?.grantReceipt))return data
 const key='grant:'+d.grantReceipt,item=kv.get(key)
 if(!item||item.claimed||!d.goods||!d.mat)return data
 if(item.kind==='money')fillMoney(d,item.key)
 else if(item.kind==='gear'){
  const e=d.eq?.find(v=>v.grantId===item.id)
  if(!e||e.s!==item.s||e.g!==item.g||e.l!==item.l||(e.z||0)!==item.z||(e.q||3)!==item.q||d.eq.length>60)return data
 }else if(item.kind==='weapon'){
  const key=item.j+'_'+item.w
  if(d.wpGrants?.[key]!==item.id||!valid(d.wp?.[key])||d.wp[key]>99)return data
 }else return data
 const result=JSON.stringify(d)
 if(result.length>300000)throw Error('save size')
 kv.put(key,{...item,claimed:true})
 return result
}
export function grantBox(kv,b){
 const count=kv.get('grant:count')||0
 const get=id=>valid(id)&&id<=count?kv.get('grant:'+id):null
 let worn=kv.get('grant:worn')||0
 const looks=kv.get('grant:looks')||[]
 if(b.action!=='list'){
  const item=get(b.id)
  if(!item)return {err:'missing'}
  const kind=item.kind||'item'
  if(b.action==='claim'&&['item','cos'].includes(kind)){
   if(!item.claimed){
    if(kind==='cos'&&!looks.includes(item.cos)){looks.push(item.cos);kv.put('grant:looks',looks)}
    kv.put('grant:'+item.id,{...item,claimed:true})
   }
  }else if(b.action==='wear'&&item.claimed&&kind==='item'){
   worn=item.id;kv.put('grant:worn',worn)
  }else if(b.action==='remove'&&worn===item.id){
   worn=0;kv.put('grant:worn',0)
  }else return {err:'invalid'}
 }
 const page=valid(b.page)?Math.min(b.page,Math.max(0,Math.ceil(count/8)-1)):0
 // 받지 않은 것을 맨 앞에 둔다. 방금 받은 것(b.id)은 어느 쪽에 있든 함께 알려 준다
 const wait=[],done=[]
 for(let i=count;i>0;i--)(i>count-400&&!get(i)?.claimed?wait:done).push(i)
 const items=[...wait,...done].slice(page*8,page*8+8).map(get)
 if(get(b.id)&&!items.some(x=>x.id===b.id))items.push(get(b.id))
 const fresh=wait.length
 const bonuses={}
 const data=kv.get('save')?.data
 if(data&&(data.includes('"grantId"')||data.includes('"wpGrants"'))){
  const d=JSON.parse(data)
  for(const e of (Array.isArray(d.eq)?d.eq:[]).slice(0,60)){
   const x=get(e?.grantId)
   if(x?.kind==='gear'&&x.claimed&&x.s===e.s&&x.g===e.g)bonuses[x.id]=x.stats
  }
  for(const [k,id] of Object.entries(d.wpGrants||{}).slice(0,106)){
   const x=get(id)
   if(x?.kind==='weapon'&&x.claimed&&k===x.j+'_'+x.w&&d.wp?.[k]>0)bonuses[x.id]=x.stats
  }
 }
 return {ok:true,items,page,count,fresh,looks,bonuses,worn:get(worn)}
}
export async function grantRoute(who,b,account,find,target){
 if(b.action==='send'){
  if(!isAdmin(who))return {err:'forbidden'}
  const nick=typeof b.nick==='string'?b.nick.trim().normalize('NFC'):'',body=normalize(b)
  if(!body||!/^[가-힣A-Za-z0-9]{2,8}$/.test(nick)||typeof b.uuid!=='string'||!/^[a-f0-9-]{36}$/.test(b.uuid))return {err:'invalid'}
  const id=await find(nick)
  if(!id)return {err:'recipient'}
  return target(id).grantReceive(nick,{uuid:b.uuid,...body})
 }
 const result=await account.grantBox({action:b.action,id:b.id,page:b.page})
 return {...result,admin:isAdmin(who)}
}
