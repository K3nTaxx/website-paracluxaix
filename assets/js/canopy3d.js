/* =====================================================================
   PCA · « Puis la voile s'ouvre » — scène Three.js procédurale
   Voile à caissons (9 cellules) qui se déploie depuis le sac, suspentes,
   parachutiste en silhouette. Les nuages sont ceux du site (shader). Aucun modèle externe.
   ===================================================================== */
(function () {
  'use strict';

  function clamp(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function smooth(t) { t = clamp(t); return t * t * (3 - 2 * t); }
  function outCubic(t) { t = clamp(t); return 1 - Math.pow(1 - t, 3); }
  function outBack(t) { t = clamp(t); var c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function inOut(t) { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function Canopy3D(host, opts) {
    var THREE = window.THREE;
    opts = opts || {};
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 1, 0.1, 140);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9fc6e6, 1.15));
    var sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(-6, 8, 9); scene.add(sun);
    var rim = new THREE.DirectionalLight(0xd7ecff, 0.45); rim.position.set(6, 2, -8); scene.add(rim);

    var rig = new THREE.Group(); scene.add(rig);
    var chute = new THREE.Group(); rig.add(chute);

    /* ---------- Voile ---------- */
    var CELLS = 9, PER = 8, SU = CELLS * PER, SV = 12;
    var nU = SU + 1, nV = SV + 1, N = nU * nV;
    var pos = new Float32Array(N * 6), col = new Float32Array(N * 6);
    function vi(s, i, j) { return s * N + j * nU + i; }
    var idx = [], i, j, s;
    for (s = 0; s < 2; s++) for (j = 0; j < SV; j++) for (i = 0; i < SU; i++) {
      var a = vi(s, i, j), b = vi(s, i + 1, j), c = vi(s, i, j + 1), d = vi(s, i + 1, j + 1);
      if (s === 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
    for (j = 0; j < SV; j++) [0, SU].forEach(function (ii) {
      var a = vi(0, ii, j), b = vi(0, ii, j + 1), c = vi(1, ii, j), d = vi(1, ii, j + 1);
      idx.push(a, b, c, b, d, c);
    });
    for (i = 0; i < SU; i++) {
      var a2 = vi(0, i, SV), b2 = vi(0, i + 1, SV), c2 = vi(1, i, SV), d2 = vi(1, i + 1, SV);
      idx.push(a2, c2, b2, b2, c2, d2);
    }
    var geo = new THREE.BufferGeometry();
    var posAttr = new THREE.BufferAttribute(pos, 3); posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    var cSky = new THREE.Color(0x54a8e8), cCyan = new THREE.Color(0x009dd7), cWhite = new THREE.Color(0xf4f8fb), tmp = new THREE.Color();
    for (s = 0; s < 2; s++) for (j = 0; j <= SV; j++) for (i = 0; i <= SU; i++) {
      var cell = Math.min(CELLS - 1, Math.floor(i / PER));
      tmp.copy(cell === 4 ? cWhite : (cell % 2 ? cCyan : cSky));
      if (s === 1) tmp.multiplyScalar(0.86);
      var k = vi(s, i, j) * 3; col[k] = tmp.r; col[k + 1] = tmp.g; col[k + 2] = tmp.b;
    }
    var canopy = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    chute.add(canopy);

    /* ---------- Suspentes ---------- */
    var lineCols = [0, 8, 16, 24, 32, 40, 48, 56, 64, 72], lineRows = [1, 5, 9];
    var linePts = new Float32Array(lineCols.length * lineRows.length * 6);
    var lineGeo = new THREE.BufferGeometry();
    var lineAttr = new THREE.BufferAttribute(linePts, 3); lineAttr.setUsage(THREE.DynamicDrawUsage);
    lineGeo.setAttribute('position', lineAttr);
    var lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x0b2746, transparent: true, opacity: 0.32 }));
    rig.add(lines);

    /* ---------- Parachutiste ---------- */
    var jumper = new THREE.Group(); rig.add(jumper);
    // silhouette à plat, comme le pictogramme du logo
    var suit = new THREE.MeshBasicMaterial({ color: 0x0b2746 });
    var navy = suit;
    var helm = new THREE.MeshBasicMaterial({ color: 0x009dd7 });
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    function limb(p, q, r, m) {
      var dir = new THREE.Vector3().subVectors(q, p), len = dir.length();
      var mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m);
      mesh.position.copy(p).add(q).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
      jumper.add(mesh);
    }
    var HL = V(-0.21, -3.34, 0.06), HR = V(0.21, -3.34, 0.06);
    limb(V(0, -3.64, 0), V(0, -4.08, -0.02), 0.15, suit);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), helm); head.position.set(0, -3.47, 0.02); jumper.add(head);
    limb(V(-0.17, -3.68, 0), HL, 0.052, suit); limb(V(0.17, -3.68, 0), HR, 0.052, suit);
    limb(V(-0.08, -4.12, 0), V(-0.1, -4.18, 0.4), 0.07, suit); limb(V(0.08, -4.12, 0), V(0.1, -4.18, 0.4), 0.07, suit);
    limb(V(-0.1, -4.18, 0.4), V(-0.1, -4.56, 0.48), 0.058, navy); limb(V(0.1, -4.18, 0.4), V(0.1, -4.56, 0.48), 0.058, navy);
    var rigBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.14), navy); rigBox.position.set(0, -3.86, -0.17); jumper.add(rigBox);

    /* ---------- Géométrie animée ---------- */
    var open = new Float32Array(nU);
    var SPAN_A = 0.62, R = 4.5, CHORD = 2.1, THICK = 0.3;
    function setOpen(td) {
      for (var ii = 0; ii <= SU; ii++) {
        var sx = Math.abs(ii / SU * 2 - 1), p = (td - sx * 0.5) / 0.95;
        open[ii] = p <= 0 ? 0 : outBack(p);
      }
    }
    function build(time, breathe) {
      var cy = chute.position.y;
      for (var ii = 0; ii <= SU; ii++) {
        var u = ii / SU, sx = u * 2 - 1, o = open[ii];
        var th = sx * SPAN_A * (0.08 + 0.92 * o), sn = Math.sin(th), cs = Math.cos(th);
        var ax = R * sn, ay = R * cs - R;
        var frac = (u * CELLS) % 1;
        var bulge = Math.sin(Math.PI * frac) * Math.min(1, o) * (1 + breathe * Math.sin(time * 1.7 + u * 6));
        var chordS = 0.28 + 0.72 * o, crumple = Math.max(0, 1 - o);
        for (var jj = 0; jj <= SV; jj++) {
          var v = jj / SV;
          var z = (0.36 - v) * CHORD * chordS;
          var prof = Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.02 + 0.05)), 0.75) * (1 - 0.55 * v);
          var t = THICK * prof * (0.25 + 0.75 * Math.min(1, o));
          var n1 = Math.sin(u * 37 + v * 11) * 0.09 + Math.sin(u * 13 - v * 23) * 0.07, n2 = Math.cos(u * 29 + v * 17) * 0.08;
          for (var ss = 0; ss < 2; ss++) {
            var off = ss === 0 ? t * (0.72 + 0.3 * bulge) : -t * (0.28 + 0.18 * bulge);
            var k = vi(ss, ii, jj) * 3;
            pos[k] = ax + sn * off + crumple * n2 * 0.6;
            pos[k + 1] = ay + cs * off + crumple * n1;
            pos[k + 2] = z + crumple * n2 * 0.5;
          }
        }
      }
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      var n = 0;
      for (var a3 = 0; a3 < lineCols.length; a3++) for (var b3 = 0; b3 < lineRows.length; b3++) {
        var k2 = vi(1, lineCols[a3], lineRows[b3]) * 3, r = lineCols[a3] <= SU / 2 ? HL : HR;
        linePts[n++] = pos[k2]; linePts[n++] = pos[k2 + 1] + cy; linePts[n++] = pos[k2 + 2];
        linePts[n++] = r.x; linePts[n++] = r.y; linePts[n++] = r.z;
      }
      lineAttr.needsUpdate = true;
      lineGeo.computeBoundingSphere();
    }

    /* ---------- Animation ---------- */
    var st = { start: -1, active: false, mx: 0, my: 0, tmx: 0, tmy: 0, last: 0, opened: false };
    setOpen(-1); build(0, 0);

    function frame(time) {
      st.last = time;
      var t = st.start < 0 ? -1 : time - st.start;
      st.mx += (st.tmx - st.mx) * 0.04; st.my += (st.tmy - st.my) * 0.04;

      chute.visible = lines.visible = t >= 0;
      chute.position.y = lerp(-3.1, 0, outCubic(t / 0.55));
      setOpen((t - 0.38) / 1.25);
      build(time, t > 2.3 ? 0.035 : 0);

      // position : à plat en chute libre, puis redressé par l'ouverture
      var upright = smooth((t - 0.25) / 0.7);
      var swing = t > 0.9 ? 0.22 * Math.exp(-(t - 0.9) * 1.3) * Math.sin((t - 0.9) * 3.8) : 0;
      jumper.rotation.x = lerp(-1.25, 0, upright);
      jumper.position.y = lerp(-0.4, 0, upright);
      jumper.position.z = lerp(0.6, 0, upright);
      rig.rotation.x = swing;
      rig.rotation.y = Math.sin(time * 0.22) * 0.28 + st.mx * 0.35;
      rig.rotation.z = Math.sin(time * 0.5) * 0.03;
      rig.position.y = t > 2 ? Math.sin(time * 0.7) * 0.06 : 0;

      // caméra : proche du parachutiste, puis recul pendant l'ouverture
      var c = inOut((t - 0.15) / 2.5);
      var camR = lerp(6.2, 12.5, c), ang = 0.5 + Math.sin(time * 0.1) * 0.08 + st.mx * 0.2;
      camera.position.set(Math.sin(ang) * camR, lerp(-4.2, -0.9, c) + st.my * 0.5, Math.cos(ang) * camR);
      camera.lookAt(lerp(0, -1.1, c), lerp(-3.6, -1.35, c), 0);

      if (!st.opened && t > 1.55) { st.opened = true; if (opts.onOpen) opts.onOpen(); }
      renderer.render(scene, camera);
    }

    function resize() {
      var w = host.clientWidth || 1, h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);
    host.addEventListener('mousemove', function (e) {
      var r = host.getBoundingClientRect();
      st.tmx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      st.tmy = ((e.clientY - r.top) / r.height - 0.5) * -2;
    });

    this.play = function () { if (st.start >= 0) return; st.start = performance.now() / 1000; };  // une seule fois : ensuite la voile reste ouverte
    this.setActive = function (a) { st.active = a; if (a) st.last = 0; };
    this.tick = function (time) { if (st.active) frame(time); };
  }

  window.PCA_Canopy3D = Canopy3D;
})();
