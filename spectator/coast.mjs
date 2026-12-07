// Deterministic fictional coastal scenery. Pure mesh data, no simulation or targeting.
export function coastHeight(u,v,seed=0){
  const a=Math.atan2(v,u),r=Math.hypot(u,v);
  const phase=(seed>>>0)*.000031;
  const shore=1+.13*Math.sin(3*a+phase)+.075*Math.sin(7*a-phase)+.045*Math.sin(13*a+phase*.7);
  const inland=1-r/shore;
  const hills=.50+.24*Math.sin(u*8+v*3+phase)*Math.cos(v*7-u*2)+.16*Math.cos(u*17-v*9+phase);
  const ridge=Math.exp(-((u-.18)**2*5+(v+.15)**2*3));
  return inland<=0?Math.max(-160,inland*340):Math.pow(inland,.78)*(280+480*ridge+200*hills);
}
export function buildCoastMesh(station,seed=0,detail=80){
  const [cx,cy]=station,rx=5200,ry=3500,step=2.5/detail;
  const points=[];
  for(let j=0;j<=detail;j++)for(let i=0;i<=detail;i++){
    const u=-1.25+i*step,v=-1.25+j*step;
    const x=cx+u*rx,y=cy+v*ry,z=coastHeight(u,v,seed);
    const dx=(coastHeight(u+.001,v,seed)-coastHeight(u-.001,v,seed))/(.002*rx);
    const dy=(coastHeight(u,v+.001,seed)-coastHeight(u,v-.001,seed))/(.002*ry);
    const n=Math.hypot(dx,dy,1);
    points.push([x,z,-y,-dx/n,1/n,dy/n]);
  }
  const vertices=[];
  for(let j=0;j<detail;j++)for(let i=0;i<detail;i++){
    const a=j*(detail+1)+i,b=a+1,c=a+detail+1,d=c+1;
    for(const k of [a,b,d,a,d,c])vertices.push(...points[k]);
  }
  return new Float32Array(vertices);
}
