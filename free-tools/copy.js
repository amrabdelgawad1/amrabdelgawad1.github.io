document.addEventListener('click', e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  navigator.clipboard.writeText(b.getAttribute('data-copy')).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); window.toolResult && window.toolResult('text-templates'); }).catch(() => { b.textContent = 'Select the text to copy it'; });
});
