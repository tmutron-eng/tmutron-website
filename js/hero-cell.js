/* ══════════════════════════════════════════════════
   MCU — HERO ROBOT CELL
   A small shaded 3D robot cell for the team and academics
   heroes, in the same metal, red and glow language as the
   home arms. Two modes:
     team      — arms hang member cards from the belt onto a rack
     academics — a scanner reads exam files on the belt; one arm
                 shelves them, one arm feeds the drive bay
   Decoration only. Pauses offscreen. Reduced motion renders
   one clean still frame and stops.
   ══════════════════════════════════════════════════ */
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export function bootHeroCell(opts){
  try{ run(opts||{}); }
  catch(err){
    if(opts&&opts.stage) opts.stage.classList.add('cell-fallback');
    console.warn('hero cell skipped', err);
  }
}

function run(opts){
  const canvas=opts.canvas, stage=opts.stage, hero=opts.hero;
  if(!canvas||!stage||!hero) return;
  const mode=opts.mode==='academics'?'academics':'team';
  const lite=!!(window.MCU&&window.MCU.lite)||!!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reduce=!!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;

  /* ---------- renderer, camera, light ---------- */
  const R=new THREE.WebGLRenderer({canvas,antialias:!lite,alpha:true,powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(window.devicePixelRatio||1,lite?1:1.5));
  R.toneMapping=THREE.ACESFilmicToneMapping; R.toneMappingExposure=1.0;
  const scene=new THREE.Scene(); scene.background=null;
  scene.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;
  const camera=new THREE.PerspectiveCamera(40,1,.1,80);
  scene.add(new THREE.HemisphereLight(0xffe6d8,0x221a1a,.5));
  const sun=new THREE.DirectionalLight(0xfff3e8,2.3); sun.position.set(5,8,6); scene.add(sun);
  const rim=new THREE.DirectionalLight(0xff8a68,.5); rim.position.set(-6,4,-3); scene.add(rim);
  const glow=new THREE.PointLight(0xe31b23,24,20,2); glow.position.set(0,2.6,1.6); scene.add(glow);

  /* bloom pipeline that keeps the canvas transparent, same as the home hero */
  let composer=null;
  if(!lite){
    composer=new EffectComposer(R);
    composer.addPass(new RenderPass(scene,camera));
    const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.36,.55,.5);
    bloom.blendMaterial.fragmentShader='uniform float opacity;uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 t=texture2D(tDiffuse,vUv);gl_FragColor=vec4(t.rgb*opacity,0.0);}';
    bloom.blendMaterial.blending=THREE.CustomBlending;
    bloom.blendMaterial.blendEquation=THREE.AddEquation;
    bloom.blendMaterial.blendSrc=THREE.OneFactor; bloom.blendMaterial.blendDst=THREE.OneFactor;
    bloom.blendMaterial.blendSrcAlpha=THREE.ZeroFactor; bloom.blendMaterial.blendDstAlpha=THREE.OneFactor;
    bloom.blendMaterial.needsUpdate=true;
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.addPass(new ShaderPass({
      uniforms:{tDiffuse:{value:null}},
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float a=clamp(max(c.a,max(c.r,max(c.g,c.b))),0.0,1.0);gl_FragColor=vec4(c.rgb*a,a);}'
    }));
  }

  /* ---------- materials ---------- */
  const darkM=new THREE.MeshStandardMaterial({color:0x343942,metalness:.85,roughness:.36,flatShading:true});
  const steelM=new THREE.MeshStandardMaterial({color:0xb4bac4,metalness:1,roughness:.22});
  const redM=new THREE.MeshStandardMaterial({color:0xe31b23,emissive:0xe31b23,emissiveIntensity:.72});
  const blackM=new THREE.MeshStandardMaterial({color:0x1d1b1e,metalness:.72,roughness:.48});
  const panelM=new THREE.MeshStandardMaterial({color:0x2b2423,metalness:.55,roughness:.55});
  const creamM=new THREE.MeshStandardMaterial({color:0xdcd0c2,metalness:.12,roughness:.7});
  const warmM=new THREE.MeshStandardMaterial({color:0xd9cfc6,metalness:.75,roughness:.32});
  const mk=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);return o;};

  function gridTexture(rep){
    const c=document.createElement('canvas'); c.width=512; c.height=256;
    const x=c.getContext('2d');
    x.fillStyle='#1d1717'; x.fillRect(0,0,512,256);
    x.strokeStyle='rgba(255,236,222,.07)'; x.lineWidth=1;
    for(let i=0;i<=512;i+=32){x.beginPath();x.moveTo(i+.5,0);x.lineTo(i+.5,256);x.stroke();}
    for(let j=0;j<=256;j+=32){x.beginPath();x.moveTo(0,j+.5);x.lineTo(512,j+.5);x.stroke();}
    x.strokeStyle='rgba(227,27,35,.6)'; x.lineWidth=2;
    x.beginPath(); x.moveTo(0,246); x.lineTo(512,246); x.stroke();
    x.fillStyle='rgba(255,236,222,.14)';
    for(let i=16;i<512;i+=96) x.fillRect(i,12,26,2);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.set(rep,1); return t;
  }
  const beltC=document.createElement('canvas'); beltC.width=256; beltC.height=64;
  {
    const x=beltC.getContext('2d');
    x.fillStyle='#332a27'; x.fillRect(0,0,256,64);
    x.fillStyle='#241d1b'; for(let i=0;i<256;i+=32) x.fillRect(i,0,14,64);
    x.fillStyle='rgba(227,27,35,.55)'; x.fillRect(0,30,256,4);
  }
  const beltTex=new THREE.CanvasTexture(beltC); beltTex.colorSpace=THREE.SRGBColorSpace;
  beltTex.wrapS=THREE.RepeatWrapping; beltTex.repeat.set(2.6,1);

  /* ---------- the cell ---------- */
  const cell=new THREE.Group(); cell.rotation.y=-0.2; scene.add(cell);

  /* floor, back wall, frame */
  cell.add(mk(new THREE.BoxGeometry(12.8,.26,6.0),blackM,0,-.13,0));
  cell.add(mk(new THREE.BoxGeometry(12.8,.07,.08),redM,0,.02,3.0));
  cell.add(mk(new THREE.BoxGeometry(10.6,.03,.09),steelM,0,.02,-1.6));
  const wallMat=new THREE.MeshStandardMaterial({map:gridTexture(2),metalness:.35,roughness:.62});
  cell.add(mk(new THREE.BoxGeometry(12.6,4.95,.24),wallMat,0,2.42,-2.86));
  for(const sx of [-1,1]){
    cell.add(mk(new THREE.BoxGeometry(.24,5.6,.55),darkM,sx*6.22,2.8,-2.66));
    cell.add(mk(new THREE.BoxGeometry(.08,4.4,.06),redM,sx*6.28,2.7,-2.36));
    cell.add(mk(new THREE.BoxGeometry(1.1,.2,.62),steelM,sx*5.85,.1,-2.6));
  }
  cell.add(mk(new THREE.BoxGeometry(12.3,.28,.42),darkM,0,5.1,-2.2));
  cell.add(mk(new THREE.BoxGeometry(12.3,.06,.06),redM,0,5.1,-1.98));
  const lamps=[];
  [-3.8,-1.5,1.5,3.8].forEach(x=>{
    cell.add(mk(new THREE.CylinderGeometry(.13,.16,.24,12),steelM,x,4.84,-2.2));
    const b=mk(new THREE.SphereGeometry(.09,10,8),new THREE.MeshBasicMaterial({color:0xffd9c4}),x,4.68,-2.2);
    cell.add(b); lamps.push(b);
  });

  /* conveyor */
  const belt=new THREE.Group(); cell.add(belt);
  belt.add(mk(new THREE.BoxGeometry(9.8,.34,1.72),blackM,0,1.06,.75));
  const beltTop=new THREE.Mesh(new THREE.PlaneGeometry(9.5,1.34),new THREE.MeshStandardMaterial({map:beltTex,color:0xffffff,metalness:.35,roughness:.6}));
  beltTop.rotation.x=-Math.PI/2; beltTop.position.set(0,1.24,.75); belt.add(beltTop);
  for(const sz of [-1,1]){
    belt.add(mk(new THREE.BoxGeometry(9.9,.24,.12),steelM,0,1.3,.75+sz*.82));
    belt.add(mk(new THREE.BoxGeometry(9.9,.05,.06),redM,0,1.44,.75+sz*.82));
  }
  for(const x of [-4.4,-1.5,1.5,4.4]) for(const sz of [-1,1])
    belt.add(mk(new THREE.CylinderGeometry(.09,.09,1.0,8),darkM,x,.52,.75+sz*.58));
  for(const sx of [-1,1]){
    const roll=mk(new THREE.CylinderGeometry(.24,.24,1.56,14),steelM,sx*4.92,1.12,.75);
    roll.rotation.x=Math.PI/2; belt.add(roll);
    cell.add(mk(new THREE.CylinderGeometry(.11,.11,.1,12),redM,sx*4.92,1.12,.75));
  }

  /* ---------- articulated arms (same build as the home arms) ---------- */
  const L=2.4, Y=new THREE.Vector3(0,1,0), Z=new THREE.Vector3(0,0,1);
  const _u=new THREE.Vector3(),_n=new THREE.Vector3(),_E=new THREE.Vector3(),_T=new THREE.Vector3(),
        _a=new THREE.Vector3(),_h=new THREE.Vector3(),_d=new THREE.Vector3();
  function limb(){
    const g=new THREE.Group();
    g.add(mk(new THREE.CylinderGeometry(.26,.36,L-1.1,8),darkM,0,L/2,0));
    for(const s of [-1,1]){
      g.add(mk(new THREE.CylinderGeometry(.06,.06,L*.55,8),steelM,s*.42,L*.58,0));
      g.add(mk(new THREE.CylinderGeometry(.12,.12,L*.3,10),darkM,s*.42,L*.3,0));
    }
    g.add(mk(new THREE.BoxGeometry(.06,L*.6,.06),redM,0,L/2,.34));
    g.add(mk(new THREE.BoxGeometry(.06,L*.6,.06),redM,0,L/2,-.34));
    for(let k=1;k<4;k++) g.add(mk(new THREE.TorusGeometry(.38,.035,6,14).rotateX(Math.PI/2),steelM,0,L*k/4,0));
    return g;
  }
  function makeArm(sx){
    const A={sx,dy:1,base:new THREE.Vector3(sx*3.7,1.66,-1.05),tg:new THREE.Vector3(),hover:new THREE.Vector3(),open:.32};
    A.u=limb(); A.f=limb();
    A.sh=new THREE.Group(); A.sh.add(mk(new THREE.SphereGeometry(.52,14,10),darkM)); A.shr=mk(new THREE.TorusGeometry(.62,.06,8,24),steelM); A.sh.add(A.shr);
    A.el=new THREE.Group(); A.el.add(mk(new THREE.SphereGeometry(.44,14,10),darkM)); A.elr=mk(new THREE.TorusGeometry(.52,.055,8,24),redM); A.el.add(A.elr);
    A.g=new THREE.Group(); A.g.add(mk(new THREE.BoxGeometry(.42,.32,.42),darkM,0,-.16,0),mk(new THREE.CylinderGeometry(.17,.17,.14,12),redM,0,-.36,0));
    A.fa=mk(new THREE.BoxGeometry(.09,.5,.2),steelM,0,.22,0); A.fb=mk(new THREE.BoxGeometry(.09,.5,.2),steelM,0,.22,0); A.g.add(A.fa,A.fb);
    A.b=new THREE.Group();
    A.b.add(mk(new THREE.BoxGeometry(1.2,.54,1.2),darkM,0,0,0),
            mk(new THREE.CylinderGeometry(.7,.78,.32,20),steelM,0,.32,0),
            mk(new THREE.TorusGeometry(.76,.05,8,26).rotateX(Math.PI/2),redM,0,.5,0));
    cell.add(A.u,A.f,A.sh,A.el,A.g,A.b);
    const ped=new THREE.Group();
    ped.add(mk(new THREE.CylinderGeometry(.58,.76,1.5,18),darkM,0,.75,0));
    ped.add(mk(new THREE.CylinderGeometry(.7,.7,.14,22),steelM,0,1.52,0));
    ped.add(mk(new THREE.TorusGeometry(.72,.045,8,28).rotateX(Math.PI/2),redM,0,1.58,0));
    ped.position.set(A.base.x,0,A.base.z); cell.add(ped);
    A.b.position.copy(A.base);
    A.hover.copy(A.base).add(new THREE.Vector3(-sx*1.4,.85,1.5));
    A.tg.copy(A.hover);
    return A;
  }
  const arms=[makeArm(-1),makeArm(1)];
  function place(g,a,d){g.position.copy(a);g.quaternion.setFromUnitVectors(Y,d);}
  function ik(A,T){
    const B=A.base; _u.subVectors(T,B); const d=clamp(_u.length(),1,2*L-.05); _u.normalize();
    const h=Math.sqrt(Math.max(L*L-d*d/4,0)); _n.set(0,A.dy,.5); _n.sub(_a.copy(_u).multiplyScalar(_n.dot(_u))).normalize();
    _E.copy(B).addScaledVector(_u,d/2).addScaledVector(_n,h); _T.copy(B).addScaledVector(_u,d);
    place(A.u,B,_d.subVectors(_E,B).normalize()); place(A.f,_E,_d.subVectors(_T,_E).normalize());
    A.sh.position.copy(B); A.el.position.copy(_E); place(A.g,_T,_d);
    _h.crossVectors(_u,_n).normalize(); A.shr.quaternion.setFromUnitVectors(Z,_h); A.elr.quaternion.setFromUnitVectors(Z,_h);
    A.b.rotation.y=Math.atan2(_u.x,_u.z);
    A.fa.position.x=-A.open; A.fb.position.x=A.open;
  }

  /* ---------- items, slots and mode-specific set pieces ---------- */
  const N=7, T=mode==='academics'?15.6:16.0, BELT=5.6, CARRY=2.8, INSERT=1.0;
  const ledMats=[];
  function led(x,y,z,size){
    const m=new THREE.MeshBasicMaterial({color:0x5a1e1c});
    const o=mk(new THREE.SphereGeometry(size||.06,10,8),m,x,y,z);
    cell.add(o); ledMats.push({m,o,base:new THREE.Color(0x5a1e1c),hot:new THREE.Color(0xff4a42)});
    return o;
  }

  const items=[];
  const cardCream=new THREE.Color(0xefe4d6);
  function makeCard(i){
    const g=new THREE.Group();
    if(mode==='team'){
      g.add(mk(new THREE.BoxGeometry(.78,1.02,.07),darkM));
      g.add(mk(new THREE.BoxGeometry(.66,.8,.03),creamM,0,-.02,.045));
      g.add(mk(new THREE.BoxGeometry(.66,.08,.03),redM,0,.41,.05));
      g.add(mk(new THREE.BoxGeometry(.26,.3,.03),warmM,-.13,.09,.06));
      g.add(mk(new THREE.BoxGeometry(.24,.035,.03),panelM,.15,.12,.06));
      g.add(mk(new THREE.BoxGeometry(.24,.035,.03),panelM,.15,.0,.06));
      g.add(mk(new THREE.BoxGeometry(.18,.035,.03),panelM,.12,-.12,.06));
    }else{
      g.add(mk(new THREE.BoxGeometry(.78,1.02,.06),creamM));
      g.add(mk(new THREE.BoxGeometry(.2,.14,.07),redM,.27,.41,.0));
      g.add(mk(new THREE.BoxGeometry(.5,.045,.07),panelM,-.06,.24,-.01));
      g.add(mk(new THREE.BoxGeometry(.56,.03,.07),panelM,-.02,.11,-.01));
      g.add(mk(new THREE.BoxGeometry(.56,.03,.07),panelM,-.02,.0,-.01));
      g.add(mk(new THREE.BoxGeometry(.4,.03,.07),panelM,-.08,-.11,-.01));
    }
    cell.add(g);
    return g;
  }

  let slotPos=[], armOf=[], pickX=[], sink=[], sinkPos=[];
  if(mode==='team'){
    for(let i=0;i<N;i++){
      const x=-3+i*1.0;
      slotPos.push(new THREE.Vector3(x,3.22,-2.58));
      armOf.push(i<3?0:1);
      pickX.push(i<3?-1.9:1.9);
      sink.push(false); sinkPos.push(null);
      // rack bracket and LED on the back wall
      cell.add(mk(new THREE.BoxGeometry(.94,1.24,.09),panelM,x,3.22,-2.72));
      cell.add(mk(new THREE.BoxGeometry(.94,.05,.11),steelM,x,3.86,-2.7));
      cell.add(mk(new THREE.BoxGeometry(.72,.04,.11),redM,x,2.66,-2.7));
      led(x-.36,3.72,-2.65,.055);
    }
    // a small parts bin under the rack and a strip light across the front
    cell.add(mk(new THREE.BoxGeometry(1.5,.42,.6),darkM,-5.3,1.1,-2.3));
    cell.add(mk(new THREE.BoxGeometry(.5,.1,.5),redM,-5.3,1.36,-2.3));
  }else{
    // left shelf for scanned files
    for(let i=0;i<4;i++){
      const x=-4.3+i*.95;
      slotPos.push(new THREE.Vector3(x,3.18,-2.58));
      armOf.push(0); pickX.push(-2.2); sink.push(false); sinkPos.push(null);
      led(x-.32,3.72,-2.64,.05);
    }
    // right side: files go into the drive bay chute
    for(let i=4;i<N;i++){
      slotPos.push(new THREE.Vector3(2.15,1.95,-1.28));
      armOf.push(1); pickX.push(1.9); sink.push(true);
      sinkPos.push(new THREE.Vector3(2.95,1.95,-1.72));
      led(1.55+i*.22,1.5,-1.24,.05);
    }
    cell.add(mk(new THREE.BoxGeometry(4.3,.14,.62),darkM,-3.02,2.56,-2.5));
    cell.add(mk(new THREE.BoxGeometry(4.3,.05,.06),redM,-3.02,2.62,-2.18));
    // scanner arch over the belt
    for(const sz of [-1,1]) cell.add(mk(new THREE.BoxGeometry(.18,2.1,.2),darkM,-4.45,2.25,.75+sz*.88));
    cell.add(mk(new THREE.BoxGeometry(.3,.24,2.02),darkM,-4.45,3.36,.75));
    cell.add(mk(new THREE.BoxGeometry(.3,.05,.05),redM,-4.45,3.36,.28));
    cell.add(mk(new THREE.BoxGeometry(.3,.05,.05),redM,-4.45,3.36,1.22));
    const scanMat=new THREE.MeshBasicMaterial({color:0xff3a35,transparent:true,opacity:.32,blending:THREE.AdditiveBlending,depthWrite:false});
    const scan=mk(new THREE.BoxGeometry(.05,1.5,1.5),scanMat,-4.45,2.25,.75); cell.add(scan);
    // drive bay tower on the right
    const tower=new THREE.Group(); cell.add(tower);
    tower.add(mk(new THREE.BoxGeometry(2.9,4.3,1.1),darkM,3.55,2.2,-2.2));
    tower.add(mk(new THREE.BoxGeometry(2.5,3.7,.1),panelM,3.55,2.2,-1.64));
    tower.add(mk(new THREE.BoxGeometry(2.5,.09,.12),redM,3.55,4.0,-1.62));
    for(let k=0;k<3;k++){
      tower.add(mk(new THREE.BoxGeometry(1.9,.16,.08),k===1?new THREE.MeshBasicMaterial({color:0xff4a42}):redM,3.55,1.0+k*.55,-1.58));
      tower.add(mk(new THREE.BoxGeometry(1.9,.03,.06),steelM,3.55,1.18+k*.55,-1.58));
    }
    tower.add(mk(new THREE.TorusGeometry(.62,.07,10,34),redM,3.55,3.16,-1.56));
    tower.add(mk(new THREE.CircleGeometry(.46,28),new THREE.MeshBasicMaterial({color:0x2a1211}),3.55,3.16,-1.565));
    const core=mk(new THREE.CircleGeometry(.26,24),new THREE.MeshBasicMaterial({color:0xff5a4a}),3.55,3.16,-1.56);
    tower.add(core); tower.userData.core=core;
    tower.userData.scan=scan; tower.userData.scanMat=scanMat;
    cell.userData.tower=tower;
    // chute mouth for incoming files
    tower.add(mk(new THREE.BoxGeometry(.2,1.3,1.0),steelM,2.02,1.78,-1.45));
    tower.add(mk(new THREE.BoxGeometry(.08,.3,.9),redM,1.93,2.32,-1.45));
  }

  for(let i=0;i<N;i++) items.push({g:makeCard(i),prev:null});

  /* ---------- sparks ---------- */
  const SN=260, sp=new Float32Array(SN*3).fill(-999), sv=new Float32Array(SN*3), sl=new Float32Array(SN);
  let si=0;
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.BufferAttribute(sp,3));
  const sparks=new THREE.Points(sg,new THREE.PointsMaterial({size:.075,color:0xff8a50,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));
  sparks.frustumCulled=false; cell.add(sparks);
  function spawn(x,y,z,n){
    for(let k=0;k<n;k++){
      const i=(si++)%SN;
      sp.set([x,y,z],i*3);
      sv.set([(Math.random()-.5)*3,Math.random()*2.4,(Math.random()-.2)*3],i*3);
      sl[i]=.35+Math.random()*.55;
    }
  }

  /* ---------- layout / camera fit ---------- */
  const verticalFit=opts.verticalFit||3.3, lookY=opts.lookY||2.5;
  let baseX=.9, baseY=7.4, camDist=17, mx=0, my=0, camX=baseX, camY=baseY;
  function fit(){
    const w=Math.max(1,stage.clientWidth), h=Math.max(1,stage.clientHeight);
    R.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
    composer&&composer.setSize(w,h);
    const vf=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    camDist=Math.max(7.05/(vf*camera.aspect), verticalFit/vf)*1.02;
    camera.position.set(camX,camY,camDist);
    camera.lookAt(0,lookY,0);
  }
  fit();
  if('ResizeObserver' in window) new ResizeObserver(()=>{ fit(); if(reduce) renderNow(); }).observe(stage);
  else addEventListener('resize',()=>{ fit(); if(reduce) renderNow(); });
  hero.addEventListener('pointermove',e=>{
    const r=hero.getBoundingClientRect();
    mx=clamp((e.clientX-r.left)/r.width*2-1,-1,1);
    my=clamp((e.clientY-r.top)/r.height*2-1,-1,1);
  },{passive:true});

  /* ---------- animation state ---------- */
  const STILL=7.2;
  let t=reduce?STILL:0, last=0, running=false, raf=0;
  const tmp=new THREE.Vector3(), tmp2=new THREE.Vector3(), pickV=new THREE.Vector3(), itemV=new THREE.Vector3();
  const hudEl=opts.hudEl, hudPrefix=opts.hudPrefix||'';
  let lastHud=-1;
  const ease=k=>k*k*(3-2*k);

  function update(dt, still){
    beltTex.offset.x=-(t*.5)%1;
    const tower=cell.userData.tower;

    /* items, slots, sparks */
    let placedNow=0;
    for(let i=0;i<N;i++){
      const it=items[i], g=it.g;
      const age=((t+i*(T/N))%T+T)%T;
      const pick=pickV.set(pickX[i],1.82,.75);
      const slot=slotPos[i];
      let sc=1, rotY=0, rotZ=0, visible=true;
      if(age<BELT){
        const k=age/BELT;
        const x=lerp(-5.55,pickX[i],k);
        g.position.set(x,1.82+Math.sin(t*5+i)*.015,.75);
        rotZ=Math.sin(k*8+i)*.03;
        sc=clamp(age/.35,0,1)*clamp((BELT-age)/.25+.25,0,1);
        // scanner sweep sparks
        if(mode==='academics' && it.prev!==null && it.prev>-4.55 && x<=-4.55 && x>-5.3) spawn(-4.45,2.0,.55,2);
      }else if(age<BELT+CARRY){
        const k=(age-BELT)/CARRY, e=ease(k);
        g.position.set(lerp(pickV.x,slot.x,e), lerp(pickV.y,slot.y,e)+Math.sin(Math.PI*k)*(mode==='academics'?1.15:1.3), lerp(pickV.z,slot.z,e));
        rotY=Math.sin(Math.PI*k)*.45; rotZ=Math.sin(Math.PI*k)*.12;
      }else if(age<BELT+CARRY+INSERT){
        const k=(age-BELT-CARRY)/INSERT;
        if(sink[i]){
          const e=ease(k);
          g.position.set(lerp(slot.x,sinkPos[i].x,e), slot.y, lerp(slot.z,sinkPos[i].z,e));
          sc=1-e*.98;
          if(it.prev!==null && it.prev<BELT+CARRY) spawn(slot.x,slot.y,slot.z,5);
        }else{
          g.position.copy(slot);
          if(it.prev!==null && it.prev<BELT+CARRY) spawn(slot.x,slot.y-.3,slot.z+.15,4);
        }
      }else{
        g.position.copy(slot);
        if(mode==='academics' && sink[i]){ visible=false; }
        else placedNow++;
        const fade=clamp((T-age)/.55,0,1);
        sc=fade;
        if(it.prev!==null && it.prev>=T-.6) spawn(slot.x,slot.y,slot.z+.1,2);
      }
      g.visible=visible;
      g.scale.setScalar(Math.max(sc,.001));
      g.rotation.set(0,rotY,rotZ);
      it.prev=age;
      // slot LED on while filled
      if(i<ledMats.length){
        const on=(age>=BELT+CARRY && age<T-.45);
        ledMats[i].m.color.copy(on?ledMats[i].hot:ledMats[i].base);
      }
    }

    /* arms: track the carried item, otherwise hover ready over the belt */
    for(let a=0;a<arms.length;a++){
      const A=arms[a];
      let target=null, grip=.34, carrying=false;
      // find an item this arm is carrying right now
      for(let i=0;i<N;i++){
        if(armOf[i]!==a) continue;
        const age=((t+i*(T/N))%T+T)%T;
        if(age>=BELT && age<BELT+CARRY){
          tmp.copy(items[i].g.position); tmp.y+=.52;
          target=tmp; grip=.1; carrying=true; break;
        }
      }
      if(!target){
        // hover over the next item coming down the belt for this arm
        let best=99, bx=A.sx<0?-1.9:1.9;
        for(let i=0;i<N;i++){
          if(armOf[i]!==a) continue;
          const age=((t+i*(T/N))%T+T)%T;
          if(age<BELT && BELT-age<best){ best=BELT-age; bx=items[i].g.position.x; }
        }
        const homeX=A.sx<0?-1.5:1.5;
        tmp.set(lerp(bx,homeX,.35),2.42+Math.sin(t*1.7+a*2.1)*.1,.35);
        target=tmp;
      }
      A.tg.lerp(target, carrying?.34:.11);
      A.open=lerp(A.open,grip,.22);
      ik(A,A.tg);
    }

    /* mode details */
    if(mode==='academics' && tower){
      const scan=tower.userData.scan, scanMat=tower.userData.scanMat, core=tower.userData.core;
      scan.position.x=-4.45+Math.sin(t*1.6)*.34;
      scanMat.opacity=.22+.16*(.5+.5*Math.sin(t*3.4));
      core.scale.setScalar(.85+.2*Math.sin(t*2.2));
    }
    for(let i=0;i<lamps.length;i++) lamps[i].scale.setScalar(.85+.2*Math.sin(t*1.2+i));
    glow.intensity=23+5*Math.sin(t*2.1);

    /* sparks */
    for(let i=0;i<SN;i++){
      if(sl[i]<=0){ sp[i*3+1]=-999; continue; }
      sl[i]-=dt; sv[i*3+1]-=5*dt;
      sp[i*3]+=sv[i*3]*dt; sp[i*3+1]+=sv[i*3+1]*dt; sp[i*3+2]+=sv[i*3+2]*dt;
    }
    sg.attributes.position.needsUpdate=true;

    /* camera parallax drift */
    const tx=baseX+mx*.9, ty=baseY-my*.35+Math.sin(t*.35)*.07;
    camX=lerp(camX,tx,still?1:.05); camY=lerp(camY,ty,still?1:.05);
    camera.position.set(camX,camY,camDist);
    camera.lookAt(mx*.25,lookY,0);

    /* readout */
    if(hudEl && placedNow!==lastHud){
      lastHud=placedNow;
      hudEl.textContent=hudPrefix+placedNow+' / '+N;
    }
  }

  function renderNow(){ composer?composer.render():R.render(scene,camera); }

  function frame(now){
    if(!running) return;
    raf=requestAnimationFrame(frame);
    if(document.hidden){ last=now; return; }
    const dt=Math.min(.05,(now-last)/1000); last=now; t+=dt;
    update(dt,false);
    renderNow();
  }
  function start(){
    if(running||reduce) return;
    running=true; last=performance.now();
    raf=requestAnimationFrame(frame);
  }
  function stop(){ running=false; cancelAnimationFrame(raf); }

  /* first frame: still or running */
  update(0,true);
  renderNow();
  if(!reduce){
    if('IntersectionObserver' in window){
      new IntersectionObserver(es=>{ if(es[0].isIntersecting) start(); else stop(); },{threshold:.05}).observe(hero);
    } else start();
    document.addEventListener('visibilitychange',()=>{ if(document.hidden) stop(); else if(hero.getBoundingClientRect().bottom>0) start(); });
  }
  stage.classList.add('cell-ready');
}
