// Approximate Snaefell Mountain Course: [name, lat, lon, metres above sea, town]
const P=[['Grandstand',54.168,-4.478,80,1],['Quarterbridge',54.158,-4.5,30,1],['Braddan',54.163,-4.507,35,1],['Union Mills',54.176,-4.537,50,1],['Crosby',54.182,-4.572,90,1],['Greeba',54.195,-4.61,80],['Ballacraine',54.202,-4.637,70],['Glen Helen',54.224,-4.64,100],['Cronk-y-Voddy',54.244,-4.625,190],['Barregarrow',54.262,-4.607,110],['Kirk Michael',54.284,-4.586,40,1],['Ballaugh',54.31,-4.541,20,1],['Sulby',54.319,-4.483,20],['Ginger Hall',54.322,-4.45,25],['Ramsey',54.322,-4.383,10,1],['May Hill',54.313,-4.381,60,1],['Gooseneck',54.303,-4.402,190],["Guthrie's",54.288,-4.415,300],['Mountain Box',54.275,-4.435,330],['Black Hut',54.262,-4.45,400],['Bungalow',54.249,-4.462,420],['Brandywell',54.228,-4.477,420],['Windy Corner',54.215,-4.47,390],["Kate's Cottage",54.202,-4.46,280],['Creg-ny-Baa',54.194,-4.453,180],['Brandish',54.187,-4.461,130],['Hillberry',54.178,-4.456,80],['Signpost',54.177,-4.468,90],["Governor's Bridge",54.17,-4.469,65,1]];
export function world({THREE,scene,TL,bot,tex,mat,rnd}){
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),xz=(la,lo,h)=>V((lo+4.5)*65000*.18,h*.22,-(la-54.24)*111000*.18),ctl=P.map(p=>xz(p[1],p[2],p[3]));
const base=new THREE.CatmullRomCurve3(ctl,true,'centripetal'),BL=base.getLength();
const curve=new THREE.CatmullRomCurve3(base.getSpacedPoints(360).slice(0,360).map((p,i)=>{const t=base.getTangentAt(i/360),w=Math.sin(i/360*BL/75)*14*Math.min(1,i/8,(360-i)/8);return p.add(V(-t.z*w,0,t.x*w))}),true,'centripetal');
const L=curve.getLength(),N=3000,ds=L/N,S=[],wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
for(let i=0;i<N;i++){const p=curve.getPointAt(i/N),t=curve.getTangentAt(i/N);S.push({p,t,th:Math.atan2(t.x,-t.z),r:V(-t.z,0,t.x).normalize()})}
S.forEach((a,i)=>a.k=wrap(S[(i+4)%N].th-S[(i+N-4)%N].th)/(8*ds));
const at=s=>{const f=((s%L)+L)%L/ds,i=f|0,a=S[i%N],b=S[(i+1)%N],u=f-i;return{p:a.p.clone().lerp(b.p,u),r:a.r,th:a.th+wrap(b.th-a.th)*u,k:a.k+(b.k-a.k)*u,slope:a.t.y}};
// terrain
const G=440,W=6000,cell=W/(G-1),dist=new Float32Array(G*G).fill(1e9),rh=new Float32Array(G*G),hm=new Float32Array(G*G),R=14;
S.forEach((a,i)=>{if(i%2)return;const ci=Math.round((a.p.x+W/2)/cell),cj=Math.round((a.p.z+W/2)/cell);for(let j=cj-R;j<=cj+R;j++)for(let k=ci-R;k<=ci+R;k++){if(j<0||k<0||j>=G||k>=G)continue;const d=Math.hypot(k*cell-W/2-a.p.x,j*cell-W/2-a.p.z),n=j*G+k;if(d<dist[n]){dist[n]=d;rh[n]=a.p.y}}});
const snae=xz(54.263,-4.462,621),geo=new THREE.PlaneGeometry(W,W,G-1,G-1).rotateX(-Math.PI/2),pos=geo.attributes.position,col=new Float32Array(G*G*3),c=new THREE.Color(),ss=THREE.MathUtils.smoothstep;
for(let n=0;n<G*G;n++){const x=pos.getX(n),z=pos.getZ(n);let w=0,h=0;for(const q of ctl){const k=1/(((q.x-x)**2+(q.z-z)**2)**1.5+1e6);w+=k;h+=k*q.y}h/=w;
h+=Math.max(0,snae.y-h)*Math.exp(-((x-snae.x)**2+(z-snae.z)**2)/160000)+Math.sin(x/170)*Math.cos(z/210)*12+Math.sin((x+z)/67)*4;
h-=ss(Math.hypot((x-z)*.7/2100,(x+z)*.7/1350),.9,1.3)*(h+25);
const d=dist[n],y=d<1e8?THREE.MathUtils.lerp(rh[n]-1,h,ss(d,24,150)):h;hm[n]=y;pos.setY(n,y);
const patch=Math.sin(Math.floor((x+z*.3)/110)*12.9+Math.floor(z/130)*78.2);
c.set(y<1?0xb9a878:y>62?(patch>0?0x6d6a3c:0x6a5a46):d>30&&patch>.55?0xd2b45e:patch<-.4?0x4f7a2c:0x6f8f38).toArray(col,n*3)}
geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
const noise=tex('#d0d0d0',.35,9000,240,240),land=new THREE.Mesh(geo,mat({map:noise,vertexColors:true,side:0}));land.receiveShadow=true;scene.add(land);
const ground=(x,z)=>{const u=THREE.MathUtils.clamp((x+W/2)/cell,0,G-1.001),v=THREE.MathUtils.clamp((z+W/2)/cell,0,G-1.001),i=u|0,j=v|0,a=u-i,b=v-j,g=(i,j)=>hm[j*G+i];return(g(i,j)*(1-a)+g(i+1,j)*a)*(1-b)+(g(i,j+1)*(1-a)+g(i+1,j+1)*a)*b};
const sea=new THREE.Mesh(new THREE.PlaneGeometry(16000,16000).rotateX(-Math.PI/2),mat({color:0x2d5874,roughness:.2,metalness:.4}));sea.position.y=-3;scene.add(sea);
// road
function ribbon(d0,d1,y0,y1,m,len=8){const v=[],uv=[],ix=[];for(let i=0;i<=N;i++){const a=S[i%N];for(const[d,y,u]of[[d0,y0,0],[d1,y1,1]]){v.push(a.p.x+a.r.x*d,a.p.y+y,a.p.z+a.r.z*d);uv.push(u,i*ds/len)}if(i<N){const j=i*2;ix.push(j,j+1,j+2,j+1,j+3,j+2)}}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const o=new THREE.Mesh(g,m);o.receiveShadow=true;scene.add(o);return o}
const asphalt=tex('#66676b',.22,14000,1,1,g=>{g.fillStyle='#0002';g.fillRect(55,0,45,256);g.fillRect(155,0,45,256);g.fillStyle='#e8e8e0';g.fillRect(8,0,4,256);g.fillRect(244,0,4,256);g.fillRect(126,0,4,100)});
const roadMesh=ribbon(-5,5,0,0,mat({map:asphalt,roughness:.85}),12);
const verge=mat({color:0x5d7a33,map:tex('#ccc',.4,5000,3,1)});for(const s of[-1,1]){ribbon(s*5,s*9,-.01,-.15,verge);ribbon(s*9,s*22,-.15,-2.4,verge)}
// roadside
const D=new THREE.Object3D(),C=new THREE.Color();
const batch=(g,m,list,shadow=true)=>{const o=new THREE.InstancedMesh(g,m,list.length);list.forEach(([p,ry,sx,sy,sz,color],i)=>{D.position.copy(p);D.rotation.set(0,ry,0);D.scale.set(sx,sy,sz);D.updateMatrix();o.setMatrixAt(i,D.matrix);if(color!=null)o.setColorAt(i,C.set(color))});o.castShadow=shadow;o.receiveShadow=true;scene.add(o)};
const off=(s,d,y=0)=>{const q=at(s);return q.p.addScaledVector(q.r,d).add(V(0,y,0))},clear=(p,m)=>!S.some((a,i)=>i%3==0&&(a.p.x-p.x)**2+(a.p.z-p.z)**2<m*m);
const near=p=>{let b=0,m=1e9;ctl.forEach((q,i)=>{const d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<m){m=d;b=i}});return b},town=s=>P[near(at(s).p)][4];
const houses=[],roofs=[],chim=[],walls=[],posts=[],rails=[],tyres=[],body=[],heads=[],trees=[[],[],[]];
const paint=[0xf4f2ea,0xf4f2ea,0xe7a9a0,0xc3dbe2,0xf0dfae,0xb4574a],shirt=[0xd33b32,0x2b62b5,0xeeeeee,0x222222,0xf0b41e,0x3b8f57];
for(let s=0;s<L;s+=8)for(const side of[-1,1]){const ry=-at(s).th;
if(town(s)){const p=off(s,side*15.5,-.4);if(clear(p,13)){const h=5+((s/40|0)%3),color=paint[(s/8|0)*(side+2)%6];houses.push([p,ry,6,h,7.8,color]);roofs.push([p.clone().add(V(0,h,0)),ry,4,2.4,8]);if(s%16<8)chim.push([p.clone().add(V(0,h+1,0)),ry,.9,2.4,.9,0x9a4a38])}
walls.push([off(s,side*7.2,.4),ry,.5,.9,8.2,side>0?0xe8e6de:0x77746c]);
if(rnd()<.5)for(let k=0;k<4;k++){const q=off(s+rnd()*7,side*(8.3+rnd()*1.4),.55);body.push([q,0,1,1,1,shirt[rnd()*6|0]]);heads.push([q.clone().add(V(0,.82,0)),0,1,1,1,0xc99a7c])}}
else{const moor=at(s).p.y>55;if(side>0||moor){posts.push([off(s,side*7.4,.55),ry,.14,1.2,.14]);for(const y of[.55,.95])rails.push([off(s+4,side*7.4,y),-at(s+4).th,.07,.12,8.3])}else walls.push([off(s,side*7.3,.35),ry,.7,.9,8.3,0x6f6d66]);
if(!moor)for(let k=0;k<3;k++){const d=k?14+rnd()*55:9+rnd()*4,q=off(s+rnd()*8,side*d);if(!clear(q,8.5))continue;if(d>20)q.y=ground(q.x,q.z);const t=rnd()*3|0,sc=k?8+rnd()*9:5+rnd()*5;trees[t].push([q,rnd()*3,sc,sc,sc])}
else if(rnd()<.4){const q=off(s,side*(9+rnd()*20),-.5);if(clear(q,8.5))trees[2].push([q,rnd()*3,2,1.4,2,0xc9b23a])}}
if(Math.abs(at(s).k)>.008&&side==Math.sign(-at(s).k))for(let k=0;k<3;k++)tyres.push([off(s+k*2.6,side*6.8,.3),0,1,1,1])}
const win=tex('#f4f4f4',.06,900,1,1,g=>{for(const y of[40,150])for(const x of[30,105,180]){g.fillStyle='#fff';g.fillRect(x-4,y-4,52,70);g.fillStyle='#2b3942';g.fillRect(x,y,44,62);g.fillStyle='#ddd';g.fillRect(x+20,y,4,62)}});
const box=new THREE.BoxGeometry(1,1,1),up=box.clone().translate(0,.5,0),white=()=>mat({side:0});
batch(up,mat({map:win,side:0}),houses);batch(new THREE.CylinderGeometry(1,1,1,3).rotateX(-Math.PI/2).translate(0,.5,0).scale(1,.67,1),mat({color:0x45494f}),roofs);batch(up,white(),chim);
batch(box,mat({map:tex('#bbb',.6,5000,4,1),side:0}),walls);const wood=mat({color:0x6b5238});batch(box,wood,posts);batch(box,wood,rails);
batch(new THREE.TorusGeometry(.45,.2,6,12).rotateX(Math.PI/2).scale(1,2.2,1),mat({color:0x17181a}),tyres);
batch(new THREE.CapsuleGeometry(.24,.75,3,8),white(),body);batch(new THREE.SphereGeometry(.16,8,8),white(),heads);
trees.forEach((list,col_)=>{const a=new THREE.PlaneGeometry(1,1).translate(0,.5,0),uv=a.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(col_+uv.getX(i))/4,uv.getY(i)*.25);
const m=new THREE.MeshLambertMaterial({map:bot,alphaTest:.4,side:2,emissive:0x333333,emissiveMap:bot});for(const r of[0,Math.PI/2])batch(a.clone().rotateY(r),m,list)});
// start gantry
const g=new THREE.Group();g.position.copy(S[0].p);g.rotation.y=-S[0].th;scene.add(g);const banner=tex('#10324a',0,0,1,1,c=>{c.fillStyle='#ffd23f';c.font='italic bold 34px sans-serif';c.fillText('ISLE OF MAN TT',0,140,256)});
for(const[w,h,d,x,y,m]of[[.5,7,.5,-6,3.5],[.5,7,.5,6,3.5],[12.5,1.6,.5,0,6.4,mat({map:banner})]]){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m||mat({color:0x999999}));o.position.set(x,y,0);g.add(o)}
return{S,L,N,ds,at,wrap,ground,roadMesh,where:s=>P[near(at(s).p)][0]}}
