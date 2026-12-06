// Shared decorative illumination model; display only.
export const ATMOSPHERE_GLSL=`
vec3 sunDirection(){return normalize(vec3(-.56,.48,.76));}
vec3 horizonColor(float cover){return mix(vec3(.70,.76,.77),vec3(.66,.70,.72),cover);}
vec3 atmosphereColor(vec3 d,float cover){
 float y=max(d.y,0.);
 vec3 top=mix(vec3(.26,.43,.56),vec3(.36,.44,.51),cover);
 vec3 c=mix(top,horizonColor(cover),exp(-y*5.2));
 c+=vec3(.13,.105,.065)*pow(max(dot(d,sunDirection()),0.),11.)*(1.-cover*.6);
 return mix(c,vec3(.20,.30,.34),smoothstep(0.,.8,-d.y));
}
vec3 directColor(float cover){return mix(vec3(1.,.95,.87),vec3(.78,.86,.94),cover);}
float directStrength(float cover){return mix(1.,.48,cover);}
`;
export function atmosphereCover(weather=0){return Math.min(.95,.22+Math.abs(weather)*.67);}
