(() => {
  'use strict';

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function hexToRgbNorm(hex) {
    const [r, g, b] = hexToRgb(hex);
    return new Float32Array([r / 255, g / 255, b / 255]);
  }

  // 14 Curated Club Palettes
  const THEMES = {
    cyber:   { name: 'Cyber',   primary: '#00f0ff', secondary: '#ff007a', tintBg: '#04060c' },
    techno:  { name: 'Techno',  primary: '#ff1e3c', secondary: '#ff6b00', tintBg: '#090305' },
    gold:    { name: 'Gold',    primary: '#ffd166', secondary: '#ff7b00', tintBg: '#080603' },
    mono:    { name: 'Mono',    primary: '#ffffff', secondary: '#8a99ad', tintBg: '#060608' },
    acid:    { name: 'Acid',    primary: '#b8ff00', secondary: '#9d4edd', tintBg: '#05030a' },
    ice:     { name: 'Ice',     primary: '#38bdf8', secondary: '#2563eb', tintBg: '#030712' },
    emerald: { name: 'Emerald', primary: '#10b981', secondary: '#a7f3d0', tintBg: '#020a07' },
    sunset:  { name: 'Sunset',  primary: '#f43f5e', secondary: '#a855f7', tintBg: '#09030c' },
    uv:      { name: 'UV',      primary: '#7c3aed', secondary: '#00d4ff', tintBg: '#05020e' },
    lava:    { name: 'Lava',    primary: '#ff2a00', secondary: '#ffe600', tintBg: '#0a0300' },
    vapor:   { name: 'Vapor',   primary: '#ff71ce', secondary: '#01cdfe', tintBg: '#07040c' },
    hacker:  { name: 'Matrix',  primary: '#00ff41', secondary: '#008f11', tintBg: '#010802' },
    royal:   { name: 'Royal',   primary: '#c084fc', secondary: '#fbbf24', tintBg: '#07040b' },
    toxic:   { name: 'Toxic',   primary: '#facc15', secondary: '#22c55e', tintBg: '#050702' },
  };

  // 15 Scenes
  const MODES = [
    'logo', 'tunnel', 'grid', 'reactor', 'lasers',
    'glitch', 'chrome', 'warp', 'kaleido', 'ledwall',
    'matrix', 'vortex', 'equalizer', 'inferno', 'sacred'
  ];
  const MODE_LABELS = {
    logo:      'LOGO ONLY (RESOLUME)',
    tunnel:    'HYPER TUNNEL',
    grid:      'CYBER GRID',
    reactor:   'BASS REACTOR',
    lasers:    'LASER MATRIX',
    glitch:    'GLITCH STROBE',
    chrome:    'LIQUID LOUNGE',
    warp:      'HYPERSPACE WARP',
    kaleido:   'ACID KALEIDO',
    ledwall:   'CLUB LED WALL',
    matrix:    'CYBER RAIN',
    vortex:    'CYBER VORTEX',
    equalizer: 'FESTIVAL EQ',
    inferno:   'PYRO INFERNO',
    sacred:    'SACRED GEO',
  };

  // App State
  const state = {
    brandName: 'ITZCH',
    showLogo: true,          // Explicit Master Logo ON / OFF Toggle (great for Lyrics mode!)
    mode: 'tunnel',
    themeKey: 'cyber',
    primaryHex: '#00f0ff',
    secondaryHex: '#ff007a',
    logoHex: '#ffffff',
    lyricHex: '#ffffff',
    bgPreset: '#000000',
    customBgHex: '#000000',
    resolution: 'auto',
    targetFps: 60,
    measuredFps: 60,
    bpm: 128,
    autoCycle: false,
    hudHidden: false,
    exportOpen: false,
    logoPanelOpen: false,
    lyricPanelOpen: false,

    // Logo Keying
    logoKeyMode: 'auto',
    logoThreshold: 24,

    // Real WebGL 3D Blender / Cinema 4D Engine State
    enable3d: false,
    mat3d: 'chrome',       // 12 PBR materials
    motion3d: 'showcase',  // 11 3D motions (defaults to smooth Hero Showcase)
    depth3d: 95,           // 15..220 (maps to depthScale 0.2..2.4)
    speed3d: 20,           // 0..100 (non-linear fine curve: 0=frozen, 1-15=ultra-slow luxury, 20=smooth showcase)
    phase3d: 0.65,         // Smooth integrated phase accumulator (never jumps when changing speed!)
    yaw3d: -0.35,
    pitch3d: 0.18,
    roll3d: 0,
    driftX3d: 0,
    driftY3d: 0,
    dolly3d: 1.0,
    waveAmp3d: 0.0,
    lightSweep3d: 0.0,
    beatFlipTarget: 0,
    manualYaw: -0.42,
    manualPitch: 0.22,
    isDragging3d: false,
    dragLastX: 0,
    dragLastY: 0,

    // 14 Logo FX
    fxPulse: true,
    fxRgb: false,
    fxGlow: true,
    fxEcho: false,
    fxLaser: false,
    fxPixel: false,
    fxMirror: false,
    fxSpin2d: false,
    fxTilt: false,
    fxShake: false,
    fxStrobe: false,
    fxOutline: false,
    fxFloat: false,
    fxGlitch: false,
    logoScalePct: 46,

    // Lyric Visuals & Timing State
    lyricsEnabled: true,
    lyricPos: 'bottom',
    lyricDir: 'bottom-up',
    lyricStyle: 'italic',
    lyricLogoMode: 'both',
    lyricSize: 62,
    lyricCues: [],
    activeCueIdx: -1,
    nextStampIdx: 0,
    activeLyricText: '',
    lyricTriggerTime: 0,

    // Audio / Beat
    micActive: false,
    songLoaded: false,
    songPlaying: false,
    dropEnergy: 0,
    beatPhase: 0,
    beatCount: 0,
    lastBeatTime: performance.now(),
    bass: 0,
    mid: 0,
    high: 0,
    spectrum: new Uint8Array(64),
    time: 0,
  };

  function getActiveColors() {
    let bgHex = '#000000';
    if (state.bgPreset === 'theme') {
      bgHex = THEMES[state.themeKey]?.tintBg || '#050508';
    } else if (state.bgPreset === 'custom') {
      bgHex = state.customBgHex;
    } else {
      bgHex = state.bgPreset;
    }
    return {
      primary: state.primaryHex,
      secondary: state.secondaryHex,
      logo: state.logoHex,
      lyric: state.lyricHex,
      bg: bgHex,
      rgb: hexToRgb(state.primaryHex),
      rgb2: hexToRgb(state.secondaryHex),
      primaryNorm: hexToRgbNorm(state.primaryHex),
      secondaryNorm: hexToRgbNorm(state.secondaryHex),
      logoNorm: hexToRgbNorm(state.logoHex),
    };
  }

  // Logo Assets
  const logoAssets = {
    ready: false,
    rawImage: null,
    keepOriginalColors: false,
    originalCropped: null,
    alphaMask: null,
    outlineMask: null,
    fill: null,
    outlineFill: null,
    tint1: null,
    tint2: null,
    width: 0,
    height: 0,
  };

  // Offscreen Pixel Mosaic & RGB Split helper buffers
  const pixelBuffer = document.createElement('canvas');
  const pixelCtx = pixelBuffer.getContext('2d');

  // Audio Engine
  let audioCtx = null;
  let analyser = null;
  let micStream = null;
  let micSource = null;
  let freqData = null;

  const songAudio = new Audio();
  songAudio.crossOrigin = 'anonymous';
  let songSourceNode = null;
  let recordAudioDest = null;

  const tapTimes = [];

  // Recorder
  let mediaRecorder = null;
  let recordedChunks = [];
  let autoStopTimer = null;
  let progressInterval = null;

  // Scene Buffers
  const stars = Array.from({ length: 180 }, () => ({
    x: (Math.random() - 0.5) * 2,
    y: (Math.random() - 0.5) * 2,
    z: Math.random(),
    pz: Math.random(),
  }));

  const tunnelRings = Array.from({ length: 24 }, (_, i) => ({
    z: i / 24,
    rot: i * 0.12,
  }));

  const matrixCols = Array.from({ length: 56 }, () => ({
    y: Math.random(),
    speed: 0.25 + Math.random() * 0.65,
    len: 6 + Math.floor(Math.random() * 14),
  }));

  const embers = Array.from({ length: 130 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.15,
    vy: 0.2 + Math.random() * 0.55,
    size: 1.5 + Math.random() * 4.5,
  }));

  const vortexParticles = Array.from({ length: 150 }, (_, i) => ({
    angle: (i / 150) * Math.PI * 12,
    radius: 0.08 + (i / 150) * 0.92,
    speed: 0.6 + Math.random() * 0.8,
  }));

  // Resolution & Sizing
  let width = 0;
  let height = 0;
  let dpr = 1;

  function applyResolution() {
    if (state.resolution === 'auto') {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100vw';
      canvas.style.height = '100vh';
      canvas.style.aspectRatio = 'auto';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else {
      const [rw, rh] = state.resolution.split('x').map(Number);
      dpr = 1;
      width = rw;
      height = rh;
      canvas.width = rw;
      canvas.height = rh;
      canvas.style.width = 'auto';
      canvas.style.height = 'auto';
      canvas.style.maxWidth = '100vw';
      canvas.style.maxHeight = '100vh';
      canvas.style.aspectRatio = `${rw} / ${rh}`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    updateResFpsReadout();
  }

  function updateResFpsReadout() {
    const resLabel = state.resolution === 'auto'
      ? 'AUTO'
      : state.resolution.replace('1920x1080', '1080P')
                        .replace('1280x720', '720P')
                        .replace('2560x1440', '2K')
                        .replace('3840x2160', '4K')
                        .replace('1080x1920', '9:16');
    document.getElementById('res-fps-readout').textContent = `${resLabel} • ${state.targetFps} FPS`;
  }

  window.addEventListener('resize', () => {
    if (state.resolution === 'auto') applyResolution();
  });
  applyResolution();

  // ==================== SMART LOGO LOADER & WEBGL 3D MESH BUILDER ====================

  function loadLogoFromUrl(url, brandLabel = 'ITZCH') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      logoAssets.rawImage = img;
      state.brandName = brandLabel.toUpperCase();
      document.getElementById('brand-readout').textContent = state.brandName;
      processRawLogo();
    };
    img.src = url;
  }

  function handleLogoFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'CUSTOM DJ';
    const reader = new FileReader();
    reader.onload = (e) => {
      loadLogoFromUrl(e.target.result, cleanName.slice(0, 18));
    };
    reader.readAsDataURL(file);
  }

  function processRawLogo() {
    const img = logoAssets.rawImage;
    if (!img) return;

    const maxDim = 1500;
    let pw = img.naturalWidth || img.width || 800;
    let ph = img.naturalHeight || img.height || 600;
    if (pw > maxDim || ph > maxDim) {
      const scale = maxDim / Math.max(pw, ph);
      pw = Math.round(pw * scale);
      ph = Math.round(ph * scale);
    }

    const tmp = document.createElement('canvas');
    tmp.width = pw;
    tmp.height = ph;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(img, 0, 0, pw, ph);

    const imgData = tctx.getImageData(0, 0, pw, ph);
    const d = imgData.data;

    let effectiveMode = state.logoKeyMode;
    if (effectiveMode === 'auto') {
      const corners = [
        0,
        (pw - 1) * 4,
        (ph - 1) * pw * 4,
        ((ph - 1) * pw + (pw - 1)) * 4,
      ];
      let avgAlpha = 0, avgLum = 0;
      for (const idx of corners) {
        avgAlpha += d[idx + 3];
        avgLum += (d[idx] + d[idx + 1] + d[idx + 2]) / 3;
      }
      avgAlpha /= 4;
      avgLum /= 4;

      if (avgAlpha < 120) effectiveMode = 'alpha_silhouette';
      else if (avgLum > 215) effectiveMode = 'white';
      else effectiveMode = 'black';
    }

    logoAssets.keepOriginalColors = (effectiveMode === 'original');

    const origTmp = document.createElement('canvas');
    origTmp.width = pw;
    origTmp.height = ph;
    origTmp.getContext('2d').drawImage(tmp, 0, 0);

    const thresh = state.logoThreshold;
    let minX = pw, minY = ph, maxX = 0, maxY = 0;

    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        const i = (y * pw + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
        const lum = (r + g + b) / 3;

        let outAlpha = a;
        if (effectiveMode === 'black') {
          const keyed = lum < thresh ? 0 : Math.min(255, Math.floor(((lum - thresh) / Math.max(20, 225 - thresh)) * 255));
          outAlpha = Math.min(a, keyed);
        } else if (effectiveMode === 'white') {
          const inv = 255 - lum;
          const keyed = inv < thresh ? 0 : Math.min(255, Math.floor(((inv - thresh) / Math.max(20, 225 - thresh)) * 255));
          outAlpha = Math.min(a, keyed);
        }

        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        d[i + 3] = outAlpha;

        if (outAlpha > 12) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      minX = 0; minY = 0; maxX = pw - 1; maxY = ph - 1;
    }

    tctx.putImageData(imgData, 0, 0);

    const pad = 12;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(pw - 1, maxX + pad);
    maxY = Math.min(ph - 1, maxY + pad);

    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = cw;
    maskCanvas.height = ch;
    maskCanvas.getContext('2d').drawImage(tmp, minX, minY, cw, ch, 0, 0, cw, ch);

    const origCropped = document.createElement('canvas');
    origCropped.width = cw;
    origCropped.height = ch;
    origCropped.getContext('2d').drawImage(origTmp, minX, minY, cw, ch, 0, 0, cw, ch);

    // 2D Neon Edge Outline mask
    const outlineCanvas = document.createElement('canvas');
    outlineCanvas.width = cw;
    outlineCanvas.height = ch;
    const outCtx = outlineCanvas.getContext('2d');
    const strokePx = Math.max(2, Math.round(Math.min(cw, ch) * 0.014));
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      outCtx.drawImage(maskCanvas, Math.cos(ang) * strokePx, Math.sin(ang) * strokePx);
    }
    outCtx.globalCompositeOperation = 'destination-out';
    outCtx.drawImage(maskCanvas, 0, 0);

    logoAssets.alphaMask = maskCanvas;
    logoAssets.outlineMask = outlineCanvas;
    logoAssets.originalCropped = origCropped;
    logoAssets.width = cw;
    logoAssets.height = ch;

    rebuildLogoTints();

    // Build Real WebGL Beveled 3D Mesh from SDF!
    if (window.WebGL3DLogo && window.WebGL3DLogo.supported) {
      window.WebGL3DLogo.buildMeshFromAlphaCanvas(maskCanvas);
    }

    logoAssets.ready = true;
  }

  function makeTintedCanvas(source, color) {
    const c = document.createElement('canvas');
    c.width = source.width;
    c.height = source.height;
    const cctx = c.getContext('2d');
    cctx.drawImage(source, 0, 0);
    cctx.globalCompositeOperation = 'source-in';
    cctx.fillStyle = color;
    cctx.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function rebuildLogoTints() {
    if (!logoAssets.alphaMask) return;
    logoAssets.fill = logoAssets.keepOriginalColors
      ? logoAssets.originalCropped
      : makeTintedCanvas(logoAssets.alphaMask, state.logoHex);
    logoAssets.outlineFill = makeTintedCanvas(logoAssets.outlineMask, state.primaryHex);
    logoAssets.tint1 = makeTintedCanvas(logoAssets.alphaMask, state.primaryHex);
    logoAssets.tint2 = makeTintedCanvas(logoAssets.alphaMask, state.secondaryHex);
  }

  // Load default ITZCH logo on startup
  loadLogoFromUrl('assets/itzch-logo.png', 'ITZCH');

  // ==================== AUDIO ENGINE (SONG PLAYER + LIVE MIC) ====================

  function ensureAudioContext() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      recordAudioDest = audioCtx.createMediaStreamDestination();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  function handleAudioFile(file) {
    if (!file) return;
    ensureAudioContext();
    if (state.micActive) toggleMic();

    const url = URL.createObjectURL(file);
    songAudio.src = url;
    songAudio.load();

    if (!songSourceNode) {
      songSourceNode = audioCtx.createMediaElementSource(songAudio);
      songSourceNode.connect(analyser);
      songSourceNode.connect(audioCtx.destination);
      songSourceNode.connect(recordAudioDest);
    }

    state.songLoaded = true;
    state.songPlaying = false;
    document.getElementById('audio-play-btn').disabled = false;
    document.getElementById('dock-play-audio-btn').disabled = false;
    document.getElementById('audio-restart-btn').disabled = false;
    document.getElementById('audio-seek-slider').disabled = false;
    document.getElementById('audio-track-name').textContent = `🎵 Loaded: ${file.name}`;
    updatePlayButtons();
  }

  async function toggleSongPlay() {
    if (!state.songLoaded) return;
    ensureAudioContext();
    if (songAudio.paused) {
      await songAudio.play();
      state.songPlaying = true;
    } else {
      songAudio.pause();
      state.songPlaying = false;
    }
    updatePlayButtons();
  }

  function updatePlayButtons() {
    const label = state.songPlaying ? '⏸ Pause' : '▶ Play';
    document.getElementById('audio-play-btn').textContent = label;
    document.getElementById('dock-play-audio-btn').textContent = label;
    document.getElementById('audio-play-btn').classList.toggle('active', state.songPlaying);
    document.getElementById('dock-play-audio-btn').classList.toggle('active', state.songPlaying);
  }

  songAudio.addEventListener('ended', () => {
    state.songPlaying = false;
    updatePlayButtons();
  });

  function formatTimeSec(sec) {
    if (!isFinite(sec) || sec < 0) return '00:00.0';
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1).padStart(4, '0');
    return `${String(m).padStart(2, '0')}:${s}`;
  }

  async function toggleMic() {
    const micBtn = document.getElementById('mic-btn');
    if (state.micActive) {
      if (micStream) {
        micStream.getTracks().forEach(t => t.stop());
        micStream = null;
      }
      if (micSource) {
        try { micSource.disconnect(); } catch (_) {}
        micSource = null;
      }
      state.micActive = false;
      micBtn.classList.remove('active');
      micBtn.textContent = '🎤 Mic Off';
      return;
    }

    try {
      ensureAudioContext();
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micSource = audioCtx.createMediaStreamSource(micStream);
      micSource.connect(analyser);
      state.micActive = true;
      micBtn.classList.add('active');
      micBtn.textContent = '🎤 Mic Live';
    } catch (err) {
      alert('Could not access microphone/line-in. Continuing with BPM / Song sync.');
    }
  }

  function updateAudioAndBeat(now, dt) {
    const beatMs = 60000 / state.bpm;
    const elapsed = now - state.lastBeatTime;
    if (elapsed >= beatMs) {
      state.lastBeatTime = now - (elapsed % beatMs);
      state.beatCount++;
      onBeat();
    }
    state.beatPhase = (now - state.lastBeatTime) / beatMs;

    const dot = document.getElementById('beat-dot');
    const dotScale = 1 + Math.max(0, 1 - state.beatPhase * 3.5) * 0.65;
    dot.style.transform = `scale(${dotScale.toFixed(2)})`;

    if (state.songLoaded) {
      const cur = songAudio.currentTime || 0;
      const dur = songAudio.duration || 0;
      document.getElementById('audio-time-readout').textContent = `${formatTimeSec(cur)} / ${formatTimeSec(dur)}`;
      if (dur > 0 && document.activeElement !== document.getElementById('audio-seek-slider')) {
        document.getElementById('audio-seek-slider').value = ((cur / dur) * 100).toFixed(2);
      }
      if (state.songPlaying && state.lyricCues.length > 0) {
        syncLyricsToAudioTime(cur);
      }
    }

    const useLiveFft = (state.micActive || state.songPlaying) && analyser && freqData;
    if (useLiveFft) {
      analyser.getByteFrequencyData(freqData);
      let b = 0, m = 0, h = 0;
      for (let i = 0; i < 10; i++) b += freqData[i];
      for (let i = 10; i < 36; i++) m += freqData[i];
      for (let i = 36; i < 90; i++) h += freqData[i];

      state.bass += (b / (10 * 255) - state.bass) * Math.min(1, dt * 18);
      state.mid  += (m / (26 * 255) - state.mid)  * Math.min(1, dt * 14);
      state.high += (h / (54 * 255) - state.high) * Math.min(1, dt * 16);

      for (let i = 0; i < 64; i++) state.spectrum[i] = freqData[i];
    } else {
      const kick = Math.pow(Math.max(0, 1 - state.beatPhase * 2.4), 2.2);
      const offbeat = Math.pow(Math.max(0, 1 - Math.abs(state.beatPhase - 0.5) * 4), 2);
      const groove = 0.28 + 0.18 * Math.sin(state.time * 2.2);

      state.bass = Math.min(1, kick * 0.9 + state.dropEnergy * 0.6);
      state.mid = Math.min(1, groove + kick * 0.35);
      state.high = Math.min(1, offbeat * 0.65 + 0.15 * Math.sin(state.time * 9));

      for (let i = 0; i < 64; i++) {
        const f = i / 64;
        const val = (1 - f * 0.6) * state.bass * 210 +
          Math.sin(i * 0.45 + state.time * 7) * 35 * state.mid +
          offbeat * 45 * f;
        state.spectrum[i] = Math.max(0, Math.min(255, val));
      }
    }

    state.dropEnergy = Math.max(0, state.dropEnergy - dt * 2.2);
  }

  function onBeat() {
    if (state.enable3d && state.motion3d === 'beatflip' && state.beatCount % 2 === 0) {
      state.beatFlipTarget += Math.PI;
    }
    if (state.autoCycle && state.beatCount % 32 === 0) {
      const bgModes = MODES.filter(m => m !== 'logo');
      const cur = bgModes.indexOf(state.mode);
      setMode(bgModes[(cur + 1) % bgModes.length]);
    }
  }

  function triggerDrop() {
    state.dropEnergy = 1.0;
    state.lastBeatTime = performance.now();
    state.beatPhase = 0;
    if (state.enable3d && state.motion3d === 'beatflip') {
      state.beatFlipTarget += Math.PI;
    }
  }

  // ==================== LYRIC TIMING & KINETIC VISUAL ENGINE ====================

  function parseLyricsFromTextarea() {
    const raw = document.getElementById('lyric-raw-input').value;
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    state.lyricCues = lines.map((line, i) => {
      const prev = state.lyricCues[i];
      if (prev && prev.text === line) return prev;
      const match = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
      if (match) {
        return {
          time: Number(match[1]) * 60 + Number(match[2]),
          endTime: null,
          text: match[3],
        };
      }
      return { time: null, endTime: null, text: line };
    });
    state.nextStampIdx = 0;
    renderCueList();
  }

  function renderCueList() {
    const list = document.getElementById('lyric-cue-list');
    list.innerHTML = '';
    state.lyricCues.forEach((cue, idx) => {
      const row = document.createElement('div');
      row.className = 'cue-item' + (idx === state.activeCueIdx ? ' active' : '');
      const tStr = cue.time !== null ? formatTimeSec(cue.time) : '--:--.-';
      row.innerHTML = `<span class="cue-time">${tStr}</span><span class="cue-text">${escapeHtml(cue.text)}</span>`;
      row.title = 'Click to trigger this lyric line live (or jump if timed)';
      row.addEventListener('click', () => {
        triggerCueIndex(idx, false);
        if (state.songLoaded && cue.time !== null) {
          songAudio.currentTime = cue.time;
        }
      });
      list.appendChild(row);
    });
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function triggerCueIndex(idx, stampAudioTime = false) {
    if (state.lyricCues.length === 0) parseLyricsFromTextarea();
    if (idx < 0 || idx >= state.lyricCues.length) return;

    if (stampAudioTime && state.songLoaded) {
      const nowSec = songAudio.currentTime || 0;
      if (state.activeCueIdx >= 0 && state.lyricCues[state.activeCueIdx]) {
        state.lyricCues[state.activeCueIdx].endTime = nowSec;
      }
      state.lyricCues[idx].time = nowSec;
      state.lyricCues[idx].endTime = null;
    }

    state.activeCueIdx = idx;
    state.nextStampIdx = idx + 1;
    state.activeLyricText = state.lyricCues[idx].text;
    state.lyricTriggerTime = state.time;
    renderCueList();

    const list = document.getElementById('lyric-cue-list');
    const activeEl = list.children[idx];
    if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
  }

  function stampOrTriggerNextLyric() {
    if (state.lyricCues.length === 0) {
      parseLyricsFromTextarea();
      if (state.lyricCues.length === 0) {
        document.getElementById('lyric-raw-input').value =
          'FEEL THE BASS\n' + state.brandName + ' IN THE CLUB\nHANDS IN THE AIR\nDROP IT NOW';
        parseLyricsFromTextarea();
      }
    }
    const idx = state.nextStampIdx < state.lyricCues.length ? state.nextStampIdx : 0;
    triggerCueIndex(idx, state.songLoaded && state.songPlaying);
  }

  function triggerPrevLyric() {
    if (state.lyricCues.length === 0) parseLyricsFromTextarea();
    if (state.lyricCues.length === 0) return;
    const prev = state.activeCueIdx > 0 ? state.activeCueIdx - 1 : state.lyricCues.length - 1;
    triggerCueIndex(prev, false);
  }

  function clearActiveLyric() {
    if (state.songLoaded && state.songPlaying && state.activeCueIdx >= 0) {
      const cue = state.lyricCues[state.activeCueIdx];
      if (cue && cue.time !== null) cue.endTime = songAudio.currentTime;
    }
    state.activeCueIdx = -1;
    state.activeLyricText = '';
    renderCueList();
  }

  function syncLyricsToAudioTime(curSec) {
    let matchedIdx = -1;
    for (let i = 0; i < state.lyricCues.length; i++) {
      const c = state.lyricCues[i];
      if (c.time !== null && curSec >= c.time) {
        if (c.endTime !== null && curSec >= c.endTime) continue;
        matchedIdx = i;
      }
    }
    if (matchedIdx !== state.activeCueIdx && state.lyricCues.some(c => c.time !== null)) {
      state.activeCueIdx = matchedIdx;
      state.activeLyricText = matchedIdx >= 0 ? state.lyricCues[matchedIdx].text : '';
      state.lyricTriggerTime = state.time;
      renderCueList();
    }
  }

  function drawLyricsOnContext(targetCtx, stageW, stageH, colors) {
    if (!state.lyricsEnabled || !state.activeLyricText) return;

    const text = state.activeLyricText;
    const age = Math.max(0, state.time - state.lyricTriggerTime);
    const intro = Math.min(1, age / 0.36);
    const ease = 1 - Math.pow(1 - intro, 3);

    const fontPx = Math.round(state.lyricSize * (stageW / 1280));
    let fontFamily = '"Inter", -apple-system, BlinkMacSystemFont, sans-serif';
    let fontStyle = '900';
    if (state.lyricStyle === 'italic') fontStyle = 'italic 900';
    else if (state.lyricStyle === 'mono') {
      fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
      fontStyle = '800';
    }

    // If Logo is completely turned OFF and Lyric position is 'bottom', let user still place at bottom OR center!
    let tx = stageW * 0.5;
    let ty = stageH * 0.83;
    if (state.lyricPos === 'top') ty = stageH * 0.16;
    else if (state.lyricPos === 'center' || state.lyricPos === 'behind') ty = stageH * 0.50;
    else if (state.lyricPos === 'left') { tx = stageW * 0.25; ty = stageH * 0.50; }
    else if (state.lyricPos === 'right') { tx = stageW * 0.75; ty = stageH * 0.50; }

    let ox = 0, oy = 0, rot = 0;
    let scale = 1 + state.bass * 0.08 + state.dropEnergy * 0.14;
    let alpha = Math.min(1, intro * 1.6);
    let displayStr = text;

    const slideDistY = stageH * 0.14;
    const slideDistX = stageW * 0.28;

    switch (state.lyricDir) {
      case 'bottom-up':        oy = (1 - ease) * slideDistY; break;
      case 'top-down':         oy = -(1 - ease) * slideDistY; break;
      case 'left-right':       ox = -(1 - ease) * slideDistX; break;
      case 'right-left':       ox = (1 - ease) * slideDistX; break;
      case 'upside-down-flip': rot = Math.PI * (1 - ease); scale *= (0.75 + 0.25 * ease); break;
      case 'upside-down-stay': rot = Math.PI; oy = -(1 - ease) * (slideDistY * 0.6); break;
      case 'vertical-lr':      oy = -(1 - ease) * (slideDistY * 0.6); break;
      case 'zoom-punch':       scale *= (2.2 - 1.2 * ease); break;
      case 'glitch-type': {
        const glyphs = '▓▒░/#@%&*+=';
        const revealCount = Math.floor(ease * text.length);
        let out = '';
        for (let i = 0; i < text.length; i++) {
          if (text[i] === ' ') out += ' ';
          else if (i < revealCount || intro >= 1) out += text[i];
          else out += glyphs[Math.floor(Math.random() * glyphs.length)];
        }
        displayStr = out;
        break;
      }
    }

    targetCtx.save();
    targetCtx.translate(tx + ox, ty + oy);
    targetCtx.rotate(rot);
    targetCtx.scale(scale, scale);
    targetCtx.globalAlpha = alpha;
    targetCtx.font = `${fontStyle} ${fontPx}px ${fontFamily}`;
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';

    if (state.lyricDir === 'vertical-lr') {
      const chars = displayStr.replace(/\s+/g, ' ').split('');
      const stepY = fontPx * 0.96;
      const startY = -((chars.length - 1) * stepY) / 2;
      targetCtx.shadowColor = colors.primary;
      targetCtx.shadowBlur = 18 + state.bass * 20;
      chars.forEach((ch, idx) => {
        const cy = startY + idx * stepY;
        if (state.lyricStyle === 'outline') {
          targetCtx.strokeStyle = colors.lyric;
          targetCtx.lineWidth = Math.max(2, fontPx * 0.045);
          targetCtx.strokeText(ch, 0, cy);
        } else {
          targetCtx.fillStyle = colors.lyric;
          targetCtx.fillText(ch, 0, cy);
        }
      });
      targetCtx.restore();
      return;
    }

    if (state.bass > 0.42 || state.dropEnergy > 0.1) {
      const split = (state.bass * 5 + state.dropEnergy * 11) * (stageW / 1280);
      targetCtx.save();
      targetCtx.globalCompositeOperation = 'screen';
      targetCtx.globalAlpha = alpha * 0.65;
      targetCtx.fillStyle = colors.primary;
      targetCtx.fillText(displayStr, -split, 0);
      targetCtx.fillStyle = colors.secondary;
      targetCtx.fillText(displayStr, split, 0);
      targetCtx.restore();
    }

    targetCtx.shadowColor = colors.primary;
    targetCtx.shadowBlur = (16 + state.bass * 24) * (stageW / 1280);

    if (state.lyricStyle === 'outline') {
      targetCtx.strokeStyle = colors.lyric;
      targetCtx.lineWidth = Math.max(2, fontPx * 0.048);
      targetCtx.strokeText(displayStr, 0, 0);
    } else {
      targetCtx.fillStyle = colors.lyric;
      targetCtx.fillText(displayStr, 0, 0);
    }

    targetCtx.restore();
  }

  // ==================== 14 CLUB BACKGROUND SCENES ====================

  function drawTunnel(colors, dtScale) {
    const cx = width / 2, cy = height / 2;
    const speed = (0.45 + state.bass * 1.15 + state.dropEnergy * 1.5) * dtScale;
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.65);
    grad.addColorStop(0, `rgba(${colors.rgb[0]}, ${colors.rgb[1]}, ${colors.rgb[2]}, ${0.15 + state.bass * 0.16})`);
    grad.addColorStop(0.55, `rgba(${colors.rgb2[0]}, ${colors.rgb2[1]}, ${colors.rgb2[2]}, 0.05)`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const sides = 6;
    const maxR = Math.hypot(width, height) * 0.72;
    for (let i = 0; i < tunnelRings.length; i++) {
      const ring = tunnelRings[i];
      ring.z -= speed * 0.014;
      if (ring.z <= 0.01) { ring.z = 1.0; ring.rot += 0.25; }
      const p = Math.pow(1 - ring.z, 2.2);
      const r = 24 + p * maxR;
      const alpha = Math.min(1, p * 1.4) * (0.35 + state.bass * 0.65);
      const rot = ring.rot + state.time * 0.25 + state.mid * 0.3;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const c = i % 2 === 0 ? colors.rgb : colors.rgb2;
      ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.2 + p * (2.5 + state.bass * 3);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawGrid(colors, dtScale) {
    const cx = width / 2;
    const horizon = height * 0.52;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, 'rgba(0,0,0,0)');
    sky.addColorStop(1, `rgba(${colors.rgb2[0]}, ${colors.rgb2[1]}, ${colors.rgb2[2]}, ${0.2 + state.bass * 0.18})`);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizon);

    for (const s of stars) {
      s.z -= (0.004 + state.bass * 0.008) * dtScale;
      if (s.z <= 0.01) s.z = 1;
      const sx = cx + (s.x / s.z) * (width * 0.45);
      const sy = horizon * 0.7 + (s.y / s.z) * (horizon * 0.5);
      if (sx >= 0 && sx <= width && sy >= 0 && sy <= horizon) {
        const size = (1 - s.z) * 2.5;
        ctx.fillStyle = `rgba(255,255,255,${(1 - s.z) * 0.8})`;
        ctx.fillRect(sx, sy, size, size);
      }
    }

    const barCount = 48, barW = width / barCount;
    for (let i = 0; i < barCount; i++) {
      const v = state.spectrum[i] / 255;
      const bh = v * height * 0.22;
      ctx.fillStyle = `rgba(${colors.rgb[0]}, ${colors.rgb[1]}, ${colors.rgb[2]}, ${0.25 + v * 0.55})`;
      ctx.fillRect(i * barW + 2, horizon - bh, barW - 4, bh);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizon, width, height - horizon);
    ctx.clip();
    ctx.strokeStyle = `rgba(${colors.rgb[0]}, ${colors.rgb[1]}, ${colors.rgb[2]}, ${0.42 + state.bass * 0.45})`;
    ctx.lineWidth = 1.5;
    for (let i = -18; i <= 18; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 24, horizon);
      ctx.lineTo(cx + i * 260, height);
      ctx.stroke();
    }
    const scroll = (state.time * (1.4 + state.bass * 1.2)) % 1;
    for (let i = 0; i < 14; i++) {
      const t = (i + scroll) / 14;
      const y = horizon + Math.pow(t, 2.2) * (height - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawReactor(colors) {
    const cx = width / 2, cy = height / 2;
    const baseR = Math.min(width, height) * (0.24 + state.bass * 0.05);
    for (let r = 0; r < 3; r++) {
      const phase = (state.beatPhase + r * 0.33) % 1;
      const radius = baseR * 0.7 + phase * Math.min(width, height) * 0.45;
      const alpha = (1 - phase) * (0.35 + state.bass * 0.4);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${colors.rgb2[0]}, ${colors.rgb2[1]}, ${colors.rgb2[2]}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2 + (1 - phase) * 4;
      ctx.stroke();
    }
    const bars = 64;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.time * 0.2);
    for (let i = 0; i < bars; i++) {
      const angle = (i / bars) * Math.PI * 2;
      const val = state.spectrum[i % 48] / 255;
      const len = 14 + val * Math.min(width, height) * 0.22;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * baseR, Math.sin(angle) * baseR);
      ctx.lineTo(Math.cos(angle) * (baseR + len), Math.sin(angle) * (baseR + len));
      ctx.strokeStyle = i % 2 === 0 ? colors.primary : colors.secondary;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLasers(colors) {
    const origins = [
      { x: width * 0.15, y: -20 },
      { x: width * 0.5, y: -20 },
      { x: width * 0.85, y: -20 },
    ];
    const haze = ctx.createRadialGradient(width / 2, height * 0.4, 20, width / 2, height * 0.5, width * 0.7);
    haze.addColorStop(0, `rgba(${colors.rgb[0]}, ${colors.rgb[1]}, ${colors.rgb[2]}, ${0.12 + state.bass * 0.18})`);
    haze.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    origins.forEach((orig, idx) => {
      const sweep = Math.sin(state.time * (1.2 + idx * 0.35) + idx) * 0.55;
      const beamCount = 7;
      for (let b = 0; b < beamCount; b++) {
        const spread = ((b - (beamCount - 1) / 2) / beamCount) * (0.9 + state.mid * 0.5);
        const angle = Math.PI / 2 + sweep + spread;
        const len = Math.hypot(width, height) * 1.2;
        const c = (idx + b) % 2 === 0 ? colors.rgb : colors.rgb2;
        const alpha = 0.24 + state.bass * 0.55;
        ctx.beginPath();
        ctx.moveTo(orig.x, orig.y);
        ctx.lineTo(orig.x + Math.cos(angle) * len, orig.y + Math.sin(angle) * len);
        ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.5 + state.high * 4;
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  function drawGlitch(colors) {
    if (state.dropEnergy > 0.65 || (state.bass > 0.86 && Math.random() > 0.65)) {
      ctx.fillStyle = `rgba(${colors.rgb[0]}, ${colors.rgb[1]}, ${colors.rgb[2]}, 0.18)`;
      ctx.fillRect(0, 0, width, height);
    }
    const sliceCount = Math.floor(8 + state.bass * 24 + state.dropEnergy * 30);
    for (let i = 0; i < sliceCount; i++) {
      const y = Math.random() * height;
      const h = 2 + Math.random() * 14;
      const w = width * (0.15 + Math.random() * 0.85);
      const x = Math.random() * (width - w);
      const c = i % 2 === 0 ? colors.rgb : colors.rgb2;
      ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.15 + Math.random() * 0.45})`;
      ctx.fillRect(x, y, w, h);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1.5);
  }

  function drawChrome(colors) {
    const cx = width / 2, cy = height / 2;
    for (let r = 0; r < 6; r++) {
      ctx.beginPath();
      const amp = 45 + r * 18 + state.bass * 65;
      const freq = 0.003 + r * 0.0008;
      const phase = state.time * (0.7 + r * 0.15) + r * 1.1;
      for (let x = 0; x <= width; x += 18) {
        const y = cy + Math.sin(x * freq + phase) * amp * Math.cos(x * 0.0015 - state.time * 0.4);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const c = r % 2 === 0 ? colors.rgb : colors.rgb2;
      ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.22 + state.mid * 0.32})`;
      ctx.lineWidth = 2.5 + r * 0.6;
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(width, height) * 0.45);
    g.addColorStop(0, `rgba(${colors.rgb[0]}, ${colors.rgb[1]}, ${colors.rgb[2]}, ${0.16 + state.bass * 0.12})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  function drawWarp(colors, dtScale) {
    const cx = width / 2, cy = height / 2;
    const speed = (0.012 + state.bass * 0.032 + state.dropEnergy * 0.05) * dtScale;
    const scale = Math.max(width, height) * 0.65;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.pz = s.z;
      s.z -= speed;
      if (s.z <= 0.02) { s.x = (Math.random() - 0.5) * 2; s.y = (Math.random() - 0.5) * 2; s.z = 1; s.pz = 1; }
      const c = i % 2 === 0 ? colors.rgb : colors.rgb2;
      const alpha = Math.min(1, (1 - s.z) * 1.2);
      ctx.beginPath();
      ctx.moveTo(cx + (s.x / s.pz) * scale, cy + (s.y / s.pz) * scale);
      ctx.lineTo(cx + (s.x / s.z) * scale, cy + (s.y / s.z) * scale);
      ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1 + (1 - s.z) * (2.5 + state.bass * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawKaleido(colors) {
    const cx = width / 2, cy = height / 2;
    const slices = 12, maxR = Math.min(width, height) * 0.55;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    for (let s = 0; s < slices; s++) {
      ctx.save();
      ctx.rotate((s / slices) * Math.PI * 2 + state.time * 0.15);
      if (s % 2 === 1) ctx.scale(1, -1);
      for (let layer = 1; layer <= 4; layer++) {
        const r = maxR * (layer / 4) * (0.75 + state.bass * 0.35);
        const wave = Math.sin(state.time * 2.2 + layer * 1.3) * 45 * (0.5 + state.mid);
        const c = (layer + s) % 2 === 0 ? colors.rgb : colors.rgb2;
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.quadraticCurveTo(r * 0.55, wave, r, Math.cos(state.time + layer) * 28);
        ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${(0.22 + state.bass * 0.4).toFixed(3)})`;
        ctx.lineWidth = 1.8 + state.high * 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawLedWall(colors) {
    const cols = 26, cell = width / cols, rows = Math.ceil(height / cell);
    const cx = cols / 2, cy = rows / 2;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const dist = Math.hypot(x - cx + 0.5, y - cy + 0.5);
        const wave = Math.sin(dist * 0.65 - state.time * 5.5) * 0.5 + 0.5;
        const eq = state.spectrum[Math.min(63, Math.floor((x / cols) * 48))] / 255;
        const energy = Math.min(1, wave * 0.55 + eq * 0.45) * (0.35 + state.bass * 0.85);
        if (energy > 0.12) {
          const c = (x + y) % 2 === 0 ? colors.rgb : colors.rgb2;
          ctx.beginPath();
          ctx.arc(x * cell + cell / 2, y * cell + cell / 2, (cell * 0.36) * Math.min(1.05, energy), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${Math.min(0.9, energy).toFixed(3)})`;
          ctx.fill();
        }
      }
    }
  }

  function drawMatrix(colors, dtScale) {
    const colCount = matrixCols.length, colW = width / colCount;
    for (let i = 0; i < colCount; i++) {
      const col = matrixCols[i];
      col.y += col.speed * (0.008 + state.bass * 0.015) * dtScale;
      if (col.y > 1.25) col.y = -0.2;
      const x = i * colW + colW * 0.2;
      const headY = col.y * height, segH = Math.max(8, height / 42);
      const c = i % 3 === 0 ? colors.rgb2 : colors.rgb;
      for (let k = 0; k < col.len; k++) {
        const sy = headY - k * (segH + 3);
        if (sy < -segH || sy > height) continue;
        const fade = 1 - k / col.len;
        ctx.fillStyle = k === 0
          ? `rgba(255, 255, 255, ${(0.75 + state.bass * 0.25).toFixed(2)})`
          : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${(fade * (0.35 + state.mid * 0.5)).toFixed(3)})`;
        ctx.fillRect(x, sy, colW * 0.6, segH);
      }
    }
  }

  function drawVortex(colors, dtScale) {
    const cx = width / 2, cy = height / 2;
    const maxR = Math.hypot(width, height) * 0.55;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < vortexParticles.length; i++) {
      const p = vortexParticles[i];
      p.radius -= (0.004 + state.bass * 0.012) * p.speed * dtScale;
      p.angle += (0.02 + state.mid * 0.04) * p.speed * dtScale;
      if (p.radius <= 0.03) p.radius = 1.0;
      const r = p.radius * maxR;
      const tailAng = p.angle - 0.18;
      const c = i % 2 === 0 ? colors.rgb : colors.rgb2;
      const alpha = Math.sin(p.radius * Math.PI) * (0.45 + state.bass * 0.5);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(tailAng) * (r * 1.04), cy + Math.sin(tailAng) * (r * 1.04));
      ctx.lineTo(cx + Math.cos(p.angle) * r, cy + Math.sin(p.angle) * r);
      ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.5 + (1 - p.radius) * 4;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEqualizer(colors) {
    const cy = height * 0.5, bars = 44, barW = (width * 0.88) / bars, startX = width * 0.06;
    ctx.save();
    for (let i = 0; i < bars; i++) {
      const mirrorIdx = i < bars / 2 ? (bars / 2 - 1 - i) : (i - bars / 2);
      const val = state.spectrum[Math.min(63, mirrorIdx * 2)] / 255;
      const h = Math.max(6, val * height * 0.38 * (0.7 + state.bass * 0.5));
      const x = startX + i * barW;
      const c = i % 2 === 0 ? colors.rgb : colors.rgb2;
      const grad = ctx.createLinearGradient(0, cy - h, 0, cy + h);
      grad.addColorStop(0, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.9)`);
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${0.4 + val * 0.5})`);
      grad.addColorStop(1, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.25)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, cy - h, barW - 4, h * 2);
    }
    ctx.restore();
  }

  function drawInferno(colors, dtScale) {
    const fireGrad = ctx.createLinearGradient(0, height, 0, height * 0.3);
    fireGrad.addColorStop(0, `rgba(${colors.rgb[0]}, ${colors.rgb[1]}, ${colors.rgb[2]}, ${0.28 + state.bass * 0.32})`);
    fireGrad.addColorStop(0.5, `rgba(${colors.rgb2[0]}, ${colors.rgb2[1]}, ${colors.rgb2[2]}, 0.08)`);
    fireGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fireGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.y -= e.vy * (0.006 + state.bass * 0.016) * dtScale;
      e.x += (e.vx + Math.sin(state.time * 3 + i) * 0.08) * 0.01 * dtScale;
      if (e.y < -0.05) { e.y = 1.05; e.x = Math.random(); }
      const c = i % 3 === 0 ? [255, 255, 255] : (i % 2 === 0 ? colors.rgb : colors.rgb2);
      ctx.beginPath();
      ctx.arc(e.x * width, e.y * height, e.size * (0.7 + state.bass * 0.7), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${(e.y * 0.85).toFixed(3)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSacred(colors) {
    const cx = width / 2, cy = height / 2;
    const baseR = Math.min(width, height) * (0.18 + state.bass * 0.08);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    const shapes = [3, 4, 3, 6, 4];
    shapes.forEach((sides, idx) => {
      const r = baseR * (0.7 + idx * 0.42) * (1 + Math.sin(state.beatPhase * Math.PI * 2) * 0.05 * state.bass);
      const dir = idx % 2 === 0 ? 1 : -1;
      ctx.save();
      ctx.rotate(state.time * 0.35 * dir + idx * 0.4);
      ctx.beginPath();
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2 - Math.PI / 2;
        if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const c = idx % 2 === 0 ? colors.rgb : colors.rgb2;
      ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${(0.38 + state.bass * 0.5).toFixed(3)})`;
      ctx.lineWidth = 2 + state.high * 3;
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  // ==================== 11 PRO 3D MOTIONS + FINE ULTRA-SLOW SPEED ENGINE ====================

  function update3dMotion(dt) {
    // Non-linear quadratic speed curve:
    // speed3d = 0   -> 0.000 rad/s (Frozen)
    // speed3d = 5   -> 0.025 rad/s (~4 minutes per full turn! Ultra-slow luxury C4D crawl)
    // speed3d = 10  -> 0.080 rad/s (~78s per turn)
    // speed3d = 20  -> 0.250 rad/s (~25s per turn, smooth showcase default)
    // speed3d = 50  -> 1.150 rad/s
    // speed3d = 100 -> 3.600 rad/s
    const norm = state.speed3d / 100;
    const rate = state.speed3d === 0 ? 0 : (0.015 + Math.pow(norm, 1.75) * 3.585);
    state.phase3d += dt * rate;
    const p = state.phase3d;

    // Gentle studio HDRI softbox shimmer so reflections feel alive even at slow/frozen angles
    state.lightSweep3d = Math.sin(state.time * (0.25 + norm * 0.9)) * 0.55;

    state.driftX3d = 0;
    state.driftY3d = 0;
    state.dolly3d = 1.0;
    state.waveAmp3d = 0.0;

    switch (state.motion3d) {
      case 'showcase':
        // Hero Showcase: dramatic C4D commercial sweep, never turns backward!
        state.yaw3d   = Math.sin(p) * 0.52;
        state.pitch3d = 0.14 + Math.cos(p * 0.72) * 0.18;
        state.roll3d  = Math.sin(p * 0.5) * 0.05;
        break;

      case 'spin360':
        // Smooth 360° horizontal turntable
        state.yaw3d   = p;
        state.pitch3d = 0.15 + Math.sin(p * 0.5) * 0.10;
        state.roll3d  = 0;
        break;

      case 'pendulum':
        // Figure-8 3D orbit sway
        state.yaw3d   = Math.sin(p) * 0.82;
        state.pitch3d = Math.sin(p * 2.0) * 0.28;
        state.roll3d  = Math.cos(p) * 0.07;
        break;

      case 'tumble':
        // Full 3-axis zero-gravity rotation
        state.yaw3d   = p;
        state.pitch3d = p * 0.62;
        state.roll3d  = Math.sin(p * 0.45) * 0.34;
        break;

      case 'flipx':
        // Vertical 360° Coin Backflip
        state.yaw3d   = Math.sin(p * 0.5) * 0.25;
        state.pitch3d = p;
        state.roll3d  = 0;
        break;

      case 'roll':
        // Pendulum Z-Roll & Depth Tilt
        state.yaw3d   = Math.cos(p) * 0.38;
        state.pitch3d = 0.18 + Math.sin(p * 0.8) * 0.14;
        state.roll3d  = Math.sin(p) * 0.42;
        break;

      case 'zerog':
        // Organic Zero-G floating drift (3D position + gentle angle)
        state.yaw3d    = Math.sin(p * 0.9) * 0.42 + Math.cos(p * 0.37) * 0.18;
        state.pitch3d  = Math.cos(p * 0.73) * 0.26;
        state.roll3d   = Math.sin(p * 0.51) * 0.11;
        state.driftX3d = Math.sin(p * 0.65) * 0.055;
        state.driftY3d = Math.cos(p * 0.82) * 0.045;
        break;

      case 'wave':
        // Blender 3D Wave Modifier rippling directly through the WebGL 3D mesh!
        state.yaw3d     = Math.sin(p * 0.7) * 0.36;
        state.pitch3d   = 0.18 + Math.cos(p * 0.5) * 0.10;
        state.roll3d    = 0;
        state.waveAmp3d = 0.085 + (state.fxPulse ? state.bass * 0.055 : 0);
        break;

      case 'dolly':
        // Camera Z-Depth Bass Dolly Zoom
        state.yaw3d   = Math.sin(p) * 0.44;
        state.pitch3d = 0.15 + Math.cos(p * 0.8) * 0.14;
        state.roll3d  = Math.sin(p * 0.5) * 0.06;
        state.dolly3d = 0.84 + 0.22 * Math.sin(p * 1.4) + state.bass * 0.22 + state.dropEnergy * 0.25;
        break;

      case 'beatflip':
        // Snaps 180° on Bass Kicks with spring damping
        state.yaw3d  += (state.beatFlipTarget - state.yaw3d) * Math.min(1, dt * (4 + norm * 14));
        state.pitch3d = 0.14 + Math.sin(state.beatPhase * Math.PI) * 0.22 * state.bass;
        state.roll3d  = 0;
        break;

      case 'manual':
        state.yaw3d   = state.manualYaw;
        state.pitch3d = state.manualPitch;
        state.roll3d  = 0;
        break;
    }
  }

  function drawLaserSweepOverlay(targetCtx, cx, cy, drawW, drawH, colors) {
    const scanPos = ((state.time * 0.85) % 1.4) - 0.2;
    if (scanPos < 0 || scanPos > 1) return;

    targetCtx.save();
    targetCtx.translate(cx, cy);
    targetCtx.globalCompositeOperation = 'lighter';
    const lx = -drawW / 2 + scanPos * drawW;
    const beamGrad = targetCtx.createLinearGradient(lx - drawW * 0.08, 0, lx + drawW * 0.08, 0);
    beamGrad.addColorStop(0, 'rgba(255,255,255,0)');
    beamGrad.addColorStop(0.5, colors.primary);
    beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
    targetCtx.fillStyle = beamGrad;
    targetCtx.fillRect(lx - drawW * 0.08, -drawH * 0.6, drawW * 0.16, drawH * 1.2);

    targetCtx.strokeStyle = '#ffffff';
    targetCtx.lineWidth = Math.max(2, drawW * 0.006);
    targetCtx.beginPath();
    targetCtx.moveTo(lx, -drawH * 0.55);
    targetCtx.lineTo(lx, drawH * 0.55);
    targetCtx.stroke();
    targetCtx.restore();
  }

  function drawLogoOnContext(targetCtx, stageW, stageH, colors, isStaticStill = false) {
    // Master Logo Visibility Toggle (can turn logo completely OFF for pure Lyrics / Background!)
    if (!state.showLogo || !logoAssets.ready) return;

    const hasActiveLyric = state.lyricsEnabled && Boolean(state.activeLyricText);
    if (hasActiveLyric && state.lyricLogoMode === 'hide') return;

    if (!isStaticStill && state.fxStrobe && (state.bass > 0.45 || state.dropEnergy > 0.2)) {
      if (Math.floor(state.time * 22) % 2 === 1) return;
    }

    const minDim = Math.min(stageW, stageH);
    const targetW = minDim * (state.logoScalePct / 100) * 1.8;
    const aspect = logoAssets.height / logoAssets.width;
    let w = targetW;
    let h = w * aspect;
    if (w > stageW * 0.86) {
      w = stageW * 0.86;
      h = w * aspect;
    }

    const bassVal = isStaticStill ? 0.45 : state.bass;
    const pulse = (!isStaticStill && state.fxPulse)
      ? (1 + bassVal * 0.10 + state.dropEnergy * 0.16)
      : 1;
    const drawW = w * pulse;
    const drawH = h * pulse;

    const floatY = (!isStaticStill && state.fxFloat) ? Math.sin(state.time * 2.0) * (stageH * 0.016) : 0;

    let shakeX = 0, shakeY = 0;
    if (!isStaticStill && state.fxShake && (state.bass > 0.4 || state.dropEnergy > 0.15)) {
      const mag = (state.bass * 12 + state.dropEnergy * 24) * (stageW / 1280);
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    const cx = stageW / 2 + shakeX + state.driftX3d * stageW;
    const cy = stageH / 2 + floatY + shakeY + state.driftY3d * stageH;

    targetCtx.save();
    const baseAlpha = (hasActiveLyric && state.lyricLogoMode === 'dim') ? 0.26 : 1.0;
    targetCtx.globalAlpha = baseAlpha;

    // Echo Zoom Rings
    if (!isStaticStill && state.fxEcho) {
      for (let e = 1; e <= 3; e++) {
        const ep = ((state.beatPhase + e * 0.28) % 1);
        const eScale = 1 + ep * (0.45 + state.bass * 0.35);
        const ew = drawW * eScale, eh = drawH * eScale;
        targetCtx.save();
        targetCtx.translate(cx, cy);
        targetCtx.globalAlpha = baseAlpha * (1 - ep) * 0.34;
        targetCtx.globalCompositeOperation = 'screen';
        targetCtx.drawImage(e % 2 === 0 ? logoAssets.tint1 : logoAssets.tint2, -ew / 2, -eh / 2, ew, eh);
        targetCtx.restore();
      }
    }

    // === REAL WEBGL 3D BEVELED MESH + PBR STUDIO SHADER ===
    if (state.enable3d && window.WebGL3DLogo && window.WebGL3DLogo.supported) {
      const yaw = isStaticStill && state.motion3d !== 'manual' ? -0.36 : state.yaw3d;
      const pitch = isStaticStill && state.motion3d !== 'manual' ? 0.20 : state.pitch3d;
      const roll = isStaticStill ? 0.0 : state.roll3d;

      const glOut = window.WebGL3DLogo.renderToCanvas(stageW, stageH, {
        material: state.mat3d,
        drawWidthPx: drawW,
        zDollyScale: isStaticStill ? 1.0 : state.dolly3d,
        offsetX: cx - stageW / 2,
        offsetY: cy - stageH / 2,
        yaw,
        pitch,
        roll,
        depthScale: (state.depth3d / 85) * (1 + (state.fxPulse && !isStaticStill ? bassVal * 0.16 : 0)),
        waveAmp: isStaticStill ? 0 : state.waveAmp3d,
        time: isStaticStill ? 1.2 : state.time,
        lightSweep: state.lightSweep3d + yaw * 0.35,
        bass: bassVal,
        primaryRgbNorm: colors.primaryNorm,
        secondaryRgbNorm: colors.secondaryNorm,
        logoRgbNorm: colors.logoNorm,
      });

      if (glOut) {
        if (state.fxMirror && !isStaticStill) {
          const spread = (stageW * 0.13) * (0.6 + state.bass * 0.6);
          targetCtx.save();
          targetCtx.globalAlpha = baseAlpha * 0.34;
          targetCtx.drawImage(glOut, -spread, 0, stageW, stageH);
          targetCtx.drawImage(glOut,  spread, 0, stageW, stageH);
          targetCtx.restore();
        }

        if (state.fxGlow) {
          const glowCol = state.mat3d === 'gold' || state.mat3d === 'carbon'
            ? '#ffb703'
            : (state.mat3d === 'rosegold' ? '#f4a28c' : (state.mat3d === 'chrome' || state.mat3d === 'steel' ? 'rgba(220,235,255,0.65)' : colors.primary));
          targetCtx.shadowColor = glowCol;
          targetCtx.shadowBlur = (14 + bassVal * 22 + state.dropEnergy * 28) * (stageW / 1280);
        }

        if (state.fxRgb && (isStaticStill || bassVal > 0.35 || state.dropEnergy > 0.1)) {
          const split = isStaticStill ? (stageW * 0.004) : (bassVal * 9 + state.dropEnergy * 16) * (stageW / 1280);
          targetCtx.save();
          targetCtx.globalAlpha = baseAlpha * 0.45;
          targetCtx.globalCompositeOperation = 'screen';
          targetCtx.drawImage(glOut, -split, 0, stageW, stageH);
          targetCtx.drawImage(glOut,  split, 0, stageW, stageH);
          targetCtx.restore();
        }

        if (state.fxPixel && !isStaticStill) {
          const pixScale = Math.max(0.06, 0.18 - state.bass * 0.08);
          const pw = Math.max(48, Math.round(stageW * pixScale));
          const ph = Math.max(48, Math.round(stageH * pixScale));
          pixelBuffer.width = pw;
          pixelBuffer.height = ph;
          pixelCtx.clearRect(0, 0, pw, ph);
          pixelCtx.drawImage(glOut, 0, 0, pw, ph);
          targetCtx.imageSmoothingEnabled = false;
          targetCtx.drawImage(pixelBuffer, 0, 0, stageW, stageH);
          targetCtx.imageSmoothingEnabled = true;
        } else if (!isStaticStill && (state.fxGlitch && state.bass > 0.48 || state.dropEnergy > 0.45)) {
          const slices = 8;
          const sh = glOut.height / slices;
          const dh = stageH / slices;
          for (let i = 0; i < slices; i++) {
            const jitter = (Math.random() - 0.5) * (22 + state.dropEnergy * 38) * (stageW / 1280);
            targetCtx.drawImage(glOut, 0, i * sh, glOut.width, sh, jitter, i * dh, stageW, dh);
          }
        } else {
          targetCtx.drawImage(glOut, 0, 0, stageW, stageH);
        }

        if (!isStaticStill && state.fxLaser) {
          drawLaserSweepOverlay(targetCtx, cx, cy, drawW, drawH, colors);
        }
      }

      targetCtx.restore();
      return;
    }

    // === 2D LOGO + 14 FX PATH ===
    if (!isStaticStill && state.fxMirror) {
      const spread = (stageW * 0.12) * (0.6 + state.bass * 0.8);
      targetCtx.save();
      targetCtx.globalAlpha = baseAlpha * 0.32;
      targetCtx.globalCompositeOperation = 'screen';
      targetCtx.drawImage(logoAssets.tint1, cx - drawW / 2 - spread, cy - drawH / 2, drawW, drawH);
      targetCtx.drawImage(logoAssets.tint2, cx - drawW / 2 + spread, cy - drawH / 2, drawW, drawH);
      targetCtx.restore();
    }

    let activeSprite = state.fxOutline ? logoAssets.outlineFill : logoAssets.fill;

    if (state.fxPixel && !isStaticStill) {
      const blocks = Math.max(20, Math.round(72 - state.bass * 40));
      const pw = blocks;
      const ph = Math.max(10, Math.round(blocks * aspect));
      pixelBuffer.width = pw;
      pixelBuffer.height = ph;
      pixelCtx.clearRect(0, 0, pw, ph);
      pixelCtx.drawImage(activeSprite, 0, 0, pw, ph);
      activeSprite = pixelBuffer;
    }

    targetCtx.translate(cx, cy);
    if (state.fxPixel) targetCtx.imageSmoothingEnabled = false;

    if (!isStaticStill && state.fxSpin2d) targetCtx.rotate(state.time * 1.1);
    if (!isStaticStill && state.fxTilt) {
      const rot = Math.sin(state.time * 1.7) * 0.07 + Math.sin(state.beatPhase * Math.PI * 2) * 0.03 * state.bass;
      const perspX = 0.82 + 0.18 * Math.cos(state.time * 1.35);
      targetCtx.rotate(rot);
      targetCtx.scale(perspX, 1);
    }

    const x = -drawW / 2, y = -drawH / 2;

    if (state.fxRgb && (isStaticStill || bassVal > 0.35 || state.dropEnergy > 0.1)) {
      const offset = isStaticStill
        ? (stageW * 0.0045)
        : (bassVal * 10 + state.dropEnergy * 18) * (stageW / 1280);
      targetCtx.globalCompositeOperation = 'screen';
      targetCtx.globalAlpha = baseAlpha * 0.75;
      targetCtx.drawImage(logoAssets.tint1, x - offset, y - offset * 0.25, drawW, drawH);
      targetCtx.drawImage(logoAssets.tint2, x + offset, y + offset * 0.25, drawW, drawH);
      targetCtx.globalAlpha = baseAlpha;
      targetCtx.globalCompositeOperation = 'source-over';
    }

    if (state.fxGlow) {
      targetCtx.shadowColor = colors.primary;
      targetCtx.shadowBlur = isStaticStill
        ? (stageW * 0.018)
        : (16 + bassVal * 28 + state.dropEnergy * 35) * (stageW / 1280);
    }

    const doGlitch = !isStaticStill && (
      (state.fxGlitch && state.bass > 0.48) ||
      (state.mode === 'glitch' && state.bass > 0.65) ||
      state.dropEnergy > 0.45
    );

    if (doGlitch) {
      const slices = 6;
      const srcW = activeSprite.width, srcH = activeSprite.height;
      const sh = srcH / slices, dh = drawH / slices;
      for (let i = 0; i < slices; i++) {
        const jitter = (Math.random() - 0.5) * (20 + state.dropEnergy * 36) * (stageW / 1280);
        targetCtx.drawImage(activeSprite, 0, i * sh, srcW, sh, x + jitter, y + i * dh, drawW, dh);
      }
    } else {
      targetCtx.drawImage(activeSprite, x, y, drawW, drawH);
    }

    targetCtx.imageSmoothingEnabled = true;

    if (!isStaticStill && state.fxLaser) {
      drawLaserSweepOverlay(targetCtx, 0, 0, drawW, drawH, colors);
    }

    targetCtx.restore();
  }

  // ==================== MAIN RENDER LOOP ====================

  let lastRenderTime = performance.now();
  let fpsFrames = 0;
  let fpsTimer = performance.now();

  function render(now) {
    requestAnimationFrame(render);

    const minInterval = 1000 / (state.targetFps + 1.5);
    if (state.targetFps < 120 && (now - lastRenderTime) < minInterval) return;

    const dt = Math.min(0.08, (now - lastRenderTime) / 1000);
    const dtScale = dt * 60;
    lastRenderTime = now;
    state.time += dt;

    fpsFrames++;
    if (now - fpsTimer >= 1000) {
      state.measuredFps = fpsFrames;
      fpsFrames = 0;
      fpsTimer = now;
    }

    updateAudioAndBeat(now, dt);
    if (state.enable3d) update3dMotion(dt);

    const colors = getActiveColors();

    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, width, height);

    if (state.mode !== 'logo') {
      switch (state.mode) {
        case 'tunnel':    drawTunnel(colors, dtScale); break;
        case 'grid':      drawGrid(colors, dtScale); break;
        case 'reactor':   drawReactor(colors); break;
        case 'lasers':    drawLasers(colors); break;
        case 'glitch':    drawGlitch(colors); break;
        case 'chrome':    drawChrome(colors); break;
        case 'warp':      drawWarp(colors, dtScale); break;
        case 'kaleido':   drawKaleido(colors); break;
        case 'ledwall':   drawLedWall(colors); break;
        case 'matrix':    drawMatrix(colors, dtScale); break;
        case 'vortex':    drawVortex(colors, dtScale); break;
        case 'equalizer': drawEqualizer(colors); break;
        case 'inferno':   drawInferno(colors, dtScale); break;
        case 'sacred':    drawSacred(colors); break;
      }
    }

    if (state.dropEnergy > 0.82) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(state.dropEnergy - 0.82) * 2.2})`;
      ctx.fillRect(0, 0, width, height);
    }

    if (state.lyricPos === 'behind') {
      drawLyricsOnContext(ctx, width, height, colors);
      drawLogoOnContext(ctx, width, height, colors, false);
    } else {
      drawLogoOnContext(ctx, width, height, colors, false);
      drawLyricsOnContext(ctx, width, height, colors);
    }
  }
  requestAnimationFrame(render);

  // ==================== RESOLUME & VIDEO EXPORTERS ====================

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function getExportDimensions() {
    const sel = document.getElementById('export-res-select').value;
    if (sel === 'current') {
      return state.resolution === 'auto'
        ? [canvas.width, canvas.height]
        : state.resolution.split('x').map(Number);
    }
    return sel.split('x').map(Number);
  }

  function getBrandSlug() {
    return state.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'dj';
  }

  function exportLogoPng(outW, outH, bgHexOrNull, filename) {
    if (!logoAssets.ready) return;
    const prevShow = state.showLogo;
    state.showLogo = true;

    const off = document.createElement('canvas');
    off.width = outW;
    off.height = outH;
    const octx = off.getContext('2d', { alpha: true });

    if (bgHexOrNull) {
      octx.fillStyle = bgHexOrNull;
      octx.fillRect(0, 0, outW, outH);
    } else {
      octx.clearRect(0, 0, outW, outH);
    }

    const colors = getActiveColors();
    drawLogoOnContext(octx, outW, outH, colors, true);
    state.showLogo = prevShow;
    downloadDataUrl(off.toDataURL('image/png'), filename);
  }

  function exportCurrentSnapshot() {
    downloadDataUrl(canvas.toDataURL('image/png'), `${getBrandSlug()}-${state.mode}-${canvas.width}x${canvas.height}.png`);
  }

  function getSupportedVideoFormat() {
    const candidates = [
      { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
      { mime: 'video/mp4', ext: 'mp4' },
      { mime: 'video/webm;codecs=vp9', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' },
    ];
    for (const c of candidates) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported(c.mime)) return c;
    }
    return null;
  }

  function buildCaptureStream(fps) {
    const stream = canvas.captureStream(fps);
    const includeAudio = document.getElementById('export-include-audio-chk')?.checked;
    if (includeAudio && state.songLoaded && recordAudioDest) {
      const audioTracks = recordAudioDest.stream.getAudioTracks();
      if (audioTracks.length > 0) stream.addTrack(audioTracks[0]);
    }
    return stream;
  }

  function startAutomatedLoopExport() {
    if (mediaRecorder && mediaRecorder.state === 'recording') return;
    const fmt = getSupportedVideoFormat();
    if (!fmt) {
      alert('Video recording is not supported in this browser.');
      return;
    }

    const loopMode = document.getElementById('export-scene-select').value;
    const totalBeats = Number(document.getElementById('export-bars-select').value) || 16;
    const exportRes = document.getElementById('export-res-select').value;
    const exportFps = Number(document.getElementById('export-fps-select').value) || 60;
    const durationMs = totalBeats * (60000 / state.bpm);

    const prevMode = state.mode;
    const prevBgPreset = state.bgPreset;
    const prevRes = state.resolution;
    const prevFps = state.targetFps;

    if (exportRes !== 'current') {
      state.resolution = exportRes;
      applyResolution();
    }
    state.targetFps = exportFps;
    updateResFpsReadout();

    if (loopMode === 'logo_black') {
      setMode('logo');
      setBgPreset('#000000');
    }

    state.lastBeatTime = performance.now();
    state.beatPhase = 0;

    const bitrate = canvas.width >= 3840 ? 35_000_000 : 18_000_000;
    const stream = buildCaptureStream(exportFps);
    mediaRecorder = new MediaRecorder(stream, {
      mimeType: fmt.mime,
      videoBitsPerSecond: bitrate,
    });
    recordedChunks = [];

    const startBtn = document.getElementById('start-loop-export-btn');
    const progWrap = document.getElementById('export-progress-wrap');
    const progFill = document.getElementById('export-progress-fill');
    const progText = document.getElementById('export-progress-text');
    const recBadge = document.getElementById('rec-badge');
    const recTimer = document.getElementById('rec-timer');

    startBtn.disabled = true;
    progWrap.classList.remove('hidden');
    recBadge.classList.remove('hidden');
    progFill.style.width = '0%';

    const startTime = performance.now();
    const outW = canvas.width, outH = canvas.height;

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      clearInterval(progressInterval);
      startBtn.disabled = false;
      progFill.style.width = '100%';
      progText.textContent = `Exported ${outW}×${outH} @ ${exportFps}fps! Check Downloads.`;
      recBadge.classList.add('hidden');

      const blob = new Blob(recordedChunks, { type: fmt.mime });
      const url = URL.createObjectURL(blob);
      const tag = (state.enable3d ? '3d-' : '') + (loopMode === 'logo_black' ? 'logo-overlay' : state.mode);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${getBrandSlug()}-${tag}-${outW}x${outH}-${exportFps}fps.${fmt.ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);

      if (loopMode === 'logo_black') {
        setMode(prevMode);
        setBgPreset(prevBgPreset);
      }
      state.resolution = prevRes;
      state.targetFps = prevFps;
      applyResolution();
    };

    mediaRecorder.start(200);

    progressInterval = setInterval(() => {
      const pct = Math.min(100, Math.round(((performance.now() - startTime) / durationMs) * 100));
      progFill.style.width = `${pct}%`;
      recTimer.textContent = `${pct}%`;
      progText.textContent = `Recording ${outW}×${outH} @ ${exportFps}fps (${pct}%)...`;
    }, 100);

    autoStopTimer = setTimeout(() => {
      if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
    }, durationMs);
  }

  function toggleManualRecord() {
    const manualBtn = document.getElementById('manual-rec-btn');
    const recBadge = document.getElementById('rec-badge');
    const recTimer = document.getElementById('rec-timer');

    if (mediaRecorder && mediaRecorder.state === 'recording') {
      clearTimeout(autoStopTimer);
      clearInterval(progressInterval);
      mediaRecorder.stop();
      manualBtn.classList.remove('recording');
      manualBtn.textContent = '● Free Record';
      recBadge.classList.add('hidden');
      return;
    }

    const fmt = getSupportedVideoFormat();
    if (!fmt) {
      alert('Video recording is not supported in this browser.');
      return;
    }

    const stream = buildCaptureStream(state.targetFps);
    mediaRecorder = new MediaRecorder(stream, {
      mimeType: fmt.mime,
      videoBitsPerSecond: 18_000_000,
    });
    recordedChunks = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      clearInterval(progressInterval);
      manualBtn.classList.remove('recording');
      manualBtn.textContent = '● Free Record';
      recBadge.classList.add('hidden');

      const blob = new Blob(recordedChunks, { type: fmt.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${getBrandSlug()}-live-${state.mode}-${canvas.width}x${canvas.height}.${fmt.ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    };

    mediaRecorder.start(250);
    const startMs = Date.now();
    manualBtn.classList.add('recording');
    manualBtn.textContent = '■ Stop & Save';
    recBadge.classList.remove('hidden');
    recTimer.textContent = '00:00';

    progressInterval = setInterval(() => {
      const sec = Math.floor((Date.now() - startMs) / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      recTimer.textContent = `${mm}:${ss}`;
    }, 500);
  }

  // ==================== UI & CONTROLS WIRING ====================

  function syncModalBodyClass() {
    const anyOpen = state.exportOpen || state.logoPanelOpen || state.lyricPanelOpen;
    document.body.classList.toggle('modal-open', anyOpen);
  }

  function closeAllPopovers() {
    state.exportOpen = false;
    state.logoPanelOpen = false;
    state.lyricPanelOpen = false;
    document.getElementById('export-panel').classList.add('hidden');
    document.getElementById('logo-panel').classList.add('hidden');
    document.getElementById('lyric-panel').classList.add('hidden');
    document.getElementById('open-lyrics-btn').classList.remove('active');
    syncModalBodyClass();
  }

  function toggleExportPanel(force) {
    const next = typeof force === 'boolean' ? force : !state.exportOpen;
    closeAllPopovers();
    state.exportOpen = next;
    document.getElementById('export-panel').classList.toggle('hidden', !next);
    syncModalBodyClass();
  }

  function toggleLogoPanel(force) {
    const next = typeof force === 'boolean' ? force : !state.logoPanelOpen;
    closeAllPopovers();
    state.logoPanelOpen = next;
    document.getElementById('logo-panel').classList.toggle('hidden', !next);
    syncModalBodyClass();
  }

  function toggleLyricPanel(force) {
    const next = typeof force === 'boolean' ? force : !state.lyricPanelOpen;
    closeAllPopovers();
    state.lyricPanelOpen = next;
    document.getElementById('lyric-panel').classList.toggle('hidden', !next);
    document.getElementById('open-lyrics-btn').classList.toggle('active', next);
    syncModalBodyClass();
  }

  function switchDockTab(tabId) {
    document.querySelectorAll('#dock-tabs .tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.querySelectorAll('.dock-tab-pane').forEach(pane => {
      pane.classList.toggle('hidden', pane.id !== tabId);
    });
  }

  document.getElementById('dock-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (btn) switchDockTab(btn.dataset.tab);
  });

  // Master Logo Visibility ON/OFF Toggle (Top Bar + Lyric Studio + Audio/Lyrics Dock Tab + 'V' key)
  function setLogoVisible(vis) {
    state.showLogo = vis;
    const text = vis ? '👁 Logo: ON' : '🚫 Logo: OFF';
    for (const id of ['quick-logo-vis-btn', 'lyric-toggle-logo-btn', 'dock-logo-vis-btn']) {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = text;
        el.classList.toggle('active', vis);
      }
    }
  }

  document.getElementById('quick-logo-vis-btn').addEventListener('click', () => setLogoVisible(!state.showLogo));
  document.getElementById('lyric-toggle-logo-btn').addEventListener('click', () => setLogoVisible(!state.showLogo));
  document.getElementById('dock-logo-vis-btn').addEventListener('click', () => setLogoVisible(!state.showLogo));

  function set3dEnabled(val) {
    state.enable3d = val;
    if (val && !state.showLogo) setLogoVisible(true);
    const qBtn = document.getElementById('quick-3d-btn');
    const dBtn = document.getElementById('toggle-3d-btn');
    qBtn.textContent = val ? '🧊 3D Mode: ON' : '🧊 3D Mode: OFF';
    dBtn.textContent = val ? '🧊 3D Mesh: ON' : '🧊 3D Mesh: OFF';
    qBtn.classList.toggle('active', val);
    dBtn.classList.toggle('active', val);
  }

  document.getElementById('quick-3d-btn').addEventListener('click', () => {
    set3dEnabled(!state.enable3d);
    if (state.enable3d) switchDockTab('tab-3d-fx');
  });
  document.getElementById('toggle-3d-btn').addEventListener('click', () => {
    set3dEnabled(!state.enable3d);
  });

  document.getElementById('mat-3d-buttons').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mat]');
    if (!btn) return;
    state.mat3d = btn.dataset.mat;
    document.querySelectorAll('#mat-3d-buttons .pill-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mat === state.mat3d);
    });
    if (!state.enable3d) set3dEnabled(true);
  });

  document.getElementById('motion-3d-buttons').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-motion]');
    if (!btn) return;
    state.motion3d = btn.dataset.motion;
    document.querySelectorAll('#motion-3d-buttons .pill-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.motion === state.motion3d);
    });
    if (!state.enable3d) set3dEnabled(true);
  });

  document.getElementById('depth-3d-slider').addEventListener('input', (e) => {
    state.depth3d = Number(e.target.value);
  });

  document.getElementById('speed-3d-slider').addEventListener('input', (e) => {
    state.speed3d = Number(e.target.value);
    const label = state.speed3d === 0 ? 'Paused' : `${state.speed3d}%`;
    document.getElementById('speed-3d-val').textContent = label;
  });

  // Mouse Drag 3D Orbit on Canvas (auto-switches to Mouse Drag or poses manual angle smoothly!)
  canvas.addEventListener('mousedown', (e) => {
    if (!state.enable3d) return;
    state.isDragging3d = true;
    state.dragLastX = e.clientX;
    state.dragLastY = e.clientY;
    if (state.motion3d !== 'manual') {
      state.manualYaw = state.yaw3d;
      state.manualPitch = state.pitch3d;
      state.motion3d = 'manual';
      document.querySelectorAll('#motion-3d-buttons .pill-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.motion === 'manual');
      });
    }
  });
  window.addEventListener('mousemove', (e) => {
    if (!state.isDragging3d) return;
    const dx = e.clientX - state.dragLastX;
    const dy = e.clientY - state.dragLastY;
    state.dragLastX = e.clientX;
    state.dragLastY = e.clientY;
    state.manualYaw += dx * 0.008;
    state.manualPitch = Math.max(-1.3, Math.min(1.3, state.manualPitch + dy * 0.008));
  });
  window.addEventListener('mouseup', () => { state.isDragging3d = false; });

  function setMode(mode) {
    if (!MODES.includes(mode)) return;
    state.mode = mode;
    document.getElementById('mode-readout').textContent = MODE_LABELS[mode];
    document.querySelectorAll('#mode-buttons .pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
  }

  function applyAccentCss() {
    document.documentElement.style.setProperty('--accent', state.primaryHex);
    document.documentElement.style.setProperty('--accent-2', state.secondaryHex);
    document.getElementById('col-primary').value = state.primaryHex;
    document.getElementById('col-secondary').value = state.secondaryHex;
    rebuildLogoTints();
  }

  function setTheme(key) {
    if (!THEMES[key]) return;
    state.themeKey = key;
    state.primaryHex = THEMES[key].primary;
    state.secondaryHex = THEMES[key].secondary;
    document.querySelectorAll('#theme-buttons .swatch').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === key);
    });
    applyAccentCss();
  }

  function setBgPreset(presetVal) {
    state.bgPreset = presetVal;
    document.querySelectorAll('#bg-presets .pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.bg === presetVal);
    });
    if (presetVal.startsWith('#')) document.getElementById('col-bg').value = presetVal;
  }

  function setBpm(val) {
    state.bpm = Math.max(70, Math.min(180, Math.round(val)));
    document.getElementById('bpm-slider').value = state.bpm;
    document.getElementById('bpm-readout').textContent = `${state.bpm} BPM`;
  }

  function tapTempo() {
    const now = performance.now();
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > 2000) tapTimes.length = 0;
    tapTimes.push(now);
    if (tapTimes.length > 6) tapTimes.shift();
    if (tapTimes.length >= 2) {
      let sum = 0;
      for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
      setBpm(60000 / (sum / (tapTimes.length - 1)));
    }
    state.lastBeatTime = now;
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  }

  function toggleHud(force) {
    state.hudHidden = typeof force === 'boolean' ? force : !state.hudHidden;
    document.body.classList.toggle('hud-hidden', state.hudHidden);
    const hint = document.getElementById('hud-hint');
    if (state.hudHidden) {
      closeAllPopovers();
      hint.classList.remove('hidden');
      setTimeout(() => hint.classList.add('hidden'), 3200);
    } else {
      hint.classList.add('hidden');
    }
  }

  // Drag & Drop Logo OR Audio Anywhere
  const dropOverlay = document.getElementById('drop-overlay');
  let dragDepth = 0;

  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    dropOverlay.classList.remove('hidden');
  });
  window.addEventListener('dragover', (e) => { e.preventDefault(); });
  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropOverlay.classList.add('hidden');
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.add('hidden');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (file.type.startsWith('audio/')) {
      handleAudioFile(file);
      toggleLyricPanel(true);
    } else if (file.type.startsWith('image/')) {
      handleLogoFile(file);
      toggleLogoPanel(true);
    }
  });

  // File Inputs & Panels
  const logoFileInput = document.getElementById('logo-file-input');
  const audioFileInput = document.getElementById('audio-file-input');

  document.getElementById('upload-logo-btn').addEventListener('click', () => toggleLogoPanel());
  document.getElementById('drop-logo-dock-btn').addEventListener('click', () => toggleLogoPanel());
  document.getElementById('close-logo-panel-btn').addEventListener('click', () => toggleLogoPanel(false));
  document.getElementById('choose-logo-file-btn').addEventListener('click', () => logoFileInput.click());

  logoFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleLogoFile(file);
    logoFileInput.value = '';
  });

  document.getElementById('reset-default-logo-btn').addEventListener('click', () => {
    state.logoKeyMode = 'auto';
    document.getElementById('logo-key-select').value = 'auto';
    loadLogoFromUrl('assets/itzch-logo.png', 'ITZCH');
  });
  document.getElementById('logo-key-select').addEventListener('change', (e) => {
    state.logoKeyMode = e.target.value;
    processRawLogo();
  });
  document.getElementById('logo-threshold-slider').addEventListener('input', (e) => {
    state.logoThreshold = Number(e.target.value);
    processRawLogo();
  });

  // Lyric & Audio Studio Controls
  document.getElementById('open-lyrics-btn').addEventListener('click', () => toggleLyricPanel());
  document.getElementById('dock-open-lyrics-btn').addEventListener('click', () => toggleLyricPanel(true));
  document.getElementById('close-lyric-panel-btn').addEventListener('click', () => toggleLyricPanel(false));

  document.getElementById('load-audio-btn').addEventListener('click', () => audioFileInput.click());
  document.getElementById('dock-load-audio-btn').addEventListener('click', () => audioFileInput.click());
  audioFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleAudioFile(file);
    audioFileInput.value = '';
  });

  document.getElementById('audio-play-btn').addEventListener('click', toggleSongPlay);
  document.getElementById('dock-play-audio-btn').addEventListener('click', toggleSongPlay);
  document.getElementById('audio-restart-btn').addEventListener('click', () => {
    if (!state.songLoaded) return;
    songAudio.currentTime = 0;
    state.nextStampIdx = 0;
    clearActiveLyric();
  });

  document.getElementById('audio-seek-slider').addEventListener('input', (e) => {
    if (!state.songLoaded || !songAudio.duration) return;
    songAudio.currentTime = (Number(e.target.value) / 100) * songAudio.duration;
  });

  document.getElementById('lyric-pos-select').addEventListener('change', (e) => { state.lyricPos = e.target.value; });
  document.getElementById('lyric-dir-select').addEventListener('change', (e) => {
    state.lyricDir = e.target.value;
    state.lyricTriggerTime = state.time;
  });
  document.getElementById('lyric-style-select').addEventListener('change', (e) => { state.lyricStyle = e.target.value; });
  document.getElementById('lyric-logo-behavior').addEventListener('change', (e) => { state.lyricLogoMode = e.target.value; });
  document.getElementById('lyric-size-slider').addEventListener('input', (e) => { state.lyricSize = Number(e.target.value); });
  document.getElementById('col-lyric').addEventListener('input', (e) => { state.lyricHex = e.target.value; });
  document.getElementById('lyrics-enabled-chk').addEventListener('change', (e) => { state.lyricsEnabled = e.target.checked; });

  document.getElementById('parse-lyrics-btn').addEventListener('click', parseLyricsFromTextarea);
  document.getElementById('stamp-lyric-btn').addEventListener('click', stampOrTriggerNextLyric);
  document.getElementById('clear-active-lyric-btn').addEventListener('click', clearActiveLyric);
  document.getElementById('dock-next-lyric-btn').addEventListener('click', stampOrTriggerNextLyric);
  document.getElementById('dock-prev-lyric-btn').addEventListener('click', triggerPrevLyric);
  document.getElementById('dock-clear-lyric-btn').addEventListener('click', clearActiveLyric);

  // Resolution & FPS
  document.getElementById('resolution-select').addEventListener('change', (e) => {
    state.resolution = e.target.value;
    applyResolution();
  });
  document.getElementById('fps-select').addEventListener('change', (e) => {
    state.targetFps = Number(e.target.value);
    document.getElementById('export-fps-select').value = String(Math.min(60, state.targetFps));
    updateResFpsReadout();
  });

  // Scenes & Themes
  document.getElementById('mode-buttons').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (btn) setMode(btn.dataset.mode);
  });
  document.getElementById('theme-buttons').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-theme]');
    if (btn) setTheme(btn.dataset.theme);
  });

  document.getElementById('col-primary').addEventListener('input', (e) => {
    state.primaryHex = e.target.value;
    document.querySelectorAll('#theme-buttons .swatch').forEach(b => b.classList.remove('active'));
    applyAccentCss();
  });
  document.getElementById('col-secondary').addEventListener('input', (e) => {
    state.secondaryHex = e.target.value;
    document.querySelectorAll('#theme-buttons .swatch').forEach(b => b.classList.remove('active'));
    applyAccentCss();
  });
  document.getElementById('col-logo').addEventListener('input', (e) => {
    state.logoHex = e.target.value;
    if (state.logoKeyMode === 'original') {
      state.logoKeyMode = 'auto';
      document.getElementById('logo-key-select').value = 'auto';
      processRawLogo();
    } else {
      rebuildLogoTints();
    }
  });

  document.getElementById('bg-presets').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bg]');
    if (btn) setBgPreset(btn.dataset.bg);
  });
  document.getElementById('col-bg').addEventListener('input', (e) => {
    state.customBgHex = e.target.value;
    state.bgPreset = 'custom';
    document.querySelectorAll('#bg-presets .pill-btn').forEach(b => b.classList.remove('active'));
  });

  document.getElementById('bpm-slider').addEventListener('input', (e) => setBpm(e.target.value));
  document.getElementById('logo-size-slider').addEventListener('input', (e) => {
    state.logoScalePct = Number(e.target.value);
  });

  document.getElementById('mic-btn').addEventListener('click', toggleMic);
  document.getElementById('tap-btn').addEventListener('click', tapTempo);
  document.getElementById('drop-btn').addEventListener('click', triggerDrop);
  document.getElementById('fullscreen-btn').addEventListener('click', toggleFullscreen);
  document.getElementById('hide-btn').addEventListener('click', () => toggleHud(true));

  document.getElementById('open-export-btn').addEventListener('click', () => toggleExportPanel());
  document.getElementById('close-export-btn').addEventListener('click', () => toggleExportPanel(false));

  // Export Buttons
  document.getElementById('dl-transparent-hd').addEventListener('click', () => {
    exportLogoPng(1920, 1080, null, `${getBrandSlug()}-${state.enable3d ? '3d-' : ''}logo-transparent-1080p.png`);
  });
  document.getElementById('dl-transparent-4k').addEventListener('click', () => {
    exportLogoPng(3840, 2160, null, `${getBrandSlug()}-${state.enable3d ? '3d-' : ''}logo-transparent-4k.png`);
  });
  document.getElementById('dl-black-hd').addEventListener('click', () => {
    const [ew, eh] = getExportDimensions();
    exportLogoPng(ew, eh, '#000000', `${getBrandSlug()}-${state.enable3d ? '3d-' : ''}logo-black-bg-${ew}x${eh}.png`);
  });
  document.getElementById('dl-snapshot-hd').addEventListener('click', exportCurrentSnapshot);
  document.getElementById('start-loop-export-btn').addEventListener('click', startAutomatedLoopExport);
  document.getElementById('manual-rec-btn').addEventListener('click', toggleManualRecord);

  document.getElementById('auto-btn').addEventListener('click', (e) => {
    state.autoCycle = !state.autoCycle;
    e.currentTarget.classList.toggle('active', state.autoCycle);
  });

  const fxBindings = [
    ['fx-pulse-btn',   'fxPulse'],
    ['fx-rgb-btn',     'fxRgb'],
    ['fx-glow-btn',    'fxGlow'],
    ['fx-echo-btn',    'fxEcho'],
    ['fx-laser-btn',   'fxLaser'],
    ['fx-pixel-btn',   'fxPixel'],
    ['fx-mirror-btn',  'fxMirror'],
    ['fx-spin2d-btn',  'fxSpin2d'],
    ['fx-tilt-btn',    'fxTilt'],
    ['fx-shake-btn',   'fxShake'],
    ['fx-strobe-btn',  'fxStrobe'],
    ['fx-outline-btn', 'fxOutline'],
    ['fx-float-btn',   'fxFloat'],
    ['fx-glitch-btn',  'fxGlitch'],
  ];
  for (const [btnId, prop] of fxBindings) {
    document.getElementById(btnId).addEventListener('click', (e) => {
      state[prop] = !state[prop];
      e.currentTarget.classList.toggle('active', state[prop]);
    });
  }

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = e.target.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;

    if (e.key === 'ArrowDown') { e.preventDefault(); stampOrTriggerNextLyric(); return; }
    if (e.key === 'ArrowUp')   { e.preventDefault(); triggerPrevLyric(); return; }
    if (e.key === 'Enter' && state.lyricPanelOpen) { e.preventDefault(); stampOrTriggerNextLyric(); return; }
    if (e.key === 'Backspace' && state.lyricPanelOpen) { e.preventDefault(); clearActiveLyric(); return; }

    const k = e.key.toLowerCase();
    if (k >= '0' && k <= '9') setMode(MODES[Number(k)]);
    else if (k === ' ') { e.preventDefault(); triggerDrop(); }
    else if (k === 'f') toggleFullscreen();
    else if (k === 'h') toggleHud();
    else if (k === 'd') toggleExportPanel();
    else if (k === 'e') set3dEnabled(!state.enable3d);
    else if (k === 'v') setLogoVisible(!state.showLogo);
    else if (k === 'l') toggleLogoPanel();
    else if (k === 'y') toggleLyricPanel();
    else if (k === 'm') toggleMic();
    else if (k === 't') tapTempo();
    else if (k === 'b') setMode(state.mode === 'logo' ? 'tunnel' : 'logo');
    else if (k === 'a') {
      state.autoCycle = !state.autoCycle;
      document.getElementById('auto-btn').classList.toggle('active', state.autoCycle);
    } else if (k === 'c') {
      const keys = Object.keys(THEMES);
      setTheme(keys[(keys.indexOf(state.themeKey) + 1) % keys.length]);
    }
  });

  // Auto-hide HUD after 3.8s idle unless a modal is open
  let idleTimer = null;
  function resetIdle() {
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!state.exportOpen && !state.logoPanelOpen && !state.lyricPanelOpen) {
        document.body.classList.add('idle');
      }
    }, 3800);
  }
  window.addEventListener('mousemove', resetIdle);
  window.addEventListener('mousedown', resetIdle);
  resetIdle();
})();
