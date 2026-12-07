(function () {
  var el = document.querySelector('[data-typed]');
  if (!el) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var plain = el.textContent;
  var parts = Array.prototype.map.call(el.childNodes, function (n) {
    return { link: n.nodeType === 1 ? n.getAttribute('href') : null, text: n.textContent };
  });

  el.style.minHeight = el.offsetHeight + 'px';
  el.setAttribute('aria-label', plain);
  el.textContent = '';
  el.classList.add('is-typing');

  var holder = document.createElement('span');
  holder.setAttribute('aria-hidden', 'true');
  el.appendChild(holder);

  var i = 0, j = 0, node = null;
  function nextNode() {
    var p = parts[i];
    if (p.link) {
      node = document.createElement('a');
      node.href = p.link;
      holder.appendChild(node);
    } else {
      node = holder;
    }
  }

  function tick() {
    if (i >= parts.length) { el.classList.remove('is-typing'); return; }
    if (j === 0) nextNode();
    var p = parts[i];
    if (node === holder) node.appendChild(document.createTextNode(p.text.charAt(j)));
    else node.textContent += p.text.charAt(j);
    j++;
    if (j >= p.text.length) { i++; j = 0; }
    setTimeout(tick, 38 + Math.random() * 40);
  }

  setTimeout(tick, 1300);
})();
