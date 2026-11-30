"use strict";
const conf=JSON.parse(document.getElementById("config").textContent);
const engine=makeEngine(conf), {cards}=conf;
const $=id=>document.getElementById(id);
const key="criterion-progress-v1";
let records=Object.create(null), round=null, storageError=false;
try {
  const saved=JSON.parse(localStorage.getItem(key)||"{}");
  for(const card of cards){
    const v=saved?.[card.id];
    if(v && Number.isInteger(v.step) && v.step>=0 && v.step<=conf.steps.length &&
       Number.isFinite(v.due) && Number.isInteger(v.reviews) && v.reviews>0) records[card.id]=v;
  }
} catch { warnStorage(); }
function warnStorage(){
  storageError=true;
  $("storage-notice").hidden=false;
  $("storage-notice").textContent="Progress could not be read or saved. You can still practice in this tab.";
}
function persist(){
  try { localStorage.setItem(key,JSON.stringify(records)); if(storageError){storageError=false;$("storage-notice").hidden=true;} }
  catch {warnStorage();}
}
function activeMode(){return new FormData($("launcher")).get("mode");}
function update(){
  const now=Date.now(), values=Object.values(records);
  $("due").textContent=values.filter(v=>v.due<=now).length;
  $("fresh").textContent=cards.length-values.length;
  $("seen").textContent=values.length;
  const n=engine.queue(cards,records,now,$("group").value,activeMode()).length;
  $("hint").textContent=n ? n+" eligible "+(n===1?"card":"cards")+" in this selection." :
    "No eligible cards. Try another topic or mode.";
  $("start").disabled=!n;
}
function view(name){
  $("study-view").hidden=name!=="study";
  $("library-view").hidden=name!=="library";
  document.querySelectorAll("[data-view]").forEach(b=>b.dataset.view===name ? b.setAttribute("aria-current","page") : b.removeAttribute("aria-current"));
  if(name==="library") browse();
  else update();
  $("main").focus();
}
function begin(selected,mode) {
  round={cards:selected,mode,pos:0,shown:false,grades:[],missed:[]};
  $("setup").hidden=$("results").hidden=true;
  $("session").hidden=false;
  showCard();
}
function showCard(){
  const c=round.cards[round.pos];
  round.shown=false;
  $("round-meta").textContent="CARD "+(round.pos+1)+" OF "+round.cards.length;
  $("bar").max=round.cards.length; $("bar").value=round.pos;
  $("card-label").textContent=c.kind==="Case" ? "Fictional case" : c.topic+" · "+c.kind;
  $("cue").textContent=c.cue;
  $("recall").value="";
  $("recall").readOnly=false;
  $("feedback").hidden=true;
  $("reveal").hidden=false;
  $("cue").focus();
}
function formatDelay(ms){
  if(ms<conf.day)return Math.round(ms/conf.minute)+" min";
  const days=Math.round(ms/conf.day);return days+" "+(days===1?"day":"days");
}
function reveal(){
  if(!round || round.shown)return;
  round.shown=true;
  const c=round.cards[round.pos], now=Date.now(), before=records[c.id]||{};
  $("answer").textContent=c.answer;
  $("detail").textContent=c.detail;
  $("recall").readOnly=true;
  $("feedback").hidden=false;
  $("reveal").hidden=true;
  $("grades").replaceChildren();
  for(const [value,label,desc] of [["again","Again","Didn’t recall"],["hard","Hard","Partly right"],["good","Got it","Key points recalled"]]){
    const b=document.createElement("button"); b.type="button"; b.textContent=label;
    const small=document.createElement("small");
    small.textContent=round.mode==="review" ? formatDelay(engine.rate(before,value,now).due-now)+" · "+desc : desc;
    b.append(small); b.addEventListener("click",()=>grade(value)); $("grades").append(b);
  }
  $("answer").focus();
}
function grade(value){
  if(!round || !round.shown)return;
  round.shown=false;
  const c=round.cards[round.pos];
  if(round.mode==="review"){
    records[c.id]=engine.rate(records[c.id]||{},value,Date.now());
    persist();update();
  }
  round.grades.push(value);
  if(value!=="good")round.missed.push(c);
  round.pos++;
  if(round.pos>=round.cards.length)finish(false);else showCard();
}
function finish(early){
  $("session").hidden=true;$("results").hidden=false;
  $("result-title").textContent=early?"Round ended":"Round complete";
  const n=round.grades.length;
  $("result-copy").textContent=n+" of "+round.cards.length+" cards rated. "+(round.mode==="review" ? "Ratings set your next review times." : "Your review schedule is unchanged.");
  $("result-counts").replaceChildren();
  for(const [value,label] of [["good","Got it"],["hard","Hard"],["again","Again"]]){
    const item=document.createElement("div"), count=document.createElement("strong"), caption=document.createElement("span");
    count.textContent=round.grades.filter(g=>g===value).length;caption.textContent=label;item.append(count,caption);$("result-counts").append(item);
  }
  $("retry").hidden=!round.missed.length;$("result-title").focus();
}
function browse(){
  const q=$("search").value.trim().toLowerCase(), group=$("browse-group").value;
  const filtered=cards.filter(c=>(group==="All"||c.group===group)&&[c.topic,c.cue,c.kind].join(" ").toLowerCase().includes(q));
  $("matches").textContent=filtered.length+" "+(filtered.length===1?"card":"cards");
  $("browse-list").replaceChildren();
  for(const c of filtered){
    const f=document.createElement("details"), s=document.createElement("summary"), cue=document.createElement("p"), ans=document.createElement("p"), note=document.createElement("p");
    s.textContent=c.topic+" · "+c.kind;cue.textContent=c.cue;ans.textContent=c.answer;note.textContent=c.detail;note.className="muted";
    f.append(s,cue,ans,note);$("browse-list").append(f);
  }
}
for(const g of conf.groups){
  for(const id of ["group","browse-group"]){
    const o=document.createElement("option");o.value=o.textContent=g;$(id).append(o);
  }
}
for(const [label,url] of conf.sources){
  const li=document.createElement("li"), a=document.createElement("a");
  a.href=url;a.textContent=label;li.append(a);$("source-links").append(li);
}
$("launcher").addEventListener("change",update);
$("launcher").addEventListener("submit",e=>{
  e.preventDefault();
  const mode=activeMode(),now=Date.now(),q=engine.queue(cards,records,now,$("group").value,mode);
  const order=mode==="review" ? q.filter(c=>records[c.id]).concat(engine.mixed(q.filter(c=>!records[c.id]))) : engine.mixed(q);
  if(order.length)begin(order.slice(0,Number($("size").value)),mode);else update();
});
$("reveal").addEventListener("click",reveal);
$("end").addEventListener("click",()=>finish(true));
$("retry").addEventListener("click",()=>begin(engine.mixed(round.missed),"retry"));
$("home").addEventListener("click",()=>{round=null;$("results").hidden=true;$("setup").hidden=false;update();$("start").focus();});
$("search").addEventListener("input",browse);
$("browse-group").addEventListener("change",browse);
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>view(b.dataset.view)));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)update();});
window.setInterval(update,30_000);
update();
if ("serviceWorker" in navigator && ["https:","http:"].includes(location.protocol)) {
  navigator.serviceWorker.register("./sw.js").catch(()=>{});
}
