// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The project site's one script, and the page works without it: the
// commands are plain text to select, and the sequence shows its last frame.
// With it, the commands get a Copy button and the sequence plays.

(function () {
  'use strict';

  // ---------------------------------------------------------- copy
  document.querySelectorAll('pre.cmd').forEach(function (pre) {
    if (!navigator.clipboard) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy';
    button.textContent = 'Copy';
    button.setAttribute('aria-label', 'Copy these commands');
    button.addEventListener('click', function () {
      navigator.clipboard.writeText(pre.querySelector('code').textContent).then(function () {
        button.textContent = 'Copied';
        setTimeout(function () { button.textContent = 'Copy'; }, 1600);
      }, function () {
        button.textContent = 'Select it';
      });
    });
    pre.append(button);
  });

  // ---------------------------------------------------------- the sequence
  var book = document.querySelector('.flipbook');
  if (!book) return;
  var frames = Array.prototype.slice.call(book.querySelectorAll('.frame'));
  var controls = book.querySelector('.controls');
  if (frames.length < 2 || !controls) return;

  var script = Array.prototype.slice.call(book.querySelectorAll('.script li'));
  var play = controls.querySelector('.play');
  var range = controls.querySelector('input[type=range]');
  var now = controls.querySelector('output');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var at = frames.length - 1;
  var timer = null;
  var seen = false;

  frames.forEach(function (f) { f.hidden = false; });
  book.classList.add('live');
  controls.hidden = false;
  range.max = String(frames.length);

  function show(k) {
    at = (k + frames.length) % frames.length;
    frames.forEach(function (f, j) { f.classList.toggle('on', j === at); });
    script.forEach(function (li, j) {
      li.classList.toggle('on', j === at);
      li.classList.toggle('ahead', j > at);
      var b = li.querySelector('button');
      if (b) b.setAttribute('aria-current', j === at ? 'step' : 'false');
    });
    range.value = String(at + 1);
    now.innerHTML = '';
    var n = document.createElement('b');
    n.textContent = 'line ' + (at + 1) + ' of ' + frames.length;
    now.append(n, document.createTextNode('   ' + frames[at].getAttribute('data-line')));
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
    play.textContent = 'Play';
    play.setAttribute('aria-pressed', 'false');
  }

  function tick() {
    // A beat longer on the last line, so the finished plan can be read.
    timer = setTimeout(function () {
      show(at + 1);
      tick();
    }, at === frames.length - 1 ? 2600 : 1100);
  }

  function start() {
    if (timer) return;
    play.textContent = 'Pause';
    play.setAttribute('aria-pressed', 'true');
    if (at === frames.length - 1) show(0);
    tick();
  }

  // Each line typed is a button to the frame it makes.
  script.forEach(function (li, j) {
    var code = li.querySelector('code');
    if (!code) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = code.textContent;
    b.setAttribute('aria-label', 'Show the plan after line ' + (j + 1) + ': ' + code.textContent.trim());
    b.addEventListener('click', function () { stop(); show(j); });
    code.replaceWith(b);
  });

  play.addEventListener('click', function () { if (timer) stop(); else start(); });
  controls.querySelector('.prev').addEventListener('click', function () { stop(); show(at - 1); });
  controls.querySelector('.next').addEventListener('click', function () { stop(); show(at + 1); });
  range.addEventListener('input', function () { stop(); show(Number(range.value) - 1); });

  show(at);

  // The frames load when the sequence comes near, all at once, so the first
  // play does not wait on each; it plays on its own once in view, unless
  // the visitor asked for less motion, and stops when scrolled away.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          frames.forEach(function (f) { var img = f.querySelector('img'); if (img) img.loading = 'eager'; });
          if (!seen && !still.matches) { seen = true; start(); }
        } else if (timer) {
          stop();
        }
      });
    }, { rootMargin: '0px 0px -25% 0px', threshold: 0.35 }).observe(book);
  }
}());
