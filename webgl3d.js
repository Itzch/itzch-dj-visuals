// True WebGL 3D Extruded Bevel Mesh & Cinema 4D / Blender PBR Studio Shader Engine
window.WebGL3DLogo = (() => {
  'use strict';

  const glCanvas = document.createElement('canvas');
  const gl = glCanvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false })
          || glCanvas.getContext('webgl',  { alpha: true, antialias: true, premultipliedAlpha: false });

  if (!gl) {
    console.warn('WebGL unavailable; 3D engine disabled.');
    return { supported: false };
  }

  const VS_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute float aEdgeFactor;

    uniform mat4 uProj;
    uniform mat4 uModelView;
    uniform mat3 uNormalMat;
    uniform float uDepthScale;
    uniform float uWaveAmp;
    uniform float uTime;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec3 vLocalPos;
    varying float vEdge;

    void main() {
      vec3 pos = aPos;
      pos.z *= uDepthScale;

      vec3 norm = aNormal;
      // Smoothly scale normal Z inversely when depth changes
      norm.z /= max(0.25, uDepthScale);
      norm = normalize(norm);

      // Optional Blender-style 3D Wave Warp Modifier
      if (uWaveAmp > 0.001) {
        float phase = pos.x * 3.4 - uTime * 3.2;
        float dz = sin(phase) * uWaveAmp;
        float dy = cos(phase * 0.8) * uWaveAmp * 0.35;
        float slope = cos(phase) * 3.4 * uWaveAmp;
        pos.z += dz;
        pos.y += dy;
        norm = normalize(vec3(norm.x - slope * 0.45, norm.y, norm.z));
      }

      vec4 mvPos = uModelView * vec4(pos, 1.0);
      vWorldPos = mvPos.xyz;
      vNormal = normalize(uNormalMat * norm);
      vLocalPos = pos;
      vEdge = aEdgeFactor;

      gl_Position = uProj * mvPos;
    }
  `;

  const FS_SRC = `
    precision highp float;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec3 vLocalPos;
    varying float vEdge;

    uniform int uMatId;
    uniform vec3 uPrimary;
    uniform vec3 uSecondary;
    uniform vec3 uLogoCol;
    uniform float uTime;
    uniform float uLightSweep;
    uniform float uBass;

    // Hash / procedural micro-detail
    vec3 hsl2rgb(vec3 c) {
      vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
      return c.z + c.y * (rgb - 0.5) * (1.0 - abs(2.0 * c.z - 1.0));
    }

    // Cinema 4D / Octane Procedural 3-Softbox Dark Studio HDRI Environment
    vec3 sampleStudioHDRI(vec3 R, vec3 tintA, vec3 tintB, float colorBounce) {
      // Gently rotate studio reflection dome for dynamic light sweep
      float ca = cos(uLightSweep), sa = sin(uLightSweep);
      vec3 r = normalize(vec3(R.x * ca - R.z * sa, R.y, R.x * sa + R.z * ca));

      vec3 env = vec3(0.025, 0.028, 0.038);

      // 1. Classic metallic horizon studio reflection band
      float horizon = exp(-pow((r.y - 0.06) * 5.2, 2.0));
      env += vec3(0.88, 0.92, 0.98) * horizon * 0.95;

      // 2. Overhead C4D rectangular softbox key panel
      float topBox = smoothstep(0.38, 0.72, r.y) *
                     (1.0 - smoothstep(0.45, 0.78, abs(r.x))) *
                     (1.0 - smoothstep(0.45, 0.78, abs(r.z)));
      env += vec3(1.45, 1.47, 1.52) * topBox;

      // 3. Left & Right vertical rim softbox strips
      float leftStrip  = smoothstep(0.52, 0.85, -r.x) * (1.0 - smoothstep(0.55, 0.92, abs(r.y)));
      float rightStrip = smoothstep(0.52, 0.85,  r.x) * (1.0 - smoothstep(0.55, 0.92, abs(r.y)));
      vec3 leftCol  = mix(vec3(1.1), tintA * 1.5, colorBounce);
      vec3 rightCol = mix(vec3(1.0), tintB * 1.5, colorBounce);
      env += leftCol * leftStrip * 0.95;
      env += rightCol * rightStrip * 0.95;

      // 4. Lower bounce fill
      float floorBounce = smoothstep(-0.25, -0.85, r.y);
      env += mix(vec3(0.07, 0.08, 0.11), tintA * 0.35, colorBounce) * floorBounce;

      return env;
    }

    float ggxSpec(vec3 N, vec3 V, vec3 L, float rough) {
      vec3 H = normalize(V + L);
      float NdotH = max(0.0, dot(N, H));
      float a = rough * rough;
      float a2 = a * a;
      float denom = (NdotH * NdotH * (a2 - 1.0) + 1.0);
      return a2 / max(0.0001, 3.14159 * denom * denom);
    }

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(-vWorldPos);

      // Material IDs:
      // 0: Chrome, 1: 24K Gold, 2: Brushed Steel, 3: Obsidian Neon,
      // 4: Rose Gold, 5: Cyber Glass, 6: Iridescent Holo, 7: Liquid Mercury,
      // 8: Matte Clay, 9: Neon Emissive, 10: Wireframe 3D, 11: Carbon Gold

      // Anisotropic brushed metal / carbon micro-normal perturbation
      if (uMatId == 2) {
        float brush = sin(vLocalPos.y * 210.0) * 0.055 + sin(vLocalPos.y * 530.0) * 0.025;
        N = normalize(N + vec3(0.0, brush, 0.0));
      } else if (uMatId == 11) {
        float cx = sin((vLocalPos.x + vLocalPos.y) * 140.0);
        float cy = sin((vLocalPos.x - vLocalPos.y) * 140.0);
        N = normalize(N + vec3(cx * 0.06, cy * 0.06, 0.0));
      }

      float NdotV = clamp(dot(N, V), 0.0, 1.0);
      vec3 R = reflect(-V, N);

      // 3-Point Studio Direct Lights (in View Space)
      vec3 L1 = normalize(vec3(-0.55, 0.72, 0.75)); // Key softbox
      vec3 L2 = normalize(vec3(0.75, 0.25, 0.45));  // Fill / rim
      vec3 L3 = normalize(vec3(0.0, -0.85, 0.35));  // Club stage uplight

      float diff1 = max(0.0, dot(N, L1));
      float diff2 = max(0.0, dot(N, L2));
      float diff3 = max(0.0, dot(N, L3));

      vec3 col = vec3(0.0);
      float outAlpha = 1.0;

      if (uMatId == 0) {
        // 0: Mirror Liquid Chrome
        vec3 F0 = vec3(0.92, 0.94, 0.97);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);
        vec3 env = sampleStudioHDRI(R, uPrimary, uSecondary, 0.18);
        float spec = ggxSpec(N, V, L1, 0.09) * 0.55 + ggxSpec(N, V, L2, 0.14) * 0.35;
        col = env * F + vec3(1.0) * spec + uPrimary * pow(1.0 - NdotV, 4.0) * (0.18 + uBass * 0.25);
      }
      else if (uMatId == 1) {
        // 1: 24K Polished Gold
        vec3 F0 = vec3(1.00, 0.77, 0.31);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);
        vec3 env = sampleStudioHDRI(R, vec3(1.0, 0.8, 0.3), vec3(1.0, 0.55, 0.1), 0.25);
        float spec = ggxSpec(N, V, L1, 0.11) * 0.6 + ggxSpec(N, V, L2, 0.16) * 0.3;
        col = env * F + F0 * (diff1 * 0.18 + 0.05) + vec3(1.0, 0.93, 0.72) * spec;
      }
      else if (uMatId == 2) {
        // 2: Brushed Titanium Steel
        vec3 F0 = vec3(0.68, 0.72, 0.78);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);
        vec3 env = sampleStudioHDRI(R, uPrimary, uSecondary, 0.22);
        float spec = ggxSpec(N, V, L1, 0.24) * 0.75 + ggxSpec(N, V, L2, 0.28) * 0.4;
        col = env * F * 0.78 + F0 * (diff1 * 0.28 + diff2 * 0.15) + vec3(1.0) * spec;
      }
      else if (uMatId == 3) {
        // 3: Obsidian Gloss Monolith + Electric Neon Rim (Afterlife / Techno style)
        vec3 base = vec3(0.018, 0.02, 0.028);
        vec3 env = sampleStudioHDRI(R, uPrimary, uSecondary, 0.85);
        float fresnel = pow(1.0 - NdotV, 3.2);
        float spec = ggxSpec(N, V, L1, 0.08) * 0.8;
        vec3 rimGlow = mix(uPrimary, uSecondary, 0.5 + 0.5 * N.x) * (fresnel * 1.9 + vEdge * (0.75 + uBass * 0.65));
        col = base + env * (0.12 + fresnel * 0.65) + vec3(1.0) * spec + rimGlow;
      }
      else if (uMatId == 4) {
        // 4: Champagne Rose Gold
        vec3 F0 = vec3(0.96, 0.66, 0.58);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);
        vec3 env = sampleStudioHDRI(R, vec3(1.0, 0.65, 0.6), vec3(0.95, 0.8, 0.7), 0.2);
        float spec = ggxSpec(N, V, L1, 0.12) * 0.55 + ggxSpec(N, V, L2, 0.18) * 0.3;
        col = env * F + F0 * (diff1 * 0.16 + 0.05) + vec3(1.0, 0.9, 0.88) * spec;
      }
      else if (uMatId == 5) {
        // 5: Cyber Crystal Glass (Refractive Acrylic)
        vec3 env = sampleStudioHDRI(R, uPrimary, uSecondary, 0.9);
        float fresnel = pow(1.0 - NdotV, 2.6);
        float spec = ggxSpec(N, V, L1, 0.06) * 1.1 + ggxSpec(N, V, L2, 0.1) * 0.5;
        vec3 coreTint = mix(uPrimary, uSecondary, 0.5 + 0.5 * vLocalPos.x) * 0.32;
        col = coreTint + env * (0.35 + fresnel * 0.85) + vec3(1.0) * spec + uPrimary * vEdge * 0.7;
        outAlpha = clamp(0.72 + fresnel * 0.28 + vEdge * 0.25, 0.72, 1.0);
      }
      else if (uMatId == 6) {
        // 6: Iridescent Pearl / Oil-Slick Holographic
        float filmHue = fract(NdotV * 0.85 + (R.x + R.y) * 0.22 + uTime * 0.06);
        vec3 irid = hsl2rgb(vec3(filmHue, 0.88, 0.64));
        vec3 env = sampleStudioHDRI(R, irid, uPrimary, 0.55);
        float spec = ggxSpec(N, V, L1, 0.10) * 0.65;
        col = env * mix(irid, vec3(1.0), 0.28) + irid * (0.18 + pow(1.0 - NdotV, 3.0) * 0.7) + vec3(1.0) * spec;
      }
      else if (uMatId == 7) {
        // 7: Liquid Mercury (Dark Chrome + Strong Club Laser Reflections)
        vec3 F0 = vec3(0.78, 0.80, 0.85);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 4.0);
        vec3 env = sampleStudioHDRI(R, uPrimary, uSecondary, 0.95);
        float spec = ggxSpec(N, V, L1, 0.08) * 0.7;
        col = env * F * 0.95 + (uPrimary * diff2 + uSecondary * diff3) * (0.35 + uBass * 0.45) + vec3(1.0) * spec;
      }
      else if (uMatId == 8) {
        // 8: Blender Studio Matte Clay + Rim Light
        vec3 albedo = uLogoCol * 0.88;
        float fresnel = pow(1.0 - NdotV, 3.5);
        float spec = ggxSpec(N, V, L1, 0.42) * 0.22;
        col = albedo * (0.16 + diff1 * 0.68 + diff2 * 0.24) + uPrimary * (fresnel * 0.85 + diff3 * 0.25) + vec3(1.0) * spec;
      }
      else if (uMatId == 9) {
        // 9: Neon LED Emissive Core + Glowing Sidewalls
        float sideMask = 1.0 - abs(N.z);
        vec3 faceGlow = mix(uLogoCol, vec3(1.0), 0.35);
        vec3 sideGlow = mix(uPrimary, uSecondary, 0.5 + 0.5 * sin(vLocalPos.x * 2.5));
        float spec = ggxSpec(N, V, L1, 0.14) * 0.45;
        col = mix(faceGlow, sideGlow * (1.2 + uBass * 0.5), smoothstep(0.25, 0.85, sideMask)) + vec3(1.0) * spec;
      }
      else if (uMatId == 10) {
        // 10: Hologram 3D CAD Wireframe
        float gx = abs(fract(vLocalPos.x * 16.0) - 0.5);
        float gy = abs(fract(vLocalPos.y * 16.0) - 0.5);
        float gz = abs(fract(vLocalPos.z * 22.0) - 0.5);
        float wire = 1.0 - smoothstep(0.02, 0.065, min(min(gx, gy), gz));
        float rim = pow(1.0 - NdotV, 2.4);
        float scan = 0.75 + 0.25 * sin(vLocalPos.y * 45.0 - uTime * 6.0);
        vec3 holoCol = mix(uPrimary, uSecondary, smoothstep(-0.8, 0.8, vLocalPos.x));
        col = holoCol * (wire * 1.15 + vEdge * 1.35 + rim * 0.85) * scan;
        outAlpha = clamp(0.22 + wire * 0.78 + vEdge * 0.8 + rim * 0.55, 0.22, 1.0);
      }
      else {
        // 11: Carbon Fiber Weave + 24K Gold Bevel Rim
        float weave = 0.5 + 0.5 * sin((vLocalPos.x + vLocalPos.y) * 140.0) * sin((vLocalPos.x - vLocalPos.y) * 140.0);
        vec3 carbonBase = mix(vec3(0.04, 0.045, 0.055), vec3(0.14, 0.15, 0.18), weave);
        vec3 env = sampleStudioHDRI(R, vec3(1.0, 0.78, 0.3), uPrimary, 0.35);
        float spec = ggxSpec(N, V, L1, 0.20) * 0.55;
        vec3 goldRim = vec3(1.0, 0.78, 0.32) * (vEdge * 1.35 + pow(1.0 - NdotV, 3.5) * 0.9);
        col = carbonBase * (0.3 + diff1 * 0.7) + env * 0.24 + vec3(1.0) * spec + goldRim;
      }

      // Subtle ACES-style filmic highlight rolloff + gamma polish so highlights never clip harshly
      col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
      col = pow(clamp(col, 0.0, 1.0), vec3(0.92));

      gl_FragColor = vec4(col, outAlpha);
    }
  `;

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('WebGL3D shader error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  const vs = compileShader(gl.VERTEX_SHADER, VS_SRC);
  const fs = compileShader(gl.FRAGMENT_SHADER, FS_SRC);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);

  const locs = {
    aPos:        gl.getAttribLocation(prog, 'aPos'),
    aNormal:     gl.getAttribLocation(prog, 'aNormal'),
    aEdgeFactor: gl.getAttribLocation(prog, 'aEdgeFactor'),
    uProj:       gl.getUniformLocation(prog, 'uProj'),
    uModelView:  gl.getUniformLocation(prog, 'uModelView'),
    uNormalMat:  gl.getUniformLocation(prog, 'uNormalMat'),
    uDepthScale: gl.getUniformLocation(prog, 'uDepthScale'),
    uWaveAmp:    gl.getUniformLocation(prog, 'uWaveAmp'),
    uTime:       gl.getUniformLocation(prog, 'uTime'),
    uMatId:      gl.getUniformLocation(prog, 'uMatId'),
    uPrimary:    gl.getUniformLocation(prog, 'uPrimary'),
    uSecondary:  gl.getUniformLocation(prog, 'uSecondary'),
    uLogoCol:    gl.getUniformLocation(prog, 'uLogoCol'),
    uLightSweep: gl.getUniformLocation(prog, 'uLightSweep'),
    uBass:       gl.getUniformLocation(prog, 'uBass'),
  };

  let vbo = null;
  let vertexCount = 0;
  let meshAspect = 0.5;
  let meshReady = false;

  // ==================== EXACT 2D EUCLIDEAN SDF (FELZENSZWALB 1D PARABOLA) ====================

  function edt1d(f, d, v, z, n) {
    v[0] = 0;
    z[0] = -1e20;
    z[1] = +1e20;
    let k = 0;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = +1e20;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      const dx = q - v[k];
      d[q] = dx * dx + f[v[k]];
    }
  }

  function compute2dEdt(grid, w, h) {
    const maxN = Math.max(w, h);
    const f = new Float32Array(maxN);
    const d = new Float32Array(maxN);
    const v = new Int32Array(maxN);
    const z = new Float32Array(maxN + 1);

    // Transform columns
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
      edt1d(f, d, v, z, h);
      for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
    }
    // Transform rows
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) f[x] = grid[rowOff + x];
      edt1d(f, d, v, z, w);
      for (let x = 0; x < w; x++) grid[rowOff + x] = Math.sqrt(d[x]);
    }
  }

  // ==================== WATERTIGHT ROUNDED-BEVEL 3D MESH BUILDER ====================

  function buildMeshFromAlphaCanvas(maskCanvas) {
    if (!maskCanvas || !maskCanvas.width || !maskCanvas.height) return;

    const maxGridW = 330;
    const rawW = maskCanvas.width;
    const rawH = maskCanvas.height;
    const scale = Math.min(1, maxGridW / Math.max(rawW, rawH));
    const innerW = Math.max(24, Math.round(rawW * scale));
    const innerH = Math.max(16, Math.round(rawH * scale));
    const pad = 10;
    const gw = innerW + pad * 2;
    const gh = innerH + pad * 2;

    meshAspect = rawH / rawW;

    const tmp = document.createElement('canvas');
    tmp.width = gw;
    tmp.height = gh;
    const tctx = tmp.getContext('2d');
    tctx.clearRect(0, 0, gw, gh);
    tctx.drawImage(maskCanvas, 0, 0, rawW, rawH, pad, pad, innerW, innerH);
    const imgData = tctx.getImageData(0, 0, gw, gh).data;

    const INF = 1e10;
    const outside = new Float32Array(gw * gh);
    const inside  = new Float32Array(gw * gh);

    for (let i = 0; i < gw * gh; i++) {
      const a = imgData[i * 4 + 3] / 255;
      if (a >= 0.5) {
        outside[i] = 0;
        inside[i]  = INF;
      } else {
        outside[i] = INF;
        inside[i]  = 0;
      }
    }

    compute2dEdt(outside, gw, gh);
    compute2dEdt(inside,  gw, gh);

    const rawSdf = new Float32Array(gw * gh);
    for (let i = 0; i < gw * gh; i++) {
      const a = imgData[i * 4 + 3] / 255;
      rawSdf[i] = (inside[i] - outside[i]) + (a - 0.5) * 0.85;
    }

    // Separable 3x3 Gaussian smooth on SDF for silky curved letter edges
    const tempSdf = new Float32Array(gw * gh);
    const sdf = new Float32Array(gw * gh);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const xm = Math.max(0, x - 1), xp = Math.min(gw - 1, x + 1);
        tempSdf[y * gw + x] = (rawSdf[y * gw + xm] + 2 * rawSdf[y * gw + x] + rawSdf[y * gw + xp]) * 0.25;
      }
    }
    for (let y = 0; y < gh; y++) {
      const ym = Math.max(0, y - 1), yp = Math.min(gh - 1, y + 1);
      for (let x = 0; x < gw; x++) {
        sdf[y * gw + x] = (tempSdf[ym * gw + x] + 2 * tempSdf[y * gw + x] + tempSdf[yp * gw + x]) * 0.25;
      }
    }

    // Coordinate mapping: innerW maps to [-1, +1] in X, innerH maps to [-meshAspect, +meshAspect] in Y
    const worldScale = 2.0 / innerW;
    function toWorldX(gx) { return (gx - pad - innerW * 0.5) * worldScale; }
    function toWorldY(gy) { return (innerH * 0.5 - (gy - pad)) * worldScale; }

    function sampleSdf(gx, gy) {
      const x0 = Math.max(0, Math.min(gw - 1, Math.floor(gx)));
      const y0 = Math.max(0, Math.min(gh - 1, Math.floor(gy)));
      const x1 = Math.min(gw - 1, x0 + 1);
      const y1 = Math.min(gh - 1, y0 + 1);
      const fx = gx - x0, fy = gy - y0;
      const v00 = sdf[y0 * gw + x0], v10 = sdf[y0 * gw + x1];
      const v01 = sdf[y1 * gw + x0], v11 = sdf[y1 * gw + x1];
      return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
    }

    // Outward 2D normal in world space (points toward decreasing SDF; note worldY is inverted vs gy!)
    function sampleOutwardNormal2D(gx, gy) {
      const eps = 0.75;
      const dsdx = sampleSdf(gx + eps, gy) - sampleSdf(gx - eps, gy);
      const dsdy = sampleSdf(gx, gy + eps) - sampleSdf(gx, gy - eps);
      // World +X is +gx, World +Y is -gy. Outward is -grad(sdf):
      let nx = -dsdx;
      let ny = +dsdy;
      const len = Math.hypot(nx, ny) || 1;
      return [nx / len, ny / len];
    }

    // ==================== VECTOR-SMOOTHED CONTOUR + 6-RING C4D FILLET BEVEL MESH ====================
    // Share exact edge-crossing vertices across cells so Taubin vector smoothing moves both the
    // flat mirror cap and the 3D rounded bevel/sidewall together (100% watertight, zero grid ripples!).

    const hEdgeId = new Int32Array(gw * gh).fill(-1); // horizontal edge (gx, gy) -> (gx+1, gy)
    const vEdgeId = new Int32Array(gw * gh).fill(-1); // vertical edge   (gx, gy) -> (gx, gy+1)
    const bVertX = []; // world X of boundary crossing vertices
    const bVertY = []; // world Y of boundary crossing vertices

    function getHEdgeVert(gx, gy) {
      const idx = gy * gw + gx;
      if (hEdgeId[idx] !== -1) return hEdgeId[idx];
      const sA = sdf[gy * gw + gx];
      const sB = sdf[gy * gw + (gx + 1)];
      const t = sA / (sA - sB);
      const id = bVertX.length;
      bVertX.push(toWorldX(gx + t));
      bVertY.push(toWorldY(gy));
      hEdgeId[idx] = id;
      return id;
    }

    function getVEdgeVert(gx, gy) {
      const idx = gy * gw + gx;
      if (vEdgeId[idx] !== -1) return vEdgeId[idx];
      const sA = sdf[gy * gw + gx];
      const sB = sdf[(gy + 1) * gw + gx];
      const t = sA / (sA - sB);
      const id = bVertX.length;
      bVertX.push(toWorldX(gx));
      bVertY.push(toWorldY(gy + t));
      vEdgeId[idx] = id;
      return id;
    }

    const capPolys = [];     // each item: array of { isBoundary: bool, id?: int, wx?: float, wy?: float }
    const contourSegs = [];  // oriented boundary segments [id0, id1] (CCW around interior in world XY)

    for (let gy = 0; gy < gh - 1; gy++) {
      for (let gx = 0; gx < gw - 1; gx++) {
        const s0 = sdf[gy * gw + gx];
        const s1 = sdf[gy * gw + (gx + 1)];
        const s2 = sdf[(gy + 1) * gw + (gx + 1)];
        const s3 = sdf[(gy + 1) * gw + gx];

        if (s0 < 0 && s1 < 0 && s2 < 0 && s3 < 0) continue;

        const cPos = [
          [toWorldX(gx),     toWorldY(gy),     s0],
          [toWorldX(gx + 1), toWorldY(gy),     s1],
          [toWorldX(gx + 1), toWorldY(gy + 1), s2],
          [toWorldX(gx),     toWorldY(gy + 1), s3],
        ];
        const edgeGetters = [
          () => getHEdgeVert(gx, gy),
          () => getVEdgeVert(gx + 1, gy),
          () => getHEdgeVert(gx, gy + 1),
          () => getVEdgeVert(gx, gy),
        ];

        const poly = [];
        const crossEvents = []; // { id, enteringInterior }

        for (let i = 0; i < 4; i++) {
          const cur = cPos[i];
          const nxt = cPos[(i + 1) % 4];
          if (cur[2] >= 0) {
            poly.push({ isBoundary: false, wx: cur[0], wy: cur[1] });
          }
          if ((cur[2] >= 0) !== (nxt[2] >= 0)) {
            const id = edgeGetters[i]();
            poly.push({ isBoundary: true, id });
            crossEvents.push({ id, exitInterior: cur[2] >= 0 });
          }
        }

        if (poly.length >= 3) capPolys.push(poly);

        // Orient segment so interior is on the left in world space (note: cPos0->1->2->3 is CW in world XY,
        // so exiting interior -> entering interior along CW cell perimeter puts interior on left of enter->exit!)
        if (crossEvents.length === 2) {
          const a = crossEvents[0], b = crossEvents[1];
          // Check against SDF outward normal to guarantee 100% consistent CCW orientation
          const idA = a.id, idB = b.id;
          const mx = ((bVertX[idA] + bVertX[idB]) * 0.5) / worldScale + innerW * 0.5 + pad;
          const my = innerH * 0.5 - ((bVertY[idA] + bVertY[idB]) * 0.5) / worldScale + pad;
          const [onx, ony] = sampleOutwardNormal2D(mx, my);
          const dx = bVertX[idB] - bVertX[idA], dy = bVertY[idB] - bVertY[idA];
          // Outward right-hand normal of (A -> B) is (dy, -dx)
          if (dy * onx - dx * ony >= 0) contourSegs.push([idA, idB]);
          else contourSegs.push([idB, idA]);
        } else if (crossEvents.length === 4) {
          for (let k = 0; k < 4; k += 2) {
            const idA = crossEvents[k].id, idB = crossEvents[k + 1].id;
            const mx = ((bVertX[idA] + bVertX[idB]) * 0.5) / worldScale + innerW * 0.5 + pad;
            const my = innerH * 0.5 - ((bVertY[idA] + bVertY[idB]) * 0.5) / worldScale + pad;
            const [onx, ony] = sampleOutwardNormal2D(mx, my);
            const dx = bVertX[idB] - bVertX[idA], dy = bVertY[idB] - bVertY[idA];
            if (dy * onx - dx * ony >= 0) contourSegs.push([idA, idB]);
            else contourSegs.push([idB, idA]);
          }
        }
      }
    }

    // Build adjacency along closed contour loops (prev[id], next[id]) for Taubin vector smoothing
    const nB = bVertX.length;
    const nextV = new Int32Array(nB).fill(-1);
    const prevV = new Int32Array(nB).fill(-1);
    for (const [u, v] of contourSegs) {
      nextV[u] = v;
      prevV[v] = u;
    }

    // Detect sharp architectural corners (using wider 3-step chord angle) so letter corners stay razor-sharp
    // while slanted straight lines (like I, T, Z, H) smooth into mirror-flat glass!
    const isCorner = new Uint8Array(nB);
    for (let i = 0; i < nB; i++) {
      let p = i, q = i;
      for (let s = 0; s < 3; s++) {
        if (prevV[p] !== -1) p = prevV[p];
        if (nextV[q] !== -1) q = nextV[q];
      }
      if (p !== i && q !== i) {
        const v1x = bVertX[i] - bVertX[p], v1y = bVertY[i] - bVertY[p];
        const v2x = bVertX[q] - bVertX[i], v2y = bVertY[q] - bVertY[i];
        const l1 = Math.hypot(v1x, v1y) || 1, l2 = Math.hypot(v2x, v2y) || 1;
        const cosAng = (v1x * v2x + v1y * v2y) / (l1 * l2);
        if (cosAng < 0.72) isCorner[i] = 1; // > ~44 deg turn = crisp corner
      }
    }

    // 10 iterations of Taubin (lambda / mu) non-shrinking vector smoothing on non-corner contour vertices
    const tmpX = new Float32Array(nB);
    const tmpY = new Float32Array(nB);
    const weights = [0.48, -0.50];
    for (let iter = 0; iter < 10; iter++) {
      for (const w of weights) {
        for (let i = 0; i < nB; i++) {
          const p = prevV[i], n = nextV[i];
          if (p !== -1 && n !== -1 && !isCorner[i]) {
            const avgX = 0.5 * (bVertX[p] + bVertX[n]);
            const avgY = 0.5 * (bVertY[p] + bVertY[n]);
            tmpX[i] = bVertX[i] + w * (avgX - bVertX[i]);
            tmpY[i] = bVertY[i] + w * (avgY - bVertY[i]);
          } else {
            tmpX[i] = bVertX[i];
            tmpY[i] = bVertY[i];
          }
        }
        for (let i = 0; i < nB; i++) {
          bVertX[i] = tmpX[i];
          bVertY[i] = tmpY[i];
        }
      }
    }

    // Compute smooth per-vertex miter/outward normals (and per-segment flat normals at sharp corners!)
    const vNormX = new Float32Array(nB);
    const vNormY = new Float32Array(nB);
    for (let i = 0; i < nB; i++) {
      const p = prevV[i] !== -1 ? prevV[i] : i;
      const n = nextV[i] !== -1 ? nextV[i] : i;
      const tx = bVertX[n] - bVertX[p];
      const ty = bVertY[n] - bVertY[p];
      const len = Math.hypot(tx, ty) || 1;
      vNormX[i] =  ty / len;
      vNormY[i] = -tx / len;
    }

    const totalHalfDepth = 0.135;
    const bevelR = 0.022; // crisp Cinema 4D chamfered/rounded fillet radius
    const straightHalf = totalHalfDepth - bevelR;

    const verts = [];
    function pushVert(x, y, z, nx, ny, nz, edge) {
      verts.push(x, y, z, nx, ny, nz, edge);
    }

    // 1. Emit Pure Mirror-Flat Front & Back Caps (Normal = (0, 0, ±1) — zero ripples!)
    for (const poly of capPolys) {
      const pts = poly.map(v => v.isBoundary ? [bVertX[v.id], bVertY[v.id], 0.55] : [v.wx, v.wy, 0.0]);
      for (let i = 1; i < pts.length - 1; i++) {
        const a = pts[0], b = pts[i], c = pts[i + 1];
        // Front cap (+totalHalfDepth)
        pushVert(a[0], a[1],  totalHalfDepth, 0, 0,  1, a[2]);
        pushVert(c[0], c[1],  totalHalfDepth, 0, 0,  1, c[2]);
        pushVert(b[0], b[1],  totalHalfDepth, 0, 0,  1, b[2]);
        // Back cap (-totalHalfDepth)
        pushVert(a[0], a[1], -totalHalfDepth, 0, 0, -1, a[2]);
        pushVert(b[0], b[1], -totalHalfDepth, 0, 0, -1, b[2]);
        pushVert(c[0], c[1], -totalHalfDepth, 0, 0, -1, c[2]);
      }
    }

    // 2. Build Profile Rings: Front 5-step Fillet Bevel -> 3-ring Sidewall -> Back 5-step Fillet Bevel
    // Profile parameter: (outsetFactor 0..1, zPos, normalXYWeight, normalZWeight, edgeHighlight)
    const profile = [];
    const bevelSteps = 5;
    // Front bevel: phi from 0 (at flat cap rim z=+totalHalfDepth) to PI/2 (at sidewall z=+straightHalf)
    for (let s = 0; s <= bevelSteps; s++) {
      const phi = (s / bevelSteps) * (Math.PI * 0.5);
      const sinP = Math.sin(phi), cosP = Math.cos(phi);
      const edge = Math.sin((s / bevelSteps) * Math.PI) * 1.0 + 0.25;
      profile.push([sinP, straightHalf + bevelR * cosP, sinP, cosP, edge]);
    }
    // Middle sidewall rings (for smooth 3D Wave Warp bending)
    profile.push([1.0,  straightHalf * 0.33, 1.0, 0.0, 0.12]);
    profile.push([1.0, -straightHalf * 0.33, 1.0, 0.0, 0.12]);
    // Back bevel: phi from PI/2 (at sidewall z=-straightHalf) to PI (at back cap rim z=-totalHalfDepth)
    for (let s = 0; s <= bevelSteps; s++) {
      const phi = (Math.PI * 0.5) + (s / bevelSteps) * (Math.PI * 0.5);
      const sinP = Math.sin(phi), cosP = Math.cos(phi);
      const edge = Math.sin((s / bevelSteps) * Math.PI) * 1.0 + 0.25;
      profile.push([sinP, -straightHalf + bevelR * cosP, sinP, cosP, edge]);
    }

    for (const [u, v] of contourSegs) {
      const ax = bVertX[u], ay = bVertY[u];
      const bx = bVertX[v], by = bVertY[v];

      // At sharp corners, use crisp segment normal for facet precision; on curves/lines use smooth vertex normal!
      const segDx = bx - ax, segDy = by - ay;
      const segLen = Math.hypot(segDx, segDy) || 1;
      const fnx =  segDy / segLen;
      const fny = -segDx / segLen;

      const n0x = isCorner[u] ? fnx : vNormX[u];
      const n0y = isCorner[u] ? fny : vNormY[u];
      const n1x = isCorner[v] ? fnx : vNormX[v];
      const n1y = isCorner[v] ? fny : vNormY[v];

      // Miter extrusion offset at corners so bevel outset stays uniform width
      const dot0 = Math.max(0.55, vNormX[u] * fnx + vNormY[u] * fny);
      const dot1 = Math.max(0.55, vNormX[v] * fnx + vNormY[v] * fny);
      const off0x = vNormX[u] * (bevelR / dot0), off0y = vNormY[u] * (bevelR / dot0);
      const off1x = vNormX[v] * (bevelR / dot1), off1y = vNormY[v] * (bevelR / dot1);

      for (let r = 0; r < profile.length - 1; r++) {
        const [outA, zA, nxyA, nzA, eA] = profile[r];
        const [outB, zB, nxyB, nzB, eB] = profile[r + 1];

        const p00x = ax + off0x * outA, p00y = ay + off0y * outA;
        const p10x = bx + off1x * outA, p10y = by + off1y * outA;
        const p01x = ax + off0x * outB, p01y = ay + off0y * outB;
        const p11x = bx + off1x * outB, p11y = by + off1y * outB;

        // Ring r goes from front (+Z) toward back (-Z); outward normal points right of (u -> v)
        pushVert(p00x, p00y, zA, n0x * nxyA, n0y * nxyA, nzA, eA);
        pushVert(p01x, p01y, zB, n0x * nxyB, n0y * nxyB, nzB, eB);
        pushVert(p11x, p11y, zB, n1x * nxyB, n1y * nxyB, nzB, eB);

        pushVert(p00x, p00y, zA, n0x * nxyA, n0y * nxyA, nzA, eA);
        pushVert(p11x, p11y, zB, n1x * nxyB, n1y * nxyB, nzB, eB);
        pushVert(p10x, p10y, zA, n1x * nxyA, n1y * nxyA, nzA, eA);
      }
    }

    const data = new Float32Array(verts);
    vertexCount = data.length / 7;

    if (!vbo) vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    meshReady = vertexCount > 0;
  }

  // ==================== 4x4 MATRIX HELPERS ====================

  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, (2 * far * near) * nf, 0,
    ]);
  }

  function buildModelViewAndNormal(tx, ty, tz, pitch, yaw, roll, uniformScale) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cy = Math.cos(yaw),   sy = Math.sin(yaw);
    const cr = Math.cos(roll),  sr = Math.sin(roll);

    // Combined R = Rz(roll) * Ry(yaw) * Rx(pitch)
    const r00 = cr * cy;
    const r01 = cr * sy * sp - sr * cp;
    const r02 = cr * sy * cp + sr * sp;

    const r10 = sr * cy;
    const r11 = sr * sy * sp + cr * cp;
    const r12 = sr * sy * cp - cr * sp;

    const r20 = -sy;
    const r21 = cy * sp;
    const r22 = cy * cp;

    const s = uniformScale;
    // Column-major 4x4
    const mv = new Float32Array([
      r00 * s, r10 * s, r20 * s, 0,
      r01 * s, r11 * s, r21 * s, 0,
      r02 * s, r12 * s, r22 * s, 0,
      tx,      ty,      tz,      1,
    ]);

    // Pure rotation 3x3 normal matrix (column-major)
    const nm = new Float32Array([
      r00, r10, r20,
      r01, r11, r21,
      r02, r12, r22,
    ]);

    return { mv, nm };
  }

  const MAT_MAP = {
    chrome:   0,
    gold:     1,
    steel:    2,
    obsidian: 3,
    rosegold: 4,
    glass:    5,
    holo:     6,
    mercury:  7,
    clay:     8,
    neon:     9,
    wire:     10,
    carbon:   11,
  };

  function renderToCanvas(outW, outH, opts) {
    if (!meshReady) return null;

    const rw = Math.max(64, Math.round(outW));
    const rh = Math.max(64, Math.round(outH));
    if (glCanvas.width !== rw || glCanvas.height !== rh) {
      glCanvas.width = rw;
      glCanvas.height = rh;
    }

    gl.viewport(0, 0, rw, rh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    const matId = MAT_MAP[opts.material] ?? 0;
    if (matId === 5 || matId === 10) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      gl.disable(gl.BLEND);
    }

    gl.useProgram(prog);

    const fov = 34 * (Math.PI / 180);
    const aspect = rw / rh;
    const camZ = 3.8;
    const proj = mat4Perspective(fov, aspect, 0.15, 25.0);

    // Match visual scale on stage
    const visibleHAtCam = 2 * camZ * Math.tan(fov / 2);
    const visibleWAtCam = visibleHAtCam * aspect;
    const desiredLogoWorldW = (opts.drawWidthPx / rw) * visibleWAtCam;
    const uniformScale = (desiredLogoWorldW / 2.0) * (opts.zDollyScale || 1.0);

    const offsetWorldX = ((opts.offsetX || 0) / rw) * visibleWAtCam;
    const offsetWorldY = -((opts.offsetY || 0) / rh) * visibleHAtCam;

    const { mv, nm } = buildModelViewAndNormal(
      offsetWorldX,
      offsetWorldY,
      -camZ,
      opts.pitch || 0,
      opts.yaw || 0,
      opts.roll || 0,
      uniformScale
    );

    gl.uniformMatrix4fv(locs.uProj, false, proj);
    gl.uniformMatrix4fv(locs.uModelView, false, mv);
    gl.uniformMatrix3fv(locs.uNormalMat, false, nm);

    gl.uniform1f(locs.uDepthScale, opts.depthScale || 1.0);
    gl.uniform1f(locs.uWaveAmp, opts.waveAmp || 0.0);
    gl.uniform1f(locs.uTime, opts.time || 0.0);
    gl.uniform1i(locs.uMatId, matId);
    gl.uniform3fv(locs.uPrimary, opts.primaryRgbNorm);
    gl.uniform3fv(locs.uSecondary, opts.secondaryRgbNorm);
    gl.uniform3fv(locs.uLogoCol, opts.logoRgbNorm);
    gl.uniform1f(locs.uLightSweep, opts.lightSweep || 0.0);
    gl.uniform1f(locs.uBass, opts.bass || 0.0);

    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const stride = 7 * 4;
    gl.enableVertexAttribArray(locs.aPos);
    gl.vertexAttribPointer(locs.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(locs.aNormal);
    gl.vertexAttribPointer(locs.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(locs.aEdgeFactor);
    gl.vertexAttribPointer(locs.aEdgeFactor, 1, gl.FLOAT, false, stride, 6 * 4);

    gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
    return glCanvas;
  }

  return {
    supported: true,
    buildMeshFromAlphaCanvas,
    renderToCanvas,
  };
})();
