import * as THREE from './vendor/three.module.min.js';

export function meshViewer(host, onPick) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.domElement.tabIndex=0;
  renderer.domElement.setAttribute('aria-label','Drag to rotate; tap a mesh to select it');
  host.append(renderer.domElement);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(34,1,.5,16000);
  camera.up.set(0,0,1);
  scene.add(new THREE.HemisphereLight(0xdbedff,0x575461,2.4));
  for(const [x,y,z,intensity] of [[-900,-1700,2500,2.6],[1000,800,1800,1.6]]){
    const light=new THREE.DirectionalLight(0xffffff,intensity);light.position.set(x,y,z);scene.add(light);
  }
  const meshes=new Map(), focus=new THREE.Vector3(0,-90,810);
  const offset=new THREE.Vector3(), ray=new THREE.Raycaster(), pointer=new THREE.Vector2();
  let theta=-Math.PI/2, phi=0, distance=3100, zoom=1, pan=false, gesture=null;
  let frame=0;
  const draw=()=>{
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const c=Math.cos(phi);
      camera.position.set(distance/zoom*Math.cos(theta)*c,distance/zoom*Math.sin(theta)*c,distance/zoom*Math.sin(phi));
      camera.position.add(focus).add(offset);camera.lookAt(focus.clone().add(offset));
      renderer.render(scene,camera);
    });
  };
  new ResizeObserver(()=>{
    const {clientWidth:w,clientHeight:h}=host;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();
  }).observe(host);
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary)return;
    gesture={x:event.clientX,y:event.clientY,id:event.pointerId,moved:false};canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(!gesture||gesture.id!==event.pointerId)return;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    if(Math.hypot(dx,dy)>2)gesture.moved=true;
    if(pan){
      const step=distance/(zoom*Math.max(1,host.clientHeight))*.62;
      offset.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),-dx*step);
      offset.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1),dy*step);
    }else{
      theta-=dx*.012;phi=Math.max(-1.54,Math.min(1.54,phi+dy*.012));
    }
    gesture.x=event.clientX;gesture.y=event.clientY;draw();
  });
  canvas.addEventListener('pointerup',event=>{
    if(!gesture||gesture.id!==event.pointerId)return;
    const moved=gesture.moved;gesture=null;
    if(moved)return;
    const rect=canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects([...meshes.values()].filter(mesh=>mesh.visible&&mesh.material.opacity>=.28))[0];
    onPick(hit?.object.name);
  });
  canvas.addEventListener('pointercancel',()=>{gesture=null;});
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();zoom=Math.max(.4,Math.min(6,zoom*Math.exp(-event.deltaY*.0015)));draw();
  },{passive:false});
  function attach(id,part){
    if(meshes.has(id))return;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(part[0],3));
    geometry.setIndex(part[1]);
    geometry.computeVertexNormals();geometry.computeBoundingBox();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.78}));
    mesh.name=id;mesh.visible=false;meshes.set(id,mesh);scene.add(mesh);
  }
  function display(visible){
    for(const [id,mesh] of meshes){
      const style=visible.get(id);
      mesh.visible=Boolean(style);
      if(style){
        mesh.material.color.set(style.color);
        mesh.material.emissive.set(style.shine?0x614710:0);
        mesh.material.opacity=style.opacity;
        const transparent=style.opacity<1;
        if(mesh.material.transparent!==transparent){mesh.material.transparent=transparent;mesh.material.needsUpdate=true;}
        mesh.material.depthWrite=!transparent;
      }
    }
    draw();
  }
  function fit(ids){
    const extent=new THREE.Box3();
    for(const id of ids){const mesh=meshes.get(id);if(mesh)extent.union(mesh.geometry.boundingBox);}
    if(extent.isEmpty())return;
    extent.getCenter(focus);offset.set(0,0,0);
    distance=Math.max(30,extent.getSize(new THREE.Vector3()).length()*1.8);
    zoom=1;draw();
  }
  return {attach,display,fit,pan:value=>{pan=value;},zoom:value=>{zoom=value;draw();},
    orient:value=>{
      [theta,phi]=({anterior:[-Math.PI/2,0],posterior:[Math.PI/2,0],right:[Math.PI,0],
        left:[0,0],superior:[-Math.PI/2,1.54]})[value];draw();
    }};
}
