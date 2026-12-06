export function loft(id,stations,sides,material,parent=null,pivot=[0,0,0]){
 const vertices=[],triangles=[];
 for(const [x,w,h,z] of stations)for(let j=0;j<sides;j++){const a=2*Math.PI*j/sides;vertices.push([x,Math.cos(a)*w,z+Math.sin(a)*h]);}
 for(let i=0;i<stations.length-1;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=b+sides,d=a+sides;triangles.push([a,b,c],[a,c,d]);}
 for(let j=1;j<sides-1;j++){triangles.push([0,j+1,j]);const a=(stations.length-1)*sides;triangles.push([a,a+j,a+j+1]);}
 return {id,parent,pivot,vertices,triangles,material};
}

export function plate(id,poly,z,thickness,material,parent=null,pivot=[0,0,0],binding){
 const vertices=poly.map(([x,y])=>[x,y,z]).concat(poly.map(([x,y])=>[x,y,z+thickness])),n=poly.length,triangles=[];
 for(let j=1;j<n-1;j++)triangles.push([0,j+1,j],[n,n+j,n+j+1]);for(let j=0;j<n;j++){const k=(j+1)%n;triangles.push([j,k,k+n],[j,k+n,j+n]);}
 return {id,parent,pivot,vertices,triangles,material,...(binding?{binding}:{})};
}

export function exampleVisual(kind,name){
 const big=kind!=="courier",crescent=kind==="crescent",parts=[];
 parts.push(loft("hull",big?[[-3,.04,.07,0],[-2.6,.26,.24,0],[-1.8,.55,.48,0],[-.8,.7,.61,0],[.2,.72,.63,0],[1.15,.63,.51,0],[2.1,.36,.31,0],[2.8,.06,.09,0]]:[[-1.7,.04,.06,0],[-1,.3,.26,0],[0,.37,.24,0],[1,.22,.14,0],[1.6,.04,.04,0]],big?20:12,"body"));
 parts.push(loft("superstructure",big?[[-2,.06,.03,.35],[-1.4,.31,.23,.53],[-.8,.37,.32,.59],[.5,.32,.25,.6],[1.4,.08,.06,.42]]:[[-.9,.06,.02,.16],[-.5,.2,.15,.22],[.35,.17,.12,.22],[.7,.03,.03,.16]],12,"trim","hull"));
 parts.push(loft("canopy",[[-.8,.06,.03,.66],[-.45,.22,.14,.73],[.05,.2,.12,.73],[.4,.04,.03,.66]].map(a=>big?a:a.map(x=>x*.45)),12,"glass","hull"));
 for(const s of [-1,1]){
  const suffix=s<0?"port":"starboard",span=big?(crescent?2.45:1.9):1.15;
  parts.push(plate("wing-"+suffix,[[-1.25,s*.38],[-.95,s*span],[.1,s*span],[.65,s*.7],[.9,s*.38]],-.08,.15,"body","hull"));
  parts.push(plate("flap-"+suffix,[[0,0],[.55,0],[.64,s*(span-.45)],[0,s*(span-.45)]],-.04,.07,"trim","wing-"+suffix,[.1,s*.4,0],{channel:"flap",axis:[0,1,0],range:[0,-28]}));
  if(big)for(let k=0;k<2;k++){const y=s*(.78+k*.53);parts.push(loft("housing-"+suffix+"-"+k,[[-.7,.08,.08,0],[-.45,.21,.19,0],[.42,.21,.18,0],[.75,.1,.08,0]],12,"trim","hull",[.05,y,-.18]));parts.push(loft("ring-"+suffix+"-"+k,[[.1,.22,.2,0],[.21,.22,.2,0]],12,"accent","housing-"+suffix+"-"+k));}
  parts.push(plate("tail-"+suffix,[[1.1,s*.2],[1.7,s*.85],[2.15,s*.7],[2.35,s*.16]].map(([x,y])=>big?[x,y]:[x*.57,y*.7]),.05,.08,"trim","hull"));
 }
 return {displayName:name,parts};
}
