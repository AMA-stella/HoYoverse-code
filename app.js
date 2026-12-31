const GAMES = {
  genshin:{label:"原神",source:"https://gamewith.jp/genshin/article/show/231856",redeem:"https://genshin.hoyoverse.com/ja/gift?code="},
  zzz:{label:"ゼンゼロ",source:"https://gamewith.jp/zenless/452252",redeem:"https://zenless.hoyoverse.com/redemption?code="},
  hsr:{label:"スタレ",source:"https://gamewith.jp/houkaistarrail/article/show/396232",redeem:"https://hsr.hoyoverse.com/gift?code="}
};
const $=s=>document.querySelector(s);
const today=()=>new Date().toISOString();
let data={codes:[],updatedAt:null};
let game="genshin",view="active",prefs={};
const key="hoyo-code-manager-v1", prefKey="hoyo-code-manager-prefs";
const read=()=>{try{data=JSON.parse(localStorage.getItem(key))||data}catch{};try{prefs=JSON.parse(localStorage.getItem(prefKey))||{}}catch{}};
const save=()=>localStorage.setItem(key,JSON.stringify(data));
const savePrefs=()=>localStorage.setItem(prefKey,JSON.stringify(prefs));
const isExpired=c=>c.expiry && new Date(c.expiry).getTime()<Date.now();
const isNew=c=>c.discoveredAt && Date.now()-new Date(c.discoveredAt).getTime()<7*864e5;
function safeText(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function setGame(g){game=g;document.querySelectorAll(".game-tab").forEach(b=>b.classList.toggle("active",b.dataset.game===g));$("#sourceLink").href=GAMES[g].source;applyBackground();render();}
function rewardCategory(name){
 const n=String(name||"");
 if(["原石","ポリクローム","星玉"].includes(n)||/ガチャ石|召喚通貨/.test(n))return "ガチャ石";
 if(["モラ","ディニー","信用ポイント"].includes(n)||/通貨|コイン|クレジット/.test(n))return "お金";
 if(/経験|魔鉱|調査員|エネルギーモジュール|漫遊指南|精製エーテル|強化|育成|突破|素材/.test(n)||n==="燃料")return "強化素材";
 return "その他";
}
function getGameCodes(){return data.codes.filter(c=>c.game===game);}
function render(){
 const all=getGameCodes(),active=all.filter(c=>!c.claimed&&!isExpired(c)),claimed=all.filter(c=>c.claimed),expired=all.filter(isExpired);
 $("#unclaimedCount").textContent=active.length;$("#claimedCount").textContent=claimed.length;$("#newCount").textContent=active.filter(isNew).length;
 renderTotals(active);renderCards();
 $("#statusLine").textContent=data.updatedAt?`最終更新：${new Date(data.updatedAt).toLocaleString("ja-JP")} ／ ${all.length}件`:"データ未更新。更新ボタンで最新データを取得できます。";
}
function renderTotals(codes){
 const groups={"ガチャ石":{},"お金":{},"強化素材":{},"その他":{}};
 codes.forEach(c=>(c.rewards||[]).forEach(r=>{
  if(!r.name||!(Number(r.quantity)>0))return;
  const group=rewardCategory(r.name);groups[group][r.name]=(groups[group][r.name]||0)+Number(r.quantity);
 }));
 const root=$("#totals");root.innerHTML="";
 Object.entries(groups).forEach(([group,items])=>{
  if(!Object.keys(items).length)return;
  const section=document.createElement("div");section.className="total-group";
  const heading=document.createElement("strong");heading.className="total-group-title";heading.textContent=group;section.append(heading);
  const values=document.createElement("div");values.className="total-group-values";
  Object.entries(items).forEach(([name,n])=>{const item=document.createElement("span");item.className="total-item";item.textContent=`${name} ×${n.toLocaleString("ja-JP")}`;values.append(item)});
  section.append(values);root.append(section);
 });
 if(!root.children.length)root.innerHTML='<span class="small-muted">集計できる報酬がありません</span>';
}
function renderCards(){
 const q=$("#searchInput").value.trim().toLowerCase(),sort=$("#sortSelect").value;
 let list=getGameCodes().filter(c=>{
   const exp=isExpired(c);
   if(view==="active"&&(c.claimed||exp))return false;
   if(view==="claimed"&&!c.claimed)return false;
   if(view==="expired"&&!exp)return false;
   const hay=[c.code,...(c.rewards||[]).map(r=>r.name)].join(" ").toLowerCase();
   return !q||hay.includes(q);
 });
 list.sort((a,b)=>sort==="expiry"?(new Date(a.expiry||"2999-01-01")-new Date(b.expiry||"2999-01-01")):sort==="reward"?((b.rewards||[]).length-(a.rewards||[]).length):sort==="code"?a.code.localeCompare(b.code):new Date(b.discoveredAt||b.addedAt||0)-new Date(a.discoveredAt||a.addedAt||0));
 const root=$("#codeList");root.innerHTML="";
 if(!list.length){root.innerHTML='<div class="panel small-muted">該当するコードはありません。</div>';return}
 list.forEach(c=>{
  const node=$("#codeTemplate").content.firstElementChild.cloneNode(true);node.classList.toggle("claimed",!!c.claimed);
  node.querySelector(".code-title").textContent=c.code;
  const badges=node.querySelector(".badges");
  if(isNew(c)&&!c.claimed)badges.innerHTML+='<span class="badge new">NEW</span>';
  if(c.claimed)badges.innerHTML+='<span class="badge">交換済み</span>';
  if(isExpired(c))badges.innerHTML+='<span class="badge expired">期限切れ</span>';
  const rewards=node.querySelector(".reward-list");
  (c.rewards||[]).forEach(r=>{const item=document.createElement("div");item.className="reward-item";item.innerHTML=`<span>${safeText(r.name)}</span><span class="qty">×${Number(r.quantity)||"?"}</span>`;rewards.append(item)});
  if(!(c.rewards||[]).length)rewards.innerHTML='<span class="small-muted">報酬情報なし</span>';
  const expiry=c.expiry?`期限：${new Date(c.expiry).toLocaleString("ja-JP")}`:"期限：不明";
  node.querySelector(".card-meta").textContent=expiry+(c.sourceName?` · 取得元：${c.sourceName}`:"");
  const redeem=node.querySelector(".redeem-btn");redeem.addEventListener("click",()=>{window.open(GAMES[c.game].redeem+encodeURIComponent(c.code),"_blank","noopener");if(!c.claimed){c.claimed=true;c.claimedAt=today();save();render();}});
  const claim=node.querySelector(".claim-btn");claim.textContent=c.claimed?"未交換に戻す":"交換済みにする";claim.addEventListener("click",()=>{c.claimed=!c.claimed;c.claimedAt=c.claimed?today():null;save();render()});
  const source=node.querySelector(".card-source");if(c.sourceUrl)source.innerHTML=`<a href="${safeText(c.sourceUrl)}" target="_blank" rel="noopener">情報元を確認 ↗</a>`;
  root.append(node);
 });
}
async function refresh(){
 const btn=$("#refreshBtn");btn.disabled=true;btn.textContent="取得中…";
 try{
  const r=await fetch("data/codes.json?ts="+Date.now(),{cache:"no-store"});
  if(!r.ok)throw new Error("データ取得に失敗しました");
  const incoming=await r.json();let added=0;
  (incoming.codes||[]).forEach(n=>{
    const id=`${n.game}:${n.code.toUpperCase()}`;const old=data.codes.find(c=>c.id===id);
    if(!old){data.codes.push({...n,id,claimed:false,discoveredAt:today()});added++}
    else{old.rewards=n.rewards?.length?n.rewards:old.rewards;old.expiry=n.expiry||old.expiry;old.sourceUrl=n.sourceUrl||old.sourceUrl;old.sourceName=n.sourceName||old.sourceName}
  });
  data.updatedAt=incoming.updatedAt||today();save();render();
  $("#statusLine").textContent=`更新完了：${added}件の新着コードを追加`;
  if(added&&"Notification"in window&&Notification.permission==="granted")new Notification("HoYo Code Manager",{body:`${added}件の新着コードを追加しました`});
 }catch(e){$("#statusLine").textContent="更新できませんでした。GitHub Actionsの取得データを確認してください。";console.error(e)}
 finally{btn.disabled=false;btn.textContent="↻ 更新"}
}
function addManual(c){const id=`${c.game}:${c.code.toUpperCase()}`;if(data.codes.some(x=>x.id===id))return alert("このコードは登録済みです");data.codes.push({...c,id,sourceName:"手動追加",addedAt:today(),discoveredAt:today(),claimed:false});save();render()}
function applyBackground(){
 const p=prefs[game]||{};const bg=$("#backdrop");bg.style.backgroundColor=p.color||"#11131b";bg.style.backgroundImage=p.image?`url("${p.image}")`:"none";bg.style.backgroundPosition=`${p.posX??50}% ${p.posY??50}%`;bg.style.transform=`scale(${(Number(p.zoom)||103)/100})`;document.documentElement.style.setProperty("--bg-blur",(p.blur||0)+"px");
 document.documentElement.style.setProperty("--panel-alpha",(p.alpha||94)/100);
 document.body.classList.toggle("light",p.dark===false);document.body.style.setProperty("--panel",`rgba(${p.dark===false?"255,255,255":"26,29,41"},${(p.alpha||94)/100})`);
 $("#darkToggle").checked=p.dark!==false;$("#backgroundColor").value=p.color||"#11131b";$("#overlayRange").value=p.alpha||94;$("#blurRange").value=p.blur||0;$("#cropZoom").value=p.zoom||103;$("#cropX").value=p.posX??50;$("#cropY").value=p.posY??50;$("#cropZoomValue").textContent=(p.zoom||103)+"%";$("#cropXValue").textContent=(p.posX??50)+"%";$("#cropYValue").textContent=(p.posY??50)+"%";
}
function updatePref(k,v){prefs[game]={...(prefs[game]||{}),[k]:v};savePrefs();applyBackground()}
function exportBackup(){const blob=new Blob([JSON.stringify({data,prefs},null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="hoyo-code-manager-backup.json";a.click();URL.revokeObjectURL(a.href)}
function importBackup(file){const reader=new FileReader();reader.onload=()=>{try{const obj=JSON.parse(reader.result);if(obj.data?.codes){data=obj.data;prefs=obj.prefs||prefs;save();savePrefs();applyBackground();render();alert("バックアップを復元しました")}else throw 0}catch{alert("バックアップファイルを読み込めませんでした")}};reader.readAsText(file)}
function openAdd(){ $("#formGame").value=game;$("#formCode").value="";$("#formRewards").value="";$("#formExpiry").value="";$("#formSource").value="";$("#codeDialog").showModal() }
function parseRewards(text){return text.split(/\n/).map(line=>{const m=line.trim().match(/^(.+?)\s*[x×]\s*([\d,]+)$/i);return m?{name:m[1].trim(),quantity:Number(m[2].replace(/,/g,""))}:null}).filter(Boolean)}
function init(){
 read();$("#gameTabs").addEventListener("click",e=>{const b=e.target.closest("[data-game]");if(b)setGame(b.dataset.game)});
 $("#viewTabs").addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(!b)return;view=b.dataset.view;document.querySelectorAll(".view-tab").forEach(x=>x.classList.toggle("active",x===b));renderCards()});
 $("#refreshBtn").onclick=refresh;$("#searchInput").oninput=renderCards;$("#sortSelect").onchange=renderCards;
 $("#bulkClaimBtn").onclick=()=>{const q=$("#searchInput").value.toLowerCase();const targets=getGameCodes().filter(c=>!c.claimed&&!isExpired(c)&&(!q||[c.code,...(c.rewards||[]).map(r=>r.name)].join(" ").toLowerCase().includes(q)));if(!targets.length)return alert("交換済みに変更できるコードはありません");if(!confirm(`表示中の未交換コード ${targets.length}件を、まとめて交換済みにしますか？`))return;targets.forEach(c=>{c.claimed=true;c.claimedAt=today()});save();render()};
 $("#addBtn").onclick=openAdd;$("#exportBtn").onclick=exportBackup;$("#importFile").onchange=e=>e.target.files[0]&&importBackup(e.target.files[0]);
 $("#settingsBtn").onclick=()=>$("#settingsDialog").showModal();
 $("#closeCodeDialog").onclick=()=>$("#codeDialog").close();
 $("#codeForm").onsubmit=e=>{e.preventDefault();const c=$("#formCode").value.trim().toUpperCase();if(!c)return;addManual({game:$("#formGame").value,code:c,rewards:parseRewards($("#formRewards").value),expiry:$("#formExpiry").value?new Date($("#formExpiry").value).toISOString():null,sourceUrl:$("#formSource").value||null});$("#codeDialog").close()};
 $("#darkToggle").onchange=e=>updatePref("dark",e.target.checked);$("#backgroundColor").oninput=e=>updatePref("color",e.target.value);$("#overlayRange").oninput=e=>updatePref("alpha",Number(e.target.value));$("#blurRange").oninput=e=>updatePref("blur",Number(e.target.value));$("#cropZoom").oninput=e=>{const v=Number(e.target.value);$("#cropZoomValue").textContent=v+"%";updatePref("zoom",v)};$("#cropX").oninput=e=>{const v=Number(e.target.value);$("#cropXValue").textContent=v+"%";updatePref("posX",v)};$("#cropY").oninput=e=>{const v=Number(e.target.value);$("#cropYValue").textContent=v+"%";updatePref("posY",v)};$("#resetCropBtn").onclick=()=>{updatePref("zoom",103);updatePref("posX",50);updatePref("posY",50)};
 $("#backgroundFile").onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>3*1024*1024)return alert("背景画像は3MB以下にしてください");const r=new FileReader();r.onload=()=>updatePref("image",r.result);r.readAsDataURL(f)};
 $("#resetBackgroundBtn").onclick=()=>{delete prefs[game];savePrefs();applyBackground()};
 $("#notifyBtn").onclick=async()=>{if(!("Notification"in window))return alert("このブラウザは通知に対応していません");const p=await Notification.requestPermission();alert(p==="granted"?"通知を許可しました":"通知は許可されませんでした")};
 setGame(game);refresh();
}
document.addEventListener("DOMContentLoaded",init);
