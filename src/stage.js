import * as THREE from 'three';

// A dark tunnel made of light strips. It is only seen in reflections.
export function tunnelEnvironment(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x020304);
  const strip = (w, h, d, x, y, z, k, c = 0xffffff) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  for (let i = -3; i <= 3; i++) strip(2.5, .05, .34, i * 3.4, 4.6, 0, 17);
  for (const z of [4.4, -4.4]) { strip(24, .13, .05, 0, 1.95, z, 11, 0xf3f7ff); strip(24, 1.1, .05, 0, .75, z, .62, 0xaebccb); }
  strip(.05, 1.5, 3.4, 9, 2.4, 0, 1.5, 0xdfe9f5); strip(.05, 1.2, 3.0, -9, 2.2, 0, 1.2, 0xdfe9f5);
  strip(24, .05, 9, 0, -.6, 0, .03);
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, .008, .1, 100); p.dispose(); return rt.texture;
}

// Soft even light for the clay and wireframe steps.
export function studioEnvironment(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x8d8f92);
  const m = new THREE.Mesh(new THREE.BoxGeometry(7, .1, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 6) })); m.position.set(1, 6, 2); s.add(m);
  const f = new THREE.Mesh(new THREE.BoxGeometry(30, .1, 30), new THREE.MeshBasicMaterial({ color: 0x4a4b4d })); f.position.y = -1; s.add(f);
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, .03, .1, 100); p.dispose(); return rt.texture;
}

// Wet asphalt: a mirrored car under a floor that is clear in the puddles and rough elsewhere.
export function wetFloor() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uWet: { value: 1 } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w; uniform float uWet;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
      void main(){
        float puddle=smoothstep(.40,.56,fb(w.xz*.55+3.7)); float g=n(w.xz*190.)*.6+n(w.xz*70.)*.4;
        float d=length(w.xz*vec2(.62,1.)); vec2 q=max(abs(w.xz-vec2(-.16,0.))-vec2(2.25,.62),0.); float shade=1.-.85*exp(-dot(q,q)*9.);
        vec3 c=vec3(.021,.024,.027)*(.55+.9*g)*shade; c=mix(c,vec3(.006,.007,.008),puddle*.8);
        float a=mix(.965,.66,puddle*uWet); a=mix(a,1.,smoothstep(3.5,8.,d)); c=mix(c,vec3(.0015,.0018,.0021),smoothstep(3.,8.5,d));
        gl_FragColor=vec4(c,a); #include <colorspace_fragment>
      }`.replace('; #include', ';\n#include'),
  });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), m); f.rotation.x = -Math.PI / 2; f.renderOrder = 2; return f;
}

export function mirrored(car) { const m = new THREE.Group(); const c = car.clone(true); m.add(c); m.scale.y = -1; return m; }
