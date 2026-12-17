/* Raise · comportamento do site. O conteúdo existe no HTML; este arquivo só anima e conduz. */
(function () {
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Cabeçalho: fundo ao rolar, some ao descer, volta ao subir */
  var hdr = document.querySelector('.hdr');
  var lastY = 0;
  function onScroll() {
    var y = window.scrollY;
    if (!hdr) return;
    hdr.classList.toggle('scrolled', y > 40);
    if (!document.body.classList.contains('menu-open')) {
      hdr.classList.toggle('hide', y > 500 && y > lastY + 4);
      if (y < lastY - 4) hdr.classList.remove('hide');
    }
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Menu móvel e submenu de frentes */
  var burger = document.querySelector('.burger');
  if (burger) burger.addEventListener('click', function () {
    var open = document.body.classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', open);
  });
  document.querySelectorAll('.dd > button').forEach(function (b) {
    b.addEventListener('click', function () {
      var dd = b.parentNode, open = dd.classList.toggle('open');
      b.setAttribute('aria-expanded', open);
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      document.body.classList.remove('menu-open');
      document.querySelectorAll('.dd.open').forEach(function (d) { d.classList.remove('open'); });
    }
  });

  /* Títulos revelados linha a linha */
  function splitLines(el) {
    /* tokens: palavra + se havia espaço antes dela */
    var toks = [], pendingSpace = false;
    (function walk(node, wrapper) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w) return;
            if (/^\s+$/.test(w)) { pendingSpace = true; return; }
            toks.push({ text: w, wrap: wrapper, sp: pendingSpace }); pendingSpace = false;
          });
        } else if (n.nodeType === 1) { walk(n, n.cloneNode(false)); }
      });
    })(el, null);
    /* agrupa palavras coladas (ex.: "negócios" + ".") num mesmo bloco */
    var groups = [];
    toks.forEach(function (t, i) {
      if (i === 0 || t.sp) groups.push({ sp: i > 0, parts: [t] }); else groups[groups.length - 1].parts.push(t);
    });
    el.innerHTML = '';
    var spans = groups.map(function (g, i) {
      if (i > 0) el.appendChild(document.createTextNode(' '));
      var s = document.createElement('span'); s.style.display = 'inline-block';
      g.parts.forEach(function (t) {
        if (t.wrap) { var c = t.wrap.cloneNode(false); c.textContent = t.text; s.appendChild(c); }
        else s.appendChild(document.createTextNode(t.text));
      });
      el.appendChild(s); return s;
    });
    var lines = [], top = null;
    spans.forEach(function (s) {
      var t = s.offsetTop;
      if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; }
      lines[lines.length - 1].push(s);
    });
    el.innerHTML = '';
    lines.forEach(function (ws, i) {
      var ln = document.createElement('span'); ln.className = 'ln';
      var inner = document.createElement('span');
      inner.style.transitionDelay = (i * 0.09) + 's';
      ws.forEach(function (s, j) {
        while (s.firstChild) inner.appendChild(s.firstChild);
        if (j < ws.length - 1) inner.appendChild(document.createTextNode(' '));
      });
      ln.appendChild(inner); el.appendChild(ln);
      if (i < lines.length - 1) el.appendChild(document.createTextNode(' '));
    });
  }

  if (!reduce) {
    doc.classList.add('js');
    var heads = document.querySelectorAll('.lines');
    var doSplit = function () { heads.forEach(splitLines); observe(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(doSplit); else doSplit();
  }

  function observe() {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    document.querySelectorAll('.rv, .lines, .draw, .portrait').forEach(function (el) {
      el.querySelectorAll && el.querySelectorAll('path, line, circle.dr').forEach(function (p) {
        try { p.style.setProperty('--len', Math.ceil(p.getTotalLength ? p.getTotalLength() : 1200) + 1); } catch (_) {}
      });
      io.observe(el);
    });
    /* o que já está na tela ao carregar entra de imediato */
    requestAnimationFrame(function () {
      document.querySelectorAll('.hero .rv, .hero .lines, .phero .rv, .phero .lines, .phero .draw').forEach(function (el) { el.classList.add('in'); });
    });
  }

  /* Ciclo das Duas Inteligências: avança com a rolagem */
  var steps = document.querySelectorAll('.steps li');
  var nodes = document.querySelectorAll('.cycle-viz .node');
  var prog = document.querySelector('.cycle-viz .prog');
  if (steps.length && nodes.length) {
    var C = prog ? prog.getTotalLength() : 0;
    if (prog) { prog.style.strokeDasharray = C; prog.style.strokeDashoffset = C; }
    var setStep = function (i) {
      nodes.forEach(function (n, k) { n.classList.toggle('on', k <= i); });
      steps.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      if (prog) prog.style.strokeDashoffset = C * (1 - (i + 1) / steps.length);
    };
    if (reduce || window.innerWidth < 900) { setStep(steps.length - 1); }
    else {
      var sio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) setStep(Array.prototype.indexOf.call(steps, e.target));
        });
      }, { rootMargin: '-45% 0px -45% 0px' });
      steps.forEach(function (s) { sio.observe(s); });
    }
  }

  /* Hero: linhas de dados que se organizam em duas correntes que se cruzam */
  var cv = document.querySelector('.hero canvas');
  if (cv && cv.getContext) {
    var ctx = cv.getContext('2d');
    var W, H, dpr, t0 = performance.now(), running = true, raf;
    var N = 46, lines = [];
    for (var i = 0; i < N; i++) {
      lines.push({ fam: i % 2, k: Math.floor(i / 2) / (N / 2 - 1), seed: Math.random() * 1000, sp: 0.6 + Math.random() * 0.8 });
    }
    var resize = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    var ease = function (x) { return x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3); };
    var noise = function (x, s, t) {
      return Math.sin(x * 0.011 + s) * 0.5 + Math.sin(x * 0.023 + s * 1.7 + t * 0.6) * 0.3 + Math.sin(x * 0.051 + s * 0.3 - t * 0.9) * 0.2;
    };
    var draw = function (now) {
      var t = (now - t0) / 1000;
      var org = reduce ? 1 : ease((t - 0.3) / 3.2);
      ctx.clearRect(0, 0, W, H);
      var cy = H * 0.46, amp = Math.min(H * 0.2, 170), band = Math.min(H * 0.26, 210);
      var x0 = W * 0.28;
      for (var i = 0; i < lines.length; i++) {
        var L = lines[i];
        var off = (L.k - 0.5) * band;
        var a = 0.10 + 0.5 * (1 - Math.abs(L.k - 0.5) * 1.6);
        ctx.beginPath();
        for (var x = x0 - 40; x <= W + 40; x += 8) {
          var u = (x - x0) / (W - x0);
          var ph = u * Math.PI * 2.1 + t * 0.18;
          var sgn = L.fam ? 1 : -1;
          var structured = cy + sgn * Math.sin(ph) * amp + off * (0.35 + 0.65 * Math.abs(Math.cos(ph * 0.5)));
          var chaos = cy + noise(x, L.seed, t * L.sp) * H * 0.42 + off * 1.8;
          var mix = org * (0.25 + 0.75 * Math.min(1, u * 1.6));
          var y = chaos + (structured - chaos) * mix;
          if (x === x0 - 40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = L.fam ? 'rgba(30,169,161,' + a + ')' : 'rgba(71,167,185,' + (a * 0.75) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      /* nós nos cruzamentos */
      if (org > 0.6) {
        var na = (org - 0.6) / 0.4;
        for (var c = 0; c < 4; c++) {
          var ph0 = Math.PI * c - (0.18 * t) % (Math.PI);
          var uu = (ph0 + 0) / (Math.PI * 2.1);
          if (uu < 0 || uu > 1) continue;
          var xx = x0 + uu * (W - x0);
          ctx.beginPath(); ctx.arc(xx, cy, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(63,194,185,' + (0.9 * na) + ')'; ctx.fill();
          ctx.beginPath(); ctx.arc(xx, cy, 14, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(63,194,185,' + (0.25 * na) + ')'; ctx.stroke();
        }
      }
      if (running && !reduce) raf = requestAnimationFrame(draw);
    };
    resize();
    window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        var vis = e[0].isIntersecting;
        if (vis && !running && !reduce) { running = true; raf = requestAnimationFrame(draw); }
        if (!vis) { running = false; cancelAnimationFrame(raf); }
      }).observe(cv);
    }
    if (reduce) draw(performance.now()); else raf = requestAnimationFrame(draw);
  }

  /* Formulário do Raio-X: valida, envia para a ponte (Apps Script) e leva à confirmação */
  var form = document.querySelector('form[data-raise-form]');
  if (form) {
    var pg = form.querySelector('[name=pagina_origem]');
    if (pg) pg.value = document.referrer || location.href;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.classList.add('invalid');
        var bad = form.querySelector(':invalid');
        var lbl = bad && bad.labels && bad.labels[0] ? bad.labels[0].textContent.replace('(opcional)', '').trim() : '';
        var err = form.querySelector('.err');
        if (err) err.textContent = lbl ? 'Confira o campo ' + lbl + ' para enviar.' : 'Preencha os campos obrigatórios para enviar.';
        if (bad) bad.focus();
        return;
      }
      var btn = form.querySelector('button[type=submit]');
      var arr = btn.querySelector('.arr');
      btn.disabled = true; if (arr) arr.style.display = 'none';
      btn.firstChild.textContent = 'Enviando...';
      var endpoint = form.getAttribute('data-endpoint');
      var card = form.closest('.form-card') || form.parentNode;
      var data = new FormData(form);
      var nome = ((data.get('nome') || '') + '').trim().split(' ')[0];
      var waText = function () {
        var t = 'Olá! Vim pelo site da Raise e quero agendar uma conversa.';
        [['nome', 'Nome'], ['cargo', 'Cargo'], ['empresa', 'Empresa'], ['site', 'Site'], ['email', 'E-mail'], ['telefone', 'WhatsApp'], ['pessoas', 'Pessoas'], ['gancho', 'O que mais trava a operação']].forEach(function (k) {
          var v = (data.get(k[0]) || '').toString().trim(); if (v) t += '\n' + k[1] + ': ' + v;
        });
        return 'https://wa.me/5531991474373?text=' + encodeURIComponent(t);
      };
      var esc = function (x) { return x.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
      var done = function () {
        card.innerHTML = '<div class="sent" role="status" tabindex="-1">' +
          '<span class="ok" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 26 26"><path d="M6 13.5l4.5 4.5L20 8.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
          '<h2 class="h-m">Obrigado' + (nome ? ', ' + esc(nome) : '') + '. Recebemos sua mensagem.</h2>' +
          '<p>Nossa equipe vai entrar em contato pelo WhatsApp ou e-mail para agendar uma conversa de 45 minutos. Se puder, traga suas metas e os números que já acompanha.</p>' +
          '<a class="tlink" href="/como-trabalhamos/">Enquanto isso, veja como trabalhamos</a></div>';
        var m = card.querySelector('.sent'); if (m) m.focus({ preventScroll: true });
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      var fail = function () {
        btn.disabled = false; if (arr) arr.style.display = '';
        btn.firstChild.textContent = 'Agendar uma conversa ';
        var err = form.querySelector('.err');
        if (err) { err.innerHTML = 'Não conseguimos enviar agora. <a href="' + waText() + '" target="_blank" rel="noopener">Envie pelo WhatsApp</a>, com os dados já preenchidos.'; }
        form.classList.add('invalid');
      };
      if (form.hasAttribute('data-preview')) { done(); return; }
      if (!endpoint) { fail(); return; }
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
      var opts = { method: 'POST', body: data, signal: ctl ? ctl.signal : undefined };
      if (endpoint.indexOf('formsubmit.co') !== -1) {
        opts.headers = { 'Accept': 'application/json' };
        fetch(endpoint, opts)
          .then(function (r) { return r.json(); })
          .then(function (j) { clearTimeout(timer); if (j && (j.success === true || j.success === 'true')) done(); else fail(); })
          .catch(function () { clearTimeout(timer); fail(); });
      } else {
        opts.mode = 'no-cors';
        fetch(endpoint, opts).then(function () { clearTimeout(timer); done(); }, function () { clearTimeout(timer); fail(); });
      }
    });
  }
})();
