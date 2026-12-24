{
/* =========================================================
   Telón de seda: entrada animada de la invitación.
   El nombre y el texto de arriba se leen solos de la portada
   (.names y .hero-kicker): al cambiarlos ahí, se bordan solos.
   Para otra clienta solo se tocan estos dos colores.
   ========================================================= */
const txt=(q,d)=>(document.querySelector(q)?.textContent||d).trim();
const CONFIG={
  nombre:txt('.hero-text .names','Mis XV'),
  arriba:txt('.hero-text .hero-kicker','Mis XV Años'),
  tela:[0.60,0.185,0.235],  // color del satén (RGB lineal, 0 a 1)
  hilo:[1.0,0.56,0.13]      // color del hilo
};
const $=i=>document.getElementById(i),esc=$('introVideo'),cv=$('telonTela');
const avisa=n=>esc.dispatchEvent(new CustomEvent(n));
const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
const gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'});
const N=32,GX=40,GY=80;
const VCOMUN=`#version 300 es
precision highp float;precision highp sampler2D;
uniform float uT,uHW,uE[${N*2}],uZona;uniform sampler2D uOnda;uniform vec2 uCam;uniform float uAsp;uniform vec4 uRect;
float borde(float v,float s){float f=clamp(v,0.,1.)*${N-1}.;int i=int(min(floor(f),${N-2}.));float q=f-float(i);int o=s>0.?${N}:0;
  float a=uE[o+max(i-1,0)],b=uE[o+i],c=uE[o+i+1],d=uE[o+min(i+2,${N-1})];
  return b+.5*q*(c-a+q*(2.*a-5.*b+4.*c-d+q*(3.*(b-c)+d-a)));}
// devuelve posición; pl = altura del pliegue -1..1
vec3 tela(vec2 m,float s,out float pl,out float w){
  float X=m.x,v=m.y;w=borde(v,s);
  float cerr=clamp(w,0.,1.),ap=1.-cerr;
  vec2 c=vec2(s*(uHW-X*1.02),1.08-v*2.16);           // sitio en la tela cerrada
  vec4 o=texture(uOnda,vec2(c.x/(2.*uHW)+.5,c.y/2.16+.5));
  float k=44.,sd=s*1.7;
  float ph=X*k+1.15*sin(X*5.3+sd+v*.9)+.55*sin(v*2.6-uT*.55+X*3.+sd)+.35*sin(v*5.1+uT*.38+X*9.)+sd*2.;
  float f=sin(ph+.5*sin(ph));
  float var=.62+.38*sin(X*7.7+v*1.7+sd*3.+uT*.12);
  vec2 q=(c-uRect.xy)/uRect.zw;float llano=exp(-dot(q*q,q*q))*uZona; // más lisa bajo el bordado
  float a0=.0165*var*(1.-.80*llano);
  float ab=max(0.,1.-cerr*cerr);float a1=.062*ab/sqrt(ab+.12);
  float a=a0+a1*(.72+.28*sin(X*21.+v*4.5+sd+uT*.5));
  float b=1.-llano*.55;
  float z=a*f
    +b*.020*sin(c.x*5.2-c.y*2.6+uT*.42)+b*.012*sin(c.x*9.+c.y*5.4-uT*.63+1.3)
    +b*.007*sin(c.x*4.-c.y*11.+uT*.8)
    +o.x*(1.-ap);
  float rol=-.016*ap*sin(2.*ph)*smoothstep(1.,.93,X/uHW);
  float x=s*(uHW-X*w+rol)-o.y*.05*(1.-ap);
  float y=c.y+ap*.05*smoothstep(.3,1.,v)*(1.+.25*f)-o.z*.05*(1.-ap);
  pl=f*(a/(a+.012));
  return vec3(x,y,z+(s>0.?.002+.010*ap:0.));}
vec3 tela(vec2 m,float s){float a,b;return tela(m,s,a,b);}
vec4 cam(vec3 p){p.xy-=uCam*(p.z*1.2);float d=4.;float w=(d-p.z)/d;return vec4(p.x/uAsp,p.y,-p.z*w*.9,w);}
`;
const VT=VCOMUN+`layout(location=0) in vec2 aM;uniform float uS;
out vec3 vN,vP,vTx;out vec2 vC,vM;out float vPl,vW;
void main(){vec2 m=vec2(aM.x*uHW,aM.y);float pl,w;vec3 p=tela(m,uS,pl,w);const float e=.0035;
  vec3 dx=tela(m+vec2(e,0),uS)-p,dy=tela(m+vec2(0,e),uS)-p;
  vN=normalize(cross(dx,dy))*(uS);vTx=normalize(dx);
  vP=p;vPl=pl;vW=w;vM=aM;vC=vec2(uS*(uHW-m.x*1.02),1.08-m.y*2.16);gl_Position=cam(p);}`;
const LUZ=`
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 sal(vec3 c){return pow(aces(c),vec3(1./2.2));}
// estudio imaginario: dos ventanales suaves y un relleno cálido
float caja(float x,float c,float a,float s){return smoothstep(a+s,a,abs(x-c));}
vec3 estudio(vec3 r,float s){float v=caja(r.x,-.52,.10,s)*smoothstep(-.75,.35,r.y)*1.25+caja(r.x,.62,.05,s)*smoothstep(-.5,.5,r.y)*.75;
  return vec3(1.,.93,.90)*v+vec3(.9,.62,.55)*(.10+.12*smoothstep(-.8,.9,r.y));}
`;
const FT=`#version 300 es
precision highp float;in vec3 vN,vP,vTx;in vec2 vC,vM;in float vPl,vW;out vec4 O;
uniform vec3 uCol,uL;uniform float uSuelta,uAbre,uFade,uHW,uCose,uAsp;uniform sampler2D uSomb;uniform vec4 uTR,uRect;
${LUZ}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec3 N=normalize(vN);if(N.z<0.)N=-N;vec3 T=normalize(vTx);
  // trama finísima
  vec2 tr=vC*vec2(520.,340.);float hilo=sin(tr.x+sin(tr.y)*.6)*.5;float cer=smoothstep(1.4,.3,fwidth(tr.x));
  N=normalize(N+vec3(hilo*.018*cer,0,0));
  vec3 V=normalize(vec3(-vP.xy,4.-vP.z)),L=normalize(uL-vP*.6),H=normalize(L+V);
  float nl=dot(N,L),dif=smoothstep(-.35,1.,nl);dif*=dif;
  float ap=clamp(1.-vW,0.,1.);
  float ao=mix(1.,smoothstep(-1.2,.7,vPl),.55+.33*ap);ao*=1.-.35*ap*smoothstep(.55,0.,vM.x);
  // brillo de satén: alargado a lo largo del pliegue
  float th=dot(T,H),an=sqrt(max(0.,1.-th*th));
  float ny=max(dot(N,H),0.);
  float ancho=pow(an,26.)*pow(ny,2.),fino=pow(an,170.)*pow(ny,7.);
  vec3 R=reflect(-V,N);vec3 env=estudio(R,.30);
  float fr=pow(1.-max(dot(N,V),0.),3.);
  vec3 alb=uCol;
  vec2 zq=(vC-uRect.xy)/(uRect.zw*vec2(1.05,1.12));float zona=exp(-dot(zq*zq,zq*zq))*(1.-smoothstep(.2,1.3,uSuelta));
  float luz=dif*ao*(1.-.42*zona);
  vec3 c=pow(alb,vec3(1.+.55*(1.-luz)))*(.07+1.08*luz);      // sombra más saturada, como la seda real
  vec3 piel=mix(alb,vec3(1.,.80,.80),.55);
  float br=1.-.72*zona;c+=br*piel*ancho*.20*ao+vec3(1.,.88,.86)*fino*.34*ao*br;
  c+=piel*env*(.17+.6*fr)*ao*br;
  c+=alb*fr*.35*ao;
  // hundido y sombra del bordado
  vec2 u=(vC-uTR.xy)/uTR.zw+.5;vec2 ls=vec2(.010,-.012)/uTR.zw;
  float cos1=smoothstep(uCose+.02,uCose-.05,u.x)*(1.-smoothstep(0.,.45,uSuelta-u.x*.75));
  if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){vec2 tu=vec2(u.x,1.-u.y);
    float so=textureLod(uSomb,tu-vec2(ls.x,-ls.y),0.).r*.62+textureLod(uSomb,tu,0.).g*.30;c*=1.-so*cos1;c=mix(c,vec3(.085,.010,.026)*(.45+.8*dif),textureLod(uSomb,tu,0.).b*cos1*.94);}
  // luz cálida que se cuela por la abertura
  float x1=1.-vM.x;c+=vec3(1.,.46,.36)*uAbre*(exp(-x1*30.)*.20+exp(-x1*7.)*.07);
  vec2 g=vP.xy*vec2(1./max(uAsp,.6),1.);c*=1.12-.42*smoothstep(.25,1.5,length(g-vec2(-.12,.25)));
  c+=(h(gl_FragCoord.xy)-.5)*.010;
  O=vec4(sal(c*1.05)*uFade,1.);}`;
// hilo del bordado, una puntada por instancia
const VH=VCOMUN+`layout(location=0) in vec2 aQ;layout(location=1) in vec4 aAB;layout(location=2) in vec3 aO; // orden, azar, grosor
uniform float uCose,uSuelta;out float vE,vL,vA,vZ;out vec3 vN,vB,vD,vP;
vec2 mat(vec2 c,float s){return vec2((uHW-s*c.x)/1.02,(1.08-c.y)/2.16);}
void main(){vec2 a=aAB.xy,b=aAB.zw,d=b-a;float len=length(d);d/=len;vec2 n=vec2(-d.y,d.x);
  float crece=clamp((uCose-aO.x)*42.,0.,1.);
  float s=(a.x+b.x)*.5>0.?1.:-1.;float t=aQ.x;
  float r=clamp((uSuelta-aO.x*.75-aO.y*.35)/1.5,0.,1.);
  vec2 c0=mix(a,b,.5);vec2 m=mat(c0,s);vec3 p0=tela(m,s);const float e=.003;
  vec3 dx=(tela(m+vec2(e,0),s)-p0)/e,dy=(tela(m+vec2(0,e),s)-p0)/e;
  vec3 N=normalize(cross(dx,dy))*s;if(N.z<0.)N=-N;
  vec2 l=mix(a,b,t*crece);vec3 pc=tela(mat(l,s),s);
  vec3 D=normalize((dx*(-s*d.x/1.02))+dy*(-d.y/2.16));vec3 B=normalize(cross(N,D));
  float af=sin(3.14159*clamp(t,0.,1.));
  vec3 p=pc+N*(.0045+af*min(.0075,len*.16))+B*aQ.y*aO.z*(.62+.38*pow(af,.4));
  // al soltarse: el hilo se despega, se enrosca y sube
  if(r>0.){float g=aO.y*6.283,q=r*r;vec3 ce=p0+N*.02;float an=r*(3.+5.*aO.y)*(aO.y>.5?1.:-1.);
    vec2 dd=vec2(cos(an)*d.x-sin(an)*d.y,sin(an)*d.x+cos(an)*d.y);
    vec3 v=vec3(sin(g*3.+r*4.)*.16*r+ce.x*.35*q,.10*r+.42*q*(.4+aO.y),.25*r);
    float lz=len*(1.-.65*r);vec3 q3=ce+v+vec3(dd*(t-.5)*lz,0)+vec3(vec2(-dd.y,dd.x)*(aQ.y*aO.z*(1.-.5*r)+sin(t*3.14)*.010*r*(aO.y-.5)),0);
    p=mix(p,q3,smoothstep(0.,.12,r));N=normalize(mix(N,vec3(sin(an*2.),cos(an),1.),r));D=vec3(dd,0);B=vec3(-dd.y,dd.x,0);}
  vE=aQ.y;vL=t*len;vA=(crece>0.?1.:0.)*(1.-smoothstep(.55,1.,r));vZ=r;vN=N;vB=B;vD=D;vP=p;
  gl_Position=crece>0.?cam(p):vec4(2,2,2,1);}`;
const FH=`#version 300 es
precision highp float;in float vE,vL,vA,vZ;in vec3 vN,vB,vD,vP;out vec4 O;uniform vec3 uHilo,uL;uniform float uFade,uT;
${LUZ}
void main(){vec3 N=normalize(vN*sqrt(max(.02,1.-vE*vE))+vB*vE);
  float tw=sin(vL*1500.+vE*2.6);N=normalize(N+vD*tw*.16);
  vec3 V=normalize(vec3(-vP.xy,4.-vP.z)),L=normalize(uL-vP*.6),H=normalize(L+V);
  float d=max(dot(N,L),0.),th=dot(normalize(vD),H),an=sqrt(max(0.,1.-th*th));
  vec3 env=estudio(reflect(-V,N),.22);
  vec3 c=uHilo*(.20+.74*d)*(1.-.40*vE*vE);
  c+=vec3(1.,.80,.42)*(pow(an,60.)*pow(max(dot(N,H),0.),5.)*1.15+env*.36);
  c*=.9+.1*tw;c+=vec3(1.,.72,.3)*vZ*.9;
  O=vec4(sal(c)*uFade,1.)*vA;}`;
// polvo de oro
const VP=VCOMUN+`layout(location=0) in vec4 aP;layout(location=1) in float aO;uniform float uSuelta,uDpr;out float vA,vC;
void main(){float t=(uSuelta-aO*.75-aP.z*.5)/(2.2+2.6*aP.w);vec3 p=vec3(aP.xy,.05);
  float g=aP.z*40.;p.x+=aP.x*.9*t+.10*sin(g+t*5.)*t+(aP.w-.5)*.5*t;p.y+=.75*t*(.3+aP.w)-.42*t*t+.05*sin(g*2.+t*7.);p.z+=t*.6*aP.z;
  vA=(t>0.&&t<1.)?smoothstep(0.,.06,t)*pow(1.-t,1.4)*(.45+.55*sin(g+uSuelta*(6.+9.*aP.w))):0.;vC=aP.w;
  gl_Position=vA>0.?cam(p):vec4(2,2,2,1);gl_PointSize=uDpr*(1.6+7.*aP.z*aP.z*aP.z)*(1.+.8*t);}`;
const FP=`#version 300 es
precision highp float;in float vA,vC;out vec4 O;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);
  float a=(exp(-r*5.)+.9*exp(-r*30.))*smoothstep(1.,.6,r)*max(vA,0.);O=vec4(mix(vec3(1.,.74,.36),vec3(1.,.90,.72),vC)*a,a*.15);}`;
// sombra que el telón deja sobre la foto
const VS=VCOMUN+`layout(location=0) in vec2 aM;uniform float uS;out float vQ,vY;
void main(){float w=borde(aM.y,uS);vQ=aM.x;vY=w;gl_Position=vec4(uS*(uHW-uHW*w+.05-aM.x*.34)/uAsp,1.08-aM.y*2.16-.02,.98,1.);}`;
const FS=`#version 300 es
precision highp float;in float vQ,vY;out vec4 O;void main(){float a=.72*pow(1.-vQ,2.2)*smoothstep(1.03,.9,vY);O=vec4(.09*a,.02*a,.04*a,a);}`;

if(!gl){esc.classList.add('sin-webgl'); // teléfono sin WebGL2: telón liso con cierre simple
  const n=document.createElement('div');n.className='telon-nombre';n.innerHTML='<small></small><b></b>';n.children[0].textContent=CONFIG.arriba;n.children[1].textContent=CONFIG.nombre;esc.append(n);esc.classList.add('cosido');window.telon={};esc.addEventListener('click',()=>{esc.classList.add('abierto');cv.style.opacity=0;avisa('telon:abre');avisa('telon:portada');setTimeout(()=>avisa('telon:fin'),1500)},{once:true});
}else{
const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error(gl.getProgramInfoLog(p));const c={};return{p,u:n=>n in c?c[n]:c[n]=gl.getUniformLocation(p,n)}};
const PT=prog(VT,FT),PH=prog(VH,FH),PP=prog(VP,FP),PS=prog(VS,FS);
const buf=(d,t=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b};
const malla=(nx,ny)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);const a=new Float32Array((nx+1)*(ny+1)*2),ix=new Uint32Array(nx*ny*6);let k=0;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){a[k++]=i/nx;a[k++]=j/ny}k=0;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const q=j*(nx+1)+i;ix.set([q,q+1,q+nx+1,q+1,q+nx+2,q+nx+1],k);k+=6}
  buf(a);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buf(ix,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{v,n:ix.length}};
const tex=(u)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);for(const p of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t};
const tOnda=tex(0),tSomb=tex(1);
const sombra=malla(1,40);let paño,hilo,polvo,HW,asp,dpr,esc1=1,TR=[0,0,1,1],RE=[0,0,1,1];

/* --- bordado: el texto se convierte en puntadas reales --- */
function bordar(){
  const ancho=Math.min(HW*2*.84,1.25),S=1500/Math.max(ancho,.8),W=Math.round(ancho*1.12*S),H=Math.round(ancho*.78*S);
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});
  g.fillStyle=g.strokeStyle='#fff';g.textAlign='center';g.lineJoin=g.lineCap='round';
  const cx=W/2;let f=W*.36;const fu=z=>'700 '+z+'px "Playfair Display", serif';g.font=fu(f);f*=Math.min(1,W*.86/g.measureText(CONFIG.nombre).width);f=Math.min(f,H*.52);
  g.font=fu(f);const base=H*.74;g.fillText(CONFIG.nombre,cx,base);g.lineWidth=f*.022;g.strokeText(CONFIG.nombre,cx,base);
  const D1=g.getImageData(0,0,W,H).data;g.clearRect(0,0,W,H);const f2=W*.098;g.font='700 '+f2+'px "Playfair Display"';g.letterSpacing=f2*.05+'px';const yb=base-f*1.02;g.lineWidth=f2*.03;g.fillText(CONFIG.arriba,cx,yb);g.strokeText(CONFIG.arriba,cx,yb);
  const mw=g.measureText(CONFIG.arriba).width/2;g.letterSpacing='0px';
  // corona
  const D2=g.getImageData(0,0,W,H).data;g.clearRect(0,0,W,H);
  const k=W*.075,ky=yb-f2*1.55;g.beginPath();g.moveTo(cx-k,ky);
  const pt=[[-1.15,-.78],[-.62,-.34],[-.55,-1.02],[-.24,-.42],[0,-1.32],[.24,-.42],[.55,-1.02],[.62,-.34],[1.15,-.78],[1,0]];for(const[x,y]of pt)g.lineTo(cx+x*k,ky+y*k);g.closePath();g.fill();
  g.fillRect(cx-k,ky+k*.10,2*k,k*.15);for(const[x,y]of[[-1.15,-.78],[-.55,-1.02],[0,-1.32],[.55,-1.02],[1.15,-.78]]){g.beginPath();g.arc(cx+x*k,ky+(y-.09)*k,k*.115,0,7);g.fill()}
  const yc=.13,D3=g.getImageData(0,0,W,H).data;let D;const on=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&D[((y|0)*W+(x|0))*4+3]>120;
  const ang=.40,dx=Math.cos(ang),dy=Math.sin(ang),nx=-dy,ny=dx,R=Math.hypot(W,H)/2,mx=.050*S,L=[];let gr;
  const pon=(o,a,b)=>{const j=()=>(Math.random()-.5)*.7;const P=(t,q)=>[(W/2+nx*o+dx*t+q-W/2)/S,yc-(H/2+ny*o+dy*t-H/2)/S];const A=P(a-1.5,j()),B=P(b+1.5,j());L.push([...A,...B,gr])};
  for(const[dd,paso,gg]of[[D1,.0031*S,.0026],[D2,.0023*S,.0019],[D3,.0030*S,.0025]]){D=dd;gr=gg;for(let o=-R,r=0;o<R;o+=paso,r++){let ini=null;for(let t=-R;t<=R;t++){const v=on(W/2+nx*o+dx*t,H/2+ny*o+dy*t);
      if(v&&ini===null)ini=t;if(!v&&ini!==null){const l=t-ini;if(l>2){const n=Math.max(1,Math.ceil(l/mx));let a=ini;for(let i=1;i<=n;i++){let b=i===n?t:ini+l*i/n+((r%3)-1)*mx*.22;pon(o,a,b);a=b}}ini=null}}}}
  g.putImageData(new ImageData(D1.map((v,i)=>Math.max(v,D2[i],D3[i])),W,H),0,0);
  const A2=ancho*1.12;L.sort((a,b)=>(a[0]+a[2])-(b[0]+b[2]));
  const d=new Float32Array(L.length*7);L.forEach((l,i)=>{const o=((l[0]+l[2])/2/A2+.5)*.98+(Math.random()-.5)*.012;d.set([l[0],l[1],l[2],l[3],Math.max(0,o),Math.random(),l[4]],i*7)});
  if(hilo){gl.deleteBuffer(hilo.b);gl.deleteVertexArray(hilo.v)}
  const v=gl.createVertexArray();gl.bindVertexArray(v);const q=[];for(let i=0;i<=6;i++)q.push(i/6,-1,i/6,1);buf(new Float32Array(q));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const b=buf(d);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,0);gl.vertexAttribDivisor(1,1);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,28,16);gl.vertexAttribDivisor(2,1);
  hilo={v,b,n:L.length};
  const np=900,pd=new Float32Array(np*5);for(let i=0;i<np;i++){const l=L[Math.random()*L.length|0]||[0,0,0,0];pd.set([l[0],l[1],Math.random(),Math.random(),(l[0]/A2+.5)],i*5)}
  const vp=gl.createVertexArray();gl.bindVertexArray(vp);buf(pd);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.FLOAT,false,20,16);gl.bindVertexArray(null);polvo={v:vp,n:np};
  // mapa de sombra: R = contacto, G = halo ancho (difuminado propio: Safari no tiene ctx.filter)
  const w2=W>>1,h2=H>>1;const s=document.createElement('canvas');s.width=w2;s.height=h2;const sg=s.getContext('2d');sg.drawImage(c,0,0,w2,h2);const sd=sg.getImageData(0,0,w2,h2).data;
  const bl=(src,r)=>{let a=src;for(let it=0;it<2;it++)for(const[st,n,ot,m]of[[1,w2,w2,h2],[w2,h2,1,w2]]){const o=new Float32Array(a.length);for(let j=0;j<m;j++){let ac=0;for(let i=-r;i<n;i++){if(i+r<n)ac+=a[j*ot+(i+r)*st];if(i-r-1>=0)ac-=a[j*ot+(i-r-1)*st];if(i>=0)o[j*ot+i*st]=ac/(2*r+1)}}a=o}return a};
  const m0=new Float32Array(w2*h2);for(let i=0;i<m0.length;i++)m0[i]=sd[i*4+3]/255;const b0=bl(m0,3),b1=bl(m0,5),b2=bl(m0,24),o8=new Uint8Array(w2*h2*4);for(let i=0;i<m0.length;i++){o8[i*4]=b1[i]*255;o8[i*4+2]=Math.min(1,Math.max(0,b0[i]*5-.35))*255;o8[i*4+1]=Math.min(1,b2[i]*1.6)*255}
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tSomb);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w2,h2,0,gl.RGBA,gl.UNSIGNED_BYTE,o8);
  TR=[0,yc,W/S,H/S];RE=[0,yc,W/S*.60,H/S*.52];
}
let WW=0;
function medir(){const w=esc.clientWidth,h=esc.clientHeight;dpr=Math.min(devicePixelRatio||1,2)*esc1;cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);asp=w/h;const nHW=asp*1.07;
  if(!paño||Math.abs(nHW-HW)>.004){HW=nHW;const nx=Math.min(300,Math.max(120,Math.round(HW*230)));if(!paño||paño.nx!==nx){paño=malla(nx,150);paño.nx=nx}if(w!==WW)bordar();WW=w}}

/* --- física: orilla del telón (cadena con peso) y ondas en la tela --- */
let vista=false,T=0,tAbre=-1,cose,E=new Float32Array(N*2),VE=new Float32Array(N*2),H0,H1,sub=new Float32Array(GX*GY*4),dedo=null,sigSoplo;
function reinicio(){T=0;tAbre=-1;cose=quieto?1.1:-.02;E.fill(1.02);VE.fill(0);H0=new Float32Array(GX*GY);H1=new Float32Array(GX*GY);sigSoplo=2;dedo=null;}
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*x*(x*(x*6-15)+10)};
function empuja(x,y,r,f){for(let j=1;j<GY-1;j++)for(let i=1;i<GX-1;i++){const X=(i/(GX-1)-.5)*2*HW-x,Y=(j/(GY-1)-.5)*2.16-y,q=(X*X+Y*Y)/(r*r);if(q<14)H0[j*GX+i]+=f*Math.exp(-q)}}
function paso(dt){ // dt = 1/120
  T+=dt;if(cose<1.1&&T>.7)cose+=dt/3.4*(.75+.5*Math.sin(Math.min(1,Math.max(0,cose))*3.14));
  if(cose>=1.02&&tAbre<0)esc.classList.add('cosido');
  if(tAbre>=0){const t=T-tAbre-.75;for(let s=0;s<2;s++)for(let i=0;i<N;i++){const k=s*N+i,v=i/(N-1),des=s*.07;
      const ti=t-des-(.26*Math.abs(v-.5));const m=1.02-.76*sm(0,1.75,ti)-.62*sm(2.35,4.3,ti);
      const fu=26+60*Math.exp(-Math.pow((v-.5)/.16,2))+40*Math.exp(-Math.pow(v/.1,2));
      const a=E[k-(i?1:0)],b=E[k+(i<N-1?1:0)];
      let F=fu*(m-E[k])+620*(a+b-2*E[k])-(6.2-2.2*v)*VE[k];VE[k]+=F*dt}
    for(let k=0;k<N*2;k++)E[k]+=VE[k]*dt;
    if(t>0&&!vista){vista=true;avisa('telon:portada')}}
  if(dedo)empuja(dedo.x,dedo.y,.10,(-.055-H0[idx(dedo.x,dedo.y)])*.16);
  if(T>sigSoplo&&tAbre<0&&!quieto){sigSoplo=T+2.2+Math.random()*2.5;const lado=Math.random()<.5?-1:1;empuja(lado*HW*.8,-.75+Math.random()*.8,.26,.020)}
}
const idx=(x,y)=>Math.min(GY-2,Math.max(1,Math.round((y/2.16+.5)*(GY-1))))*GX+Math.min(GX-2,Math.max(1,Math.round((x/(2*HW)+.5)*(GX-1))));
function ondas(){const cx=.5*Math.min(1,Math.pow(.92/(2*HW),2)*1.),cy=.30;for(let j=1;j<GY-1;j++)for(let i=1;i<GX-1;i++){const k=j*GX+i,h=H0[k];H1[k]=(h+(h-H1[k])*.978+cx*.6*(H0[k-1]+H0[k+1]-2*h)+cy*(H0[k-GX]+H0[k+GX]-2*h))*.994}const t=H0;H0=H1;H1=t}
function subir(){const ex=GX/(2*HW)/2,ey=GY/2.16/2;for(let j=0;j<GY;j++)for(let i=0;i<GX;i++){const k=j*GX+i,q=k*4;sub[q]=H0[k];sub[q+1]=(H0[k+(i<GX-1)]-H0[k-(i>0)])*ex;sub[q+2]=(H0[k+(j<GY-1?GX:0)]-H0[k-(j?GX:0)])*ey}
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tOnda);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,GX,GY,0,gl.RGBA,gl.FLOAT,sub)}

let mx=0,my=0,sx=0,sy=0;
function pintar(){
  gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  let cerrado=-9;for(let k=0;k<N*2;k++)cerrado=Math.max(cerrado,E[k]);
  const suelta=tAbre<0?0:T-tAbre,luz=[-1.5+sx*.9+Math.sin(T*.45)*.45,1.5+sy*.5,3.1],fade=quieto?1:sm(0,1.1,T);
  const comun=p=>{gl.useProgram(p.p);gl.uniform1f(p.u('uT'),quieto?0:T);gl.uniform1f(p.u('uHW'),HW);gl.uniform1fv(p.u('uE[0]'),E);gl.uniform1i(p.u('uOnda'),0);gl.uniform1f(p.u('uAsp'),asp);gl.uniform2f(p.u('uCam'),sx*.12,sy*.10);gl.uniform4fv(p.u('uRect'),RE);gl.uniform1f(p.u('uZona'),1-sm(.3,1.6,suelta));gl.uniform3fv(p.u('uL'),luz);gl.uniform1f(p.u('uFade'),fade);gl.uniform1f(p.u('uCose'),cose);gl.uniform1f(p.u('uSuelta'),suelta)};
  if(cerrado>-.12){
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);
    if(tAbre>=0){comun(PS);gl.bindVertexArray(sombra.v);for(const s of[-1,1]){gl.uniform1f(PS.u('uS'),s);gl.drawElements(gl.TRIANGLES,sombra.n,gl.UNSIGNED_INT,0)}}
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);comun(PT);gl.uniform3fv(PT.u('uCol'),CONFIG.tela);gl.uniform1i(PT.u('uSomb'),1);gl.uniform4fv(PT.u('uTR'),TR);gl.uniform1f(PT.u('uAbre'),sm(.6,1.5,suelta));
    gl.bindVertexArray(paño.v);for(const s of[-1,1]){gl.uniform1f(PT.u('uS'),s);gl.drawElements(gl.TRIANGLES,paño.n,gl.UNSIGNED_INT,0)}
  }
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  if(suelta<3.2){comun(PH);gl.uniform3fv(PH.u('uHilo'),CONFIG.hilo);gl.bindVertexArray(hilo.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,14,hilo.n)}
  if(suelta>0&&suelta<7){gl.disable(gl.DEPTH_TEST);comun(PP);gl.uniform1f(PP.u('uDpr'),dpr);gl.bindVertexArray(polvo.v);gl.drawArrays(gl.POINTS,0,polvo.n)}
  gl.bindVertexArray(null)}

let ac=0,oc=0;
function avanza(dt){ac+=dt;while(ac>=1/120){paso(1/120);ac-=1/120;if(++oc%2===0)ondas()}sx+=(mx-sx)*Math.min(1,dt*3);sy+=(my-sy)*Math.min(1,dt*3);subir()}
let ant=0,len=0,cu=0,prueba=location.hash==='#prueba';
function cuadro(n){if(prueba)return;const dt=Math.min(.05,(n-ant)/1000||.016);ant=n;
  if(tAbre<0||T-tAbre<7.5){avanza(dt);pintar();len+=dt;if(++cu===40){if(len/cu>.026&&esc1>.7){esc1*=.8;medir()}len=cu=0}}
  else{avisa('telon:fin');return}
  requestAnimationFrame(cuadro)}
function abrir(){if(tAbre>=0||T<.8)return;tAbre=T;dedo=null;if(cose<1.1)cose=1.1;esc.classList.add('abierto');empuja(0,.1,.3,-.03);avisa('telon:abre')}
const mundo=e=>({x:(e.clientX/esc.clientWidth*2-1)*asp,y:1-e.clientY/esc.clientHeight*2});
let ini=null;
cv.addEventListener('pointerdown',e=>{dedo=mundo(e);ini={x:e.clientX,y:e.clientY,t:performance.now(),m:0};try{cv.setPointerCapture(e.pointerId)}catch{}});
cv.addEventListener('pointermove',e=>{mx=e.clientX/esc.clientWidth*2-1;my=1-e.clientY/esc.clientHeight*2;if(ini){ini.m=Math.max(ini.m,Math.hypot(e.clientX-ini.x,e.clientY-ini.y));dedo=mundo(e)}});
let toque=false;
cv.addEventListener('pointerup',()=>{toque=!!ini&&ini.m<12&&performance.now()-ini.t<600;ini=dedo=null});
cv.addEventListener('click',()=>{if(toque)abrir()}); // en click: es donde iPhone deja arrancar la música
cv.addEventListener('pointercancel',()=>{ini=dedo=null});
$('telonAbrir').addEventListener('click',abrir);
addEventListener('resize',medir);
cv.addEventListener('webglcontextlost',()=>{if(!cv.isConnected)return;cv.style.display='none';if(tAbre<0){esc.addEventListener('click',()=>avisa('telon:abre'),{once:true})}avisa('telon:portada')});
Promise.race([Promise.all([document.fonts.load('700 80px "Playfair Display"',CONFIG.nombre+CONFIG.arriba)]),new Promise(r=>setTimeout(r,3000))]).then(()=>{medir();reinicio();esc.classList.add('con-tela');window.telon={avanza,pintar,abrir,toca:(x,y)=>dedo=x===null?null:{x,y},est:()=>({hilos:hilo.n,HW})};requestAnimationFrame(cuadro)});
}
}
