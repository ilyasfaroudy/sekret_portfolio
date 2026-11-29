import * as T from '../vendor/three.module.js';
export function beginFlight(camera,screen){
 screen.updateWorldMatrix(true,false);
 const center=screen.getWorldPosition(new T.Vector3());
 const rotation=screen.getWorldQuaternion(new T.Quaternion());
 const normal=new T.Vector3(0,0,1).applyQuaternion(rotation);
 const scale=screen.getWorldScale(new T.Vector3());
 const width=screen.geometry.parameters.width*scale.x,height=screen.geometry.parameters.height*scale.y;
 // Cover the viewport on both axes before navigating.
 const distance=Math.min(height,width/camera.aspect)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*.92;
 return {start:performance.now(),from:camera.position.clone(),q:camera.quaternion.clone(),align:center.clone().addScaledVector(normal,Math.max(4,distance*3)),end:center.clone().addScaledVector(normal,distance),rotation,screen};
}
export function updateFlight(camera,flight,now){
 const t=Math.min((now-flight.start)/1500,1);
 if(t<.35){const a=1-Math.pow(1-t/.35,3);camera.quaternion.slerpQuaternions(flight.q,flight.rotation,a);camera.position.lerpVectors(flight.from,flight.align,a*.45);}
 else{const start=flight.from.clone().lerp(flight.align,.45),a=Math.pow((t-.35)/.65,1.7);camera.quaternion.copy(flight.rotation);camera.position.lerpVectors(start,flight.end,a);}
 return t===1;
}
