(function(root){
const abs=x=>x<0n?-x:x;
function gcd(a,b){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b]}return a||1n}
function rat(n,d=1n){if(!d)throw Error("0で割ることはできません");if(d<0n){n=-n;d=-d}let g=gcd(n,d);return {n:n/g,d:d/g}}
function op(a,b,k){if(k==="+")return rat(a.n*b.d+b.n*a.d,a.d*b.d);if(k==="-")return rat(a.n*b.d-b.n*a.d,a.d*b.d);if(k==="*")return rat(a.n*b.n,a.d*b.d);return rat(a.n*b.d,a.d*b.n)}
const normalize=s=>s.replace(/[＋]/g,"+").replace(/[−－]/g,"-").replace(/×/g,"*").replace(/÷/g,"/").replace(/\s/g,"");
const NUMBER=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
function decimal(s){s=normalize(s);if(!NUMBER.test(s))throw Error("数値を確認してください");let neg=s.startsWith("-");s=s.replace(/^[+-]/,"");let [a,b=""]=s.split(".");return rat(BigInt((a+b)||"0")*(neg?-1n:1n),10n**BigInt(b.length))}
const PI=decimal("3.14159265358979323846264338327950288419716939937510");
function isqrt(n){if(n<2n)return n;let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));for(;;){let y=(x+n/x)/2n;if(y>=x)return x;x=y}}
function sqrt(a){if(a.n<0n)throw Error("負の数の平方根は計算できません");let n=isqrt(a.n),d=isqrt(a.d);if(n*n===a.n&&d*d===a.d)return rat(n,d);let scale=10n**50n;return rat(isqrt(a.n*scale*scale/a.d),scale)}
function parse(raw){let s=normalize(raw),i=0;
 function primary(){if(s[i]==="("){i++;let a=sum();if(s[i++]!==")")throw Error("括弧を確認してください");return a}
 if(s[i]==="π"){i++;return PI}
 if(s[i]==="√"){i++;return sqrt(primary())}
 let m=s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);if(!m)throw Error("演算式を確認してください");i+=m[0].length;return decimal(m[0])}
 function power(){let a=primary();while(s[i]==="²"){i++;a=op(a,a,"*")}return a}
 function unary(){if(s[i]==="+"){i++;return unary()}if(s[i]==="-"){i++;let a=unary();return rat(-a.n,a.d)}return power()}
 // Adjacent completed atoms have the same precedence as explicit multiplication.
 // Numbers are consumed as a whole by primary(); a remaining digit can only
 // start a new atom after π, a closing parenthesis or a postfix square.
 function implicit(){return ["(","π","√"].includes(s[i]) || (i<s.length && /[0-9.]/.test(s[i]) && /[π)²]/.test(s[i-1]||""))}
 function product(){let a=unary();while(s[i]==="*"||s[i]==="/"||implicit()){let k=implicit()?"*":s[i++];a=op(a,unary(),k)}return a}
 function sum(){let a=product();while(s[i]==="+"||s[i]==="-"){let k=s[i++];a=op(a,product(),k)}return a}
 let a=sum();if(i!==s.length)throw Error("演算式を確認してください");return a
}
function render(a,max=1000){let n=abs(a.n),d=a.d,whole=n/d,rem=n%d,frac="";for(let i=0;rem&&i<max;i++){rem*=10n;frac+=String(rem/d);rem%=d}return (a.n<0n?"-":"")+whole+(frac?"."+frac:"")}
function round(a,places=3){let scale=10n**BigInt(places),n=abs(a.n)*scale,q=n/a.d;if((n%a.d)*2n>=a.d)q++;return render(rat(a.n<0n?-q:q,scale),places)}
function sig(s){return s.replace(/[^0-9]/g,"").replace(/^0+/,"").replace(/0+$/,"").length}
function list(raw){
 // Newlines may act as explicit delimiters, never as digit concatenation.
 // Whitespace surrounding a pipe is formatting only; internal spaces are invalid.
 let s=raw.replace(/[＋]/g,"+").replace(/[−－]/g,"-").trim().replace(/\s*\|\s*/g,"|").replace(/ *\r?\n[ \t]*/g,"|");
 let values=s.split("|").map(v=>v.trim());if(!s||values.some(v=>!NUMBER.test(v)))throw Error("区切りごとに数値を入力してください");let sum=values.reduce((a,v)=>op(a,decimal(v),"+"),rat(0n));return {values,sum,count:values.length}}
function ave(raw){let {values,sum,count}=list(raw),significant=Math.max(3,...values.map(sig));let a=op(sum,rat(BigInt(count)),"/");if(!a.n)return {result:"0",normal:"0",sum:render(sum),count,digits:significant};let n=abs(a.n),d=a.d,exp=n.toString().length-d.toString().length;
 if(exp>=0){if(n<d*10n**BigInt(exp))exp--}else if(n*10n**BigInt(-exp)<d)exp--;
 let places=significant-1-exp;let scale=10n**BigInt(Math.abs(places));let result;if(places>=0){let q=n*scale/d;let t=q.toString().padStart(places+1,"0");result=places?t.slice(0,-places)+"."+t.slice(-places):t}else result=String(n/(d*scale)*scale);
 return {result:(a.n<0n?"-":"")+result,normal:round(a,3),sum:render(sum),count,digits:significant}
}
function sum(raw){let x=list(raw);return {result:render(x.sum),count:x.count}}
function heron(raw){let x=list(raw);if(x.count!==3)throw Error("3辺の長さを入力してください");let v=x.values.map(decimal);if(v.some(a=>a.n<=0n))throw Error("辺の長さは正の数を入力してください");let s=op(x.sum,rat(2n),"/"),f=v.map(a=>op(s,a,"-"));if(f.some(a=>a.n<=0n))throw Error("三角形が成立しません");return {result:round(sqrt(f.reduce((a,b)=>op(a,b,"*"),s))),count:3}}
function convert(raw,mode,side,rate){let a=parse(raw);if(mode==="FX"&&!rate)throw Error("為替レートを取得・入力してください");let f=decimal(mode==="UNIT"?"2.54":String(rate));if(f.n<=0n)throw Error("レートは正の数を入力してください");return round(op(a,f,mode==="UNIT"?(side===0?"*":"/"):(side===0?"*":"/")),mode==="UNIT"?(side===0?4:3):2)}
const api={calculate:s=>round(parse(s)),ave,sum,heron,convert,list,validNumber:s=>NUMBER.test(normalize(s)),validExpression:s=>{try{parse(s);return true}catch{return false}}};if(typeof module!=="undefined")module.exports=api;else root.Calc=api
})(globalThis);
