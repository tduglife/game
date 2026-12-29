
const tiers=[{name:"Tools",cost:14,weights:[19,18,18,7,7,6,7.5,7.5,4.945,4.945,0.1,0.01],colors:["#a36432","#e2a14e"]}];
const rarities=["#8d8d8d","#3f9b46","#3985f0","#ae61ef","#ffb522","#ff4268"];
const rarityNames=["Common","Uncommon","Rare","Epic","Legendary","Mythical"];
const rarityOf=i=>i===11?5:i===10?4:liste[i][1];
// Özel kazmalar: hedef bloğun etrafında kırılacak bloğun konumları.
const rectShape=(w,h)=>{const s=[];for(let y=-Math.floor((h-1)/2);y<=Math.floor((h-1)/2);y++)for(let x=-Math.floor((w-1)/2);x<=Math.floor((w-1)/2);x++)s.push([x,y]);return s};
const specials={
 3:{label:"Double Row",shape:[[0,0],[1,0]]},
 4:{label:"Double Column",shape:[[0,0],[0,1]]},
 5:{label:"Triple Row",shape:[[-1,0],[0,0],[1,0]]},
 6:{label:"Triple Column",shape:[[0,-1],[0,0],[0,1]]},
 7:{label:"Plus Blast",shape:[[0,0],[-1,0],[1,0],[0,-1],[0,1]]},
 8:{label:"3×3 Blast",shape:rectShape(3,3)},
 9:{label:"3×3 Blast",shape:rectShape(3,3)},
 10:{label:"5×3 Blast",shape:rectShape(5,3)},
 11:{label:"5×5 Rainbow",shape:rectShape(5,5)}
};
let tier=0,aci=0,donuyor=false,segments=[];
const tierTotal=()=>tiers[0].weights.reduce((a,b)=>a+b,0);
const rarityWeights=()=>{
 const sums=Array(6).fill(0);tiers[0].weights.forEach((v,i)=>sums[rarityOf(i)]+=v);return sums;
};
function polygon(ctx,points,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...points[0]);
 for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fill();
}
function chest(ctx,x,y,size){
 ctx.save();ctx.translate(x,y);ctx.scale(size/64,size/64);
 const poly=(p,c)=>polygon(ctx,p,c);
 poly([[5,25],[35,16],[59,26],[59,48],[36,60],[5,49]],"#211a20");
 poly([[8,28],[35,34],[35,55],[8,46]],"#87502c");
 poly([[35,34],[56,27],[56,46],[35,56]],"#503327");
 poly([[6,24],[32,14],[57,24],[35,34]],"#b97b43");
 poly([[10,24],[32,17],[51,24],[34,30]],"#704322");
 poly([[11,34],[33,40],[33,43],[11,37]],"#c18a50");
 poly([[11,42],[33,48],[33,50],[11,45]],"#5b3525");
 poly([[7,27],[35,34],[58,26],[58,30],[35,39],[7,31]],"#8e929b");
 poly([[8,27],[35,33],[57,26],[56,28],[35,35],[8,29]],"#d3d5d3");
 poly([[7,45],[35,53],[58,44],[58,48],[35,58],[7,49]],"#747b88");
 poly([[8,45],[35,52],[57,44],[56,46],[35,54],[8,47]],"#c4c5c6");
 poly([[19,34],[24,35],[24,50],[19,48]],"#606879");
 poly([[23,36],[31,38],[31,45],[25,47],[22,43]],"#29232a");
 poly([[24,37],[30,39],[30,43],[26,44],[24,42]],"#d1a05a");
 ctx.restore();
}

function drawCard(time=performance.now()){
 const t=tiers[tier],cv=el("crateArt"),x=cv.getContext("2d"),sec=time/1000;
 x.clearRect(0,0,96,70);x.imageSmoothingEnabled=false;
 const bg=x.createRadialGradient(48,42,3,48,42,67);
 bg.addColorStop(0,t.colors[1]);bg.addColorStop(1,t.colors[0]);
 x.fillStyle=bg;x.fillRect(0,0,96,70);
 for(let n=0;n<12;n++){
  const a=n*Math.PI/6+sec*.42;
  polygon(x,[[48,42],[48+95*Math.cos(a),42+95*Math.sin(a)],[48+95*Math.cos(a+.20),42+95*Math.sin(a+.20)]],"rgba(255,225,170,.16)");
 }
 // Tools orbit behind the crate and rotate on their own axes.
 const tools=[aletler[1][3],aletler[2][3],aletler[3][3],aletler[2][3]];
 for(let n=0;n<tools.length;n++){
  const a=sec*.85+n*Math.PI/2,px=48+34*Math.cos(a),py=38+23*Math.sin(a);
  const pic=tools[n];if(!pic.complete||!pic.naturalWidth)continue;
  x.save();x.translate(Math.round(px),Math.round(py));x.rotate(a*1.7+n);
  x.globalAlpha=.92;x.drawImage(pic,-13,-13,26,26);x.restore();
 }
 for(let n=0;n<9;n++){
  const a=n*2.4+sec*.25,px=48+(23+n*2)*Math.cos(a),py=36+(15+n)*Math.sin(a);
  const b=(Math.sin(sec*3+n*2)+1)/2;
  if(b<.58)continue;
  x.fillStyle="#ffe3a1";x.fillRect(Math.round(px),Math.round(py),2,2);
  if(b>.86){x.fillRect(Math.round(px)-2,Math.round(py)+1,6,1);x.fillRect(Math.round(px)+1,Math.round(py)-2,1,6)}
 }
 chest(x,23,15+Math.sin(sec*2.2)*1.3,51);
 x.fillStyle=t.colors[1];x.fillRect(2,67,92,2);


}
let cardLast=0;
function animateCard(t){
 if(t-cardLast>=33){drawCard(t);cardLast=t}
 requestAnimationFrame(animateCard);
}
requestAnimationFrame(animateCard);

// Inventory data is migrated from the original crate save.
let inventory={counts:{"-1":1},equipped:-1,freeUsed:false};
try{
 const saved=JSON.parse(localStorage.getItem("toolInventory"));
 if(saved&&saved.counts){inventory=saved}
 else{
  for(const i of kutu.s)inventory.counts[i]=(inventory.counts[i]||0)+1;
  inventory.freeUsed=!!(kutu.s.length||kutu.h);
  let best=.8;
  for(const i of kutu.s){const speed=nadir[liste[i][1]][2];if(speed<best){best=speed;inventory.equipped=i}}
 }
}catch(e){}
function saveInventory(){
 try{localStorage.setItem("toolInventory",JSON.stringify(inventory))}catch(e){}
 try{window.online?.save?.()}catch(e){}
}
function toolInfo(i){
 if(i===-1)return {name:"Spoon",rarity:0,speed:.8,image:aletler[0][3],shape:[[0,0]],blocks:1,special:""};
 const item=liste[i],r=rarityOf(i),sp=specials[i];
 return {name:item[0]+" Pickaxe",rarity:r,speed:r===5 ? .09 : nadir[item[1]][2],image:resim[i],shape:sp?sp.shape:[[0,0]],blocks:sp?sp.shape.length:1,special:sp?sp.label:""};
}
const alet=()=>{const t=toolInfo(inventory.equipped);return [t.name,0,t.speed,t.image,t.shape]};
let selected=inventory.equipped,filter="All",reward=null,rollTimer=0,rolling=false;
function artFor(i,cls=""){
 const t=toolInfo(i),pic=t.image;
 const src=pic instanceof HTMLImageElement?pic.src:pic.toDataURL();
 return `<img class="toolPic ${cls}" src="${src}" alt="">`;
}
function updatePrice(){
 const free=!inventory.freeUsed;
 el("cost").textContent=free?"FREE":String(tiers[0].cost);
 el("priceIcon").hidden=free;
}
function pickTool(){
 let n=Math.random()*tierTotal(),i=0;
 while(i<tiers[0].weights.length-1&&n>=tiers[0].weights[i])n-=tiers[0].weights[i++];
 return i;
}
function reelTile(i){
 const t=toolInfo(i),color=rarities[t.rarity];
 return `<div class="reelTile" style="--rarity:${color}">${artFor(i)}<small>${rarityNames[t.rarity]}</small></div>`;
}
function showReward(i){
 const t=toolInfo(i);
 el("sonuc").innerHTML=`<div class="rewardArt" style="--rarity:${rarities[t.rarity]}">${artFor(i)}<div><small>${rarityNames[t.rarity]}</small><strong>${t.name}</strong></div></div><button id="equipReward">Equip</button>`;
 el("equipReward").onclick=()=>{inventory.equipped=i;saveInventory();el("equipReward").textContent="Equipped";el("equipReward").disabled=true;renderInventory()};
 if(inventory.equipped===i){el("equipReward").textContent="Equipped";el("equipReward").disabled=true}
}
// İyi bir kazma çıkarsa sohbete duyur (Legendary / Mythical).
function announceRoll(i){
 const t=toolInfo(i);
 if(!t||t.rarity<4)return;
 const nm=(window.online&&window.online.username)||"You";
 const text="rolled a "+rarityNames[t.rarity]+" "+t.name+"!";
 if(window.online&&typeof window.online.sendChat==="function")window.online.sendChat(text);
 if(typeof window.addChatMessage==="function")window.addChatMessage({name:nm,text});
 if(typeof window.showChatBubble==="function")window.showChatBubble((window.online&&window.online.clientId)||"local",text);
}
function openCrate(){
 if(!el("inventoryPanel").hidden)return;
 const cost=inventory.freeUsed?tiers[0].cost:0;
 if(para()<cost){notify("Need "+cost+" grass to open",true);return;}
 for(const k in tus)tus[k]=0;fare.on=false;if(window.resetStick)window.resetStick();
 el("kutu").hidden=false;
 if(rolling)return;
 el("sonuc").textContent="";
 const sums=rarityWeights();
 el("oran").innerHTML=sums.map((v,i)=>{
  if(!v)return "";
  const p=v/tierTotal()*100;
  return `<div class="odd"><i style="background:${rarities[i]}"></i><span style="color:${rarities[i]}">${rarityNames[i].toUpperCase()}</span><b>${p<0.1?p.toFixed(2):p.toFixed(1)}%</b></div>`;
 }).join("");
 const i=pickTool();reward=i;
 if(cost===0)inventory.freeUsed=true;
 kutu.h+=cost;
 inventory.counts[i]=(inventory.counts[i]||0)+1;
 if(!kutu.s.includes(i))kutu.s.push(i);
 try{localStorage.setItem("kutu",JSON.stringify(kutu))}catch(e){}
 saveInventory();kaydet();updatePrice();rolling=true;
 const track=el("reelTrack"),view=el("reelView"),win=36;
 const items=Array.from({length:46},()=>pickTool());items[win]=i;
 track.style.transition="none";track.innerHTML=items.map(reelTile).join("");
 const center=()=>view.clientWidth/2;
 const pos=j=>track.children[j].offsetLeft+track.children[j].offsetWidth/2;
 track.style.transform="translateX("+(center()-pos(0))+"px)";
 void track.offsetWidth;
 el("sonuc").textContent="Opening...";
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  track.style.transition="transform 4.8s cubic-bezier(.12,.72,.12,1)";
  track.style.transform="translateX("+(center()-pos(win))+"px)";
 }));
 clearTimeout(rollTimer);
 rollTimer=setTimeout(()=>{
  rolling=false;track.children[win]?.classList.add("winner");showReward(i);announceRoll(i);
  if(el("kutu").hidden)notify(toolInfo(i).name);
 },5100);
}
function notify(name,raw=false){
 const toast=el("lootToast");toast.textContent=raw?name:"Received: "+name;toast.hidden=false;
 toast.classList.toggle("warn",raw);
 clearTimeout(notify.timer);notify.timer=setTimeout(()=>toast.hidden=true,3500);
}
el("crateCard").onclick=openCrate;
el("kapat").onclick=()=>{el("kutu").hidden=true};
function openInventory(){
 if(!el("kutu").hidden)return;
 for(const k in tus)tus[k]=0;fare.on=false;if(window.resetStick)window.resetStick();
 el("inventoryPanel").hidden=false;selected=inventory.equipped;renderInventory(true);
}
function renderInventory(animate=false){
 const ids=Object.keys(inventory.counts).map(Number).filter(i=>inventory.counts[i]>0);
 el("inventoryCount").textContent=ids.length;
 el("inventoryGrid").innerHTML=ids.map((i,idx)=>{
  const t=toolInfo(i);
  return `<button class="invTile ${animate?"fadeIn":""} ${i===selected?"selected":""}" data-id="${i}" style="--rarity:${rarities[t.rarity]};--i:${Math.min(idx,14)}">${artFor(i)}<small>×${inventory.counts[i]}</small></button>`;
 }).join("");
 for(const b of el("inventoryGrid").querySelectorAll("button")){
  b.onclick=()=>{if(performance.now()-lastInvDragEnd<250)return;selected=Number(b.dataset.id);renderInventory()};
  b.addEventListener("pointerdown",e=>{
   if(e.button!==0)return;
   const id=Number(b.dataset.id);if(id<0)return;
   invDrag={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false,tile:b};
  });
 }
 const t=toolInfo(selected),eq=toolInfo(inventory.equipped);
 el("equippedArt").innerHTML=artFor(inventory.equipped);
 el("playerPreview").src=man.src;
 el("equippedName").textContent=eq.name;
 el("itemDetail").innerHTML=`<div class="detailArt${selected===11?" rainbowArt":""}" style="--rarity:${rarities[t.rarity]}">${artFor(selected)}</div><h2>${t.name}</h2><div class="detailRarity" style="color:${rarities[t.rarity]}">${rarityNames[t.rarity]}</div>${t.special?`<div class="detailSpecial">✦ ${t.special}</div>`:""}<div class="statGrid"><div>Dig time<b>${t.speed.toFixed(2)} s</b></div><div>Reach<b>2.5</b></div><div>Area<b>${t.blocks} block${t.blocks>1?"s":""}</b></div><div>Owned<b>${inventory.counts[selected]||0}</b></div></div>`;
 el("equipItem").disabled=selected===inventory.equipped;
 el("equipItem").textContent=selected===inventory.equipped?"Equipped":"Equip";
 const dropBtn=el("dropItem");
 if(dropBtn){dropBtn.disabled=selected===-1||!(inventory.counts[selected]>0)}
}
el("inventoryButton").onclick=()=>{
 if(el("inventoryPanel").hidden)openInventory();else el("inventoryPanel").hidden=true;
};
el("closeInventory").onclick=()=>el("inventoryPanel").hidden=true;
el("equipItem").onclick=()=>{inventory.equipped=selected;saveInventory();renderInventory()};
// ---- Eşya bırakma: Drop butonu veya envanterden dışarı sürükle ----
let invDrag=null,dragGhost=null,lastInvDragEnd=0;
function dropToolIndex(i){
 if(!(i>=0)||!(inventory.counts[i]>0))return;
 inventory.counts[i]--;
 if(inventory.counts[i]<=0)delete inventory.counts[i];
 if(inventory.equipped===i&&!(inventory.counts[i]>0))inventory.equipped=-1;
 if(selected===i&&!(inventory.counts[i]>0))selected=inventory.equipped;
 saveInventory();
 if(window.spawnDrop&&!window.spawnDrop(i)){inventory.counts[i]=(inventory.counts[i]||0)+1;renderInventory();return}
 if(typeof window.addChatMessage==="function")window.addChatMessage({name:"Item",text:"Dropped: "+toolInfo(i).name});
 renderInventory();
}
function endDragGhost(){if(dragGhost){dragGhost.remove();dragGhost=null}}
el("dropItem").onclick=()=>{if(selected>=0)dropToolIndex(selected)};
addEventListener("pointermove",e=>{
 if(!invDrag||e.pointerId!==invDrag.pointer)return;
 const dx=e.clientX-invDrag.x,dy=e.clientY-invDrag.y;
 if(!invDrag.moved&&Math.hypot(dx,dy)>9){
  invDrag.moved=true;
  dragGhost=document.createElement("div");dragGhost.className="dragGhost";
  const img=invDrag.tile.querySelector("img.toolPic");
  if(img)dragGhost.appendChild(img.cloneNode());
  document.body.appendChild(dragGhost);
 }
 if(invDrag.moved&&dragGhost){
  dragGhost.style.left=e.clientX+"px";dragGhost.style.top=e.clientY+"px";
  e.preventDefault();
 }
});
function finishInvDrag(e){
 if(!invDrag||e.pointerId!==invDrag.pointer)return;
 const d=invDrag;invDrag=null;endDragGhost();
 if(!d.moved)return;
 lastInvDragEnd=performance.now();
 const r=el("inventoryPanel").getBoundingClientRect();
 const outside=e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
 if(outside){dropToolIndex(d.id);el("inventoryPanel").hidden=true}
}
addEventListener("pointerup",finishInvDrag);
addEventListener("pointercancel",e=>{if(invDrag&&e.pointerId===invDrag.pointer){invDrag=null;endDragGhost();lastInvDragEnd=performance.now()}});
addEventListener("keydown",e=>{
 const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;
 if(e.code==="Escape"){el("kutu").hidden=true;el("inventoryPanel").hidden=true}
 if(e.code==="KeyI"&&el("kutu").hidden){
  if(el("inventoryPanel").hidden)openInventory();else el("inventoryPanel").hidden=true;
 }
});
el("priceIcon").src=cim.src;updatePrice();
drawCard();aletler[2][3].addEventListener("load",drawCard);
if(demir.complete)boya();else demir.onload=boya;
