// Usage: node scripts/covers/fly-cartpole.mjs [search]   (needs the fly-cartpole repo: FLY_CARTPOLE=path)
// A foam ball flies in and hits the pole; the fly circuit has to save it. Nothing else pushes: the kick is the collision itself.
import fs from 'node:fs';
const root=process.env.FLY_CARTPOLE??`${process.env.HOME}/Repositories/fly-cartpole`;
const {createReflex}=await import('data:text/javascript;base64,'+fs.readFileSync(`${root}/web/reflex.js`).toString('base64'));
const model=JSON.parse(fs.readFileSync(`${root}/web/data/flight.json`));
const SEED=3;
const G=9.8,M=1,m=.1,L=.5,DT=.001,LAG=.01,FPS=60;         // CartPole-v1: 1 kg cart, 0.1 kg pole, 1 m long
const BALL={mass:.009,r:.068,bounce:.6},PIVOT=268/430,HIT=.93; // hits the pole 93 cm above its hinge
const accel=([,v,a,w],F)=>{const s=Math.sin(a),c=Math.cos(a),t=(F+m*L*w*w*s)/(M+m),aa=(G*s-c*t)/(L*(4/3-m*c*c/(M+m)));return[v,t-m*L*aa*c/(M+m),w,aa]};
const add=(s,d,h)=>s.map((v,i)=>v+d[i]*h),rk4=(s,F)=>{const a=accel(s,F),b=accel(add(s,a,DT/2),F),c=accel(add(s,b,DT/2),F),d=accel(add(s,c,DT),F);return s.map((v,i)=>v+DT/6*(a[i]+2*b[i]+2*c[i]+d[i]))};
function collide([x,v,a,w],vb){ // impulse along the pole's normal, shared by ball, pole and cart
  const c=Math.cos(a),s=Math.sin(a),n=[c,-s],A=M+m,B=m*L*c,D=4/3*m*L*L,det=A*D-B*B,jx=n[0],ja=HIT;
  const ix=(D*jx-B*ja)/det,ia=(A*ja-B*jx)/det,rel=vb[0]*n[0]+vb[1]*n[1]-(v*n[0]+HIT*w),J=(1+BALL.bounce)*rel/(1/BALL.mass+jx*ix+ja*ia);
  return{s:[x,v+J*ix,a,w+J*ia],vb:[vb[0]-J/BALL.mass*n[0],vb[1]-J/BALL.mass*n[1]],J};
}
const motor=[-1,1].map(side=>model.role.flatMap((q,k)=>model.roles[q]==='wing_motor'&&model.side[k]===side?[k]:[]));
function run(hits,seconds){ // hits: [time, ball speed (signed), ball climb]
  const fly=createReflex(model);let s=[0,0,.02,0],F=0,cmd=0;const out=[],after=[],wings=[];let lr=0;
  for(let ms=0;ms<seconds*1000;ms++){
    for(const h of hits)if(ms===Math.round(h[0]*1000)){const p=[s[0]+HIT*Math.sin(s[2]),PIVOT+HIT*Math.cos(s[2])],side=Math.sign(h[1]),r=collide(s,[h[1],h[2]]);s=r.s;after.push({t:h[0],at:[p[0]-side*(BALL.r+.045),p[1]],in:[h[1],h[2]],out:r.vb,J:r.J})}
    if(ms%20===0){const a=fly.act(s,model.gains_tuned);cmd=a.action?10:-10;const [l,q]=motor.map(ids=>ids.reduce((t,k)=>t+Math.max(0,a.activity[k]),0)/ids.length);lr=q-l}wings.push(lr);
    F+=(cmd-F)*DT/LAG;s=rk4(s,F);if(Math.abs(s[2])>.6)break;out.push(s);
  }
  return{s:out,hits:after,wings};
}
const EDGE=1200/430/2+BALL.r+.05;
function flight(h,t){ // the ball before and after the hit; null when off the page
  const d=t-h.t;if(d<=0){const p=[h.at[0]+h.in[0]*d,h.at[1]+h.in[1]*d-G*d*d/2];return Math.abs(p[0])>EDGE?null:[...p,h.in[0]*d/BALL.r*.4]}
  let [x,y]=h.at,[vx,vy]=h.out,turn=0;for(let k=0;k<d*1000;k++){vy-=G*DT;x+=vx*DT;y+=vy*DT;if(y<BALL.r){y=BALL.r;if(Math.abs(vy)>.35){vy=-vy*.58;vx*=.93}else{vy=0;vx*=.99985}}turn+=vx*DT/BALL.r*(y<=BALL.r+.001?1:.5);if(Math.abs(x)>EDGE)return null}
  return[x,y,turn];
}
// A long rally, then the two moments in it when cart and pole are placed and moving almost exactly alike: the loop runs from one to the other.
const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rally=(seed,seconds)=>{const die=dice(seed),hits=[];let t=3,dir=1;while(t<seconds-6){hits.push([Math.round(t*20)/20,dir*(2.7+.9*die()),-.2-.4*die()]);dir=die()<.72?-dir:dir;t+=3.8+1.7*die()}return hits};
const WEIGHT=[430,60,430,60],apart=(p,q)=>WEIGHT.reduce((t,w,i)=>t+Math.abs(p[i]-q[i])*w,0); // about pixels
const clear=(r,h)=>{for(let t=h.t-1;t<h.t+5;t+=.02){if(Math.abs(t-h.t)<.03)continue;const b=flight(h,t),c=r.s[Math.round(t*1000)];if(!b||!c)continue;if(Math.hypot(Math.max(0,Math.abs(b[0]-c[0])-.43),Math.max(0,b[1]-.62))<BALL.r)return false}return true};
const gone=h=>{let t=h.t;while(t<h.t+9&&flight(h,t))t+=.05;return t},came=h=>{let t=h.t;while(flight(h,t))t-=.05;return t};
const pickFrom=process.argv[2]==='search'?Array.from({length:40},(_,i)=>i+1):[+(process.argv[2]??SEED)];let best=null;
for(const seed of pickFrom){const seconds=150,r=run(rally(seed,seconds),seconds);const kept=r.s.length-3000,lost=r.s.length<seconds*1000;
  const hs=r.hits.filter(h=>h.t*1000<kept-6000).map(h=>({...h,from:came(h),to:gone(h),ok:clear(r,h)}));
  for(let A=5000;A<kept-18000;A+=50)for(let E=A+18000;E<Math.min(A+30000,kept);E+=50){const q=apart(r.s[A],r.s[E]);if(q>(best?.q??9))continue;const a=A/1000,e=E/1000;
    if(hs.some(h=>(h.from<a&&h.to>a)||(h.from<e&&h.to>e)))continue;const inn=hs.filter(h=>h.t>a&&h.t<e);if(inn.length<4||inn.some(h=>!h.ok)||new Set(inn.map(h=>Math.sign(h.in[0]))).size<2)continue;
    if(inn.some((h,i)=>i&&inn[i-1].to>h.from))continue;let wide=0;for(let k=A;k<E;k+=20)wide=Math.max(wide,Math.abs(r.s[k][0]));if(wide>.98)continue;
    if(Math.abs(r.s[A][1])<.12&&Math.abs(r.s[A][3])<.12)continue; // join in mid-motion, not at a standstill
    best={q,A,E,seed,wide,r,inn}}
  console.log('seed',seed,lost?`dropped after ${r.hits.length} hits`:`survived ${r.hits.length} hits`,'best so far',best&&[best.q.toFixed(2),best.seed,(best.E-best.A)/1000])}
const {r,A,E}=best;r.hits=best.inn;
console.log('loop',(E-A)/1000,'s, seam',best.q.toFixed(2),'px; start',r.s[A].map(v=>v.toFixed(3)).join(' '),'| end',r.s[E].map(v=>v.toFixed(3)).join(' '),'| widest',best.wide.toFixed(2));
console.log(r.hits.map(h=>`t=${(h.t-A/1000).toFixed(2)} v=${h.in[0].toFixed(1)}`).join(' | '));
const N=Math.round((E-A)/1000*FPS),at=t=>{const k=Math.floor(t),f=t-k;return r.s[k].map((v,i)=>v+(r.s[k+1][i]-v)*f)};
const FADE=150,mm=Array.from({length:N},(_,i)=>{const u=Math.max(0,(i-N+FADE)/FADE),w=u*u*(3-2*u);return at(A+i*1000/FPS).map((v,q)=>v+(r.s[A][q]-r.s[E][q])*w)}),cyc=i=>mm[(i%N+N)%N];
const hitAt=r.hits.map(h=>Math.round((h.t*1000-A)/1000*FPS));
const acc=mm.map((_,i)=>{let t=0;for(let k=-3;k<=3;k++)t+=(cyc(i+k+1)[1]-cyc(i+k-1)[1])*FPS/2;return t/7});
const pitch=[];let p=0,v=0;for(let i=0;i<2*N;i++){for(let k=0;k<8;k++){const h=1/FPS/8;v+=(-420*p-16*v-1.6*acc[i%N])*h;p+=v*h}if(i>=N)pitch.push(p)}
const force=read=>{const raw=mm.map((_,i)=>read(i)),top=[...raw].sort((a,b)=>a-b)[Math.floor(N*.96)],out=[];let e=0;for(let i=0;i<2*N;i++){e=Math.max(Math.min(1,raw[i%N]/top),e*Math.exp(-1/FPS/.33));if(hitAt.some(h=>i%N>=h&&i%N<h+1))e=1;if(i>=N)out.push(Math.max(0,(e-.22)/.78)**1.4)}return out};
const cart=force(i=>Math.abs(mm[i][1])+.12*Math.abs(acc[i])),pole=force(i=>Math.abs(mm[i][1]+Math.cos(mm[i][2])*mm[i][3])+.5*Math.abs(mm[i][3]));
// The fly's wings: folded at rest, thrown open by whatever is going on; the wing motor neurons decide which side beats harder.
const side=(()=>{const v=mm.map((_,i)=>{let t=0;const c=Math.round(A+i*1000/FPS);for(let k=-80;k<=80;k+=4)t+=r.wings[c+k];return t/41}),top=[...v].map(Math.abs).sort((a,b)=>a-b)[Math.floor(N*.85)];return v.map((x,i)=>{const u=Math.max(0,(i-N+45)/45);return Math.max(-1,Math.min(1,(x+(v[0]-x)*u*u*(3-2*u))/top))})})();
const open=(()=>{const out=[];let e=0;for(let i=0;i<2*N;i++){const q=Math.max(cart[i%N],pole[i%N]),u=Math.max(0,Math.min(1,(q-.07)/.3)),want=u*u*(3-2*u);e+=(want-e)*(1-Math.exp(-1/FPS/(want>e?.035:.22)));if(i>=N)out.push(e)}return out})();
const f=v=>+v.toFixed(4),rows=mm.map((s,i)=>{const t=(A+i*1000/FPS)/1000,ball=r.hits.map(h=>flight(h,t)).find(Boolean)??[];return[f(s[0]),f(s[2]),f(pitch[i]),f(cart[i]),f(pole[i]),f(open[i]),f(side[i]),...ball.map(f)]});
const next=i=>{const h=hitAt.find(h=>i<=h+6);return h!==undefined&&rows[i][7]!==undefined?1:0};rows.forEach((q,i)=>{if(q[7]!==undefined)q.push(next(i)&&hitAt.some(h=>i<=h+6&&h-i<60)?1:0)});
fs.writeFileSync('public/covers/fly-cartpole/motion.js','// 60 a second: cart x (m), pole tilt, body pitch, how hard the cart moves, how hard the pole moves, wings open, stronger wing (-1 left, 1 right) [, ball x, ball height, ball turn, on its way in]\nexport const HITS='+JSON.stringify(hitAt.map(f))+';\nexport const MOTION='+JSON.stringify(rows)+';\n');
console.log('wings open',open.filter((_,i)=>i%30===0).map(v=>v.toFixed(1)).join(' '));console.log('side',side.filter((_,i)=>i%30===0).map(v=>v.toFixed(1)).join(' '));
console.log(N,'rows',(N/FPS).toFixed(1)+'s','hits at rows',hitAt.map(f));
