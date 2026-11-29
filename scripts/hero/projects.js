export const projects = [
 {title:'Module 25',url:'project-4.html',image:'assets/work/3d-cover.jpg',crop:[150,116,1500,845],size:[5.5,3.1],pos:[-.35,-.35,1.6],rot:[-.025,.06,-.025]},
 {title:'Sekret Posters',url:'project-1.html',image:'assets/work/poster-lyfe.jpg',size:[2.5,3.3],pos:[-5.1,-.55,3.4],rot:[.06,.43,.08]},
 {title:'Анатомия сидений',url:'project-7.html',image:'assets/work/tuning/1.jpg',size:[3.6,2.65],pos:[5.25,-.3,-.8],rot:[-.04,-.48,-.09]},
 {title:'Lettering',url:'project-1.html',image:'assets/work/sekret-cluster.jpg',size:[5.8,1.8],pos:[.8,3.8,-3.8],rot:[.14,-.16,-.13]},
 {title:'Floral / Visual Lab',url:'#lab',image:'assets/work/poster-floral.jpg',size:[2.05,3.1],pos:[6.2,3.3,-4.6],rot:[.04,-.22,-.03]},
 {title:'Graphic / Visual Lab',url:'#lab',image:'assets/work/poster-adl.jpg',size:[1.8,2.5],pos:[-3.7,3.6,-3.1],rot:[.07,.15,.12]},
 {title:'Module / Detail',url:'project-4.html',image:'assets/work/3d-lens.jpg',size:[3,1.7],pos:[-7.3,2.1,-5.6],rot:[.02,.3,.13]},
 {title:'Женская безопасность',url:'project-5.html',image:'assets/work/landing-cover.jpg',size:[2.5,1.7],pos:[3.4,1.1,-5.8],rot:[.08,-.2,0]}
];
export function layout(monitors,mobile){
 const small=[{p:[0,0,1],s:.78,r:[0,0,0]},{p:[-1.65,2.5,-1],s:.63,r:[.04,.22,.08]},{p:[1.85,-2,-.5],s:.62,r:[0,-.25,-.05]},{p:[1.3,2.8,-3],s:.52,r:[.05,-.16,-.07]}];
 monitors.forEach((m,i)=>{const d=projects[i],l=small[i];m.visible=!mobile||i<4;m.position.fromArray(mobile&&l?l.p:d.pos);m.rotation.fromArray(mobile&&l?l.r:d.rot);m.scale.setScalar(mobile&&l?l.s:1)});
}
