(() => {
 const mount=document.querySelector('#snow-layer'), toggle=document.querySelector('#snow-toggle'), label=document.querySelector('#snow-label');
 if(!mount||!toggle||!label)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:700px)');
 let requested=true, unavailable=false, loading=false, rig=null, frame=0,last=0,disposed=false;
 function syncButton(){
   toggle.hidden=false;toggle.setAttribute('aria-pressed',String(requested&&!reduce.matches&&!unavailable));
   toggle.disabled=unavailable||reduce.matches;
   label.textContent=unavailable?'Animazione non disponibile':reduce.matches?'Movimento ridotto':requested?'Neve attiva':'Neve in pausa';
   toggle.title=unavailable?'Animazione non disponibile; la lettera resta leggibile':reduce.matches?'Movimento ridotto attivo nel dispositivo':'Attiva o sospendi la neve';
 }
 const allowed=()=>requested&&!reduce.matches&&!document.hidden&&!unavailable&&!disposed;
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0}
 function fit(){
   if(!rig)return;const w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight);
   rig.camera.aspect=w/h;rig.camera.updateProjectionMatrix();rig.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
   rig.renderer.setSize(w,h,false);rig.material.uniforms.uDpr.value=rig.renderer.getPixelRatio();
 }
 function tick(now){
   frame=0;if(!allowed()||!rig){last=0;return}
   const dt=last?Math.min((now-last)/1000,.04):0;last=now;const t=rig.elapsed+=dt;
   const target=Math.min(Math.max(window.scrollY||0,0)/2200,.95);
   rig.scroll+=(target-rig.scroll)*Math.min(1,dt*2);
   for(let i=0;i<rig.count;i++){const j=i*3;
     rig.pos[j]=rig.home[i]+Math.sin(t*.21+rig.phase[i])*(.19+rig.depth[i]*.05);
     rig.pos[j+1]-=rig.speed[i]*dt;if(rig.pos[j+1]<-11)rig.pos[j+1]=11;
   }
   rig.geom.attributes.position.needsUpdate=true;rig.points.position.y=-rig.scroll*.30;rig.camera.position.x=rig.scroll*.14;
   rig.material.uniforms.uTime.value=t;rig.renderer.render(rig.scene,rig.camera);
   frame=requestAnimationFrame(tick);
 }
 async function start(){
   if(!allowed()||frame||loading)return;
   if(!rig){
     loading=true;
     try{
       const THREE=await import('./three.module.min.js');
       if(disposed||unavailable||!allowed())return;
       const renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power'});renderer.setClearColor(0,0);
       const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(52,1,.1,80);camera.position.z=16;
       const count=mobile.matches?60:100,pos=new Float32Array(count*3),col=new Float32Array(count*3),size=new Float32Array(count),phase=new Float32Array(count),home=new Float32Array(count),depth=new Float32Array(count),speed=new Float32Array(count);
       let seed=20261225;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
       const palette=['#fff0d6','#e4bf70','#acd1e5','#fff9ec'].map(c=>new THREE.Color(c));
       for(let i=0;i<count;i++){const j=i*3,c=palette[i%palette.length];
         home[i]=(rand()-.5)*(mobile.matches?14:35);depth[i]=rand()*9;pos[j]=home[i];pos[j+1]=(rand()-.5)*22;pos[j+2]=-depth[i];
         col[j]=c.r;col[j+1]=c.g;col[j+2]=c.b;
         size[i]=2.4+rand()*3.5;phase[i]=rand()*Math.PI*2;speed[i]=.21+rand()*.45;
       }
       const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(pos,3));
       geom.setAttribute('aColor',new THREE.BufferAttribute(col,3));geom.setAttribute('aSize',new THREE.BufferAttribute(size,1));geom.setAttribute('aPhase',new THREE.BufferAttribute(phase,1));
       const material=new THREE.ShaderMaterial({uniforms:{uDpr:{value:1},uTime:{value:0}},transparent:true,depthWrite:false,
         vertexShader:'attribute vec3 aColor; attribute float aSize; attribute float aPhase; uniform float uDpr; varying vec3 vColor; varying float vPhase; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(aSize*uDpr*17.0/max(8.0,-mv.z),1.0,9.0*uDpr); vColor=aColor; vPhase=aPhase; }',
         fragmentShader:'varying vec3 vColor; varying float vPhase; uniform float uTime; void main(){ float r=length(gl_PointCoord-vec2(.5)); float alpha=(1.0-smoothstep(.15,.5,r))*(.48+.18*sin(uTime*.52+vPhase)); gl_FragColor=vec4(vColor,alpha); }'});
       const points=new THREE.Points(geom,material);points.frustumCulled=false;scene.add(points);
       rig={renderer,scene,camera,count,pos,home,depth,speed,phase,geom,material,points,elapsed:0,scroll:0};
       const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
       canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fail()},{once:true});mount.append(canvas);fit();
     }catch(_){fail()}finally{loading=false}
   }
   if(rig&&allowed()&&!frame){rig.renderer.domElement.style.visibility='visible';frame=requestAnimationFrame(tick)}
 }
 function release(){stop();if(!rig)return;rig.geom.dispose();rig.material.dispose();rig.renderer.dispose();rig.renderer.domElement.remove();rig=null}
 function fail(){unavailable=true;release();syncButton()}
 function update(){syncButton();if(allowed())start();else{stop();if(rig)rig.renderer.domElement.style.visibility='hidden'}}
 toggle.addEventListener('click',()=>{requested=!requested;update()});
 if(reduce.addEventListener)reduce.addEventListener('change',update);else reduce.addListener(update);
 window.addEventListener('resize',fit,{passive:true});document.addEventListener('visibilitychange',update);
 window.addEventListener('pagehide',e=>{if(e.persisted)stop();else{disposed=true;release()}});window.addEventListener('pageshow',update);update();
})();
