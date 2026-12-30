import * as THREE from 'three';
import {HDRLoader} from './vendor/HDRLoader.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {Sky} from './vendor/Sky.js';
import {dash,drawDash,makeCockpit,makeGear,gloss} from './cockpit.js';
import {makePost} from './post.js';
const $=id=>document.getElementById(id),V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

const R=new THREE.WebGLRenderer({antialias:true});
R.setPixelRatio(Math.min(devicePixelRatio,1.75));R.setSize(innerWidth,innerHeight);
R.shadowMap.enabled=true;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.5;R.shadowMap.type=THREE.PCFSoftShadowMap;document.body.prepend(R.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.3,9000);
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setSize(innerWidth,innerHeight)};
const sunDir=V(-.65,.3,.5).normalize(),sky=new Sky();sky.scale.setScalar(8000);
Object.entries({turbidity:4,rayleigh:1.6,mieCoefficient:.004,mieDirectionalG:.8}).forEach(([k,v])=>sky.material.uniforms[k].value=v);
sky.material.uniforms.sunPosition.value.copy(sunDir);scene.add(sky);
scene.fog=new THREE.Fog(0x8f9c8c,90,2200);
scene.add(new THREE.HemisphereLight(0xbcd4ee,0x46552f,.7));
const sun=new THREE.DirectionalLight(0xffd9a6,4.8);sun.castShadow=true;sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?2048:4096);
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
const [isle,bikeG,riderA,riderB,bike2G,housesG,wallG,streetG]=await Promise.all(['Island','Motor_Bike','Rider','Rider','Bike_2','Houses','Wall','Street'].map(load));
[bikeG,bike2G].forEach(g=>centred(g));[housesG,wallG,streetG].forEach(g=>centred(g,true));
const K=1400,land=isle.scene;land.scale.setScalar(K);land.updateMatrixWorld(true);scene.add(land);
const G=280,HW=1.9*K,hm=new Float32Array(G*G),cell=v=>clamp((v/HW+.5)*(G-1),0,G-1.001);
function heights(){hm.fill(-1e9);land.traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;const p=o.geometry.attributes.position,ix=o.geometry.index.array,t=[V(0,0,0),V(0,0,0),V(0,0,0)];
for(let i=0;i<ix.length;i+=3){t.forEach((v,k)=>{v.fromBufferAttribute(p,ix[i+k]).applyMatrix4(o.matrixWorld);v.x=(v.x/HW+.5)*(G-1);v.z=(v.z/HW+.5)*(G-1)});const[A,B,C]=t,den=(B.z-C.z)*(A.x-C.x)+(C.x-B.x)*(A.z-C.z);if(Math.abs(den)<1e-9)continue;
for(let z=Math.max(0,Math.ceil(Math.min(A.z,B.z,C.z)));z<=Math.min(G-1,Math.max(A.z,B.z,C.z));z++)for(let x=Math.max(0,Math.ceil(Math.min(A.x,B.x,C.x)));x<=Math.min(G-1,Math.max(A.x,B.x,C.x));x++){
const u=((B.z-C.z)*(x-C.x)+(C.x-B.x)*(z-C.z))/den,w=((C.z-A.z)*(x-C.x)+(A.x-C.x)*(z-C.z))/den;if(u>=-.01&&w>=-.01&&u+w<=1.01)hm[z*G+x]=Math.max(hm[z*G+x],u*A.y+w*B.y+(1-u-w)*C.y)}}});
hm.forEach((h,i)=>{if(h<-1e8)hm[i]=-200})}
heights();
const ground=(x,z)=>{const u=cell(x),w=cell(z),i=u|0,j=w|0,a=u-i,b=w-j,h=(i,j)=>hm[j*G+i];return (h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b};
const PX=[[500,830],[430,823],[370,797],[300,800],[200,800],[115,730],[100,620],[170,540],[130,450],[100,330],[115,200],[200,130],[350,120],[520,130],[680,130],[830,140],[905,220],[890,330],[820,390],[690,390],[600,340],[560,240],[490,215],[450,255],[500,320],[495,429],[580,465],[625,555],[690,600],[800,590],[900,640],[910,760],[820,860],[680,870],[590,850]];
const flatC=new THREE.CatmullRomCurve3(PX.map(([x,y])=>V((x-500)*.00209*K,0,(y-500)*.00209*K)),true,'centripetal');
const pts=flatC.getSpacedPoints(400).slice(0,400);let hs=pts.map(q=>Math.max(ground(q.x,q.z),ground(q.x+6,q.z),ground(q.x,q.z+6)));
for(let n=0;n<90;n++)hs=hs.map((h,i)=>(hs[(i+399)%400]+h+hs[(i+1)%400])/3);
const curve=new THREE.CatmullRomCurve3(pts.map((q,i)=>V(q.x,hs[i]+2.2,q.z)),true,'centripetal');
const L=curve.getLength(),N=2400,ds=L/N,S=[];
for(let i=0;i<N;i++){const p=curve.getPointAt(i/N),t=curve.getTangentAt(i/N);S.push({p,t,th:Math.atan2(t.x,-t.z),r:V(-t.z,0,t.x).normalize()})}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
S.forEach((a,i)=>a.k=wrap(S[(i+3)%N].th-S[(i+N-3)%N].th)/(6*ds));
const at=s=>{const f=((s%L)+L)%L/ds,i=f|0,a=S[i%N],b=S[(i+1)%N],u=f-i;return{p:a.p.clone().lerp(b.p,u),r:a.r,th:a.th+wrap(b.th-a.th)*u,k:a.k+(b.k-a.k)*u,slope:a.t.y}};
function ribbon(d0,d1,y0,y1,m,len=8){const v=[],uv=[],ix=[];for(let i=0;i<=N;i++){const a=S[i%N];
for(const[d,y,u]of[[d0,y0,0],[d1,y1,1]]){v.push(a.p.x+a.r.x*d,a.p.y+y,a.p.z+a.r.z*d);uv.push(u,i*ds/len)}
if(i<N){const j=i*2;ix.push(j,j+1,j+2,j+1,j+3,j+2)}}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
const o=new THREE.Mesh(g,m);o.receiveShadow=true;scene.add(o);return o}
const asphalt=document.createElement('canvas');asphalt.width=asphalt.height=1024;{const g=asphalt.getContext('2d');g.fillStyle='#55565a';g.fillRect(0,0,1024,1024);
for(let i=0;i<90000;i++){const c=60+rnd()*65|0;g.fillStyle=`rgb(${c},${c},${c+3})`;g.fillRect(rnd()*1024,rnd()*1024,1.6,1.6)}
g.fillStyle='#0000001c';g.fillRect(230,0,150,1024);g.fillRect(644,0,150,1024);g.fillStyle='#d9d9d2';g.fillRect(28,0,13,1024);g.fillRect(983,0,13,1024);g.fillRect(506,0,11,450)}
const road=new THREE.CanvasTexture(asphalt);road.wrapT=THREE.RepeatWrapping;road.colorSpace=THREE.SRGBColorSpace;road.anisotropy=16;
ribbon(-5,5,0,0,mat({map:road,roughness:.92,envMapIntensity:.4}),10);
const photo=(n,rx=1,ry=1)=>{const t=TL.load(`./vendor/${n}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t};
const grass=photo('grass');
ribbon(-7,-5,-.05,0,mat({map:grass}));ribbon(5,7,0,-.05,mat({map:grass}));
ribbon(-13,-7,-1.6,-.05,mat({map:grass}));ribbon(7,13,-.05,-1.6,mat({map:grass}));
const stone=photo('stone');stone.center.set(.5,.5);stone.rotation=Math.PI/2;
const wm=mat({map:stone,bumpMap:stone,bumpScale:3});
for(const d of[-7,7]){ribbon(d,d,-.1,1.05,wm,1.3);ribbon(d+Math.sign(d)*.4,d+Math.sign(d)*.4,-.1,1.05,wm,1.3);ribbon(Math.min(d,d+Math.sign(d)*.4),Math.max(d,d+Math.sign(d)*.4),1.05,1.05,wm,.5)}
const near=S.filter((_,i)=>i%5==0);
const plots=[.04,.17,.3,.44,.58,.72,.86].map((f,i)=>{const a=S[f*N|0],d=i%2?44:-44;return{a,p:a.p.clone().addScaledVector(a.r,d)}}).filter(q=>near.every(b=>Math.hypot(b.p.x-q.p.x,b.p.z-q.p.z)>38));
function refine(o){const src=o.geometry,names=Object.keys(src.attributes),data=names.map(n=>{const t=src.attributes[n],r=[];for(let i=0;i<t.count;i++)for(let k=0;k<t.itemSize;k++)r.push(t.getComponent(i,k));return r});
const size=names.map(n=>src.attributes[n].itemSize),w=[],v=V(0,0,0),pi=names.indexOf('position');
const world=i=>{while(w.length<=i){const j=w.length;w.push(v.fromArray(data[pi],j*3).applyMatrix4(o.matrixWorld).clone())}return w[i]};
let ix=src.index?Array.from(src.index.array):[...Array(src.attributes.position.count).keys()];const mids=new Map();
const mid=(a,b)=>{const key=a<b?a+'_'+b:b+'_'+a;if(mids.has(key))return mids.get(key);const A=world(a),B=world(b),x=(A.x+B.x)/2,z=(A.z+B.z)/2,len=Math.hypot(A.x-B.x,A.z-B.z);let m=-1;
if(len>18&&near.some(p=>Math.hypot(p.p.x-x,p.p.z-z)<110+len/2)){m=data[pi].length/3;data.forEach((d,n)=>{for(let k=0;k<size[n];k++)d.push((d[a*size[n]+k]+d[b*size[n]+k])/2)})}mids.set(key,m);return m};
for(let pass=0;pass<8;pass++){const out=[];let split=0;for(let i=0;i<ix.length;i+=3){let t=[ix[i],ix[i+1],ix[i+2]],m=[mid(t[0],t[1]),mid(t[1],t[2]),mid(t[2],t[0])];const n=m.filter(x=>x>=0).length;
if(!n){out.push(...t);continue}split++;const want=n==1?m.findIndex(x=>x>=0):n==2?(m.findIndex(x=>x<0)+1)%3:0;t=[0,1,2].map(k=>t[(k+want)%3]);m=[0,1,2].map(k=>m[(k+want)%3]);
const[A,B,C]=t,[ab,bc,ca]=m;if(n==1)out.push(A,ab,C,ab,B,C);else if(n==2)out.push(ab,B,bc,A,ab,bc,A,bc,C);else out.push(A,ab,ca,ab,B,bc,ca,bc,C,ab,bc,ca)}ix=out;if(!split)break}
const g=new THREE.BufferGeometry();names.forEach((n,k)=>g.setAttribute(n,new THREE.Float32BufferAttribute(data[k],size[k])));g.setIndex(ix);o.geometry=g}
const soil=photo('grass');
land.traverse(o=>{if(!o.isMesh)return;refine(o);const p=o.geometry.attributes.position,a=new Float32Array(p.count*3),uv=new Float32Array(p.count*2),v=V(0,0,0),inv=o.matrixWorld.clone().invert();
for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);uv.set([v.x/14,v.z/14],i*2);let y=v.y;for(const b of near){const d=Math.hypot(b.p.x-v.x,b.p.z-v.z);y=Math.min(y,b.p.y-2.6+Math.max(0,d-65)*1.2)}
for(const q of plots)y=Math.min(y,q.p.y-1.5+Math.max(0,Math.hypot(v.x-q.p.x,v.z-q.p.z)-42)*.7);v.y=y;v.applyMatrix4(inv).toArray(a,i*3)}
o.geometry.setAttribute('position',new THREE.BufferAttribute(a,3));o.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere();o.material=mat({map:soil,color:0x8d9a72,roughness:1})});
heights();
const bank=mat({color:0x46602a});ribbon(-16,-13,-9,-1.6,bank);ribbon(13,16,-1.6,-9,bank);
for(const q of plots){const h=housesG.scene.clone();h.scale.setScalar(30);h.position.copy(q.p);h.position.y-=1.4;h.rotation.y=-q.a.th;h.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});scene.add(h)}
// your street piece, bent along the start straight
for(let k=0;k<6;k++){const g=streetG.scene.clone();g.updateMatrixWorld(true);g.traverse(o=>{if(!o.isMesh)return;const geo=o.geometry.clone(),pa=geo.attributes.position,out=new Float32Array(pa.count*3),v=V(0,0,0);
for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);const c=at((k+.5)*27-v.z*4.8);out.set([c.p.x+c.r.x*v.x*4.8,c.p.y+.04+v.y,c.p.z+c.r.z*v.x*4.8],i*3)}
geo.setAttribute('position',new THREE.BufferAttribute(out,3));geo.computeVertexNormals();geo.computeBoundingSphere();const m=new THREE.Mesh(geo,o.material);m.material.side=2;m.receiveShadow=true;scene.add(m)})}
// your stone wall, lining the villages
wallG.scene.updateMatrixWorld(true);wallG.scene.traverse(o=>{if(!o.isMesh)return;const n=240,im=new THREE.InstancedMesh(o.geometry,o.material,n),d=new THREE.Object3D();
for(let i=0;i<n;i++){const c=at((i>>1)*4.4+((i>>1)/30|0)*L/4.6+200),side=i%2?1:-1;d.position.copy(c.p).addScaledVector(c.r,side*8.4);d.position.y-=.15;d.rotation.y=-c.th;d.scale.setScalar(4);d.updateMatrix();im.setMatrixAt(i,d.matrix.clone().multiply(o.matrixWorld))}scene.add(im)});
const sea=new THREE.Mesh(new THREE.PlaneGeometry(9000,9000).rotateX(-Math.PI/2),mat({color:0x2a5670,roughness:.25,metalness:.4}));sea.position.y=new THREE.Box3().setFromObject(land).min.y+6;scene.add(sea);

// scenery
function scatter(geo,m,n,dMin,dMax,lift,color){const o=new THREE.InstancedMesh(geo,m,n),d=new THREE.Object3D();o.castShadow=true;
for(let i=0;i<n;i++){let x,y,z,a,k=0;do{a=S[rnd()*N|0];let off=(dMin+rnd()*(dMax-dMin))*(rnd()<.5?-1:1);if(S.indexOf(a)<520/ds&&Math.abs(off)>9)off+=Math.sign(off)*13;x=a.p.x+a.r.x*off;z=a.p.z+a.r.z*off;y=a.p.y}while(k++<9&&near.some(b=>(b.p.x-x)**2+(b.p.z-z)**2<(dMin-1)**2));
d.position.set(x,(Math.abs(Math.hypot(x-a.p.x,z-a.p.z))<14?a.p.y-.8:ground(x,z))+lift,z);d.rotation.y=color?-a.th:rnd()*.01+rnd()*6*0;d.scale.setScalar(.7+rnd()*.6);d.updateMatrix();o.setMatrixAt(i,d.matrix);
if(color)o.setColorAt(i,new THREE.Color(color[i%color.length]))}scene.add(o);return d}
function trees(col,n,dMin,dMax,h,sd){const a=new THREE.PlaneGeometry(1,1).translate(0,.5,0),uv=a.attributes.uv;
for(let i=0;i<uv.count;i++)uv.setXY(i,(col+uv.getX(i))/4,uv.getY(i)*.25);
const m=new THREE.MeshLambertMaterial({map:bot,alphaTest:.4,side:THREE.DoubleSide,emissive:0x333333,emissiveMap:bot});
for(const r of[0,Math.PI/2]){seed=sd;scatter(a.clone().rotateY(r).scale(h,h,h),m,n,dMin,dMax,0)}}
trees(0,400,14,60,11,11);trees(1,350,14,80,9,19);trees(2,450,18,90,14,29);trees(1,500,8.3,10,2.2,23);
const flat=n=>mat({map:photo(n)}),win=flat('window'),door=flat('door'),roofM=mat({map:photo('slate',.3,.3)});
const fronts=[['plaster','#ffffff',2],['ashlar','#ffffff',3],['plaster','#e9d3ae',2],['stone','#ffffff',2]].map(([n,c,r])=>mat({map:photo(n,r,r),color:c}));
function house(i,side,k){const a=S[i],h=new THREE.Group(),W2=9+k%3*2,H=6.4,D=7,fm=fronts[k%4];
h.position.copy(a.p).addScaledVector(a.r,side*13.5);h.position.y-=1.5;h.rotation.y=-a.th-side*Math.PI/2;scene.add(h);
const add=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;h.add(o)};
add(new THREE.BoxGeometry(W2,H,D),fm,0,H/2,0);
const tri=new THREE.Shape([new THREE.Vector2(-D/2,0),new THREE.Vector2(D/2,0),new THREE.Vector2(0,2.4)]);
add(new THREE.ExtrudeGeometry(tri,{depth:W2,bevelEnabled:false}).translate(0,0,-W2/2).rotateY(Math.PI/2),fm,0,H,0);
for(const z of[-1,1]){const o=new THREE.BoxGeometry(W2+.5,.14,4.5).rotateX(z*.6);add(o,roofM,0,H+1.27,z*1.85)}
add(new THREE.BoxGeometry(.8,1.8,.8),fronts[3],W2/2-1,H+2,0);
for(const x of[-W2/2+1.8,0,W2/2-1.8])for(const y of[2.7,5]){if(!x&&y<3)continue;add(new THREE.PlaneGeometry(1.7,1.6),win,x,y,D/2+.03);add(new THREE.BoxGeometry(1.4,.12,.2),fronts[1],x,y-.85,D/2+.08)}
add(new THREE.PlaneGeometry(1.5,2.5),door,0,2.7,D/2+.04)}
{const g1=new THREE.PlaneGeometry(1,1).translate(0,.5,0),uv=g1.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(3+uv.getX(i))/4,.5+uv.getY(i)*.25);
const tm=new THREE.MeshLambertMaterial({map:bot,alphaTest:.35,side:2}),n=2400,t=new THREE.InstancedMesh(g1,tm,n),o=new THREE.Object3D();
for(let i=0;i<n;i++){const a=at(rnd()*550),d=(5.3+rnd()*1.5)*(i%2?1:-1);o.position.copy(a.p).addScaledVector(a.r,d);o.position.y-=.08;o.rotation.y=rnd()*6;o.scale.setScalar(.25+rnd()*.3);o.updateMatrix();t.setMatrixAt(i,o.matrix)}scene.add(t)}
function box(w,h,d,m,x,y,z,parent){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o}
const gantry=new THREE.Group();gantry.position.copy(S[0].p);gantry.rotation.y=-S[0].th;scene.add(gantry);
const banner=tex('#10324a',0,0,1,1,g=>{g.fillStyle='#ffd23f';g.font='italic bold 40px sans-serif';g.fillText('CHALLENGE TT',0,142,256)});
for(const x of[-6,6])box(.5,7,.5,mat({color:0x999999}),x,3.5,0,gantry);box(12.5,1.6,.5,mat({map:banner}),0,6.4,0,gantry);

// atmosphere and roadside life
const O={sens:1,shake:1,fov:70,crowd:1,...JSON.parse(localStorage.getItem('ctt-opt')||'{}')};
function spread(geo,m,n,f,cols){const im=new THREE.InstancedMesh(geo,m,n),o=new THREE.Object3D();for(let i=0;i<n;i++){f(o,i);o.updateMatrix();im.setMatrixAt(i,o.matrix);if(cols)im.setColorAt(i,new THREE.Color(cols[rnd()*cols.length|0]))}scene.add(im);return im}
const side=(o,a,b,drop)=>{const q=at(rnd()*L),d=(a+rnd()*(b-a))*(rnd()<.5?-1:1);o.position.copy(q.p).addScaledVector(q.r,d);o.position.y-=drop(Math.abs(d))};
const bank_=d=>d<7?.05:Math.min(1.6,(d-7)*.26);
{const g=new THREE.PlaneGeometry(1,1).translate(0,.5,0),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(3+uv.getX(i))/4,.5+uv.getY(i)*.25);
spread(g,new THREE.MeshLambertMaterial({map:bot,alphaTest:.35,side:2}),14000,o=>{side(o,5.2,12.5,bank_);o.rotation.y=rnd()*6;o.scale.setScalar(.3+rnd()*.55)})}
spread(new THREE.IcosahedronGeometry(.13,0),new THREE.MeshLambertMaterial(),7000,o=>{side(o,7.8,12.8,d=>bank_(d)-.25);o.scale.setScalar(.5+rnd())},[0xffd21f,0xffd21f,0xb05fc0,0xffffff]);
const seat=[...Array(700)].map((_,i)=>{const q=at(i%2?rnd()*500:(i%14)*L/14+rnd()*40),d=(9.3+rnd()*2)*(rnd()<.5?-1:1);return q.p.clone().addScaledVector(q.r,d).add(V(0,-bank_(Math.abs(d)),0))});
spread(new THREE.CapsuleGeometry(.24,.8,3,8),new THREE.MeshLambertMaterial(),700,(o,i)=>{o.position.copy(seat[i]);o.position.y+=.66},[0xc8332b,0x2456a6,0xeeeeee,0x222222,0xf2a81d,0x2f7d4a]);
spread(new THREE.SphereGeometry(.17,8,6),new THREE.MeshLambertMaterial(),700,(o,i)=>{o.position.copy(seat[i]);o.position.y+=1.52},[0xe0b090,0xb9805c,0x8a5a3c]);
const puff=document.createElement('canvas');puff.width=puff.height=256;{const g=puff.getContext('2d');for(let i=0;i<60;i++){const x=60+rnd()*136,y=100+rnd()*56,r=20+rnd()*36,f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'#fff5');f.addColorStop(1,'#fff0');g.fillStyle=f;g.fillRect(0,0,256,256)}}
const cm=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(puff),fog:false});
for(let i=0;i<50;i++){const c=new THREE.Sprite(cm),a=rnd()*6.3,r=2500+rnd()*2500;c.position.set(Math.cos(a)*r,500+rnd()*700,Math.sin(a)*r);c.scale.set(900,450,1);scene.add(c)}
const waves=tex('#808080',.6,5000,160,160);waves.colorSpace=THREE.NoColorSpace;sea.material.bumpMap=waves;sea.material.bumpScale=6;sea.material.needsUpdate=true;

// Strada surfaces and forest (MIT, see vendor/STRADA-LICENSE.txt)
const chip=TL.load('./vendor/strada-chip.webp');chip.wrapS=chip.wrapT=THREE.RepeatWrapping;chip.repeat.set(4,4);chip.anisotropy=16;
scene.traverse(o=>{if(o.isMesh&&o.material.map===road){Object.assign(o.material,{normalMap:chip,roughness:.68,envMapIntensity:.7});o.material.normalScale.set(.9,.9);o.material.needsUpdate=true}});
const wood=TL.load('./vendor/strada-treeline.webp');wood.colorSpace=THREE.SRGBColorSpace;wood.anisotropy=8;
const floorY=sea.position.y+3,spots=[];
for(let n=0;n<40000&&spots.length<6000;n++){const a=S[rnd()*N|0],d=(12+rnd()*rnd()*170)*(rnd()<.5?-1:1),x=a.p.x+a.r.x*d,z=a.p.z+a.r.z*d,y=ground(x,z);
if(y>floorY&&!near.some(b=>(b.p.x-x)**2+(b.p.z-z)**2<110)&&!plots.some(q=>Math.hypot(q.p.x-x,q.p.z-z)<34))spots.push([x,y-.4,z,9+rnd()*14,rnd()*3.14])}
for(let row=0;row<5;row++){const g=new THREE.PlaneGeometry(1,1).translate(0,.5,0),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(row%4+uv.getX(i))/4,(4-row+uv.getY(i))/5);
const m=new THREE.MeshLambertMaterial({map:wood,alphaTest:.45,side:2,emissive:0x222a18,emissiveMap:wood}),mine=spots.filter((_,i)=>i%5==row);
for(const turn of[0,Math.PI/2])spread(g,m,mine.length,(o,i)=>{const[x,y,z,h,r]=mine[i];o.position.set(x,y,z);o.scale.setScalar(h);o.rotation.y=r+turn})}

const rail=mat({color:0x8a9096,metalness:.85,roughness:.4});for(const d of[-6.85,6.85]){ribbon(d,d,.55,.72,rail);ribbon(d*.99,d*.99,.68,.82,rail)}
const stoneGeo=new THREE.DodecahedronGeometry(1,1),sp=stoneGeo.attributes.position;for(let i=0;i<sp.count;i++){const x=sp.getX(i),y=sp.getY(i),z=sp.getZ(i),k=1+.3*Math.sin(x*7+y*3)*Math.cos(z*5+y*6);sp.setXYZ(i,x*k,y*k,z*k)}stoneGeo.computeVertexNormals();
spread(stoneGeo,mat({map:photo('stone',2,2),color:0x8b9186,flatShading:true}),900,o=>{side(o,9,17,bank_);o.rotation.set(rnd(),rnd()*6,rnd());o.scale.set(.6+rnd()*1.8,.5+rnd()*2.2,.6+rnd()*1.8)});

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
function makeBike(B,riderG,ghost){const g=new THREE.Group(),b=B.g.scene.clone();if(!ghost)gloss(b);b.rotation.y=B.turn;b.scale.setScalar(B.sc);b.position.y=B.lift;g.add(b);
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
// one rider per scene object, so the two bikes share him
let sel=0,bike=makeBike(BIKES[0],riderA,false);const ghost=makeBike(BIKES[0],riderB,true),garage=[bike];
garage.push(makeBike(BIKES[1],riderA,false));
function choose(i){sel=i;bike=garage[i];garage.forEach((g,j)=>g.visible=i==j);bike.add(riderA.scene);
document.querySelectorAll('[data-b]').forEach(b=>b.style.opacity=b.dataset.b==i?1:.45);try{best=JSON.parse(localStorage.getItem('ctt3-'+i))}catch{best=null}}
document.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>choose(+b.dataset.b));
$('go').textContent='Start time trial';
// target times from the ideal speed profile
const vm=S.map(a=>Math.min(83,Math.sqrt(13/Math.max(Math.abs(a.k),1e-5))));
for(let n=0;n<2;n++){for(let i=N-1;i>=0;i--)vm[i]=Math.min(vm[i],Math.sqrt(vm[(i+1)%N]**2+24*ds));}
let ideal=0,iv=1;for(let i=0;i<N;i++){const nv=Math.min(vm[i],Math.sqrt(iv*iv+2*9*ds*(1-iv/95)));ideal+=2*ds/(iv+nv);iv=nv}
const LAPS=1;ideal*=LAPS;
const medals=[['Gold',1.07],['Silver',1.16],['Bronze',1.3]].map(([n,m])=>[n,ideal*m]);
const fmt=t=>`${t/60|0}:${(t%60).toFixed(2).padStart(5,'0')}`;
const SECT=['Quay Straight','Glen Climb','The Mountain','Harbour Run'];
let best=null;choose(0);

const keys={};let st,run=false,view=0,assist=true,ac,osc,gain,wind,flashT=0;
const flash=(t,c='#fff',d=2)=>{$('flash').textContent=t;$('flash').style.color=c;flashT=d};
function reset(){st={s:0,d:0,psi:0,v:0,lean:0,t:-3,sec:0,splits:[],rec:[],done:false,wheel:0};flash('')}
reset();
function start(){$('menu').style.display='none';run=true;reset();
if(!ac){ac=new AudioContext();osc=ac.createOscillator();osc.type='sawtooth';const f=ac.createBiquadFilter();f.frequency.value=900;gain=ac.createGain();gain.gain.value=0;osc.connect(f).connect(gain).connect(ac.destination);osc.start();const nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),a=nb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;const n=ac.createBufferSource(),lp=ac.createBiquadFilter();n.buffer=nb;n.loop=true;lp.frequency.value=600;wind=ac.createGain();wind.gain.value=0;n.connect(lp).connect(wind).connect(ac.destination);n.start()}}
$('go').onclick=start;
addEventListener('keydown',e=>{keys[e.code]=1;if(e.code.startsWith('Arrow'))e.preventDefault();
if(e.code=='KeyC')view=(view+1)%3;if(e.code=='KeyR'&&run)start();if(e.code=='KeyA'){assist=!assist;flash('Rider assist '+(assist?'on':'off'))}});
addEventListener('keyup',e=>keys[e.code]=0);
document.querySelectorAll('.t').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=1};b.onpointerup=b.onpointercancel=()=>keys[b.dataset.k]=0});

function step(dt){const q=at(st.s),B=BIKES[sel],G=9.81;st.t+=dt;
if(st.t<0){flash(String(Math.ceil(-st.t)),'#ffd23f',.5);return}
const tuck=!!(keys.ShiftLeft||keys.ShiftRight),raw=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0),steer=st.steer=(st.steer||0)+(raw-(st.steer||0))*Math.min(1,dt*9*O.sens),v=st.v,lat=Math.tan(Math.abs(st.lean));
st.gas=(st.gas||0)+((keys.ArrowUp&&!st.done?1:0)-(st.gas||0))*Math.min(1,dt*5);
st.brk=(st.brk||0)+((keys.ArrowDown||st.done?1:0)-(st.brk||0))*Math.min(1,dt*7);
const room=Math.sqrt(Math.max(0,B.grip**2-lat*lat));
let drive=st.gas*Math.min(B.power*1.25/Math.max(v,10)/B.mass,G*1.15),brake=st.brk*13;
const boost=keys.Space&&st.adr>0&&!st.done;st.adr=clamp((st.adr??.5)+dt*(boost?-.35:(v>55?.07:0)+(Math.abs(st.d)>4.5&&v>30?.2:0)),0,1);if(boost)drive+=5;
if(assist){brake=Math.min(brake,room*G);drive=Math.min(drive,Math.max(2,room*G))}
const gear=1+[24,40,55,68,80].filter(x=>v>x).length;if(gear!=st.gear){st.gear=gear;st.cut=.09}if((st.cut-=dt)>0)drive=0;
const drag=.6*B.cda*(tuck?.7:.95)*v*v/B.mass+(v>.5?.18:0);
st.acc=drive-brake-drag-q.slope*G-(Math.abs(st.d)>5?v*.35:0);st.v=Math.max(0,v+st.acc*dt);
let target=steer*1.1;
if(assist)target+=Math.atan(v*v*q.k/G)*.8-(raw?0:st.psi*1.5+st.d*.03);
const rate=B.roll*1.6*O.sens/(1+v/170)*dt;st.lean+=clamp(clamp(target,-1.1,1.1)-st.lean,-rate,rate);
const yaw=clamp(G*Math.tan(st.lean)/Math.max(v,8),-1,1)*Math.min(1,v/5);
const adv=st.v*Math.cos(st.psi)/Math.max(.4,1-q.k*st.d)*dt;
st.psi=clamp(st.psi+yaw*dt-q.k*adv,-.8,.8);st.d+=st.v*Math.sin(st.psi)*dt;st.s+=adv;st.wheel+=st.v*dt/.31;
const wall=Math.abs(st.d)>6.4;
if(wall){st.d=Math.sign(st.d)*6.4;st.psi*=-.25;st.v*=1-Math.min(.5,dt*1.5);st.hit=1}
if(st.done)return;
if(st.t>=st.rec.length*.1)st.rec.push([st.s,st.d]);
if(st.s>=(st.sec+1)*LAPS*L/4){const i=st.sec++;st.splits.push(st.t);const delta=best?st.t-best.splits[i]:null;
if(st.sec<4)flash(delta==null?`${SECT[i]} ${fmt(st.t)}`:`${delta>0?'+':'−'}${Math.abs(delta).toFixed(2)}`,delta>0?'#ff5a4d':'#59e08a');
else{st.done=true;const pb=!best||st.t<best.time,m=medals.find(x=>st.t<=x[1]);
flash(`${fmt(st.t)}, average ${(LAPS*L/st.t*2.237).toFixed(1)} mph${m?', '+m[0]+' replica':''}${pb?', new best':''}. R to ride again`,'#ffd23f',999);
if(pb){best={time:st.t,splits:st.splits,rec:st.rec};try{localStorage.setItem('ctt3-'+sel,JSON.stringify(best))}catch{}}}}}
function place(obj,s,d,psi,lean,wheel){const q=at(s);obj.position.copy(q.p).addScaledVector(q.r,d);obj.rotation.set(Math.asin(q.slope),-(q.th+psi),-lean);obj.userData.wheels.forEach(w=>w.rotation.x=-wheel);return q}
const pit=makeCockpit(),gear_=makeGear(scene);scene.add(pit.group);
const map=$('map').getContext('2d');
function drawMap(){map.clearRect(0,0,200,200);map.strokeStyle='#fff';map.lineWidth=4;map.beginPath();for(let i=0;i<N;i+=12)map.lineTo(100+S[i].p.x/14,100+S[i].p.z/14);map.closePath();map.stroke();const p=at(st.s).p;map.fillStyle='#ffd23f';map.beginPath();map.arc(100+p.x/14,100+p.z/14,7,0,7);map.fill()}
function hud(){$('time').textContent=fmt(Math.max(0,st.done?st.splits[3]:st.t));
$('info').textContent=`Lap ${Math.min(LAPS,1+(st.s/L|0))} of ${LAPS}: ${SECT[Math.min(3,st.sec)]}\nBest ${best?fmt(best.time):'none yet'}\n`+medals.map(m=>`${m[0]} ${fmt(m[1])}`).join('\n');
const v=st.v*2.237,gear=Math.min(6,1+(v/36|0)),rpm=clamp((v-(gear-1)*36)/36,0,1)*.6+.4;
$('spd').innerHTML=`${v|0}<small>mph, gear ${gear}</small>`;$('rev').firstChild.style.width=rpm*100+'%';$('adr').firstChild.style.width=(st.adr??.5)*100+'%';

st.rpm=rpm;drawDash({rpm:rpm*13000,mph:v,gear,odo:st.s/1609,fuel:1-st.s/L*.6,boost:st.adr??.5,time:new Date().toTimeString().slice(0,5)});
if(osc){osc.frequency.value=40+rpm*150+gear*8;gain.gain.value=run?.06:0;wind.gain.value=run?Math.min(.35,(st.v/90)**2*.35):0}}
const post=makePost(R);dash.id='dash';document.body.append(dash);let last=performance.now();const look=V(0,0,0);
R.setAnimationLoop(now=>{const dt=Math.min(.05,(now-last)/1000);last=now;
if(run)step(dt);flashT-=dt;if(flashT<0)$('flash').textContent='';
const q=place(bike,st.s,st.d,st.psi,st.lean,st.wheel);
const g=best&&run&&best.rec[Math.max(0,st.t*10|0)];ghost.visible=!!g&&Math.hypot(g[0]-st.s,g[1]-st.d)>2.5;if(g)place(ghost,g[0],g[1],0,clamp(Math.atan(st.v**2*at(g[0]).k/9.8),-.9,.9),st.wheel);
const u=bike.userData,tk=keys.ShiftLeft||keys.ShiftRight?1:0;
st.hang=(st.hang||0)+(clamp(st.lean*1.3,-1,1)*Math.min(1,st.v/15)-(st.hang||0))*Math.min(1,dt*4);
st.tk=(st.tk??.3)+((tk?1:keys.ArrowDown?0:.3+Math.min(.4,st.v/150))-(st.tk??.3))*Math.min(1,dt*4);
bike.rotation.x+=clamp((st.acc||0)*.004,-.045,.035);bike.updateMatrixWorld(true);u.pose(st.hang,st.tk);
st.wh=(st.wh||0)+((keys.Space&&st.adr>0&&st.v>5&&st.v<45?.38:0)-(st.wh||0))*Math.min(1,dt*5);bike.rotation.x+=st.wh;bike.position.y+=st.wh*.75;
st.hit=Math.max(0,(st.hit||0)-dt*3);waves.offset.x+=dt*.002;
const pov=view==2&&run;bike.visible=!pov;pit.group.visible=pov;bike.updateMatrixWorld(true);pit.group.position.copy(bike.position);pit.group.quaternion.copy(bike.quaternion);pit.steer((st.steer||0)*.07);gear_(riderA.scene,bike,!pov);dash.style.display=pov||!run?'none':'';
const h=q.th+st.psi*.7,f=V(Math.sin(h),q.slope,-Math.cos(h)),shake=(Math.sin(now*.09)+Math.sin(now*.053))*((st.v/90)**2*.025+(st.hit||0)*.12)*O.shake;
if(pov){cam.position.copy(bike.localToWorld(V(st.hang*.06,1.36-st.tk*.06,.08-st.tk*.08)));look.copy(cam.position).addScaledVector(f,20);look.y-=2.6}
else{const back=view==1&&run?2.7:4.6-Math.min(1.1,st.v*.013);cam.position.copy(bike.position).addScaledVector(f,-back);cam.position.y+=view==1?1.35:1.9;look.copy(bike.position).addScaledVector(f,12);look.y+=.8}
cam.position.y+=shake;
if(!pov){const c=at(st.s-4),off=(cam.position.x-c.p.x)*c.r.x+(cam.position.z-c.p.z)*c.r.z,fix=clamp(off,-6,6)-off;cam.position.x+=c.r.x*fix;cam.position.z+=c.r.z*fix;cam.position.y=Math.max(cam.position.y,c.p.y+1)}cam.near=.08;
cam.up.set(0,1,0).applyAxisAngle(f.normalize(),st.lean*(pov?.7:.25));cam.lookAt(look);
cam.fov=O.fov+(pov?10:0)+st.v*.36+(keys.Space&&st.adr>0?7:0);cam.updateProjectionMatrix();
sun.target.position.copy(bike.position);sun.position.copy(bike.position).addScaledVector(sunDir,150);
if(run){hud();drawMap()}post(scene,cam,run?st.v:0,now)});

document.querySelectorAll('[data-o]').forEach(i=>{i.value=O[i.dataset.o];i.oninput=()=>{O[i.dataset.o]=+i.value;try{localStorage.setItem('ctt-opt',JSON.stringify(O))}catch{}}});
addEventListener('keydown',e=>{if(e.code=='Space')e.preventDefault();if(e.code=='Escape'&&$('menu').style.display=='none'){run=false;if(gain)gain.gain.value=wind.gain.value=0;$('menu').style.display='';$('resume').hidden=false}});
$('resume').onclick=()=>{$('menu').style.display='none';run=true};
