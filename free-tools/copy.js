const AR = document.documentElement.lang === 'ar';
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  navigator.clipboard.writeText(b.getAttribute('data-copy')).then(() => { b.textContent = AR ? 'اتنسخ' : 'Copied'; setTimeout(() => { b.textContent = AR ? 'انسخ' : 'Copy'; }, 1500); window.toolResult && window.toolResult('text-templates'); }).catch(() => { b.textContent = AR ? 'حدد النص عشان تنسخه' : 'Select the text to copy it'; });
});
