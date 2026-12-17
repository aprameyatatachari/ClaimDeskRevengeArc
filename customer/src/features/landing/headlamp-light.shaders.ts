/**
 * Shaders for the live headlamp. The still drawing is the base layer; the fragment shader
 * relights it from a moving light: the clear lens bends what is behind it along its flutes,
 * each pressed reflector facet catches the light at its own angle, the glass carries a soft
 * gloss, and the amber marker warms as the light passes. Geometry arrives as uniforms from
 * HEADLAMP, so the light lines up with the drawing exactly. GLSL ES 1.0, for WebGL 1.
 */

/** One triangle that covers the canvas. `vUv` runs top-left (0, 0) to bottom-right (1, 1). */
export const VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = vec2(aPosition.x * 0.5 + 0.5, 0.5 - aPosition.y * 0.5);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`

export const FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;

uniform sampler2D uArt;       // the drawing, straight alpha
uniform sampler2D uMaterial;  // r: inside the housing, g: the amber marker
uniform vec2 uSize;           // view box size
uniform vec3 uLight;          // light position in view-box units, z is its height above the lens
uniform float uLevel;         // 0 to 1: how bright the lamp is (warm-up)
uniform vec4 uMainBowl;       // centre x, centre y, inner radius, outer radius
uniform vec4 uSideBowl;
uniform vec2 uFacets;         // facets per ring: main, side
uniform vec4 uFlutes;         // first x, spacing, top y, bottom y
uniform vec3 uFluteBend;      // the S-curve every flute follows

const float PI = 3.14159265;
const vec3 COOL = vec3(0.94, 0.97, 1.0);
const vec3 AMBER = vec3(0.949, 0.678, 0.263);

// Horizontal offset of a flute at height y: the drawing's cubic, with t taken from y.
float fluteBend(float y) {
  float t = clamp((y - uFlutes.z) / (uFlutes.w - uFlutes.z), 0.0, 1.0);
  float u = 1.0 - t;
  return 3.0 * u * u * t * uFluteBend.x + 3.0 * u * t * t * uFluteBend.y + t * t * t * uFluteBend.z;
}

// Light caught by one reflector bowl. Facets are flat, so a whole facet flashes at once.
float facetGlint(vec2 p, vec4 bowl, float facets, vec3 halfway) {
  vec2 offset = p - bowl.xy;
  float radius = length(offset);
  if (radius < bowl.z || radius > bowl.w) return 0.0;
  float facetAngle = 2.0 * PI / facets;
  float middle = bowl.z + (bowl.w - bowl.z) * 0.46;
  float outerRing = step(middle, radius);
  float ringShift = outerRing * facetAngle * 0.5;
  // The drawing numbers facets clockwise from twelve o'clock.
  float angle = atan(offset.y, offset.x) + PI * 0.5;
  float index = floor((angle - ringShift) / facetAngle);
  float centre = (index + 0.5) * facetAngle + ringShift - PI * 0.5;
  // A concave bowl: facets face its centre, the outer ring more steeply; alternate facets are
  // pressed at a slightly different angle, like the light and dark facets in the drawing.
  float tilt = mix(0.42, 0.86, outerRing) + mod(index + outerRing, 2.0) * 0.16;
  vec3 normal = normalize(vec3(-vec2(cos(centre), sin(centre)) * tilt, 1.0));
  return pow(max(dot(normal, halfway), 0.0), 34.0);
}

void main() {
  vec2 p = vUv * uSize;
  vec4 material = texture2D(uMaterial, vUv);
  float housing = material.r;

  // Each flute is a shallow cylinder: its slope runs -1 to 1 across it.
  float inFlutes = housing * step(uFlutes.z, p.y) * step(p.y, uFlutes.w);
  float across = fract((p.x - fluteBend(p.y) - uFlutes.x) / uFlutes.y) - 0.5;
  float slope = sin(across * PI);

  // The glass bends what sits behind it a little along each flute.
  vec2 bent = vUv + vec2(slope * 1.8 / uSize.x, 0.0) * inFlutes;
  vec4 art = texture2D(uArt, bent);

  vec2 toLight = uLight.xy - p;
  vec3 halfway = normalize(normalize(vec3(toLight, uLight.z)) + vec3(0.0, 0.0, 1.0));
  float distanceSquared = dot(toLight, toLight);
  float nearLight = exp(-distanceSquared / (2.0 * 240.0 * 240.0));
  float litArea = exp(-distanceSquared / (2.0 * 380.0 * 380.0));

  float glints = facetGlint(p, uMainBowl, uFacets.x, halfway)
               + facetGlint(p, uSideBowl, uFacets.y, halfway) * 0.85;
  vec3 fluteNormal = normalize(vec3(slope * 0.6, 0.0, 1.0));
  float streaks = pow(max(dot(fluteNormal, halfway), 0.0), 80.0) * inFlutes * (0.25 + 0.75 * nearLight);
  float gloss = nearLight * housing;
  float marker = material.g * (0.2 + 0.8 * nearLight);

  // Away from the light the lamp falls into shadow, so the light reads as a light.
  float shade = mix(1.0, mix(0.52, 1.05, clamp(litArea * 1.4, 0.0, 1.0)), housing * uLevel);
  vec3 color = art.rgb * shade;
  // Glints near the light run warm, like a lamp seen through tinted glass.
  vec3 glintColor = mix(COOL, vec3(1.0, 0.9, 0.74), nearLight * 0.6);
  color += uLevel * (
      glintColor * glints * (0.28 + 0.42 * litArea)
    + COOL * streaks * 0.7
    + mix(COOL, AMBER, 0.35) * gloss * 0.16
    + AMBER * marker * 0.55
  );

  // The canvas is composited premultiplied.
  gl_FragColor = vec4(min(color, vec3(1.0)) * art.a, art.a);
}
`
