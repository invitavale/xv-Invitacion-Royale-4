// =========================================================
// Entrada con el video del sobre (la misma de Boda-Champ-n-3)
// Se toca para abrir; al terminar, la luz del video revela la portada.
// Avisa a la invitación con eventos sobre #sobreIntro:
//   sobre:toque    -> dentro del toque del invitado (ahí el teléfono permite sonido)
//   sobre:musica   -> segundo 5 del video: momento de que suene la música
//   sobre:portada  -> termina el video y entra la invitación
// Con data-mudo el video corre sin su sonido.
// =========================================================
(function () {
'use strict';
const MUSICA_EN = 5;

document.addEventListener('DOMContentLoaded', () => {
    const intro = document.getElementById('sobreIntro');
    const video = document.getElementById('sobreVideo');
    if (!intro || !video) return;
    const avisa = (n) => intro.dispatchEvent(new CustomEvent(n));
    let started = false, finished = false, conMusica = false, seguro;

    const musica = () => { if (!conMusica) { conMusica = true; avisa('sobre:musica'); } };
    const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(seguro);
        musica();
        const body = document.body;
        window.scrollTo(0, 0);
        body.classList.remove('sobre-activo');
        void body.offsetWidth;                       // que la animación arranque limpia
        body.classList.add('sobre-revela');
        avisa('sobre:portada');
        playSparkles(3200);
        setTimeout(() => {
            video.pause(); video.removeAttribute('src'); video.load();
            ['sobreIntro', 'svVelo', 'svDestellos'].forEach(id => document.getElementById(id)?.remove());
            body.classList.remove('sobre-revela');
        }, 4600);
    };
    const start = () => {
        if (started) return;
        started = true;
        intro.classList.add('is-playing');
        intro.setAttribute('aria-label', 'Abriendo la invitación');
        avisa('sobre:toque');
        video.muted = intro.hasAttribute('data-mudo');
        const p = video.play();
        if (p && p.catch) p.catch(() => { video.muted = true; video.play().catch(finish); });
        seguro = setTimeout(finish, 14000);          // si el video se traba, se entra igual
    };

    intro.addEventListener('click', start);
    intro.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); }
    });
    video.addEventListener('timeupdate', () => { if (started && video.currentTime >= MUSICA_EN) musica(); });
    video.addEventListener('playing', () => {
        clearTimeout(seguro);
        seguro = setTimeout(finish, ((video.duration || 8) - video.currentTime + 2.5) * 1000);
    });
    video.addEventListener('ended', finish);
    video.addEventListener('error', () => { if (started) finish(); });
});

// Destellos dorados que flotan durante la transición
function playSparkles(duration) {
    const canvas = document.getElementById('svDestellos');
    if (!canvas || !canvas.getContext) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const count = Math.round(Math.min(70, Math.max(35, (w * h) / 12000)));
    const parts = Array.from({ length: count }, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.25 + Math.random() * 1.1;
        return {
            x: w / 2 + (Math.random() - 0.5) * w * 0.35,
            y: h * 0.46 + (Math.random() - 0.5) * h * 0.25,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.5,
            r: 0.8 + Math.random() * 2.2,
            delay: Math.random() * 600,
            life: 1400 + Math.random() * 1600,
            hue: 38 + Math.random() * 10
        };
    });

    const t0 = performance.now();
    const frame = (now) => {
        const t = now - t0;
        ctx.clearRect(0, 0, w, h);
        parts.forEach(p => {
            const age = t - p.delay;
            if (age < 0 || age > p.life) return;
            const k = age / p.life;
            const alpha = Math.sin(Math.PI * k) * 0.9;
            const x = p.x + p.vx * age * 0.06;
            const y = p.y + p.vy * age * 0.06;
            const glow = ctx.createRadialGradient(x, y, 0, x, y, p.r * 4);
            glow.addColorStop(0, `hsla(${p.hue}, 80%, 85%, ${alpha})`);
            glow.addColorStop(0.4, `hsla(${p.hue}, 70%, 60%, ${alpha * 0.45})`);
            glow.addColorStop(1, `hsla(${p.hue}, 70%, 55%, 0)`);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, p.r * 4, 0, Math.PI * 2);
            ctx.fill();
        });
        if (t < duration) requestAnimationFrame(frame);
        else ctx.clearRect(0, 0, w, h);
    };
    requestAnimationFrame(frame);
}
})();
