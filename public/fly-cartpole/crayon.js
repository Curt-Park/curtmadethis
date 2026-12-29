// Wax crayon, simulated: every drawing is a fresh sheet of paper, and each stroke leaves wax where the tip touches it.
// units: how many drawing units the canvas is wide and high.
export function crayonSheet(canvas,units){
  const gl=canvas.getContext('webgl2',{antialias:false});if(!gl||!gl.getExtension('EXT_color_buffer_float'))return null;
  const W=canvas.width,H=canvas.height,S=W/units[0],PAPER=1024;
  const program=(vs,fs)=>{const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)}gl.linkProgram(p);return p};
  const NOISE=`float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;
  // --- paper: fine tooth over soft felt marks, equalised so that "height > 1 - reach" covers exactly that share of the sheet
  const paper=(()=>{const n=PAPER,h=new Float32Array(n*n),rnd=(x,y,s)=>{let k=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1274126177);k=Math.imul(k^k>>>13,1274126177);return((k^k>>>16)>>>0)/4294967296};
    const layer=(cells,amp,s,sx=1)=>{const cx=cells*sx|0;for(let y=0;y<n;y++){const fy=y*cells/n,j=fy|0,v0=fy-j,v=v0*v0*(3-2*v0);for(let x=0;x<n;x++){const fx=x*cx/n,i=fx|0,u0=fx-i,u=u0*u0*(3-2*u0),a=rnd(i,j,s),b=rnd((i+1)%cx,j,s),c=rnd(i,(j+1)%cells,s),d=rnd((i+1)%cx,(j+1)%cells,s);h[y*n+x]+=amp*(a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v)}}};
    layer(512,.42,1);layer(340,.5,2);layer(190,.42,3);layer(80,.22,4,1.6);layer(22,.1,5);
    const bins=new Uint32Array(4096),bin=v=>Math.min(4095,v*2400|0),out=new Uint8Array(n*n);for(const v of h)bins[bin(v)]++;for(let i=1;i<4096;i++)bins[i]+=bins[i-1];h.forEach((v,i)=>{out[i]=bins[bin(v)]*255/(n*n)});
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,n,n,0,gl.RED,gl.UNSIGNED_BYTE,out);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t})();
  const target=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,W,H,0,gl.RGBA,gl.HALF_FLOAT,null);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f}};
  const wax=target(),before=target(); // rgb: light absorbed, a: wax thickness
  const TOOTH=`uniform sampler2D paper;uniform vec2 sheet;uniform float S;float tooth(vec2 p){return texture(paper,(p*1.6+sheet)/${PAPER}.).r;}`; 
  const rub=program(`layout(location=0)in vec2 at;layout(location=1)in vec4 tip;layout(location=2)in vec2 way;layout(location=3)in vec4 ink;
    uniform mat3x2 now,then;uniform vec2 units;out vec4 t;out vec2 w,q;out vec4 k;
    void main(){t=tip;k=ink;q=then*vec3(at,1);w=mat2(then)*way;vec2 p=now*vec3(at,1);gl_Position=vec4(p.x/units.x*2.-1.,1.-p.y/units.y*2.,0,1);}`,
  `in vec4 t;in vec2 w,q;in vec4 k;uniform sampler2D under;${TOOTH}${NOISE}out vec4 o;
    void main(){ // t: along, across (-1.3..1.3), pressure, seed
      vec2 dir=normalize(w);vec4 u=texelFetch(under,ivec2(gl_FragCoord.xy),0);
      float edge=t.y+.22*(noise(vec2(t.x*.22,t.w*9.))-.5);
      float round=sqrt(max(0.,1.-edge*edge));
      // the tip is worn into ridges, so it drags streaks along the stroke
      float ridge=noise(vec2(t.y*3.2+t.w*31.,t.x*.012))*.62+noise(vec2(t.y*7.5+t.w*57.,t.x*.03))*.38;
      float press=t.z*(.5+.5*round)*step(.001,round)*(.42+1.12*ridge)*(.86+.28*noise(vec2(t.x*.05,t.w*5.)));
      float h=tooth(q),lee=tooth(q-dir*1.3)-tooth(q+dir*1.3); // wax is scraped off on the side of each bump facing the stroke
      float ground=h+.34*u.a-.22*lee*(1.-press);              // earlier wax fills the dips
      float touch=smoothstep(-.08,.5,ground-(1.-press*1.22));
      float film=.2*smoothstep(.12,.7,press)*(.55+.45*h);      // a thin veil gets into the dips as well
      float slick=exp(-.55*u.a);                              // and makes the sheet slippery
      float left=(film+touch*(.3+.95*press))*slick*smoothstep(0.,.35,round);
      float crumb=step(.9935,hash(floor(q/1.15)+t.w*91.))*step(.62,t.z)*smoothstep(1.3,.9,abs(t.y))*.7; // loose crumbs
      left=max(left,crumb*step(.05,1.3-abs(t.y)));
      o=vec4(k.rgb*left,left);}`);
  const develop=program(`void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`,
  `uniform sampler2D under;uniform float light;${TOOTH}${NOISE}out vec4 o;
    vec4 w(ivec2 p){return texelFetch(under,clamp(p,ivec2(0),textureSize(under,0)-1),0);}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 px=gl_FragCoord.xy;vec4 c=w(p);
      vec3 seen=c.rgb/max(c.a,1e-4)*(1.32*(1.-exp(-1.45*c.a))); // thick wax stops getting darker
      seen=mix(seen,(w(p+ivec2(1,0)).rgb+w(p-ivec2(1,0)).rgb+w(p+ivec2(0,1)).rgb+w(p-ivec2(0,1)).rgb)*.25,.1); // a little bleed, as a scanner sees it
      float up=(tooth((px+vec2(-1,1))/S)+1.5*w(p+ivec2(-1,1)).a)-(tooth((px-vec2(-1,1))/S)+1.5*w(p-ivec2(-1,1)).a);
      vec3 sheetColor=vec3(.985,.985,.978)-.012*noise(px/S/170.+sheet)-.008*(1.-tooth(px/S));
      vec3 col=sheetColor*exp(-seen);
      col*=1.-(.004+.018*min(c.a,1.))*up;                       // raking light over paper and wax
      col+=.03*smoothstep(.55,1.5,c.a)*smoothstep(.1,.9,-up);  // waxy sheen on the thick parts
      o=vec4(col*light,1);}`);
  const uni=(p,n)=>gl.getUniformLocation(p,n),buf=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  [[0,2,0],[1,4,2],[2,2,6],[3,4,8]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,48,o*4)});
  const bind=(p,sheet)=>{gl.useProgram(p);gl.uniform1i(uni(p,'under'),0);gl.uniform1i(uni(p,'paper'),1);gl.uniform2f(uni(p,'sheet'),...sheet);gl.uniform1f(uni(p,'S'),S);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,paper);gl.activeTexture(gl.TEXTURE0)};
  // ink(strokes): a new drawing, each stroke {part, pts:[[x,y,pressure]...], width, color, seed} in its part's own space.
  // show(poses, first, sheet): rub it onto the paper with every part moved to its pose (2x3 matrices).
  let runs=[];const at=name=>uni(rub,name),now=at('now'),then=at('then');
  const ink=strokes=>{
    const data=[];runs=[];
    for(const s of strokes){const first=data.length/12,ink=s.color.map(v=>-Math.log(v)),box=[1e9,1e9,-1e9,-1e9];let along=0;const P=s.pts,n=P.length;
      for(let i=0;i<n;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],[x,y,q]=P[i];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;if(i)along+=Math.hypot(x-P[i-1][0],y-P[i-1][1]);const hw=s.width/2*(.75+.3*q)*1.3;
        for(const e of [-1,1]){const vx=x-dy*hw*e,vy=y+dx*hw*e;data.push(vx,vy,along,e*1.3,q,s.seed,dx,dy,...ink,0);box[0]=Math.min(box[0],vx);box[1]=Math.min(box[1],vy);box[2]=Math.max(box[2],vx);box[3]=Math.max(box[3],vy)}}
      runs.push({first,count:n*2,box,part:s.part})}
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW)};
  const show=(poses,first,sheet,light=1)=>{
    gl.bindVertexArray(vao);gl.viewport(0,0,W,H);gl.disable(gl.BLEND);for(const f of [wax.f,before.f]){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
    bind(rub,sheet);gl.uniform2f(uni(rub,'units'),...units);gl.bindTexture(gl.TEXTURE_2D,before.t);gl.blendFunc(gl.ONE,gl.ONE);
    for(const r of runs){const m=poses[r.part];if(!m||!first[r.part])continue; // each stroke feels the wax left by the ones before it
      gl.uniformMatrix3x2fv(now,false,m);gl.uniformMatrix3x2fv(then,false,first[r.part]);
      gl.bindFramebuffer(gl.FRAMEBUFFER,wax.f);gl.enable(gl.BLEND);gl.drawArrays(gl.TRIANGLE_STRIP,r.first,r.count);gl.disable(gl.BLEND);
      const [a,b,c,d]=r.box,xs=[],ys=[];for(const [x,y] of [[a,b],[c,b],[a,d],[c,d]]){xs.push(m[0]*x+m[2]*y+m[4]);ys.push(m[1]*x+m[3]*y+m[5])}
      const x0=Math.max(0,Math.floor(Math.min(...xs)*S)),x1=Math.min(W,Math.ceil(Math.max(...xs)*S)),y0=Math.max(0,Math.floor(H-Math.max(...ys)*S)),y1=Math.min(H,Math.ceil(H-Math.min(...ys)*S));if(x1<=x0||y1<=y0)continue;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,wax.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,before.f);gl.blitFramebuffer(x0,y0,x1,y1,x0,y0,x1,y1,gl.COLOR_BUFFER_BIT,gl.NEAREST)}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);bind(develop,sheet);gl.uniform1f(uni(develop,'light'),light);gl.bindTexture(gl.TEXTURE_2D,wax.t);gl.drawArrays(gl.TRIANGLES,0,3)};
  return{ink,show};
}
