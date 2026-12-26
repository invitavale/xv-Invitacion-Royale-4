// =========================================================
// Puertas en 3D real (WebGL): giro con peso, relieve y brillo del dorado,
// luz que sale de adentro, umbral con reflejo y cámara que entra.
// Lo usa puerta-intro.js. Si el teléfono no tiene WebGL, devuelve null
// y se queda la apertura sencilla de puerta-intro.css.
// =========================================================
window.Puerta3D = function (cv) {
'use strict';
const op = { alpha: true, antialias: true, premultipliedAlpha: true };
const g2 = cv.getContext('webgl2', op), gl = g2 || cv.getContext('webgl', op);
if (!gl) return null;

const VS = `
attribute vec2 a;                       // 0..1
uniform vec3 uEsc;                      // ancho, alto, distancia focal
uniform float uOjo, uAng, uLado, uTipo; // tipo: 0 hoja, 1 reflejo, 2 piso, 3 techo
varying vec2 v; varying vec3 p;
void main(){
  float W = uEsc.x, H = uEsc.y, cy = H * .04; vec3 q;
  if (uTipo < 1.5) {
    float l = W * .5 * a.x;             // desde la bisagra
    q = vec3(uLado * (W * .5 - l * cos(uAng)), H * (.5 - a.y), -l * sin(uAng));
    if (uTipo > .5) q.y = -H - q.y;
  } else {
    q = vec3((a.x - .5) * W * 1.6, uTipo < 2.5 ? -H * .5 : H * .5, -a.y * W * .56);
  }
  v = a; p = q;
  float w = uOjo - q.z;
  gl_Position = vec4(q.x * uEsc.z * 2. / W, ((q.y - cy) * uEsc.z + cy * w) * 2. / H, w * .9 - uEsc.z * .05, w);
}`;
const FS = `
precision highp float;
uniform sampler2D uTex; uniform vec2 uPx; uniform vec3 uEsc;
uniform float uOjo, uAng, uLado, uTipo, uLuz, uAngI, uAngD;
varying vec2 v; varying vec3 p;
float lum(vec2 u){ return dot(texture2D(uTex, u).rgb, vec3(.3,.59,.11)); }
void main(){
  float W = uEsc.x;
  if (uTipo > 1.5) {                    // piso y techo del umbral
    float hondo = -p.z / (W * .56), lado = p.x < 0. ? uAngI : uAngD;
    float dx = W * .5 - abs(p.x), a = atan(-p.z, max(dx, .001));
    float ao = smoothstep(0., .5, lado - a);
    vec3 base = uTipo < 2.5 ? vec3(.50,.30,.25) : vec3(.42,.21,.18);
    vec3 luz = vec3(1.,.80,.54) * (uTipo < 2.5 ? 1. : .45) * exp(-pow(p.x / (W * .30), 2.)) * (.25 + .75 * hondo) * uLuz;
    vec3 c = base * mix(.72, 1., ao) + luz * mix(.5, 1., ao) * .75;
    float al = (uTipo < 2.5 ? .72 : .80) * (1. - smoothstep(.2, 1., hondo));
    gl_FragColor = vec4(c * al, al); return;
  }
  vec2 u = uLado < 0. ? v : vec2(1. - v.x, v.y);
  vec3 t = texture2D(uTex, u).rgb;
  float gira = smoothstep(.01, .30, uAng), s = sin(uAng), c = cos(uAng);
  // relieve sacado de la propia imagen
  vec2 e = uPx * 1.6;
  vec2 d = vec2(lum(u + vec2(e.x,0.)) - lum(u - vec2(e.x,0.)), lum(u - vec2(0.,e.y)) - lum(u + vec2(0.,e.y)));
  vec3 n = normalize(vec3(-d * 1.5, 1.));
  // girar la normal con la hoja (la izquierda mira a la derecha al abrir)
  vec3 N = vec3(n.x * c - uLado * n.z * s, n.y, n.z * c + uLado * n.x * s);
  float metal = smoothstep(.54, .70, t.g / max(t.r, .01)) * smoothstep(.18, .5, t.r);
  vec3 V = normalize(vec3(0., 0., uOjo) - p);
  vec3 Lf = normalize(vec3(-.25, .55, 1.));                                   // luz del salón, de frente
  vec3 Ld = normalize(vec3(0., p.y * .35, -W * .75) - p);                     // luz de adentro
  float dif = mix(1., .30 + .70 * max(dot(N, Lf), 0.) / .86, gira);
  float cal = max(dot(N, Ld), 0.) * (.25 + .75 * v.x);
  float brF = pow(max(dot(N, normalize(Lf + V)), 0.), 38.);
  float brD = pow(max(dot(N, normalize(Ld + V)), 0.), 16.);
  vec3 col = t * dif;
  col += t * vec3(1.25,.92,.60) * cal * .95 * uLuz * gira;
  col += (vec3(1.,.80,.48) * brF * .30 + vec3(1.,.84,.56) * brD * .60 * uLuz) * mix(.10, 1., metal) * gira;
  col *= 1. - .55 * s * (1. - smoothstep(0., .30, v.x));                       // sombra en la bisagra
  float canto = smoothstep(.985, 1., v.x);                                    // canto que roza la luz
  col += vec3(1.,.78,.45) * canto * uLuz * smoothstep(.0, .06, uAng) * .8;
  col += vec3(1.,.72,.42) * pow(v.x, 9.) * uLuz * smoothstep(.0, .05, uAng) * (1. - smoothstep(.1, .8, uAng)) * .35;
  if (uTipo > .5) { float al = .6 * exp(-(1. - v.y) * 7.); gl_FragColor = vec4(col * al, al); return; }
  gl_FragColor = vec4(col, 1.);
}`;
const pr = gl.createProgram();
for (const [tp, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(tp); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    gl.attachShader(pr, s);
}
gl.linkProgram(pr);
if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
const la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
const U = {}; ['uEsc', 'uOjo', 'uAng', 'uLado', 'uTipo', 'uLuz', 'uPx', 'uAngI', 'uAngD'].forEach(n => U[n] = gl.getUniformLocation(pr, n));
gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
const tex = [gl.createTexture(), gl.createTexture()], px = [[1, 1], [1, 1]];
const an = gl.getExtension('EXT_texture_filter_anisotropic');
let W = 1, H = 1, F = 1;

return {
    carga(izq, der, w, h, dpr) {
        W = w; H = h; F = Math.max(h, w) * 1.05;
        dpr = Math.min(dpr, 2); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        gl.viewport(0, 0, cv.width, cv.height);
        [izq, der].forEach((c, i) => {
            gl.bindTexture(gl.TEXTURE_2D, tex[i]);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            if (g2) gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, g2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
            if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
            px[i] = [1 / c.width, 1 / c.height];
        });
        this.dibuja(0, 0, 0, 0);
    },
    // ángulos en radianes, avance de la cámara 0..1, luz de adentro 0..1
    dibuja(ai, ad, avance, luz) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform3f(U.uEsc, W, H, F); gl.uniform1f(U.uOjo, F - avance * W * .8);
        gl.uniform1f(U.uLuz, luz); gl.uniform1f(U.uAngI, ai); gl.uniform1f(U.uAngD, ad);
        const hoja = (tipo) => [[-1, ai], [1, ad]].forEach(([l, a], i) => {
            gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform2f(U.uPx, px[i][0], px[i][1]);
            gl.uniform1f(U.uTipo, tipo); gl.uniform1f(U.uLado, l); gl.uniform1f(U.uAng, a);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
        if (ai > 0 || ad > 0) {
            [2, 3].forEach(t => { gl.uniform1f(U.uTipo, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
            hoja(1);
        }
        hoja(0);
    }
};
};
