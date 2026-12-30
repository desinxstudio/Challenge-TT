import * as THREE from 'three';
export function makePost(R){
const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
const u={tex:{value:rt.texture},k:{value:0},time:{value:0}};
const m=new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`uniform sampler2D tex;uniform float k,time;varying vec2 v;
void main(){
vec2 d=v-vec2(.5,.52);float edge=smoothstep(.18,.62,length(v-vec2(.5,.4)));
vec3 c=vec3(0.);for(int i=0;i<10;i++)c+=textureLod(tex,v-d*k*edge*.09*float(i)/9.,0.).rgb;c/=10.;
vec3 b=vec3(0.);for(int l=3;l<7;l++){float o=exp2(float(l))/1200.;
for(int i=0;i<4;i++){vec2 p=vec2(i<2?o:-o,mod(float(i),2.)<1.?o:-o);b+=max(textureLod(tex,v+p,float(l)).rgb-1.6,0.);}}
c+=b*.035;
float g=dot(c,vec3(.21,.72,.07));c=mix(vec3(g),c,1.12);
c*=mix(vec3(.93,.99,1.08),vec3(1.07,1.,.92),smoothstep(0.,1.2,g));
c*=1.-.45*smoothstep(.35,.95,length(d));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(fract(sin(dot(v+fract(time),vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
}`});
const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m),s=new THREE.Scene().add(quad),c=new THREE.Camera(),size=new THREE.Vector2();quad.frustumCulled=false;
return(scene,cam,speed,now)=>{R.getDrawingBufferSize(size);if(rt.width!=size.x||rt.height!=size.y)rt.setSize(size.x,size.y);
u.k.value=THREE.MathUtils.clamp((speed-25)/60,0,1);u.time.value=now*.001;
R.setRenderTarget(rt);R.render(scene,cam);R.setRenderTarget(null);R.render(s,c)}}
