// 브로셔 E북 뷰어: <ol class="ebook-pages"> 안의 이미지를 책처럼 넘겨 볼 수 있게 만든다.
// 구조: 잎(leaf) 한 장 = 앞면 + 뒷면. 잎이 왼쪽으로 뒤집히면(rotateY -180°) 뒷면이 왼쪽 페이지가 된다.
// 페이지 1(표지) | 2-3 | 4-5 | 6-7 | 8(뒷표지) 순서로 넘어간다.
(() => {
  const el = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });

  document.querySelectorAll('[data-ebook]').forEach((root) => {
    const srcs = [...root.querySelectorAll('.ebook-pages img')].map((i) => ({ src: i.src, alt: i.alt }));
    if (srcs.length < 2) return;
    const stage = root.querySelector('.ebook-stage');
    const label = root.querySelector('[data-label]');
    const prev = root.querySelector('[data-prev]');
    const next = root.querySelector('[data-next]');
    const full = root.querySelector('[data-full]');

    const book = el('div', 'book');
    const leaves = [];
    for (let i = 0; i < srcs.length; i += 2) {
      const leaf = el('div', 'leaf');
      [[srcs[i], 'face front'], [srcs[i + 1], 'face back']].forEach(([page, cls]) => {
        const face = el('div', cls);
        if (page) { const img = el('img', ''); img.src = page.src; img.alt = page.alt; img.loading = 'lazy'; face.append(img); }
        leaf.append(face);
      });
      book.append(leaf);
      leaves.push(leaf);
    }
    stage.append(book);

    // 현재까지 넘긴 잎의 수(0 ~ leaves.length)
    let turned = 0;
    const names = ['표지', ...leaves.slice(0, -1).map((_, i) => `${i * 2 + 2}–${i * 2 + 3}쪽`), '뒷표지'];
    const stack = (i) => (i < turned ? i : leaves.length - i);     // 평상시 쌓임 순서: 넘긴 잎은 위로, 안 넘긴 잎은 앞쪽이 위
    const timers = new Map();
    function render(flipping = -1) {
      leaves.forEach((leaf, i) => {
        leaf.classList.toggle('flipped', i < turned);
        clearTimeout(timers.get(leaf));
        if (i === flipping) {
          // 넘어가는 중인 잎은 맨 위에 둬야 뒤 페이지에 가려지지 않는다. 다 넘어간 뒤 원래 순서로 돌린다.
          leaf.style.zIndex = 100;
          timers.set(leaf, setTimeout(() => { leaf.style.zIndex = stack(i); }, 1250));
        } else if (!leaf.dataset.busy) {
          leaf.style.zIndex = stack(i);
        }
      });
      book.dataset.state = turned === 0 ? 'start' : turned === leaves.length ? 'end' : 'open';
      label.textContent = names[turned];
      prev.disabled = turned === 0;
      next.disabled = turned === leaves.length;
    }
    const go = (n) => {
      const before = turned;
      turned = Math.min(leaves.length, Math.max(0, turned + n));
      if (turned === before) return;
      render(n > 0 ? before : turned);                               // 앞으로: 방금 넘긴 잎 / 뒤로: 방금 되돌린 잎
    };

    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    leaves.forEach((leaf, i) => {
      leaf.querySelector('.front').addEventListener('click', () => go(1));    // 오른쪽 페이지 클릭 → 다음
      leaf.querySelector('.back').addEventListener('click', () => go(-1));    // 왼쪽 페이지 클릭 → 이전
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
    });
    full?.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else root.requestFullscreen?.();
    });

    // 넓은 화면에서만 책 모양으로, 좁은 화면은 옆으로 넘기는 목록 그대로
    const mq = matchMedia('(min-width: 800px)');
    const sync = () => root.classList.toggle('is-book', mq.matches);
    mq.addEventListener('change', sync);
    sync();
    render();
  });
})();
