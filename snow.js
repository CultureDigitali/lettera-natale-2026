// Fixed foreground snow with spatial depth and a Canvas 2D fallback.
(() => {
  const mount=document.querySelector('#snow-layer'),toggle=document.querySelector('#snow-toggle'),label=document.querySelector('#snow-label'),copy=document.querySelector('.letter-copy');
  if(!mount||!toggle||!label||!copy)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let requested=true,disposed=false,frame=0,last=0,elapsed=0,rig=null,loading=false,w=1,h=1,dpr=1,left=0,right=1,flakes=[];
  const fallback=document.createElement('canvas');fallback.setAttribute('aria-hidden','true');
  mount.append(fallback);const ctx=fallback.getContext('2d');
  let seed=20261225;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const allowed=()=>requested&&!reduce.matches&&!document.hidden&&!disposed;
  function fit(){
    w=Math.max(1,mount.clientWidth||innerWidth);h=Math.max(1,mount.clientHeight||innerHeight);
    dpr=Math.min(devicePixelRatio||1,1.5);
    const rect=copy.getBoundingClientRect();left=Math.max(8,rect.left-9);right=Math.min(w-8,rect.right+9);
    fallback.width=Math.round(w*dpr);fallback.height=Math.round(h*dpr);
    if(ctx)ctx.setTransform(dpr,0,0,dpr,0,0);
    const count=Math.max(38,Math.min(115,Math.round(w*h/10000)));
    while(flakes.length<count)flakes.push({lane:rand()<.5?0:1,u:rand(),y:rand(),depth:rand(),phase:rand()*Math.PI*2,star:rand()<.37});
    flakes.length=count;
    if(rig){rig.camera.left=0;rig.camera.right=w;rig.camera.top=0;rig.camera.bottom=h;rig.camera.updateProjectionMatrix();rig.renderer.setPixelRatio(dpr);rig.renderer.setSize(w,h,false);rig.material.uniforms.uDpr.value=dpr;rig.geom.setDrawRange(0,count)}
  }
  function position(f){
    // Flakes stay outside the text column. The inner paper margins remain active.
    const lane=f.lane===0?left:w-right;const distance=6+Math.max(0,lane-12)*(f.u**.68);
    const drift=Math.sin(elapsed*.75+f.phase)*Math.min(8,Math.max(0,lane/8));
    return f.lane===0?Math.max(4,Math.min(left-3,left-distance+drift)):Math.max(right+3,Math.min(w-4,right+distance+drift));
  }
  function paint2D(){
    if(!ctx)return;
    ctx.clearRect(0,0,w,h);
    for(const f of flakes){const x=position(f),y=f.y*h,r=1.5+f.depth*3.1;ctx.save();ctx.translate(x,y);ctx.globalAlpha=.78+f.depth*.19;
      ctx.shadowColor='rgba(16,43,43,.75)';ctx.shadowBlur=2.7;ctx.shadowOffsetY=1;
      ctx.fillStyle='#fffaf0';ctx.strokeStyle='#fffaf0';
      if(f.star){ctx.lineWidth=1.1;ctx.beginPath();for(let j=0;j<3;j++){const a=j*Math.PI/3+f.phase;ctx.moveTo(-Math.cos(a)*r,-Math.sin(a)*r);ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}ctx.stroke()}
      else{ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()}
      ctx.restore();
    }
  }
  function paint3D(){
    for(let i=0;i<flakes.length;i++){const f=flakes[i];rig.pos[i*3]=position(f);rig.pos[i*3+1]=f.y*h;rig.pos[i*3+2]=-f.depth;rig.size[i]=3+f.depth*6.2;rig.star[i]=Number(f.star);rig.phase[i]=f.phase}
    for(const a of ['position','aSize','aStar','aPhase'])rig.geom.attributes[a].needsUpdate=true;
    rig.renderer.render(rig.scene,rig.camera);
  }
  function tick(now){
    frame=0;if(!allowed()){last=0;update();return}
    const dt=last?Math.min((now-last)/1000,.065):0;last=now;elapsed+=dt;
    for(const f of flakes){f.y+=(28+f.depth*54)*dt/h;if(f.y>1.025)f.y=-.025}
    if(rig){try{paint3D()}catch(_){release3D();paint2D()}}else paint2D();
    frame=requestAnimationFrame(tick);
  }
  function release3D(){if(!rig)return;const old=rig;rig=null;old.geom.dispose();old.material.dispose();old.renderer.dispose();old.renderer.domElement.remove();fallback.style.visibility='visible';mount.dataset.engine='canvas2d'}
  async function upgrade(){
    if(loading||rig||disposed)return;loading=true;
    let renderer,geom,material;
    try{
      const THREE=await import('./three.module.min.js');if(disposed)return;
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power'});renderer.setClearColor(0,0);
      const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,w,0,h,.1,100);camera.position.z=10;
      const pos=new Float32Array(115*3),size=new Float32Array(115),star=new Float32Array(115),phase=new Float32Array(115);
      geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(pos,3));geom.setAttribute('aSize',new THREE.BufferAttribute(size,1));geom.setAttribute('aStar',new THREE.BufferAttribute(star,1));geom.setAttribute('aPhase',new THREE.BufferAttribute(phase,1));
      material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uDpr:{value:dpr}},
        vertexShader:'attribute float aSize;attribute float aStar;attribute float aPhase;uniform float uDpr;varying float vStar;varying float vPhase;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=(aSize+4.)*uDpr;vStar=aStar;vPhase=aPhase;}',
        fragmentShader:'varying float vStar;varying float vPhase;void main(){vec2 p=(gl_PointCoord-.5)*2.;float r=length(p);float a=atan(p.y,p.x)+vPhase;float inner=1.-smoothstep(.42,.60,r);if(vStar>.5){float ray=abs(sin(a*3.))*r;inner=(1.-smoothstep(.08,.19,ray))*(1.-smoothstep(.60,.78,r));}float halo=(1.-smoothstep(.48,.91,r))*.35;float alpha=inner*.94+halo*(1.-inner);if(alpha<.03)discard;vec3 color=mix(vec3(.12,.22,.21),vec3(1.,.98,.93),inner);gl_FragColor=vec4(color,alpha);}'});
      const points=new THREE.Points(geom,material);points.frustumCulled=false;scene.add(points);
      rig={renderer,scene,camera,geom,material,pos,size,star,phase};
      const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();release3D()},{once:true});mount.append(canvas);
      fit();paint3D();fallback.style.visibility='hidden';mount.dataset.engine='three';
    }catch(_){if(rig)release3D();else{geom?.dispose();material?.dispose();renderer?.dispose()}mount.dataset.engine='canvas2d'}finally{loading=false}
  }
  function update(){
    toggle.hidden=false;toggle.disabled=reduce.matches;toggle.setAttribute('aria-pressed',String(requested&&!reduce.matches));
    label.textContent=reduce.matches?'Movimento ridotto':requested?'Neve attiva':'Neve in pausa';
    mount.hidden=!requested||reduce.matches;
    if(!allowed()){if(frame)cancelAnimationFrame(frame);frame=0;last=0;return}
    if(!frame){fit();frame=requestAnimationFrame(tick)}upgrade();
  }
  mount.dataset.engine='canvas2d';
  toggle.addEventListener('click',()=>{requested=!requested;update()});
  if(reduce.addEventListener)reduce.addEventListener('change',update);else reduce.addListener(update);
  addEventListener('resize',()=>{if(!mount.hidden)fit()},{passive:true});
  document.addEventListener('visibilitychange',update);
  document.fonts?.ready.then(()=>{if(!mount.hidden)fit()});
  addEventListener('pagehide',e=>{if(frame)cancelAnimationFrame(frame);frame=0;last=0;if(!e.persisted){disposed=true;release3D()}});
  addEventListener('pageshow',update);update();
})();
