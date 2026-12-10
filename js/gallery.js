// Screenshot galleries: clicking a thumbnail shows it in the main frame.
//
// A classic script rather than a module, so the page still works when
// index.html is opened straight from disk (browsers refuse module scripts
// from file:// URLs). Under Node it exports its functions for the tests.
(function () {
  'use strict';

  // Every screenshot is stored twice: <shot>.webp at full size and
  // <shot>-<small>.webp as a thumbnail. Landscape galleries use 640/1280,
  // the portrait one (Torrondola) 360/720.
  function shotSources(shot, small, large) {
    small = small || '640';
    large = large || '1280';
    var base = 'assets/shots/' + shot;
    return {
      src: base + '.webp',
      srcset: base + '-' + small + '.webp ' + small + 'w, ' + base + '.webp ' + large + 'w',
      href: base + '.webp',
    };
  }

  function initGallery(gallery) {
    var link = gallery.querySelector('.shot-main');
    var img = link.querySelector('img');
    var caption = gallery.querySelector('figcaption');
    var thumbs = Array.prototype.slice.call(gallery.querySelectorAll('.thumb'));
    var small = gallery.dataset.small;
    var large = gallery.dataset.large;
    thumbs.forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        var sources = shotSources(thumb.dataset.shot, small, large);
        img.src = sources.src;
        img.srcset = sources.srcset;
        img.alt = thumb.dataset.alt;
        link.href = sources.href;
        caption.textContent = thumb.dataset.caption;
        thumbs.forEach(function (t) { t.setAttribute('aria-pressed', String(t === thumb)); });
      });
    });
  }

  function initGalleries(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-gallery]'), initGallery);
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { shotSources: shotSources, initGalleries: initGalleries };
  } else {
    initGalleries(document);
  }
})();
