(function () {
  const $ = s => document.querySelector(s);
  $('#addr').textContent = location.origin + location.pathname.replace(/[^/]*$/, '') + '#h=';
  const types = ['Dietary Calories', 'Protein', 'Carbohydrates', 'Total Fat', 'Water', 'Sleep', 'Resting Heart Rate', 'Heart Rate Variability'];
  $('#types').innerHTML = types.map(t => `<li><span class="grow">${t}</span></li>`).join('');
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    let ok = true; try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); } catch (x) { ok = false; }
    const t = $('#toast'); t.innerHTML = '<span></span>'; t.firstChild.textContent = ok ? 'Address copied' : 'Press and hold the address to copy it.'; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 3000);
  });
})();
