(function () {
  'use strict';

  var ITEMS = window.PORTFOLIO || [];
  var CATS = window.PORTFOLIO_CATS || [];

  var $gallery = document.getElementById('gallery');
  var $filters = document.getElementById('filters');
  var $lb = document.getElementById('lb');
  var $lbMedia = document.getElementById('lbMedia');
  var $lbCount = document.getElementById('lbCount');
  var $lbCap = document.getElementById('lbCap');

  var state = { cat: 'all', list: [], index: 0 };

  /* ---------- build gallery ---------- */

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function renderFilters() {
    var all = el('button', 'chip on', '全部<span class="n">' + ITEMS.length + '</span>');
    all.type = 'button';
    all.dataset.cat = 'all';
    $filters.appendChild(all);

    CATS.forEach(function (c) {
      var n = ITEMS.filter(function (i) { return i.cat === c.key; }).length;
      if (!n) return;
      var b = el('button', 'chip', c.label + '<span class="n">' + n + '</span>');
      b.type = 'button';
      b.dataset.cat = c.key;
      $filters.appendChild(b);
    });

    $filters.addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      var cat = b.dataset.cat;
      if (cat === state.cat) return;
      state.cat = cat;
      Array.prototype.forEach.call($filters.children, function (c) {
        c.classList.toggle('on', c === b);
      });
      renderGallery(true);
    });
  }

  function renderGallery(reset) {
    state.list = ITEMS.filter(function (i) {
      return state.cat === 'all' || i.cat === state.cat;
    });
    $gallery.innerHTML = '';
    var frag = document.createDocumentFragment();

    state.list.forEach(function (item, idx) {
      var card = el('button', 'card' + (item.type === 'video' ? ' video' : ''));
      card.type = 'button';
      card.dataset.idx = idx;
      card.setAttribute('aria-label', '查看作品：' + item.alt);

      var img = document.createElement('img');
      img.src = item.thumb;
      img.alt = item.alt;
      img.loading = idx < 6 ? 'eager' : 'lazy';
      img.decoding = 'async';
      if (idx < 2) img.setAttribute('fetchpriority', 'high');
      if (item.w && item.h) {
        img.width = item.w;
        img.height = item.h;
      }
      img.addEventListener('load', function () { img.classList.add('loaded'); });
      if (img.complete) img.classList.add('loaded');
      card.appendChild(img);

      if (item.type === 'video') card.appendChild(el('span', 'play'));
      card.appendChild(el('span', 'tag', item.catLabel));
      frag.appendChild(card);
    });

    $gallery.appendChild(frag);
    layout();
    if (reset) window.scrollTo({ top: Math.min(window.scrollY, $gallery.offsetTop - 60), behavior: 'smooth' });
  }

  /* ---------- masonry (row-first, shortest column wins) ---------- */

  var lastWidth = 0;

  function layout() {
    var cs = getComputedStyle($gallery);
    var padL = parseFloat(cs.paddingLeft) || 0;
    var padR = parseFloat(cs.paddingRight) || 0;
    var padT = parseFloat(cs.paddingTop) || 0;
    var gap = parseFloat(cs.getPropertyValue('--gap')) || 12;
    var inner = $gallery.clientWidth - padL - padR;
    if (inner <= 0) return;
    lastWidth = $gallery.clientWidth;

    var cols = inner >= 1000 ? 4 : inner >= 620 ? 3 : 2;
    var colW = (inner - gap * (cols - 1)) / cols;
    var heights = [];
    for (var i = 0; i < cols; i++) heights.push(0);

    var els = $gallery.children;
    for (var k = 0; k < els.length; k++) {
      var item = state.list[k];
      if (!item) break;
      var h = colW * ((item.h || 3) / (item.w || 2));
      var c = 0;
      for (var j = 1; j < cols; j++) if (heights[j] < heights[c] - 0.5) c = j;
      var el = els[k];
      el.style.width = colW + 'px';
      el.style.height = h + 'px';
      el.style.transform = 'translate(' + (padL + c * (colW + gap)) + 'px,' + (padT + heights[c]) + 'px)';
      heights[c] += h + gap;
    }
    $gallery.style.height = padT + Math.max.apply(null, heights) - gap + 'px';
  }

  var rt;
  function relayout() { layout(); clearTimeout(rt); rt = setTimeout(layout, 120); }
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', function () { setTimeout(layout, 260); });
  window.addEventListener('load', function () { layout(); setTimeout(layout, 300); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      if ($gallery.clientWidth !== lastWidth) layout();
    }).observe($gallery);
  }

  $gallery.addEventListener('click', function (e) {
    var card = e.target.closest('.card');
    if (!card) return;
    open(Number(card.dataset.idx));
  });

  /* ---------- lightbox ---------- */

  function open(idx) {
    state.index = idx;
    $lb.hidden = false;
    document.body.classList.add('locked');
    requestAnimationFrame(function () { $lb.classList.add('on'); });
    show();
  }

  function close() {
    $lb.classList.remove('on');
    document.body.classList.remove('locked');
    setTimeout(function () {
      $lb.hidden = true;
      $lbMedia.innerHTML = '';
    }, 240);
  }

  function show() {
    var item = state.list[state.index];
    if (!item) return;
    $lbMedia.innerHTML = '';
    if (item.type === 'video') {
      var v = document.createElement('video');
      v.src = item.full;
      v.controls = true;
      v.preload = 'none';
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      if (item.poster) v.poster = item.poster;
      if (item.w && item.h) {
        v.width = item.w;
        v.height = item.h;
      }
      $lbMedia.appendChild(v);
    } else {
      // 先显示已缓存的缩略图，大图解码完再替换，避免白屏等待
      var img = document.createElement('img');
      img.className = 'lb-img';
      img.alt = item.alt;
      img.src = item.thumb;
      if (item.w && item.h) {
        img.width = item.w;
        img.height = item.h;
      }
      $lbMedia.appendChild(img);
      var hi = new Image();
      hi.onload = function () { if (img.parentNode) img.src = item.full; };
      hi.src = item.full;
    }
    $lbCount.textContent = (state.index + 1) + ' / ' + state.list.length;
    $lbCap.textContent = item.alt;
    preload(state.index + 1);
    preload(state.index - 1);
  }

  function preload(i) {
    var item = state.list[i];
    if (!item || item.type !== 'image') return;
    var p = new Image();
    p.src = item.full;
  }

  function step(dir) {
    var n = state.list.length;
    if (!n) return;
    state.index = (state.index + dir + n) % n;
    show();
  }

  document.getElementById('lbClose').addEventListener('click', close);
  document.getElementById('lbPrev').addEventListener('click', function () { step(-1); });
  document.getElementById('lbNext').addEventListener('click', function () { step(1); });
  $lb.addEventListener('click', function (e) {
    if (e.target === $lb || e.target.id === 'lbStage') close();
  });

  document.addEventListener('keydown', function (e) {
    if ($lb.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
  });

  /* swipe */
  var sx = 0, sy = 0, swiping = false;
  var stage = document.getElementById('lbStage');
  stage.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) return;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    swiping = true;
  }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (!swiping) return;
    swiping = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* ---------- boot ---------- */

  document.getElementById('year').textContent = new Date().getFullYear();
  renderFilters();
  renderGallery(false);
})();
