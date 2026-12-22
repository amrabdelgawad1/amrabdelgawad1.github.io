// The older calculators: offer the email box once the visitor has changed a number and paused
(function(){ let t; document.querySelector('main').addEventListener('input', e => { if (e.target.closest('[data-mail-here]')) return; clearTimeout(t); t = setTimeout(() => window.toolResult && window.toolResult('free-calculators'), 2000); }); })();
