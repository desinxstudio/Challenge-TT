// TT bike and rider in place of the player car
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {asset} from './asset.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeGear,makeCockpit,dash,drawDash} from './tt-dash.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
function tex(base,vary,n,rx=1,ry=1,draw){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
g.fillStyle=base;g.fillRect(0,0,256,256);
for(let i=0;i<n;i++){g.fillStyle=`rgba(${rnd()<.5?'0,0,0':'255,255,230'},${rnd()*vary})`;g.fillRect(rnd()*256,rnd()*256,1+rnd()*3,1+rnd()*3)}
draw&&draw(g);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const mat=(o)=>new THREE.MeshStandardMaterial({roughness:.9,side:THREE.DoubleSide,...o});


function gloss(root){root.traverse(o=>{if(!o.isMesh)return;const s=o.material;o.material=new THREE.MeshPhysicalMaterial({map:s.map,color:s.color,metalness:.35,roughness:.25,clearcoat:1,side:2})})}
export async function loadBike(){
const scene=new THREE.Scene();let env;
const GL=new GLTFLoader(),load=n=>GL.loadAsync(asset(`./tt/${n}.glb`));
const [bikeG,riderA,bike2G,wheelG]=await Promise.all(['Motor_Bike','Rider','Bike_2','Wheel'].map(load));
const centred=(g,floor)=>{const inner=g.scene,b=new THREE.Box3().setFromObject(inner),c=b.getCenter(V(0,0,0));if(floor)c.y=b.min.y;inner.position.sub(c);g.scene=new THREE.Group().add(inner);g.scene.updateMatrixWorld(true)};
[bikeG,bike2G].forEach(g=>centred(g));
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
function makeBike(B,riderG,ghost){const g=new THREE.Group(),b=B.g.scene.clone();gloss(b);b.rotation.y=B.turn;b.scale.setScalar(B.sc);b.position.y=B.lift;g.add(b);
const wheels=B.hubs.map(([c,cy,r],h)=>{const w=new THREE.Group(),z=(B.side=='x'?c:-c)*B.sc;w.position.set(0,cy*B.sc+B.lift,z);
if(B.own)B.wheels[h].forEach(m=>{const x=m.clone();x.scale.setScalar(B.sc);w.add(x)});else{const q=new THREE.Group();q.add(wheelG.scene.clone(),new THREE.Mesh(tyre,mat({map:rubber,roughness:.75})));q.scale.setScalar(2*r*B.sc/.98);w.add(q)}g.add(w);return w});
const r=riderG.scene.clone?riderG.scene:riderG;r.rotation.y=Math.PI;r.position.set(0,0,0);g.add(r);g.updateMatrixWorld(true);
const bn=n=>r.getObjectByName(n),wp=o=>o.getWorldPosition(V(0,0,0));r.position.add(V(0,.93,.3).sub(wp(bn('Hips'))));const home=r.position.clone();
const aim=(a,c,t)=>{g.updateMatrixWorld(true);const o=bn(a),p=wp(o),q=new THREE.Quaternion().setFromUnitVectors(wp(bn(c)).sub(p).normalize(),g.localToWorld(t).sub(p).normalize());
q.multiply(o.getWorldQuaternion(new THREE.Quaternion()));o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q))};
// h: hang-off (-1 left, 1 right), t: tuck (0 sat up, 1 flat on the tank)
const pose=(h,t)=>{const X=h*.17;r.position.set(home.x+X,home.y-Math.abs(h)*.05,home.z);aim('Hips','neck',V(X*1.9,1.3-t*.14,-.08-t*.16));
for(const[n,d]of[['Left',-1],['Right',1]]){const k=Math.max(0,h*d);aim(n+'Arm',n+'ForeArm',V(d*.31+X,1.03-t*.05,-.18));aim(n+'ForeArm',n+'Hand',V(d*.31,.95,-.43));
aim(n+'UpLeg',n+'Leg',V(d*(.25+k*.3)+X*.5,.76-k*.2,-.12));aim(n+'Leg',n+'Foot',V(d*.21,.39,.22));aim(n+'Foot',n+'ToeBase',V(d*.22,.34,.06))}
g.updateMatrixWorld(true);aim('neck','head_end',g.worldToLocal(wp(bn('neck'))).add(V(-h*.05,.3,-.12-t*.05)))};
pose(0,0);g.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;o.castShadow=!ghost;if(ghost){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.28;o.material.depthWrite=false}});
g.rotation.order='YXZ';g.userData={wheels,pose,head:bn('neck')};scene.add(g);return g}

const root=makeBike(BIKES[0],riderA,false),pit=makeCockpit(),gear_=makeGear(scene);scene.add(pit.group);
const sun=new THREE.DirectionalLight(0xffe2bd,2.6);sun.position.set(-40,30,30);scene.add(sun,new THREE.HemisphereLight(0xc4d8ee,0x3a4430,1.3));
dash.style.cssText='position:fixed;right:8px;bottom:8px;width:min(320px,40vw);pointer-events:none;z-index:5';document.body.append(dash);
let lean=0,last=0,spin=0,odo=0;
return{draw(r,cam){
if(!env){env=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;scene.environment=env;scene.environmentIntensity=.7}
const tm=r.toneMapping,ex=r.toneMappingExposure,ac=r.autoClear,size=r.getSize(new THREE.Vector2());r.setRenderTarget(null);r.setViewport(0,0,size.x,size.y);r.setScissorTest(false);
r.autoClear=false;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1;r.clearDepth();r.render(scene,cam);r.toneMapping=tm;r.toneMappingExposure=ex;r.autoClear=ac},
sync(car,s,pov,driving){const now=performance.now(),dt=Math.min(.05,(now-last)/1000)||0;last=now;
const v=Math.abs(s.vel??0),steer=s.steer||0;lean=s.lean||0;spin+=v*dt/.31;odo+=v*dt;
root.position.copy(car.position);root.quaternion.copy(car.quaternion);root.rotateZ(-lean);root.visible=!pov;root.userData.wheels.forEach(w=>w.rotation.x=-spin);
if(!pov)root.userData.pose(clamp(lean*1.3,-1,1),.65+Math.min(.35,v/90));
gear_(riderA.scene,root,!pov);
pit.group.visible=pov;pit.group.position.copy(root.position);pit.group.quaternion.copy(root.quaternion);pit.steer(steer*.15);
dash.style.display='';const gear=1+[11,18,25,31,36].filter(x=>v>x*1.6).length;
const rpm=v<1?1800+(s.throttle||0)*5000:4500+((v*2.237)%36)/36*8000;engine(rpm,s.throttle||0,v);
 drawDash({rpm,mph:v*2.237,gear,odo:odo/1609,time:new Date().toTimeString().slice(0,5)})}}}

// Inline-four voice: two detuned saws at firing frequency, a half-order growl and wind.
let au
function start(){if(au)return;const a=new AudioContext(),out=a.createGain(),lp=a.createBiquadFilter(),drive=a.createWaveShaper(),wind=a.createGain(),wf=a.createBiquadFilter()
  drive.curve=Float32Array.from({length:1024},(_,i)=>Math.tanh((i/512-1)*3));out.gain.value=0;wind.gain.value=0;lp.connect(out).connect(a.destination)
  const osc=[['sawtooth',1,.5],['sawtooth',1.008,.4],['square',.5,.25]].map(([type,m,g])=>{const o=a.createOscillator(),n=a.createGain();o.type=type;n.gain.value=g;o.connect(n).connect(drive);o.start();return[o,m]});drive.connect(lp)
  const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  const n=a.createBufferSource();n.buffer=buf;n.loop=true;wf.frequency.value=700;n.connect(wf).connect(wind).connect(a.destination);n.start()
  au={a,out,lp,osc,wind,last:0};setInterval(()=>{if(performance.now()-au.last>250){out.gain.value=0;wind.gain.value=0}},200)}
addEventListener('keydown',start);addEventListener('pointerdown',start)
function engine(rpm,gas,v){if(!au)return;au.last=performance.now();const t=au.a.currentTime,vol=globalThis.ttVol??1
  au.osc.forEach(([o,m])=>o.frequency.setTargetAtTime(rpm/30*m,t,.03));au.lp.frequency.setTargetAtTime(700+gas*2600+rpm*.12,t,.05)
  au.out.gain.setTargetAtTime((.07+gas*.08)*vol,t,.05);au.wind.gain.setTargetAtTime(Math.min(.3,(v/80)**2*.3)*vol,t,.1)}
