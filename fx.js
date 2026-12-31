export function FX(c){
const {THREE,R,scene,cam,S,at,L,ground,roadMesh,sun,hemi,sky,keys,garage,state,restartKey,rivals,vm,where,best}=c;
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

const wallM={};
/* 6 street lamps, headlight, day/night */
const bulb=std({color:0x222222,emissive:0xffd9a0,emissiveIntensity:0}),nl=Math.floor(L/45),poles=inst(new THREE.CylinderGeometry(.07,.1,5,8),carbon,nl),heads=inst(new THREE.SphereGeometry(.22,8,6),bulb,nl),lampP=[];
for(let i=0;i<nl;i++){const d=i%2?5.8:-5.8;put(poles,i,road(i*45,d,2.5),0);lampP.push(road(i*45,d,5));put(heads,i,lampP[i],0)}
const lamps=[0,1,2,3].map(()=>{const l=new THREE.PointLight(0xffc37a,0,35,1.6);scene.add(l);return l});
const head=new THREE.SpotLight(0xeaf2ff,0,90,.5,.6,1.2);scene.add(head,head.target);
let night=false;function light(){sun.intensity=night?.25:4;sun.color.set(night?0x7d9cff:0xffe7c4);hemi.intensity=night?.15:.7;scene.environmentIntensity=night?.12:.85;
sky.visible=!night;const U=sky.material.uniforms;if(U.cloudCoverage){U.cloudCoverage.value=.45;U.cloudDensity.value=.5}scene.background=new THREE.Color(0x060a14);scene.fog.color.set(night?0x070b14:0xb9c4cc);wallM.emissiveIntensity=night?1.4:0;bulb.emissiveIntensity=night?5:0}

/* 5 rain and wet reflections */
const cube=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType}),probe=new THREE.CubeCamera(.5,900,cube);scene.add(probe);
const puddle=new THREE.CanvasTexture(canvas(256,256,g=>{g.fillStyle='#666';g.fillRect(0,0,256,256);g.fillStyle='#080808';for(let i=0;i<45;i++){g.beginPath();g.ellipse(rand(20,236),rand(20,236),rand(4,18),rand(8,35),0,0,7);g.fill()}}));puddle.wrapS=puddle.wrapT=THREE.RepeatWrapping;
const rm=roadMesh.material;Object.assign(rm,{envMap:cube.texture,roughnessMap:puddle});
const drops=2500,rp=new Float32Array(drops*6),rg=new THREE.BufferGeometry();for(let i=0;i<drops;i++){const x=rand(-25,25),y=rand(0,18),z=rand(-25,25);rp.set([x,y,z,x,y+.5,z],i*6)}
rg.setAttribute('position',new THREE.BufferAttribute(rp,3));const rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xbdd2e6,transparent:true,opacity:.35}));rain.frustumCulled=false;scene.add(rain);
let wet=false;function weather(){rain.visible=wet;rm.roughness=wet?.3:.92;rm.metalness=wet?.35:0;rm.envMapIntensity=wet?1.3:.3;rm.color.set(wet?0x8890a0:0xffffff);rm.needsUpdate=true}
light();weather();

/* rider kit */
const shell=new THREE.MeshPhysicalMaterial({color:0x1746c9,clearcoat:1,roughness:.2}),suit=new THREE.MeshPhysicalMaterial({color:0x111214,clearcoat:.5,roughness:.4});
const kit=[...garage,...rivals].map((g,i)=>{const m=i<2?shell:shell.clone();if(i>1)m.color.setHSL(i*.17%1,.8,.45);const helmet=new THREE.Group();g.add(helmet);
mesh(new THREE.SphereGeometry(.155,24,18),m,helmet).scale.set(1,1,1.18);mesh(new THREE.SphereGeometry(.158,24,10,3.7,2,1.15,.6),steel,helmet).scale.set(1,1,1.18);
const hump=mesh(new THREE.SphereGeometry(.1,16,12),suit,g);hump.scale.set(1,.7,1.8);return{g,helmet,hump}});
const fit=()=>kit.forEach(({g,helmet,hump})=>{if(!g.visible)return;g.updateMatrixWorld(true);const h=g.userData.head,n=g.worldToLocal(h.getWorldPosition(V()));helmet.position.copy(n).add(V(0,.13,-.04));hump.position.copy(n).add(V(0,-.02,.17));h.scale.setScalar(.01)});
/* 9 speed blur */
const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4}),size=V();
const blur=new THREE.ShaderMaterial({uniforms:{m:{value:rt.texture},a:{value:0}},depthTest:false,vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0,1);}`,
fragmentShader:`uniform sampler2D m;uniform float a;varying vec2 u;void main(){vec2 v=u-vec2(.5,.52);float k=a*smoothstep(.08,.6,length(v));vec4 c=vec4(0);for(int i=0;i<16;i++)c+=texture2D(m,u-v*k*float(i)/15.);gl_FragColor=c/16.;float sun=pow(max(0.,1.-distance(u,vec2(.92,.95))),3.);gl_FragColor.rgb+=vec3(.5,.4,.25)*sun;gl_FragColor.rgb*=1.-.45*pow(length(u-.5),2.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const post=new THREE.Scene(),oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);post.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),blur));

/* HUD */
const hud=canvas(2,2);hud.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';document.body.append(hud);
document.head.insertAdjacentHTML('beforeend','<style>#time,#info,#note,#spd,#rev,#map{display:none}</style>');
const h=hud.getContext('2d'),TAU=Math.PI*2;
const text=(t,x,y,px,col='#fff',al='center',w=700)=>{h.fillStyle=col;h.textAlign=al;h.font=`italic ${w} ${px}px 'Barlow Condensed'`;h.fillText(t,x,y)};
const arc=(x,y,r,a,b,col,w,glow=0)=>{h.strokeStyle=col;h.lineWidth=w;h.shadowColor=col;h.shadowBlur=glow;h.beginPath();h.arc(x,y,r,a,b);h.stroke();h.shadowBlur=0};
const disc=(x,y,r,col)=>{h.fillStyle=col;h.beginPath();h.arc(x,y,r,0,TAU);h.fill()};
let needle=0,fuel=1,temp=.2;
function dial(st){const k=st.v*3.6,gear=1+[18,31,43,55,67].filter(x=>st.v>x).length,lo=[0,18,31,43,55,67][gear-1],rpm=st.v<1?1:4+9*clamp((st.v-lo)/([18,31,43,55,67,85][gear-1]-lo),0,1);needle+=(rpm-needle)*.25;
const chrome=h.createLinearGradient(-150,-150,150,150);['#eee','#555','#ddd','#333','#aaa'].forEach((c,i)=>chrome.addColorStop(i/4,c));
disc(0,0,152,chrome);disc(0,0,138,'#050607');disc(0,0,126,'#1b1f23');
const A=v=>2.3+v/14*4.82;arc(0,0,120,A(0),A(14),'#35e0ee',4,16);arc(0,0,131,A(11),A(12.5),'#ffc21a',10);arc(0,0,131,A(12.5),A(14),'#e5231b',10);
for(let i=0;i<=56;i++){const a=A(i/4),m=i%8==0,r=m?100:i%4?112:106;h.strokeStyle='#fff';h.lineWidth=m?4:1.5;h.beginPath();h.moveTo(Math.cos(a)*r,Math.sin(a)*r);h.lineTo(Math.cos(a)*118,Math.sin(a)*118);h.stroke();if(m)text(i/4,Math.cos(a)*82,Math.sin(a)*82+10,28,'#fff','center',500)}
disc(0,0,56,'#0b3b42');arc(0,0,56,0,TAU,'#2fd4e2',3,18);text('x1000 r/min',0,-26,16);text(st.v<1?'N':gear,0,42,46);
const a=A(needle);h.strokeStyle='#ff2a20';h.lineWidth=5;h.shadowColor='#ff2a20';h.shadowBlur=10;h.beginPath();h.moveTo(-Math.cos(a)*14,-Math.sin(a)*14);h.lineTo(Math.cos(a)*116,Math.sin(a)*116);h.stroke();h.shadowBlur=0;disc(0,0,8,'#c9ced2');
text(k|0,0,100,44);text('km/h',0,120,16);
for(const[s,v,top,bot]of[[-1,temp,'H','C'],[1,fuel,'F','E']]){const mid=s<0?Math.PI:0;for(let i=0;i<14;i++){const b=mid-s*(-.6+i*.092);arc(0,0,180,b-.03,b+.03,(13-i)/14<v?'#35e0ee':'#ffffff30',22)}text(top,s*140,-112,20,'#ff4a40');text(bot,s*140,128,20,'#35e0ee')}}
const names=['M. Kermode','J. Quilliam','R. Corlett','S. Qualtrough','D. Kneale'];let foes=[],total=0;
function draw(st){const W=innerWidth,H=innerHeight,p=Math.min(devicePixelRatio,2);if(hud.width!=W*p|0||hud.height!=H*p|0){hud.width=W*p;hud.height=H*p}
const u=clamp(Math.min(W/1280,H/720),.45,1.4);h.setTransform(p,0,0,p,0,0);h.clearRect(0,0,W,H);h.scale(u,u);const w=W/u,ht=H/u;
const list=[['You',st.s,1],...foes.map((f,i)=>[names[i],f.s,0])].sort((a,b)=>b[1]-a[1]),pos=list.findIndex(e=>e[2])+1;
const bar=(x,y,bw,bh,a)=>{const g=h.createLinearGradient(x,0,x+bw,0);g.addColorStop(0,'#0000');g.addColorStop(.5,a);g.addColorStop(1,'#0000');h.fillStyle=g;h.fillRect(x,y,bw,bh)};
text(pos,70,66,58);text('/ '+list.length,100,66,30,'#ddd','left');bar(20,76,180,5,'#ff7a18');
const t=Math.max(0,total),m=t/60|0;text(`${String(m).padStart(2,'0')}' ${(t%60).toFixed(3).padStart(6,'0').replace('.','" ')}`,w-30,62,46,'#fff','right');bar(w-280,74,270,5,'#ff7a18');
text(where(st.s),w/2,42,28);bar(w/2-150,52,300,3,'#fff');h.fillStyle='#fff3';h.fillRect(w/2-100,60,200,4);h.fillStyle='#ffd23f';h.fillRect(w/2-100,60,200*clamp(st.s/L,0,1),4);
list.forEach(([n,,me],i)=>{const y=150+i*38;h.fillStyle=me?'#ff7a18cc':'#0b0f14a8';h.fillRect(w-250+i*3,y,230,33);text(i+1,w-228+i*3,y+25,26);text(n,w-32,y+24,22,'#fff','right',500)});
h.save();h.translate(130,ht-130);disc(0,0,105,'#0a0e12b0');arc(0,0,105,0,TAU,'#ffffff80',3);h.beginPath();h.arc(0,0,102,0,TAU);h.clip();const q=at(st.s);h.rotate(-q.th);h.scale(.28,.28);h.translate(-q.p.x,-q.p.z);
h.strokeStyle='#fff';h.lineWidth=20;h.beginPath();for(let i=0;i<S.length;i+=6)h.lineTo(S[i].p.x,S[i].p.z);h.closePath();h.stroke();for(const f of foes){const e=at(f.s).p;disc(e.x,e.z,18,'#ff4fa0')}disc(q.p.x,q.p.z,24,'#ffb000');h.restore();
h.save();h.translate(w-215,ht-170);h.scale(.82,.82);dial(st);h.restore()}
let was=[];function pad(){const p=[...navigator.getGamepads?.()||[]].find(Boolean);if(!p){keys.ax=keys.pg=keys.pb=keys.pt=0;return null}
const b=i=>p.buttons[i]?.value||0,x=p.axes[0];keys.ax=Math.abs(x)>.12?x:0;keys.pg=b(7);keys.pb=b(6);keys.pt=b(0)||b(5);
for(const[i,code]of[[3,'KeyC'],[9,restartKey],[2,'KeyN'],[1,'KeyT']])if(b(i)&&!was[i])dispatchEvent(new KeyboardEvent('keydown',{code}));was=p.buttons.map(q=>q.value);return p}
const rumble=(p,s,ms=80)=>p?.vibrationActuator?.playEffect('dual-rumble',{duration:ms,strongMagnitude:s,weakMagnitude:s});
addEventListener('keydown',e=>{if(e.code=='KeyN'){night=!night;light()}if(e.code=='KeyT'){wet=!wet;weather()}});

function reset(){total=0;fuel=1;temp=.2;foes=rivals.map((g,i)=>({g,s:9+i*8,d:i%2?2.3:-2.3,v:0,skill:.86+i*.025}))}
reset();let frame=0,p=null;
return{reset,
update(dt,run,bike){const st=state();p=pad();const go=run&&st.t>0;if(go&&!st.done){total=st.t;fuel=Math.max(.1,1-st.s/L*.7);temp+=(.55+(st.gas||0)*.1-temp)*dt*.1}
for(const f of foes){if(go){const want=Math.min(vm[(((f.s%L)+L)%L/L*vm.length)|0]*f.skill,f.s>L?20:80);f.v+=clamp(want-f.v,-14*dt,7.5*dt);f.s+=f.v*dt}
const q=at(f.s),gap=f.s-st.s;if(Math.abs(gap)<7&&Math.abs(f.d-st.d)<1.8)f.d+=(f.d>st.d?1:-1)*dt*2;f.d=clamp(f.d,-4,4);
if(go&&Math.abs(gap)<1.8&&Math.abs(f.d-st.d)<.8){st.v*=.96;st.d+=st.d>f.d?.25:-.25;rumble(p,.6)}
if(go&&gap>3&&gap<22&&Math.abs(f.d-st.d)<1&&st.gas>.5)st.v+=2*dt;
const lean=clamp(Math.atan(f.v*f.v*q.k/9.8),-.9,.9);f.g.position.copy(road(f.s,f.d));f.g.rotation.set(Math.asin(q.slope),-q.th,-lean,'YXZ');f.g.userData.wheels.forEach(w=>w.rotation.x-=f.v*dt/.31);
f.g.visible=f.g.position.distanceTo(bike.position)<350;if(f.g.visible)f.g.userData.pose(clamp(lean*1.3,-1,1),.6)}
fit();
if(wet){const a=rg.attributes.position;for(let i=0;i<drops*2;i+=2){let y=a.array[i*3+1]-22*dt;if(y<0)y+=18;a.array[i*3+1]=y;a.array[i*3+4]=y+.5}a.needsUpdate=true;rain.position.set(cam.position.x,bike.position.y-2,cam.position.z)}
const fw=V(0,0,-1).applyQuaternion(bike.quaternion);head.position.copy(bike.position).add(V(0,.9,0)).addScaledVector(fw,.8);head.target.position.copy(bike.position).addScaledVector(fw,20);head.intensity=night?250:25;
lampP.slice().sort((a,b)=>a.distanceToSquared(bike.position)-b.distanceToSquared(bike.position)).slice(0,4).forEach((q,i)=>{lamps[i].position.copy(q);lamps[i].intensity=night?60:0});
red.emissiveIntensity=(st.brk||0)>.2?5:1;
hud.style.display=run?'':'none';if(run)draw(st)},
render(bike){if(wet&&frame%4==0){roadMesh.visible=bike.visible=rain.visible=false;probe.position.copy(bike.position).y+=1;probe.update(R,scene);cube.texture.needsPMREMUpdate=true;roadMesh.visible=bike.visible=rain.visible=true}frame++;
R.getDrawingBufferSize(size);if(rt.width!=size.x||rt.height!=size.y)rt.setSize(size.x,size.y);blur.uniforms.a.value=clamp((state().v-20)/36,0,1)*.11;
R.setRenderTarget(rt);R.render(scene,cam);R.setRenderTarget(null);R.render(post,oc)}}}
