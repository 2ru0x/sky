import {poseVisual,MATERIALS,clamp} from '../sdk/visual.mjs';
import {drawSurface} from './surface.mjs';
export function drawVisual(ctx,visual,state,cx,cy,scale,yaw,pitch=.48,lighting={}){
 const faces=[],groups=new Map(),c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const posed=poseVisual(visual,state);
 const cross=(a,b)=>{const u=b[1].map((x,i)=>x-b[0][i]),v=b[2].map((x,i)=>x-b[0][i]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];};
 for(const [partIndex,part] of posed.entries()){
  const local=visual.parts[partIndex].vertices;
  const pts=part.vertices.map(([x,y,z])=>{const X=x*c-y*s,Y=x*s+y*c;return [X,Y*sp-z*cp,Y*cp+z*sp];});
  const rgb=MATERIALS[part.material].rgb;
  if(!groups.has(part.material))groups.set(part.material,{material:part.material,data:[]});const group=groups.get(part.material);
  for(const tri of part.triangles){const p=tri.map(i=>pts[i]),a=p[1].map((x,i)=>x-p[0][i]),b=p[2].map((x,i)=>x-p[0][i]),n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=Math.hypot(...n)||1,light=.57+.43*Math.abs((n[0]*-.3+n[1]*-.7+n[2]*.64)/len);const ln=cross(null,tri.map(i=>local[i]));for(const [i,index] of tri.entries())group.data.push([p[i],local[index],[n[0]/len,-n[1]/len,n[2]/len],ln]);faces.push({p,depth:p.reduce((sum,x)=>sum+x[2],0)/3,color:'rgb('+rgb.map(x=>Math.round(clamp(x*light,0,255))).join(',')+')'});}
 }
 if(drawSurface(ctx,[...groups.values()],cx,cy,scale,lighting)){ctx.canvas.dataset.surfaceRenderer='webgl';return;}ctx.canvas.dataset.surfaceRenderer='flat-fallback';
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){ctx.beginPath();f.p.forEach((p,i)=>i?ctx.lineTo(cx+p[0]*scale,cy+p[1]*scale):ctx.moveTo(cx+p[0]*scale,cy+p[1]*scale));ctx.closePath();ctx.fillStyle=f.color;ctx.fill();}
}
export function canvasFit(el){const r=el.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));if(el.width!==w||el.height!==h){el.width=w;el.height=h;}return [el.getContext('2d'),w,h];}

// Coordinates are authored in arbitrary visual units; fit the posed geometry, not its declared role.
const visualRadiusCache=new WeakMap();
export function visualRadius(visual){
 if(visualRadiusCache.has(visual))return visualRadiusCache.get(visual);
 let radius=1;
 for(const state of [{phase:'course'},{phase:'terminal'},{phase:'docked',docked:true}]){
  for(const part of poseVisual(visual,state))for(const p of part.vertices)radius=Math.max(radius,Math.hypot(...p));
 }
 visualRadiusCache.set(visual,radius);return radius;
}
