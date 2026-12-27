// Keep the exit link out of the embedded phone previews.
if (window.top === window.self) {
  const back = document.createElement('a');
  back.href = '/en/#catalog';
  back.textContent = '‹ Catalogue';
  const inset = document.querySelector('#language') ? 54 : 10;
  Object.assign(back.style, {
    position: 'fixed', zIndex: '2147483646', top: 'calc(10px + env(safe-area-inset-top))',
    left: 'calc(' + inset + 'px + env(safe-area-inset-left))', background: '#fff9efed',
    color: '#00565b', borderRadius: '24px', padding: '9px 13px', font: '500 13px Arial',
    textDecoration: 'none', boxShadow: '0 1px 8px #0002',
  });
  document.body.append(back);
}
