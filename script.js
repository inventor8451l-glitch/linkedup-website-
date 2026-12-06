const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];

const menu=$(".menu-toggle"),nav=$("#main-nav");
menu?.addEventListener("click",()=>{
  const open=nav.classList.toggle("open");
  menu.setAttribute("aria-expanded",String(open));
  menu.setAttribute("aria-label",open?"Close navigation":"Open navigation");
});
$$("a",nav).forEach(link=>link.addEventListener("click",()=>{
  nav.classList.remove("open");
  menu?.setAttribute("aria-expanded","false");
}));
const year=$("#year");
if(year)year.textContent=String(new Date().getFullYear());

const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let motionPaused=reducedMotion;
let soundEnabled=false;
let audioContext=null;
let sceneApi=null;
const motionButton=$("#motion-toggle");
const soundButton=$("#sound-toggle");
const explodeButton=$("#explode-toggle");
const blueprintButton=$("#blueprint-toggle");
const holdButton=$("#hold-power");

function syncMotionButton(){
  if(!motionButton)return;
  motionButton.setAttribute("aria-pressed",String(motionPaused));
  motionButton.innerHTML=motionPaused?'RESUME MOTION <span>▶</span>':'PAUSE MOTION <span>Ⅱ</span>';
}
function syncSoundButton(){
  if(!soundButton)return;
  soundButton.setAttribute("aria-pressed",String(soundEnabled));
  soundButton.innerHTML=soundEnabled?'SOUND ON <span>♪</span>':'SOUND OFF <span>♪</span>';
}
syncMotionButton();
syncSoundButton();

function playPulse(){
  if(!soundEnabled||!audioContext)return;
  try{
    const now=audioContext.currentTime;
    const osc=audioContext.createOscillator();
    const gain=audioContext.createGain();
    const filter=audioContext.createBiquadFilter();
    osc.type="sine";
    osc.frequency.setValueAtTime(620,now);
    osc.frequency.exponentialRampToValueAtTime(1040,now+.13);
    filter.type="lowpass";
    filter.frequency.value=1800;
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(.055,now+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.2);
    osc.connect(filter);filter.connect(gain);gain.connect(audioContext.destination);
    osc.start(now);osc.stop(now+.22);
  }catch(error){console.warn("Web Audio unavailable.",error);}
}
soundButton?.addEventListener("click",async()=>{
  soundEnabled=!soundEnabled;
  if(soundEnabled){
    const AudioCtor=window.AudioContext||window.webkitAudioContext;
    if(AudioCtor){
      try{audioContext=audioContext||new AudioCtor();await audioContext.resume();}
      catch(error){soundEnabled=false;console.warn("Audio permission unavailable.",error);}
    }else soundEnabled=false;
  }
  syncSoundButton();
});
motionButton?.addEventListener("click",()=>{
  motionPaused=!motionPaused;
  syncMotionButton();
  if(sceneApi)sceneApi.setPaused(motionPaused);
});
let manualExplode=null,blueprintActive=false;
explodeButton?.addEventListener("click",()=>{
  const active=manualExplode===null?false:manualExplode;
  manualExplode=!active;
  document.body.classList.toggle("exploded-mode",manualExplode);
  explodeButton.setAttribute("aria-pressed",String(manualExplode));
  explodeButton.innerHTML=manualExplode?'REASSEMBLE <span>−</span>':'EXPLODE VIEW <span>＋</span>';
  sceneApi?.setExploded(manualExplode);
});
blueprintButton?.addEventListener("click",()=>{
  blueprintActive=!blueprintActive;
  document.body.classList.toggle("blueprint-mode",blueprintActive);
  blueprintButton.setAttribute("aria-pressed",String(blueprintActive));
  blueprintButton.innerHTML=blueprintActive?'SURFACE MODE <span>◈</span>':'BLUEPRINT <span>⌘</span>';
  sceneApi?.setBlueprint(blueprintActive);
});

// Scroll reveal is driven by actual scroll position rather than observer callbacks.
const revealTargets=$$(
  ".section-index,.intro-content,.section-heading,.service-card,.work-card,.price-group,.quote-card,.process-grid article,.contact-heading,.contact-grid,.manifesto-section>*:not(.manifesto-orb)"
);
revealTargets.forEach((element,index)=>{
  element.dataset.reveal="";
  element.style.transitionDelay=(Math.min(index%4,3)*65)+"ms";
});
let revealQueued=false;
function updateReveals(){
  revealQueued=false;
  const threshold=innerHeight*.88;
  revealTargets.forEach(element=>{
    if(element.classList.contains("is-visible"))return;
    if(element.getBoundingClientRect().top<threshold)element.classList.add("is-visible");
  });
}
function requestRevealUpdate(){
  if(!revealQueued){revealQueued=true;requestAnimationFrame(updateReveals);}
}
addEventListener("scroll",requestRevealUpdate,{passive:true});
addEventListener("resize",requestRevealUpdate,{passive:true});
requestRevealUpdate();

// Hold-to-connect interaction. It only creates sound after the visitor explicitly enables it.
let charging=false,chargeStart=0,chargeFrame=0,chargeValue=0;
function updateCharge(now){
  if(!charging||!holdButton)return;
  chargeValue=Math.min(1,(now-chargeStart)/760);
  holdButton.style.setProperty("--hold-progress",(chargeValue*100)+"%");
  if(chargeValue>=1){
    charging=false;
    holdButton.classList.add("charged");
    holdButton.innerHTML='<i class="hold-progress" aria-hidden="true"></i><span>CONNECTION POWERED</span><b>✓</b>';
    document.body.classList.add("powered-up");
    sceneApi?.setPowered(true);
    playPulse();
    return;
  }
  chargeFrame=requestAnimationFrame(updateCharge);
}
function beginCharge(event){
  if(!holdButton||charging)return;
  if(event?.pointerType==="mouse"&&event.button!==0)return;
  charging=true;
  chargeStart=performance.now();
  chargeValue=0;
  holdButton.classList.add("charging");
  if(Number.isInteger(event?.pointerId))holdButton.setPointerCapture?.(event.pointerId);
  chargeFrame=requestAnimationFrame(updateCharge);
}
function cancelCharge(){
  if(!charging)return;
  charging=false;
  cancelAnimationFrame(chargeFrame);
  if(chargeValue<1){
    holdButton?.classList.remove("charging");
    holdButton?.style.setProperty("--hold-progress","0%");
  }
}
holdButton?.addEventListener("pointerdown",beginCharge);
holdButton?.addEventListener("pointerup",cancelCharge);
holdButton?.addEventListener("pointercancel",cancelCharge);
holdButton?.addEventListener("lostpointercapture",cancelCharge);
holdButton?.addEventListener("keydown",event=>{
  if(event.key===" "||event.key==="Enter"){event.preventDefault();beginCharge({pointerType:"keyboard",button:0});}
});
holdButton?.addEventListener("keyup",event=>{
  if(event.key===" "||event.key==="Enter"){event.preventDefault();cancelCharge();}
});

// The quote estimator is intentionally kept independent from the 3D engine.
const quoteChecks=$$("#quote-options input");
const estimate=$("#estimate-value");
const caption=$("#estimate-caption");
const estimateField=$("#estimate-field");
function updateEstimate(){
  let low=0,high=0,selected=[];
  quoteChecks.forEach(input=>{
    if(input.checked){low+=Number(input.dataset.low);high+=Number(input.dataset.high);selected.push(input.value);}
  });
  const format=amount=>"KSh "+amount.toLocaleString("en-KE");
  if(estimate)estimate.textContent=format(low)+" – "+format(high);
  if(caption)caption.textContent=selected.length
    ?selected.length+" service"+(selected.length>1?"s":"")+" selected · indicative only"
    :"Select one or more services to begin.";
  const summary=selected.length?selected.join(", ")+" | "+format(low)+"–"+format(high):"";
  if(estimateField)estimateField.value=summary;
  return summary;
}
quoteChecks.forEach(input=>input.addEventListener("change",updateEstimate));
$("#quote-to-brief")?.addEventListener("click",()=>{
  const summary=updateEstimate();
  const select=$('[name="service"]');
  if(select&&!select.value)select.value=summary?"Multiple services / project bundle":"";
  const details=$('[name="details"]');
  if(details&&summary&&!details.value)details.value="I'm interested in: "+summary;
  $("#contact")?.scrollIntoView({behavior:reducedMotion?"auto":"smooth"});
  setTimeout(()=>$('#project-form [name="name"]')?.focus(),reducedMotion?0:450);
});

const form=$("#project-form");
form?.addEventListener("submit",event=>{
  event.preventDefault();
  const data=Object.fromEntries(new FormData(form).entries());
  const message=[
    "Hello LinkedUp, I'd like to discuss a project.","",
    "Name: "+data.name,
    "Email: "+data.email,
    "Service: "+data.service,
    "Project details: "+(data.details||"Not specified"),
    data.estimate?"Selected estimate: "+data.estimate:""
  ].filter(Boolean).join("\n");
  const url="https://wa.me/254798805620?text="+encodeURIComponent(message);
  const note=$("#form-note");
  if(note)note.textContent="Opening WhatsApp with your enquiry. Review the message and press Send when ready.";
  window.open(url,"_blank","noopener,noreferrer");
});

// Build the connection object from code; no footage, downloaded models or image sequence.
async function initializeWorld(){
  const canvas=$("#world-canvas");
  if(!canvas)return;
  let renderer,composer,bloomPass,filmPass,scene,camera,root,pmrem;
  let running=false,raf=0,visible=true,scrollTarget=0,scrollCurrent=0;
  let pointerX=0,pointerY=0,dragging=false,lastPointerX=0,lastPointerY=0;
  let manualPower=0,powerCurrent=0,explodeCurrent=0,explodeTarget=0;
  let blueprintLines=[],physicalMeshes=[],parts=[],environmentRotation=null;
  let lastFrame=performance.now(),fpsWindowStart=performance.now(),fpsFrames=0;
  const isMobile=()=>innerWidth<=720;
  const clamp=value=>Math.max(0,Math.min(1,value));
  const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};
  const easeRange=(value,start,end)=>smooth((value-start)/(end-start));

  const cuePoints=[
    {at:0.00,camera:[0,.12,8.2],look:[0,0,0],object:[1.45,.05,0],scale:1.08},
    {at:0.18,camera:[-.7,.18,8.9],look:[-.12,0,0],object:[-.65,.15,0],scale:.98},
    {at:0.39,camera:[.55,.32,8.5],look:[.08,0,0],object:[1.0,.12,0],scale:.82},
    {at:0.60,camera:[-.48,.22,8.3],look:[0,0,0],object:[-.95,.05,0],scale:1.02},
    {at:0.76,camera:[.3,-.28,9.0],look:[0,0,0],object:[.85,-.28,0],scale:.88},
    {at:0.89,camera:[-.25,.22,9.3],look:[0,0,0],object:[-.42,.16,0],scale:.93},
    {at:1.00,camera:[0,.08,8.5],look:[0,0,0],object:[0,0,0],scale:1.04}
  ];
  function interpolateCue(progress){
    const p=clamp(progress);
    let index=0;
    while(index<cuePoints.length-2&&p>cuePoints[index+1].at)index++;
    const a=cuePoints[index],b=cuePoints[index+1];
    const t=smooth((p-a.at)/(b.at-a.at));
    const lerpArray=(x,y)=>x.map((value,i)=>value+(y[i]-value)*t);
    return {camera:lerpArray(a.camera,b.camera),look:lerpArray(a.look,b.look),object:lerpArray(a.object,b.object),scale:a.scale+(b.scale-a.scale)*t};
  }

  try{
    const THREE=await import("three");
    renderer=new THREE.WebGLRenderer({
      canvas,alpha:true,antialias:!isMobile(),powerPreference:"low-power",
      premultipliedAlpha:false
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,isMobile()?1.25:1.7));
    renderer.setSize(innerWidth,innerHeight,false);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.05;
    renderer.setClearColor(0x050811,0);

    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(33,innerWidth/innerHeight,.1,80);
    camera.position.set(0,.1,8.2);
    root=new THREE.Group();
    scene.add(root);

    // A compact procedural studio provides reflections for polished and satin surfaces.
    const studio=new THREE.Scene();
    studio.background=new THREE.Color(0x090f1b);
    const addStudioPanel=(w,h,color,x,y,z,rx=0,ry=0)=>{
      const material=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
      mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);studio.add(mesh);
    };
    addStudioPanel(3.8,5.2,0xeaf2ff,-3.3,2.8,1.5,.18,.36);
    addStudioPanel(1.2,6.5,0x9fc4ff,3.6,.2,1.8,.02,-.34);
    addStudioPanel(1.0,5.5,0xb1a2ff,-2.6,-1.6,2.3,-.1,.48);
    addStudioPanel(7.5,1.1,0x6b8dff,.2,4.3,-1.4,.04,.02);
    addStudioPanel(8,8,0x26334a,0,-1,-4,0,0);
    pmrem=new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    scene.environment=pmrem.fromScene(studio,.04).texture;
    scene.environmentIntensity=.95;

    const hemi=new THREE.HemisphereLight(0xc9ddff,0x101628,1.15);scene.add(hemi);
    const key=new THREE.DirectionalLight(0xe4efff,3.0);key.position.set(-3.5,4.5,5.5);scene.add(key);
    const strip=new THREE.PointLight(0x76cfff,26,14,2);strip.position.set(3.5,1.5,3.5);scene.add(strip);
    const violet=new THREE.PointLight(0x8977ff,22,13,2);violet.position.set(-3,-2.4,1.8);scene.add(violet);
    const coreLight=new THREE.PointLight(0x7bdcf2,2,5,2);coreLight.position.set(0,0,1.0);root.add(coreLight);

    const satin=new THREE.MeshPhysicalMaterial({color:0x9aabc4,metalness:.98,roughness:.31,clearcoat:1,clearcoatRoughness:.18});
    const polished=new THREE.MeshPhysicalMaterial({color:0xe2ecff,metalness:1,roughness:.085,clearcoat:1,clearcoatRoughness:.04});
    const iridescent=new THREE.MeshPhysicalMaterial({color:0x8ca9ff,metalness:.72,roughness:.19,clearcoat:1,clearcoatRoughness:.08,iridescence:.55,iridescenceIOR:1.32,iridescenceThicknessRange:[180,420]});
    const glass=new THREE.MeshPhysicalMaterial({color:0x91c9ff,metalness:.12,roughness:.08,transmission:.88,thickness:.85,ior:1.48,clearcoat:1,clearcoatRoughness:.05,transparent:false});
    const crystal=new THREE.MeshPhysicalMaterial({color:0xa7d7ff,metalness:.18,roughness:.12,transmission:.68,thickness:1.25,ior:1.5,clearcoat:1,clearcoatRoughness:.05,iridescence:.35});

    function makeLink(width,height,tube,depth){
      const shape=new THREE.Shape();
      shape.absellipse(0,0,width/2,height/2,0,Math.PI*2,false,0);
      const hole=new THREE.Path();
      hole.absellipse(0,0,width/2-tube,height/2-tube,0,Math.PI*2,true,0);
      shape.holes.push(hole);
      const geometry=new THREE.ExtrudeGeometry(shape,{
        depth,bevelEnabled:true,bevelThickness:.045,bevelSize:.04,bevelSegments:4,curveSegments:48,steps:1
      });
      geometry.translate(0,0,-depth/2);
      geometry.computeVertexNormals();
      return new THREE.Mesh(geometry,[satin,polished]);
    }
    const blueprintGhostMaterial=new THREE.MeshBasicMaterial({
      color:0x7bdfff,transparent:true,opacity:.075,depthWrite:false,side:THREE.DoubleSide
    });
    function registerPart(mesh,order,lift){
      mesh.userData.basePosition=mesh.position.clone();
      mesh.userData.lift=new THREE.Vector3(...lift);
      mesh.userData.order=order;
      mesh.userData.originalMaterial=mesh.material;
      root.add(mesh);parts.push(mesh);physicalMeshes.push(mesh);
      mesh.castShadow=true;mesh.receiveShadow=true;
      const edges=new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry,18),
        new THREE.LineBasicMaterial({color:0x84e4ff,transparent:true,opacity:.95})
      );
      edges.visible=false;mesh.add(edges);blueprintLines.push({mesh,edges});
      return mesh;
    }

    // The signature subject: two interlocking precision-machined links and a glass connection core.
    const linkA=makeLink(2.75,1.62,.29,.2);
    linkA.rotation.set(.53,.12,.2);
    registerPart(linkA,.92,[0,.95,.12]);
    const linkB=makeLink(2.36,1.38,.26,.18);
    linkB.rotation.set(-.82,.42,-.62);
    linkB.position.set(.05,.02,-.08);
    registerPart(linkB,.72,[.72,-.72,.32]);
    const linkC=makeLink(1.72,1.12,.22,.16);
    linkC.rotation.set(.9,-.55,.7);
    linkC.position.set(0,0,.15);
    registerPart(linkC,.52,[-.75,.4,.5]);

    const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.48,2),crystal);
    registerPart(core,1,[0,0,.72]);
    const innerCore=new THREE.Mesh(new THREE.IcosahedronGeometry(.22,1),iridescent);
    registerPart(innerCore,.82,[0,0,-.55]);

    // Four connectors terminate in light-catching spherical nodes.
    const nodePositions=[
      new THREE.Vector3(0,1.68,.08),new THREE.Vector3(1.68,0,.18),
      new THREE.Vector3(0,-1.68,-.08),new THREE.Vector3(-1.68,0,-.16)
    ];
    nodePositions.forEach((position,index)=>{
      const node=new THREE.Mesh(new THREE.SphereGeometry(index===0?.115:.09,24,20),polished);
      node.position.copy(position);
      registerPart(node,.35+index*.12,[
        position.x===0?0:Math.sign(position.x)*.45,
        position.y===0?0:Math.sign(position.y)*.48,
        index%2?.3:-.3
      ]);
      const direction=position.clone().normalize();
      const start=direction.clone().multiplyScalar(.36);
      const end=position.clone().multiplyScalar(.83);
      const delta=end.clone().sub(start);
      const rod=new THREE.Mesh(new THREE.CylinderGeometry(.025,.045,delta.length(),16),iridescent);
      rod.position.copy(start.clone().add(end).multiplyScalar(.5));
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
      registerPart(rod,.2+index*.1,[direction.x*.32,direction.y*.32,.15]);
    });

    // A restrained orbit keeps the silhouette alive without turning the object into a toy.
    const orbitGroup=new THREE.Group();root.add(orbitGroup);
    const orbitMat=new THREE.MeshPhysicalMaterial({color:0x83baff,metalness:.94,roughness:.2,clearcoat:1});
    [[2.3,.012,.42,-.28],[2.65,.009,-.62,.48]].forEach(([radius,tube,rx,ry])=>{
      const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,8,180),orbitMat);
      ring.rotation.set(rx,ry,.16);orbitGroup.add(ring);
    });

    // Background field is intentionally sparse for phones and low-power GPUs.
    const starCount=isMobile()?95:220;
    const starPositions=new Float32Array(starCount*3);
    for(let i=0;i<starCount;i++){
      starPositions[i*3]=(Math.random()-.5)*19;
      starPositions[i*3+1]=(Math.random()-.5)*12;
      starPositions[i*3+2]=-2-Math.random()*8;
    }
    const starGeo=new THREE.BufferGeometry();
    starGeo.setAttribute("position",new THREE.BufferAttribute(starPositions,3));
    const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0x9ebcff,size:isMobile()?.018:.024,transparent:true,opacity:.46,sizeAttenuation:true}));
    scene.add(stars);

    // Desktop receives restrained bloom and film grain; mobile uses the direct renderer.
    if(!isMobile()){
      try{
        const [{EffectComposer},{RenderPass},{UnrealBloomPass},{FilmPass},{OutputPass}]=await Promise.all([
          import("three/addons/postprocessing/EffectComposer.js"),
          import("three/addons/postprocessing/RenderPass.js"),
          import("three/addons/postprocessing/UnrealBloomPass.js"),
          import("three/addons/postprocessing/FilmPass.js"),
          import("three/addons/postprocessing/OutputPass.js")
        ]);
        composer=new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene,camera));
        bloomPass=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.52,.42,.86);
        composer.addPass(bloomPass);
        filmPass=new FilmPass(.028,.08,520,false);
        composer.addPass(filmPass);
        composer.addPass(new OutputPass());
      }catch(error){console.warn("Post-processing disabled; direct renderer remains active.",error);}
    }

    function resize(){
      if(!renderer)return;
      const width=Math.max(1,innerWidth),height=Math.max(1,innerHeight);
      renderer.setSize(width,height,false);
      camera.aspect=width/height;camera.updateProjectionMatrix();
      if(composer)composer.setSize(width,height);
    }
    addEventListener("resize",resize,{passive:true});
    addEventListener("orientationchange",()=>setTimeout(resize,180),{passive:true});

    function setBlueprint(active){
      blueprintLines.forEach(({mesh,edges})=>{
        mesh.visible=true;
        mesh.material=active?blueprintGhostMaterial:mesh.userData.originalMaterial;
        edges.visible=active;
      });
    }
    function setExploded(active){explodeTarget=active?1:0;}
    function setPowered(active){manualPower=active?1:0;}
    function setPaused(active){
      motionPaused=active;
      syncMotionButton();
    }
    sceneApi={setBlueprint,setExploded,setPowered,setPaused};
    setBlueprint(blueprintActive);
    setExploded(manualExplode===true);

    // Native scroll stays in charge. The camera simply follows a bounded cue list.
    function updateScroll(){
      const maxScroll=Math.max(1,document.documentElement.scrollHeight-innerHeight);
      scrollTarget=clamp(scrollY/maxScroll);
    }
    addEventListener("scroll",updateScroll,{passive:true});
    updateScroll();

    // Mouse drag rotates the object; touch scroll remains native and is not intercepted.
    addEventListener("pointermove",event=>{
      if(dragging){
        pointerX+=(event.clientX-lastPointerX)*.004;
        pointerY+=(event.clientY-lastPointerY)*.004;
        lastPointerX=event.clientX;lastPointerY=event.clientY;
      }else{
        pointerX=((event.clientX/Math.max(1,innerWidth))-.5)*1.2;
        pointerY=((event.clientY/Math.max(1,innerHeight))-.5)*-.85;
      }
    },{passive:true});
    addEventListener("pointerdown",event=>{
      if(event.pointerType!=="mouse")return;
      if(event.target.closest("a,button,input,textarea,select,label"))return;
      dragging=true;lastPointerX=event.clientX;lastPointerY=event.clientY;
    });
    addEventListener("pointerup",()=>dragging=false,{passive:true});
    addEventListener("pointercancel",()=>dragging=false,{passive:true});

    const observer=new IntersectionObserver(()=>{visible=document.visibilityState==="visible";});
    observer.observe(document.body);
    document.addEventListener("visibilitychange",()=>{visible=document.visibilityState==="visible";});

    let smoothedPointerX=0,smoothedPointerY=0;
    const baseY=new THREE.Vector3(0,1,0);
    function frame(now){
      raf=requestAnimationFrame(frame);
      if(!visible)return;
      const dt=Math.min(.05,(now-lastFrame)/1000||0);
      lastFrame=now;fpsFrames++;
      if(!motionPaused){
        scrollCurrent+=(scrollTarget-scrollCurrent)*.045;
        smoothedPointerX+=(pointerX-smoothedPointerX)*.04;
        smoothedPointerY+=(pointerY-smoothedPointerY)*.04;
        const cue=interpolateCue(scrollCurrent);
        const mobile=isMobile();
        const objectX=mobile?cue.object[0]*.28:cue.object[0];
        const objectY=mobile?cue.object[1]*.45:cue.object[1];
        root.position.x+=(objectX-root.position.x)*.055;
        root.position.y+=(objectY-root.position.y)*.055;
        const scale=cue.scale*(mobile?.76:1);
        root.scale.lerp(new THREE.Vector3(scale,scale,scale),.045);
        const cameraPos=new THREE.Vector3(...cue.camera);
        if(mobile){cameraPos.x*=.22;cameraPos.y*=.55;cameraPos.z+=.85;}
        camera.position.lerp(cameraPos,.05);
        const target=new THREE.Vector3(...cue.look);
        camera.lookAt(target);
        root.rotation.y+=(smoothedPointerX*.34+scrollCurrent*.3-root.rotation.y)*.018;
        root.rotation.x+=(smoothedPointerY*.22+Math.sin(now*.00022)*.035-root.rotation.x)*.018;
        root.rotation.z=Math.sin(now*.00016)*.035+smoothedPointerX*.04;
        orbitGroup.rotation.y=now*.000055;
        orbitGroup.rotation.x=Math.sin(now*.00012)*.08;
        stars.rotation.y=now*.000009;
        if(scene.environmentRotation){
          scene.environmentRotation.y+=(smoothedPointerX*.48-scene.environmentRotation.y)*.025;
          scene.environmentRotation.x+=(smoothedPointerY*.2-scene.environmentRotation.x)*.025;
        }
        const automaticExplode=easeRange(scrollCurrent,.66,.79)*(1-easeRange(scrollCurrent,.87,.98));
        explodeTarget=manualExplode===null?automaticExplode:(manualExplode?1:0);
        explodeCurrent+=(explodeTarget-explodeCurrent)*.055;
        parts.forEach(mesh=>{
          const delay=(1-mesh.userData.order)*.42;
          const t=smooth((explodeCurrent-delay)/.58);
          const base=mesh.userData.basePosition,lift=mesh.userData.lift;
          mesh.position.copy(base).addScaledVector(lift,t);
        });
        powerCurrent+=(manualPower-powerCurrent)*.045;
        core.scale.setScalar(1+powerCurrent*.2+Math.sin(now*.0013)*.018);
        coreLight.intensity=2+powerCurrent*18;
        coreLight.distance=5+powerCurrent*5;
        if(bloomPass)bloomPass.strength=.42+powerCurrent*.18;
      }
      if(composer)composer.render();else renderer.render(scene,camera);

      if(now-fpsWindowStart>2200){
        const fps=fpsFrames/((now-fpsWindowStart)/1000);
        if(fps<40&&renderer.getPixelRatio()>1){
          renderer.setPixelRatio(1);
          resize();
          if(bloomPass)bloomPass.strength=0;
          canvas.classList.add("reduced-quality");
        }
        fpsFrames=0;fpsWindowStart=now;
      }
    }
    if(reducedMotion)motionPaused=true;
    syncMotionButton();
    canvas.classList.add("world-ready");
    raf=requestAnimationFrame(frame);
  }catch(error){
    console.warn("Live 3D scene unavailable; LinkedUp remains usable without WebGL.",error);
    document.body.classList.add("world-fallback");
    canvas.hidden=true;
    const fallback=document.createElement("div");
    fallback.className="world-fallback-orb";
    fallback.setAttribute("aria-hidden","true");
    document.body.appendChild(fallback);
    sceneApi={
      setBlueprint:active=>document.body.classList.toggle("blueprint-mode",active),
      setExploded:active=>document.body.classList.toggle("exploded-mode",active),
      setPowered:active=>document.body.classList.toggle("powered-up",active),
      setPaused:()=>{}
    };
  }
}
initializeWorld();

// Keep the form and core content fully usable even when WebGL or post-processing is unavailable.
