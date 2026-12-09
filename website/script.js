// Guess the visitor's computer so the right download is highlighted.
(function () {
  var ua = navigator.userAgent, plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  var os = null;
  if (/Win/i.test(plat) || /Windows/i.test(ua)) os = 'win';
  else if (/Mac/i.test(plat) && !/iPhone|iPad/.test(ua) && navigator.maxTouchPoints < 2) {
    os = 'mac-arm';
    try { // Intel Macs report an Intel graphics chip
      var gl = document.createElement('canvas').getContext('webgl');
      var ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      var r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      if (/Intel|AMD|Radeon/i.test(r)) os = 'mac-intel';
    } catch (e) {}
  }

  var tabs = document.querySelectorAll('[role="tab"]');
  var names = { 'mac-arm': 'Mac', 'mac-intel': 'Mac (Intel)', 'win': 'Windows' };
  if (os) {
    var li = document.querySelector('.choice[data-os="' + os + '"]');
    li.classList.add('mine');
    li.querySelector('.pick').hidden = false;
    if (os !== 'win') li.querySelector('.pick').textContent = 'Most likely yours';
    var btn = document.getElementById('heroBtn');
    btn.href = li.querySelector('.dl').href;
    btn.setAttribute('download', '');
    document.getElementById('heroLabel').textContent = 'Download for ' + names[os];
    document.getElementById('heroNote').textContent =
      os === 'mac-arm' ? 'Free. For Macs with an Apple chip. Older Intel Mac? Choose below.' : 'Free. Always the newest version.';
    if (os === 'win') selectTab('win');
  }

  // Install tabs
  function selectTab(id) {
    tabs.forEach(function (t) {
      var on = t.id === 'tab-' + id;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(t.id.slice(4)); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      selectTab(n.id.slice(4)); n.focus();
    });
  });
  // Clicking a download also opens the matching install steps
  document.querySelectorAll('.dl, #heroBtn').forEach(function (a) {
    a.addEventListener('click', function () {
      if (/\.exe$/.test(a.href)) selectTab('win');
      else if (/\.dmg$/.test(a.href)) selectTab('mac');
    });
  });

  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) document.getElementById('heroNote').textContent = 'PragatStage runs on a Mac or Windows computer. Open this page there to download.';

  var bar = document.querySelector('.bar');
  addEventListener('scroll', function () { bar.classList.toggle('scrolled', scrollY > 8); }, { passive: true });
})();
