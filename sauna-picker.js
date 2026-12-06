(() => {
  const script = document.currentScript;
  const root = new URL('.', script.src);
  const rooms = [
    { id: 'lakeside', name: 'Lakeside', detail: 'Wood fire at dusk', path: './' },
    { id: 'winter', name: 'Winter Smoke Sauna', detail: 'Snowfall and a hole in the ice', path: 'rooms/winter.html' },
    { id: 'storm', name: 'Storm Sauna', detail: 'Rain on the glass', path: 'rooms/storm.html' }
  ];
  const current = script.dataset.room || 'lakeside';
  const styles = document.createElement('link');
  styles.rel = 'stylesheet';
  styles.href = new URL('sauna-picker.css', root);
  document.head.append(styles);

  const trigger = document.createElement('button');
  trigger.className = 'sauna-picker-trigger';
  trigger.type = 'button';
  trigger.setAttribute('aria-label', 'Saunas');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'sauna-picker');
  trigger.innerHTML = '<span class="sauna-picker-glyph" aria-hidden="true"></span><span>Saunas</span>';

  const picker = document.createElement('dialog');
  picker.id = 'sauna-picker';
  picker.className = 'sauna-picker';
  picker.setAttribute('aria-labelledby', 'sauna-picker-title');
  picker.innerHTML = '<section class="sauna-picker-content"><div class="sauna-picker-header"><h2 id="sauna-picker-title">Choose a sauna</h2><button class="sauna-picker-close" type="button" aria-label="Close sauna picker">×</button></div><nav aria-label="Saunas"></nav></section>';
  const list = picker.querySelector('nav');
  for (const room of rooms) {
    const link = document.createElement('a');
    link.href = new URL(room.path, root);
    if (room.id === current) link.setAttribute('aria-current', 'page');
    link.innerHTML = '<img width="112" height="72" alt="" loading="lazy"><span><strong></strong><small></small></span><i aria-hidden="true"></i>';
    link.querySelector('img').src = new URL('rooms/assets/' + room.id + '-thumb.webp', root);
    link.querySelector('strong').textContent = room.name;
    link.querySelector('small').textContent = room.detail;
    link.querySelector('i').textContent = room.id === current ? '✓' : '›';
    if (room.id === current) {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        picker.close();
      });
    }
    list.append(link);
  }
  trigger.addEventListener('click', () => picker.showModal());
  picker.querySelector('.sauna-picker-close').addEventListener('click', () => picker.close());
  picker.addEventListener('click', (event) => {
    if (event.target === picker) picker.close();
  });
  picker.addEventListener('close', () => trigger.focus({ preventScroll: true }));
  document.body.append(trigger, picker);
})();
