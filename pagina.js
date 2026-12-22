(() => {
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CLARIM = '221,189,132', SEDA = '201,189,176', VINHO = '91,22,36';

  // Ajusta o canvas ao tamanho real na tela
  function medir(cv, r = cv.getBoundingClientRect()) {
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
    return { c, w: r.width, h: r.height };
  }

  /* ---------- Som: corda dedilhada, só depois que a pessoa liga ---------- */
  // Linhas da clave de sol, de cima para baixo: fá, ré, si, sol, mi
  const NOTAS = [698.46, 587.33, 493.88, 392, 329.63];
  let audio = null, ligado = false;
  const guardadas = {};
  function tocar(i, forca) {
    if (!ligado || !audio) return;
    if (!guardadas[i]) {
      const sr = audio.sampleRate, n = Math.round(sr / (NOTAS[i] / 2)), dados = new Float32Array(sr * 2);
      for (let k = 0; k < n; k++) dados[k] = Math.random() * 2 - 1;
      for (let k = n + 1; k < dados.length; k++) dados[k] = (dados[k - n] + dados[k - n - 1]) * 0.4985;
      const b = audio.createBuffer(1, dados.length, sr); b.copyToChannel(dados, 0); guardadas[i] = b;
    }
    const f = audio.createBufferSource(), g = audio.createGain(), lp = audio.createBiquadFilter();
    f.buffer = guardadas[i]; lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.gain.setValueAtTime(0.16 * forca, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, audio.currentTime + 1.9);
    f.connect(lp).connect(g).connect(audio.destination); f.start();
  }
  const botaoSom = document.getElementById('som');
  botaoSom.addEventListener('click', () => {
    ligado = !ligado;
    if (ligado) { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); }
    botaoSom.setAttribute('aria-pressed', ligado);
    if (ligado) [4, 3, 2, 1, 0].forEach((i, k) => setTimeout(() => puxar(i, 0.2 + k * 0.15, 1), k * 130));
  });

  /* ---------- Abertura: cinco cordas ---------- */
  const cv = document.getElementById('cordas'), nome = document.querySelector('.nome');
  let P, ys = [], rodando = false, visivel = true;
  const cordas = NOTAS.map(() => ({ a: 0, p: 0.5, t0: 0 }));
  function posicionar(r, n) {
    P = medir(cv, r);
    const meio = n.top - r.top + n.height * 0.55, vao = Math.max(24, n.height * 0.19);
    ys = [-2, -1, 0, 1, 2].map(k => meio + k * vao);
    desenhar(performance.now());
  }
  function puxar(i, p, forca) {
    const s = cordas[i];
    s.a = Math.min(1, forca); s.p = Math.max(0.06, Math.min(0.94, p)); s.t0 = performance.now();
    tocar(i, s.a);
    if (!rodando && !parado && visivel) { rodando = true; requestAnimationFrame(quadro); }
  }
  function desenhar(agora) {
    const { c, w, h } = P; c.clearRect(0, 0, w, h);
    let viva = false;
    cordas.forEach((s, i) => {
      const t = (agora - s.t0) / 1000, amp = parado ? 0 : s.a * 19 * Math.exp(-t * 1.5);
      if (amp > 0.12) viva = true;
      c.beginPath();
      if (amp <= 0.12) { c.moveTo(0, ys[i]); c.lineTo(w, ys[i]); }
      else for (let x = 0; x <= w + 8; x += 8) {
        let y = 0;
        for (let n = 1; n <= 5; n++) y += Math.sin(n * Math.PI * s.p) / (n * n) * Math.sin(n * Math.PI * x / w) * Math.cos(t * n * (30 + (4 - i) * 5)) * Math.exp(-t * n * 0.35);
        x ? c.lineTo(x, ys[i] + y * amp) : c.moveTo(0, ys[i]);
      }
      c.lineWidth = 1.2 + (i * 0.22); c.strokeStyle = `rgba(${VINHO},${0.6 + Math.min(0.4, amp / 14)})`; c.stroke();
    });
    return viva;
  }
  function quadro(agora) {
    if (visivel && desenhar(agora)) requestAnimationFrame(quadro); else rodando = false;
  }
  let antes = null;
  function passar(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (antes && y >= 0 && y <= r.height) {
      const passo = Math.min(1, 0.35 + Math.abs(y - antes) / 60);
      ys.forEach((ly, i) => { if ((antes - ly) * (y - ly) < 0) puxar(i, x / r.width, passo); });
    }
    antes = y;
  }
  const abertura = document.querySelector('.abertura');
  abertura.addEventListener('pointermove', passar, { passive: true });
  abertura.addEventListener('pointerleave', () => { antes = null; });
  abertura.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button')) return;
    const r = cv.getBoundingClientRect(), y = e.clientY - r.top;
    const i = ys.reduce((m, ly, k) => Math.abs(ly - y) < Math.abs(ys[m] - y) ? k : m, 0);
    if (Math.abs(ys[i] - y) < 40) puxar(i, (e.clientX - r.left) / r.width, 0.9);
    antes = y;
  }, { passive: true });
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }).observe(abertura);
  // As letras pousam e as cordas respondem
  if (!parado) [0, 1, 2, 3, 4].forEach(i => setTimeout(() => puxar(i, 0.14 + i * 0.18, 0.7), 420 + i * 120));

  /* ---------- Corredor: as cordas viram o caminho até o altar ---------- */
  const sec = document.querySelector('.corredor'), nv = document.getElementById('nave');
  let N, naTela = false, laco = false, etapa = 0, fimTexto = 0;
  const vida = [0, 0, 0, 0, 0]; let luz = 0;
  const ORDEM = [0, 4, 1, 3, 2]; // qual linha acende em cada etapa; a do meio é a última
  const NOMES = ['Piano', 'Violoncelo', 'Violino', 'Vozes', 'Clarins'];
  function lerRolagem() {
    if (parado) return;
    const r = sec.getBoundingClientRect(), p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
    const nova = Math.min(5, 1 + Math.floor(p * 5.3));
    if (nova !== etapa) {
      if (nova > etapa && naTela) tocar(ORDEM[nova - 1], 0.8); // com o som ligado, cada entrada soa
      etapa = nova; sec.dataset.etapa = nova;
    }
  }
  function nave(agora) {
    const { c, w, h } = N, estreito = w < 820, t = agora / 1000;
    c.clearRect(0, 0, w, h);
    const fx = w * (estreito ? 0.5 : 0.68), arcoH = h * (estreito ? 0.13 : 0.21), arcoW = arcoH * 0.56;
    const fy = estreito ? Math.min(h * 0.68, Math.max(h * 0.55, fimTexto + 18 + arcoH)) : h * 0.4; // a porta nunca encosta no texto
    // clarão da porta
    const raio = Math.max(w, h) * (0.16 + luz * 0.42), g = c.createRadialGradient(fx, fy - arcoH * 0.4, 0, fx, fy - arcoH * 0.4, raio);
    g.addColorStop(0, `rgba(${CLARIM},${0.12 + luz * 0.5})`); g.addColorStop(0.3, `rgba(150,104,48,${0.07 + luz * 0.42})`); g.addColorStop(1, 'rgba(110,76,34,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // porta em arco
    c.beginPath(); c.moveTo(fx - arcoW / 2, fy); c.lineTo(fx - arcoW / 2, fy - arcoH * 0.62);
    c.quadraticCurveTo(fx - arcoW / 2, fy - arcoH * 0.9, fx, fy - arcoH);
    c.quadraticCurveTo(fx + arcoW / 2, fy - arcoH * 0.9, fx + arcoW / 2, fy - arcoH * 0.62);
    c.lineTo(fx + arcoW / 2, fy); c.closePath();
    c.fillStyle = `rgba(244,239,230,${0.06 + luz * 0.9})`; c.fill();
    c.strokeStyle = `rgba(${CLARIM},.75)`; c.lineWidth = 1.2; c.stroke();
    // cinco linhas
    const abre = estreito ? 0.36 : 0.235;
    for (let i = 0; i < 5; i++) {
      const bx = fx + (i - 2) * w * abre, ax = fx + (i - 2) * arcoW * 0.25, L = Math.hypot(bx - ax, h - fy);
      const nx = (h - fy) / L, ny = -(bx - ax) / L, v = vida[i];
      c.beginPath();
      for (let k = 0; k <= 90; k++) {
        const u = k / 90, prof = u * u;
        const onda = parado ? 0 : v * prof * (estreito ? 11 : 17) * Math.sin(k * (0.42 + i * 0.05) / (0.35 + u) - t * (5 + i * 0.6)) * (0.75 + 0.25 * Math.sin(t * 1.3 + i));
        const x = ax + (bx - ax) * u + nx * onda, y = fy + (h - fy) * u + ny * onda;
        k ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.lineWidth = 1 + v * 1.5; c.strokeStyle = v > 0.02 ? `rgba(${CLARIM},${0.3 + v * 0.7})` : `rgba(${SEDA},.3)`; c.stroke();
    }
    // nome de cada som ao pé da sua linha
    c.font = `400 ${estreito ? 18 : 23}px "Bona Nova",Georgia,serif`; c.textAlign = 'center';
    ORDEM.forEach((i, e) => {
      if (vida[i] < 0.05) return;
      const bx = fx + (i - 2) * w * abre, ax = fx + (i - 2) * arcoW * 0.25, larg = c.measureText(NOMES[e]).width + 22;
      let u = estreito ? [0.42, 0.62, 0.78, 0.62, 0.42][i] : [0.6, 0.74, 0.86, 0.74, 0.6][i];
      // a etiqueta sobe pela linha até caber inteira na tela
      if (bx > ax) u = Math.min(u, (w - larg / 2 - 10 - ax) / (bx - ax));
      if (bx < ax) u = Math.min(u, (ax - larg / 2 - 10) / (ax - bx));
      const x = ax + (bx - ax) * u, y = fy + (h - fy) * u;
      c.globalAlpha = vida[i];
      c.fillStyle = '#14100E'; c.beginPath(); c.roundRect(x - larg / 2, y - 18, larg, 34, 17); c.fill();
      c.fillStyle = '#F4EFE6'; c.fillText(NOMES[e], x, y + 6); c.globalAlpha = 1;
    });
  }
  let ultimo = 0;
  function andar(agora) {
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    const k = 1 - Math.exp(-dt * 3.2);
    ORDEM.forEach((i, e) => { vida[i] += ((etapa > e ? 1 : 0) - vida[i]) * k; });
    luz += ((etapa >= 5 ? 1 : 0) - luz) * k * 0.8;
    nave(agora);
    if (naTela) requestAnimationFrame(andar); else laco = false;
  }
  function tudoAceso() { vida.fill(1); luz = 1; nave(0); }
  addEventListener('scroll', lerRolagem, { passive: true });
  new IntersectionObserver(([e]) => {
    naTela = e.isIntersecting;
    if (naTela && !laco && !parado) { laco = true; ultimo = performance.now(); lerRolagem(); requestAnimationFrame(andar); }
  }, { rootMargin: '25% 0px' }).observe(sec);

  /* ---------- Medidas ---------- */
  let voltaFaixa = 0;
  function refazer() {
    const [a, b, d, m] = [cv, nome, nv, document.querySelector('.momentos')].map(e => e.getBoundingClientRect());
    fimTexto = parado ? 0 : m.bottom - d.top; posicionar(a, b); N = medir(nv, d); voltaFaixa = 0; if (parado) tudoAceso(); else { lerRolagem(); if (naTela) nave(performance.now()); } }
  let largura = 0;
  addEventListener('resize', () => { if (innerWidth !== largura || innerWidth > 820) { largura = innerWidth; refazer(); } });
  refazer();
  document.fonts.ready.then(refazer);

  /* ---------- Foto que falhou por queda de internet: tenta de novo ---------- */
  function insistir(img) {
    if (img.dataset.vezes >= 3) return;
    img.dataset.vezes = +(img.dataset.vezes || 0) + 1;
    setTimeout(() => { img.src = img.src; }, 1500 * img.dataset.vezes);
  }
  addEventListener('error', e => { if (e.target instanceof HTMLImageElement) insistir(e.target); }, true);
  document.querySelectorAll('img').forEach(i => { if (i.complete && i.src && !i.naturalWidth) insistir(i); });
  // Baixa e prepara cada foto duas telas antes, para já estar pronta quando a pessoa chega
  const prepara = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    prepara.unobserve(e.target); e.target.loading = 'eager'; e.target.decode().catch(() => {});
  }), { rootMargin: '200% 0px' });
  document.querySelectorAll('.album img,.maos img,.tela-rep img,.eventos img,.vitrine img').forEach(i => prepara.observe(i));

  /* ---------- Vídeos: só carregam o YouTube quando alguém toca ---------- */
  let aberto = null;
  function fechar() {
    if (!aberto) return;
    aberto.querySelector('iframe')?.remove();
    aberto.querySelector('.tela button').hidden = false;
    aberto = null; tocando('');
  }
  function abrir(cartao, id = cartao.dataset.video) {
    fechar();
    const f = document.createElement('iframe'), b = cartao.querySelector('.tela button');
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
    f.title = b.getAttribute('aria-label').replace('Assistir: ', 'Vídeo: ');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    cartao.querySelector('.tela').append(f);
    b.hidden = true; aberto = cartao; f.focus({ preventScroll: true });
  }
  document.querySelectorAll('.cartao .tela button').forEach(b => b.addEventListener('click', () => abrir(b.closest('.cartao'))));
  document.querySelectorAll('.cartao figcaption').forEach(l => l.addEventListener('click', () => abrir(l.closest('.cartao'))));

  /* ---------- Repertório: ouvir, escolher e levar para o pedido ---------- */
  const telaRep = document.querySelector('.tela-rep'), folha = document.getElementById('folha');
  const ouves = [...document.querySelectorAll('[data-ouve],[data-parte]')], pores = [...document.querySelectorAll('.por')];
  function tocando(id) { ouves.forEach(b => b.setAttribute('aria-pressed', (b.dataset.ouve || b.dataset.parte) === id)); }
  ouves.forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.ouve || b.dataset.parte;
    if (b.getAttribute('aria-pressed') === 'true') return fechar();
    const botao = telaRep.querySelector('.tela button'), rotulo = botao.getAttribute('aria-label');
    botao.setAttribute('aria-label', 'Assistir: ' + (b.dataset.ouve ? b.innerText.trim() : 'Como escolher as músicas, parte ' + b.textContent));
    abrir(telaRep, id); botao.setAttribute('aria-label', rotulo); tocando(id);
    telaRep.scrollIntoView({ block: 'nearest', behavior: parado ? 'auto' : 'smooth' });
  }));
  pores.forEach(b => b.addEventListener('click', () => {
    const campo = folha.elements[b.dataset.momento], por = campo.value !== b.dataset.musica;
    const alvo = b.closest('details').querySelector('summary b');
    if (por && !parado) {
      const de = b.parentElement.querySelector('.ouvir > span').getBoundingClientRect(), ate = alvo.getBoundingClientRect(), v = document.createElement('span');
      v.className = 'voa'; v.textContent = b.dataset.musica; v.style.left = de.left + 'px'; v.style.top = de.top + 'px'; document.body.append(v);
      const dx = ate.right - v.offsetWidth - de.left, dy = ate.top - de.top;
      v.animate([{ transform: 'none', opacity: .2 }, { transform: `translate(${dx * .4}px,${dy * .5 - 18}px)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px)`, opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => v.remove();
    }
    campo.value = por ? b.dataset.musica : ''; tocar(2, .6);
    setTimeout(escrever, por && !parado ? 440 : 0);
  }));
  const minha = document.getElementById('minha-entrada');
  minha.addEventListener('input', () => { folha.elements['Sua entrada'].value = minha.value; escrever(); });
  function refletir() {
    let n = 0;
    document.querySelectorAll('[data-de]').forEach(b => {
      const v = folha.elements[b.dataset.de].value.trim(); if (v) n++;
      b.textContent = v || (b.dataset.de === 'Sua entrada' ? 'a sua música' : 'a escolher'); b.classList.toggle('tem', !!v);
    });
    pores.forEach(b => { const sim = folha.elements[b.dataset.momento].value.trim() === b.dataset.musica; b.setAttribute('aria-pressed', sim); b.textContent = sim ? 'No programa' : 'Pôr no programa'; b.setAttribute('aria-label', `${sim ? 'No programa' : 'Pôr no programa'}: ${b.dataset.musica}`); });
    if (document.activeElement !== minha) minha.value = folha.elements['Sua entrada'].value;
    document.getElementById('levar').textContent = n ? `Pedir orçamento com ${n === 1 ? '1 música' : n + ' músicas'}` : 'Pedir orçamento';
  }

  /* ---------- Fita: arrastar com o mouse, com embalo ---------- */
  const fita = document.querySelector('.fita');
  let pega = null, vel = 0;
  fita.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button) return;
    pega = { x: e.clientX, s: fita.scrollLeft, ux: e.clientX, ut: e.timeStamp, andou: false }; vel = 0;
  });
  addEventListener('pointermove', e => {
    if (!pega) return;
    const d = e.clientX - pega.x;
    if (Math.abs(d) > 6 && !pega.andou) { pega.andou = true; fita.classList.add('puxando'); }
    if (!pega.andou) return;
    fita.scrollLeft = pega.s - d;
    const dt = Math.max(1, e.timeStamp - pega.ut);
    vel = 0.7 * (e.clientX - pega.ux) / dt + 0.3 * vel; pega.ux = e.clientX; pega.ut = e.timeStamp;
  });
  function soltar(e) {
    if (!pega) return;
    const andou = pega.andou, parou = e.timeStamp - pega.ut > 80; pega = null;
    if (!andou) return;
    addEventListener('click', c => { c.preventDefault(); c.stopPropagation(); }, { capture: true, once: true });
    setTimeout(() => fita.classList.remove('puxando'), 0);
    if (parado || parou) return;
    let v = vel * 16, antes = 0;
    requestAnimationFrame(function vai(t) {
      if (pega || Math.abs(v) < 0.3) return;
      const k = antes ? Math.min(3, (t - antes) / 16) : 1; antes = t;
      fita.scrollLeft -= v * k; v *= Math.pow(0.945, k); requestAnimationFrame(vai);
    });
  }
  addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  fita.addEventListener('wheel', () => { vel = 0; }, { passive: true });

  /* ---------- Formações: as notas se rearrumam na pauta ---------- */
  const F = JSON.parse(document.getElementById('dados-formacoes').textContent);
  const SONS = { voz: ['Voz', 0.5], voz2: ['Voz', 1], voz3: ['Voz', 1.5], violino: ['Violino', 1], violino2: ['Violino', 2], sax: ['Sax', 1.5], sanfona: ['Sanfona', 2], teclado: ['Teclado', 3], violao: ['Violão', 3], piano: ['Piano', 3], bateria: ['Bateria', 4] };
  const pauta = document.getElementById('pauta'), notas = {};
  for (const [k, [nomeNota, linha]] of Object.entries(SONS)) {
    const n = document.createElement('div'); n.className = 'nota'; n.style.setProperty('--l', linha); n.style.setProperty('--x', 50);
    n.innerHTML = `<i></i><span>${nomeNota}</span>`; pauta.append(n); notas[k] = n;
  }
  const vitrine = document.querySelector('.vitrine'), texto = document.getElementById('formacao-texto'), selecao = document.querySelector('[name=formacao]');
  let atual = 'voz-piano', pedido = 0;
  async function mostrar(k, inicio) {
    const f = F[k], vez = ++pedido; atual = k;
    for (const [s, n] of Object.entries(notas)) {
      const p = f.notas.indexOf(s); n.classList.toggle('toca', p >= 0);
      if (p >= 0) n.style.setProperty('--x', (p + 0.5) * 100 / f.notas.length);
    }
    texto.textContent = f.texto;
    if (inicio) return;
    if (aberto === vitrine) fechar();
    vitrine.dataset.video = f.foto.split('/')[0];
    const b = vitrine.querySelector('.tela button'), nova = new Image();
    b.setAttribute('aria-label', 'Assistir: ' + f.nome);
    nova.src = `https://i.ytimg.com/vi_webp/${f.foto}.webp`; nova.alt = ''; nova.draggable = false; nova.className = 'nova';
    try { await nova.decode(); } catch {}
    if (vez !== pedido) return;
    const velhas = [...b.querySelectorAll('img')];
    velhas.at(-1).after(nova);
    setTimeout(() => velhas.forEach(v => v.remove()), parado ? 0 : 720);
    if (parado) nova.classList.remove('nova'); else nova.addEventListener('animationend', () => nova.classList.remove('nova'), { once: true });
  }
  document.querySelectorAll('[name=formacao-lista]').forEach(r => r.addEventListener('change', () => { mostrar(r.value); tocar(2, 0.6); r.parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: parado ? 'auto' : 'smooth' }); }));
  const marcada = document.querySelector('[name=formacao-lista]:checked');
  mostrar(marcada.value, marcada.value === 'voz-piano');
  document.getElementById('ouvir-formacao').addEventListener('click', () => { abrir(vitrine); vitrine.scrollIntoView({ block: 'nearest', behavior: parado ? 'auto' : 'smooth' }); });
  document.getElementById('usar-formacao').addEventListener('click', () => { selecao.value = F[atual].nome; escrever(); });

  /* ---------- Faixa dos instrumentos: acelera com a rolagem e para sozinha segundos depois ---------- */
  const faixa = document.querySelector('.esteira-anda');
  if (!parado) {
    let x = 0, yAntes = scrollY, giro = 0, vista = false, t0 = 0, mexeu = 0;
    const passo = t => {
      const dt = Math.min(50, t - t0); t0 = t;
      const dy = scrollY - yAntes; yAntes = scrollY; if (dy) mexeu = t;
      giro += (Math.max(-26, Math.min(26, dy)) - giro) * 0.09;
      x -= dt * 0.045 * Math.max(0, Math.min(1, (4200 - (t - mexeu)) / 1200)) + giro * 0.55;
      const volta = voltaFaixa || (voltaFaixa = faixa.scrollWidth / 3); x = ((x % volta) - volta) % volta;
      faixa.style.transform = `translate3d(${x}px,0,0) skewX(${(-giro * 0.35).toFixed(2)}deg)`;
      if (vista) requestAnimationFrame(passo);
    };
    new IntersectionObserver(([e]) => { const antes = vista; vista = e.isIntersecting; if (vista && !antes) { t0 = mexeu = performance.now(); yAntes = scrollY; requestAnimationFrame(passo); } }).observe(faixa.parentElement);
  }

  /* ---------- História: o texto se preenche com a rolagem ---------- */
  const historia = document.querySelector('.historia'), termos = [...historia.children];
  if (!parado) {
    historia.classList.add('lendo');
    const ler = () => {
      const r = historia.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < -200) return;
      const p = (innerHeight * 0.86 - r.top) / (r.height + innerHeight * 0.36), ate = p * termos.length;
      termos.forEach((t, i) => t.classList.toggle('lida', i < ate));
    };
    addEventListener('scroll', ler, { passive: true }); ler();
  }

  /* ---------- Casais: o caderno vira a página ---------- */
  const caderno = document.querySelector('.caderno'), viras = [...caderno.querySelectorAll('.vira')], faces = [...caderno.querySelectorAll('.face')];
  const idx = [...document.querySelectorAll('.indice button')], virar = document.querySelector('.virar');
  let pag = 0;
  function irPara(n, inicio) {
    const passo = n > pag ? 1 : -1, muda = viras.filter((v, i) => (i < n) !== v.classList.contains('foi'));
    if (passo < 0) muda.reverse();
    viras.forEach(v => v.style.removeProperty('--d')); muda.forEach((v, k) => v.style.setProperty('--d', k * .11 + 's'));
    pag = n; caderno.classList.remove('acena');
    viras.forEach(v => v.classList.remove('gira')); if (!inicio) void caderno.offsetWidth;
    viras.forEach((v, i) => { v.classList.toggle('gira', muda.includes(v) && !inicio); v.classList.toggle('foi', i < n); });
    faces.forEach(f => { const sim = +f.dataset.p === n; f.classList.toggle('atual', sim); f.inert = !sim; });
    idx.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    virar.textContent = n === viras.length ? 'Voltar à primeira' : 'Virar a página';
    if (inicio) return;
    const b = idx[n], fila = b.parentElement;
    if (fila.scrollWidth > fila.clientWidth) fila.scrollTo({ left: b.offsetLeft - 20, behavior: parado ? 'auto' : 'smooth' });
    tocar(n % 5, .5);
  }
  caderno.classList.add('viva'); irPara(0, true);
  idx.forEach((b, i) => b.addEventListener('click', () => irPara(i)));
  virar.addEventListener('click', () => irPara(pag === viras.length ? 0 : pag + 1));
  let dedo = null;
  caderno.addEventListener('pointerdown', e => { dedo = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null; });
  addEventListener('pointerup', e => {
    if (!dedo) return;
    const dx = e.clientX - dedo[0], dy = e.clientY - dedo[1]; dedo = null;
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy)) return;
    const n = pag + (dx < 0 ? 1 : -1); if (n >= 0 && n <= viras.length) irPara(n);
  });
  addEventListener('pointercancel', () => { dedo = null; });
  function aoVer(el, faz, parte) {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); faz(); } }, { threshold: parte }); o.observe(el);
  }
  if (!parado) aoVer(caderno, () => { if (!pag) caderno.classList.add('acena'); }, .6);

  /* ---------- Rodapé: a marca é escrita sobre a pauta, e as cordas respondem ---------- */
  const assina = document.querySelector('.assina');
  if (!parado) aoVer(assina, () => {
    assina.classList.add('escreve');
    const ls = [...assina.querySelectorAll('.linhas path')], t0 = performance.now();
    requestAnimationFrame(function treme(t) {
      const s = (t - t0) / 1000;
      ls.forEach((l, i) => { const y = 10 + i * 20, a = Math.max(0, s - i * .12); l.setAttribute('d', s > 3 ? `M0 ${y}H1000` : `M0 ${y}Q500 ${y + 26 * Math.exp(-a * 2.2) * Math.sin(a * 34)} 1000 ${y}`); });
      if (s <= 3) requestAnimationFrame(treme);
    });
  }, .5);

  /* ---------- Dúvidas: a linha de cada pergunta é uma corda ---------- */
  document.querySelectorAll('.duvidas details').forEach(d => {
    const linha = d.querySelector('.corda path');
    d.querySelector('summary').addEventListener('click', () => {
      if (parado) return;
      tocar(3, 0.5);
      const t0 = performance.now();
      requestAnimationFrame(function vibra(t) {
        const s = (t - t0) / 1000, a = 11 * Math.exp(-s * 4.5);
        if (a < 0.25) return linha.setAttribute('d', 'M0 12H1000');
        linha.setAttribute('d', `M0 12Q500 ${12 + 2 * a * Math.cos(s * 42)} 1000 12`); requestAnimationFrame(vibra);
      });
    });
  });

  /* ---------- Programa: a mensagem muda com cada escolha ---------- */
  const saidaMsg = document.getElementById('mensagem'), aviso = document.getElementById('aviso-data');
  const campoData = folha.elements.data, hoje = new Date();
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  campoData.min = iso(hoje);
  const seisMeses = iso(new Date(hoje.getFullYear(), hoje.getMonth() + 6, hoje.getDate()));
  function escrever() {
    const d = new FormData(folha), v = n => (d.get(n) || '').trim(), tipo = v('tipo'), l = [];
    folha.dataset.tipo = tipo;
    document.getElementById('rotulo-nomes').textContent = tipo === 'outro' ? 'Evento de' : 'Casamento de';
    folha.elements.nomes.placeholder = tipo === 'outro' ? 'seu nome ou empresa' : 'os nomes de vocês';
    const data = v('data') ? v('data').split('-').reverse().join('/') : '';
    if (tipo === 'outro') {
      l.push(`Olá, Harmonium! ${v('nomes') ? `Aqui é ${v('nomes')}. ` : ''}Quero um orçamento de música ao vivo para um evento${v('Evento') ? `: ${v('Evento')}` : ''}.`, '');
      l.push(`Músicas ou estilos: ${v('Músicas') || 'quero sugestões'}`);
    } else {
      l.push(`Olá, Harmonium! Vamos casar e queremos um orçamento para a cerimônia${tipo === 'festa' ? ' e a festa' : ''}.`);
      if (v('nomes')) l.push(`Nomes: ${v('nomes')}`);
      const momentos = ['Chegada dos convidados', 'Entrada dos padrinhos', 'Sua entrada', 'Bênção das alianças', 'Saída'];
      if (tipo === 'festa') momentos.push('Na festa');
      const prontos = momentos.filter(v);
      l.push('');
      if (prontos.length) l.push('Músicas que já escolhemos:', ...prontos.map(n => `${n === 'Sua entrada' ? 'Entrada principal' : n}: ${v(n)}`));
      if (prontos.length < momentos.length) l.push(prontos.length ? 'Para os outros momentos, queremos sugestões.' : 'Queremos sugestões de músicas.');
      l.push('');
    }
    l.push(`Quem toca: ${v('formacao') || (tipo === 'outro' ? 'preciso de ajuda para escolher' : 'queremos ajuda para escolher')}`, `Local: ${v('local') || 'ainda não definido'}`, `Data: ${data || 'ainda não definida'}`, '', data ? 'Vocês têm essa data livre? Podem mandar o orçamento?' : 'Podem mandar o orçamento e contar como funciona para reservar?');
    const perto = v('data') && v('data') < seisMeses;
    aviso.hidden = !perto;
    aviso.textContent = perto ? 'Faltam menos de 6 meses, o prazo que costumamos pedir. Enviem logo para saber se a data está livre.' : '';
    refletir();
    return saidaMsg.textContent = l.join('\n');
  }
  folha.addEventListener('input', escrever); folha.addEventListener('change', escrever); escrever();
  document.querySelector('[data-outro]').addEventListener('click', () => { folha.querySelector('[value=outro]').checked = true; escrever(); });
  folha.addEventListener('submit', e => {
    e.preventDefault();
    const url = 'https://wa.me/5584988623723?text=' + encodeURIComponent(escrever());
    window.open(url, '_blank', 'noopener');
  });

  /* ---------- Menu do celular e botão do WhatsApp ---------- */
  const topo = document.querySelector('.topo'), rolar = () => topo.classList.toggle('rolou', scrollY > 80);
  addEventListener('scroll', rolar, { passive: true }); rolar();
  const menu = document.querySelector('.menu');
  document.querySelector('.abre-menu').addEventListener('click', () => menu.showModal());
  menu.addEventListener('click', e => { if (e.target.closest('a,button')) menu.close(); });
  // O botão do WhatsApp nunca some: só troca de cor conforme o fundo que está atrás dele
  const zap = document.querySelector('.zap'), escuras = new Set();
  const atras = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? escuras.add(e.target) : escuras.delete(e.target));
    zap.classList.toggle('no-escuro', escuras.size > 0);
  }, { rootMargin: '-92% 0px -6% 0px' });
  document.querySelectorAll('[data-escuro]').forEach(x => atras.observe(x));
})();
