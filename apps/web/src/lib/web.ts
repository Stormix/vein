import { angles, calls, functions, TAU, threadPoints } from './graph';
import { THREAD_FRAGMENT, THREAD_VERTEX, TICK_FRAGMENT, TICK_VERTEX } from './shaders';

interface Program {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation>;
}
interface Pluck {
  at: [number, number];
  pull: [number, number];
  time: number;
}

/** How far the eye is from the ring, in ring radii. shaders.ts uses the same number. */
export const EYE = 3.2;
const CORNERS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const noise = (i: number) => {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** The ring of functions and the threads between them, drawn on the GPU so they can bend, swing and fall. */
export class Web {
  turn = 0;
  tilt: [number, number] = [0, 0];
  /** 0 while the threads hold, 1 when all have fallen. */
  fall = 0;
  /** 0 before the ring is drawn, 2 when all of it is there. */
  open = 2;
  lift = 1;
  /** How far light has run along the ring from `from`, or -1. */
  wave = -1;
  from = 0;
  dim = 1;
  bright: number;
  calm = 0;
  R = 1;
  center: [number, number] = [0, 0];
  width = 0;
  height = 0;
  private dpr = 1;
  private picked = -1;
  private plucks: Pluck[] = [];
  private gl: WebGL2RenderingContext;
  private threads: Program;
  private ticks: Program;
  private threadCorners: WebGLVertexArrayObject;
  private tickCorners: WebGLVertexArrayObject;
  private tickBuffer: WebGLBuffer;
  private state = new Float32Array(calls.length * 4);
  private tickData = new Float32Array(functions.length * 4);

  constructor(
    private canvas: HTMLCanvasElement,
    private points: number,
    bright: number,
  ) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.bright = bright;
    this.threads = this.compile(THREAD_VERTEX, THREAD_FRAGMENT);
    this.ticks = this.compile(TICK_VERTEX, TICK_FRAGMENT);

    const way = new Float32Array(points * calls.length * 4);
    calls.forEach(([callee, caller], line) => {
      const p = threadPoints(callee, caller, points);
      const span = Math.hypot(p[0][0] - p[points - 1][0], p[0][1] - p[points - 1][1]) / 2;
      p.forEach(([x, y], k) => way.set([x, y, Math.sin((Math.PI * k) / (points - 1)) * (0.05 + span * 0.62), 0], (line * points + k) * 4));
      this.state.set([0, 0, noise(line), angles[caller] / TAU], line * 4);
    });
    this.texture(0, points, calls.length, way);
    this.texture(1, calls.length, 1, this.state);

    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, CORNERS, gl.STATIC_DRAW);
    const quad = () => {
      const array = gl.createVertexArray();
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      return array;
    };
    this.threadCorners = quad();
    this.tickCorners = quad();
    functions.forEach((f, i) => this.tickData.set([angles[i], f.callers.length ? 0.008 + Math.min(0.07, f.callers.length * 0.0025) : 0.006, 0, 0], i * 4));
    this.tickBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tickBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.tickData, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
  }

  private compile(vertex: string, fragment: string): Program {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'The shader did not compile');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const uniforms: Program['uniforms'] = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i)!;
      uniforms[name.replace('[0]', '')] = gl.getUniformLocation(program, name)!;
    }
    return { program, uniforms };
  }

  private texture(unit: number, width: number, height: number, data: Float32Array) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }

  size(width: number, height: number, dpr: number, R: number, center: [number, number]) {
    Object.assign(this, { width, height, dpr, R, center });
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
  }

  /** Pull the threads near a point of the ring and let go. */
  pluck(at: [number, number], pull: [number, number], time: number) {
    this.plucks.push({ at, pull, time });
    if (this.plucks.length > 8) this.plucks.shift();
  }

  /** Light what calls a function (red) and what it calls (white). Returns when each caller's thread lands. */
  pick(n: number, time: number): number[] {
    const { gl, state, tickData } = this;
    const lands: number[] = [];
    this.picked = n;
    for (let i = 0; i < functions.length; i++) tickData[i * 4 + 2] = 0;
    const gap = Math.min(0.05, 0.7 / Math.max(1, functions[n].callers.length));
    calls.forEach(([callee, caller], line) => {
      let role = 0;
      let start = 0;
      if (callee === n) {
        role = 1;
        start = time + lands.length * gap;
        lands.push(start + 0.4);
        tickData.set([1, start], caller * 4 + 2);
      } else if (caller === n) {
        role = 2;
        start = time + 0.06;
        if (tickData[callee * 4 + 2] !== 1) tickData.set([2, start + 0.4], callee * 4 + 2);
      }
      state[line * 4] = role;
      state[line * 4 + 1] = start;
    });
    tickData.set([3, time], n * 4 + 2);
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, calls.length, 1, gl.RGBA, gl.FLOAT, state);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tickBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, tickData);
    return lands;
  }

  /** Where a point of the ring is on the canvas. lay() in shaders.ts does the same sum. */
  private place(x: number, y: number): [number, number] {
    const [tx, ty] = this.tilt;
    const c = Math.cos(this.turn);
    const s = Math.sin(this.turn);
    const X = x * c - y * s;
    const Y = x * s + y * c;
    const depth = -X * Math.sin(ty);
    const scale = (this.R * EYE) / (EYE - (Y * Math.sin(tx) + depth * Math.cos(tx)));
    return [this.center[0] + X * Math.cos(ty) * scale, this.center[1] + (Y * Math.cos(tx) - depth * Math.sin(tx)) * scale];
  }

  /** Where a function's dot is on the canvas. */
  dot(n: number) {
    return this.place(Math.cos(angles[n]), Math.sin(angles[n]));
  }

  /** Where the rim is on the canvas, at an angle of the screen, whichever way the ring is turned. */
  rim(angle: number) {
    return this.place(Math.cos(angle - this.turn), Math.sin(angle - this.turn));
  }

  /** The function in the direction of a point on the canvas. */
  toward(x: number, y: number): number {
    const [cx, cy] = this.center;
    const want = Math.atan2(y - cy, x - cx);
    let best = 0;
    let nearest = Infinity;
    angles.forEach((angle, i) => {
      const [px, py] = this.place(Math.cos(angle), Math.sin(angle));
      const off = Math.abs(Math.atan2(py - cy, px - cx) - want);
      const distance = off > Math.PI ? TAU - off : off;
      if (distance < nearest) [nearest, best] = [distance, i];
    });
    return best;
  }

  draw(time: number) {
    const { gl, threads, ticks } = this;
    const at = new Float32Array(32).fill(-99);
    const pull = new Float32Array(32);
    this.plucks.forEach((p, i) => {
      at.set([...p.at, p.time, 0], i * 4);
      pull.set(p.pull, i * 4);
    });
    const { R, turn, fall, dpr, open, lift, dim, calm, wave, from, bright } = this;
    for (const { program, uniforms } of [threads, ticks]) {
      gl.useProgram(program);
      for (const [name, value] of Object.entries({ R, turn, fall, dpr, open, lift, dim, calm, wave, from, bright, time })) if (uniforms[name]) gl.uniform1f(uniforms[name], value);
      gl.uniform2f(uniforms.size, this.width, this.height);
      gl.uniform2f(uniforms.center, ...this.center);
      gl.uniform2f(uniforms.tilt, ...this.tilt);
      if (uniforms.pluck) gl.uniform4fv(uniforms.pluck, at);
      if (uniforms.pull) gl.uniform4fv(uniforms.pull, pull);
    }

    const ground = 9 / 255;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(ground, ground, ground, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    const screen = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    screen();

    if (fall < 0.999) {
      gl.useProgram(threads.program);
      gl.uniform1i(threads.uniforms.way, 0);
      gl.uniform1i(threads.uniforms.state, 1);
      gl.uniform1i(threads.uniforms.points, this.points);
      gl.bindVertexArray(this.threadCorners);
      for (const part of this.picked < 0 ? [0] : [0, 1, 2]) {
        if (part === 2) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // so that red over white stays red
        gl.uniform1f(threads.uniforms.part, part);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, calls.length * (this.points - 1));
      }
      screen();
    }
    gl.useProgram(ticks.program);
    gl.bindVertexArray(this.tickCorners);
    for (const part of this.picked < 0 ? [0] : [0, 1, 2]) {
      gl.uniform1f(ticks.uniforms.part, part);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, functions.length);
    }
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
