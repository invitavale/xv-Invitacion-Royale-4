// =========================================================
// Entrada: puertas del palacio (imagen puerta.jpg)
// Se toca la corona; las hojas giran hacia adentro y se ve la portada.
// Para cambiar la puerta basta con reemplazar puerta.jpg por otra
// con la misma composición. El nombre se lee solo de la portada (.names).
// Avisa con eventos sobre #sobreIntro (los escucha JAVAB.js):
//   sobre:toque -> dentro del toque (ahí el teléfono permite sonido)
//   sobre:musica -> empiezan a abrirse   sobre:portada -> entran los textos
// =========================================================
(function () {
'use strict';
// Medidas de la imagen (de 0 a 1). Las franjas lisas se estiran para llenar
// cualquier pantalla sin deformar la corona ni las molduras de las esquinas.
const LINEA = 0.5;
const FILAS = [[0.082, 0.265], [0.513, 0.577], [0.727, 0.889]];
const COLS_IZQ = [[0.164, 0.299]], COLS_DER = [[0.701, 0.836]];
const CORONA = 0.342, PLACA = 0.808;

let gl3d = null;
const $ = (id) => document.getElementById(id);
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Devuelve tramos [origen, largo, destino, largo] que suman "total"
function tramos(ini, fin, franjas, px, total) {
    const liso = franjas.reduce((s, f) => s + f[1] - f[0], 0) * px;
    const k = Math.max(0.05, (total - ((fin - ini) * px - liso)) / liso);
    const out = []; let o = ini, d = 0;
    const pon = (hasta, e) => { const l = (hasta - o) * px * e; out.push([o, hasta - o, d, l]); d += l; o = hasta; };
    franjas.forEach(([a, b]) => { pon(a, 1); pon(b, k); });
    pon(fin, 1);
    return out;
}
const ubica = (ts, v) => { const t = ts.find(t => v <= t[0] + t[1]) || ts[ts.length - 1]; return t[2] + (v - t[0]) / t[1] * t[3]; };

function pinta(img, intro) {
    const W = intro.clientWidth, H = intro.clientHeight, iw = img.naturalWidth, ih = img.naturalHeight;
    if (!W || !H || !iw) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5), e = Math.min(W / iw, H / (ih * 0.8));
    const filas = tramos(0, 1, FILAS, ih * e, H);
    [['ptIzq', 0, LINEA, COLS_IZQ], ['ptDer', LINEA, 1, COLS_DER]].forEach(([id, a, b, franjas]) => {
        const c = $(id), w = W * 0.501;
        c.width = Math.round(w * dpr); c.height = Math.round(H * dpr);
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        tramos(a, b, franjas, iw * e, w).forEach(([sx, sw, dx, dw]) => filas.forEach(([sy, sh, dy, dh]) => {
            const x0 = Math.round(dx * dpr), x1 = Math.round((dx + dw) * dpr), y0 = Math.round(dy * dpr), y1 = Math.round((dy + dh) * dpr);
            if (x1 > x0 && y1 > y0) g.drawImage(img, sx * iw, sy * ih, sw * iw, sh * ih, x0, y0, x1 - x0, y1 - y0);
        }));
    });
    if (gl3d) gl3d.carga($('ptIzq'), $('ptDer'), W, H, dpr);
    intro.style.setProperty('--corona', ubica(filas, CORONA) + 'px');
    intro.style.setProperty('--placa', ubica(filas, PLACA) + 'px');
}

document.addEventListener('DOMContentLoaded', () => {
    const intro = $('sobreIntro');
    if (!intro) return;
    const avisa = (n) => intro.dispatchEvent(new CustomEvent(n));
    const nombre = document.querySelector('.hero-text .names');
    if (nombre) $('ptNombre').textContent = nombre.textContent.trim();

    try { gl3d = !quieto && window.Puerta3D ? window.Puerta3D($('ptGL')) : null; } catch (e) { gl3d = null; }
    if (!gl3d) intro.classList.add('sin-gl');
    $('ptGL').addEventListener('webglcontextlost', () => { if (!abierta) { gl3d = null; intro.classList.add('sin-gl'); } });

    const img = new Image();
    const repinta = () => { if (!abierta) pinta(img, intro); };
    let abierta = false;
    img.onload = repinta;
    img.src = 'puerta.jpg?v=2';
    window.addEventListener('resize', repinta);

    const abre = () => {
        if (abierta) return;
        abierta = true;
        window.scrollTo(0, 0);
        intro.classList.add('is-playing');
        intro.setAttribute('aria-label', 'Abriendo la invitación');
        avisa('sobre:toque');
        document.body.classList.add('pt-abre');
        if (gl3d) anima(gl3d);
        setTimeout(() => avisa('sobre:musica'), 700);
        if (!quieto) setTimeout(() => { destellos(3600); mariposas(); }, 1700);
        setTimeout(() => {
            document.body.classList.remove('sobre-activo');
            avisa('sobre:portada');
            intro.style.pointerEvents = 'none';
        }, quieto ? 700 : 3900);
        setTimeout(() => {
            ['sobreIntro', 'svVelo', 'svDestellos'].forEach(id => $(id)?.remove());
            document.querySelectorAll('.pt-mariposa').forEach(m => m.remove());
            document.body.classList.remove('pt-abre');
            window.removeEventListener('resize', repinta);
        }, 6200);
    };
    intro.addEventListener('click', abre);
    intro.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abre(); }
    });
});

// Movimiento: cede el seguro, las hojas pesadas toman impulso y frenan suave
const lim = (v) => Math.min(1, Math.max(0, v));
const suave = (v) => { v = lim(v); return v * v * v * (v * (v * 6 - 15) + 10); };
function angulo(t) {
    const cede = lim((t - .5) / .55);                       // golpecito del seguro, con rebote
    const a = 3 * (1 - Math.exp(-5.5 * cede) * Math.cos(9 * cede));
    const k = lim((t - 1.15) / 2.75);                       // arranca lento y frena largo
    const giro = Math.pow(k, 2.1) * (1 + 2.1 * (1 - k) * (1 + .55 * (1 - k))) ;
    return (a + 94 * Math.min(giro, 1.0)) * Math.PI / 180;
}
function anima(d) {
    const t0 = performance.now(), hero = document.querySelector('.hero-bg');
    hero.style.transition = 'none';
    requestAnimationFrame(function f(n) {
        const t = (n - t0) / 1000, av = suave((t - 2.0) / 2.3);
        d.dibuja(angulo(t), angulo(t - .07), av, suave((t - .4) / .8) * (1 - .75 * suave((t - 2.6) / 1.6)));
        hero.style.transform = `scale(${.93 + .07 * av})`;   // la portada se acerca al entrar
        if (t < 4.5) requestAnimationFrame(f);
        else { $('sobreIntro')?.style.setProperty('visibility', 'hidden'); hero.style.transform = hero.style.transition = ''; }
    });
}

// Mariposas que salen por la puerta
function mariposas() {
    const W = innerWidth, H = innerHeight;
    [[-.62, -.42, -24], [.6, -.5, 22], [-.55, .3, -14], [.62, .16, 18], [.08, -.62, 6]].forEach(([x, y, r], i) => {
        const m = new Image();
        m.src = 'mariposa.webp'; m.alt = ''; m.className = 'pt-mariposa';
        document.body.appendChild(m);
        const p = (a, b, s, g) => `translate(-50%,-50%) translate(${a * W}px,${b * H}px) scale(${s}) rotate(${g}deg)`;
        m.animate([
            { transform: p(0, 0, .15, 0), opacity: 0 },
            { transform: p(x * .3 + .05, y * .2 + .05, .6, -r), opacity: 1, offset: .3 },
            { transform: p(x * .62 - .04, y * .7, 1.05, r), opacity: 1, offset: .7 },
            { transform: p(x, y, 1.5, r * .5), opacity: 0 }
        ], { duration: 2900 + i * 170, delay: i * 130, easing: 'ease-in-out', fill: 'both' });
    });
}

// Destellos dorados
function destellos(dur) {
    const c = $('svDestellos'), g = c && c.getContext && c.getContext('2d');
    if (!g) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    c.width = w * dpr; c.height = h * dpr; g.scale(dpr, dpr);
    const s = document.createElement('canvas'); s.width = s.height = 32;
    const q = s.getContext('2d'), l = q.createRadialGradient(16, 16, 0, 16, 16, 16);
    l.addColorStop(0, 'rgba(255,248,225,1)'); l.addColorStop(.3, 'rgba(244,205,125,.6)'); l.addColorStop(1, 'rgba(230,180,90,0)');
    q.fillStyle = l; q.fillRect(0, 0, 32, 32);
    const ps = Array.from({ length: 60 }, () => {
        const a = Math.random() * 6.28, v = .02 + Math.random() * .1;
        return { x: w / 2 + (Math.random() - .5) * w * .25, y: h * .45 + (Math.random() - .5) * h * .5,
                 vx: Math.cos(a) * v, vy: Math.sin(a) * v - .02, r: 3 + Math.random() * 8, t: Math.random() * 1400, d: 1200 + Math.random() * 1200 };
    });
    const t0 = performance.now();
    requestAnimationFrame(function f(n) {
        const t = n - t0; g.clearRect(0, 0, w, h);
        ps.forEach(p => { const e = t - p.t; if (e < 0 || e > p.d) return;
            g.globalAlpha = Math.sin(Math.PI * e / p.d); g.drawImage(s, p.x + p.vx * e - p.r, p.y + p.vy * e - p.r, p.r * 2, p.r * 2); });
        if (t < dur) requestAnimationFrame(f); else g.clearRect(0, 0, w, h);
    });
}
})();
