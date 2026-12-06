import {poseVisual,MATERIALS,clamp} from '../sdk/visual.mjs';
import {drawSurface} from './surface.mjs';
function faceNormal(a,b,c){
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
 return [uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
}
export function drawVisual(ctx,visual,state,cx,cy,scale,yaw,pitch=.48,lighting={}){
 const projected=[],groups=new Map(),c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const posed=poseVisual(visual,state);
 for(const [partIndex,part] of posed.entries()){
  const local=visual.parts[partIndex].vertices;
  const pts=part.vertices.map(([x,y,z])=>{const X=x*c-y*s,Y=x*s+y*c;return [X,Y*sp-z*cp,Y*cp+z*sp];});
  projected.push({part,pts});
  if(!groups.has(part.material))groups.set(part.material,{material:part.material,data:[]});const group=groups.get(part.material);
  for(const [i,j,k] of part.triangles){
   const a=pts[i],b=pts[j],c=pts[k],n=faceNormal(a,b,c),len=Math.hypot(...n)||1;
   const normal=[n[0]/len,-n[1]/len,n[2]/len],ln=faceNormal(local[i],local[j],local[k]);
   group.data.push([a,local[i],normal,ln],[b,local[j],normal,ln],[c,local[k],normal,ln]);
  }
 }
 if(drawSurface(ctx,[...groups.values()],cx,cy,scale,lighting)){ctx.canvas.dataset.surfaceRenderer='webgl';return;}ctx.canvas.dataset.surfaceRenderer='flat-fallback';
 // The successful WebGL path never needs Canvas fallback colors, faces or sorting.
 const faces=[];
 for(const {part,pts} of projected){
  const rgb=MATERIALS[part.material].rgb;
  for(const [i,j,k] of part.triangles){
   const a=pts[i],b=pts[j],c=pts[k],n=faceNormal(a,b,c),len=Math.hypot(...n)||1,light=.57+.43*Math.abs((n[0]*-.3+n[1]*-.7+n[2]*.64)/len);
   faces.push({p:[a,b,c],depth:(0+a[2]+b[2]+c[2])/3,color:'rgb('+rgb.map(x=>Math.round(clamp(x*light,0,255))).join(',')+')'});
  }
 }
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){ctx.beginPath();f.p.forEach((p,i)=>i?ctx.lineTo(cx+p[0]*scale,cy+p[1]*scale):ctx.moveTo(cx+p[0]*scale,cy+p[1]*scale));ctx.closePath();ctx.fillStyle=f.color;ctx.fill();}
}
export function canvasFit(el){const r=el.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));if(el.width!==w||el.height!==h){el.width=w;el.height=h;}return [el.getContext('2d'),w,h];}
