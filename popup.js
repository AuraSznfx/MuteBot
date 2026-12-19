const DEFAULTS = {
  enabled: true, comments: true, counts: true, bots: true, calm: false, words: false, kids: false, pin: '', picked: {},
  sites: { youtube: true, x: true, threads: true, instagram: true, facebook: true, reddit: true, tiktok: true, linkedin: true,
           twitch: true, kick: true, pinterest: true, news: true, other: true }
};
const NAMES = { threads: 'Threads', youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', x: 'X',
  reddit: 'Reddit', linkedin: 'LinkedIn', twitch: 'Twitch', kick: 'Kick', pinterest: 'Pinterest', news: 'News sites', other: 'Sites I added' };
const KID_LOCKED = ['comments', 'counts', 'calm', 'words'];
const $ = id => document.getElementById(id);
let s = DEFAULTS;
let unlocked = false;
let tab = null, tabInfo = null;

const sha = async t => {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mutebot:' + t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
};

function render() {
  const locked = !!s.pin && !unlocked;
  $('lock').hidden = !locked;
  $('app').hidden = locked;
  if (locked) { setTimeout(() => $('lockPin').focus(), 50); return; }

  ['enabled', 'comments', 'counts', 'bots', 'calm', 'words', 'kids'].forEach(k => $(k).checked = !!s[k]);
  KID_LOCKED.forEach(k => {
    const row = $(k).closest('.row');
    row.classList.toggle('locked', !!s.kids);
    if (s.kids) $(k).checked = true;
  });
  document.body.classList.toggle('off', !s.enabled);
  $('statusText').textContent = !s.enabled ? 'MuteBot is off' : s.kids ? 'Kids Mode is on' : 'Muting the noise';
  const commentsOn = s.kids || s.comments;
  $('botsRow').classList.toggle('disabled', commentsOn);
  $('botsHint').textContent = commentsOn
    ? 'Comments are fully muted right now. Turn off "Comments & replies" to use this.'
    : 'Showing comments, minus accounts with no profile picture';
  $('pinLinks').hidden = !s.pin;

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
    input.checked = s.kids || s.sites[k] !== false;
    input.disabled = !!s.kids;
    input.addEventListener('change', () => { s.sites[k] = input.checked; save(); });
    const knob = document.createElement('span');
    sw.append(input, knob);
    row.append(name, sw);
    box.append(row);
  });
  renderSite();
}

function renderSite() {
  const sec = $('thisSite');
  if (!tab || !/^https?:/.test(tab.url || '')) { sec.hidden = true; return; }
  sec.hidden = false;
  const url = new URL(tab.url);
  $('hostName').textContent = url.hostname.replace(/^www\./, '');
  const running = !!tabInfo;
  $('addSite').hidden = running;
  $('pickBtn').hidden = !running;
  const n = running ? (tabInfo.picks || 0) : 0;
  $('resetPicks').hidden = !n;
  $('pickCount').textContent = n;
}

function save() { chrome.storage.sync.set(s, () => { render(); setTimeout(refreshCount, 400); }); }

['enabled', 'comments', 'counts', 'bots', 'calm', 'words'].forEach(k =>
  $(k).addEventListener('change', e => { s[k] = e.target.checked; save(); }));

// Kids Mode: turning it on asks for a PIN if there isn't one yet
$('kids').addEventListener('change', e => {
  if (e.target.checked && !s.pin) { e.target.checked = false; showPinSetup(); return; }
  s.kids = e.target.checked; save();
});
function showPinSetup() { $('pinSetup').hidden = false; $('pinErr').hidden = true; $('pin1').value = $('pin2').value = ''; $('pin1').focus(); }
$('cancelPin').addEventListener('click', () => { $('pinSetup').hidden = true; });
$('changePin').addEventListener('click', showPinSetup);
$('removePin').addEventListener('click', () => { s.pin = ''; s.kids = false; save(); });
$('savePin').addEventListener('click', async () => {
  const a = $('pin1').value.trim(), b = $('pin2').value.trim();
  const err = t => { $('pinErr').textContent = t; $('pinErr').hidden = false; };
  if (!/^\d{4,8}$/.test(a)) return err('Use 4 to 8 numbers.');
  if (a !== b) return err('The two PINs do not match.');
  s.pin = await sha(a); s.kids = true; unlocked = true;
  $('pinSetup').hidden = true; save();
});

// Parent lock
async function tryUnlock() {
  const v = $('lockPin').value.trim();
  if (v && await sha(v) === s.pin) { unlocked = true; $('lockErr').hidden = true; render(); refreshCount(); return; }
  $('lockErr').hidden = false; $('lockPin').value = '';
  $('lock').classList.remove('shake'); void $('lock').offsetWidth; $('lock').classList.add('shake');
}
$('unlockBtn').addEventListener('click', tryUnlock);
$('lockPin').addEventListener('keydown', e => { if (e.key === 'Enter') tryUnlock(); });

// This site: add a new site, or hide something on the page
$('addSite').addEventListener('click', () => {
  const origin = new URL(tab.url).origin;
  chrome.permissions.request({ origins: [origin + '/*'] }, granted => {
    if (!granted) return;
    chrome.runtime.sendMessage({ type: 'mb-add-site', origin, tabId: tab.id }, () => setTimeout(refreshCount, 600));
  });
});
$('pickBtn').addEventListener('click', () => {
  chrome.tabs.sendMessage(tab.id, { type: 'mb-pick' }, () => window.close());
});
$('resetPicks').addEventListener('click', () => {
  const key = tabInfo && tabInfo.host;
  if (!key) return;
  const picked = { ...(s.picked || {}) };
  delete picked[key];
  s.picked = picked; save();
});

function refreshCount() {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    tab = tabs[0] || null;
    if (!tab) return;
    chrome.tabs.sendMessage(tab.id, { type: 'mb-get-count' }, res => {
      if (chrome.runtime.lastError || !res) { tabInfo = null; $('counter').hidden = true; renderSite(); return; }
      tabInfo = res;
      $('counter').hidden = false;
      $('count').textContent = res.count;
      const what = (s.kids || s.comments) ? 'comments' : 'bot comments';
      $('countLabel').textContent = `${what} muted on ${NAMES[res.site] || 'this page'}`;
      renderSite();
    });
  });
}

chrome.storage.sync.get(DEFAULTS, v => {
  s = { ...DEFAULTS, ...v, sites: { ...DEFAULTS.sites, ...(v.sites || {}) }, picked: v.picked || {} };
  render();
  refreshCount();
});
