/* =====================================================================
   PCA · WebGL — deux shaders plein écran, sans dépendance.
   1. CLOUDS : traversée de nuages en zoom infini (séquence du saut)
   2. TOPO   : carte topographique animée (zones de saut)
   ===================================================================== */
(function () {
  'use strict';

  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

  var NOISE = [
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}',
    'const mat2 M=mat2(1.6,1.2,-1.2,1.6);',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=M*p;a*=.5;}return v;}',
    'float fbm3(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*noise(p);p=M*p;a*=.5;}return v;}'
  ].join('\n');

  var CLOUDS = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uTime,uProg,uDensity,uEdge,uWarm,uFlat;uniform vec2 uMouse;',
    NOISE,
    'void main(){',
    '  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;',
    '  uv+=uMouse*.035;',
    '  float a=0.,sh=0.;',
    '  float th=mix(.64,.30,uDensity);',
    '  for(int i=0;i<4;i++){',
    '    float fi=float(i);',
    '    float z=fract(fi*.25+uProg*1.5);',
    '    float sc=mix(3.4,.16,z*z);',
    '    float fade=smoothstep(0.,.28,z)*(1.-smoothstep(.72,1.,z));',
    '    vec2 q=uv*sc+vec2(fi*7.31,fi*3.17)+vec2(uTime*.011,uTime*.005);',
    '    float d=fbm(q);',
    '    float c=smoothstep(th,th+.3,d)*fade;',
    '    float s=fbm3(q*2.3+5.);',
    '    sh=mix(sh,s,c*(1.-a));',
    '    a+=c*(1.-a);',
    '  }',
    '  float edge=smoothstep(.22,.95,length(uv*vec2(.78,1.)));',
    '  a*=mix(1.,edge,uEdge)*clamp(uDensity*1.7,0.,1.);',
    '  a=mix(a,1.,smoothstep(.74,1.,uDensity));',
    '  vec3 lo=vec3(.83,.875,.95),hi=vec3(.99,.99,.995);',
    '  vec3 col=mix(lo,hi,smoothstep(.25,.75,sh));',
    '  col=mix(col,col*vec3(1.,.9,.78)+vec3(.04,.02,0.),uWarm*.75);',
    '  col=mix(col,vec3(.965,.976,.988),uFlat*smoothstep(.55,1.,uDensity));',
    '  gl_FragColor=vec4(col*a,a);',
    '}'
  ].join('\n');

  var TOPO = [
    '#extension GL_OES_standard_derivatives : enable',
    'precision highp float;',
    'uniform vec2 uRes,uMouse,uRidge;uniform float uTime,uLens;',
    NOISE,
    'float height(vec2 f){',
    '  vec2 uv=f/uRes.y;',
    '  float h=fbm(uv*2.3+vec2(3.1,7.7))*.95;',
    '  vec2 q=(f-uRidge)/uRes.y;',
    '  h+=.62*exp(-(q.x*q.x*13.+q.y*q.y*170.));',
    '  vec2 r=q+vec2(.04,.02);',
    '  h+=.22*exp(-dot(r,r)*55.);',
    '  return h;',
    '}',
    'void main(){',
    '  vec2 f=gl_FragCoord.xy;',
    '  float h=height(f);',
    '  float v=h*26.-uTime*.07;',
    '  float d=abs(fract(v+.5)-.5);',
    '  float w=fwidth(v);',
    '  float line=1.-smoothstep(0.,w*1.15,d);',
    '  float vm=v/5.;',
    '  float dm=abs(fract(vm+.5)-.5);',
    '  float wm=fwidth(vm);',
    '  float major=1.-smoothstep(0.,wm*1.7,dm);',
    '  float md=length(f-uMouse)/uRes.y;',
    '  float lens=smoothstep(.34,0.,md)*uLens;',
    '  vec3 bg=vec3(.043,.153,.275)+vec3(.02,.035,.05)*h;',
    '  vec3 paper=vec3(.93,.95,.97),org=vec3(.42,.74,.98);',
    '  vec3 lc=mix(paper,org,smoothstep(0.,.65,lens));',
    '  float inten=line*(.075+.55*lens)+major*(.17+.55*lens);',
    '  vec2 uv=f/uRes;',
    '  float vig=smoothstep(0.,.14,uv.y)*smoothstep(1.,.86,uv.y)*smoothstep(1.,.9,uv.x);',
    '  gl_FragColor=vec4(bg+lc*inten*vig,1.);',
    '}'
  ].join('\n');

  function Quad(canvas, frag, opts) {
    opts = opts || {};
    this.ok = false;
    this.canvas = canvas;
    this.scale = opts.scale || 1;
    this.maxDpr = opts.maxDpr || 1.5;
    if (!canvas) return;
    var gl = canvas.getContext('webgl', {
      alpha: opts.alpha !== false, premultipliedAlpha: true, antialias: false,
      depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance'
    });
    if (!gl) return;
    if (opts.derivatives && !gl.getExtension('OES_standard_derivatives')) return;
    var vs = this._sh(gl, gl.VERTEX_SHADER, VERT), fs = this._sh(gl, gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.gl = gl; this.prog = prog; this.u = {};
    this.w = 1; this.h = 1; this.dpr = 1;
    this.ok = true;
    this.resize();
  }
  Quad.prototype._sh = function (gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  Quad.prototype.loc = function (n) {
    if (!(n in this.u)) this.u[n] = this.gl.getUniformLocation(this.prog, n);
    return this.u[n];
  };
  Quad.prototype.f1 = function (n, v) { this.gl.uniform1f(this.loc(n), v); return this; };
  Quad.prototype.f2 = function (n, a, b) { this.gl.uniform2f(this.loc(n), a, b); return this; };
  Quad.prototype.resize = function () {
    if (!this.ok) return;
    var dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr) * this.scale;
    var w = Math.max(2, Math.round(this.canvas.clientWidth * dpr));
    var h = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
    if (w !== this.w || h !== this.h) {
      this.canvas.width = w; this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
      this.w = w; this.h = h;
    }
    this.dpr = dpr;
    this.f2('uRes', w, h);
  };
  Quad.prototype.draw = function () { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); };
  Quad.prototype.clear = function () { this.gl.clearColor(0, 0, 0, 0); this.gl.clear(this.gl.COLOR_BUFFER_BIT); };

  window.PCA_GL = { Quad: Quad, CLOUDS: CLOUDS, TOPO: TOPO };
})();
