/**
 * Draws one of the scenes in this folder and saves it as a picture.
 *
 *   node render.js scene out.png width height samples 'camPos;camAt;fov;aperture;focus'
 *
 * The path tracer (core.glsl) runs on the graphics card inside a hidden browser. It adds up many
 * noisy samples of every pixel, then the noise is smoothed away and the colours are toned for screens.
 */
const fs = require('fs');
const { chromium } = require('@playwright/test');

/** Runs inside the browser page, so it can only use what it is given. */
async function draw([source, W, H, spp, cam]) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_float_blend');
  console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL));

  const VERTEX = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

  function program(fragment) {
    const g = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(g, shader);
    }
    gl.bindAttribLocation(g, 0, 'p');
    gl.linkProgram(g);
    if (!gl.getProgramParameter(g, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(g));
    return g;
  }

  function texture() {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  }

  /** A target that draws into these textures. It is left selected. */
  function target(...textures) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return f;
  }

  /** Selects a program and gives it textures by name. */
  function use(g, textures) {
    gl.useProgram(g);
    Object.entries(textures).forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(gl.getUniformLocation(g, name), i);
    });
  }

  const fill = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  // One triangle larger than the picture covers every pixel.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // 1. Trace. Light, surface colour and surface direction add up in three textures.
  const tracer = program(source);
  const [light, albedo, normal] = [texture(), texture(), texture()];
  target(light, albedo, normal);
  gl.useProgram(tracer);
  const uniform = (name) => gl.getUniformLocation(tracer, name);
  const [camPos, camAt, fov, aperture, focus] = cam.split(';');
  gl.uniform2f(uniform('res'), W, H);
  gl.uniform3fv(uniform('camPos'), camPos.split(',').map(Number));
  gl.uniform3fv(uniform('camAt'), camAt.split(',').map(Number));
  gl.uniform1f(uniform('fov'), +fov);
  gl.uniform1f(uniform('aperture'), +aperture);
  gl.uniform1f(uniform('focusD'), +focus);
  gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.enable(gl.SCISSOR_TEST);

  // Small tiles, each waited for by reading a pixel back, so the graphics card never stalls the computer.
  const TILE = 256;
  const pixel = new Float32Array(4);
  const tile = (x, y, size) => {
    gl.scissor(x, y, size, size);
    fill();
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, pixel);
  };
  gl.uniform1i(uniform('frame'), 0);
  tile(0, 0, 8);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const started = performance.now();
  for (let f = 0; f < spp; f++) {
    gl.uniform1i(uniform('frame'), f);
    for (let y = 0; y < H; y += TILE) for (let x = 0; x < W; x += TILE) tile(x, y, TILE);
    if (f % 8 === 0) await new Promise((done) => setTimeout(done));
  }
  console.log('Msamples/s', ((W * H * spp) / 1e3 / (performance.now() - started)).toFixed(2));
  gl.disable(gl.BLEND);
  gl.disable(gl.SCISSOR_TEST);

  // 2. Split the light from the surface colour. The last channel holds how noisy each pixel is.
  const HEAD = `#version 300 es
precision highp float;
uniform sampler2D c, a, n;
out vec4 o;
const vec3 K = vec3(.3, .6, .1);
`;
  const split = program(`${HEAD}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(c, p, 0), q = texelFetch(a, p, 0);
  vec3 m = s.rgb / s.a, al = q.rgb / s.a + .02;
  float l = dot(m, K);
  float v = max(q.a / s.a - l * l, 0.) / s.a;
  float d = dot(al, K);
  o = vec4(m / al, v / (d * d));
}`);

  // 3. Smooth the light five times, each time over a wider area, without crossing edges.
  const smooth = program(`${HEAD}
uniform int st;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), z = textureSize(c, 0) - 1;
  vec4 m = texelFetch(c, p, 0);
  vec3 al0 = texelFetch(a, p, 0).rgb, n0 = texelFetch(n, p, 0).rgb;
  float v = 0., vw = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    float k = 1. / float(1 + x * x + y * y);
    v += k * texelFetch(c, clamp(p + ivec2(x, y), ivec2(0), z), 0).a;
    vw += k;
  }
  v /= vw;
  float l0 = dot(m.rgb, K), sg = 3.2 * sqrt(v) + .004 + .01 * l0;
  vec4 s = vec4(0);
  float w = 0., h[3] = float[3](.375, .25, .0625);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    ivec2 q = clamp(p + ivec2(x, y) * st, ivec2(0), z);
    vec4 t = texelFetch(c, q, 0);
    vec3 dn = texelFetch(n, q, 0).rgb - n0, da = texelFetch(a, q, 0).rgb - al0;
    float k = h[abs(x)] * h[abs(y)] * exp(-dot(dn, dn) * ${(55 / spp / spp).toFixed(9)} - dot(da, da) * ${(260 / spp / spp).toFixed(9)} - abs(dot(t.rgb, K) - l0) / sg);
    s += vec4(t.rgb * k, t.a * k * k);
    w += k;
  }
  o = vec4(s.rgb / w, s.a / (w * w));
}`);
  const buffers = [texture(), texture()].map((t) => ({ t, f: target(t) }));
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffers[0].f);
  use(split, { c: light, a: albedo });
  fill();
  for (let i = 0; i < 5; i++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffers[(i + 1) % 2].f);
    use(smooth, { c: buffers[i % 2].t, a: albedo, n: normal });
    gl.uniform1i(gl.getUniformLocation(smooth, 'st'), 1 << i);
    fill();
  }

  // 4. Put the surface colour back, tone it for a screen, and add a trace of grain so skies do not band.
  const finish = program(`${HEAD}
uniform float N;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 x = texelFetch(c, p, 0).rgb * (texelFetch(a, p, 0).rgb / N + .02) * 1.05;
  x = x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14);
  x = pow(clamp(x, 0., 1.), vec3(1. / 2.2));
  float r = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.2))) * 43758.5);
  o = vec4(x + (r - .5) / 255., 1.);
}`);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  use(finish, { c: buffers[1].t, a: albedo });
  gl.uniform1f(gl.getUniformLocation(finish, 'N'), spp);
  fill();
  return canvas.toDataURL('image/png');
}

async function main() {
  const [scene, out, width, height, samples, cam] = process.argv.slice(2);
  const source = fs.readFileSync('core.glsl', 'utf8').replace('//SCENE', fs.readFileSync(`${scene}.glsl`, 'utf8'));
  const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    page.on('console', (m) => console.log(m.text()));
    const picture = await page.evaluate(draw, [source, +width, +height, +samples, cam]);
    fs.writeFileSync(out, Buffer.from(picture.split(',')[1], 'base64'));
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(String(e).slice(0, 1500));
  process.exit(1);
});
