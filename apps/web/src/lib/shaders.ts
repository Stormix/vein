const COMMON = `#version 300 es
precision highp float;
uniform vec2 size, center, tilt;
uniform float R, turn, fall, dpr, time, lift;
uniform vec4 pluck[8], pull[8];
const vec3 BONE = vec3(.957, .94, .933), RED = vec3(.93, .075, .19);

// From ring space to pixels. Web.place() in web.ts does the same sum.
vec2 lay(vec3 p) {
  float cy = cos(tilt.y), sy = sin(tilt.y), cx = cos(tilt.x), sx = sin(tilt.x);
  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  return center + p.xy * R * 3.2 / (3.2 - p.z);
}
vec2 spin(vec2 p) { float c = cos(turn), s = sin(turn); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
vec4 clip(vec2 q) { return vec4(q.x / size.x * 2. - 1., 1. - q.y / size.y * 2., 0., 1.); }
`;

/* state: x is 0 for a quiet thread, 1 for a caller, 2 for a call. y is when it starts, z a random number, w its place on the ring.
   part: 0 draws the quiet threads, 1 the glow of the picked ones, 2 the picked ones. */
export const THREAD_VERTEX = `${COMMON}
layout(location = 0) in vec2 corner;
uniform sampler2D way, state;
uniform int points;
uniform float part;
out float along, side, height;
flat out vec4 st;
flat out float gone;

vec3 point(int s, int line, float seed) {
  vec4 w = texelFetch(way, ivec2(s, line), 0);
  float t = float(s) / float(points - 1), loose = sin(3.14159 * t), z = w.z * lift;
  vec2 p = spin(w.xy);
  for (int i = 0; i < 8; i++) {
    float age = time - pluck[i].z;
    if (age < 0. || age > 2.6) continue;
    float d = distance(p, pluck[i].xy);
    p += pull[i].xy * loose * exp(-d * d / .05) * cos(age * (21. + seed * 12.)) * exp(-age * 2.1);
  }
  float f = max(0., fall * 2.1 - seed * 1.05);
  if (f > 0.) {
    p.x += sin(f * 5. + seed * 30. + t * 4.) * .10 * f;
    p.y += f * f * 1.9 - (1. - loose) * .12 * f;
    z *= 1. - min(1., f);
  }
  return vec3(p, z);
}

void main() {
  int line = gl_InstanceID / (points - 1), s = gl_InstanceID % (points - 1);
  st = texelFetch(state, ivec2(line, 0), 0);
  bool picked = st.x > .5;
  if (picked != (part > .5)) { gl_Position = vec4(2., 2., 0., 1.); return; }
  vec3 a = point(s, line, st.z), b = point(s + 1, line, st.z);
  vec2 A = lay(a), B = lay(b), d = B - A;
  float l = length(d), k = corner.x * .5 + .5;
  d = l > .001 ? d / l : vec2(1., 0.);
  float width = !picked ? .62 : part < 1.5 ? 7. : st.x > 1.5 ? .9 : 1.15;
  along = (float(s) + k) / float(points - 1);
  side = corner.y;
  height = mix(a.z, b.z, k);
  gone = clamp((max(0., fall * 2.1 - st.z * 1.05) - .55) * 2.2, 0., 1.);
  gl_Position = clip(mix(A, B, k) + vec2(-d.y, d.x) * corner.y * (width + .5 / dpr));
}`;

export const THREAD_FRAGMENT = `#version 300 es
precision highp float;
in float along, side, height;
flat in vec4 st;
flat in float gone;
uniform float time, open, part, dim, calm, bright;
out vec4 color;
const vec3 BONE = vec3(.957, .94, .933), RED = vec3(.93, .075, .19);

void main() {
  float soft = smoothstep(1., .45, abs(side));
  if (st.x < .5) {
    float shown = smoothstep(0., .06, open * 1.5 - st.w * .5 - (1. - along));
    vec3 c = BONE * (.085 + .15 * clamp(height, 0., 1.)) * dim * bright;
    if (st.z < .16 && calm < .5) { // a few threads carry a spark
      float x = fract(1. - time * (.10 + st.z * .5) - st.w * 9.), g = along - x;
      c += BONE * bright * (smoothstep(.12, 0., g) * step(0., g) * .34 + smoothstep(.012, 0., abs(g)) * .55);
    }
    color = vec4(c * soft * shown * (1. - gone), 1.);
    return;
  }
  float u = clamp((time - st.y) / .52, 0., 1.), head = 1. - (1. - pow(1. - u, 2.4)) * 1.02;
  if (time < st.y || along < head) discard;
  vec3 c = st.x > 1.5 ? BONE * .62 : RED;
  float run = u < 1. ? exp(-(along - head) * 26.) : 0.;
  if (part < 1.5) {
    float g = 1. - abs(side);
    color = vec4(c * g * g * (.10 + run * .5) * (st.x > 1.5 ? .3 : 1.) * (1. - gone), 1.);
    return;
  }
  float flow = calm > .5 ? 1. : .84 + .16 * sin((along * 3. + time * .9) * 6.283), cover = soft * (1. - gone);
  color = vec4(min(vec3(1.), c * flow + vec3(.5, .42, .40) * run) * cover, cover);
}`;

/* tick: x is the angle, y the length, z the role (3 is the picked function), w when it lights.
   part: 0 draws the ticks, 1 the dots, 2 the ripple around the picked one. */
export const TICK_VERTEX = `${COMMON}
layout(location = 0) in vec2 corner;
layout(location = 1) in vec4 tick;
uniform float open, wave, from, part;
out vec3 tint;
out vec2 uv;

void main() {
  float role = tick.z, since = time - tick.w, turnAt = open * 1.04 - tick.x / 6.28319;
  float seen = smoothstep(0., .02, turnAt), fresh = 1. - smoothstep(0., .10, turnAt);
  bool lit = role > .5 && since > 0., picked = role > 2.5;
  float hit = lit ? exp(-since * 3.2) : 0.;
  float w = wave < 0. ? 0. : exp(-pow((abs(mod(tick.x - from + 3.14159, 6.28319) - 3.14159) - wave) / .09, 2.));
  vec2 dir = spin(vec2(cos(tick.x), sin(tick.x)));
  uv = corner;
  if (part > .5) {
    if (!lit || (part > 1.5 && !picked)) { gl_Position = vec4(2., 2., 0., 1.); return; }
    float r = part > 1.5 ? 5. + 22. * (1. - exp(-since * 5.)) : picked ? 5. : 2.4 + 3. * hit;
    tint = part > 1.5 ? RED * exp(-since * 3.) : picked ? vec3(1.) : role > 1.5 ? BONE * .8 : RED;
    gl_Position = clip(lay(vec3(dir * .992, 0.)) + corner * r);
    return;
  }
  float len = tick.y + (picked ? .035 : 0.) + hit * .05 + w * .09 + fresh * seen * .05;
  vec2 a = lay(vec3(dir * 1.002, 0.)), b = lay(vec3(dir * (1.004 + len), 0.)), d = normalize(b - a);
  vec3 quiet = mix(BONE * (tick.y > .0065 ? .72 : .27), RED * 1.05, clamp(w + fresh, 0., 1.));
  tint = (!lit ? quiet : picked ? vec3(1.) : role > 1.5 ? BONE : RED) * seen;
  gl_Position = clip(mix(a, b, corner.x * .5 + .5) + vec2(-d.y, d.x) * corner.y * ((lit ? 1.1 : .55) + .5 / dpr));
}`;

export const TICK_FRAGMENT = `#version 300 es
precision highp float;
in vec3 tint;
in vec2 uv;
uniform float part;
out vec4 color;
void main() {
  float d = length(uv);
  float a = part > 1.5 ? smoothstep(1., .9, d) * smoothstep(.72, .9, d) : part > .5 ? smoothstep(1., .7, d) : smoothstep(1., .35, abs(uv.y));
  color = vec4(tint * a, 1.);
}`;
