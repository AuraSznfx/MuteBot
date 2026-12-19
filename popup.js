const DEFAULTS = {
  enabled: true, comments: true, counts: true, bots: true,
  sites: { youtube: true, x: true, threads: true, instagram: true, facebook: true, reddit: true, tiktok: true, linkedin: true }
};
const NAMES = { threads: 'Threads', youtube: 'YouTube', x: 'X', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', reddit: 'Reddit', linkedin: 'LinkedIn' };
const $ = id => document.getElementById(id);
let s = DEFAULTS;

function render() {
  ['enabled', 'comments', 'counts', 'bots'].forEach(k => $(k).checked = !!s[k]);
  document.body.classList.toggle('off', !s.enabled);
  $('statusText').textContent = s.enabled ? 'Muting the noise' : 'MuteBot is off';
  $('botsRow').classList.toggle('disabled', !!s.comments);
  $('botsHint').textContent = s.comments
    ? 'Comments are fully muted right now. Turn off "Comments & replies" to use this.'
    : 'Showing comments, minus accounts with no profile picture';
  const box = $('sites');
  box.innerHTML = '';
  Object.keys(NAMES).forEach(k => {
    const row = document.createElement('label');
    row.className = 'site';
    const name = document.createElement('span');
    name.textContent = NAMES[k];
    const sw = document.createElement('span');
    sw.className = 'switch';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = s.sites[k] !== false;
    input.addEventListener('change', () => { s.sites[k] = input.checked; save(); });
    const knob = document.createElement('span');
    sw.append(input, knob);
    row.append(name, sw);
    box.append(row);
  });
}

function save() { chrome.storage.sync.set(s, () => { render(); setTimeout(refreshCount, 400); }); }

['enabled', 'comments', 'counts', 'bots'].forEach(k => $(k).addEventListener('change', e => { s[k] = e.target.checked; save(); }));

function refreshCount() {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const t = tabs[0];
    if (!t) return;
    chrome.tabs.sendMessage(t.id, { type: 'mb-get-count' }, res => {
      if (chrome.runtime.lastError || !res) { $('counter').hidden = true; return; }
      $('counter').hidden = false;
      $('count').textContent = res.count;
      const what = s.comments ? 'comments' : 'bot comments';
      $('countLabel').textContent = `${what} muted on ${NAMES[res.site] || 'this page'}`;
    });
  });
}

chrome.storage.sync.get(DEFAULTS, v => {
  s = { ...DEFAULTS, ...v, sites: { ...DEFAULTS.sites, ...(v.sites || {}) } };
  render();
  refreshCount();
});
