// Water Cycle System — no build step, no dependencies.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
  };
  const HF_SPACE_URL = 'https://nik-greek-water.hf.space';
  const COOKIE_KEY = 'cookie-consent';
  const T = window.WCS;

  $('#year').textContent = new Date().getFullYear();

  // Menu
  const burger = $('.burger'), menu = $('#menu');
  const setMenu = (on) => { menu.classList.toggle('on', on); burger.setAttribute('aria-expanded', on); };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('on')));
  menu.addEventListener('click', () => setMenu(false));

  // Service rows preselect the form
  $$('[data-service]').forEach((a) => a.addEventListener('click', () => { $('#contact-service').value = a.dataset.service; }));

  // Depth markers follow the scroll
  const marks = $$('.wall a');
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) for (const m of marks) {
      if (m.hash === '#' + e.target.id) m.setAttribute('aria-current', 'true'); else m.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -50%' });
  marks.forEach((m) => seen.observe($(m.hash)));

  // Privacy, cookies, chat
  const cookies = $('#cookies'), chat = $('#chat'), body = $('#chat-body');
  let opener = null, chatAsked = false;
  const closeChat = () => { chat.hidden = true; opener?.focus(); };
  // An iframe, not <gradio-app>: the Space refuses cross-origin credentialed requests (CORS).
  function loadChat() {
    if (chatAsked) return;
    chatAsked = true;
    const f = document.createElement('iframe');
    f.src = HF_SPACE_URL + '/?__theme=light';
    f.title = $('#chat-title').textContent;
    f.allow = 'clipboard-write';
    f.onload = () => body.classList.add('ready');
    body.replaceChildren(body.dataset.loading, f);
  }
  // Reel: nothing is downloaded until the visitor asks for it
  const reel = $('#reel'), film = $('video', reel);
  function openReel() {
    if (!film.src) { film.poster = film.dataset.poster; film.src = film.dataset.src; }
    reel.classList.remove('done');
    film.currentTime = 0;
    reel.showModal();
    film.play().catch(() => { /* the controls are there */ });
  }
  film.addEventListener('ended', () => reel.classList.add('done'));
  film.addEventListener('play', () => reel.classList.remove('done'));
  reel.addEventListener('close', () => film.pause());
  reel.addEventListener('click', (e) => { if (e.target === reel) reel.close(); });

  const open = {
    privacy: () => $('#privacy').showModal(),
    reel: openReel,
    cookies: () => { cookies.hidden = false; $('[data-consent]').focus(); },
    chat: () => { chat.hidden = false; loadChat(); $('#chat-close').focus(); }
  };
  $$('[data-open]').forEach((b) => b.addEventListener('click', () => { opener = b; open[b.dataset.open](); }));
  $$('[data-consent]').forEach((b) => b.addEventListener('click', () => { store.set(COOKIE_KEY, b.dataset.consent); cookies.hidden = true; }));
  cookies.hidden = !!store.get(COOKIE_KEY);
  $('#chat-close').addEventListener('click', closeChat);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!chat.hidden) closeChat(); setMenu(false); } });

  // Contact form: tries /api/contact, falls back to a prefilled email
  const form = $('#contact-form'), status = $('#form-status');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('[type=submit]', form);
    const d = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
    const mail = () => {
      const text = `Name: ${d.name}\nEmail: ${d.email}\nPhone: ${d.phone}\nService: ${d.service}\n\nMessage:\n${d.message}`;
      location.href = `mailto:info@watercyclesystem.gr?subject=${encodeURIComponent('Water Cycle System inquiry: ' + d.service)}&body=${encodeURIComponent(text)}`;
      status.textContent = T.mailOpened;
    };
    btn.disabled = true; btn.textContent = T.sending;
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d) });
      if (!(r.headers.get('content-type') || '').includes('application/json')) mail();
      else if ((await r.json()).success) { form.reset(); status.textContent = T.sent; }
      else status.textContent = T.failed;
    } catch { mail(); }
    btn.disabled = false; btn.textContent = T.submit;
  });

  // The waterline: the only thing on the page that moves by itself
  const cv = $('#water'), gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;uniform vec2 r;uniform float t,k;
  float web(vec2 p){float c=0.;for(int i=0;i<3;i++){float f=float(i);p+=.75*sin(p.yx*1.25+t*vec2(.42,-.35)+f*2.1);float e=1.-abs(sin(p.x*.9+f)+sin(p.y*1.1-f))*.5;c+=pow(max(e,0.),9.);}return c/3.;}
  void main(){
    vec2 p=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y)/k;
    float w=14.+2.6*sin(p.x*.0105+t*.8)+1.7*sin(p.x*.027-t*1.15)+.8*sin(p.x*.061+t*1.7);
    float d=p.y-w;
    float in_=smoothstep(-.7,.7,d);
    float body=in_*(1.-step(27.,p.y));
    vec3 sea=vec3(.102,.604,.729);
    float light=web(vec2(p.x*.017,d*.030+2.))*exp(-max(d,0.)/150.)*.62*in_;
    float lip=smoothstep(4.2,1.2,abs(d-1.5));
    light=max(light,lip*.92);
    light*=1.-smoothstep(r.y/k*.6,r.y/k,p.y);
    float a=max(body,light);
    gl_FragColor=vec4(mix(sea*body,vec3(1.),light)*1.,a);
    gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(a));
  }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  document.documentElement.classList.add('gl');
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(prog, n), ur = u('r'), ut = u('t'), uk = u('k');
  let raf = 0, last = 0, visible = true;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const draw = (ms) => { gl.uniform1f(ut, ms / 1000 + 20); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const loop = (ms) => { if (ms - last > 30) { last = ms; draw(ms); } raf = requestAnimationFrame(loop); };
  const run = () => { cancelAnimationFrame(raf); if (visible && !still.matches) raf = requestAnimationFrame(loop); else draw(last); };
  const fit = () => {
    const k = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = cv.clientWidth * k; cv.height = cv.clientHeight * k;
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(ur, cv.width, cv.height); gl.uniform1f(uk, k); draw(last);
  };
  const size = new ResizeObserver(fit); size.observe(cv);
  const view = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }); view.observe(cv);
  still.addEventListener('change', run);
})();
