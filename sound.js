(function(root){
const KEY="fgcalc-sound-v1";
function kind(key,mode,next){
 if(key==="LEFT"||key==="RIGHT")return null;
 if(key==="BS"||key==="CLEAR")return "erase";
 if(key==="ENTER"&&(next.complete||(["UNIT","FX"].includes(mode)&&next.expr&&next.result!=="—")))return "confirm";
 return "tap";
}
function create(storage,AudioCtor=root.AudioContext||root.webkitAudioContext){
 let on=true,ctx=null,buffers={};
 try{on=storage.getItem(KEY)!=="off"}catch{}
 function enabled(){return on}
 function toggle(){on=!on;try{storage.setItem(KEY,on?"on":"off")}catch{}return on}
 // Unpitched, dry noise impulses; independent from the calculator's input flow.
 function build(type){
   const spec={tap:[.028,1250,.12],erase:[.04,1900,.10],confirm:[.055,650,.15]}[type];
   const [seconds,cutoff,volume]=spec,f=ctx.sampleRate,buf=ctx.createBuffer(1,Math.ceil(f*seconds),f),samples=buf.getChannelData(0);
   let low=0,seed=type==="tap"?123: type==="erase"?456:789;
   const alpha=1-Math.exp(-2*Math.PI*cutoff/f);
   for(let i=0;i<samples.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;const noise=seed/2147483648-1;low+=alpha*(noise-low);const t=i/f;const env=Math.min(1,t/.0015)*Math.exp(-t/(seconds/5));samples[i]=low*env*volume}
   return buf;
 }
 function play(type){
   if(!on||!type||!AudioCtor)return;
   try{
     if(!ctx)ctx=new AudioCtor();
     if(ctx.state==="suspended"||ctx.state==="interrupted")ctx.resume().catch(()=>{});
     if(!buffers[type])buffers[type]=build(type);
     const source=ctx.createBufferSource();source.buffer=buffers[type];source.connect(ctx.destination);source.start();
   }catch{} // Audio failure must never affect calculation or typing.
 }
 return {enabled,toggle,play};
}
const api={create,kind,KEY};if(typeof module!=="undefined")module.exports=api;else root.KeySound=api;
})(globalThis);
