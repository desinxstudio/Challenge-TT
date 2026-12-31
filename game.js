import * as THREE from 'three';
import {HDRLoader} from './vendor/HDRLoader.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {world} from './world.js';
import {FX} from './fx.js';
import {Sky} from './vendor/Sky.js';
const $=id=>document.getElementById(id),V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

const R=new THREE.WebGLRenderer({antialias:true});
R.setPixelRatio(Math.min(devicePixelRatio,1.75));R.setSize(innerWidth,innerHeight);
R.shadowMap.enabled=true;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.55;document.body.prepend(R.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.3,9000);
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setSize(innerWidth,innerHeight)};
const sunDir=V(-.6,.42,.5).normalize(),sky=new Sky();sky.scale.setScalar(8000);
Object.entries({turbidity:4,rayleigh:1.6,mieCoefficient:.004,mieDirectionalG:.8}).forEach(([k,v])=>sky.material.uniforms[k].value=v);
sky.material.uniforms.sunPosition.value.copy(sunDir);scene.add(sky);
scene.fog=new THREE.Fog(0xb9c4cc,180,2600);
const hemi=new THREE.HemisphereLight(0xbcd4ee,0x46552f,.7);scene.add(hemi);let fx;
const sun=new THREE.DirectionalLight(0xffe7c4,4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-60,right:60,top:60,bottom:-60,far:400});sun.shadow.bias=-.0005;scene.add(sun,sun.target);

function tex(base,vary,n,rx=1,ry=1,draw){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
g.fillStyle=base;g.fillRect(0,0,256,256);
for(let i=0;i<n;i++){g.fillStyle=`rgba(${rnd()<.5?'0,0,0':'255,255,230'},${rnd()*vary})`;g.fillRect(rnd()*256,rnd()*256,1+rnd()*3,1+rnd()*3)}
draw&&draw(g);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const mat=(o)=>new THREE.MeshStandardMaterial({roughness:.9,side:THREE.DoubleSide,...o});

new HDRLoader().load('./vendor/env.hdr',t=>{t.mapping=THREE.EquirectangularReflectionMapping;scene.environment=t;scene.environmentIntensity=.9});
const TL=new THREE.TextureLoader(),bot=TL.load('./vendor/botany.webp');bot.colorSpace=THREE.SRGBColorSpace;bot.anisotropy=8;
const centred=(g,floor)=>{const inner=g.scene,b=new THREE.Box3().setFromObject(inner),c=b.getCenter(V(0,0,0));if(floor)c.y=b.min.y;inner.position.sub(c);g.scene=new THREE.Group().add(inner);g.scene.updateMatrixWorld(true)};
// island and course (loop traced from the island's own road, in top-view pixels)
const GL=new GLTFLoader(),load=n=>GL.loadAsync(`./vendor/${n}.glb`);
const [bikeG,riderA,riderB,bike2G]=await Promise.all(['Motor_Bike','Rider','Rider','Bike_2'].map(load));
[bikeG,bike2G].forEach(g=>centred(g));
const {S,L,N,ds,at,wrap,ground,roadMesh,where}=world({THREE,scene,TL,bot,tex,mat,rnd});
// bikes: split the wheels off each mesh so they can spin
const wheelG=await load('Wheel');
wheelG.scene.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position,ix=o.geometry.index.array,keep=[],v=V(0,0,0);o.updateWorldMatrix(true,false);
for(let i=0;i<ix.length;i+=3){let r=0;for(let k=0;k<3;k++){v.fromBufferAttribute(p,ix[i+k]).applyMatrix4(o.matrixWorld);r+=Math.hypot(v.y,v.z)/3}if(r<.385)keep.push(ix[i],ix[i+1],ix[i+2])}o.geometry.setIndex(keep)});
// smooth sports tyre with light rain grooves
const rubber=tex('#1b1b1d',.08,3000,14,1,c=>{c.strokeStyle='#050505';c.lineWidth=5;for(const x of[40,170]){c.beginPath();c.moveTo(x,60);c.quadraticCurveTo(x+40,100,x+30,150);c.stroke()}});
const tyre=new THREE.LatheGeometry([[.375,-.11],[.42,-.135],[.465,-.105],[.488,-.05],[.492,0],[.488,.05],[.465,.105],[.42,.135],[.375,.11]].map(q=>new THREE.Vector2(...q)),64).rotateZ(Math.PI/2);
const BIKES=[{g:bikeG,turn:-Math.PI/2,sc:1.08,lift:.59,hubs:[[-.678,-.271,.273,.069],[.66,-.257,.291,.085]],side:'x',own:false,mass:255,power:150e3,cda:.34,grip:1.28,roll:2.3},
{g:bike2G,turn:Math.PI,sc:1.77,lift:.54,hubs:[[.42,-.134,.164,.05],[-.394,-.115,.188,.066]],side:'z',own:true,mass:235,power:105e3,cda:.3,grip:1.36,roll:3}];
for(const B of BIKES){B.wheels=[[],[]];B.g.scene.updateMatrixWorld(true);B.g.scene.traverse(o=>{if(!o.isMesh)return;for(const n of['position','normal']){const a=o.geometry.attributes[n],f=new Float32Array(a.count*3);for(let i=0;i<a.count;i++)f.set([a.getX(i),a.getY(i),a.getZ(i)],i*3);o.geometry.setAttribute(n,new THREE.BufferAttribute(f,3))}
const p=o.geometry.attributes.position,ix=o.geometry.index.array,keep=[],cutT=[[],[]],v=V(0,0,0);
for(let i=0;i<ix.length;i+=3){let x=0,y=0,z=0;for(let k=0;k<3;k++){v.fromBufferAttribute(p,ix[i+k]).applyMatrix4(o.matrixWorld);x+=v.x/3;y+=v.y/3;z+=v.z/3}
const a=B.side=='x'?x:z,w=B.side=='x'?z:x,h=B.hubs.findIndex(([c,cy,r,hw])=>Math.hypot(a-c,y-cy)<r+.006&&Math.abs(w)<hw);(h<0?keep:cutT[h]).push(ix[i],ix[i+1],ix[i+2])}
if(B.own)cutT.forEach((list,h)=>{const g=o.geometry.clone();g.setIndex(list);g.applyMatrix4(o.matrixWorld);const[c,cy]=B.hubs[h];g.translate(B.side=='x'?-c:0,-cy,B.side=='x'?0:-c);const m=new THREE.Mesh(g,o.material);const holder=new THREE.Group();holder.rotation.y=B.turn;holder.add(m);B.wheels[h].push(holder)});
o.geometry.setIndex(keep)})}
function makeBike(B,riderG,ghost){const g=new THREE.Group(),b=B.g.scene.clone();b.rotation.y=B.turn;b.scale.setScalar(B.sc);b.position.y=B.lift;g.add(b);
const wheels=B.hubs.map(([c,cy,r],h)=>{const w=new THREE.Group(),z=(B.side=='x'?c:-c)*B.sc;w.position.set(0,cy*B.sc+B.lift,z);
if(B.own)B.wheels[h].forEach(m=>{const x=m.clone();x.scale.setScalar(B.sc);w.add(x)});else{const q=new THREE.Group();q.add(wheelG.scene.clone(),new THREE.Mesh(tyre,mat({map:rubber,roughness:.75})));q.scale.setScalar(2*r*B.sc/.98);w.add(q)}g.add(w);return w});
const r=riderG.scene.clone?riderG.scene:riderG;r.rotation.y=Math.PI;r.position.set(0,0,0);g.add(r);g.updateMatrixWorld(true);
const bn=n=>r.getObjectByName(n),wp=o=>o.getWorldPosition(V(0,0,0));r.position.add(V(0,.93,.3).sub(wp(bn('Hips'))));const home=r.position.clone();
const aim=(a,c,t)=>{g.updateMatrixWorld(true);const o=bn(a),p=wp(o),q=new THREE.Quaternion().setFromUnitVectors(wp(bn(c)).sub(p).normalize(),g.localToWorld(t).sub(p).normalize());
q.multiply(o.getWorldQuaternion(new THREE.Quaternion()));o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q))};
// two-bone IK: hands stay on the bars and feet on the pegs while the hips move
const ik=(a,b,c,target,pole)=>{g.updateMatrixWorld(true);const A=wp(bn(a)),B=wp(bn(b)),l1=A.distanceTo(B),l2=B.distanceTo(wp(bn(c))),T=g.localToWorld(target.clone()),dir=T.clone().sub(A),d=clamp(dir.length(),Math.abs(l1-l2)+.001,l1+l2-.001);dir.normalize();
const side=g.localToWorld(pole.clone()).sub(A);side.addScaledVector(dir,-side.dot(dir)).normalize();const cs=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),mid=A.clone().addScaledVector(dir,l1*cs).addScaledVector(side,l1*Math.sqrt(1-cs*cs));
aim(a,b,g.worldToLocal(mid));aim(b,c,target.clone())};
// h: hang-off (-1 left, 1 right), t: tuck (0 sat up, 1 flat on the tank)
const pose=(h,t)=>{const X=h*.17;r.position.set(home.x+X,home.y-Math.abs(h)*.05,home.z);aim('Hips','neck',V(X*1.9,1.3-t*.14,-.08-t*.16));
for(const[n,d]of[['Left',-1],['Right',1]]){const k=Math.max(0,h*d);ik(n+'Arm',n+'ForeArm',n+'Hand',V(d*.27,.94,-.44),V(d*.65+X,.8,0));
ik(n+'UpLeg',n+'Leg',n+'Foot',V(d*.2,.39,.22),V(d*(.3+k*.8)+X,.85-k*.4,-.6));aim(n+'Foot',n+'ToeBase',V(d*.22,.34,.06))}
g.updateMatrixWorld(true);aim('neck','head_end',g.worldToLocal(wp(bn('neck'))).add(V(-h*.05,.3,-.12-t*.05)))};
pose(0,0);g.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;o.castShadow=!ghost;if(ghost){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.28;o.material.depthWrite=false}});
g.rotation.order='YXZ';g.userData={wheels,pose,head:bn('neck')};scene.add(g);return g}
// one rider per scene object, so the two bikes share him
let sel=0,bike=makeBike(BIKES[0],riderA,false);const ghost=makeBike(BIKES[0],riderB,true),garage=[bike];
garage.push(makeBike(BIKES[1],riderA,false));
function choose(i){sel=i;bike=garage[i];garage.forEach((g,j)=>g.visible=i==j);bike.add(riderA.scene);
document.querySelectorAll('[data-b]').forEach(b=>b.style.opacity=b.dataset.b==i?1:.45);try{best=JSON.parse(localStorage.getItem('iom-'+i))}catch{best=null}}
document.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>choose(+b.dataset.b));
$('go').textContent='Start time trial';
// target times from the ideal speed profile
const vm=S.map(a=>Math.min(83,Math.sqrt(13/Math.max(Math.abs(a.k),1e-5))));
for(let n=0;n<2;n++){for(let i=N-1;i>=0;i--)vm[i]=Math.min(vm[i],Math.sqrt(vm[(i+1)%N]**2+24*ds));}
let ideal=0,iv=1;for(let i=0;i<N;i++){const nv=Math.min(vm[i],Math.sqrt(iv*iv+2*9*ds*(1-iv/95)));ideal+=2*ds/(iv+nv);iv=nv}
const LAPS=1;ideal*=LAPS;
const medals=[['Gold',1.07],['Silver',1.16],['Bronze',1.3]].map(([n,m])=>[n,ideal*m]);
const fmt=t=>`${t/60|0}:${(t%60).toFixed(2).padStart(5,'0')}`;
const SECT=['Glen Helen','Ramsey','The Mountain','Grandstand'];
let best=null;choose(0);

const keys={};let st,run=false,view=0,assist=true,ac,osc,gain,flashT=0;
const flash=(t,c='#fff',d=2)=>{if(t&&d!=999&&!/^\d$/.test(t))return;$('flash').textContent=t;$('flash').style.color=c;flashT=d};
function reset(){st={s:0,d:0,psi:0,v:0,lean:0,t:-3,sec:0,splits:[],rec:[],done:false,wheel:0};flash('');fx?.reset()}
reset();
function start(){$('menu').style.display='none';run=true;reset();
if(!ac){ac=new AudioContext();osc=ac.createOscillator();osc.type='sawtooth';const f=ac.createBiquadFilter();f.frequency.value=900;gain=ac.createGain();gain.gain.value=0;osc.connect(f).connect(gain).connect(ac.destination);osc.start()}}
$('go').onclick=start;
addEventListener('keydown',e=>{keys[e.code]=1;if(e.code.startsWith('Arrow'))e.preventDefault();
if(e.code=='KeyC')view=(view+1)%3;if(e.code=='KeyR'&&run)start();if(e.code=='KeyA'){assist=!assist;flash('Rider assist '+(assist?'on':'off'))}});
addEventListener('keyup',e=>keys[e.code]=0);
document.querySelectorAll('.t').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=1};b.onpointerup=b.onpointercancel=()=>keys[b.dataset.k]=0});

function step(dt){const q=at(st.s),B=BIKES[sel],G=9.81;st.t+=dt;
if(st.t<0){flash(String(Math.ceil(-st.t)),'#ffd23f',.5);return}
const tuck=!!(keys.ShiftLeft||keys.ShiftRight||keys.pt),steer=keys.ax||(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0),v=st.v,lat=Math.tan(Math.abs(st.lean));
st.gas=(st.gas||0)+((st.done?0:Math.max(keys.ArrowUp||0,keys.pg||0))-(st.gas||0))*Math.min(1,dt*5);
st.brk=(st.brk||0)+((st.done?1:Math.max(keys.ArrowDown||0,keys.pb||0))-(st.brk||0))*Math.min(1,dt*7);
const room=Math.sqrt(Math.max(0,B.grip**2-lat*lat));
let drive=st.gas*Math.min(B.power*.9/Math.max(v,10)/B.mass,G*.95),brake=st.brk*11;
if(assist){brake=Math.min(brake,room*G);drive=Math.min(drive,Math.max(2,room*G))}
const gear=1+[18,31,43,55,67].filter(x=>v>x).length;if(gear!=st.gear){st.gear=gear;st.cut=.09}if((st.cut-=dt)>0)drive=0;
const drag=.6*B.cda*(tuck?.82:1.15)*v*v/B.mass+(v>.5?.18:0);
st.acc=drive-brake-drag-q.slope*G-(Math.abs(st.d)>5?v*.35:0);st.v=Math.max(0,v+st.acc*dt);
st.slide=Math.hypot(brake/G,lat)>B.grip+.08&&v>15?(st.slide||0)+dt:0;
let target=steer*(tuck?.8:1.02);
if(assist)target+=Math.atan(v*v*q.k/G)*.8-(steer?0:st.psi*1.5+st.d*.03);
const rate=B.roll/(1+v/110)*dt;st.lean+=clamp(clamp(target,-1.03,1.03)-st.lean,-rate,rate);
const yaw=clamp(G*Math.tan(st.lean)/Math.max(v,8),-1,1)*Math.min(1,v/5);
const adv=st.v*Math.cos(st.psi)/Math.max(.4,1-q.k*st.d)*dt;
st.psi=clamp(st.psi+yaw*dt-q.k*adv,-.8,.8);st.d+=st.v*Math.sin(st.psi)*dt;st.s+=adv;st.wheel+=st.v*dt/.31;
const wall=Math.abs(st.d)>6.4;
if(wall||st.slide>.3){if(st.v>22){st.v=6;st.t+=3;flash(wall?'Off! Into the wall':'Lowside! Too much brake and lean','#ff5a4d')}else st.v*=.9;if(wall)st.d=Math.sign(st.d)*4;st.psi=0;st.lean=0;st.slide=0}
if(st.done)return;
if(st.t>=st.rec.length*.1)st.rec.push([st.s,st.d]);
if(st.s>=(st.sec+1)*LAPS*L/4){const i=st.sec++;st.splits.push(st.t);const delta=best?st.t-best.splits[i]:null;
if(st.sec<4)flash(delta==null?`${SECT[i]} ${fmt(st.t)}`:`${delta>0?'+':'−'}${Math.abs(delta).toFixed(2)}`,delta>0?'#ff5a4d':'#59e08a');
else{st.done=true;const pb=!best||st.t<best.time,m=medals.find(x=>st.t<=x[1]);
flash(`${fmt(st.t)}, average ${(LAPS*L/st.t*3.6).toFixed(1)} km/h${m?', '+m[0]+' replica':''}${pb?', new best':''}. R to ride again`,'#ffd23f',999);
if(pb){best={time:st.t,splits:st.splits,rec:st.rec};try{localStorage.setItem('iom-'+sel,JSON.stringify(best))}catch{}}}}}
function place(obj,s,d,psi,lean,wheel){const q=at(s);obj.position.copy(q.p).addScaledVector(q.r,d);obj.rotation.set(Math.asin(q.slope),-(q.th+psi),-lean);obj.userData.wheels.forEach(w=>w.rotation.x=-wheel);return q}
const map=$('map').getContext('2d');
function drawMap(){map.clearRect(0,0,200,200);map.strokeStyle='#fff';map.lineWidth=4;map.beginPath();for(let i=0;i<N;i+=12)map.lineTo(100+S[i].p.x/14,100+S[i].p.z/14);map.closePath();map.stroke();const p=at(st.s).p;map.fillStyle='#ffd23f';map.beginPath();map.arc(100+p.x/14,100+p.z/14,7,0,7);map.fill()}
function hud(){const k=st.v*3.6,rpm=(k%55)/55;if(osc){osc.frequency.value=50+rpm*150+k*.4;gain.gain.value=run?.05:0}}
const rivals=[];for(let i=0;i<5;i++)rivals.push(makeBike(BIKES[i%2],await load('Rider'),false));
fx=FX({rivals,vm,where,medals,best:()=>best,THREE,R,scene,cam,S,at,L,ground,roadMesh,sun,hemi,sky,keys,garage,flash,state:()=>st,restartKey:'KeyR'});
let last=performance.now();const look=V(0,0,0);
R.setAnimationLoop(now=>{const dt=Math.min(.05,(now-last)/1000);last=now;
if(run)step(dt);flashT-=dt;if(flashT<0)$('flash').textContent='';
const q=place(bike,st.s,st.d,st.psi,st.lean,st.wheel);
const g=best&&run&&best.rec[Math.max(0,st.t*10|0)];ghost.visible=!!g&&Math.hypot(g[0]-st.s,g[1]-st.d)>2.5;if(g)place(ghost,g[0],g[1],0,clamp(Math.atan(st.v**2*at(g[0]).k/9.8),-.9,.9),st.wheel);
const u=bike.userData,tk=keys.ShiftLeft||keys.ShiftRight?1:0;
st.hang=(st.hang||0)+(clamp(st.lean*1.3,-1,1)*Math.min(1,st.v/15)-(st.hang||0))*Math.min(1,dt*4);
st.tk=(st.tk??.3)+((tk?1:keys.ArrowDown?0:.3+Math.min(.4,st.v/150))-(st.tk??.3))*Math.min(1,dt*4);
bike.rotation.x+=clamp((st.acc||0)*.004,-.045,.035);bike.updateMatrixWorld(true);u.pose(st.hang,st.tk);
const pov=view==2&&run;u.head.scale.setScalar(pov?.001:1);
const h=q.th+st.psi*.7,f=V(Math.sin(h),q.slope,-Math.cos(h)),shake=Math.sin(now*.05)*st.v*.00012;
if(pov){cam.position.copy(bike.localToWorld(V(st.hang*.1,1.42-st.tk*.12,-.02-st.tk*.1)));look.copy(cam.position).addScaledVector(f,20);look.y-=2.6}
else{const back=view==1&&run?2.9:4.8;cam.position.copy(bike.position).addScaledVector(f,-back);cam.position.y+=view==1?1.35:1.9;look.copy(bike.position).addScaledVector(f,12);look.y+=.8}
cam.position.y+=shake;cam.near=.08;
cam.up.set(0,1,0).applyAxisAngle(f.normalize(),st.lean*(pov?.7:.25));cam.lookAt(look);
cam.fov=(pov?78:66)+st.v*.22;cam.updateProjectionMatrix();
sun.target.position.copy(bike.position);sun.position.copy(bike.position).addScaledVector(sunDir,150);
if(run)hud();fx.update(dt,run,bike);fx.render(bike)});
