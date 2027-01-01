(function(root){
const calc=typeof module!=="undefined"?require("./math.js"):root.Calc;
const empty=()=>({expr:"",pos:0,result:"0",detail:"",error:false,complete:false,editing:false,edited:false,side:0});
const dirty=s=>({...s,significant:false,appendReady:false,pristine:false,result:s.expr?"—":"0",detail:"",error:false,complete:false});
const listMode=m=>["AVE","SUM","HERON"].includes(m),converter=m=>["UNIT","FX"].includes(m);
function resultFor(expr,mode,significant=false){
 let a=calc[mode.toLowerCase()](expr);
 return {result:mode==="AVE"&&!significant?a.normal:a.result,detail:mode==="AVE"?"合計 "+a.sum+" ／ "+a.count+"個 ／ "+(significant?"有効"+a.digits+"桁":"通常"):mode==="SUM"?a.count+"個":"3辺",significant:mode==="AVE"&&significant,error:false,complete:true,editing:false,edited:false};
}
function convertLive(s,mode,rate,explicit=false){
 if(!s.expr)return {...s,result:"0",detail:"",error:false};
 try{return {...s,result:calc.convert(s.expr,mode,s.side,rate),detail:"",error:false}}
 catch(e){return {...s,result:"—",detail:explicit||calc.validExpression(s.expr)?e.message:"",error:false}}
}
function initial(mode,rate){return converter(mode)?convertLive({...empty(),expr:"1",pos:1,pristine:true},mode,rate):empty()}
// Mode changes retain the working calculations; converters are temporary references.
function enterMode(states,previous,next,rate){
 if(next!==previous&&converter(next))states[next]=initial(next,rate);
 return states[next];
}
function marker(s,mode){return s.complete&&!converter(mode)?"||":""}
function cursor(s,pos){
 if(s.pristine)return s;
 if(!Number.isFinite(pos))return s;
 return {...s,appendReady:false,editing:true,edited:false,pos:Math.max(0,Math.min(s.expr.length,Math.trunc(pos)))};
}
function hitTest(rects,x,y,length){
 if(!rects.length)return null;
 const distance=r=>Math.max(r.top-y,0,y-r.bottom);
 const closest=rects.reduce((a,b)=>distance(b)<distance(a)||distance(b)===distance(a)&&Math.abs(y-(b.top+b.bottom)/2)<Math.abs(y-(a.top+a.bottom)/2)?b:a);
 const row=rects.filter(r=>Math.abs((r.top+r.bottom)/2-(closest.top+closest.bottom)/2)<Math.max(1,(closest.bottom-closest.top)/3)).sort((a,b)=>a.left-b.left);
 for(const r of row){
   if(x<r.left)return Math.min(length,r.index);
   if(x<=r.right)return Math.min(length,r.index+(r.terminal?0:Number(x>=(r.left+r.right)/2)));
 }
 const last=row[row.length-1];return Math.min(length,last.index+(last.terminal?0:1));
}
// Clipboard input is atomic: reject malformed values without altering the expression.
function normalizePaste(text){
 const n=String(text??"").trim().normalize("NFKC").replace(/[−－]/g,"-");
 if(n.length>4096||!/^[-+]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/.test(n))return null;
 return n.replace(/,/g,"").replace(/-/g,"−");
}
function pasteNumber(s,text,mode,rate){
 const value=normalizePaste(text);if(value===null)return s;
 if(converter(mode)&&s.pristine)s={...s,expr:"",pos:0,pristine:false};
 if((mode==="AVE"||mode==="SUM")&&(s.appendReady||(s.complete&&!s.editing))&&s.pos===s.expr.length&&!s.expr.endsWith("|"))s={...s,expr:s.expr+"|",pos:s.pos+1};
 const out=dirty({...s,expr:s.expr.slice(0,s.pos)+value+s.expr.slice(s.pos),pos:s.pos+value.length,edited:!!s.editing});
 return converter(mode)?convertLive(out,mode,rate):out;
}
function copyValue(s,mode){
 if(!s||!s.expr||s.error||(!converter(mode)&&!s.complete)||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s.result))return null;
 return s.result;
}
function keyFromKeyboard(key){const map={"*":"×","-":"−","Enter":"ENTER","=":"ENTER","Backspace":"BS","Escape":"CLEAR","ArrowLeft":"LEFT","ArrowRight":"RIGHT","p":"π","P":"π","^":"²","r":"√","R":"√"};return map[key]||key}
function reduce(s,key,mode,rate){
 if(key==="CLEAR")return converter(mode)?initial(mode,rate):empty();
 if(key==="LEFT"||key==="RIGHT")return cursor(s,s.pos+(key==="LEFT"?-1:1));
 if(key==="BS"){
   if(s.pristine)return s;
   if(s.complete&&!converter(mode))return {...dirty(s),appendReady:(mode==="AVE"||mode==="SUM")&&s.pos===s.expr.length&&!s.editing};
   let out=s.pos?dirty({...s,expr:s.expr.slice(0,s.pos-1)+s.expr.slice(s.pos),pos:s.pos-1,edited:!!s.editing}):s;return converter(mode)?convertLive(out,mode,rate):out}
 if(key==="ENTER"){
   try{
     if(converter(mode))return convertLive(s,mode,rate,true);
     if(mode==="AVE"&&s.complete)return {...s,...resultFor(s.expr,mode,!s.significant)};
     if(mode==="CALC")return s.expr?{...s,result:calc.calculate(s.expr),detail:"",error:false,complete:true,editing:false,edited:false}:s;
     if(!s.expr)return s;
     // ENTER after editing a number resumes the list at the end, never splits that number.
     if(s.edited&&s.pos<s.expr.length)s={...s,pos:s.expr.length,editing:false,edited:false};
     if(s.pos===s.expr.length&&s.expr.endsWith("|")){
       const expr=s.expr.slice(0,-1);
       return {...s,expr,pos:expr.length,appendReady:false,...resultFor(expr,mode)};
     }
     if(s.pos===s.expr.length){let x=calc.list(s.expr);if(mode==="HERON"&&x.count>3)throw Error("3辺の長さを入力してください")}
     if(!s.pos||s.expr[s.pos-1]==="|"||s.expr[s.pos]==="|")throw Error("数値の間に区切りを入れてください");
     key="|";
   }catch(e){return {...s,result:e.message,detail:"",error:true,complete:false}}
 }
 if(!/^[0-9.()+−×/|π²√]$/.test(key))return s;
 if(listMode(mode)&&!/^[0-9.−+|]$/.test(key))return s;
 if(!listMode(mode)&&key==="|")return s;
 if(converter(mode)&&s.pristine)s={...s,expr:"",pos:0,pristine:false};
 // After removing a completed list marker, a new value is a new item,
 // unless the cursor was explicitly moved to edit the existing number.
 if((mode==="AVE"||mode==="SUM")&&(s.appendReady||(s.complete&&!s.editing))&&s.pos===s.expr.length&&key!=="|"&&!s.expr.endsWith("|")){
   s={...s,expr:s.expr+"|",pos:s.pos+1};
 }
 let out=dirty({...s,expr:s.expr.slice(0,s.pos)+key+s.expr.slice(s.pos),pos:s.pos+1,edited:!!s.editing&&key!=="|"});
 return converter(mode)?convertLive(out,mode,rate):out
}
function side(s,n){if(n===s.side)return s;return {...empty(),side:n}}
const api={empty,initial,reduce,side,converter,listMode,convertLive,keyFromKeyboard,enterMode,marker,cursor,hitTest,normalizePaste,pasteNumber,copyValue};if(typeof module!=="undefined")module.exports=api;else root.CalcState=api
})(globalThis);
