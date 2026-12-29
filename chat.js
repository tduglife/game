// Sol alttaki sohbet: kullanıcı adı + mesaj, Enter ile gönderim.
(function(){
 const log=document.getElementById("chatLog"),form=document.getElementById("chatForm"),input=document.getElementById("chatInput");
 if(!log||!form||!input)return;
 const COLORS=["#ffd15a","#7fd4ff","#9df5b1","#ff9dd6","#ffb36b","#c7a6ff","#f7f7f7"];
 const colorFor=name=>{let h=0;for(let i=0;i<name.length;i++)h=(h*31+name.charCodeAt(i))>>>0;return COLORS[h%COLORS.length]};
 const messages=[];
 function render(){
  log.textContent="";
  for(const m of messages.slice(-8)){
   const line=document.createElement("div");line.className="chatLine";
   const b=document.createElement("b");b.textContent=m.name;b.style.color=colorFor(m.name);
   const span=document.createElement("span");span.textContent=": "+m.text;
   line.appendChild(b);line.appendChild(span);log.appendChild(line);
  }
  log.scrollTop=log.scrollHeight;
 }
 window.addChatMessage=function(msg){
  if(!msg||typeof msg.text!=="string")return;
  const text=msg.text.replace(/\s+/g," ").trim().slice(0,140);
  if(!text)return;
  const name=String(msg.name||"Player").slice(0,24);
  messages.push({name,text});
  if(messages.length>40)messages.shift();
  render();
 };
 function send(){
  const text=input.value.replace(/\s+/g," ").trim().slice(0,140);
  if(!text)return;
  const sys=t=>window.addChatMessage({name:"TP",text:t});
  // /tp <oyuncu> : karşı tarafa ışınlanma isteği gönder
  if(/^\/tp(\s+|$)/i.test(text)){
   input.value="";
   const target=text.replace(/^\/tp\s*/i,"").trim();
   if(!window.online||typeof window.online.sendTpRequest!=="function"||!window.online.enabled)sys("Bu komut için online bağlantı gerekli.");
   else sys(window.online.sendTpRequest(target).msg);
   input.blur();return;
  }
  // /tpaccept : gelen isteği kabul et (istek sahibi yanına ışınlanır)
  if(/^\/tpaccept$/i.test(text)){
   input.value="";
   if(!window.online||typeof window.online.acceptTp!=="function"||!window.online.enabled)sys("Bu komut için online bağlantı gerekli.");
   else sys(window.online.acceptTp().msg);
   input.blur();return;
  }
  input.value="";
  const name=(window.online&&window.online.username)||"You";
  if(window.online&&typeof window.online.sendChat==="function")window.online.sendChat(text);
  window.addChatMessage({name,text});
  const cid=(window.online&&window.online.clientId)||"local";
  if(window.showChatBubble)window.showChatBubble(cid,text);
  input.blur();
 }
 form.addEventListener("submit",e=>{e.preventDefault();send()});
 input.addEventListener("keydown",e=>{
  if(e.key==="Enter"){e.preventDefault();send()}
  e.stopPropagation();
 });
})();
