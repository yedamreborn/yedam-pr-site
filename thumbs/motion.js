// 페이지 전체 모션. 모양은 CSS(redesign.css), 여기서는 "언제 보이는가"만 판단한다.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // 동작 줄이기 설정이면 모션 없이 그대로
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const root = document.documentElement;
  root.classList.add('has-motion');

  // 1) 첫 화면: 제목 → 소개 → 이미지 순서로 등장
  $$('.hero-intro h1, .hero-intro .intro-copy, .hero > img, .hero-piece').forEach((el, i) => {
    el.dataset.hero = ''; el.style.setProperty('--i', i);
  });

  // 2) 스크롤 등장 대상 지정. 같은 부모 안에서는 순서대로 80ms씩 늦춘다(최대 6단계).
  const targets = ['.section-heading', '.web-project', '.service-directory', '.event-photo', '.event-entry',
    '.about-intro', '.capabilities > div', '.process-item', '.brand-foot > div', '.archive-group',
    '#story figure', '.contact-main'];
  $$(targets.join(',')).forEach((el) => {
    const siblings = [...el.parentElement.children].filter((c) => c.matches(targets.join(',')));
    el.dataset.reveal = '';
    el.style.setProperty('--i', Math.min(siblings.indexOf(el), 6));
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      if (e.target.matches('.capabilities > div')) countUp(e.target.querySelector('strong'));
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal]').forEach((el) => io.observe(el));

  // 3) 숫자 올라가기 (6, 19, 9, 10)
  function countUp(el) {
    const end = parseInt(el.textContent, 10);
    if (!end) return;
    const start = performance.now(), dur = 1100;
    (function tick(now) {
      const t = Math.min(1, (now - start) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    })(start);
  }

  // 4) 스크롤 진행 바 + 내비게이션 그림자 + 어두운 섹션 펼침
  const bar = Object.assign(document.createElement('div'), { className: 'scroll-progress', ariaHidden: 'true' });
  document.body.prepend(bar);
  const nav = document.querySelector('.site-nav');
  const brands = $$('.brand-section');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = root.scrollHeight - innerHeight;
      bar.style.setProperty('--progress', max > 0 ? scrollY / max : 0);
      nav?.classList.toggle('is-scrolled', scrollY > 24);
      // 빠른 스크롤·앵커 이동으로 한 번도 안 보인 채 지나간 요소는 숨겨 두지 않는다
      $$('[data-reveal]:not(.is-in)').forEach((el) => { if (el.getBoundingClientRect().bottom < 0) el.classList.add('is-in'); });
      brands.forEach((el) => {
        // 섹션 윗변이 화면 아래(100%)에서 30% 지점까지 올라오는 동안 0 → 1 (easeOutCubic)
        const p = clamp((innerHeight - el.getBoundingClientRect().top) / (innerHeight * 0.7));
        el.style.setProperty('--expand', (1 - Math.pow(1 - p, 3)).toFixed(3));
      });
      ticking = false;
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // 5) 현재 보고 있는 섹션 메뉴 강조
  const links = $$('.nav-links a[href^="#"]');
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + e.target.id)));
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  links.forEach((a) => { const s = document.querySelector(a.getAttribute('href')); if (s) spy.observe(s); });

  // 6) 메인 현수막: 말린 채로 있다가 화면에 들어오면 위에서 아래로 펼쳐짐(시간 기반, 살짝 늘어졌다 멈춤)
  $$('[data-hang]').forEach((el) => {
    el.style.setProperty('--drop', 0);
    const hangIo = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      hangIo.disconnect();
      const start = performance.now(), dur = 2200;
      (function tick(now) {
        const t = Math.min(1, (now - start) / dur);
        const ease = 1 - Math.pow(1 - t, 3);                       // 위에서 빨리 풀리고 아래에서 천천히
        el.style.setProperty('--drop', ease.toFixed(4));
        if (t < 1) requestAnimationFrame(tick); else el.classList.add('is-hung');
      })(start);
    }, { threshold: 0.35 });
    hangIo.observe(el);
  });

  // 7) 영상처럼 부드러운 스크롤: 휠 입력을 바로 반영하지 않고 목표 위치로 서서히 따라간다(관성).
  //    터치 기기는 기본 스크롤을 그대로 쓰고, 팝업(lightbox)이 열려 있거나 안쪽 스크롤 영역에서는 건드리지 않는다.
  if (!matchMedia('(pointer: coarse)').matches) {
    const html = document.documentElement;
    let target = scrollY, current = scrollY, raf = 0;
    html.classList.add('smooth-scroll');
    const maxY = () => html.scrollHeight - innerHeight;
    function loop() {
      current += (target - current) * 0.11;                        // 0.11 = 따라가는 속도(작을수록 더 부드럽고 느림)
      if (Math.abs(target - current) < 0.4) { current = target; raf = 0; } else { raf = requestAnimationFrame(loop); }
      scrollTo({ top: current, behavior: 'instant' });
    }
    addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.defaultPrevented || document.querySelector('dialog[open]')) return;
      for (let n = e.target; n && n !== document.body; n = n.parentElement) {
        const o = getComputedStyle(n).overflowY;
        if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return;   // 안쪽 스크롤 영역
      }
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
      target = Math.min(maxY(), Math.max(0, target + e.deltaY * unit));
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: false });
    // 앵커 이동·키보드·스크롤바 드래그처럼 우리가 만든 스크롤이 아닐 때는 목표를 현재 위치에 맞춘다
    addEventListener('scroll', () => { if (!raf) target = current = scrollY; }, { passive: true });
    addEventListener('resize', () => { target = Math.min(target, maxY()); });
  }
})();
