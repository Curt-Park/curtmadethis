// How a hand moves a crayon: lines that wobble, colouring in, rings. Strokes are lists of [x, y, pressure].
const TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t);
const roll=(a,b,c)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1274126177);h=Math.imul(h^h>>>13,1274126177);h=Math.imul(h^h>>>15,1911520717);return((h^h>>>16)>>>0)/4294967296};
// plan(): the same every time. slip(): different on every sheet, and wilder the harder the thing moves (boil).
const hand=(part,sheet,boil=1)=>{let i=0,j=0;return{boil,plan:(a,b)=>a+(b-a)*roll(++i,part,11),slip:(a,b)=>(a+b)/2+(b-a)*boil*(roll(++j,part*131+sheet,29)-.5)}};
// A smooth line through the points; pressure eases in and out where the crayon lands and lifts.
function smooth(p,press,{land=.45,lift=.3,step=2.4}={}){const out=[],at=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  for(let i=0;i<p.length-1;i++){const [a,b,c,d]=[p[Math.max(0,i-1)],p[i],p[i+1],p[Math.min(p.length-1,i+2)]],n=Math.max(2,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step));for(let k=0;k<n;k++){const t=k/n;out.push([at(a[0],b[0],c[0],d[0],t),at(a[1],b[1],c[1],d[1],t),(b[2]??1)+((c[2]??1)-(b[2]??1))*t])}}
  out.push([...p.at(-1).slice(0,2),p.at(-1)[2]??1]);const n=out.length;return out.map(([x,y,q],i)=>[x,y,press*q*Math.min(1,land+i/7,lift+(n-1-i)/8)])}
const span=(poly,to,v,R)=>{const [x,y]=to(-R,v),[X,Y]=to(R,v),dx=(X-x)/(2*R),dy=(Y-y)/(2*R);let lo=1e9,hi=-1e9;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[j],ex=poly[i][0]-a,ey=poly[i][1]-b,det=dx*ey-dy*ex;if(!det)continue;const t=(dx*(b-y)-dy*(a-x))/-det;if(t<0||t>1)continue;const u=((a+ex*t-x)*dx+(b+ey*t-y)*dy)-R;lo=Math.min(lo,u);hi=Math.max(hi,u)}return hi>lo?[lo,hi]:null};
// Colouring in: one long back-and-forth line that turns in loops and runs over the edge.
function fill(poly,angle,h,{gap=6,over=6,press=.6,bow=5}={}){
  const wild=Math.max(0,h.boil-1);angle+=h.slip(-.022,.022);over*=1+.28*wild;gap*=1+.07*wild;press*=1+.05*wild;
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2,R=Math.hypot(Math.max(...xs)-cx,Math.max(...ys)-cy)+4,ca=Math.cos(angle),sa=Math.sin(angle),to=(u,v)=>[cx+ca*u-sa*v,cy+sa*u+ca*v];
  const lines=[];let run=[],side=1,left=h.plan(12,26)|0;const flush=()=>{if(run.length>3)lines.push(smooth(run,press*h.plan(.86,1.12)*h.slip(.93,1.07)));run=[]};
  for(let v=-R;v<R;v+=gap*h.plan(.55,1.45)){const cut=span(poly,to,v,R),oa=h.plan(-over*.8,over)+h.slip(-2.5,2.5),ob=h.plan(-over*.8,over)+h.slip(-2.5,2.5),sag=h.plan(-bow,bow)*.5+bow*.5+h.slip(-1.2,1.2),dv=h.slip(-1.1,1.1),q=h.plan(.72,1.2);if(!cut)continue;const a=cut[0]-oa,b=cut[1]+ob;
    const s=side>0?[a,b]:[b,a],m=(a+b)/2;
    run.push([...to(s[0],v-gap*.18+dv),q*.85],[...to(m+(s[0]-m)*.55,v+dv+sag*.7),q],[...to(m+(s[1]-m)*.55,v+dv+sag*.7),q],[...to(s[1],v+gap*.18+dv),q*.85]);side=-side;if(--left<0){flush();left=h.plan(12,26)|0}}
  flush();return lines}
const ring=(r,turns,h,wob=.09,from=0,to=r)=>Array.from({length:Math.ceil(turns*11)+1},(_,i)=>{const a=from+i/11*TAU,q=r+(to-r)*i/(turns*11),k=q*(1+h.plan(-wob,wob))+h.slip(-.7,.7);return[Math.cos(a)*k,Math.sin(a)*k*(1+h.plan(-.03,.03))]});
const loose=(pts,h,plan=1.6,slip=1)=>pts.map(([x,y,q])=>[x+h.plan(-plan,plan)+h.slip(-slip,slip),y+h.plan(-plan,plan)+h.slip(-slip,slip),q]);

export { TAU, clamp, fill, hand, loose, ring, roll, smooth };
