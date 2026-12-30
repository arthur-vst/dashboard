(function () {
  const $ = s => document.querySelector(s);
  $('#addr').textContent = location.origin + location.pathname.replace(/[^/]*$/, '') + '#h=';
  const types = [['Protein', 'protein'], ['Carbohydrates', 'carbs'], ['Total Fat', 'fat'], ['Water', 'water'], ['Sleep', 'sleep'], ['Resting Heart Rate', 'resting'], ['Heart Rate Variability', 'hrv']];
  $('#types').innerHTML = '<ul class="list">' + types.map(t => `<li><span class="grow">${t[0]}<span class="line2">First word: ${t[1]}</span></span></li>`).join('') + '</ul>';
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    let ok = true; try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); } catch (x) { ok = false; }
    const t = $('#toast'); t.innerHTML = '<span></span>'; t.firstChild.textContent = ok ? 'Address copied' : 'Press and hold the address to copy it.'; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 3000);
  });
})();
