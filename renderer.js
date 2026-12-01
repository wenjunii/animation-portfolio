// SPDX-License-Identifier: MIT

const scriptVersion = new URL(import.meta.url).search;
const REFERENCE_WIDTH = 2560;
const REFERENCE_HEIGHT = 480;
const MAX_RENDER_DIMENSION = 1920;
const MAX_RENDER_PIXELS = REFERENCE_WIDTH * REFERENCE_HEIGHT;

const vertexSource = `#version 300 es
uniform vec2 uViewOffset;
out vec3 vUV;
void main() {
    vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    vUV = vec3(corner + uViewOffset, 0.0);
    gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragmentHeader = `#version 300 es
precision highp float;
precision highp int;
in vec3 vUV;
uniform highp sampler2D sTD2DInputs[1];
struct TDTextureInfo { vec4 res; };
uniform TDTextureInfo uTD2DInfos[1];
vec4 TDOutputSwizzle(vec4 rgba) { return rgba; }
#line 1
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

function bindUniform(gl, location, value) {
  if (location == null) return;
  if (typeof value === 'number') gl.uniform1f(location, value);
  else if (value.length === 2) gl.uniform2fv(location, value);
  else if (value.length === 3) gl.uniform3fv(location, value);
  else gl.uniform4fv(location, value);
}

function makeTexture(gl) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

function renderSize(picture, fillScreen) {
  const displayWidth = Math.max(1, picture.clientWidth);
  const density = Math.min(window.devicePixelRatio || 1, 2);
  if (!fillScreen) {
    const units = Math.max(32, Math.floor(Math.min(MAX_RENDER_DIMENSION, displayWidth * density) / 16));
    return { width: units * 16, height: units * 3, sceneWidth: REFERENCE_WIDTH };
  }

  const displayHeight = Math.max(1, picture.clientHeight);
  const scale = Math.min(
    density,
    MAX_RENDER_DIMENSION / Math.max(displayWidth, displayHeight),
    Math.sqrt(MAX_RENDER_PIXELS / (displayWidth * displayHeight)),
  );
  return {
    width: Math.max(1, Math.floor(displayWidth * scale)),
    height: Math.max(1, Math.floor(displayHeight * scale)),
    sceneWidth: REFERENCE_HEIGHT * displayWidth / displayHeight,
  };
}

export class CueRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false,
      powerPreference: 'high-performance',
    });
    if (!this.gl) throw new Error('WebGL 2 is unavailable');

    const gl = this.gl;
    this.parallelCompile = gl.getExtension('KHR_parallel_shader_compile');
    this.vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    this.programs = new Map();
    this.geometry = gl.createVertexArray();
    this.paperInput = makeTexture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.gradeTarget = null;
  }

  async link(name) {
    const url = new URL(`./shaders/${name}.frag`, import.meta.url);
    url.search = scriptVersion;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);
    const text = await response.text();
    const gl = this.gl;
    if (gl.isContextLost()) throw new Error('WebGL context was lost');

    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentHeader + text);
    const handle = gl.createProgram();
    gl.attachShader(handle, this.vertex);
    gl.attachShader(handle, fragment);
    gl.linkProgram(handle);
    try {
      const completion = this.parallelCompile?.COMPLETION_STATUS_KHR;
      while (completion && !gl.getProgramParameter(handle, completion)) {
        if (gl.isContextLost()) throw new Error('WebGL context was lost');
        await new Promise(requestAnimationFrame);
      }
      if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
        throw new Error(`${name}: ${gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(handle)}`);
      }
      const locations = new Map();
      for (let i = 0; i < gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS); i++) {
        const uniform = gl.getActiveUniform(handle, i);
        locations.set(uniform.name, gl.getUniformLocation(handle, uniform.name));
      }
      gl.useProgram(handle);
      gl.uniform1i(locations.get('sTD2DInputs[0]') ?? null, 0);
      return { handle, locations };
    } catch (error) {
      gl.deleteProgram(handle);
      throw error;
    } finally {
      gl.deleteShader(fragment);
    }
  }

  program(name) {
    if (!this.programs.has(name)) {
      this.programs.set(name, this.link(name).catch(error => {
        this.programs.delete(name);
        throw error;
      }));
    }
    return this.programs.get(name);
  }

  async prepare(cue) {
    const [flow, grade] = await Promise.all([
      this.program(cue.shader),
      cue.grade ? this.program('color-adjustment') : null,
    ]);
    return { cue, flow, grade };
  }

  select(active) {
    const gl = this.gl;
    this.active = active;
    gl.useProgram(active.flow.handle);
    for (const [name, value] of Object.entries(active.cue.uniforms)) {
      bindUniform(gl, active.flow.locations.get(name), value);
    }
    if (active.grade) {
      gl.useProgram(active.grade.handle);
      gl.uniform2f(active.grade.locations.get('uViewOffset') ?? null, 0, 0);
      for (const [name, value] of Object.entries(active.cue.grade)) {
        bindUniform(gl, active.grade.locations.get(name), value);
      }
    }
  }

  colorTarget(width, height) {
    if (!this.gradeTarget) {
      this.gradeTarget = { texture: makeTexture(this.gl), fbo: this.gl.createFramebuffer() };
    }
    const target = this.gradeTarget;
    if (target.width === width && target.height === height) return target;

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('The color adjustment buffer could not be created');
    }
    Object.assign(target, { width, height });
    return target;
  }

  draw(seconds, fillScreen = false, { x = 0, y = 0 } = {}) {
    const { canvas, gl, active } = this;
    if (!active || gl.isContextLost()) return;
    const { width, height, sceneWidth } = renderSize(canvas.parentElement, fillScreen);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const { cue, flow, grade } = active;
    const target = grade ? this.colorTarget(width, height) : null;
    gl.viewport(0, 0, width, height);
    gl.bindVertexArray(this.geometry);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.fbo ?? null);
    gl.bindTexture(gl.TEXTURE_2D, this.paperInput);
    gl.useProgram(flow.handle);
    gl.uniform2f(flow.locations.get('uViewOffset') ?? null,
      fillScreen ? -x * REFERENCE_HEIGHT / sceneWidth : 0, fillScreen ? y : 0);
    // The viewport sets the composition aspect while the show height sets the grain scale.
    gl.uniform4f(flow.locations.get('uTD2DInfos[0].res') ?? null,
      1 / sceneWidth, 1 / REFERENCE_HEIGHT, sceneWidth, REFERENCE_HEIGHT);
    bindUniform(gl, flow.locations.get('uTime'), cue.phase + seconds * cue.speed);
    bindUniform(gl, flow.locations.get('uGlitterTime'), cue.phase + seconds * (cue.glitterRate ?? cue.speed));
    bindUniform(gl, flow.locations.get('uFieldTime'), cue.fieldPhase + seconds * cue.speed * cue.fieldSpeed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, target.texture);
      gl.useProgram(grade.handle);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
}
