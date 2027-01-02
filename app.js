const $=id=>document.getElementById(id);
const modes=["CALC","AVE","SUM","HERON","UNIT","FX"];
let storage;try{storage=localStorage}catch{storage={getItem:()=>null,setItem:()=>{throw Error("storage unavailable")}}}
const sound=KeySound.create(storage);
function showSound(){const b=$("soundToggle");b.setAttribute("aria-pressed",String(sound.enabled()));b.setAttribute("aria-label",sound.enabled()?"操作音 ON（押すとOFF）":"操作音 OFF（押すとON）");b.title=sound.enabled()?"操作音 ON":"操作音 OFF";b.classList.toggle("muted",!sound.enabled())}
$("soundToggle").onclick=()=>{sound.toggle();showSound()};showSound();
let record=FX.load(storage),fxStatus=record?"cached":"unavailable",fetching=false;
const restored=CalcState.loadWork(storage,record?.rate),states=restored.states;
let mode=restored.mode;
let lastSaved=null;
function saveWork(){
 const value=JSON.stringify({mode,states});if(value===lastSaved)return true;
 const ok=CalcState.saveWork(storage,mode,states);if(ok)lastSaved=value;return ok
}
window.fgSaveWork=saveWork;
const chars=$("chars"),editor=$("editor"),result=$("result"),current=()=>states[mode],rate=()=>record?.rate;
const ops=["(",")","/","×","−","+"],digits=["7","8","9","4","5","6","1","2","3",".","0","BS"],funcs=["π","²","√"];
function make(key,parent){let b=document.createElement("button");b.type="button";b.dataset.key=key;b.textContent=key==="BS"?"◁ BS":key;b.className=parent==="operators"?"operator":key==="BS"?"backspace":"";if(key==="BS")b.setAttribute("aria-label","◁ BS 1文字削除");$(parent).append(b)}
ops.forEach(k=>make(k,"operators"));digits.forEach(k=>make(k,"numbers"));
for(let m of modes){let b=document.createElement("button");b.type="button";b.textContent=m;b.dataset.mode=m;b.setAttribute("aria-pressed","false");b.onclick=()=>switchMode(m);$("modes").append(b)}
function shrink(el,start=39){el.style.fontSize=start+"px";let size=start;while(el.scrollHeight>size*1.35&&size>14){size--;el.style.fontSize=size+"px"}}
function showResult(){let s=current();$("answerLabel").textContent=({AVE:"AVERAGE",SUM:"SUM",HERON:"AREA"})[mode]||"ANSWER";$("detail").textContent=s.detail;result.textContent=s.result;result.setAttribute("aria-label", "計算結果 "+s.result+"（コピー）");result.classList.toggle("error",s.error);result.classList.toggle("significant",mode==="AVE"&&s.complete&&s.significant);$("detail").classList.toggle("significant",mode==="AVE"&&s.complete&&s.significant);result.style.fontSize="";if(!s.error)shrink(result,window.innerHeight<=650?31:39)}
// Presentation never decides whether an entered character is accepted.
const main=document.querySelector("main");
function fit(){
 const conv=CalcState.converter(mode);
 $("displayNotice").hidden=true;
 chars.style.fontSize=(conv?30:36)+"px";
 let size=conv?30:36;
 while(chars.scrollHeight>editor.clientHeight+1&&size>10){size--;chars.style.fontSize=size+"px"}
 const clipped=chars.scrollHeight>editor.clientHeight+1;
 $("displayNotice").hidden=!clipped;
 $("displayNotice").textContent=clipped?"表示範囲を超えています（入力・計算は保持）":"";
}
function renderChars(s){
 const frag=document.createDocumentFragment();
 const list=CalcState.listMode(mode);
 let group=null;
 for(let i=0;i<=s.expr.length;i++){
   if(list&&(!group||s.expr[i-1]==="|")){
     group=document.createElement("span");group.className="value-group";frag.append(group);
   }
   const span=document.createElement("span");
   span.className="char"+(i===s.pos&&!s.pristine&&!(s.complete&&i===s.expr.length)?" cursor":"")+(i===s.expr.length?" end":"")+(s.expr[i]==="|"?" separator":"");
   span.textContent=s.expr[i]||"";span.dataset.index=i;
   if(i===s.expr.length&&CalcState.marker(s,mode)){
     span.classList.add("confirmed");span.classList.remove("end");
     span.textContent=CalcState.marker(s,mode);span.setAttribute("aria-label","計算確定");
   }
   (list?group:frag).append(span);
 }
 chars.replaceChildren(frag);
}
function render(){
 let s=current(),conv=CalcState.converter(mode);
 $("convert").classList.toggle("pristine",conv&&!!s.pristine);
 if(conv){let u=mode==="UNIT"?["inch","cm"]:["USD $","JPY ¥"];for(let i=0;i<2;i++){let pane=$("side"+i),val=$("value"+i);$("unit"+i).textContent=u[i];pane.classList.toggle("active",s.side===i);pane.setAttribute("aria-label",u[i]+"を入力");val.hidden=s.side===i;if(s.side===i){if(editor.parentNode!==pane)pane.append(editor)}else{val.textContent=s.result;shrink(val,30);val.style.maxHeight="";const avail=pane.clientHeight-$("unit"+i).offsetHeight-16;let sz=parseInt(val.style.fontSize);while(val.scrollHeight>Math.max(16,avail)&&sz>10){val.style.fontSize=--sz+"px"}}}$("conversionNote").hidden=mode!=="UNIT";$("conversionNote").textContent=s.detail||"1 inch = 2.54 cm";if(mode==="FX")renderRate();}
 else {if(editor.parentNode!==$("editorHome"))$("editorHome").append(editor);showResult()}
 renderChars(s);
 $("hint").hidden=!!s.expr;editor.setAttribute("aria-label",(conv?"変換元 ":CalcState.listMode(mode)?"数値入力 ":"演算式 ")+s.expr+(CalcState.marker(s,mode)?" ||（計算確定）":""));if(CalcState.listMode(mode))for(const b of $("operators").children)if(["+","−"].includes(b.dataset.key))b.disabled=CalcState.reduce(s,b.dataset.key,mode,rate())===s;
 saveWork();return fit()
}
function input(key,fromArrow=false){
 if(!fromArrow)stopArrow();
 closePasteInline();
 const old=current(),next=CalcState.reduce(old,key,mode,rate());
 if(next===old)return;
 states[mode]=next;render();
 sound.play(KeySound.kind(key,mode,next));
}
function renderRate(){
 const full=record?("1 USD = "+record.rate+" JPY · "+record.date+(record.manual?"（手入力）":fxStatus==="offline"?"（保存レート）":"")):"レート未取得";
 const short=record?(record.rate+"円/USD · "+record.date.slice(5).replace("-","/")+(record.manual?" 手":fxStatus==="offline"?" 保存":"")):"レート未取得";
 const detail=states.FX.detail;
 const text=fetching?"取得中…":detail&&record?detail:short;
 $("rateText").textContent=text;$("rateText").title=full+(detail?" / "+detail:"");
 $("rateFull").textContent=full+(detail?" ／ "+detail:"");
 $("refreshRate").disabled=fetching;$("manualRate").disabled=fetching;
}
async function refresh(force=false){if(fetching)return;fetching=true;renderRate();let x=await FX.latest(fetch.bind(window),storage,force);record=x.record||record;fxStatus=x.status;fetching=false;states.FX=CalcState.convertLive(states.FX,"FX",rate());renderRate();if(mode==="FX")render()}
function switchMode(next){stopArrow();cancelEditorGesture();closePasteInline();lastTap=null;CalcState.enterMode(states,mode,next,rate());mode=next;let conv=CalcState.converter(mode),list=CalcState.listMode(mode);for(let b of $("modes").children)b.setAttribute("aria-pressed",String(b.dataset.mode===mode));
 $("expressionLabel").textContent=({CALC:"EXPRESSION",AVE:"AVE MODE",SUM:"SUM MODE",HERON:"HERON · 3辺長",UNIT:"UNIT CONVERTER",FX:"CURRENCY CONVERTER"})[mode];
 $("convert").hidden=!conv;$("answer").hidden=conv;$("fxInfo").hidden=mode!=="FX";$("conversionNote").hidden=mode!=="UNIT";
 for(let b of $("operators").children)b.disabled=list&&(mode==="HERON"||!["−","+"].includes(b.dataset.key));
 for(let b of $("tools").querySelectorAll("[data-key]"))b.disabled=list;
 $("foot").replaceChildren();for(let t of list?["ENTER：区切り |",mode==="AVE"?"確定後ENTER：通常／有効桁":"連続ENTER：確定 ||"]:conv?["入力側をタッチ","◁ BS：1文字削除"]:["◁ BS：削除・確定解除","ENTER：確定 ||"]){let el=document.createElement("span");el.textContent=t;$("foot").append(el)}
 if(mode==="FX"){states.FX=CalcState.convertLive(states.FX,"FX",rate());renderRate();refresh()}render()
}
$("clear").onclick=()=>input("CLEAR");
// Activate at pointer release without moving the button or waiting for a synthetic
// touch click. Suppress that follow-up click only for pointer-handled activations;
// keyboard/assistive technology clicks remain supported.
function bindKeys(container){
 let pending=null,handled=null;
 container.addEventListener("pointerdown",e=>{
   const b=e.target.closest("button[data-key]");
   if(!b||b.disabled||!e.isPrimary||e.button!==0)return;
   pending={id:e.pointerId,button:b};handled=null;
   try{b.setPointerCapture(e.pointerId)}catch{}
 });
 container.addEventListener("pointercancel",e=>{if(pending?.id===e.pointerId)pending=null});
 container.addEventListener("pointerup",e=>{
   if(pending?.id!==e.pointerId)return;
   const b=pending.button;pending=null;
   const r=b.getBoundingClientRect();
   if(b.disabled||e.clientX<r.left-8||e.clientX>r.right+8||e.clientY<r.top-8||e.clientY>r.bottom+8)return;
   handled={button:b,time:performance.now()};
   input(b.dataset.key);
 });
 container.addEventListener("click",e=>{
   const b=e.target.closest("button[data-key]");
   if(!b||b.disabled)return;
   if(e.detail!==0&&handled?.button===b&&performance.now()-handled.time<1200){handled=null;return}
   input(b.dataset.key);
 });
}
bindKeys($("keypad"));bindKeys($("tools"));
function choose(n){stopArrow();cancelEditorGesture();closePasteInline();lastTap=null;if(!CalcState.converter(mode)||n===current().side)return;states[mode]=CalcState.side(current(),n);render()}
for(let i of [0,1]){$("side"+i).addEventListener("click",e=>{if(!editor.contains(e.target)&&performance.now()>editorHeldUntil)choose(i)});$("side"+i).addEventListener("keydown",e=>{if(e.target===$("side"+i)&&(e.key===" "||(e.key==="Enter"&&current().side!==i))){e.preventDefault();e.stopPropagation();choose(i)}})}
$("refreshRate").onclick=()=>refresh(true);
$("manualRate").onclick=()=>{$("rateInput").value=rate()||"";$("rateError").textContent="";$("rateDialog").showModal();$("rateInput").focus();$("rateInput").select()};
$("cancelRate").onclick=()=>$("rateDialog").close();
$("rateForm").onsubmit=e=>{e.preventDefault();try{record=FX.manual(storage,$("rateInput").value.trim());fxStatus="manual";states.FX=CalcState.convertLive(states.FX,"FX",rate());$("rateDialog").close();renderRate();render()}catch(e){$("rateError").textContent=e.message}};
$("rateDetails").onclick=()=>{renderRate();$("fxDetails").showModal()};
$("closeDetails").onclick=()=>$("fxDetails").close();
// Clipboard feedback is overlaid, not added to the keypad layout.
let toastTimer;function toast(text){const el=$("clipToast");el.textContent=text;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true},1400)}
function nativeCopy(value){
 const t=$("copyText");t.value=value;$("copyDialog").showModal();t.focus();t.select();
 try{if(document.execCommand("copy")){$("copyDialog").close();toast("COPIED");return}}catch{}
}
async function copyAnswer(){
 const value=CalcState.copyValue(current(),mode);if(value===null){toast("確定した数値がありません");return}
 stopArrow();
 try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(value);toast("COPIED")}catch{nativeCopy(value)}
}
result.addEventListener("click",copyAnswer);
result.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();copyAnswer()}});
$("closeCopy").onclick=()=>$("copyDialog").close();
// Direct read on the second tap; if iOS denies access, a native input
// appears in the editor itself. No custom modal or forced second dialog.
let pasteTarget=null,pasteSerial=0,lastTap=null;
const pasteNative=$("pasteNative"),pasteInline=$("pasteInline");
function closePasteInline(){
 pasteSerial++;pasteTarget=null;pasteInline.hidden=true;pasteNative.value="";
}
function insertNumber(text,snapshotMode=mode,snapshot=current()){
 if(mode!==snapshotMode||current()!==snapshot){toast("入力位置が変わりました");return false}
 const value=CalcState.normalizePaste(text);if(value===null){toast("数値をペーストしてください");return false}
 const next=CalcState.pasteNumber(snapshot,text,mode,rate());
 if(next===snapshot){toast("この位置には入力できません");return false}
 stopArrow();closePasteInline();states[mode]=next;render();toast("PASTED");return true
}
function showPasteInline(target){
 if(mode!==target.mode||current()!==target.state||target.serial!==pasteSerial)return;
 pasteTarget=target;pasteNative.value="";pasteInline.hidden=false;
 try{pasteNative.focus({preventScroll:true})}catch{pasteNative.focus()}
}
async function requestPaste(){
 const target={mode,state:current(),serial:++pasteSerial};
 // Call readText immediately within the activating pointer event.
 try{
   if(!navigator.clipboard?.readText)throw Error();
   const text=await navigator.clipboard.readText();
   if(target.serial!==pasteSerial||mode!==target.mode||current()!==target.state)return;
   if(CalcState.normalizePaste(text)!==null){insertNumber(text,target.mode,target.state);return}
   // An actual nonnumeric clipboard value is not a permissions failure.
   if(text){toast("数値をペーストしてください");return}
 }catch{}
 showPasteInline(target)
}
$("pasteDismiss").onclick=e=>{e.stopPropagation();closePasteInline();editor.focus({preventScroll:true})};
pasteNative.addEventListener("paste",e=>{
 const text=e.clipboardData?.getData("text/plain");if(!text||!pasteTarget)return;
 e.preventDefault();insertNumber(text,pasteTarget.mode,pasteTarget.state)
});
pasteNative.addEventListener("input",()=>{
 if(!pasteTarget||!pasteNative.value)return;
 const t=pasteTarget;if(!insertNumber(pasteNative.value,t.mode,t.state))pasteNative.value="";
});
pasteNative.addEventListener("click",e=>e.stopPropagation());
pasteNative.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();closePasteInline();editor.focus({preventScroll:true})}});
document.addEventListener("paste",e=>{
 if(e.target.matches("input,textarea,[contenteditable=true]")||document.querySelector("dialog[open]"))return;
 const text=e.clipboardData?.getData("text/plain");if(text===undefined)return;e.preventDefault();insertNumber(text)
});
// Resolve the cursor on the first completed tap. A nearby second tap pastes,
// without moving the selected cursor again. Long presses never paste.
let editorGesture=null,editorHeldUntil=0;
function cancelEditorGesture(){editorGesture=null}
function pickCursor(x,y){
 const rects=[...chars.querySelectorAll(".char")].map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,index:+el.dataset.index,terminal:el.classList.contains("end")||el.classList.contains("confirmed")}}).filter(r=>r.right>r.left&&r.bottom>r.top);
 const pos=CalcState.hitTest(rects,x,y,current().expr.length);
 if(pos!==null){states[mode]=CalcState.cursor(current(),pos);render()}
}
editor.addEventListener("pointerdown",e=>{
 if(pasteInline.contains(e.target)||!e.isPrimary||e.button!==0)return;e.preventDefault();stopArrow();
 editorGesture={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),mode};
 try{editor.setPointerCapture(e.pointerId)}catch{}
});
editor.addEventListener("pointermove",e=>{if(editorGesture?.id===e.pointerId&&Math.hypot(e.clientX-editorGesture.x,e.clientY-editorGesture.y)>12){cancelEditorGesture();lastTap=null}});
editor.addEventListener("pointerup",e=>{
 const g=editorGesture;if(!g||g.id!==e.pointerId)return;cancelEditorGesture();
 const now=performance.now();
 if(g.mode!==mode||Math.hypot(e.clientX-g.x,e.clientY-g.y)>12||now-g.time>=450){lastTap=null;return}
 if(lastTap&&lastTap.mode===mode&&lastTap.state===current()&&now-lastTap.time<=330&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<=24){
   lastTap=null;editorHeldUntil=now+700;requestPaste();return
 }
 closePasteInline();pickCursor(e.clientX,e.clientY);editor.focus({preventScroll:true});
 lastTap={time:now,x:e.clientX,y:e.clientY,mode,state:current()}
});
editor.addEventListener("contextmenu",e=>{if(!pasteInline.contains(e.target))e.preventDefault()});
for(const event of ["pointercancel","lostpointercapture"])editor.addEventListener(event,e=>{if(editorGesture?.id===e.pointerId){cancelEditorGesture();lastTap=null}});
// Keep native menus available only for genuine text fields.
document.addEventListener("contextmenu",e=>{if(!e.target.closest("input,textarea,[contenteditable=true]"))e.preventDefault()});
// One owner for arrow repeat. No shared orphan interval and no repeat after interruption.
let arrow=null,arrowClick=null;
function stopArrow(){if(!arrow)return;clearTimeout(arrow.timer);arrow=null}
function arrowStep(g){if(arrow!==g)return;const before=current().pos;input(g.key,true);if(current().pos===before)return;g.timer=setTimeout(()=>arrowStep(g),85)}
for(const [id,key] of [["left","LEFT"],["right","RIGHT"]]){
 const b=$(id);
 b.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button!==0)return;e.preventDefault();stopArrow();cancelEditorGesture();arrowClick=null;const g={id:e.pointerId,b,key,held:false,timer:null};arrow=g;try{b.setPointerCapture(e.pointerId)}catch{};g.timer=setTimeout(()=>{if(arrow!==g)return;g.held=true;arrowStep(g)},350)});
 b.addEventListener("pointerup",e=>{const g=arrow;if(!g||g.id!==e.pointerId||g.b!==b)return;stopArrow();arrowClick={b,time:performance.now()};if(!g.held)input(key,true)});
 for(const event of ["pointercancel","lostpointercapture","pointerleave"])b.addEventListener(event,e=>{if(arrow?.id===e.pointerId&&arrow.b===b&&(event!=="pointerleave"||!b.hasPointerCapture(e.pointerId)))stopArrow()});
 b.addEventListener("click",e=>{if(arrowClick?.b===b&&performance.now()-arrowClick.time<1000){arrowClick=null;return}if(e.detail===0)input(key,true)});
}
window.addEventListener("pointerup",e=>{if(arrow?.id===e.pointerId)stopArrow();if(editorGesture?.id===e.pointerId)cancelEditorGesture()});
window.addEventListener("pointercancel",()=>{stopArrow();cancelEditorGesture()});
for(const event of ["blur","pagehide"])window.addEventListener(event,()=>{stopArrow();cancelEditorGesture()});
document.addEventListener("visibilitychange",()=>{if(document.hidden){stopArrow();cancelEditorGesture()}});
// Conversion output long-press copies; ordinary tap continues to select the input side.
for(let i=0;i<2;i++){
 const val=$("value"+i);let g=null,suppress=false;
 val.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button!==0)return;g={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()};suppress=false;try{val.setPointerCapture(e.pointerId)}catch{}});
 val.addEventListener("pointerup",e=>{if(g?.id===e.pointerId&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<=12&&performance.now()-g.t>=450){suppress=true;copyAnswer()}g=null});
 val.addEventListener("pointercancel",()=>{g=null});val.addEventListener("contextmenu",e=>e.preventDefault());
 val.addEventListener("click",e=>{if(suppress){e.stopPropagation();suppress=false}});
}
document.addEventListener("keydown",e=>{if(e.target.matches("input,textarea")||document.querySelector("dialog[open]")||e.key==="Tab"||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;let k=CalcState.keyFromKeyboard(e.key);if([...ops,...funcs,...digits,"ENTER","CLEAR","LEFT","RIGHT"].includes(k)){e.preventDefault();input(k)}});
function resize(){const vv=window.visualViewport;const h=vv&&Math.abs(vv.scale-1)<.02?Math.min(vv.height,window.innerHeight):window.innerHeight;main.style.setProperty("--app-height",Math.round(h)+"px");render()}
window.addEventListener("resize",resize);window.visualViewport?.addEventListener("resize",()=>{if(!document.querySelector("dialog[open]"))resize()});window.addEventListener("focus",()=>{if(mode==="FX")refresh()});
window.addEventListener("pagehide",saveWork);
document.addEventListener("visibilitychange",()=>{if(document.hidden)saveWork()});
switchMode(mode);resize();window.fgReady=true;$("bootNotice").hidden=true;

function resumeLayout(){if(document.hidden||document.querySelector("dialog[open]"))return;requestAnimationFrame(()=>{resize();requestAnimationFrame(()=>resize())})}
window.addEventListener("pageshow",resumeLayout);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)resumeLayout()});

// FG CALC: same-origin version probe, atomic shell check, safe navigation.
// No service worker/cache deletion: old releases have no service worker.
(function(root){
 "use strict";
 const valid=v=>typeof v==="string"&&/^\d{1,4}(?:\.\d{1,4}){1,2}$/.test(v);
 function compare(a,b){
   if(!valid(a)||!valid(b))return null;
   const x=a.split(".").map(Number),y=b.split(".").map(Number);
   for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return Math.sign(d)}
   return 0;
 }
 function create(w,release,options={}){
   const doc=w.document,now=options.now||Date.now,delay=options.delay??2500,interval=options.interval??60000;
   const base=new URL("./",w.location.href);
   const marker=/<meta\s+name="fg-release"\s+content="(\d{1,4}(?:\.\d{1,4}){1,2})"\s*\/?\s*>/i;
   const abortAfter=options.abortAfter??7000;
   let checking=false,manualQueued=false,lastCheck=-Infinity,lastActivity=now(),pending=null,scheduled=null,navigating=false,sequence=0;
   const pointers=new Set();
   const notify=message=>{try{if(typeof w.fgUpdateNotice==="function")w.fgUpdateNotice(message);else{const el=doc.getElementById("clipToast");if(el){el.textContent=message;el.hidden=false;w.setTimeout(()=>{el.hidden=true},1800)}}}catch{}};
   const token=()=>String(now())+"-"+(++sequence);
   function url(path,params={}){const u=new URL(path,base);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);return u}
   async function read(target,kind){
     const ctl=new AbortController(),timer=w.setTimeout(()=>ctl.abort(),abortAfter);
     try{
       const response=await w.fetch(target.href,{cache:"no-store",credentials:"same-origin",signal:ctl.signal,redirect:"error"});
       if(!response.ok)throw Error("HTTP "+response.status);
       if(response.url&&new URL(response.url).origin!==base.origin)throw Error("origin");
       return await response[kind]();
     }finally{w.clearTimeout(timer)}
   }
   function save(manual){
     // Without a successful durable save, never interrupt a working calculator.
     if(typeof w.fgSaveWork!=="function")return manual&&w.fgReady!==true;
     if(w.fgReady!==true&&!manual)return false;
     try{return w.fgSaveWork()===true}catch{return false}
   }
   function busy(){
     return doc.hidden||pointers.size>0||!!doc.querySelector("dialog[open]")||
       doc.getElementById("pasteInline")?.hidden===false||now()-lastActivity<delay;
   }
   function schedule(){
     if(scheduled!==null)w.clearTimeout(scheduled);
     scheduled=w.setTimeout(()=>{scheduled=null;apply()},Math.max(500,delay));
   }
   function apply(){
     if(!pending||navigating)return false;
     if(doc.hidden||busy()){schedule();return false}
     if(!save(pending.manual)){if(pending.manual)notify("入力を保存できないため更新を中止");pending=null;return false}
     const request=pending;
     // Persist a guard per target release. Old intermediary HTML cannot cause a reload loop.
     try{
       const key="fgcalc-update-attempt",previous=JSON.parse(w.sessionStorage.getItem(key)||"null");
       if(!request.manual&&previous?.release===request.version&&now()-previous.at<300000){pending=null;return false}
       w.sessionStorage.setItem(key,JSON.stringify({release:request.version,at:now()}));
     }catch{
       // If session storage is blocked, the query guard still travels with the navigation.
       if(!request.manual&&new URL(w.location.href).searchParams.get("fgv")===request.version){pending=null;return false}
     }
     pending=null;navigating=true;
     try{w.location.replace(request.target.href);return true}catch{navigating=false;notify("更新できませんでした");return false}
   }
   async function check(manual=false){
     if(navigating)return false;
     if(checking){if(manual)manualQueued=true;return false;}
     if(!manual&&(doc.hidden||now()-lastCheck<interval))return false;
     if(w.navigator?.onLine===false){if(manual)notify("オフライン：現在の版を使用");return false}
     checking=true;lastCheck=now();
     if(manual&&pointers.size===0)lastActivity=now()-delay;
     try{
       const data=await read(url("version.json",{_:token()}),"json"),version=data?.version,cmp=compare(version,release);
       if(cmp===null||cmp<0||(!manual&&cmp===0))return false;
       const target=url("./",{fgv:version,_:token()});
       const source=await read(target,"text");
       if(source.match(marker)?.[1]!==version)throw Error("release mismatch");
       pending={version,target,manual};
       if(manual){apply()}else if(!apply())schedule();
       return true;
     }catch{if(manual)notify("更新を確認できませんでした");return false}
     finally{checking=false;if(manualQueued){manualQueued=false;if(!navigating)void check(true)}}
   }
   function touch(){lastActivity=now()}
   function start(){
     for(const k of ["keydown","input","click"])doc.addEventListener(k,touch,true);
     doc.addEventListener("pointerdown",e=>{pointers.add(e.pointerId);touch()},true);
     for(const k of ["pointerup","pointercancel","lostpointercapture"])doc.addEventListener(k,e=>{pointers.delete(e.pointerId);touch()},true);
     w.addEventListener("blur",()=>pointers.clear());
     w.addEventListener("pagehide",()=>{pointers.clear();if(scheduled!==null)w.clearTimeout(scheduled);scheduled=null});
     const resume=()=>{if(doc.hidden)return;if(pending)schedule();void check()};
     w.addEventListener("pageshow",e=>{if(e.persisted){navigating=false;lastCheck=-Infinity}resume()});w.addEventListener("focus",resume);w.addEventListener("online",()=>{lastCheck=-Infinity;resume()});
     doc.addEventListener("visibilitychange",resume);
     // Foreground-only background checks; never block initial rendering.
     w.setInterval(resume,300000);void check();
   }
   return {check,start,apply};
 }
 const api={compare,create};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FGUpdate=api;
})(globalThis);

if(!document.querySelector('meta[name="fg-release"]')){window.fgUpdater=FGUpdate.create(window,"0.14");window.fgUpdater.start()}
