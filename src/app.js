(() => {
  const root = document.documentElement;

  // Light and dark. The choice stays in this browser.
  const toggleTheme = () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  };
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', toggleTheme));

  // Chennai time on the dial, with one sweep on load like a bike's key-on check.
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const needle = document.querySelector('[data-needle]');
  const clocks = document.querySelectorAll('[data-clock]');
  let sweeping = false;
  const tick = () => {
    const time = format.format(new Date());
    const [h, m] = time.split(':').map(Number);
    clocks.forEach((c) => { c.textContent = time; });
    if (needle && !sweeping) needle.style.transform = `rotate(${-135 + (270 * (h + m / 60)) / 24}deg)`;
  };
  if (needle && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    sweeping = true;
    needle.style.transform = 'rotate(-135deg)';
    setTimeout(() => { needle.style.transform = 'rotate(135deg)'; }, 150);
    setTimeout(() => { sweeping = false; tick(); }, 1000);
  }
  tick();
  setInterval(tick, 20000);

  document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));

  // Command menu: Ctrl or Command plus K.
  const menu = document.getElementById('cmdk');
  if (!menu || !menu.showModal) return;
  const input = menu.querySelector('input');
  const items = [...menu.querySelectorAll('li')];
  let active = 0;
  const visible = () => items.filter((li) => !li.hidden);
  const highlight = () => {
    items.forEach((li) => li.classList.remove('active'));
    const current = visible()[active];
    if (current) { current.classList.add('active'); current.scrollIntoView({ block: 'nearest' }); }
  };
  const open = () => {
    input.value = '';
    items.forEach((li) => { li.hidden = false; });
    active = 0;
    menu.showModal();
    highlight();
    input.focus();
  };
  document.querySelectorAll('[data-cmdk-open]').forEach((b) => b.addEventListener('click', open));
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (menu.open) menu.close(); else open();
    }
  });
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    items.forEach((li) => { li.hidden = !li.textContent.toLowerCase().includes(q); });
    active = 0;
    highlight();
  });
  input.addEventListener('keydown', (e) => {
    const count = visible().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (count) active = (active + (e.key === 'ArrowDown' ? 1 : -1) + count) % count;
      highlight();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      visible()[active]?.firstElementChild.click();
    }
  });
  menu.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link) {
      e.preventDefault();
      menu.close();
      location.href = link.href;
    } else if (e.target === menu || e.target.closest('button')) menu.close();
  });
})();
