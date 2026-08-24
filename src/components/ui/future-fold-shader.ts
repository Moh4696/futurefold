/**
 * FUTUREFOLD — original procedural WebGL2 shader.
 *
 * Renders a luminous river of time: one bright timeline enters from the
 * lower center, flows upward and folds into several possible futures.
 * Some branches stay strong, others destabilize and fragment. Pulses of
 * light travel forward along the paths; split points emit faint golden
 * bursts. The pointer acts as a subtle gravitational field that bends
 * nearby paths; pressing creates a decision point from which a
 * temporary branch grows and later dissolves.
 *
 * All geometry lives in the fragment shader. Every path is a function
 * of scene-space Y alone, which keeps evaluation cheap and makes
 * controlled chromatic separation nearly free.
 */

export interface FutureFoldShaderOptions {
  seed?: number
}

export interface FutureFoldFrameState {
  /** seconds, pre-scaled by speed on the CPU side */
  time: number
  /** pointer in scene coordinates */
  pointerX: number
  pointerY: number
  /** smoothed pointer speed, 0..1 */
  velocity: number
  /** eased press amount, 0..1 */
  down: number
  /** decision point origin in scene coordinates */
  holdX: number
  holdY: number
  /** growth of the temporary branch, 0..1 */
  holdGrow: number
  /** visibility of the temporary branch, 0..1 */
  holdAlpha: number
  /** interaction master switch, 0 or 1 */
  interact: number
  /** reduced-motion composition, 0 or 1 */
  reduced: number
  /** 1 = full detail, 0 = fewer octaves/layers for small screens */
  quality: number
  /** global line gain from props */
  intensity: number
  /** global motion rate from props */
  speed: number
}

export interface FutureFoldRenderer {
  readonly supported: boolean
  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void
  draw(state: FutureFoldFrameState): void
  dispose(): void
}

const VERTEX_SHADER_SOURCE = /* glsl */ `#version 300 es
layout(location = 0) in vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

const FRAGMENT_SHADER_SOURCE = /* glsl */ `#version 300 es
precision highp float;

uniform vec2  uRes;
uniform float uTime;
uniform vec2  uPointer;
uniform float uVel;
uniform float uDown;
uniform vec2  uHoldPos;
uniform float uHoldGrow;
uniform float uHoldAlpha;
uniform float uIntensity;
uniform float uSpeed;
uniform float uReduced;
uniform float uQuality;
uniform float uInteract;
uniform float uSeed;

out vec4 fragColor;

const vec3 CYAN   = vec3(0.365, 0.898, 0.976);
const vec3 VIOLET = vec3(0.545, 0.361, 0.965);
const vec3 GOLD   = vec3(0.957, 0.780, 0.420);
const vec3 WHITE  = vec3(0.953, 0.969, 1.000);

const int NB = 6;
/* Branch bookkeeping. Index 0 rides the trunk all the way up: the
   highest-probability continuation, accented in gold. Splits are
   expressed in scene Y (-0.5 bottom .. 0.5 top). */
const float SPLIT[NB] = float[](-0.80, -0.34, -0.16,  0.04, -0.06, -0.26);
const float DIRV [NB] = float[]( 0.00,  1.00, -1.00,  1.00, -1.00,  0.55);
const float SPRD [NB] = float[]( 0.00,  0.46,  0.50,  0.68,  0.30,  0.15);
const float STRN [NB] = float[]( 1.00,  0.82,  0.56,  0.32,  0.72,  0.46);
const float INST [NB] = float[]( 0.05,  0.10,  0.38,  0.88,  0.14,  0.28);
const float SDZ  [NB] = float[]( 1.70,  3.10,  5.90,  8.30, 11.40, 13.90);
const float HUEB [NB] = float[]( 0.00,  0.22,  0.62,  0.92,  0.38,  0.70);
const float PSPD [NB] = float[]( 0.085, 0.075, 0.060, 0.115, 0.068, 0.092);
const float PPHS [NB] = float[]( 0.00,  0.35,  0.60,  0.20,  0.80,  0.50);

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  int octaves = uQuality > 0.5 ? 4 : 3;
  for (int i = 0; i < 4; i++) {
    if (i >= octaves) break;
    v += amp * vnoise(p);
    p = rot * p * 2.03 + vec2(11.7, 5.3);
    amp *= 0.52;
  }
  return v;
}

/* Lateral sway of the shared trunk: layered sinusoids plus slow
   flow-field distortion, so the river breathes even when idle. */
float trunkX(float y) {
  float t = uTime * 0.10 * uSpeed;
  float s = 0.045 * sin(y * 2.6 + t * 1.6)
          + 0.028 * sin(y * 4.9 - t * 1.1);
  s += (fbm(vec2(uSeed, y * 1.7 - t)) - 0.5) * 0.085;
  return s;
}

float envY(float y) {
  return smoothstep(-0.56, -0.42, y) * (1.0 - smoothstep(0.40, 0.54, y));
}

/* Instability: weak futures stutter and break into fragments. */
float fragm(float y, float inst, float sd) {
  float n = vnoise(vec2(sd * 13.1, y * 7.0 - uTime * 0.55 * uSpeed));
  float band = smoothstep(0.22, 0.78, n);
  return mix(1.0, 0.12 + 0.88 * band, inst);
}

float branchX(float y, int i) {
  float sp = SPLIT[i];
  float dir = DIRV[i];
  float spr = SPRD[i];
  float t = smoothstep(sp - 0.05, sp + 0.32, y);
  float follow = trunkX(min(y, sp));
  float e = t * t * (3.0 - 2.0 * t);
  float drift = dir * e * spr;
  drift += sin(y * 2.3 + SDZ[i]) * e * spr * 0.30;
  drift += dir * e * e * spr * 0.25;
  float w = (fbm(vec2(SDZ[i], y * 2.1 - uTime * 0.13 * uSpeed)) - 0.5)
          * (0.05 + 0.10 * e);
  return follow + drift + w;
}

float dustLayer(vec2 p, float dens) {
  vec2 id = floor(p);
  vec2 f = fract(p) - 0.5;
  float h = hash21(id);
  vec2 off = vec2(hash21(id + 7.13), hash21(id + 3.71)) - 0.5;
  float d = length(f - off * 0.75);
  float tw = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.4 + h * 0.9) + h * 6.2831));
  return (1.0 - smoothstep(0.01, 0.09, d)) * step(1.0 - dens, h) * tw;
}

void main() {
  vec2 sc = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  /* --- gravitational pointer field: bend sampled space, not paths --- */
  vec2 warped = sc;
  if (uInteract > 0.5 && uReduced < 0.5) {
    vec2 toP = sc - uPointer;
    float pd2 = dot(toP, toP);
    float infl = exp(-pd2 * 34.0);
    float k = (0.10 + 0.42 * clamp(uVel, 0.0, 1.0)) * uInteract;
    warped -= toP * infl * k;
  }

  /* --- background: deep navy with faint atmospheric drift ----------- */
  vec3 col = mix(
    vec3(0.010, 0.014, 0.036),
    vec3(0.026, 0.062, 0.116),
    smoothstep(-0.65, 0.75, sc.y)
  );
  col += (fbm(warped * 2.6 + vec2(0.0, uTime * 0.015)) - 0.5) * 0.018;

  /* --- barely-there technical grid ----------------------------------- */
  vec2 gp = sc * 13.0;
  vec2 gf = abs(fract(gp) - 0.5);
  float gline = max(smoothstep(0.472, 0.500, gf.x), smoothstep(0.472, 0.500, gf.y));
  float gmask = 1.0 - smoothstep(0.15, 0.85, length(sc * vec2(0.8, 1.0)));
  col += vec3(0.30, 0.42, 0.58) * gline * gmask * 0.045;

  /* --- depth particles ------------------------------------------------ */
  float drift = uTime * 0.012 * uSpeed;
  col += CYAN * dustLayer(warped * 22.0 - vec2(0.0, drift * 22.0) + vec2(3.1, 0.0), 0.90) * 0.16;
  col += VIOLET * dustLayer(warped * 38.0 - vec2(0.0, drift * 38.0) + vec2(8.7, 0.0), 0.94) * 0.10 * uQuality;

  /* --- the river of time ----------------------------------------------- */
  float xl = warped.x;
  float yl = warped.y;
  float ca = 0.0016 + 0.0010 * clamp(uVel, 0.0, 1.0);
  float envAll = envY(sc.y);

  for (int i = 0; i < NB; i++) {
    float bx = branchX(yl, i);
    float str = STRN[i];
    float fm = fragm(yl, INST[i], SDZ[i]);
    float flick = 0.92 + 0.08 * sin(uTime * 1.4 + float(i) * 2.1);
    float e = str * envAll * fm * flick * uIntensity;

    float wCore = 0.0021 * (0.75 + 0.45 * str);
    float wHalo = 0.017 * (0.85 + 0.35 * str);

    /* controlled chromatic separation: three shifted distances,
       one shared path evaluation */
    vec3 d3 = vec3(xl + ca, xl, xl - ca) - bx;
    vec3 dd = d3 * d3;
    vec3 core = exp(-dd / (wCore * wCore));
    vec3 halo = exp(-sqrt(dd + vec3(1e-7)) / wHalo);

    vec3 bc = mix(CYAN, VIOLET, HUEB[i]);
    col += e * halo * bc * 0.30;
    col += e * core * mix(bc, WHITE, 0.55) * 0.95;

    /* pulses of intent travelling forward along each future */
    float py = -0.52 + fract(uTime * PSPD[i] * uSpeed + PPHS[i]) * 1.06;
    float q = (sc.y - py) * 15.0;
    float qt = (sc.y - py + 0.075) * 21.0;
    float pg = exp(-q * q) + 0.55 * exp(-qt * qt);
    vec3 pc = (i == 0) ? mix(WHITE, GOLD, 0.65) : mix(WHITE, bc, 0.35);
    float pd = xl - bx;
    col += e * pg * exp(-pd * pd / (wCore * wCore * 2.4)) * pc * 0.85;
  }

  /* --- golden bursts where futures diverge ----------------------------- */
  /* Frozen in place under reduced motion: they read as fixed nodes. */
  for (int k = 1; k < NB; k++) {
      float sp = SPLIT[k];
      if (sp < -0.55 || sp > 0.42) continue;
      vec2 n = vec2(trunkX(sp), sp);
      vec2 dv = sc - n;
      float r2 = dot(dv, dv);
      float g = exp(-r2 * 240.0)
              * (0.55 + 0.45 * sin(uTime * 0.8 + float(k) * 1.93));
      col += GOLD * g * 0.20 * envY(sp);
  }
  /* --- decision point held by the user ---------------------------------- */
  if (uDown > 0.002) {
    vec2 hv = sc - uHoldPos;
    float hr2 = dot(hv, hv);
    col += GOLD * exp(-hr2 * 160.0) * uDown * 0.40;
    col += GOLD * exp(-hr2 * 1400.0) * uDown * 1.50;
    col += WHITE * exp(-hr2 * 5200.0) * uDown * 0.80;
  }

  /* --- temporary branch grown from the decision point ------------------- */
  if (uHoldAlpha > 0.003) {
    float rel = sc.y - uHoldPos.y;
    if (rel > 0.0 && rel < 0.6) {
      float tip = uHoldGrow * 0.55;
      float m = 1.0 - smoothstep(tip - 0.12, tip, rel);
      float cr = min(rel, 0.6);
      float tbx = uHoldPos.x
        + sin(cr * 3.1 + uSeed) * 0.10 * cr
        + (fbm(vec2(uSeed + 9.2, sc.y * 2.2 - uTime * 0.10)) - 0.5) * 0.32 * cr;
      float dd2 = sc.x - tbx;
      float wT = 0.0026;
      float line = exp(-dd2 * dd2 / (wT * wT));
      float haloT = exp(-abs(dd2) / 0.02);
      vec3 tbc = mix(VIOLET, CYAN, 0.25);
      col += uHoldAlpha * m * (line * mix(tbc, WHITE, 0.5) * 0.90 + haloT * tbc * 0.25);
      vec2 tv = sc - vec2(tbx, uHoldPos.y + tip);
      col += uHoldAlpha * GOLD * exp(-dot(tv, tv) * 2600.0) * 0.80;
    }
  }

  /* --- vignette, grain, tone -------------------------------------------- */
  float vig = 1.0 - smoothstep(0.35, 1.05, length(sc * vec2(0.78, 0.96)));
  col *= 0.45 + 0.55 * vig;
  col += (hash21(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.028;
  col = 1.0 - exp(-col * 1.7);

  fragColor = vec4(col, 1.0);
}
`

interface UniformLocations {
  uRes: WebGLUniformLocation | null
  uTime: WebGLUniformLocation | null
  uPointer: WebGLUniformLocation | null
  uVel: WebGLUniformLocation | null
  uDown: WebGLUniformLocation | null
  uHoldPos: WebGLUniformLocation | null
  uHoldGrow: WebGLUniformLocation | null
  uHoldAlpha: WebGLUniformLocation | null
  uIntensity: WebGLUniformLocation | null
  uSpeed: WebGLUniformLocation | null
  uReduced: WebGLUniformLocation | null
  uQuality: WebGLUniformLocation | null
  uInteract: WebGLUniformLocation | null
  uSeed: WebGLUniformLocation | null
}

const UNIFORM_NAMES = [
  'uRes',
  'uTime',
  'uPointer',
  'uVel',
  'uDown',
  'uHoldPos',
  'uHoldGrow',
  'uHoldAlpha',
  'uIntensity',
  'uSpeed',
  'uReduced',
  'uQuality',
  'uInteract',
  'uSeed',
] as const

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[future-fold] shader compilation failed:', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export function createFutureFoldRenderer(
  canvas: HTMLCanvasElement,
  options: FutureFoldShaderOptions = {},
): FutureFoldRenderer {
  const seed = options.seed ?? 7.31

  const noopRenderer: FutureFoldRenderer = {
    supported: false,
    resize() {},
    draw() {},
    dispose() {},
  }

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return noopRenderer

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE)
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE)
  if (!vertexShader || !fragmentShader) {
    if (vertexShader) gl.deleteShader(vertexShader)
    if (fragmentShader) gl.deleteShader(fragmentShader)
    return noopRenderer
  }

  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(vertexShader)
    gl.deleteShader(fragmentShader)
    return noopRenderer
  }
  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[future-fold] program link failed:', gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    gl.deleteShader(vertexShader)
    gl.deleteShader(fragmentShader)
    return noopRenderer
  }

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.useProgram(program)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  const locations = {} as UniformLocations
  for (const name of UNIFORM_NAMES) {
    locations[name] = gl.getUniformLocation(program, name)
  }

  let disposed = false

  return {
    supported: true,

    resize(cssWidth: number, cssHeight: number, pixelRatio: number) {
      if (disposed) return
      const w = Math.max(1, Math.round(cssWidth * pixelRatio))
      const h = Math.max(1, Math.round(cssHeight * pixelRatio))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
    },

    draw(state: FutureFoldFrameState) {
      if (disposed) return
      gl.useProgram(program)
      gl.uniform2f(locations.uRes, canvas.width, canvas.height)
      gl.uniform1f(locations.uTime, state.time)
      gl.uniform2f(locations.uPointer, state.pointerX, state.pointerY)
      gl.uniform1f(locations.uVel, state.velocity)
      gl.uniform1f(locations.uDown, state.down)
      gl.uniform2f(locations.uHoldPos, state.holdX, state.holdY)
      gl.uniform1f(locations.uHoldGrow, state.holdGrow)
      gl.uniform1f(locations.uHoldAlpha, state.holdAlpha)
      gl.uniform1f(locations.uIntensity, state.intensity)
      gl.uniform1f(locations.uSpeed, state.speed)
      gl.uniform1f(locations.uReduced, state.reduced)
      gl.uniform1f(locations.uQuality, state.quality)
      gl.uniform1f(locations.uInteract, state.interact)
      gl.uniform1f(locations.uSeed, seed)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },

    dispose() {
      if (disposed) return
      disposed = true
      gl.deleteBuffer(buffer)
      gl.detachShader(program, vertexShader)
      gl.detachShader(program, fragmentShader)
      gl.deleteShader(vertexShader)
      gl.deleteShader(fragmentShader)
      gl.deleteProgram(program)
      /* Intentionally NOT calling WEBGL_lose_context: under React
         StrictMode the effect re-runs on the same canvas, and
         getContext() would hand back the lost context. */
    },
  }
}
