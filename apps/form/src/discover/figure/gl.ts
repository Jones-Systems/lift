import type { Pose } from '../../journeys/athlete/contract';
import { MAX_JOINTS, poseMatrices, STRIDE, type Mesh } from '../../journeys/athlete/render/mesh';

/** A dressed mesh with its muscle warmth, ready for a GL context. */
export type Figure = { mesh: Mesh; data: Float32Array; heat: Float32Array };

const vertex = `
  attribute vec3 position; attribute vec3 normal; attribute vec3 tint; attribute float joint; attribute float finish; attribute float heat;
  uniform mat4 bones[${MAX_JOINTS}]; uniform mat4 camera;
  varying mediump vec3 N; varying mediump vec3 albedo; varying mediump float fade; varying mediump float ground; varying mediump float warm;
  void main() {
    mat4 bone = bones[int(joint)];
    gl_Position = camera * (bone * vec4(position, 1.));
    vec3 y = normalize(vec3(camera[0].y, camera[1].y, camera[2].y));
    vec3 eye = normalize(-vec3(camera[0].z, camera[1].z, camera[2].z));
    vec3 n = mat3(bone) * normal;
    N = vec3(dot(cross(y, eye), n), dot(y, n), dot(eye, n));
    albedo = tint; fade = finish; warm = heat;
    ground = finish < 0. ? 1. : 0.;
  }`;
// Three flat tones with crisp edges, like layers of paper under one lamp, and a hard-edged shadow.
const fragment = `
  precision mediump float;
  varying mediump vec3 N; varying mediump vec3 albedo; varying mediump float fade; varying mediump float ground; varying mediump float warm;
  uniform mediump vec3 hot; uniform mediump float glow;
  void main() {
    if (ground > .5) {
      float a = smoothstep(.055, .07, -fade) * .17;
      gl_FragColor = vec4(albedo * a, a);
      return;
    }
    vec3 n = normalize(N);
    float light = dot(n, vec3(-.46, .66, .60));
    float middle = smoothstep(-.02, .05, light);
    float top = smoothstep(.70, .76, light);
    float rim = smoothstep(.16, .06, n.z);
    vec3 base = mix(albedo, hot, warm * glow);
    vec3 shade = base * vec3(.66, .68, .70);
    vec3 color = mix(shade, base, middle);
    color = mix(color, min(vec3(1.), base * 1.08 + .07), top);
    color = mix(color, shade * .86, rim * .55);
    gl_FragColor = vec4(color, 1.);
  }`;

const parts = [['position', 3], ['normal', 3], ['tint', 3], ['joint', 1], ['finish', 1]] as const;

export function createStage(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  if (!program) throw new Error('No GL program');
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error('No GL shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Link failed');
  gl.useProgram(program);
  const slots = [...parts, ['heat', 1] as const].map(([name, size]) => ({ name, size, at: gl.getAttribLocation(program, name) }));
  for (const slot of slots) gl.enableVertexAttribArray(slot.at);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const bones = uniform('bones[0]'), camera = uniform('camera'), hot = uniform('hot'), glow = uniform('glow');
  gl.clearColor(0, 0, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const matrices = new Float32Array(MAX_JOINTS * 16);
  type Buffers = { body: WebGLBuffer; heat: WebGLBuffer; index: WebGLBuffer };
  const uploads = new Map<Figure, Buffers>();

  function upload(figure: Figure) {
    const known = uploads.get(figure);
    if (known) return known;
    const make = (target: number, data: BufferSource) => {
      const buffer = gl.createBuffer();
      if (!buffer) throw new Error('No GL buffer');
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      return buffer;
    };
    const next = {
      body: make(gl.ARRAY_BUFFER, figure.data as BufferSource), heat: make(gl.ARRAY_BUFFER, figure.heat as BufferSource),
      index: make(gl.ELEMENT_ARRAY_BUFFER, figure.mesh.indices as BufferSource),
    };
    uploads.set(figure, next);
    return next;
  }
  return {
    release(figure: Figure) {
      const known = uploads.get(figure);
      if (!known) return;
      uploads.delete(figure);
      gl.deleteBuffer(known.body); gl.deleteBuffer(known.heat); gl.deleteBuffer(known.index);
    },
    /** Draw into the lower-left w by h pixels of the target. */
    draw(figure: Figure, pose: Pose, view: Float32Array, w: number, h: number, warm: number, heat: readonly [number, number, number]) {
      const { body, heat: glowBuffer, index } = upload(figure);
      gl.bindBuffer(gl.ARRAY_BUFFER, body);
      let offset = 0;
      for (const slot of slots) {
        if (slot.name === 'heat') continue;
        gl.vertexAttribPointer(slot.at, slot.size, gl.FLOAT, false, STRIDE * 4, offset * 4);
        offset += slot.size;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, glowBuffer);
      gl.vertexAttribPointer(slots[slots.length - 1].at, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      poseMatrices(figure.mesh, pose, matrices);
      gl.uniformMatrix4fv(camera, false, view);
      gl.uniformMatrix4fv(bones, false, matrices);
      gl.uniform3f(hot, heat[0], heat[1], heat[2]);
      gl.uniform1f(glow, warm);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const { indices, shadowStart } = figure.mesh;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.drawElements(gl.TRIANGLES, indices.length - shadowStart, gl.UNSIGNED_SHORT, shadowStart * 2);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.drawElements(gl.TRIANGLES, shadowStart, gl.UNSIGNED_SHORT, 0);
    },
  };
}
