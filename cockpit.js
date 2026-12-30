import * as THREE from 'three';
export const dash=document.createElement('canvas');dash.width=640;dash.height=420;
const g=dash.getContext('2d'),tex=new THREE.CanvasTexture(dash);tex.colorSpace=THREE.SRGBColorSpace;
const TAU=Math.PI*2,ang=r=>Math.PI/2+r/14*Math.PI*1.25;
const text=(t,x,y,s,c,a='center')=>{g.fillStyle=c;g.font=`italic 800 ${s}px 'Barlow Condensed',sans-serif`;g.textAlign=a;g.fillText(t,x,y)};
const box=(c,x,y,w,h,r)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
export function drawDash({rpm=1000,mph=0,gear=1,odo=0,fuel=1,boost=0,time='0:00'}){
g.clearRect(0,0,640,420);box('#0b0c0f',0,20,640,390,150);
const cx=230,cy=220,arc=(a,b,r,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(cx,cy,r,ang(a),ang(b));g.stroke()};
for(let i=0;i<14;i++)arc(i+.1,i+.8,180,18,i<rpm/1000?(i<9?'#ff2d6a':'#8fb4ff'):'#262a36');
arc(10,14,148,22,'#8c1524');
for(let i=0;i<=56;i++){const a=ang(i/4),l=i%4?10:22;g.strokeStyle='#4f7dff';g.lineWidth=i%4?2:5;g.beginPath();g.moveTo(cx+Math.cos(a)*158,cy+Math.sin(a)*158);g.lineTo(cx+Math.cos(a)*(158-l),cy+Math.sin(a)*(158-l));g.stroke();if(!(i%4))text(i/4,cx+Math.cos(a)*115,cy+Math.sin(a)*115+9,26,'#7fa2ff')}
const a=ang(rpm/1000);g.strokeStyle='#ff2222';g.lineWidth=7;g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*150,cy+Math.sin(a)*150);g.stroke();
g.fillStyle='#15161a';g.beginPath();g.arc(cx,cy,34,0,TAU);g.fill();
box('#8fd68a',320,190,300,170,10);text(time,335,222,30,'#10210f','left');text('GEAR '+gear,605,226,40,'#10210f','right');
text(mph|0,500,315,96,'#10210f','right');text('mph',510,313,26,'#10210f','left');text('ODO '+odo.toFixed(1)+' mi',335,348,26,'#10210f','left');
for(let i=0;i<5;i++)box(i<fuel*5?'#10210f':'#6aa766',585,335-i*20,22,14,2);
g.fillStyle=rpm>11800?'#ff2b1d':'#3a1210';g.beginPath();g.arc(560,75,30,0,TAU);g.fill();
text('N',390,100,34,mph<1?'#3dff74':'#1d3524');text('BOOST',390,150,26,'#8a93a6','left');box('#262a36',470,132,120,16,4);box('#ff3b2f',470,132,120*boost,16,4);
tex.needsUpdate=true}

const std=(color,metalness=.3,roughness=.45,extra)=>new THREE.MeshPhysicalMaterial({color,metalness,roughness,...extra});
const paint=std(0xa3070f,.7,.25,{clearcoat:1}),black=std(0x0c0c0e,.2,.5),alu=std(0xb9bec6,1,.28),leather=std(0x141418,.1,.55),gold=std(0xb8892c,1,.3),V=(x,y,z)=>new THREE.Vector3(x,y,z);
const add=(p,geo,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o};
const rod=(p,a,b,r,m)=>{const d=b.clone().sub(a),o=add(p,new THREE.CapsuleGeometry(r,d.length(),4,12),m);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o};
export function makeCockpit(){const c=new THREE.Group(),bars=new THREE.Group();c.add(bars);
const tank=add(c,new THREE.SphereGeometry(.2,32,20),paint,0,.86,-.12);tank.scale.set(1,.7,1.6);
for(const s of[-1,1]){add(bars,new THREE.CylinderGeometry(.038,.038,.09,24),gold,s*.12,.96,-.5);add(bars,new THREE.CylinderGeometry(.018,.018,.11,16),alu,s*.12,.97,-.5);
rod(bars,V(s*.14,.96,-.5),V(s*.27,.95,-.44),.017,alu);rod(bars,V(s*.27,.95,-.44),V(s*.38,.94,-.4),.027,black);rod(bars,V(s*.22,.95,-.52),V(s*.38,.945,-.49),.008,alu);
rod(bars,V(s*.33,.96,-.41),V(s*.33,.95,-.45),.038,leather);rod(bars,V(s*.34,.95,-.39),V(s*.3,1,-.14),.05,leather);rod(bars,V(s*.3,1,-.14),V(s*.27,1.08,.14),.065,leather);
rod(c,V(s*.2,.9,-.55),V(s*.13,1.05,-.86),.045,paint)}
add(bars,new THREE.BoxGeometry(.27,.035,.09),alu,0,.945,-.5);add(bars,new THREE.CylinderGeometry(.028,.028,.02,24),gold,0,.975,-.5);add(bars,new THREE.CylinderGeometry(.032,.032,.05,20),black,.2,1,-.52);
const face=add(c,new THREE.PlaneGeometry(.26,.17),new THREE.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false}),0,1.055,-.66);face.rotation.x=-.45;
const shape=new THREE.Shape();shape.moveTo(-.2,0);shape.quadraticCurveTo(-.17,.15,0,.17);shape.quadraticCurveTo(.17,.15,.2,0);shape.lineTo(-.2,0);
const scr=add(c,new THREE.ShapeGeometry(shape,24),std(0x10141c,.6,.08,{transparent:true,opacity:.45,side:2}),0,1.07,-.78);scr.rotation.x=-.75;
const nose=add(c,new THREE.SphereGeometry(.22,32,16,0,TAU,0,Math.PI/2),paint,0,.94,-.78);nose.scale.set(1,.5,.8);
return{group:c,steer:a=>bars.rotation.y=-a}}

export function gloss(root){root.traverse(o=>{if(!o.isMesh)return;const s=o.material;o.material=std(s.color,.65,.26,{map:s.map,normalMap:s.normalMap,side:s.side,vertexColors:s.vertexColors,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:1.6})})}

export function makeGear(scene){const G=new THREE.Group();scene.add(G);const part=()=>{const p=new THREE.Group();G.add(p);return p};
const helmet=part();add(helmet,new THREE.SphereGeometry(.165,32,24),paint).scale.set(1,1,1.12);add(helmet,new THREE.SphereGeometry(.169,32,12,Math.PI*1.15,Math.PI*.7,1.15,.6),std(0x0a1830,1,.05)).scale.set(1,1,1.12);add(helmet,new THREE.TorusGeometry(.166,.012,8,48),alu).rotation.y=Math.PI/2;
const hump=part();add(hump,new THREE.CapsuleGeometry(.07,.16,6,16),leather).rotation.x=Math.PI/2;
const cv=document.createElement('canvas');cv.width=256;cv.height=128;{const x=cv.getContext('2d');x.fillStyle='#fff';x.font='italic 900 100px sans-serif';x.textAlign='center';x.fillText('TT 7',128,100)}
add(hump,new THREE.PlaneGeometry(.22,.11),new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(cv),transparent:true}),0,.075,.02).rotation.x=-Math.PI/2;
const knees=[part(),part()],hands=[part(),part()];knees.forEach(k=>add(k,new THREE.SphereGeometry(.06,16,12),alu).scale.set(.8,1.3,.8));hands.forEach(h=>add(h,new THREE.SphereGeometry(.055,16,12),paint).scale.set(1,.8,1.4));
G.traverse(o=>o.castShadow=true);const q=new THREE.Quaternion(),a=V(),b=V();
return(rider,bike,show)=>{G.visible=show;if(!show)return;bike.updateMatrixWorld(true);bike.getWorldQuaternion(q);const at=(n,v)=>rider.getObjectByName(n).getWorldPosition(v);
helmet.position.copy(at('neck',a).lerp(at('head_end',b),.6));hump.position.copy(at('Hips',a).lerp(at('neck',b),.68)).add(V(0,.14,0).applyQuaternion(q));
['Left','Right'].forEach((s,i)=>{at(s+'Leg',knees[i].position);at(s+'Hand',hands[i].position)});G.children.forEach(p=>p.quaternion.copy(q))}}
