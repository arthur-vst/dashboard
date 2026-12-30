/* Runs before the page is drawn, so a chosen appearance never flashes. */
try { const t = localStorage.getItem('desk.theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) { /* follow the iPhone */ }
