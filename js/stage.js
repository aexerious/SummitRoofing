/* The live roof: a layered 3D model over a flowing colour field.
   motion.js drives it by changing `state`; interactions.js drives `user`. */
(() => {
  const PITCH = (34 * Math.PI) / 180;
  const LENGTH = 7;
  const HALF = 3.1;
  const RUN = HALF / Math.cos(PITCH);

  // How far each layer rises when the roof is fully taken apart
  const LIFT = [0, 0.95, 1.8, 2.5, 3.35, 4.1];

  const backdrop = {
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime, uNight, uAspect, uPortrait;
      uniform vec2 uPointer;
      const vec3 LIGHT = vec3(.965, .973, .988);
      const vec3 NAVY = vec3(.094, .145, .302);
      const vec3 INDIGO = vec3(.388, .357, 1.0);
      const vec3 CYAN = vec3(.349, .835, .910);
      const vec3 LAVENDER = vec3(.655, .643, 1.0);
      void main(){
        vec2 uv = vUv;
        vec2 p = (uv - .5) * vec2(max(uAspect, .8), 1.0) * 1.15;
        p += uPointer * .06;
        float t = uTime * .11;
        // Each pass bends the field a little more, which gives the folds
        for (float i = 1.0; i < 5.0; i++) {
          p.x += .46 / i * sin(i * 1.55 * p.y + t * 1.3 + i * 1.7);
          p.y += .40 / i * cos(i * 1.35 * p.x - t + i * 2.3);
        }
        float a = .5 + .5 * sin(p.x * 1.9 + p.y * .8 + t);
        float b = .5 + .5 * sin(p.y * 2.3 - p.x * .7 - t * .8 + 1.4);
        float c = .5 + .5 * sin((p.x + p.y) * 2.6 + t * .6 + 3.0);

        vec3 field = mix(LAVENDER, CYAN, smoothstep(.25, .85, a));
        field = mix(field, INDIGO, smoothstep(.52, 1.0, b) * .82);
        field = mix(field, vec3(1.0), smoothstep(.62, 1.0, c) * .62);

        // Keep the side that carries text calm
        float across = uv.x + (uv.y - .5) * .30 + (a - .5) * .16;
        float down = 1.0 - uv.y + (a - .5) * .14;
        float mask = mix(smoothstep(.40, .98, across), smoothstep(.40, .92, down), uPortrait);
        vec3 day = mix(LIGHT, field, mask * .92);
        // Room for the navigation
        day = mix(day, LIGHT, smoothstep(.84, .97, uv.y) * .62);

        float glow = mix(smoothstep(.35, 1.05, across), smoothstep(.45, 1.1, uv.y), uPortrait);
        vec3 night = NAVY * .86;
        night = mix(night, INDIGO * .62, glow * smoothstep(.35, 1.0, b) * .62);
        night = mix(night, CYAN * .62, glow * smoothstep(.6, 1.0, a) * .34);

        // Passes through an indigo dusk, so it never turns gray on the way
        vec3 dusk = mix(INDIGO * .86, LAVENDER, .25 * (1.0 - uv.y) + mask * .25);
        vec3 col = mix(mix(day, dusk, smoothstep(0.0, .5, uNight)), night, smoothstep(.42, 1.0, uNight));
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(col + (grain - .5) / 160.0, 1.0);
      }`
  };

  function create(canvas, { still = false } = {}) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(26, 1, 0.1, 120);

    /* ---------- Colour field ---------- */
    const field = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        ...backdrop,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          uTime: { value: 12 }, uNight: { value: 0 }, uAspect: { value: 1.6 },
          uPortrait: { value: 0 }, uPointer: { value: { x: 0, y: 0 } }
        }
      })
    );
    field.frustumCulled = false;
    field.renderOrder = -10;
    scene.add(field);

    /* ---------- Light ---------- */
    const studio = new T.Scene();
    const panel = (color, power, w, h, x, y, z) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ side: T.DoubleSide }));
      m.material.color.set(color).multiplyScalar(power);
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      studio.add(m);
    };
    const room = new T.Mesh(new T.BoxGeometry(40, 40, 40), new T.MeshBasicMaterial({ color: "#5f6bb8", side: T.BackSide }));
    studio.add(room);
    panel("#ffffff", 5, 14, 5, -6, 13, 4);
    panel("#ffffff", 3, 3, 12, -13, 3, 6);
    panel("#59d5e8", 3.4, 8, 5, 13, 2, 7);
    panel("#a7a4ff", 3, 12, 5, 4, 5, -14);
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio, 0.035).texture;
    pmrem.dispose();

    const sun = new T.DirectionalLight("#fff3e2", 3.1);
    sun.position.set(-5.5, 13, 8);
    sun.castShadow = true;
    const small = Math.min(innerWidth, innerHeight) < 600;
    sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -7, near: 1, far: 34 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3;
    scene.add(sun);

    /* ---------- Roof ---------- */
    const roof = new T.Group();
    scene.add(roof);
    const cube = new T.BoxGeometry(1, 1, 1);
    const matrix = new T.Matrix4();
    const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();

    let seed = 11;
    const random = (min, max) => {
      seed = (seed * 16807) % 2147483647;
      return min + (max - min) * (seed / 2147483647);
    };
    const vary = (hex, amount) => {
      const c = new T.Color(hex);
      const s = 1 + random(-amount, amount);
      return c.multiplyScalar(s);
    };

    // Origin at the ridge; z runs down the slope and y points out of it
    const slopes = [1, -1].map((side) => {
      X.set(side, 0, 0);
      Z.set(0, -Math.sin(PITCH), side * Math.cos(PITCH));
      Y.crossVectors(Z, X);
      return { side, basis: new T.Matrix4().makeBasis(X, Y, Z).setPosition((-side * LENGTH) / 2, 0, 0) };
    });

    class Layer {
      constructor() {
        this.group = new T.Group();
        this.sets = new Map();
        roof.add(this.group);
      }
      add(material, transform, color) {
        if (!this.sets.has(material)) this.sets.set(material, []);
        this.sets.get(material).push([transform, color]);
      }
      // One box in house coordinates
      beam(material, w, h, d, x, y, z, color) {
        this.add(material, new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z), color);
      }
      // The same piece on both slopes, from x0 to x1 along the ridge
      piece(material, x0, x1, z0, z1, height, thickness, hex, amount = 0) {
        for (const { side, basis } of slopes) {
          const [a, b] = side > 0 ? [x0, x1] : [LENGTH - x1, LENGTH - x0];
          matrix.makeScale(b - a, thickness, z1 - z0).setPosition((a + b) / 2, height, (z0 + z1) / 2);
          this.add(material, new T.Matrix4().multiplyMatrices(basis, matrix), vary(hex, amount));
        }
      }
      build() {
        for (const [material, items] of this.sets) {
          const mesh = new T.InstancedMesh(cube, material, items.length);
          items.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); });
          mesh.castShadow = !material.transparent;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          this.group.add(mesh);
        }
        return this;
      }
    }

    const timber = new T.MeshStandardMaterial({ roughness: 0.78 });
    const membrane = new T.MeshPhysicalMaterial({ roughness: 0.3, transparent: true, opacity: 0.84, clearcoat: 0.6, clearcoatRoughness: 0.35 });
    const metal = new T.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0.55, clearcoat: 0.7, clearcoatRoughness: 0.22, envMapIntensity: 1.05 });
    const trim = new T.MeshPhysicalMaterial({ roughness: 0.26, metalness: 0.7, clearcoat: 0.5 });
    const glass = new T.MeshPhysicalMaterial({ roughness: 0.03, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.6 });

    const [frame, deck, wrap, battens, cover, edges] = Array.from({ length: 6 }, () => new Layer());

    // 0. Rafters, ridge beam, purlins and ties
    for (let i = 0; i <= 12; i++) {
      const x = 0.05 + (i * (LENGTH - 0.1)) / 12;
      frame.piece(timber, x - 0.04, x + 0.04, 0.03, RUN, -0.12, 0.2, "#e2c6a0", 0.06);
      if (i % 2 === 0) frame.beam(timber, 0.07, 0.14, HALF * 1.24, x - LENGTH / 2 + 0.08, -1.32, 0, vary("#d8ba92", 0.05));
    }
    for (const z of [RUN * 0.36, RUN * 0.72]) frame.piece(timber, 0, LENGTH, z, z + 0.1, -0.29, 0.13, "#cfae84", 0.04);
    frame.beam(timber, LENGTH + 0.3, 0.3, 0.09, 0, -0.16, 0, vary("#d2b186", 0));
    for (const s of [1, -1]) frame.beam(timber, LENGTH + 0.1, 0.17, 0.2, 0, -HALF * Math.tan(PITCH) * 0.9 - 0.33, s * HALF * 0.9, vary("#cba97e", 0));

    // 1. Deck boards. Each layer starts further along, so all of them stay visible
    const boards = 12;
    for (let r = 0; r < boards; r++) {
      const z = (r * RUN) / boards;
      let x = 0.95 + random(0, 0.12);
      while (x < LENGTH - 0.01) {
        const end = Math.min(LENGTH, x + random(1.5, 2.5));
        deck.piece(timber, x, LENGTH - end < 0.5 ? LENGTH : end - 0.012, z + 0.006, z + RUN / boards - 0.008, 0.02, 0.05, "#ecd9bd", 0.07);
        x = LENGTH - end < 0.5 ? LENGTH : end;
      }
    }

    // 2. Membrane, lapped from the eave up
    for (let r = 3; r >= 0; r--) {
      const z = (r * RUN) / 4;
      wrap.piece(membrane, 1.85, LENGTH, z, z + RUN / 4 + 0.1, 0.06 + (3 - r) * 0.012, 0.012, "#59d5e8", 0.02);
      wrap.piece(membrane, 1.85, LENGTH, z + RUN / 4 + 0.04, z + RUN / 4 + 0.07, 0.068 + (3 - r) * 0.012, 0.012, "#e9fbff", 0);
    }

    // 3. Battens
    for (let i = 0; i < 9; i++) {
      const z = 0.12 + (i * (RUN - 0.3)) / 8;
      battens.piece(timber, 2.7, LENGTH, z, z + 0.075, 0.14, 0.055, "#e6cba4", 0.05);
    }

    // 4. Standing-seam metal
    const from = 3.5;
    const pans = 7;
    for (let i = 0; i < pans; i++) {
      const w = (LENGTH - from) / pans;
      const x = from + i * w;
      cover.piece(metal, x, x + w - 0.004, 0, RUN + 0.06, 0.185, 0.016, "#635bff", 0.03);
      cover.piece(metal, x - 0.011, x + 0.011, 0, RUN + 0.06, 0.222, 0.075, "#7a73ff", 0.01);
    }
    cover.piece(metal, LENGTH - 0.011, LENGTH + 0.011, 0, RUN + 0.06, 0.222, 0.075, "#7a73ff", 0);

    // 5. Ridge cap, verge, rooflight and gutters
    edges.piece(trim, from - 0.05, LENGTH + 0.06, -0.01, 0.27, 0.285, 0.018, "#c9ceff", 0);
    edges.piece(trim, LENGTH + 0.03, LENGTH + 0.07, 0, RUN + 0.05, 0.15, 0.24, "#c9ceff", 0);
    const front = slopes[0].basis;
    const place = (material, w, h, d, x, y, z, hex) => {
      matrix.makeScale(w, h, d).setPosition(x, y, z);
      edges.add(material, new T.Matrix4().multiplyMatrices(front, matrix), new T.Color(hex));
    };
    place(trim, 0.98, 0.17, 1.3, 5.25, 0.27, 1.62, "#aeb4f2");
    place(glass, 0.84, 0.03, 1.16, 5.25, 0.362, 1.62, "#1b2a63");
    const half = new T.CylinderGeometry(0.115, 0.115, LENGTH - from + 0.1, 20, 1, true, 0, Math.PI);
    half.rotateZ(Math.PI / 2);
    const gutterMetal = trim.clone();
    gutterMetal.color.set("#c9ceff");
    gutterMetal.side = T.DoubleSide;
    for (const { side } of slopes) {
      const g = new T.Mesh(half, gutterMetal);
      g.rotation.x = Math.PI;
      g.position.set(from / 2, -Math.sin(PITCH) * (RUN + 0.12) + 0.12, side * (Math.cos(PITCH) * (RUN + 0.12) + 0.1));
      g.castShadow = true;
      edges.group.add(g);
    }

    const layers = [frame, deck, wrap, battens, cover, edges].map((l) => l.build());

    // The house below, as a line drawing
    const eave = -HALF * Math.tan(PITCH) * 0.9 - 0.45;
    const [hx, hz, floor] = [LENGTH / 2 - 0.1, HALF * 0.86, eave - 2.5];
    const L = [];
    const line = (...v) => L.push(...v);
    for (const s of [1, -1]) {
      line(-hx, eave, s * hz, hx, eave, s * hz, -hx, floor, s * hz, hx, floor, s * hz);
      line(s * hx, eave, hz, s * hx, eave, -hz, s * hx, floor, hz, s * hx, floor, -hz);
      for (const t of [1, -1]) line(s * hx, eave, t * hz, s * hx, floor, t * hz);
      line(-hx - 1.4, floor, s * hz, -hx, floor, s * hz, hx, floor, s * hz, hx + 1.4, floor, s * hz);
    }
    const opening = (x0, x1, y0, y1, at, along) => {
      const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      c.forEach(([a, y], i) => {
        const [b, y2] = c[(i + 1) % 4];
        along ? line(a, y, at, b, y2, at) : line(at, y, a, at, y2, b);
      });
    };
    opening(-2.9, -2, floor, floor + 2, hz, true);
    opening(-1.3, 0.1, floor + 0.7, floor + 2, hz, true);
    opening(0.9, 3, floor + 0.05, floor + 2, hz, true);
    line(1.95, floor + 0.05, hz, 1.95, floor + 2, hz);
    opening(-1.7, -0.3, floor + 0.7, floor + 2, hx, false);
    opening(0.5, 1.9, floor + 0.7, floor + 2, hx, false);
    const drawing = new T.LineSegments(
      new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(L, 3)),
      new T.LineBasicMaterial({ color: "#635bff", transparent: true, opacity: 0.5, toneMapped: false })
    );
    roof.add(drawing);

    // Large translucent roof planes, behind the model
    const sheets = [["#a7a4ff", 0.3, -1.2, -3.6, 1.7], ["#59d5e8", 0.26, 1.5, -5.4, 2.3]].map(([color, opacity, x, z, s]) => {
      const g = new T.Group();
      const m = new T.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.12, clearcoat: 1, side: T.DoubleSide, depthWrite: false });
      for (const { basis } of slopes) {
        const p = new T.Mesh(cube, m);
        matrix.makeScale(LENGTH * 0.92, 0.03, RUN).setPosition(LENGTH / 2, 0, RUN / 2);
        p.matrixAutoUpdate = false;
        p.matrix.multiplyMatrices(basis, matrix);
        g.add(p);
      }
      g.scale.setScalar(s);
      g.userData = { x, z, opacity, material: m };
      g.renderOrder = -1;
      scene.add(g);
      return g;
    });

    /* ---------- State ---------- */
    const state = {
      y0: 0, y1: 0, y2: 0, y3: 0, y4: 0, y5: 0,
      open: 0.16, turn: -0.62, tilt: 0.42, zoom: 1, x: 0.24, y: -0.03,
      night: 0, sheets: 1, lines: 0.5, reach: 1
    };
    const user = { open: 0, turn: 0, active: false };
    const entry = [0, 0, 0, 0, 0, 0];
    const extra = { turn: 0 };
    const now = { open: state.open, turn: 0, px: 0, py: 0 };
    const pointer = { x: 0, y: 0 };
    let velocity = 0;

    const anchors = {
      ridge: [edges, new T.Vector3(1.1, 0.36, 0.05)],
      metal: [cover, new T.Vector3(3.1, 0, 0), 1.7],
      battens: [battens, new T.Vector3(-0.42, 0, 0), 2.3],
      membrane: [wrap, new T.Vector3(-1.3, 0, 0), 1.35],
      gutter: [edges, new T.Vector3(1.9, -Math.sin(PITCH) * RUN + 0.02, Math.cos(PITCH) * RUN + 0.28)],
      frame: [frame, new T.Vector3(-3.05, 0, 0), 2.0]
    };
    // Points given as a distance down the front slope become real positions
    for (const a of Object.values(anchors)) if (a[2]) a[1].set(a[1].x, -Math.sin(PITCH) * a[2] + 0.12, Math.cos(PITCH) * a[2] + 0.1);

    let width = 1, height = 1, ratio = 1, quality = 1;
    const cap = small ? 1.6 : 1.75;

    function resize() {
      width = canvas.clientWidth || innerWidth;
      height = canvas.clientHeight || innerHeight;
      ratio = Math.min(devicePixelRatio || 1, cap) * quality;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      field.material.uniforms.uAspect.value = width / height;
      field.material.uniforms.uPortrait.value = width / height < 0.9 ? 1 : 0;
    }

    /* ---------- Frame ---------- */
    let time = 12, last = 0, raf = 0, running = false, slow = 0, frames = 0, drops = 0;
    const follow = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));
    const listeners = new Set();
    const point = new T.Vector3();

    function draw(dt) {
      if (!still) time += dt;
      const ease = still ? 1e3 : 1;
      now.px = follow(now.px, pointer.x * state.reach, 3.2 * ease, dt);
      now.py = follow(now.py, pointer.y * state.reach, 3.2 * ease, dt);
      now.open = follow(now.open, user.active ? user.open : state.open + Math.abs(now.px) * 0.07 * state.reach, 6 * ease, dt);
      if (!user.dragging) { user.turn += velocity * dt; velocity *= Math.exp(-3.5 * dt); if (!user.active) user.turn = follow(user.turn, 0, 2.5 * ease, dt); }
      now.turn = follow(now.turn, user.turn, 9 * ease, dt);

      const breathe = still ? 0 : Math.sin(time * 0.55);
      layers.forEach((layer, i) => {
        layer.group.position.y = state["y" + i] + entry[i] + LIFT[i] * now.open + (still ? 0 : Math.sin(time * 0.7 + i * 0.8) * 0.018 * i * Math.min(1, now.open * 3));
        layer.group.visible = layer.group.position.y < 14;
        // A small sideways lag gives the stack depth as the pointer moves
        layer.group.position.x = now.px * 0.035 * i * state.reach;
      });
      roof.rotation.y = state.turn + extra.turn + now.turn + now.px * 0.16 + breathe * 0.018;
      roof.position.y = breathe * 0.05;
      drawing.material.opacity = state.lines;
      drawing.visible = state.lines > 0.01;
      drawing.material.color.set(state.night > 0.5 ? "#a7a4ff" : "#635bff");

      sheets.forEach((s, i) => {
        const { x, z, opacity, material } = s.userData;
        s.visible = state.sheets > 0.01;
        material.opacity = opacity * state.sheets;
        s.position.set(x + now.px * (0.5 + i * 0.5) + 2, 1.1 + i * 0.9 - now.py * (0.25 + i * 0.25) + breathe * 0.12 * (i ? -1 : 1), z);
        s.rotation.y = state.turn * 0.7 + now.px * 0.1 * (i + 1) + 0.1 * i;
      });

      const aspect = width / height;
      const fit = Math.max(1, 1.32 / aspect);
      const distance = 21 * state.zoom * (aspect < 0.9 ? fit * 0.82 : Math.max(1, 1.5 / aspect));
      const tilt = state.tilt - now.py * 0.05;
      const middle = -1.15 + LIFT[5] * now.open * 0.46;
      camera.position.set(0, middle + Math.sin(tilt) * distance, Math.cos(tilt) * distance);
      camera.lookAt(0, middle, 0);
      camera.aspect = aspect;
      // Shifts the picture, not the model, so the perspective stays put
      camera.setViewOffset(width, height, -state.x * width, state.y * height, width, height);

      const u = field.material.uniforms;
      u.uTime.value = time;
      u.uNight.value = state.night;
      u.uPointer.value.x = now.px;
      u.uPointer.value.y = now.py;
      renderer.render(scene, camera);
      listeners.forEach((fn) => fn());
    }

    function loop(t) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      const gap = t - last;
      last = t;
      draw(dt);
      // Lower the resolution on devices that can't keep up, and try it again once if they recover
      if (++frames > 30 && gap < 200) {
        slow = slow * 0.95 + gap * 0.05;
        if (slow > 23 && quality > 0.62 && frames % 45 === 0) { quality = Math.max(0.6, quality * 0.82); drops++; resize(); }
        else if (slow < 18 && quality < 1 && drops < 4 && frames % 400 === 0) { quality = Math.min(1, quality * 1.2); resize(); }
      }
    }
    const start = () => { if (running) return; running = true; last = performance.now(); slow = 16; frames = 0; raf = requestAnimationFrame(loop); };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    resize();
    renderer.compile(scene, camera);

    return {
      state, user, entry, extra, resize, start, stop,
      render: () => draw(0.016),
      settle: () => { for (let i = 0; i < 3; i++) draw(1); },
      point: (x, y) => { pointer.x = x; pointer.y = y; },
      spin: (v) => { velocity = v; },
      onFrame: (fn) => listeners.add(fn),
      // Screen position of a named part, in canvas pixels
      locate(name) {
        const [layer, local] = anchors[name];
        layer.group.updateWorldMatrix(true, false);
        point.copy(local).applyMatrix4(layer.group.matrixWorld).project(camera);
        return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
      },
      info: () => ({ running, quality, ratio, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, frame: slow })
    };
  }

  window.SummitStage = { create };
})();
