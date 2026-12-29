// Supabase online katmanı: anonim giriş, otomatik kullanıcı adı, bulut kayıt,
// ortak dünya (world_blocks) ve gerçek zamanlı oyuncu senkronu.
(function(){
 const NAME_KEY="trillionUsername";
 const ADJ=["Green","Blue","Red","Fast","Lucky","Crazy","Tiny","Mega","Dark","Sunny","Wild","Brave","Silent","Happy","Cool","Swift","Golden","Silver","Snowy","Neon"];
 const ANIMAL=["Crab","Fox","Owl","Bear","Wolf","Cat","Dog","Frog","Duck","Bee","Panda","Tiger","Shark","Mole","Sloth","Otter","Hawk","Lynx","Koala","Rabbit"];
 const makeName=()=>ADJ[Math.floor(Math.random()*ADJ.length)]+ANIMAL[Math.floor(Math.random()*ANIMAL.length)]+(10+Math.floor(Math.random()*90));
 function storedName(){
  let n="";
  try{n=localStorage.getItem(NAME_KEY)||""}catch(e){}
  if(!n){n=makeName();try{localStorage.setItem(NAME_KEY,n)}catch(e){}}
  return n;
 }

 // Her sekme/cihaz ayrı bir client kimliği alır; aynı hesap iki sekmede açılsa bile birbirini görür.
 const CLIENT_ID=(window.crypto&&typeof crypto.randomUUID==="function")?crypto.randomUUID():("c"+Date.now().toString(36)+Math.random().toString(36).slice(2));
 const online={enabled:false,username:storedName(),userId:null,clientId:CLIENT_ID,players:{},dig:false,yon:1,ready:null};
 window.online=online;

 const url=(window.SUPABASE_URL||"").trim();
 const key=(window.SUPABASE_ANON_KEY||"").trim();
 if(!url||!key||!window.supabase||typeof window.supabase.createClient!=="function"){
  online.ready=Promise.resolve(online);
  return;
 }
 const client=window.supabase.createClient(url,key);
 online.client=client;

 let saveTimer=0,lastSaved="",lastDbAt=0,syncing=false,dropsOk=true;
 function snapshot(){
  return {x:px,y:py,kutu,inventory,dug,shared:1};
 }
 async function pushSave(){
  if(!online.enabled)return;
  const snap=snapshot(),json=JSON.stringify(snap);
  if(json===lastSaved)return; // değişiklik yoksa boşuna yazma
  try{
   const r=await client.from("saves").upsert({user_id:online.userId,state:snap,updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(!r.error)lastSaved=json;
  }catch(e){}
 }
 online.save=function(){
  if(!online.enabled)return;
  clearTimeout(saveTimer);
  saveTimer=setTimeout(pushSave,1200);
 };
 addEventListener("pagehide",()=>{if(online.enabled)pushSave()});
 addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&online.enabled)pushSave()});

 // Eski kişisel kayıtlardaki kırık blokları ortak dünyaya yükle (bir kerelik geçiş).
 async function uploadBlocks(keys){
  if(!keys||!keys.length)return;
  for(let i=0;i<keys.length;i+=500){
   const rows=keys.slice(i,i+500).map(k=>{const p=k.split(",");return {x:+p[0],y:+p[1],broken_by:online.userId}});
   try{
    const r=await client.from("world_blocks").upsert(rows,{onConflict:"x,y",ignoreDuplicates:true});
    if(r&&r.error){
     for(const row of rows){try{await client.from("world_blocks").insert(row)}catch(e){}}
    }
   }catch(e){}
  }
 }

 // Ortak dünyadaki tüm kırık blokları çek (sayfa sayfa, 1000'lik).
 async function fetchWorld(){
  let all=[],from=0;const step=1000;
  for(let guard=0;guard<100;guard++){
   let r;
   try{
    r=await client.from("world_blocks").select("x,y,broken_at")
     .order("x",{ascending:true}).order("y",{ascending:true}).range(from,from+step-1);
   }catch(e){return {ok:false,rows:all}}
   if(!r||r.error)return {ok:false,rows:all};
   if(!r.data||!r.data.length)break;
   all=all.concat(r.data);
   if(r.data.length<step)break;
   from+=step;
  }
  return {ok:true,rows:all};
 }
 function rowsToMap(rows){
  const m=new Map(),now=Date.now();
  for(const r of rows){const t=Date.parse(r.broken_at);m.set(r.x+","+r.y,isNaN(t)?now:t)}
  return m;
 }
 // Artımlı dünya senkronu: kaçırılan kırma yayınlarını DB'den yakalar (F5 gerekmez).
 async function syncWorld(){
  if(syncing||!online.enabled)return;
  syncing=true;
  try{
   let from=0;const step=1000;
   for(let guard=0;guard<20;guard++){
    let q=client.from("world_blocks").select("x,y,broken_at");
    if(lastDbAt>0)q=q.gte("broken_at",new Date(lastDbAt-1000).toISOString());
    let r;
    try{r=await q.order("x",{ascending:true}).order("y",{ascending:true}).range(from,from+step-1)}catch(e){break}
    if(!r||r.error||!r.data||!r.data.length)break;
    for(const row of r.data){
     const t=Date.parse(row.broken_at),k=row.x+","+row.y;
     if(!kirik.has(k))kirik.set(k,isNaN(t)?Date.now():t);
     if(!isNaN(t)&&t>lastDbAt)lastDbAt=t;
    }
    if(r.data.length<step)break;
    from+=step;
   }
   if(dropsOk)await syncDrops();
  }catch(e){}
  syncing=false;
 }
 online.syncWorld=syncWorld;
 // Yerden alınan bırakılmış eşyalar (5 dk sonra kaybolur).
 function loadDropRows(rows){
  const map=window.drops||(window.drops=new Map());
  for(const r of rows){
   if(!r||!r.id)continue;
   const ex=Date.parse(r.expires_at)||(Date.now()+300000);
   if(ex<=Date.now())continue;
   const old=map.get(r.id);
   if(old){old.pending=false;continue}
   map.set(r.id,{id:r.id,tool:+r.tool,x:+r.x,y:+r.y,vy:0,owner:null,name:r.dropped_name||"Player",expires:ex,born:Date.now(),pending:false});
  }
 }
 async function syncDrops(){
  if(!dropsOk)return;
  try{
   const r=await client.from("drops").select("id,tool,x,y,dropped_name,expires_at").gt("expires_at",new Date().toISOString());
   if(r&&r.error&&/schema cache|does not exist|relation/i.test(r.error.message||""))dropsOk=false;
   if(!r||r.error||!Array.isArray(r.data))return;
   const map=window.drops||(window.drops=new Map());
   const seen=new Set();
   for(const row of r.data){
    seen.add(row.id);
    const ex=Date.parse(row.expires_at)||(Date.now()+300000);
    const old=map.get(row.id);
    if(old){old.pending=false;if(!old.expires||old.expires<ex)old.expires=ex}
    else map.set(row.id,{id:row.id,tool:+row.tool,x:+row.x,y:+row.y,vy:0,owner:null,name:row.dropped_name||"Player",expires:ex,born:Date.now(),pending:false});
   }
   const now=Date.now();
   for(const [id,d] of map){if(!seen.has(id)&&!d.pending&&now-(d.born||0)>8000)map.delete(id)}
  }catch(e){}
 }
 // Yeni hesap / SQL ile sıfırlanmış kayıt: yerel durumu da sıfırla.
 function freshState(){
  kirik=new Map();dug=0;px=W/2;py=-1;vy=0;yerde=false;yon=1;kx=null;ky=0;zoom=1;mapCam=null;drag=null;
  kutu={h:0,s:[]};
  inventory={counts:{"-1":1},equipped:-1,freeUsed:false};
  selected=inventory.equipped;
  try{
   localStorage.setItem("dunya",JSON.stringify({k:[],x:px,y:py,dug:0}));
   localStorage.setItem("kutu",JSON.stringify(kutu));
   localStorage.setItem("toolInventory",JSON.stringify(inventory));
  }catch(e){}
  if(typeof renderInventory==="function")renderInventory();
  if(typeof updatePrice==="function")updatePrice();
 }

 // Bulut/yerel kaydı çalışan oyuna uygular (dünya artık ortak, buraya dokunmaz).
 function applyState(s){
  if(!s||typeof s!=="object")return false;
  if(typeof s.x==="number")px=s.x;
  if(typeof s.y==="number")py=s.y;
  if(s.kutu&&typeof s.kutu==="object")kutu=s.kutu;
  if(s.inventory&&s.inventory.counts)inventory=s.inventory;
  if(typeof s.dug==="number")dug=s.dug;
  vy=0;yerde=false;kx=null;ky=0;zoom=1;mapCam=null;drag=null;selected=inventory.equipped;
  try{
   localStorage.setItem("dunya",JSON.stringify({k:[...kirik.keys()],x:px,y:py,dug}));
   localStorage.setItem("kutu",JSON.stringify(kutu));
   localStorage.setItem("toolInventory",JSON.stringify(inventory));
  }catch(e){}
  if(typeof renderInventory==="function")renderInventory();
  if(typeof updatePrice==="function")updatePrice();
  return true;
 }

 async function init(){
  const sess=await client.auth.getSession();
  let user=sess.data&&sess.data.session?sess.data.session.user:null;
  if(!user){
   const res=await client.auth.signInAnonymously();
   if(res.error)throw res.error;
   user=res.data&&res.data.user?res.data.user:(res.data&&res.data.session?res.data.session.user:null);
  }
  if(!user){
   const again=await client.auth.getSession();
   user=again.data&&again.data.session?again.data.session.user:null;
  }
  if(!user)throw new Error("Kullanıcı oturumu açılamadı");
  online.userId=user.id;

  // Profil (kullanıcı adı). Trigger oluşturmuş olmalı; yoksa burada oluşturulur.
  let prof=null;
  const p=await client.from("profiles").select("username").eq("id",user.id).maybeSingle();
  if(p.error)throw p.error;
  prof=p.data;
  if(!prof){
   const name=makeName();
   const ins=await client.from("profiles").insert({id:user.id,username:name}).select("username").single();
   if(ins.error){
    const again=await client.from("profiles").select("username").eq("id",user.id).maybeSingle();
    if(again.data)prof=again.data;else throw ins.error;
   }else prof=ins.data;
  }
  online.username=prof.username;
  try{localStorage.setItem(NAME_KEY,online.username)}catch(e){}

  // Kişisel kaydı oku.
  const {data:saveData,error:saveErr}=await client.from("saves").select("state").eq("user_id",user.id).maybeSingle();
  if(saveErr)throw saveErr;
  const st=saveData&&saveData.state?saveData.state:null;

  // Eski (paylaşımsız) kayıtları ortak dünyaya taşı.
  let migrateKeys=null;
  if(st){
   if(!st.shared){
    const cloudK=Array.isArray(st.k)?st.k:[];
    migrateKeys=[...new Set([...cloudK,...kirik.keys()])];
    dug=typeof st.dug==="number"?st.dug:(cloudK.length||dug);
   }
  }else{
   // Yeni hesap veya SQL ile sıfırlanmış kayıt: ortak dünyaya sıfırdan başla.
   freshState();
  }
  if(migrateKeys&&migrateKeys.length){
   for(const k of migrateKeys)if(!kirik.has(k))kirik.set(k,Date.now());
   await uploadBlocks(migrateKeys);
  }

  // Ortak dünya DB'den gelir; yerel önbellek sadece ağ hatasında yedek kalır.
  const world=await fetchWorld();
  if(world.ok){
   kirik=rowsToMap(world.rows);
   if(migrateKeys&&migrateKeys.length)for(const k of migrateKeys)if(!kirik.has(k))kirik.set(k,kirik.get(k)||Date.now());
   for(const r of world.rows){const t=Date.parse(r.broken_at);if(!isNaN(t)&&t>lastDbAt)lastDbAt=t}
  }

  await syncDrops();
  online.enabled=true;
  if(st)applyState(st);
  try{localStorage.setItem("dunya",JSON.stringify({k:[...kirik.keys()],x:px,y:py,dug}))}catch(e){}
  startRealtime();
  lastSaved="";
  await pushSave();
  console.log("[Trillion Dirt] online hazır - ortak blok:",kirik.size,"kendi kazdığı:",dug,"oyuncu:",online.username);
 }

 // Realtime: oyuncu konumları, kırılan bloklar.
 function startRealtime(){
  try{
   const channel=client.channel("trillion-dirt-lobby",{config:{presence:{key:CLIENT_ID}}});
   let joined=false;
   const chatQueue=[];
   // Sadece kanal gerçekten joined iken yayın yap; aksi halde supabase-js REST fallback uyarısı verir.
   const canSend=()=>joined&&channel.state==="joined";
   const sendBroadcast=(event,payload)=>{if(!canSend())return false;try{channel.send({type:"broadcast",event,payload}).catch(()=>{})}catch(e){}return true};
   const applyPresence=()=>{
    let state={};
    try{state=channel.presenceState()}catch(e){}
    const seen=new Set();
    for(const key of Object.keys(state)){
     const metas=state[key]||[];
     const meta=metas[metas.length-1];
     if(!meta||!meta.id||meta.id===CLIENT_ID)continue;
     seen.add(meta.id);
     const old=online.players[meta.id];
     if(old){
      old.name=meta.name||old.name;old.seen=Date.now();
      if(typeof old.x!=="number"){old.x=meta.x;old.y=meta.y}
     }else online.players[meta.id]={id:meta.id,name:meta.name||"Player",x:meta.x,y:meta.y,yon:1,dig:0,tool:-1,seen:Date.now()};
    }
    for(const id of Object.keys(online.players))if(!seen.has(id))delete online.players[id];
   };
   channel.on("presence",{event:"sync"},applyPresence);
   channel.on("presence",{event:"leave"},applyPresence);
   channel.on("broadcast",{event:"pos"},msg=>{
    const p=msg&&msg.payload;if(!p||!p.id||p.id===CLIENT_ID)return;
    const old=online.players[p.id],nowMs=performance.now();
    if(old){
     old.name=p.name||old.name;old.x=+p.x;old.y=+p.y;old.yon=p.yon||1;old.dig=p.dig?1:0;
     if(typeof p.tool==="number")old.tool=p.tool;
     old.seen=Date.now();
     if(!Array.isArray(old.buf))old.buf=[];
     const last=old.buf[old.buf.length-1];
     if(!last||nowMs-last.t>350)old.buf=[{t:nowMs,x:old.x,y:old.y}]; // uzun boşluktan sonra sıfırla
     else{old.buf.push({t:nowMs,x:old.x,y:old.y});if(old.buf.length>24)old.buf.shift()}
    }else online.players[p.id]={id:p.id,name:p.name||"Player",x:+p.x,y:+p.y,yon:p.yon||1,dig:p.dig?1:0,tool:(typeof p.tool==="number"?p.tool:-1),seen:Date.now(),buf:[{t:nowMs,x:+p.x,y:+p.y}]};
   });
   // Başka oyuncu blok kırınca ortak dünyaya uygula.
   channel.on("broadcast",{event:"break"},msg=>{
    const arr=msg&&msg.payload&&msg.payload.blocks;
    if(!Array.isArray(arr))return;
    const now=Date.now();
    for(const b of arr){
     if(!Array.isArray(b))continue;
     const k=b[0]+","+b[1];
     if(!kirik.has(k))kirik.set(k,now);
    }
   });
   // Bırakılan eşyalar.
   channel.on("broadcast",{event:"drop"},msg=>{
    const p=msg&&msg.payload;if(!p||!p.id)return;
    const map=window.drops||(window.drops=new Map());
    if(map.has(p.id))return;
    map.set(p.id,{id:p.id,tool:+p.tool,x:+p.x,y:+p.y,vy:0,owner:p.owner||null,name:p.name||"Player",expires:+p.expires||(Date.now()+300000),born:Date.now(),pending:false});
   });
   channel.on("broadcast",{event:"pickup"},msg=>{
    const p=msg&&msg.payload;if(p&&p.id&&window.drops)window.drops.delete(p.id);
   });
   // TP istekleri.
   channel.on("broadcast",{event:"tp_req"},msg=>{
    const p=msg&&msg.payload;if(!p||p.toId!==CLIENT_ID||!p.fromId||p.fromId===CLIENT_ID)return;
    online.tpRequest={fromId:p.fromId,fromName:p.fromName||"Player",until:Date.now()+30000};
    if(typeof window.addChatMessage==="function")window.addChatMessage({name:"TP",text:(p.fromName||"Player")+" yanına ışınlanmak istiyor. Kabul etmek için /tpaccept yaz."});
   });
   channel.on("broadcast",{event:"tp_accept"},msg=>{
    const p=msg&&msg.payload;if(!p||p.toId!==CLIENT_ID||typeof p.x!=="number"||typeof p.y!=="number")return;
    px=p.x;py=p.y;vy=0;yerde=false;kx=null;ky=0;zoom=1;mapCam=null;drag=null;
    if(typeof window.addChatMessage==="function")window.addChatMessage({name:"TP",text:"Işınlanma kabul edildi!"});
    if(online.save)online.save();
   });
   // Sohbet mesajları.
   channel.on("broadcast",{event:"chat"},msg=>{
    const p=msg&&msg.payload;if(!p||p.id===CLIENT_ID||typeof p.text!=="string")return;
    if(typeof window.addChatMessage==="function")window.addChatMessage({name:p.name,text:p.text});
    if(typeof window.showChatBubble==="function")window.showChatBubble(p.id,p.text);
   });
   online.sendChat=function(text){
    const payload={id:CLIENT_ID,name:online.username,text:String(text).slice(0,140)};
    if(!sendBroadcast("chat",payload))chatQueue.push(payload);
   };
   online.sendTpRequest=function(targetName){
    if(!canSend())return {ok:false,msg:"Bağlantı hazır değil, birazdan tekrar dene."};
    const q=String(targetName||"").trim().toLowerCase();
    if(!q)return {ok:false,msg:"Kullanım: /tp kullaniciadi"};
    let found=null;
    for(const id in online.players){const p=online.players[id];if(p&&String(p.name||"").toLowerCase()===q){found=p;break}}
    if(!found)return {ok:false,msg:"Oyuncu bulunamadı: "+targetName};
    sendBroadcast("tp_req",{fromId:CLIENT_ID,fromName:online.username,toId:found.id});
    return {ok:true,msg:found.name+" adlı oyuncuya TP isteği gönderildi."};
   };
   online.acceptTp=function(){
    const r=online.tpRequest;
    if(!r)return {ok:false,msg:"Bekleyen TP isteği yok."};
    if(r.until<Date.now()){online.tpRequest=null;return {ok:false,msg:"TP isteğinin süresi doldu."}}
    if(!canSend())return {ok:false,msg:"Bağlantı hazır değil."};
    online.tpRequest=null;
    sendBroadcast("tp_accept",{toId:r.fromId,x:px,y:py});
    return {ok:true,msg:r.fromName+" yanına ışınlanıyor..."};
   };
   online.publishDrop=function(d){
    sendBroadcast("drop",{id:d.id,tool:d.tool,x:+d.x,y:+d.y,owner:d.owner,name:d.name,expires:d.expires});
    if(!dropsOk){d.pending=false;return}
    try{
     Promise.resolve(client.from("drops").insert({id:d.id,tool:d.tool,x:+d.x,y:+d.y,dropped_by:online.userId,dropped_name:d.name,expires_at:new Date(d.expires).toISOString()})).then(r=>{
      if(r&&r.error&&/schema cache|does not exist|relation/i.test(r.error.message||""))dropsOk=false;
      d.pending=false;
     }).catch(()=>{d.pending=false});
    }catch(e){d.pending=false}
   };
   online.pickupDrop=function(d){
    sendBroadcast("pickup",{id:d.id});
    if(dropsOk){try{Promise.resolve(client.from("drops").delete().eq("id",d.id)).then(()=>{}).catch(()=>{})}catch(e){}}
    if(online.save)online.save();
   };
   channel.subscribe(status=>{
    if(status==="SUBSCRIBED"){
     joined=true;
     const track=()=>{if(!canSend())return;try{channel.track({id:CLIENT_ID,name:online.username,x:px,y:py})}catch(e){}};
     track();
     if(!online.trackTimer)online.trackTimer=setInterval(track,5000);
     while(chatQueue.length){const payload=chatQueue.shift();try{channel.send({type:"broadcast",event:"chat",payload}).catch(()=>{})}catch(e){}}
     syncWorld();
    }else if(status!=="SUBSCRIBING"){joined=false}
   });
   if(!online.syncTimer)online.syncTimer=setInterval(()=>{if(joined)syncWorld()},3000);
   document.addEventListener("visibilitychange",()=>{if(!document.hidden&&joined)syncWorld()});
   addEventListener("focus",()=>{if(joined)syncWorld()});
   // Yerel kırma işlemi: hem canlı yayınla hem DB'ye kaydet.
   online.breakBlocks=function(blocks){
    if(!Array.isArray(blocks)||!blocks.length)return;
    sendBroadcast("break",{blocks});
    const rows=blocks.map(b=>({x:b[0],y:b[1],broken_by:online.userId}));
    try{
     Promise.resolve(client.from("world_blocks").upsert(rows,{onConflict:"x,y",ignoreDuplicates:true})).then(r=>{
      if(r&&r.error){for(const row of rows){Promise.resolve(client.from("world_blocks").insert(row)).then(()=>{}).catch(()=>{})}}
     }).catch(()=>{});
    }catch(e){}
    if(online.save)online.save();
   };
   let lastKey="",lastSend=0;
   setInterval(()=>{
    if(!canSend())return;
    // 20 Hz: hareket ederken sık, dururken saniyede 1 kez konum yayını.
    const payload={id:CLIENT_ID,name:online.username,x:Math.round(px*100)/100,y:Math.round(py*100)/100,yon:online.yon||1,dig:online.dig?1:0,tool:inventory.equipped};
    const key=payload.x+","+payload.y+","+payload.yon+","+payload.dig+","+payload.tool+","+payload.name;
    const now=Date.now();
    if(key!==lastKey||now-lastSend>1000){
     lastKey=key;lastSend=now;
     try{channel.send({type:"broadcast",event:"pos",payload}).catch(()=>{})}catch(e){}
    }
   },50);
   online.channel=channel;
   // Ayrı kanal: DB'deki yeni kırık bloklar (realtime.sql çalıştırıldıysa anında gelir).
   try{
    const dbChan=client.channel("trillion-world-db");
    dbChan.on("postgres_changes",{event:"INSERT",schema:"public",table:"world_blocks"},payload=>{
     const row=payload&&payload.new;if(!row||typeof row.x!=="number")return;
     const k=row.x+","+row.y;
     if(!kirik.has(k)){const t=Date.parse(row.broken_at);kirik.set(k,isNaN(t)?Date.now():t)}
     const t=Date.parse(row.broken_at);if(!isNaN(t)&&t>lastDbAt)lastDbAt=t;
    });
    dbChan.on("postgres_changes",{event:"INSERT",schema:"public",table:"drops"},payload=>{
     const row=payload&&payload.new;if(!row||!row.id)return;loadDropRows([row]);
    });
    dbChan.on("postgres_changes",{event:"DELETE",schema:"public",table:"drops"},payload=>{
     const id=payload&&payload.old&&payload.old.id;if(id&&window.drops)window.drops.delete(id);
    });
    dbChan.subscribe();
   }catch(e){}
  }catch(e){}
 }

 online.ready=init().catch(err=>{
  online.enabled=false;
  console.warn("Supabase online başlatılamadı, çevrimdışı devam:",err&&err.message?err.message:err);
  return online;
 });
})();
