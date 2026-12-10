// 어두운 브랜드 섹션(.brand-section)이 화면에 들어오는 만큼 --expand(0~1)를 갱신한다.
// 모양은 CSS(redesign.css)가 맡고, 여기서는 "얼마나 보였는가"만 계산한다.
(() => {
  const sections = document.querySelectorAll('.brand-section');
  if (!sections.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  let ticking = false;

  function update() {
    const vh = window.innerHeight;
    sections.forEach((el) => {
      const top = el.getBoundingClientRect().top;
      // 섹션 윗변이 화면 하단(vh)에서 30% 지점까지 올라오는 동안 0 → 1
      const progress = clamp((vh - top) / (vh * 0.7));
      el.style.setProperty('--expand', easeOut(progress).toFixed(3));
    });
    ticking = false;
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();
