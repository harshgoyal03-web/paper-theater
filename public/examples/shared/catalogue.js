// Keep the exit link out of the embedded phone previews.
if (window.top === window.self && !document.currentScript.hasAttribute('data-credit-only')) {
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

// The credit belongs only on public catalogue examples. Never obstruct guest controls.
{
  const credit = document.createElement('span');
  credit.setAttribute('aria-hidden', 'true');
  credit.textContent = 'papertheater.studio';
  Object.assign(credit.style, {
    position: 'fixed', right: 'calc(3px + env(safe-area-inset-right))', top: '50%',
    transform: 'translateY(-50%) rotate(180deg)', writingMode: 'vertical-rl',
    zIndex: '2147483645', pointerEvents: 'none', userSelect: 'none',
    font: '500 10px/1.2 Georgia, serif', letterSpacing: '1px', color: '#fff9ee',
    background: 'rgba(39,25,25,.42)', padding: '9px 2px', borderRadius: '9px'
  });
  document.body.append(credit);
  for (const media of document.querySelectorAll('audio, video')) {
    media.controlsList?.add('nodownload');
    media.draggable = false;
  }
}
