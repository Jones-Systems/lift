import type { Pose } from '../contract';
import { MAX_JOINTS, poseMatrices, STRIDE, type Mesh } from './mesh';

const vertex = `
  attribute vec3 position;
  attribute vec3 normal;
  attribute vec3 tint;
  attribute float joint;
  attribute float finish;
  uniform mat4 bones[${MAX_JOINTS}];
  uniform mat4 camera;
  varying mediump vec3 N;
  varying mediump vec3 albedo;
  varying mediump float sheen;
  varying mediump float shadow;

  void main() {
    mat4 transform = bones[int(joint)];
    vec4 point = transform * vec4(position, 1.);
    gl_Position = camera * point;
    vec3 y = normalize(vec3(camera[0].y, camera[1].y, camera[2].y));
    vec3 eye = normalize(-vec3(camera[0].z, camera[1].z, camera[2].z));
    vec3 x = cross(y,eye);
    vec3 n = mat3(transform) * normal;
    N = vec3(dot(x,n), dot(y,n), dot(eye,n));
    albedo = tint;
    sheen = finish;
    // MSAA can extrapolate the fade past zero at a partially covered pixel.
    // Keep the material constant across the triangle, even at its rim.
    shadow = finish < 0. ? 1. : 0.;
  }`;

const fragment = `
  precision mediump float;
  varying mediump vec3 N;
  varying mediump vec3 albedo;
  varying mediump float sheen;
  varying mediump float shadow;
  void main() {
    if (shadow > .5) {
      float alpha = clamp(-sheen, 0., 1.);
      gl_FragColor = vec4(albedo * alpha, alpha);
      return;
    }
    vec3 n = normalize(N);
    float key = max(0., dot(n, vec3(-.51,.65,.56)) * .74 + .26);
    float edge = pow(max(0., dot(n, vec3(.83,.54,-.14))), 2.);
    float gloss = pow(max(0., dot(n, vec3(-.30,.37,.88))), 22.) * sheen;
    vec3 sky = vec3(.49,.51,.57) + n.y * .085;
    vec3 light = sky + key * vec3(.60,.55,.48);
    gl_FragColor = vec4(albedo * light + vec3(.21,.24,.25) * edge + gloss, 1.);
  }`;

export function createRenderer(gl: WebGLRenderingContext, present: () => void) {
  const program = gl.createProgram();
  const vertices = gl.createBuffer();
  const triangles = gl.createBuffer();
  const palette = new Float32Array(MAX_JOINTS*16);
  let current: Mesh | undefined;
  function dispose() {
    gl.useProgram(null);
    gl.deleteBuffer(vertices);
    gl.deleteBuffer(triangles);
    gl.deleteProgram(program);
    current = undefined;
  }
  function compile(kind: number, source: string) {
    const shader = gl.createShader(kind);
    if (!shader || !program) throw new Error('Shader allocation failed');
    try {
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
      gl.attachShader(program,shader);
    } finally {
      gl.deleteShader(shader);
    }
  }
  try {
    if (!program || !vertices || !triangles) throw new Error('GL allocation failed');
    compile(gl.VERTEX_SHADER,vertex);
    compile(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Link failed');
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles);
    let offset = 0;
    for (const [name, size] of [['position',3],['normal',3],['tint',3],['joint',1],['finish',1]] as const) {
      const location = gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,size,gl.FLOAT,false,STRIDE*4,offset*4);
      offset += size;
    }
    const bones = gl.getUniformLocation(program,'bones[0]');
    const camera = gl.getUniformLocation(program,'camera');
    if (bones == null || camera == null) throw new Error('Missing GL uniforms');
    gl.clearColor(0,0,0,0);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);

    return {
      dispose,
      draw(mesh: Mesh, pose: Pose, projection: Float32Array) {
        if (current !== mesh) {
          gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
          current = mesh;
        }
        poseMatrices(mesh,pose,palette);
        gl.uniformMatrix4fv(camera,false,projection);
        gl.uniformMatrix4fv(bones,false,palette);
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.drawElements(gl.TRIANGLES,mesh.indices.length-mesh.shadowStart,gl.UNSIGNED_SHORT,mesh.shadowStart*2);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.drawElements(gl.TRIANGLES,mesh.shadowStart,gl.UNSIGNED_SHORT,0);
        present();
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
