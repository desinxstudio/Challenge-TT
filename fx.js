export function FX(c){
const {THREE,R,scene,cam,S,at,L,ground,roadMesh,sun,hemi,sky,keys,garage,flash,state,restartKey}=c;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp,rand=(a,b)=>a+Math.random()*(b-a);
const std=o=>new THREE.MeshStandardMaterial(o),mesh=(g,m,p=scene,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
const inst=(g,m,n)=>{const o=new THREE.InstancedMesh(g,m,n);o.frustumCulled=false;scene.add(o);return o},D=new THREE.Object3D();
const put=(im,i,p,ry,sx=1,sy=1,sz=1,rx=0,rz=0)=>{D.position.copy(p);D.rotation.set(rx,ry,rz);D.scale.set(sx,sy,sz);D.updateMatrix();im.setMatrixAt(i,D.matrix);im.instanceMatrix.needsUpdate=true};
const canvas=(w,h,f)=>{const e=document.createElement('canvas');e.width=w;e.height=h;f&&f(e.getContext('2d'));return e};
const road=(s,d,y=0)=>{const q=at(s);return q.p.clone().addScaledVector(q.r,d).add(V(0,y,0))};

/* 1 hard surface: clearcoat paint and bevelled aero parts */
const carbon=std({color:0x15171a,metalness:.6,roughness:.35}),steel=std({color:0xb9bec4,metalness:1,roughness:.25}),red=std({color:0x330000,emissive:0xff1500,emissiveIntensity:1});
const wing=new THREE.Shape([[0,0],[.2,.015],[.17,.05],[.03,.035]].map(a=>new THREE.Vector2(...a)));
const wingG=new THREE.ExtrudeGeometry(wing,{depth:.015,bevelThickness:.006,bevelSize:.006,bevelSegments:2}).rotateY(-Math.PI/2);
garage.forEach(g=>{g.children[0].traverse(o=>{if(!o.isMesh)return;const p=new THREE.MeshPhysicalMaterial();THREE.MeshStandardMaterial.prototype.copy.call(p,o.material);
p.defines={STANDARD:'',PHYSICAL:''};p.clearcoat=1;p.clearcoatRoughness=.08;p.roughness=Math.min(p.roughness,.45);o.material=p});
for(const x of[-1,1]){const w=mesh(wingG,carbon,g,x*.27,.72,-.62);w.scale.x=4;w.rotation.z=x*.2;
mesh(new THREE.CylinderGeometry(.055,.075,.42,20).rotateX(Math.PI/2),steel,g,.17*x,.66,.72)}
mesh(new THREE.BoxGeometry(.12,.035,.03),red,g,0,.82,.86);
g.userData.wheels.forEach(w=>{for(const x of[-.09,.09])mesh(new THREE.TorusGeometry(.15,.022,4,32).rotateY(Math.PI/2),steel,w,x)})});

/* 3 procedural town */
const win=new THREE.CanvasTexture(canvas(128,128,g=>{g.fillStyle='#d8cfc0';g.fillRect(0,0,128,128);for(let y=10;y<128;y+=32)for(let x=10;x<128;x+=30){g.fillStyle='#26333d';g.fillRect(x,y,16,20)}}));
const lit=new THREE.CanvasTexture(canvas(128,128,g=>{g.fillStyle='#000';g.fillRect(0,0,128,128);g.fillStyle='#ffc56b';for(let y=10;y<128;y+=32)for(let x=10;x<128;x+=30)if(Math.random()<.45)g.fillRect(x,y,16,20)}));
win.colorSpace=lit.colorSpace=THREE.SRGBColorSpace;
const wallM=std({map:win,emissiveMap:lit,emissive:0xffffff,emissiveIntensity:0});
const blocks=inst(new THREE.BoxGeometry(1,1,1).translate(0,.5,0),wallM,160),roofs=inst(new THREE.ConeGeometry(.75,1,4).rotateY(Math.PI/4).translate(0,.5,0),std({color:0x7a3b2e}),160);
let n=0;for(let s=30;s<L&&n<160;s+=14)for(const side of[-1,1]){const p=road(s,side*rand(20,38)),w=rand(6,10),h=rand(5,15),y=ground(p.x,p.z);
if(n>=160||y<-50||Math.abs(y-p.y)>8||S.some((a,i)=>i%6==0&&Math.hypot(a.p.x-p.x,a.p.z-p.z)<17))continue;p.y=y-1;const r=-at(s).th;
put(blocks,n,p,r,w,h,w);put(roofs,n,p.add(V(0,h,0)),r,w,rand(2,4),w);blocks.setColorAt(n,new THREE.Color().setHSL(rand(0,.12),.4,rand(.6,.85)));n++}
blocks.count=roofs.count=n;

/* 6 street lamps, headlight, day/night */
const bulb=std({color:0x222222,emissive:0xffd9a0,emissiveIntensity:0}),nl=Math.floor(L/45),poles=inst(new THREE.CylinderGeometry(.07,.1,5,8),carbon,nl),heads=inst(new THREE.SphereGeometry(.22,8,6),bulb,nl),lampP=[];
for(let i=0;i<nl;i++){const d=i%2?5.8:-5.8;put(poles,i,road(i*45,d,2.5),0);lampP.push(road(i*45,d,5));put(heads,i,lampP[i],0)}
const lamps=[0,1,2,3].map(()=>{const l=new THREE.PointLight(0xffc37a,0,35,1.6);scene.add(l);return l});
const head=new THREE.SpotLight(0xeaf2ff,0,90,.5,.6,1.2);scene.add(head,head.target);
let night=false;function light(){sun.intensity=night?.25:2.4;sun.color.set(night?0x7d9cff:0xffe7c4);hemi.intensity=night?.15:.7;scene.environmentIntensity=night?.12:.7;
sky.visible=!night;scene.background=new THREE.Color(0x060a14);scene.fog.color.set(night?0x070b14:0x8d9ca8);wallM.emissiveIntensity=night?1.4:0;bulb.emissiveIntensity=night?5:0}

/* 5 rain and wet reflections */
const cube=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType}),probe=new THREE.CubeCamera(.5,900,cube);scene.add(probe);
const puddle=new THREE.CanvasTexture(canvas(256,256,g=>{g.fillStyle='#666';g.fillRect(0,0,256,256);g.fillStyle='#080808';for(let i=0;i<45;i++){g.beginPath();g.ellipse(rand(20,236),rand(20,236),rand(4,18),rand(8,35),0,0,7);g.fill()}}));puddle.wrapS=puddle.wrapT=THREE.RepeatWrapping;
const rm=roadMesh.material;Object.assign(rm,{envMap:cube.texture,roughnessMap:puddle});
const drops=2500,rp=new Float32Array(drops*6),rg=new THREE.BufferGeometry();for(let i=0;i<drops;i++){const x=rand(-25,25),y=rand(0,18),z=rand(-25,25);rp.set([x,y,z,x,y+.5,z],i*6)}
rg.setAttribute('position',new THREE.BufferAttribute(rp,3));const rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xbdd2e6,transparent:true,opacity:.35}));rain.frustumCulled=false;scene.add(rain);
let wet=true;function weather(){rain.visible=wet;rm.roughness=wet?.3:.92;rm.metalness=wet?.35:0;rm.envMapIntensity=wet?1.3:.3;rm.color.set(wet?0x8890a0:0xffffff);rm.needsUpdate=true}
light();weather();

/* 4 traffic that swerves */
const glass=std({color:0x10202c,roughness:.05,metalness:.8});
const cars=[0xc8362c,0x2f6fb5,0xe8e4da,0xe0a020,0x2e8b57,0x777d86].map((col,i)=>{const g=new THREE.Group(),m=std({color:col,metalness:.5,roughness:.25});scene.add(g);
mesh(new THREE.BoxGeometry(1.8,.6,4),m,g,0,.65,0);mesh(new THREE.BoxGeometry(1.6,.55,2),glass,g,0,1.2,.3);
for(const x of[-.85,.85]){for(const z of[-1.3,1.3])mesh(new THREE.CylinderGeometry(.36,.36,.25,16).rotateZ(Math.PI/2),carbon,g,x,.36,z);mesh(new THREE.BoxGeometry(.3,.15,.05),red,g,x*.7,.75,2)}return{g,i}});

/* 7 fracturing roadblock */
const BS=420,NB=240,debris=inst(new THREE.BoxGeometry(.6,.3,.35),std({roughness:.7}),NB);let bits=[],broken=false;
function build(){broken=false;const q=at(BS),ry=-q.th;bits=[];for(let i=0;i<NB;i++){const col=i%20,row=i/20|0,p=road(BS,-5.9+col*.62+(row%2)*.2,.16+row*.31);bits.push({p,v:V(),w:V(),a:V(0,ry,0),f:p.y-.16-row*.31+.15});debris.setColorAt(i,new THREE.Color((col+row>>1)%2?0xf2f2f2:0xd8261c));put(debris,i,p,ry)}debris.instanceColor.needsUpdate=true}

/* 8 ray-marched fire */
const fm=()=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.BackSide,uniforms:{t:{value:0},k:{value:1}},
vertexShader:`varying vec3 o,d;void main(){o=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;d=position-o;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`uniform float t,k;varying vec3 o,d;
float h(vec3 p){return fract(sin(dot(p,vec3(17.1,31.7,11.3)))*43758.5);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1)),f.x),f.y),f.z);}
void main(){vec3 r=normalize(d),a=(-.5-o)/r,b=(.5-o)/r,m=min(a,b),x=max(a,b);float s=max(max(max(m.x,m.y),m.z),0.),e=min(min(x.x,x.y),x.z),st=(e-s)/28.;vec4 c=vec4(0);
for(int i=0;i<28;i++){vec3 p=o+r*(s+st*float(i));vec3 q=p*6.-vec3(0,t*5.,0);float f=n(q)*.65+n(q*2.3)*.35;float dn=clamp((.5-length(p)+(f-.5)*.55)*5.,0.,1.)*k;
vec3 col=mix(vec3(.08),mix(vec3(2.5,.25,0),vec3(5,3,.6),smoothstep(.45,.75,f)),smoothstep(.3,.55,f));float al=dn*st*9.;c.rgb+=(1.-c.a)*col*al;c.a+=(1.-c.a)*al;if(c.a>.95)break;}
if(c.a<.01)discard;gl_FragColor=vec4(c.rgb/c.a,c.a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const fires=[0,1,2,3,4].map(()=>{const o=mesh(new THREE.BoxGeometry(1,1,1),fm());o.visible=false;return o});
const boom=new THREE.PointLight(0xff7a22,0,80,1.4);scene.add(boom);let blast=-1,caught=false;

/* 9 speed blur */
const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4}),size=V();
const blur=new THREE.ShaderMaterial({uniforms:{m:{value:rt.texture},a:{value:0}},depthTest:false,vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0,1);}`,
fragmentShader:`uniform sampler2D m;uniform float a;varying vec2 u;void main(){vec2 v=u-vec2(.5,.52);float k=a*smoothstep(.08,.6,length(v));vec4 c=vec4(0);for(int i=0;i<16;i++)c+=texture2D(m,u-v*k*float(i)/15.);gl_FragColor=c/16.;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const post=new THREE.Scene(),oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);post.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),blur));

/* 10 dashboard and controller */
const hud=canvas(520,520);hud.style.cssText='position:fixed;right:8px;bottom:8px;width:min(260px,38vw);pointer-events:none';document.body.append(hud);
document.head.insertAdjacentHTML('beforeend','<style>#spd,#rev{display:none}@media(pointer:coarse){canvas+canvas{bottom:100px!important}}</style>');
const h=hud.getContext('2d');
function dash(st){const k=st.v*3.6,gear=1+[18,31,43,55,67].filter(x=>st.v>x).length,lo=[0,18,31,43,55,67][gear-1],rpm=clamp((st.v-lo)/([18,31,43,55,67,85][gear-1]-lo),0,1)*.6+.35;
h.clearRect(0,0,520,520);h.fillStyle='#0a0f14cc';h.beginPath();h.arc(260,260,245,0,7);h.fill();h.lineWidth=26;
for(let i=0;i<40;i++){const a=2.36+i*.1178;h.strokeStyle=i/40<rpm?(i>33?'#ff3b2f':'#ffd23f'):'#ffffff1c';h.beginPath();h.arc(260,260,215,a,a+.085);h.stroke()}
h.textAlign='center';h.fillStyle='#fff';h.font="italic 800 170px 'Barlow Condensed'";h.fillText(k|0,255,300);h.font="700 40px 'Barlow Condensed'";h.fillText('km/h',260,350);h.fillStyle='#ffd23f';h.font="800 70px 'Barlow Condensed'";h.fillText(gear,260,450);
h.fillStyle='#59e08a';h.fillRect(130,380,110*(st.gas||0),12);h.fillStyle='#ff5a4d';h.fillRect(280,380,110*(st.brk||0),12)}
let was=[];function pad(){const p=[...navigator.getGamepads?.()||[]].find(Boolean);if(!p){keys.ax=keys.pg=keys.pb=keys.pt=0;return null}
const b=i=>p.buttons[i]?.value||0,x=p.axes[0];keys.ax=Math.abs(x)>.12?x:0;keys.pg=b(7);keys.pb=b(6);keys.pt=b(0)||b(5);
for(const[i,code]of[[3,'KeyC'],[9,restartKey],[2,'KeyN'],[1,'KeyT']])if(b(i)&&!was[i])dispatchEvent(new KeyboardEvent('keydown',{code}));was=p.buttons.map(q=>q.value);return p}
const rumble=(p,s,ms=80)=>p?.vibrationActuator?.playEffect('dual-rumble',{duration:ms,strongMagnitude:s,weakMagnitude:s});
addEventListener('keydown',e=>{if(e.code=='KeyN'){night=!night;light()}if(e.code=='KeyT'){wet=!wet;weather()}});

function reset(){build();blast=-1;caught=false;fires.forEach(f=>f.visible=false);boom.intensity=0;cars.forEach(c=>{c.s=90+c.i*(L-150)/6;if(Math.abs(c.s-BS)<80)c.s+=160;c.d=c.i%2?2.4:-2.4})}
reset();let frame=0,time=0,p=null;
return{reset,
update(dt,run,bike){const st=state();time+=dt;p=pad();
for(const c of cars){if(run&&st.t>0)c.s+=14*dt;const gap=((c.s-st.s)%L+L)%L;let want=c.i%2?2.4:-2.4;if(gap<55)want=st.d>(c.d+st.d)/2-.01&&st.d>=c.d?-4:4;
c.d+=clamp(want-c.d,-5*dt,5*dt);const q=at(c.s);c.g.position.copy(road(c.s,c.d));c.g.rotation.set(Math.asin(q.slope),-q.th,0,'YXZ');
if(run&&(gap<2.8||gap>L-2.8)&&Math.abs(c.d-st.d)<1.2&&st.v>15){st.v=10;st.d+=st.d>c.d?1.4:-1.4;flash('Contact!','#ff5a4d');rumble(p,1,300)}}
if(run&&!broken&&st.s>BS-.8&&st.s<BS+4){broken=true;blast=0;const f=at(BS),fw=V(Math.sin(f.th),0,-Math.cos(f.th));
for(const b of bits){const near=Math.max(0,1-b.p.distanceTo(bike.position)/5);b.v.copy(fw).multiplyScalar(st.v*(.25+near*.7)*rand(.5,1.1)).add(V(rand(-4,4),rand(2,8)+near*4,rand(-4,4)));b.w.set(rand(-9,9),rand(-9,9),rand(-9,9))}
st.v*=.88;flash('Outrun the blast!','#ff9a2e');rumble(p,1,600)}
if(broken){bits.forEach((b,i)=>{b.v.y-=9.8*dt;b.p.addScaledVector(b.v,dt);b.a.addScaledVector(b.w,dt);if(b.p.y<b.f){b.p.y=b.f;b.v.y*=-.35;b.v.x*=.9;b.v.z*=.9;b.w.multiplyScalar(.85)}put(debris,i,b.p,b.a.y,1,1,1,b.a.x,b.a.z)})}
if(blast>=0){blast+=dt;const front=BS-4+Math.max(0,blast-.6)*30;fires.forEach((f,i)=>{const s=front-i*7,life=clamp((7-blast)/2,0,1),r=(5+i*.8)*Math.min(1,.3+blast);f.visible=life>0&&s>=BS-6;f.scale.set(r*1.6,r*1.3,r*1.6);f.position.copy(road(s,(i%3-1)*2.5,r*.45));f.material.uniforms.t.value=time+i*3;f.material.uniforms.k.value=life});
boom.position.copy(road(front,0,3));boom.intensity=blast<7?300*(1+Math.sin(time*31)*.2)*clamp((7-blast)/2,0,1):0;
if(!caught&&blast>1&&blast<6&&st.s>BS&&st.s<front){caught=true;st.t+=3;st.v*=.5;flash('Caught in the fire! +3 s','#ff5a4d');rumble(p,1,500)}}
if(wet){const a=rg.attributes.position;for(let i=0;i<drops*2;i+=2){let y=a.array[i*3+1]-22*dt;if(y<0)y+=18;a.array[i*3+1]=y;a.array[i*3+4]=y+.5}a.needsUpdate=true;rain.position.set(cam.position.x,bike.position.y-2,cam.position.z)}
const fw=V(0,0,-1).applyQuaternion(bike.quaternion);head.position.copy(bike.position).add(V(0,.9,0)).addScaledVector(fw,.8);head.target.position.copy(bike.position).addScaledVector(fw,20);head.intensity=night?250:25;
lampP.slice().sort((a,b)=>a.distanceToSquared(bike.position)-b.distanceToSquared(bike.position)).slice(0,4).forEach((q,i)=>{lamps[i].position.copy(q);lamps[i].intensity=night?60:0});
red.emissiveIntensity=(st.brk||0)>.2?5:1;
if(run){dash(st);if(st.v>55&&frame%8==0)rumble(p,.15)}},
render(bike){if(wet&&frame%4==0){roadMesh.visible=bike.visible=rain.visible=false;probe.position.copy(bike.position).y+=1;probe.update(R,scene);cube.texture.needsPMREMUpdate=true;roadMesh.visible=bike.visible=rain.visible=true}frame++;
R.getDrawingBufferSize(size);if(rt.width!=size.x||rt.height!=size.y)rt.setSize(size.x,size.y);blur.uniforms.a.value=clamp((state().v-20)/36,0,1)*.11;
R.setRenderTarget(rt);R.render(scene,cam);R.setRenderTarget(null);R.render(post,oc)}}}
