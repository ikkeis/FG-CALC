(function(root){
const URL="https://api.frankfurter.dev/v2/rate/usd/jpy",KEY="fgcalc-fx-v1";
const day=(date=new Date())=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
function valid(x){return x&&Number.isFinite(Number(x.rate))&&Number(x.rate)>0&&typeof x.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)}
function load(storage){try{let x=JSON.parse(storage.getItem(KEY));return valid(x)?x:null}catch{return null}}
function save(storage,x){try{storage.setItem(KEY,JSON.stringify(x))}catch{}return x}
async function latest(fetcher,storage,force=false,now=new Date()){
 let old=load(storage);if(!force&&old?.checked===day(now))return {record:old,status:old.manual?"manual":"cached"};
 try{let r=await fetcher(URL,{cache:"no-store",signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error("HTTP "+r.status);let x=await r.json();if(x.base!=="USD"||x.quote!=="JPY"||!valid(x))throw Error("Invalid rate");return {record:save(storage,{rate:String(x.rate),date:x.date,checked:day(now),manual:false}),status:"fresh"}}
 catch(e){return {record:old,status:old?"offline":"unavailable"}}
}
function manual(storage,rate,now=new Date()){if(!/^\d+(?:\.\d+)?$/.test(rate)||!Number.isFinite(Number(rate))||Number(rate)<=0)throw Error("正のレートを入力してください");return save(storage,{rate,date:day(now),checked:day(now),manual:true})}
const api={latest,load,manual,URL};if(typeof module!=="undefined")module.exports=api;else root.FX=api
})(globalThis);
