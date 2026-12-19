// MuteBot content script. Runs only inside your browser. Sends nothing anywhere.
// How it works: each site has (1) plain CSS selectors and (2) a mark() function that tags
// tricky elements with classes. One <style> tag decides what is hidden based on your settings,
// so flipping a switch in the popup applies instantly without reloading.
(() => {
  if (window.__muteBot) return;
  window.__muteBot = true;

  const DEFAULTS = {
    enabled: true,
    comments: true, // hide comments and replies
    counts: true,   // hide likes, views and other numbers
    bots: true,     // when comments are showing: hide accounts with no profile picture
    calm: false,    // YouTube: no Shorts, no recommended sidebar, no end screens, autoplay off
    words: false,   // blur swear words on the page
    kids: false,    // Kids Mode: forces everything above on (PIN protected in the popup)
    pin: '',
    picked: {},     // host -> CSS selectors the user clicked to hide ("Hide something on this page")
    sites: { youtube: true, x: true, threads: true, instagram: true, facebook: true, reddit: true, tiktok: true, linkedin: true,
             twitch: true, kick: true, pinterest: true, news: true, other: true }
  };
  // Kids Mode overrides the individual switches.
  const effective = s => s.kids
    ? { ...s, enabled: true, comments: true, counts: true, calm: true, words: true, sites: Object.fromEntries(Object.keys(s.sites).map(k => [k, true])) }
    : s;

  const NUM = /^[\d.,]+\s*[KkMmBb]?$/;
  const IG_DEFAULT_AVATAR = '44884218_345707102882519_2446069589734326272_n';

  const xp = (q, ctx = document) => {
    const r = document.evaluate(q, ctx, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    const out = [];
    for (let i = 0; i < r.snapshotLength; i++) out.push(r.snapshotItem(i));
    return out;
  };
  // Tags are data- attributes, not classes: React re-renders className and would wipe classes.
  const tag = (el, kind) => el && el.setAttribute && !el.hasAttribute('data-' + kind) && el.setAttribute('data-' + kind, '');
  const NUM_BTN = (scope = document) => scope.querySelectorAll('[role="button"], button').forEach(b => {
    if (!NUM.test(b.innerText.trim())) return;
    b.querySelectorAll('span').forEach(x => { if (!x.children.length && NUM.test(x.textContent.trim())) tag(x, 'mb-n'); });
  });

  // Text that belongs to the element itself (ignores child icons), e.g. "1.8K views" next to a chevron.
  const ownText = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
  const tagByOwnText = (words, rx, kind = 'mb-n') =>
    xp('//*[' + words.map(w => `text()[contains(., "${w}")]`).join(' or ') + ']')
      .forEach(e => { if (rx.test(ownText(e))) tag(e, kind); });
  // Numbers (and "35 reactions") near a post's action buttons. Climbs from each button until it finds them.
  const COUNT_RX = /^[\d,.]+\s*[KkMmBb]?(\s+(comments?|reposts?|reactions?|likes?|shares?|views?))?$/;
  const isCount = e => e.childElementCount === 0 && COUNT_RX.test(e.textContent.trim());
  const tagNumsNear = (buttonSel, maxUp = 6) => document.querySelectorAll(buttonSel).forEach(b => {
    let e = b;
    for (let i = 0; i < maxUp && e; i++) { e = e.parentElement; if (e && [...e.querySelectorAll('span,p,div')].some(isCount)) break; }
    if (!e || e === document.body) return;
    [...e.querySelectorAll('span,p,div')].filter(isCount).filter(x => !x.closest('[data-mb-c]')).forEach(x => tag(x, 'mb-n'));
  });

  // Number next to an icon button (likes, replies, reposts, shares).
  const tagCountsNearIcons = (labels) => {
    const sel = labels.map(l => `svg[aria-label="${l}"]`).join(',');
    document.querySelectorAll(sel).forEach(svg => {
      const box = svg.closest('[role="button"]') || svg.closest('button') || svg.parentElement?.parentElement;
      if (!box) return;
      const scope = box.parentElement || box;
      scope.querySelectorAll('span').forEach(s => {
        if (!s.children.length && NUM.test(s.textContent.trim())) tag(s, 'mb-n');
      });
    });
  };

  const SITES = {
    youtube: {
      hosts: ['youtube.com'],
      css: {
        comments: [
          'ytd-comments#comments',
          '#comments.ytd-watch-flexy',
          'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-comments-section"]',
          'ytd-live-chat-frame', '#chat-container'
        ],
        counts: [
          'like-button-view-model .yt-spec-button-shape-next__button-text-content',
          'like-button-view-model [class*="ButtonTextContent"]',
          '#owner-sub-count',
          'ytd-watch-info-text #info > span:first-child',
          'ytd-video-meta-block #metadata-line > span:first-of-type',
          '#comments-button .yt-spec-button-shape-with-label__label',
          'reel-action-bar-view-model .yt-spec-button-shape-with-label__label',
          'ytd-comments-header-renderer #count'
        ],
        calm: [
          'ytd-reel-shelf-renderer', 'ytd-rich-shelf-renderer[is-shorts]', 'ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])',
          'ytd-guide-entry-renderer:has(a[title="Shorts"])', 'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
          'yt-chip-cloud-chip-renderer:has(yt-formatted-string[title="Shorts"])', 'grid-shelf-view-model',
          'ytd-watch-flexy #secondary #related', 'ytd-watch-next-secondary-results-renderer',
          '.ytp-endscreen-content', '.ytp-ce-element', '.ytp-autonav-endscreen-countdown-overlay', '.ytp-fullscreen-grid',
          'ytd-reel-video-renderer', 'ytd-shorts'
        ]
      },
      mark() {
        // "1.2M views" / "3K watching" under every video thumbnail
        tagByOwnText([' view', ' watching', 'No views', ' hype point'], /^([\d.,]+\s*[KkMmBb]?\s+(views?|watching|hype points?)|No views)$/);
        // New sidebar layout shows views as a bare number next to a play icon
        document.querySelectorAll('yt-content-metadata-view-model span, #metadata-line span').forEach(x => {
          if (!x.children.length && NUM.test(x.textContent.trim())) tag(x, 'mb-n');
        });
        // No rabbit holes: switch YouTube's autoplay off once per page
        if (root.hasAttribute('data-mb-on') && root.hasAttribute('data-mb-calm')) {
          const ap = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
          if (ap && !ap.dataset.mbDone) { ap.dataset.mbDone = '1'; ap.click(); }
          if (/^\/shorts\//.test(location.pathname)) location.replace('/');
        }
        // "Hype this video" panel total
        tagByOwnText(['Hype this video'], /^Hype this video$/, 'mb-hy');
        document.querySelectorAll('[data-mb-hy]').forEach(h => {
          const box = h.parentElement && h.parentElement.parentElement;
          if (box) box.querySelectorAll('span,div,p').forEach(x => { if (!x.children.length && NUM.test(x.textContent.trim())) tag(x, 'mb-n'); });
        });
      }
    },

    x: {
      hosts: ['x.com', 'twitter.com'],
      css: {
        comments: [],
        counts: [
          '[data-testid="reply"] [data-testid="app-text-transition-container"]',
          '[data-testid="retweet"] [data-testid="app-text-transition-container"]',
          '[data-testid="unretweet"] [data-testid="app-text-transition-container"]',
          '[data-testid="like"] [data-testid="app-text-transition-container"]',
          '[data-testid="unlike"] [data-testid="app-text-transition-container"]',
          '[data-testid="bookmark"] [data-testid="app-text-transition-container"]',
          'a[href$="/analytics"] [data-testid="app-text-transition-container"]'
        ]
      },
      mark() {
        if (!/\/status\/\d+/.test(location.pathname)) return;
        const focal = document.querySelector('article[data-testid="tweet"][tabindex="-1"]');
        const fc = focal && focal.closest('[data-testid="cellInnerDiv"]');
        if (!fc) return;
        let after = false;
        document.querySelectorAll('[data-testid="cellInnerDiv"]').forEach(c => {
          if (c === fc) { after = true; return; }
          if (!after) return;
          tag(c, 'mb-c'); // replies plus "show more replies" rows
          if (c.querySelector('img[src*="default_profile_images"]')) tag(c, 'mb-b');
        });
      }
    },

    threads: {
      hosts: ['threads.net', 'threads.com'],
      css: { comments: [], counts: [] },
      count: () => document.querySelectorAll('[data-mb-c] div[data-pressable-container="true"]').length,
      mark() {
        if (/\/post\//.test(location.pathname)) {
          const posts = [...document.querySelectorAll('div[data-pressable-container="true"]')];
          if (posts.length > 1) {
            // Replies sit next to the main post in one list. Hide every list item that is not the
            // main post. Hiding the whole item (with Threads' "load more" spinner) also stops the
            // page from endlessly loading replies nobody will see.
            const seen = new Set();
            for (let e = posts[0]; e; e = e.parentElement) seen.add(e);
            let list = posts[1];
            while (list && !seen.has(list)) list = list.parentElement;
            if (list) [...list.children].forEach(c => { if (!c.contains(posts[0])) tag(c, 'mb-c'); });
          }
          posts.slice(1).forEach(p => {
            const img = p.querySelector('img');
            if (img && (img.src || '').includes(IG_DEFAULT_AVATAR)) tag(p, 'mb-b');
          });
        }
        // "Show replies" rows under hidden replies
        xp('//span[normalize-space(text())="Show replies" or normalize-space(text())="View more replies" or normalize-space(text())="Show more replies"]')
          .forEach(s => tag(s.closest('[role="button"]') || s.parentElement, 'mb-c'));
        // "13.1M views" / "14,762 views"
        tagByOwnText([' view'], /^[\d.,]+\s*[KkMmBb]?\s+views?$/);
        // Threads action buttons have no labels: a button whose text is only a number is a count.
        NUM_BTN(document);
        tagCountsNearIcons(['Like', 'Unlike', 'Reply', 'Comment', 'Repost', 'Share']);
      }
    },

    instagram: {
      hosts: ['instagram.com'],
      css: {
        comments: [],
        counts: ['a[href*="/liked_by/"]']
      },
      count: () => document.querySelectorAll('[data-mb-c]').length,
      mark() {
        // Every comment has its own "Reply" button. Find the list whose children hold those
        // buttons and hide all of its children. The post caption lives outside that list.
        const leaves = [...document.querySelectorAll('span,div')].filter(e => e.childElementCount === 0 && e.textContent.trim() === 'Reply');
        const has = c => leaves.some(l => c.contains(l));
        const lists = new Set();
        for (const lf of leaves) {
          for (let e = lf.parentElement; e && e !== document.body; e = e.parentElement) {
            if ([...e.children].filter(has).length >= 2) { lists.add(e); break; }
          }
        }
        lists.forEach(L => [...L.children].forEach(c => {
          tag(c, 'mb-c');
          const img = c.querySelector('img');
          if (img && (img.src || '').includes(IG_DEFAULT_AVATAR)) tag(c, 'mb-b');
        }));
        // "68,464 likes" lines and the numbers on the heart / comment / share buttons
        xp('//*[not(*) and (contains(text()," likes") or contains(text()," like"))]').forEach(x => {
          if (/^[\d.,]+\s*[KkMm]?\s+likes?$/.test(x.textContent.trim())) tag(x, 'mb-n');
        });
        NUM_BTN(document);
      }
    },

    facebook: {
      hosts: ['facebook.com'],
      css: {
        comments: [
          'div[role="article"][aria-label^="Comment by"]',
          'div[role="article"][aria-label^="Reply by"]'
        ],
        counts: ['span[aria-label^="See who reacted"]', 'div[aria-label^="See who reacted"]']
      },
      mark() {
        xp('//span[contains(text()," comment") or contains(text()," share") or contains(text()," view")]').forEach(s => {
          if (/^[\d.,]+\s*[KkMm]?\s+(comments?|shares?|views?)$/.test(s.textContent.trim())) tag(s, 'mb-n');
        });
        xp('//span[starts-with(normalize-space(.),"View more comments") or starts-with(normalize-space(.),"View all") or contains(normalize-space(.)," replies") or contains(normalize-space(.)," reply")]')
          .forEach(s => { const b = s.closest('[role="button"]'); if (b && b.textContent.length < 60) tag(b, 'mb-c'); });
        // "View hidden comments" row and its "14 of 52" counter
        tagByOwnText(['View hidden comments'], /^View hidden comments$/, 'mb-hc');
        document.querySelectorAll('[data-mb-hc]').forEach(h => {
          let row = h; for (let i = 0; i < 4 && row.parentElement; i++) { row = row.parentElement; if (/\d+ of \d+/.test(row.innerText)) break; }
          tag(row, 'mb-c');
        });
        // Bare numbers next to Like / Comment / Share
        tagNumsNear('[aria-label^="React with Like to"], [aria-label^="Comment on "], [aria-label^="Share "], [aria-label^="Like: "], [role="button"][aria-label="Like"], [role="button"][aria-label^="Leave a comment"]', 5);
      }
    },

    reddit: {
      hosts: ['reddit.com'],
      css: {
        comments: ['shreddit-comment-tree', '#comment-tree', '.commentarea', 'shreddit-comments-sort-dropdown'],
        counts: ['.score', '.likes', '.dislikes', '.unvoted .score', 'shreddit-post faceplate-number']
      },
      mark() {
        // New Reddit keeps vote and comment numbers inside each post's shadow DOM, out of CSS reach.
        const hideN = root.hasAttribute('data-mb-on') && root.hasAttribute('data-mb-counts');
        document.querySelectorAll('shreddit-post, shreddit-comment').forEach(p => {
          const sr = p.shadowRoot; if (!sr) return;
          sr.querySelectorAll('faceplate-number, [data-post-click-location="comments-button"] span').forEach(n => {
            if (NUM.test(n.textContent.trim()) || n.tagName === 'FACEPLATE-NUMBER') n.style.visibility = hideN ? 'hidden' : '';
          });
        });
      }
    },

    tiktok: {
      hosts: ['tiktok.com'],
      css: {
        comments: ['[data-e2e="comment-list"]', '[class*="DivCommentListContainer"]', '[class*="DivCommentContainer"]', '[data-e2e="comment-level-1"]'],
        counts: [
          '[data-e2e="like-count"]', '[data-e2e="comment-count"]', '[data-e2e="share-count"]',
          '[data-e2e="undefined-count"]', '[data-e2e="video-views"]',
          '[data-e2e="browse-like-count"]', '[data-e2e="browse-comment-count"]'
        ]
      },
      mark() {}
    },

    linkedin: {
      hosts: ['linkedin.com'],
      css: {
        comments: ['.comments-comments-list', '.comments-comment-list__container', 'article.comments-comment-entity', '.comments-comment-item'],
        counts: ['.social-details-social-counts']
      },
      mark() {
        // 2026 layout has scrambled class names. Each comment has a "View more options for X's comment."
        // button; climb to the block just under the post's own Comment button = the comment section.
        document.querySelectorAll('button[aria-label$="’s comment."], button[aria-label$="\'s comment."]').forEach(b => {
          let e = b;
          while (e.parentElement && e.parentElement !== document.body && !e.parentElement.querySelector('button[aria-label="Comment"]')) e = e.parentElement;
          if (e.parentElement && e.parentElement !== document.body) tag(e, 'mb-c');
        });
        tagNumsNear('button[aria-label="Comment"]', 6);
      }
    },

    twitch: {
      hosts: ['twitch.tv'],
      css: {
        comments: ['.chat-shell', '.stream-chat', '[data-test-selector="chat-scrollable-area__message-container"]', '.right-column--theatre .chat-room', 'section[data-test-selector="chat-room-component-layout"]', '.video-chat'],
        counts: ['[data-a-target="animated-channel-viewers-count"]', 'p[data-a-target="animated-channel-viewers-count"]', '.tw-media-card-stat', '[data-a-target="preview-card-channel-link"] + div p']
      },
      mark() {}
    },

    kick: {
      hosts: ['kick.com'],
      css: {
        comments: ['#chatroom', '#channel-chatroom', '[data-chat-entry]', '#chatroom-messages'],
        counts: ['[data-testid="viewer-count"]']
      },
      mark() { tagByOwnText([' viewer', ' watching'], /^[\d.,]+\s*[KkMm]?\s+(viewers?|watching)$/); }
    },

    pinterest: {
      hosts: ['pinterest.com'],
      css: {
        comments: ['[data-test-id="comment-list"]', '[data-test-id="comments"]', '[data-test-id="unauth-comments"]', '[data-test-id="closeup-comments"]', '[data-test-id="canonical-comments"]'],
        counts: ['[data-test-id="reaction-count"]', '[data-test-id="pin-reaction-count"]']
      },
      mark() {}
    },

    // News sites and blogs: most use the same few comment systems (Disqus, OpenWeb, Viafoura, Coral).
    news: {
      hosts: ['cnn.com', 'foxnews.com', 'nypost.com', 'dailymail.co.uk', 'usatoday.com', 'washingtonpost.com', 'nytimes.com',
              'theguardian.com', 'news.yahoo.com', 'sports.yahoo.com', 'finance.yahoo.com', 'msn.com', 'nbcnews.com', 'foxbusiness.com', 'newsweek.com', 'independent.co.uk',
              'medium.com', 'substack.com'],
      css: { comments: [], counts: [] },
      mark() {}
    }
  };

  // Comment systems shared by thousands of sites. Used for news sites and any site the user adds.
  const COMMON_COMMENTS = [
    '#disqus_thread', 'iframe[src*="disqus.com"]',
    '[id^="spot-im"]', '[data-spotim-module]', '[data-spot-im-module-default-area]', 'iframe[src*="spot.im"]', '[data-openweb-ad]', '[id*="openweb"]', 'div[data-ow-module]',
    'vf-conversations', '.vf-comments', '[data-viafoura]', '.viafoura',
    '#coral_thread', '#coral-thread', 'iframe[src*="coral"]', '[id^="coral"]',
    '.fb-comments', 'iframe[src*="facebook.com/plugins/comments"]',
    '#comments', '#comment-section', '#commentsContainer', '.comments-section', '.comment-section', '.article-comments', '.comments-container',
    'section#comments', '[data-testid="comments"]', '[data-component="comments"]', '.js-comments', '.comments-page', '.comments-list',
    'button[aria-label^="responses"]', '[data-testid="responses"]', '.post-comments', '#yc-comments', '.ya-comments', '#commentsSection',
    '.cmt-container', '.dms-comments', '.comments-wrapper'
  ];
  SITES.news.css.comments = COMMON_COMMENTS;
  // Any other site the user turns on with "Mute comments on this site"
  SITES.other = { hosts: [], css: { comments: COMMON_COMMENTS, counts: [] }, mark() {} };

  const host = location.hostname.replace(/^www\.|^m\.|^mobile\./, '');
  const siteKey = Object.keys(SITES).find(k => SITES[k].hosts.some(h => host === h || host.endsWith('.' + h))) || 'other';
  const site = SITES[siteKey];

  let settings = DEFAULTS;
  const root = document.documentElement;

  // One stylesheet. What it hides depends on data- attributes on <html>.
  const on = 'html[data-mb-on]';
  const rules = [];
  const hide = (prefix, sels) => sels.length && rules.push(`${sels.map(s => `${prefix} ${s}`).join(',\n')}{display:none!important}`);
  hide(`${on}[data-mb-comments]`, ['[data-mb-c]', ...site.css.comments]);
  hide(`${on}[data-mb-counts]`, ['[data-mb-n]', ...site.css.counts]);
  hide(`${on}[data-mb-bots]:not([data-mb-comments])`, ['[data-mb-b]']);
  hide(`${on}[data-mb-calm]`, site.css.calm || []);
  rules.push(`${on}[data-mb-picking] [data-mb-hover]{outline:3px solid #C9A227!important;outline-offset:-3px!important;cursor:crosshair!important}`);
  const style = document.createElement('style');
  style.id = 'mutebot-style';
  style.textContent = rules.join('\n');
  (document.head || root).appendChild(style);
  // Things the user clicked to hide on this site
  const pickedStyle = document.createElement('style');
  pickedStyle.id = 'mutebot-picked';
  (document.head || root).appendChild(pickedStyle);
  const pickedKey = host;

  const validSel = q => { try { document.querySelector(q); return true; } catch (e) { return false; } };
  const apply = () => {
    const eff = effective(settings);
    const picks = ((settings.picked && settings.picked[pickedKey]) || []).filter(validSel);
    pickedStyle.textContent = picks.length ? `${on} :is(${picks.join(',')}){display:none!important}` : '';
    root.toggleAttribute('data-mb-on', !!eff.enabled && eff.sites[siteKey] !== false);
    root.toggleAttribute('data-mb-comments', !!eff.comments);
    root.toggleAttribute('data-mb-counts', !!eff.counts);
    root.toggleAttribute('data-mb-bots', !!eff.bots);
    root.toggleAttribute('data-mb-calm', !!eff.calm);
    root.toggleAttribute('data-mb-words', !!eff.words);
    try { site.mark(); } catch (e) {}
    censor();
    report();
  };

  // ---- Bad-word filter: swaps swear words for dots in the page text (never inside text boxes) ----
  // Word list is base64 so the source code itself stays clean to read.
  const BAD = atob('ZnVjayBmdWNraW5nIGZ1Y2tlZCBmdWNrZXIgbW90aGVyZnVja2VyIHNoaXQgc2hpdHR5IGJ1bGxzaGl0IGJpdGNoIGJpdGNoZXMgYXNzaG9sZSBiYXN0YXJkIGRpY2sgZGlja2hlYWQgcHVzc3kgY3VudCBzbHV0IHdob3JlIG5pZ2dhIG5pZ2dlciBmYWdnb3QgZmFnIHJldGFyZCByZXRhcmRlZCBkYW1uIGdvZGRhbW4gY3JhcCBwaXNzIHBpc3NlZCBjb2NrIHR3YXQgd2Fua2VyIGRvdWNoZSBkb3VjaGViYWcgamFja2FzcyBkdW1iYXNzIGt5cw==').split(' ');
  const BAD_RX = new RegExp('\\b(' + BAD.join('|') + ')\\b', 'gi');
  const original = new Map(); // text node -> original text, so turning the filter off restores the page
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|NOSCRIPT|CODE|PRE)$/;
  const censor = () => {
    const onWords = root.hasAttribute('data-mb-on') && root.hasAttribute('data-mb-words');
    if (!onWords) {
      if (original.size) { original.forEach((t, n) => { if (n.isConnected) n.textContent = t; }); original.clear(); }
      return;
    }
    if (!document.body) return;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        const p = n.parentElement;
        if (!p || SKIP.test(p.tagName) || p.isContentEditable) return NodeFilter.FILTER_REJECT;
        BAD_RX.lastIndex = 0;
        return BAD_RX.test(n.textContent) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    const hits = [];
    while (w.nextNode()) hits.push(w.currentNode);
    hits.forEach(n => {
      if (!original.has(n)) original.set(n, n.textContent);
      n.textContent = n.textContent.replace(BAD_RX, m => m[0] + '•'.repeat(m.length - 1));
    });
  };

  // ---- "Hide something on this page": hover to highlight, click to hide, Esc to stop ----
  let picking = false, hovered = null, banner = null;
  const cssPath = el => {
    if (el.id && !/\d{3,}/.test(el.id) && validSel('#' + CSS.escape(el.id))) return '#' + CSS.escape(el.id);
    const parts = [];
    for (let e = el; e && e !== document.body && parts.length < 6; e = e.parentElement) {
      if (e.id && !/\d{3,}/.test(e.id)) { parts.unshift('#' + CSS.escape(e.id)); break; }
      const tagName = e.tagName.toLowerCase();
      const sib = e.parentElement ? [...e.parentElement.children].filter(c => c.tagName === e.tagName) : [];
      parts.unshift(sib.length > 1 ? `${tagName}:nth-of-type(${sib.indexOf(e) + 1})` : tagName);
    }
    return parts.join(' > ');
  };
  const onOver = e => { if (hovered) hovered.removeAttribute('data-mb-hover'); hovered = e.target; if (hovered !== banner) hovered.setAttribute('data-mb-hover', ''); };
  const stopPicking = () => {
    picking = false; root.removeAttribute('data-mb-picking');
    if (hovered) hovered.removeAttribute('data-mb-hover');
    document.removeEventListener('mouseover', onOver, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    if (banner) banner.remove(); banner = null;
  };
  const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); stopPicking(); } };
  const onClick = e => {
    if (e.target === banner) return;
    e.preventDefault(); e.stopPropagation();
    const q = cssPath(e.target);
    stopPicking();
    if (!q || !hasChrome) return;
    chrome.storage.sync.get({ picked: {} }, v => {
      const picked = v.picked || {};
      const list = picked[pickedKey] || [];
      if (!list.includes(q)) list.push(q);
      picked[pickedKey] = list.slice(-40);
      chrome.storage.sync.set({ picked });
    });
  };
  const startPicking = () => {
    if (picking) return;
    picking = true; root.setAttribute('data-mb-picking', '');
    banner = document.createElement('div');
    banner.textContent = 'MuteBot: click anything to hide it. Press Esc to cancel.';
    banner.style.cssText = 'position:fixed;z-index:2147483647;top:12px;left:50%;transform:translateX(-50%);background:#0B0B0F;color:#E8C766;border:1px solid #C9A227;border-radius:10px;padding:10px 16px;font:600 13px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.4);pointer-events:none';
    document.documentElement.appendChild(banner);
    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
  };

  // How many comments are hidden on this page (for the popup and the icon badge).
  const hiddenCount = () => {
    if (!root.hasAttribute('data-mb-on')) return 0;
    if (root.hasAttribute('data-mb-comments')) {
      if (site.count) return site.count();
      let n = document.querySelectorAll('[data-mb-c]').length;
      site.css.comments.forEach(s => { try { n += document.querySelectorAll(s).length; } catch (e) {} });
      return n;
    }
    return root.hasAttribute('data-mb-bots') ? document.querySelectorAll('[data-mb-b]').length : 0;
  };
  let lastReported = -1;
  const report = () => {
    const n = hiddenCount();
    if (n === lastReported) return;
    lastReported = n;
    try { chrome.runtime.sendMessage({ type: 'mb-count', count: n }); } catch (e) {}
  };

  let lastUrl = location.href;
  const tick = () => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      document.querySelectorAll('[data-mb-c],[data-mb-n],[data-mb-b]').forEach(el => { el.removeAttribute('data-mb-c'); el.removeAttribute('data-mb-n'); el.removeAttribute('data-mb-b'); });
    }
    try { site.mark(); } catch (e) {}
    censor();
    if (!document.getElementById('mutebot-style')) (document.head || root).appendChild(style);
    if (!document.getElementById('mutebot-picked')) (document.head || root).appendChild(pickedStyle);
    report();
  };

  let timer = null;
  const schedule = () => { if (!timer) timer = setTimeout(() => { timer = null; tick(); }, 250); };
  new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
  setInterval(tick, 2000); // safety net for SPA navigation

  const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;
  if (hasChrome) {
    chrome.storage.sync.get(DEFAULTS, s => { settings = { ...DEFAULTS, ...s, sites: { ...DEFAULTS.sites, ...(s.sites || {}) }, picked: s.picked || {} }; apply(); });
    chrome.storage.onChanged.addListener(() => {
      chrome.storage.sync.get(DEFAULTS, s => { settings = { ...DEFAULTS, ...s, sites: { ...DEFAULTS.sites, ...(s.sites || {}) }, picked: s.picked || {} }; apply(); });
    });
    chrome.runtime.onMessage.addListener((msg, _s, reply) => {
      if (msg && msg.type === 'mb-get-count') reply({ count: hiddenCount(), site: siteKey, host: pickedKey, picks: ((settings.picked || {})[pickedKey] || []).length });
      if (msg && msg.type === 'mb-pick') { startPicking(); reply({ ok: true }); }
    });
  }
  apply();
  tick();
})();
