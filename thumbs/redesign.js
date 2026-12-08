(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!reduced.matches) document.documentElement.classList.add('motion-ready');

  const dialog = document.querySelector('#lightbox');
  const image = dialog.querySelector('img');
  const title = dialog.querySelector('h2');
  const counter = dialog.querySelector('.lightbox-counter');
  const original = dialog.querySelector('.original-link');
  const previous = dialog.querySelector('[data-gallery-prev]');
  const next = dialog.querySelector('[data-gallery-next]');
  const status = dialog.querySelector('.lightbox-status');
  let gallery = [], index = 0, returnFocus = null, oldOverflow = '';
  function showImage() {
    const item = gallery[index];
    title.textContent = item.dataset.caption || item.querySelector('img')?.alt || '작업물 크게 보기';
    image.alt = title.textContent;
    status.hidden = true;
    image.hidden = false;
    image.src = item.dataset.full;
    original.href = image.src;
    counter.textContent = `${index + 1} / ${gallery.length}`;
    previous.disabled = index === 0;
    next.disabled = index === gallery.length - 1;
  }
  image.addEventListener('error', () => {
    image.hidden = true;
    status.hidden = false;
    status.textContent = '이미지를 불러오지 못했습니다. 원본 이미지를 새 창에서 확인해 주세요.';
  });
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-full]');
    if (!trigger) return;
    const group = trigger.closest('[data-gallery]');
    gallery = group ? [...group.querySelectorAll('[data-full]')].filter(el => !el.hidden) : [trigger];
    index = Math.max(0, gallery.indexOf(trigger));
    returnFocus = trigger;
    showImage();
    oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    dialog.querySelector('[data-close]').focus();
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.documentElement.style.overflow = oldOverflow;
    image.removeAttribute('src');
    returnFocus?.focus({preventScroll:true});
  });
  previous.addEventListener('click', () => { if (index > 0) { index--; showImage(); } });
  next.addEventListener('click', () => { if (index < gallery.length - 1) { index++; showImage(); } });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' && index > 0) { event.preventDefault(); index--; showImage(); }
    if (event.key === 'ArrowRight' && index < gallery.length - 1) { event.preventDefault(); index++; showImage(); }
  });

  const filterButtons = [...document.querySelectorAll('[data-filter]')];
  const archiveGroups = [...document.querySelectorAll('[data-category]')];
  function filterArchive(category) {
    filterButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
    archiveGroups.forEach(group => { group.hidden = group.dataset.category !== category; });
  }
  filterButtons.forEach(button => button.addEventListener('click', () => filterArchive(button.dataset.filter)));
  document.querySelectorAll('[data-more]').forEach(button => {
    const group = button.closest('.archive-group');
    const extras = [...group.querySelectorAll('[data-extra]')];
    extras.forEach(item => { item.hidden = true; });
    button.hidden = false;
    button.addEventListener('click', () => {
      extras.forEach(item => { item.hidden = false; });
      button.hidden = true;
      extras[0]?.focus({preventScroll:true});
    });
  });
  const categoryHash = {sns:'sns',print:'print',proposals:'proposals',mps:'mps'};
  function showHashCategory() {
    const id = location.hash.slice(1);
    if (categoryHash[id]) {
      filterArchive(categoryHash[id]);
      document.getElementById(id)?.scrollIntoView({behavior:'instant',block:'start'});
    }
  }
  filterArchive(categoryHash[location.hash.slice(1)] || 'sns');
  window.addEventListener('hashchange', showHashCategory);
  document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href^="#"]');
    const category = anchor && categoryHash[anchor.getAttribute('href').slice(1)];
    if (category) filterArchive(category);
  });
  if (categoryHash[location.hash.slice(1)]) showHashCategory();

  const eventEntries = [...document.querySelectorAll('.event-entry')];
  const eventPhoto = document.querySelector('.event-photo .photo-main');
  const eventCaption = document.querySelector('.event-photo figcaption');
  eventEntries.forEach(entry => entry.addEventListener('toggle', () => {
    if (!entry.open) return;
    eventEntries.forEach(other => { if (other !== entry) other.open = false; });
    const source = entry.querySelector('[data-full]');
    if (!source) return;
    eventPhoto.dataset.full = source.dataset.full;
    eventPhoto.dataset.caption = source.dataset.caption;
    eventPhoto.setAttribute('aria-label', source.dataset.caption + ' 크게 보기');
    eventPhoto.querySelector('img').src = source.dataset.full;
    eventPhoto.querySelector('img').alt = source.dataset.caption;
    eventCaption.textContent = source.dataset.caption;
  }));

  const copyButton = document.querySelector('[data-copy-email]');
  let resetCopy;
  copyButton.addEventListener('click', async () => {
    clearTimeout(resetCopy);
    try {
      await navigator.clipboard.writeText('yedamreborn@gmail.com');
      copyButton.textContent = '이메일을 복사했습니다';
    } catch {
      copyButton.textContent = '복사가 제한되어 있어요. 위 이메일을 선택해 복사해 주세요.';
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.email-address'));
      selection.removeAllRanges(); selection.addRange(range);
    }
    resetCopy = setTimeout(() => { copyButton.textContent = '이메일 주소 복사'; }, 5000);
  });
})();
