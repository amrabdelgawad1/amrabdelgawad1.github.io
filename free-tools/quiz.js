(function(){
  const f = document.getElementById('quiz'), out = document.getElementById('out');
  f.addEventListener('submit', e => {
    e.preventDefault();
    const s = [...f.querySelectorAll('input:checked')].reduce((a, i) => a + Number(i.value), 0);
    const r = s >= 17 ? ['Ready to practise on real calls', 'You have the habits. Work on offers and negotiation.', '/courses/c/?id=course', 'See the Acquisitions Playbook']
      : s >= 11 ? ['Close, with gaps to fill', 'Learn follow-up and qualifying until they feel automatic.', '/courses/c/?id=lead', 'See the Lead Management Playbook']
      : ['Start with the phone', 'Calling comes first. The rest gets easier once you are comfortable talking to owners.', '/courses/c/?id=cold', 'See the Cold Calling Playbook'];
    out.hidden = false;
    out.innerHTML = '<p class="tl-big">' + s + ' / 20</p><h2>' + r[0] + '</h2><p>' + r[1] + '</p><p><a class="btn btn-primary" href="' + r[2] + '">' + r[3] + '</a></p><p class="tl-count">This quiz is a rough guide, not a hiring decision.</p>';
    out.scrollIntoView({ behavior:'smooth', block:'nearest' });
    window.toolResult && window.toolResult('ready-quiz');
  });
})();
