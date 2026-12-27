// Object-space paint for both local and packed rival materials.
export const patternGLSL = `
vec3 patterned(vec3 base, vec3 p, float style, float clock) {
  if (style < 3.5) {
    float edge=abs(abs(p.x)-.52);
    float stripes=1.-smoothstep(.105,.123,edge)+1.-smoothstep(.012,.025,abs(edge-.19));
    return mix(base,vec3(.98,.96,.89),.92*stripes);
  }
  if (style < 4.5) {
    vec2 q=vec2(abs(p.x)+p.y*.32,p.z+p.y*.36)*3.2;
    float check=mod(floor(q.x)+floor(q.y),2.);
    float band=1.-smoothstep(.38,.43,abs(abs(p.x)-1.1));
    return mix(base,mix(vec3(.009,.013,.026),vec3(.97),check),band*.94);
  }
  float pulse=fract((p.z+abs(p.x)*.55)*.29-clock*.44);
  float mask=1.-smoothstep(.016,.14,abs(pulse-.5));
  return base+vec3(.13,.85,1.)*mask;
}
`
