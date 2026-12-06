// Civic research for a fictional cultural exhibition. No vehicle or combat effects.
export const EXHIBITION_TRACKS=Object.freeze({
 archive:Object.freeze(["catalog","provenance"]),
 language:Object.freeze(["translation","interpretation"]),
 access:Object.freeze(["captions","audio-guide"])
});
export const EXHIBITION_COST=Object.freeze([0,4,10]);
export const EXHIBITION_REQUESTS=Object.freeze({
 historians:Object.freeze(["catalog","provenance","translation"]),
 visitors:Object.freeze(["translation","interpretation","captions"]),
 accessibility:Object.freeze(["captions","audio-guide","catalog"])
});
export function exhibitionResearch(research){
 if(research===undefined)research={};
 if(!research||typeof research!=="object"||Array.isArray(research)||Object.keys(research).some(k=>!Object.hasOwn(EXHIBITION_TRACKS,k)))throw Error("invalid civic research");
 const levels={},outputs=[];let industry=0;
 for(const [k,stages] of Object.entries(EXHIBITION_TRACKS)){
  const level=Object.hasOwn(research,k)?research[k]:0;
  if(!Number.isInteger(level)||level<0||level>2)throw Error("invalid civic research level");
  levels[k]=level;industry+=EXHIBITION_COST[level];outputs.push(...stages.slice(0,level));
 }
 return {levels,industry,outputs};
}
export function assessExhibition(research){
 const project=exhibitionResearch(research);
 return {...project,assessments:Object.entries(EXHIBITION_REQUESTS).map(([audience,requests])=>{
  const met=requests.filter(x=>project.outputs.includes(x));
  const unmet=requests.filter(x=>!project.outputs.includes(x));
  return {audience,met,unmet};
 })};
}
