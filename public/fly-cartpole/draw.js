import { TAU, clamp, fill, hand, loose, ring, roll, smooth } from './hand.js';
import { THINGS } from './things.js';

// What the hand draws. A page is { width, ground } in drawing units, 430 of them to the metre. Each part is planned once and redrawn a little differently on every sheet.
export const PX=430;
const WHEEL=47;
const INK={blue:[.13,.27,.74],black:[.11,.09,.1],yellow:[.98,.79,.1],brown:[.56,.3,.13],red:[.86,.13,.12],green:[.2,.6,.22],leaf:[.1,.42,.17],orange:[.97,.45,.08],tan:[.84,.58,.24],glass:[.66,.76,.86],grey:[.24,.25,.3],cyan:[.2,.62,.8]};

const boilOf=force=>.22+4.6*force; // resting: barely breathing. Full force: the lines jump
const turn=(a,x,y)=>{const c=Math.cos(a),s=Math.sin(a);return[c,s,-s,c,x,y]},after=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
const PIVOT=[0,-268],AXLES=[-94,94];
const FLY=[0,-174],BEAT=9; // wingbeats a second, slowed from about 200
export function poses({x,tilt,pitch,open,wings,things,clock,cartForce,poleForce},sheet,{width,ground}){ // where every part is right now
  const jog=.4+1.5*Math.max(cartForce,poleForce),page=turn((roll(sheet,3,3)-.5)*.004*jog,(roll(sheet,1,3)-.5)*2.2*jog,(roll(sheet,2,3)-.5)*1.6*jog); // sheets never line up perfectly
  const place=after(page,turn(0,width/2+x*PX,ground)),cart=after(after(place,turn(pitch,0,-WHEEL)),turn(0,0,WHEEL));
  const out={page,cart,stick:after(cart,turn(tilt-pitch,...PIVOT)),wheel0:after(place,turn(x*PX/WHEEL,AXLES[0],-WHEEL)),wheel1:after(place,turn(x*PX/WHEEL+1.3,AXLES[1],-WHEEL))};
  const fly=after(after(cart,turn((wings[1]-wings[0])*open*.2,...FLY)),[.92,0,0,.92,0,0]),fold=1.4,beat=Math.sin(clock*BEAT*TAU);
  for(const s of [-1,1]){const a=fold+(.02-fold)*open+open*.7*wings[s<0?0:1]*beat; // each stroke is as wide as its motor neurons are active
    out[s<0?'wingL':'wingR']=after(after(fly,[s,0,0,1,0,0]),turn(a,15,-14))}
  out.fly=fly;
  for(const t of things)out['thing'+t.id]=after(page,turn(t.turn,width/2+t.x*PX,ground-t.y*PX));
  return out;
}
export function drawing({cartForce,poleForce,things},sheet,{width,ground}){
  const shake=boilOf(cartForce),whip=boilOf(poleForce),strokes=[];
  let n=0;const put=(part,color,width,...lines)=>{for(const pts of lines)strokes.push({part,pts,width,color:INK[color],seed:roll(++n,7,7)*.9+roll(n,sheet,8)*.1})},move=(lines,x,y)=>lines.map(([a,b,q])=>[a+x,b+y,q]);
  let h=hand(1,sheet,.22+(shake-.22)*.45);
  put('page','green',6.4,...fill([[-20,ground+7],[width+20,ground+7],[width+20,ground+50],[-20,ground+50]],-1.2,h,{gap:8.4,over:15,press:.68,bow:4}));
  put('page','green',6.4,...fill([[-20,ground+9],[width+20,ground+9],[width+20,ground+30],[-20,ground+30]],-1.32,h,{gap:13,over:9,press:.62,bow:3}));
  put('page','leaf',5.6,smooth(loose(Array.from({length:Math.ceil(width/50)+2},(_,i)=>[-25+i*50,ground+4,h.plan(.8,1.15)]),h,1.6,.9),.78));
  // pole
  h=hand(2,sheet,whip);const wood=[[-15,-8],[-17,-365],[17,-365],[15,-8]];
  put('stick','brown',6,...fill(wood,-Math.PI/2+.035,h,{gap:6,over:5,press:.66,bow:2}),...fill(wood,-.55,h,{gap:15,over:2,press:.42,bow:1}));
  for(const s of [-1,1])put('stick','brown',5,smooth(loose([[s*16,-10],[s*16,-80],[s*18,-180],[s*17,-280],[s*18,-366]],h,1.4,.9),.82));
  put('stick','red',6.4,...fill([[-19,-358],[-21,-415],[-10,-436],[10,-436],[21,-415],[19,-358]],-.42,h,{gap:5.6,over:6,press:.72,bow:3}),smooth(loose([[-20,-360],[-22,-412],[-9,-437],[9,-437],[22,-412],[20,-360],[-18,-357]],h,1.6,1),.72));
  // cart
  h=hand(3,sheet,shake);
  for(const s of [-1,1])put('cart','yellow',6.4,...fill([[s*167,-166],[s*194,-164],[s*191,-98],[s*161,-96]],1.35,h,{gap:5.4,over:4,press:.78,bow:2}));
  const edge=[[-168,-251],[-80,-253],[10,-250],[90,-253],[168,-250],[164,-200],[156,-130],[150,-88],[140,-100],[118,-104],[94,-107],[66,-100],[46,-78],[38,-58],[0,-55],[-38,-57],[-46,-78],[-66,-100],[-94,-107],[-118,-104],[-140,-100],[-151,-88],[-157,-130],[-163,-196],[-169,-248],[-150,-252]];
  put('cart','blue',6.8,smooth(loose(edge,h,1.8,1.5),.86),smooth(loose(edge,h,2.6,1.3),.6));
  put('cart','black',6,...fill([[-46,-250],[-41,-282],[-14,-300],[14,-300],[41,-282],[46,-250]],.5,h,{gap:5.2,over:5,press:.72,bow:2}),smooth(loose([[-47,-250],[-42,-282],[-14,-301],[14,-301],[42,-282],[47,-250]],h,1.6,1),.8));
  put('cart','black',6,move(smooth(ring(8,3,h,.12,0,2),1),...PIVOT));
  // wheels
  AXLES.forEach((_,i)=>{h=hand(5+i,sheet,shake*.75);const w='wheel'+i;
    put(w,'yellow',6,smooth(ring(18,3.6,h,.1,0,4),.85));put(w,'black',6.2,smooth(ring(WHEEL-4,2.4,h,.035,1),.78),smooth(ring(WHEEL-9,4.4,h,.05,3,WHEEL-22),.72),smooth(ring(WHEEL-13,2.2,h,.08,5),.6));
    for(const a of [.3,2.4,4.5])put(w,'black',4.6,smooth(loose([[0,0],[Math.cos(a)*11,Math.sin(a)*11],[Math.cos(a)*24,Math.sin(a)*24]],h,.8,.7),.88))});
  // whatever has been thrown; old things fade as if rubbed out
  for(const t of things)THINGS[t.kind].draw((color,width,...lines)=>put('thing'+t.id,color,width,...lines.map(l=>l.map(([x,y,q])=>[x,y,q*t.fade]))),hand(12+t.id,sheet,1.5));
  // the pilot: a fruit fly seen from above
  h=hand(9,sheet,.3+(shake-.22)*.5);const oval=(x,y,rx,ry,k=14)=>Array.from({length:k},(_,i)=>[x+Math.cos(i/k*TAU)*rx,y+Math.sin(i/k*TAU)*ry]),loop=(...o)=>{const p=oval(...o);return[...p,p[0],p[1]]};
  for(const s of [-1,1])for(const [y,a,b,c,d] of [[-16,30,-34,44,-50],[-4,38,2,54,14],[6,32,30,44,52]])put('fly','black',4.2,smooth(loose([[s*14,y],[s*a,b],[s*c,d]],h,.8,.8),.85));
  put('fly','tan',5.6,...fill(oval(0,38,20,33),.25,h,{gap:4.6,over:2,press:.72,bow:3}));
  for(const [y,w] of [[26,18],[39,19],[51,16]])put('fly','black',4.6,smooth(loose([[-w,y-3],[0,y+3],[w,y-3]],h,.7,.8),.82));
  put('fly','black',5,...fill([[-13,59],[13,59],[6,71],[-6,71]],.1,h,{gap:4,over:1,press:.85,bow:1}));
  put('fly','brown',4.4,smooth(loose(loop(0,38,21,34),h,.8,.9),.8));
  put('fly','brown',5.6,...fill(oval(0,-7,20,20),1.1,h,{gap:4.4,over:2,press:.74,bow:2}),smooth(loose(loop(0,-7,20,20),h,.8,.8),.8));
  put('fly','tan',5.4,...fill(oval(0,-36,17,12),.1,h,{gap:4.2,over:1,press:.75,bow:2}));
  for(const s of [-1,1]){put('fly','red',5.4,move(smooth(ring(11,3.6,h,.06,0,3).map(([a,b])=>[a*.92,b*1.2]),.95),s*17,-37));put('fly','black',3.6,smooth(loose([[s*5,-46],[s*7,-54],[s*13,-58]],h,.6,.7),.85))}
  for(const w of ['wingL','wingR']){h=hand(w==='wingL'?14:15,sheet,.4+(whip-.22)*.4);const leaf=[[0,-4],[24,-15],[58,-21],[86,-16],[97,-3],[90,11],[62,18],[30,13],[0,5]];
    put(w,'glass',5,...fill(leaf,.12,h,{gap:8,over:0,press:.42,bow:2}));put(w,'grey',4.6,smooth(loose([...leaf,leaf[0]],h,1,1),.95));
    put(w,'grey',3.4,smooth(loose([[6,-2],[40,-9],[84,-8]],h,.8,.8),.7),smooth(loose([[6,2],[40,3],[82,5]],h,.8,.8),.66))}
  return strokes;
}
