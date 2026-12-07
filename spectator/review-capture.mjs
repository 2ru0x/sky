// Reproducible artwork capture metadata; display metrics only.
export const REVIEW_CAPTURE_VERSION='sky-visual-capture/1';
export const REVIEW_CAMERAS=Object.freeze([
 Object.freeze({id:'side',yaw:0,pitch:0}),Object.freeze({id:'top',yaw:0,pitch:Math.PI/2}),
 Object.freeze({id:'front',yaw:Math.PI/2,pitch:0}),Object.freeze({id:'iso',yaw:.65,pitch:.48})
]);
export const REVIEW_LIGHTING=Object.freeze({weather:0,veil:0});
export const REVIEW_BACKGROUND='#a9b7bc';
const vcRound=v=>Math.round(v*1000)/1000;
export function reviewCaptureLayout(fit,sizes,scale){
 if(!Number.isFinite(fit?.diagonal)||fit.diagonal<=0||!Array.isArray(fit.center)||fit.center.length!==3||!fit.center.every(Number.isFinite)||!Number.isFinite(scale)||scale<=0)throw Error('invalid capture fit');
 const views=REVIEW_CAMERAS.map(c=>{
  const size=sizes[c.id];
  if(!size||!Number.isFinite(size.width)||!Number.isFinite(size.height)||size.width<1||size.height<1)throw Error('invalid capture viewport');
  return {...c,width:Math.max(1,Math.round(size.width)),height:Math.max(1,Math.round(size.height))};
 });
 const pixelsPerUnit=Math.min(...views.map(v=>Math.min(v.width,v.height)))*.8/fit.diagonal;
 return {version:REVIEW_CAPTURE_VERSION,center:fit.center.slice(),diagonal:fit.diagonal,pixelsPerUnit,pixelsPerGameMetre:pixelsPerUnit/scale,views,lighting:{...REVIEW_LIGHTING},background:REVIEW_BACKGROUND};
}
export function reviewGeometryCost(visual){
 const vertices=visual.parts.reduce((n,p)=>n+p.vertices.length,0),triangles=visual.parts.reduce((n,p)=>n+p.triangles.length,0);
 return {parts:visual.parts.length,vertices,triangles,views:REVIEW_CAMERAS.length,triangleVisitsPerDraw:triangles*REVIEW_CAMERAS.length};
}
export function reviewRenderStats(samples){
 if(!Array.isArray(samples)||!samples.every(x=>Number.isFinite(x)&&x>=0))throw Error('invalid timing samples');
 const sorted=samples.slice().sort((a,b)=>a-b),n=sorted.length;
 if(!n)return {samples:0,medianMs:null,p95Ms:null,maxMs:null};
 const median=n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2;
 return {samples:n,medianMs:vcRound(median),p95Ms:vcRound(sorted[Math.ceil(n*.95)-1]),maxMs:vcRound(sorted[n-1])};
}
export function reviewCaptureReceipt({key,nationSha,hull,pose,layout,geometry,renderers,timings}){
 if(!key||!hull||!['rest','middle','full'].includes(pose))throw Error('invalid capture identity');
 if(!layout.views.every(v=>['webgl','flat-fallback'].includes(renderers[v.id])))throw Error('missing render evidence');
 return {schema:REVIEW_CAPTURE_VERSION,registration:key,nation_sha256:nationSha??null,hull,pose,layout,geometry,renderers:{...renderers},timing:reviewRenderStats(timings),timingScope:'CPU wall time for four-view draw, not GPU frame time',visualApproval:'not evaluated'};
}
