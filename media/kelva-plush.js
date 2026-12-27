// Orthographic WebGL portrait. All surfaces and groom roots live in 3D space.
function raccoon3D(canvas,mobile) {
  const gl=canvas.getContext('webgl2',{alpha:true, antialias:true,premultipliedAlpha:true, powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
  if(!gl)return null;
  const {sin,cos,PI,abs,max,min,exp,hypot,sqrt,pow}=Math;
  const clamp=x=>max(0,min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const scale=(a,f)=>[a[0]*f,a[1]*f,a[2]*f];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const unit=v=>scale(v,1/(hypot(...v)||1));
  const tint=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  const offset=(v,u,n)=>add(v,scale(u,n));
  const ellipse=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2));
  const bias=(v,p)=>Math.sign(v)*pow(abs(v),p);
  let seed=5528;
  function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  const wiggle=()=>rand()-.5;
  const common=`#version 300 es
  precision highp float;
  uniform mat4 pose[24];
  layout(location=0) in vec3 pos;
  layout(location=1) in vec3 norm;
  layout(location=2) in vec3 albedo;
  layout(location=3) in vec3 tangent;
  layout(location=4) in vec3 params;
  out vec3 c, n, q;
  out float kind;
  vec4 project(vec3 v){return vec4(v.x/210.-1.,1.-v.y/167.5,-v.z/430.,1.);}
  `;
  const surface=common+`
    void main(){
      mat4 bone=pose[int(params.x)];
      vec3 v=(bone*vec4(pos,1)).xyz;
      n=normalize(mat3(bone)*norm);q=tangent;kind=params.y;
      c=albedo;gl_Position=project(v);
    }`;
  const strands=common+`
    void main(){
      mat4 bone=pose[int(params.x)];
      vec3 root=(bone*vec4(pos,1)).xyz;
      vec3 N=normalize(mat3(bone)*norm), T=mat3(bone)*tangent;
      int i=gl_VertexID;
      float side=i%2==0?-1.:1.;
      float t=i<2?0.:(i<4?.54:1.);
      vec3 p=root + T*t + N*(t*(1.-t)*length(T)*.51);
      vec2 width=normalize(vec2(T.y,-T.x)+vec2(.0001));
      p.xy+=width*params.y*side*(1.-.96*t);
      gl_Position=project(p);
      n=normalize(N+.21*normalize(T)*t);q=vec3(t,params.z,side);kind=1.;
      c=albedo*(.78+t*.36);
    }`;
  const pixel=`#version 300 es
    precision highp float;
    in vec3 n,c,q;
    in float kind;
    uniform vec2 gaze;
    uniform float day;
    out vec4 outColor;
    float sat(float x){return clamp(x,0.,1.);}
    float spot(vec2 v,vec2 p,vec2 r){vec2 d=(v-p)/r;return exp(-dot(d,d));}
    vec3 glass(vec2 p){
      vec2 v=p-gaze;
      float r=length(v),d=length(p);
      float f=atan(v.y,v.x);
      float iris=sin(f*63.+sin(14.*f)*4.)*.052+sin(f*93.4)*.04+sin(f*23.+r*10.)*.065;
      vec3 a=vec3(.03,.063,.125);
      vec3 ring=mix(vec3(.027,.12,.22),vec3(.115,.78,.769),sat(.34+v.y*.87+iris));
      ring*=.50+.50*smoothstep(.45,.71,r);
      a=mix(a,ring,smoothstep(.48,.52,r)*(1.-smoothstep(.67,.76,r)));
      a+=vec3(.27,.87,1.)*smoothstep(.57,.68,r)*(1.-smoothstep(.69,.73,r))*max(0.,v.y)*.58;
      a=mix(a,vec3(.675,.775,.844)*(.08+.81*sat(p.y*.7+.4)),smoothstep(.755,.84,r));
      a=mix(a,vec3(.014,.037,.075),smoothstep(.856,.89,d));
      a*=.72+.28*smoothstep(-.91,-.18,p.y);
      a+=vec3(.38,.53,.72)*spot(p,vec2(-.14,-.52),vec2(.56,.27))*.59;
      a+=vec3(.33,.83,.95)*spot(p,vec2(.51,.42),vec2(.2,.16))*.48;
      a+=vec3(.54,.65,.88)*pow(sat((d-.68)*3.),4.)*.16;
      a+=vec3(.85,.95,1.)*spot(p,vec2(-.35,-.38),vec2(.3,.28))*.38;
      a+=vec3(1.1)*(1.-smoothstep(.158,.193,length((p-vec2(-.32,-.35))*vec2(1.,1.12))));
      a+=vec3(.75,.93,1.)*(1.-smoothstep(.056,.084,length(p-vec2(.015,-.49))));
      a+=vec3(.9,1.,1.)*(1.-smoothstep(.063,.093,length(p-vec2(.35,.32))));
      return a;
    }
    void main(){
      vec3 N=normalize(n);
      float front=sat(N.z);
      float key=sat(.33+.73*dot(N,vec3(-.48,-.65,.585)));
      float fill=sat(.16+.84*dot(N,vec3(.78,-.13,.59)));
      float rim=pow(1.-front,2.6);
      vec3 light=vec3(.50,.56,.615)+vec3(.576,.528,.475)*key+vec3(.045,.08,.105)*fill;
      float up=sat(-N.y+.2);
      vec3 edge=vec3(.50,.78,1.)*sat(-N.y*.82+.32)*rim+
        vec3(.16,.86,.85)*sat(N.x*.6+N.y*.66)*rim;
      vec3 reflection=vec3(.009,.125,.154)*pow(sat(N.y+.08),3.)*(1.-day*.34);
      vec3 rgb=c*light+reflection+.39*edge;
      if(kind>.5&&kind<1.5){
        rgb+=q.x*(edge*.21+reflection*.47+vec3(.070,.088,.10)*q.y*(.45+key));
      }else if(kind>1.5&&kind<2.5){
        rgb=glass(q.xy);
      }else if(kind>2.5&&kind<3.5){
        rgb+=vec3(.76,.87,1.)*(.36*pow(sat(dot(N,normalize(vec3(-.27,-.53,.82)))),19.)+.40*pow(sat(dot(N,normalize(vec3(-.33,-.58,.84)))),91.));
      }else if(kind>3.5){
        rgb=c;
      }
      outColor=vec4(rgb,1.);
    }`;
  function compile(type,text){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,text);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  function batch(vertex,values,indices){
    const program=gl.createProgram(),vao=gl.createVertexArray();
    gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,compile(gl.FRAGMENT_SHADER,pixel));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    const at=s=>gl.getUniformLocation(program,s);
    const loc=[at('pose[0]'),at('gaze'),at('day')];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
    for(let i=0;i<5;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,60,i*12);
      if(!indices)gl.vertexAttribDivisor(i,1);
    }
    const count=indices?indices.length:values.length/15;
    if(indices){
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);
    }
    return (pose,gaze,day)=>{
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(loc[0],false,pose);gl.uniform2fv(loc[1],gaze);gl.uniform1f(loc[2],day);
      if(indices)gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
      else gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,5,count);
    };
  }
  // One fixed-size card. Fewer, slightly wider strands retain the silhouette.
  const detail=mobile ? .34 : .49;
  const density=mobile ? .13 : .26;
  const vertices=[],indices=[],hairs=[];
  const sphere=(u,v)=>[sin(u)*cos(v),sin(v),cos(u)*cos(v)];
  function patch(id,form,shade,count=0,style=0,U=64,V=40){
    const start=vertices.length/15;
    U=max(7,Math.round(U*detail));
    V=max(5,Math.round(V*detail));
    count=Math.round(count*density);
    function sample(u,v,fiber){
      const point=form(u,v);
      const du=sub(form(u+.0009,v),form(u-.0009,v));
      const dv=sub(form(u,v+.0009),form(u,v-.0009));
      const N=unit(cross(du,dv));
      if(fiber&&N[2]<-.35)return;
      const [color,grow,length=0,volume=.64]=shade(point,N,u,v);
      if(!fiber){
        vertices.push(...point,...N,...scale(color,1/255),...sphere(u,v),id,style,0);
        return;
      }
      if(length<=0)return;
      const dir=unit(offset(grow,N,-dot(N,grow)));
      let strand=add(scale(N,volume+.26*wiggle()),scale(dir,.81));
      strand=offset(strand,[wiggle(),wiggle(),wiggle()],.50);
      strand=scale(strand,length*(.62+.7*rand()+pow(rand(),22)*.38));
      const shadeVar=(.84+rand()*.32+pow(rand(),20)*.245);
      const width=(.26+rand()*.22)*min(1,length*.25+.20)*(mobile?1.9:1.54);
      hairs.push(...offset(point,N,-.36),...N,...scale(color,shadeVar/255),...strand,id,width,rand());
    }
    for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
      sample((i/U-.5)*2*PI,(j/V-.5)*(PI-.0006),false);
      if(i<U&&j<V){
        const k=start+j*(U+1)+i;
        indices.push(k,k+1,k+U+1,k+1,k+U+2,k+U+1);
      }
    }
    for(let k=0;k<count;k++)sample((rand()-.5)*2*PI,Math.asin(2*rand()-1),true);
  }
  const ell=(x,y,z,a,b,c)=>(u,v)=>[x+a*sin(u)*cos(v),y+b*sin(v),z+c*cos(u)*cos(v)];
  const solid=c=>()=>[c];
  function bead(id,xyz,r,col,style=0){
    patch(id,ell(...xyz,...r),solid(col),0,style,r[0]<3?16:36,r[0]<3?12:24);
  }
  function line(id,path,r,col,style=0,steps=28){
    const shape=(u,v)=>{
      const t=v/PI+.5;
      const tangent=unit(sub(path(t+.001),path(t-.001)));
      const a=unit(cross([0,0,1],tangent));
      const b=cross(tangent,a);
      return offset(path(t),add(scale(a,sin(u)),scale(b,-cos(u))),r);
    };
    patch(id,shape,solid(col),0,style,14,steps);
    for(const t of [0,1])bead(id,path(t),[r,r,r],col,style);
  }


  // Coordinates match the original 420 x 335 illustration and glass platform.
  const milk=[241,241,238],fog=[174,189,210],slate=[127,146,173],charcoal=[39,50,73],ink=[16,23,40];
  const cx=161,cy=119,cz=37;
  function face(u,v){
    const [x,y,z]=sphere(u,v);
    const widen=1+.10*y+.056*ellipse(y-.35,0,.4,1);
    return [cx+109*x*widen,cy+78*y,cz+74*z*(1+.045*y)];
  }
  function faceFur([X,Y,Z],N){
    const x=X-cx,y=Y-cy,z=Z-cz,a=abs(x),s=Math.sign(x);
    const e=hypot((a-46)/25,(y-10)/26);
    const mask=abs(y-(12-8*smooth(49,104,a))) - (14+17*ellipse(a-48,0,32,1)-8*smooth(87,107,a));
    const brow=y+10+21*ellipse(a-54,0,35,1)-12*ellipse(x,0,23,1);
    const cheeks=smooth(-4,5,brow);
    let base=tint(fog,slate,smooth(-79,19,y));
    base=tint(base,[91,109,137],.50*ellipse(x,y+50,14+max(0,-y-30)*.26,33));
    base=tint(base,milk,cheeks);
    const band=smooth(2,-3,mask)*smooth(3,17,a)*smooth(-5,26,z);
    base=tint(base,tint([33,43,64],[54,69,91],smooth(14,102,a)),band);
    base=tint(base,[255,148,144],.94*ellipse(a-77,y-38,15,8));
    base=tint(base,[219,226,241],smooth(-28,-56,z)*.65);
    let shade=1-.52*ellipse(a-46,y-12,30,32)-.28*ellipse(x,y-42,42,23);
    shade*=1-.22*smooth(47,81,y)-.34*ellipse(a-68,y-75,34,20)-.24*ellipse(a-92,y+39,26,23);
    shade*=1-.3*ellipse(x-90,y+42,18,21)-.12*ellipse(a-12,y-51,24,12);
    const tufts=smooth(70,111,a)*smooth(-19,18,y);
    const len=mix(5.3,13,tufts)*(1-.72*smooth(1.24,.84,e));
    const comb=[Math.tanh(x/10)*(.42+tufts*.73)+.09*sin(y*.16),.37+.2*sin(a*.08)-1.3*smooth(-16,-62,y)+.15*sin(y*.4+a*.1),-.28];
    return [scale(base,shade),comb,len,.69+tufts*.15];
  }
  patch(1,face,faceFur,149000,0,162,112);
  for(const s of [-1,1]){
    const id=s<0?2:3;
    // Rounded, concave ears with a darker border and a peach inner cup.
    function outer(u,v){
      const [x,y,z]=sphere(u,v),q=x*32*(1+.33*y),w=y*43;
      return [cx+s*78+q*.9+w*s*.44,cy-54+w*.9-q*s*.44,32+z*18];
    }
    patch(id,outer,([x,y,z],n,u,v)=>{
      const [a,b,c]=sphere(u,v);
      const rad=hypot(a,b+.02);
      const gray=tint([39,49,73],[221,226,235],smooth(.73,.90,rad));
      const shade=1-.33*smooth(-.3,.85,b);
      const color=tint([249,174,166],[145,78,95],smooth(.15,.57,rad));
      return [scale(tint(color,gray,smooth(.49,.57,rad)),shade),[s*.33,-.78,.14],mix(2.3,5.9,rad),.62];
    },18400,0,74,54);
    const px=cx+s*46;
    patch(4+(s>0?1:0),ell(px,cy+10,cz+68,25,26.3,20),solid(ink),0,2,76,54);
    line(s<0?6:7,t=>[px-18+36*t,cy+16-11*sin(PI*t),cz+80-4*s*(t-.5)],2.4,[134,225,228],4);
  }
  // Double cushion muzzle; dark button nose, lips and tongue.
  for(const s of [-1,1]){
    patch(1,ell(cx+s*13,cy+39,cz+59,23,17.5,16),([x,y,z],n)=>{
      const a=abs(x-cx),h=y-cy;
      return [scale(milk,1-.38*ellipse(a,h-30,18,11)-.14*smooth(40,59,h)),[s,.6,.23],3.7,.56];
    },8900);
    line(1,t=>[cx+s*16*t,cy+43.5+5*sin(PI*t)+1.8*t,cz+76.5-.9*t],1.95,[34,26,42]);
  }
  patch(1,(u,v)=>{
    const [x,y,z]=sphere(u,v);
    return [cx+13*x*(1-.27*y),cy+32+8.7*y,cz+78+9*z];
  },solid([25,31,46]),0,3);
  line(1,t=>[cx,cy+38+6*t,cz+75],1.7,[25,32,46]);
  bead(10,[cx,cy+50,cz+74],[12,9.3,3.8],[45,26,48]);
  bead(10,[cx,cy+55,cz+76],[7.5,4.1,2.85],[252,131,157]);

  // Enamel pin on the right ear, beveled dark metal with three light bars.
  function pin(u,v,d,r,depth){
    const [x,y,z]=sphere(u,v);
    const a=bias(x,.56)*r,b=bias(y,.56)*r;
    return [cx+91+a*.92-b*.31,cy-43+a*.31+b*.92,cz+d+depth*z];
  }
  patch(3,(u,v)=>pin(u,v,41,17.4,6),solid([86,225,232]),0,3);
  patch(3,(u,v)=>pin(u,v,44,15.2,5.7),solid([17,43,63]));
  function emblem(x,y){return [cx+91+x*.93-y*.31,cy-43+y*.93+x*.31,cz+50]}
  for(const y of [-6,-.7,4.6]){
    const color=y<0?[132,255,225]:[101,197,255];
    for(const side of [-1,1])line(3,t=>emblem(side*(1-t)*9.7,y+t*4.4),1.42,color,4,6);
  }
  for(const s of [-1,1])line(3,t=>emblem(s*(1-t)*9.7,-6-t*4.4),1.42,[132,255,225],4,6);

  // Torso and hind leg behind the head.
  patch(8,ell(252,155,-38,89,47,56),([x,y,z],n)=>{
    const ambient=1-.61*ellipse(x-250,y-138,45,53)-.44*smooth(166,202,y)-.21*ellipse(x-315,y-160,36,17);
    return [scale(tint(slate,fog,smooth(170,100,y)),ambient),[1,.44,-.21],7.5];
  },48500);
  patch(8,ell(303,181,-1,32,22,28),([x,y,z])=>[scale(charcoal,.8+.4*smooth(200,165,y)),[.25,.83,.27],5.4],14800);
  // Arc-length rings around a bent tail.
  function tailPath(t){
    const k=t*2.51-1.59;
    return [291+61*cos(k)+3*t,114-59*sin(k),-108-12*t];
  }
  function tailSurface(u,v){
    const t=v/PI+.5;
    const p=tailPath(t),tan=unit(sub(tailPath(t+.002),tailPath(t-.002)));
    const side=unit(cross(tan,[0,0,1]));
    const rad=(30+9*sin(PI*t))*sqrt(max(0,1-pow(abs(2*t-1),6)));
    return offset(p,add(scale(side,sin(u)),scale(cross(side,tan),cos(u))),rad);
  }
  patch(9,tailSurface,([x,y,z],n,u,v)=>{
    const t=v/PI+.5;
    const stripe=smooth(-.21,.21,cos(PI*(t*6.6+.12)))*smooth(.90,.75,t);
    const base=tint([42,51,79],[199,211,222],stripe);
    return [scale(base,.54+.46*smooth(.17,.57,t)),unit(sub(tailPath(t+.05),tailPath(t))),9.3,.83];
  },72900,0,86,138);
  // Front paws taper into three soft toes. The grooves follow the paw surface.
  for(const s of [-1,1]){
    const px=cx+s*69;
    const form=(u,v)=>{
      const [x,y,z]=sphere(u,v);
      const dent=.19*ellipse(abs(x)-.338,y-.79,.085,.70);
      return [px+31*x*(1-.07*y)+s*y*3,205+21.5*y*(1-dent*.7),104+28*z*(1-dent)];
    };
    patch(0,form,([x,y,z],n,u,v)=>{
      const [a,b]=sphere(u,v);
      const seam=ellipse(abs(a)-.34,b-.78,.067,.65);
      let color=tint([79,95,122],[31,42,62],smooth(-1,.48,b));
      color=scale(color,1-.68*seam-.48*ellipse(a+s*.6,b+.7,.69,.44)-.19*smooth(.4,.93,b));
      return [color,[s*.2,1,-.22],3.4,.73];
    },16900,0,80,58);
  }
  const mesh=batch(surface,vertices,indices),groom=batch(strands,hairs);
  const strandsCount=hairs.length/15;
  hairs.length=vertices.length=indices.length=0;
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);


  const pose=new Float32Array(24*16);
  function bone(id,parent,center,rotation,dy=0,sy=1,dz=0){
    const [a,b,c]=rotation;
    const transform=(x,y,z)=>{
      const g=y*cos(a)-z*sin(a),h=z*cos(a)+y*sin(a);
      const u=x*cos(b)+h*sin(b),w=h*cos(b)-x*sin(b);
      return [u*cos(c)-g*sin(c),u*sin(c)+g*cos(c),w];
    };
    const X=transform(1,0,0),Y=transform(0,sy,0),Z=transform(0,0,1);
    const d=add([0,dy,dz],sub(center,transform(center[0],center[1]*sy,center[2])));
    const M=[...X,0,...Y,0,...Z,0,...d,1];
    if(!parent)pose.set(M,id*16);
    else for(let j=0;j<16;j+=4)for(let k=0;k<4;k++){
      let sum=0;
      for(let s=0;s<4;s++)sum+=pose[16*parent+4*s+k]*M[j+s];
      pose[id*16+j+k]=sum;
    }
  }
  const zero=[0,0,0];
  bone(0,0,zero,zero);
  let fence=null;
  function draw({time=0,x=0,y=0,blink=0,smile=0,nod=0,ear=0,wag=0,day=0}){
    if(gl.isContextLost())return 'fallback';
    if(fence){
      const status=gl.clientWaitSync(fence,0,0);
      if(status===gl.TIMEOUT_EXPIRED)return 'busy';
      if(status===gl.WAIT_FAILED)return 'fallback';
      gl.deleteSync(fence);
    }
    const breath=sin(time*PI/2000);
    const tilt=sin(time*PI/4000)*.015;
    const open=1-max(blink,clamp(smile*1.8));
    bone(1,0,[cx,cy+13,cz],[-y*.075+smile*.055-nod*.06,x*.145,-.057+.042*x+tilt+.071*smile],breath*1.42+nod*2.3-smile*5);
    for(let k=0;k<2;k++){
      const s=k*2-1;
      bone(2+k,1,[cx+s*74,cy-36,28],[.085*ear,0,s*(.16*ear+.19*smile)*(!k?1:.55)]);
      const at=[cx+s*46,cy+10,cz+68];
      bone(4+k,1,at,zero,1-open,max(.045,open),open<.12?-650:0);
      bone(6+k,1,at,zero,0,smile>.1?1:-.58,open<.12?0:-650);
    }
    bone(8,0,[262,194,-10],zero,0,1+breath*.019);
    bone(9,0,[295,173,-95],[.047*breath,.065*sin(time*PI/2000+.6),.073*sin(time*PI/2000+.8)-.16*smile-.06*nod-.125*wag]);
    bone(10,1,[cx,cy+50,cz+74],zero,0,max(.04,smile),smile>.28?0:-650);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const gaze=[x*.185,y*.155];
    mesh(pose,gaze,day);groom(pose,gaze,day);
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    return strandsCount;
  }
  return {draw,strandsCount};
}

// Only one frame may be in flight. Avoid blocking the UI or waiting on a GPU fence.
let portrait;
self.onmessage=({data})=>{
  if(data.surface){
    data.surface.addEventListener('webglcontextlost',()=>self.postMessage('fallback'));
    portrait=raccoon3D(data.surface,data.mobile);
  }
  if(!portrait)return self.postMessage('fallback');
  self.postMessage(portrait.draw(data.pose));
};
