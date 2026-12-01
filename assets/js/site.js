/* Monument: shared behaviour for every page.
   Everything here is progressive enhancement: with JavaScript off, every page is complete and readable. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Mobile menu (full-screen) ---------- */
  const btn = document.querySelector('.menu-btn');
  const menu = document.getElementById('menu');
  if (btn && menu) {
    const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-open'); btn.focus(); };
    btn.addEventListener('click', () => {
      const open = menu.hidden;
      menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); document.body.classList.toggle('menu-open', open);
      if (open) menu.querySelector('a').focus();
    });
    menu.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { // keep focus inside the open menu
        const f = [...menu.querySelectorAll('a,button')]; const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    menu.querySelector('.menu-close')?.addEventListener('click', close);
  }

  /* ---------- Rising blocks ---------- */
  const rises = document.querySelectorAll('.rise');
  if (reduce || !('IntersectionObserver' in window)) rises.forEach(el => el.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rises.forEach(el => io.observe(el));
  }

  /* ---------- Keynote counters (final values are already in the HTML) ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    const co = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; co.unobserve(e.target);
      const el = e.target, end = +el.dataset.count, start = performance.now(), dur = 1600;
      const tick = now => { const k = Math.min(1, (now - start) / dur); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }), { threshold: .5 });
    document.querySelectorAll('[data-count]').forEach(el => co.observe(el));
  }

  /* ---------- Demo players: full-screen (landscape where the device allows) ---------- */
  document.querySelectorAll('.player').forEach(fig => {
    const v = fig.querySelector('video'), cap = fig.querySelector('figcaption');
    const can = v && (v.requestFullscreen || v.webkitRequestFullscreen || v.webkitEnterFullscreen);
    if (!can || !cap) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'fs'; b.textContent = 'View full screen';
    b.addEventListener('click', async () => {
      try {
        if (v.requestFullscreen) await v.requestFullscreen();
        else if (v.webkitRequestFullscreen) v.webkitRequestFullscreen();
        else v.webkitEnterFullscreen();
        if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => {});
      } catch (e) { /* the native fullscreen control on the player still works */ }
    });
    const span = document.createElement('span'); span.appendChild(b); cap.appendChild(span);
  });

  /* ---------- Real-time sculpture (home only) ----------
     Started after the page has loaded and painted, so the name and text are never held up by
     shader compilation. The static composition is visible until then. */
  const startSculpture = () => {
    const canvas = document.getElementById('sculpture');
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return;
    const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    const fs = `precision highp float;
  uniform vec2 uRes;uniform float uT;uniform vec2 uM;
  mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
  vec2 map(vec3 p){
    p.xz*=rot(uT*.09+uM.x*.45);
    float d=1e5,id=0.;
    for(int i=0;i<4;i++){
      float f=float(i);
      vec3 q=p; q.y-=(f-1.5)*.5+sin(uT*.55+f*1.7)*.028;
      q.xz*=rot(.7854);
      float s=.98-f*.12;
      float di=box(q,vec3(s,.032,s),.028);
      if(di<d){d=di;id=f;}
    }
    return vec2(d,id);
  }
  vec3 nor(vec3 p){vec2 e=vec2(.0015,0.);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
    float asp=uRes.x/uRes.y;float zoom=mix(1.,1.8,smoothstep(1.1,.45,asp));
    vec3 ro=vec3(0.,2.3+uM.y*.35,8.3)*vec3(1.,zoom,zoom);
    vec3 ta=vec3(0.,-.95,0.);
    vec3 f=normalize(ta-ro),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);
    vec3 rd=normalize(uv.x*r+uv.y*u+2.05*f);
    vec3 bg=vec3(.012,.011,.02);
    bg+=vec3(.15,.09,.36)*exp(-length((uv-vec2(0.,.16))*vec2(1.,1.3))*3.4)*.34;
    bg+=vec3(.38,.26,.80)*exp(-abs(uv.y)*40.)*exp(-abs(uv.x)*3.)*.05;
    float t=0.,glow=0.;vec2 h;bool hit=false;
    for(int i=0;i<110;i++){
      vec3 p=ro+rd*t;h=map(p);
      glow+=exp(-h.x*22.)*(h.y<.5?1.:.12);
      if(h.x<.001){hit=true;break;}
      t+=h.x*.9; if(t>40.)break;
    }
    vec3 col=bg+vec3(.45,.30,1.)*glow*.016;
    if(hit){
      vec3 p=ro+rd*t;vec3 n=nor(p);
      float fr=pow(1.-max(dot(n,-rd),0.),4.);
      vec3 rf=reflect(rd,n);
      vec3 env=vec3(.012,.01,.025);
      env+=vec3(.92,.90,1.)*smoothstep(.62,.98,rf.y)*.75;
      env+=vec3(.86,.70,.44)*pow(max(dot(rf,normalize(vec3(-.65,.42,.6))),0.),60.)*1.4;
      env+=vec3(.50,.36,1.)*pow(max(dot(rf,normalize(vec3(.8,.08,-.3))),0.),8.)*.55;
      env+=vec3(.30,.18,.75)*max(-rf.y,0.)*.35;
      env+=vec3(.95,.93,1.)*.32*smoothstep(.22,.3,rf.y)*(1.-smoothstep(.42,.5,rf.y))*smoothstep(-.45,-.15,rf.x)*(1.-smoothstep(.05,.35,rf.x));
      vec3 body=vec3(.012,.01,.025);
      col=body+env*(.05+.95*fr);
      bool found=h.y<.5;
      float edge=1.-smoothstep(.08,.32,abs(n.y));
      col+=(found?vec3(.70,.52,1.):vec3(.80,.78,.92))*edge*(found?1.5:.38);
      if(found&&n.y>.5) col+=vec3(.20,.12,.48)*.22;
    }
    col*=1.-.42*dot(uv,uv);
    col=col/(1.+col);
    col=pow(col,vec3(.5));
    col+=(hash(gl_FragCoord.xy+uT)-.5)/255.;
    gl_FragColor=vec4(col,1.);
  }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    try {
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const uRes = gl.getUniformLocation(pr, 'uRes'), uT = gl.getUniformLocation(pr, 'uT'), uM = gl.getUniformLocation(pr, 'uM');
      canvas.closest('.overture').classList.add('has-gl');

      // Render below native resolution (soft light hides it), and step down further on slow GPUs.
      let quality = Math.min(devicePixelRatio || 1, 1.5) * (innerWidth < 700 ? .7 : .85);
      const size = () => { canvas.width = Math.round(canvas.clientWidth * quality); canvas.height = Math.round(canvas.clientHeight * quality); gl.viewport(0, 0, canvas.width, canvas.height); };
      size(); addEventListener('resize', size);

      let mx = 0, my = 0, tx = 0, ty = 0, visible = true, running = false, t0 = performance.now(), last = 0, slow = 0, n = 0;
      addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
      const start = () => { if (!running && visible && !reduce && !document.hidden) { running = true; requestAnimationFrame(draw); } };
      function draw(now) {
        if (last && n < 90) { if (now - last > 24) slow++; if (++n === 90 && slow > 45 && quality > .5) { quality = .5; size(); } }
        last = now;
        mx += (tx - mx) * .04; my += (ty - my) * .04;
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uT, reduce ? 6 : (now - t0) / 1000);
        gl.uniform2f(uM, mx, my);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (visible && !reduce && !document.hidden) requestAnimationFrame(draw); else running = false;
      }
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(canvas);
      document.addEventListener('visibilitychange', start);
      if (reduce) requestAnimationFrame(draw); else start();
    } catch (err) {
      canvas.closest('.overture')?.classList.remove('has-gl');
      console.warn('Sculpture unavailable; showing the static composition.', err);
    }
  };
  const boot = () => ('requestIdleCallback' in window ? requestIdleCallback(startSculpture, { timeout: 1500 }) : setTimeout(startSculpture, 300));
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot, { once: true });
})();
