(() => {
  const section = document.getElementById('baytGamesSection');
  const mount = document.getElementById('baytGamesMount');
  const back = document.getElementById('baytGamesBack');
  const key = 'taallam.trial.bayt.active-v1';
  let carry = false;
  try { carry = performance.getEntriesByType('navigation')[0]?.type === 'reload' && sessionStorage.getItem(key) === '1'; } catch (_) {}
  window.takeTaallamBaytEmbeddedReload = child => {
    if (!carry || mount.firstElementChild?.contentWindow !== child) return false;
    carry = false;
    return true;
  };
  let preparing=false;
  const sync = async () => {
    if (!section.classList.contains('active')) { if (mount.firstChild) { mount.replaceChildren(); carry = false; try { sessionStorage.removeItem(key); } catch (_) {} } return; }
    if (mount.firstChild||preparing) return;
    // Mount only after reading the local membership directory; never guess an ID from result rows.
    if(typeof atPinnedBaytOrigin==='function'&&atPinnedBaytOrigin()) {
      preparing=true;
      try {await window.StudentStore.prepareRecoveryDirectory();}finally {preparing=false;}
      if(!section.classList.contains('active')||mount.firstChild)return;
    }
    // Bayt is also still accessible from the existing Games card. Use the host's actual navigation path.
    if (back) {
      const path = window.taNav?.stack();
      const destination = path?.[path.length - 2] === 'home' ? 'home' : 'games';
      const label = destination === 'home' ? 'رجوع إلى الرئيسية' : 'رجوع إلى الألعاب التعليمية';
      back.textContent = label;
      back.setAttribute('aria-label', label);
      back.onclick = () => window.showScreen(destination);
    }
    const frame = document.createElement('iframe');
    frame.title = 'بيت الحروف';
    frame.allow = 'autoplay; fullscreen';
    frame.src = './bayt-games/index.html';
    try { sessionStorage.setItem(key, '1'); } catch (_) {}
    mount.append(frame);
  };
  new MutationObserver(sync).observe(section, {attributes:true, attributeFilter:['class']});
  sync();
})();
