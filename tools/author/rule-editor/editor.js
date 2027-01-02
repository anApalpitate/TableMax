'use strict';
const $ = (id) => document.getElementById(id),
  shell = document.documentElement.cloneNode(true);
const data = JSON.parse($('data').textContent),
  { photos, games } = data,
  base = structuredClone(data.base),
  names = games.map((entry) => entry.name);
const key = 'TableMax.rules.notes.v1.' + data.id + location.pathname;
let g = data.game || 0,
  c = data.chapter || 0,
  books = structuredClone(data.saved || base),
  editing = true,
  undo = [],
  redo = [],
  lastEdit = '',
  lastTime = 0,
  noticeTimer;
const fields = ['title', 'lead', 'body', 'caption'],
  label = (i) => String(i + 1).padStart(2, '0'),
  current = () => books[g][c];
function tell(s) {
  clearTimeout(noticeTimer);
  $('notice').textContent = s;
  $('notice').hidden = false;
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 3000);
}
const { objects, pictures } = data;
const art = new Map();
const original = document.createElement('template');
original.innerHTML = base[0][2].body;
const matte = original.content.querySelector('svg').outerHTML;
$('leaf').insertAdjacentHTML('afterbegin', matte);
for (const el of original.content.querySelectorAll('[data-guide-image]'))
  art.set(el.dataset.guideImage, el.outerHTML);

function knownObject(key, value) {
  if (!Object.hasOwn(objects, key)) return;
  const holder = document.createElement('template');
  holder.innerHTML = objects[key].html;
  const out = holder.content.firstElementChild;
  if (key === 'money') out.lastChild.textContent = value;
  out.contentEditable = 'false';
  return out;
}
// Imported files provide text and stable identifiers only. Artwork and markup
// are always rebuilt from this editor's bundled game catalog.
function clean(html, expand = false) {
  const tmp = document.createElement('template');
  tmp.innerHTML = String(html);
  const valid = [
    'STRONG',
    'EM',
    'MARK',
    'B',
    'DFN',
    'P',
    'DIV',
    'OL',
    'LI',
    'H4',
    'SMALL',
    'ASIDE',
    'DT',
    'DD',
    'DL',
    'BR',
    'UL',
    'TABLE',
    'THEAD',
    'TBODY',
    'TR',
    'TH',
    'TD',
    'U',
  ];
  function strip(n) {
    for (const x of Array.from(n.childNodes)) {
      if (x.nodeType === 3) continue;
      if (
        x.nodeType !== 1 ||
        ['SCRIPT', 'STYLE', 'SVG', 'IFRAME', 'OBJECT', 'TEMPLATE'].includes(
          x.tagName,
        )
      ) {
        x.remove();
        continue;
      }
      const { ruleObject, guideImage, powerId, ruleBlock } = x.dataset;
      if (guideImage || ruleObject) {
        const ref = document.createElement('span');
        if (guideImage && art.has(guideImage)) {
          ref.dataset.guideImage = guideImage;
          if (expand) {
            const fragment = document.createElement('template');
            fragment.innerHTML = art.get(guideImage);
            const button = fragment.content.firstElementChild;
            button.contentEditable = 'false';
            x.replaceWith(button);
            continue;
          }
        } else if (ruleObject && Object.hasOwn(objects, ruleObject)) {
          ref.dataset.ruleObject = ruleObject;
          ref.textContent =
            ruleObject === 'money' ? x.textContent : objects[ruleObject].label;
          if (expand) {
            x.replaceWith(knownObject(ruleObject, ref.textContent));
            continue;
          }
        } else {
          ref.textContent = x.textContent || '未识别的对象';
          ref.dataset.ruleObject = ruleObject || 'unknown:' + guideImage;
          ref.className = 'unknownObject';
        }
        x.replaceWith(ref);
        continue;
      }
      strip(x);
      if (!valid.includes(x.tagName)) {
        x.replaceWith(...x.childNodes);
        continue;
      }
      for (const a of Array.from(x.attributes)) x.removeAttribute(a.name);
      if (x.tagName === 'DIV' && art.has(powerId)) {
        x.className = 'pk-ability-row';
        x.dataset.powerId = powerId;
      }
      if (['note', 'special'].includes(ruleBlock))
        x.dataset.ruleBlock = ruleBlock;
    }
  }
  strip(tmp.content);
  return tmp.innerHTML;
}
for (const list of [base, books])
  for (const book of list)
    for (const ch of book) {
      ch.body = clean(ch.body);
      ch.lead = clean(ch.lead);
    }
try {
  const draft = JSON.parse(localStorage.getItem(key));
  if (draft && validDraft(draft.books)) {
    books = draft.books;
    g = games[draft.game] ? draft.game : 0;
    c = books[g][draft.chapter] ? draft.chapter : 0;
    $('status').textContent = '已载入本地草稿';
  }
} catch {
  $('status').textContent = '请另存 HTML 留存';
}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify({ books, game: g, chapter: c }));
    $('status').textContent = '草稿已存于此浏览器';
  } catch {
    $('status').textContent = '请另存 HTML 留存';
  }
}
function navigation() {
  const nav = $('games');
  const previousScroll = nav.scrollTop;
  nav.replaceChildren();
  $('game').replaceChildren();
  $('chapter').replaceChildren();
  names.forEach((name, i) => {
    $('game').add(new Option(name, i, false, i === g));
    const section = document.createElement('section'),
      btn = document.createElement('button');
    btn.className = 'game';
    btn.setAttribute('aria-expanded', i === g);
    btn.innerHTML =
      '<img alt="" src="' +
      photos[i + '-' + (i ? 0 : 1)].src +
      '"><span>' +
      name +
      '</span><svg viewBox="0 0 16 16"><path d="M3 6l5 5 5-5" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
    btn.onclick = () => {
      if (i !== g) show(i, 0);
    };
    section.append(btn);
    $('games').append(section);
    if (i !== g) return;
    const list = document.createElement('div');
    list.className = 'list';
    section.append(list);
    books[g].forEach((item, j) => {
      const b = document.createElement('button'),
        num = document.createElement('b'),
        text = document.createElement('span');
      b.setAttribute('aria-current', j === c);
      num.textContent = label(j);
      text.textContent = item.label || item.title || '未命名章节';
      b.append(num, text);
      if (items(item).length)
        noteUI(b, 'span', String(items(item).length), 'mini');
      b.onclick = () => show(g, j);
      list.append(b);
      $('chapter').add(new Option(text.textContent, j, false, j === c));
    });
  });
  nav.scrollTop = previousScroll;
  const selected = nav.querySelector('[aria-current="true"]');
  if (selected && nav.clientHeight) {
    const bounds = nav.getBoundingClientRect(),
      item = selected.getBoundingClientRect();
    if (item.bottom > bounds.bottom)
      nav.scrollTop += item.bottom - bounds.bottom;
    if (item.top < bounds.top) nav.scrollTop -= bounds.top - item.top;
  }
  $('prev').disabled = c === 0;
  $('next').disabled = c === books[g].length - 1;
  $('position').textContent = c + 1 + ' / ' + books[g].length;
}
function controls() {
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
  for (const button of document.querySelectorAll(
    '.tools button:not(#mode),#reset,#mreset',
  ))
    button.hidden = !editing;
  for (const item of document.querySelectorAll('.tools i'))
    item.hidden = !editing;

  for (const k of fields) {
    $(k).contentEditable = editing
      ? k === 'caption' || k === 'title'
        ? 'plaintext-only'
        : 'true'
      : 'false';
    $(k).spellcheck = false;
  }
}
function show(i, j, scroll = true) {
  if (!books[i]?.[j]) return;
  lastEdit = '';
  g = i;
  c = j;
  document.body.dataset.theme = games[g].theme;
  const chapter = current(),
    img = chapter.legacyFigure ?? photos[g + '-' + c];
  for (const k of fields) {
    if (['body', 'lead'].includes(k)) $(k).innerHTML = clean(chapter[k], true);
    else $(k).textContent = chapter[k];
  }
  $('label').value = chapter.label || chapter.title;
  $('pick').textContent = games[g].picker;
  $('amount').hidden = games[g].id !== 'modern-art';
  $('no').textContent = label(c);
  $('photo').hidden = !img && !chapter.caption;
  $('zoom').hidden = !img;
  if (img) {
    $('pic').src = img.src;
    $('pic').alt = img.alt;
    $('photo').classList.toggle('wide', !!img.wide);
  } else $('pic').removeAttribute('src');
  selectedNote = null;
  lastRange = null;
  navigation();
  controls();
  renderNotes();
  if (scroll) window.scrollTo(0, 0);
}
$('game').onchange = (e) => show(+e.target.value, 0);
$('chapter').onchange = (e) => show(g, +e.target.value);
$('prev').onclick = () => show(g, c - 1);
$('next').onclick = () => show(g, c + 1);
function preview(small) {
  $('viewer').classList.toggle('compact', small);
  $('desktop').setAttribute('aria-pressed', String(!small));
  $('mobileView').setAttribute('aria-pressed', String(small));
}
$('mode').onclick = () => {
  const pages = books[g].map((ch, j) => {
    const image = ch.legacyFigure ?? photos[g + '-' + j];
    return {
      label: ch.label || ch.title,
      title: ch.title,
      lead: clean(ch.lead, true),
      body: (g === 0 && j === 2 ? matte : '') + clean(ch.body, true),
      figure: image ? { ...image, caption: ch.caption } : undefined,
      pictures: g === 0 ? pictures : {},
    };
  });
  $('viewer').showModal();
  preview(false);
  window.RulePreview.mount(
    $('viewer').querySelector('iframe'),
    pages,
    games[g].theme,
    c,
  );
};
$('desktop').onclick = () => preview(false);
$('mobileView').onclick = () => preview(true);
$('closeView').onclick = () => $('viewer').close();
$('viewer').onclose = () => window.RulePreview.unmount();
$('label').oninput = () => {
  if ($('label').value === current().label) return;
  saveBefore('label', false);
  current().label = $('label').value;
  navigation();
  persist();
  controls();
};
$('body').addEventListener('click', (event) => {
  const id = event.target.closest('[data-guide-image]')?.dataset.guideImage;
  if (!id || !Object.hasOwn(pictures, id)) return;
  $('art').firstElementChild.innerHTML = pictures[id].content;
  $('art').showModal();
});
$('art').onclick = () => $('art').close();
let insertion;
function position() {
  const el = document.activeElement,
    sel = getSelection();
  if (
    !['body', 'lead'].includes(el?.id) ||
    !sel.rangeCount ||
    !el.contains(sel.getRangeAt(0).commonAncestorContainer)
  ) {
    tell('请先在正文或概述中定位光标');
    return;
  }
  const range = sel.getRangeAt(0).cloneRange();
  if (range.cloneContents().querySelector('p,div,h4,li')) {
    tell('请在同一段中插入');
    return;
  }
  return { el, range };
}
function insert(key, value) {
  if (!insertion) return;
  const { el, range } = insertion;
  el.focus();
  range.deleteContents();
  const token = knownObject(key, value);
  range.insertNode(token);
  range.setStartAfter(token);
  range.collapse(true);
  getSelection().removeAllRanges();
  getSelection().addRange(range);
  update(el.id, true);
  insertion = null;
}
for (const btn of document.querySelectorAll('.objectTools button')) {
  btn.onmousedown = (e) => e.preventDefault();
  btn.onclick = () => {
    insertion = position();
    if (!insertion) return;
    const { range, el } = insertion;
    if (btn.dataset.block) {
      const p = (
        range.startContainer.nodeType === 1
          ? range.startContainer
          : range.startContainer.parentElement
      ).closest('p,li');
      if (!p || !el.contains(p)) return tell('请将光标放在正文段落中');
      if (p.dataset.ruleBlock === btn.dataset.block) delete p.dataset.ruleBlock;
      else p.dataset.ruleBlock = btn.dataset.block;
      update(el.id, true);
      return;
    }
    if (btn.id === 'amount') {
      $('cashText').value = range.toString().trim();
      $('cashDialog').showModal();
      $('cashText').focus();
      return;
    }
    $('choices').replaceChildren();
    for (const key of Object.keys(objects)) {
      if (!key.startsWith(games[g].prefix + ':')) continue;
      const b = document.createElement('button');
      b.append(knownObject(key));
      b.onclick = () => {
        $('picker').close();
        insert(key);
      };
      $('choices').append(b);
    }
    $('picker').showModal();
  };
}
$('cashText').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault();
    $('cashOK').click();
  }
});
$('cashOK').onclick = () => {
  const v = $('cashText').value.trim();
  if (!/^[\d ０-９+＋×=＝.−-]+$/u.test(v) || !/[0-9０-９]/u.test(v)) {
    $('cashText').setCustomValidity('请输入金额或算式');
    $('cashText').reportValidity();
    $('cashText').oninput = () => $('cashText').setCustomValidity('');
    return;
  }
  $('cashDialog').close();
  insert('money', v);
};
$('cashCancel').onclick = () => $('cashDialog').close();
$('closePicker').onclick = () => $('picker').close();
$('zoom').onclick = () => {
  const el = $('big').querySelector('img');
  el.src = $('pic').src;
  el.alt = $('pic').alt;
  $('big').showModal();
};
$('big').onclick = () => $('big').close();
function saveBefore(field, force) {
  const n = Date.now();
  if (force || field !== lastEdit || n - lastTime > 850) {
    undo.push({ g, c, page: { ...current() } });
    if (undo.length > 120) undo.shift();
  }
  lastTime = n;
  lastEdit = force ? '' : field;
  redo = [];
}
function update(k, force = false) {
  const el = $(k),
    value = ['title', 'caption'].includes(k)
      ? el.innerText
      : clean(el.innerHTML);
  if (value === current()[k]) return;
  saveBefore(k, force);
  current()[k] = value;
  if (k === 'title') navigation();
  persist();
  cancelAnimationFrame(paintID);
  paintID = requestAnimationFrame(renderNotes);
  $('undo').disabled = false;
  $('redo').disabled = true;
}
function historyStep(from, to) {
  if (!from.length || !editing) return;
  const snap = from.pop();
  to.push({ g: snap.g, c: snap.c, page: books[snap.g][snap.c] });
  books[snap.g][snap.c] = snap.page;
  show(snap.g, snap.c, snap.g !== g || snap.c !== c);
  persist();
}
$('undo').onclick = () => historyStep(undo, redo);
$('redo').onclick = () => historyStep(redo, undo);
$('reset').onclick = $('mreset').onclick = () => $('ask').showModal();
$('cancel').onclick = () => $('ask').close();
$('yes').onclick = () => {
  $('ask').close();
  saveBefore('reset', true);
  books[g][c] = { ...base[g][c], notes: items(current()) };
  show(g, c);
  persist();
  tell('本章已恢复，可以撤销');
};
for (const k of fields) {
  const el = $(k);
  el.oninput = (e) => {
    if (!e.isComposing)
      update(
        k,
        e.inputType !== 'insertText' && e.inputType !== 'deleteContentBackward',
      );
  };
  el.oncompositionend = () => update(k, true);
  el.onblur = () => {
    if (editing) update(k);
    lastEdit = '';
  };
  el.ondrop = (e) => e.preventDefault();
  el.onpaste = (e) => {
    e.preventDefault();
    lastEdit = '';
    const s = e.clipboardData.getData('text/plain');
    document.execCommand(
      'insertText',
      false,
      k === 'title' ? s.replace(/\s+/g, ' ') : s,
    );
  };
  el.onbeforeinput = (e) => {
    if (
      k === 'title' &&
      ['insertParagraph', 'insertLineBreak'].includes(e.inputType)
    )
      e.preventDefault();
    if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
      e.preventDefault();
      $(e.inputType === 'historyUndo' ? 'undo' : 'redo').click();
    }
  };
}
function format(kind) {
  const el = document.activeElement;
  if (!editing || !['lead', 'body'].includes(el?.id))
    return tell('请先在正文或概述中选择文字');
  const sel = getSelection();
  if (!sel.rangeCount) return;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.commonAncestorContainer)) return;
  lastEdit = '';
  if (kind === 'subtitle' || kind === 'para') {
    if (el.id !== 'body') return tell('请先将光标放在正文中');
    document.execCommand(
      'formatBlock',
      false,
      kind === 'subtitle' ? 'h4' : 'p',
    );
  } else {
    if (!sel.toString()) return tell('请先选中文字');
    const block = (n) =>
      (n.nodeType === 1 ? n : n.parentElement).closest(
        'p,li,h4,dd,dt,small,div',
      );
    if (
      range
        .cloneContents()
        .querySelector('[data-rule-object],[data-guide-image]')
    )
      return tell('请单独选择普通文字');
    if (block(range.startContainer) !== block(range.endContainer))
      return tell('请在同一段内选择文字');
    const tag = {
      strong: 'strong',
      gold: 'mark',
      red: 'em',
      term: 'dfn',
      action: 'b',
    }[kind];
    const a = block(range.startContainer),
      left = document.createRange(),
      right = document.createRange();
    left.selectNodeContents(a);
    left.setEnd(range.startContainer, range.startOffset);
    right.selectNodeContents(a);
    right.setStart(range.endContainer, range.endOffset);
    const start = left.cloneContents(),
      end = right.cloneContents();
    const text = document.createTextNode(sel.toString()),
      node = tag ? document.createElement(tag) : text;
    if (tag) node.append(text);
    a.replaceChildren(start, node, end);
    for (const empty of Array.from(
      a.querySelectorAll('b,em,dfn,strong,mark,u'),
    ).reverse())
      if (!empty.textContent && !empty.querySelector('br')) empty.remove();
    if (!tag) {
      a.normalize();
      el.focus();
      update(el.id, true);
      return;
    }
    const next = document.createRange();
    next.selectNodeContents(text);
    sel.removeAllRanges();
    sel.addRange(next);
  }
  update(el.id, true);
}
for (const k of [
  'strong',
  'red',
  'gold',
  'term',
  'action',
  'plain',
  'subtitle',
  'para',
]) {
  $(k).onmousedown = (e) => e.preventDefault();
  $(k).onclick = () => format(k);
}
function download(filename, body, type) {
  const url = URL.createObjectURL(
      new Blob([body], { type: type + ';charset=utf-8' }),
    ),
    a = document.createElement('a');
  a.download = filename;
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
$('save').onclick = () => {
  const copy = shell.cloneNode(true);
  copy.querySelector('#data').textContent = JSON.stringify({
    ...data,
    saved: books,
    game: g,
    chapter: c,
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
  }).replace(/</g, '\\u003c');
  download(
    'TableMax规则修订稿.html',
    '<!doctype html>\n' + copy.outerHTML,
    'text/html',
  );
  tell('已请求下载可继续编辑的 HTML 文件');
};
function markdown(html) {
  const holder = document.createElement('div');
  holder.innerHTML = clean(html);
  const visit = (n) => {
    if (n.nodeType === 3) return n.data;
    if (n.dataset?.ruleObject) {
      const text = n.textContent;
      return n.dataset.ruleObject === 'money' ? '金额 ' + text : text;
    }
    if (n.dataset?.guideImage)
      return (
        '[卡图 ' + (pictures[n.dataset.guideImage]?.title ?? '待核对') + ']'
      );
    if (n.dataset?.ruleBlock)
      return (
        '\n> ' +
        (n.dataset.ruleBlock === 'note' ? '补充说明' : '特殊规则') +
        '　' +
        Array.from(n.childNodes).map(visit).join('') +
        '\n\n'
      );
    const s = Array.from(n.childNodes).map(visit).join('');
    switch (n.nodeName) {
      case 'TABLE':
        return (
          '\n' +
          Array.from(n.rows, (tr, i) => {
            const cells = Array.from(tr.cells, (cell) =>
              visit(cell).trim().replaceAll('|', '\\|').replaceAll('\n', ' '),
            );
            return (
              '| ' +
              cells.join(' | ') +
              ' |\n' +
              (i === 0 ? '|' + cells.map(() => ' --- |').join('') + '\n' : '')
            );
          }).join('') +
          '\n'
        );
      case 'H4':
        return '\n### ' + s + '\n\n';
      case 'BR':
        return '  \n';
      case 'LI':
        return (
          (n.parentNode.nodeName === 'OL'
            ? Array.from(n.parentNode.children).indexOf(n) + 1 + '. '
            : '- ') +
          s.trim() +
          '\n'
        );
      case 'DFN':
        return '<dfn>' + s + '</dfn>';
      case 'B':
        return '<b>' + s + '</b>';
      case 'STRONG':
        return s ? '**' + s + '**' : '';
      case 'EM':
        return '<em>' + s + '</em>';
      case 'MARK':
        return '<mark>' + s + '</mark>';
      case 'DT':
        return '\n**' + s + '**\n\n';
      case 'DIV':
      case 'SMALL':
      case 'DD':
      case 'OL':
      case 'UL':
      case 'P':
        return s + '\n\n';
      default:
        return s;
    }
  };
  return visit(holder)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
$('export').onclick = () => {
  const draft = books
    .map(
      (book, index) =>
        '# ' +
        names[index] +
        '\n\n' +
        book
          .map(
            (p) =>
              '## ' +
              p.title +
              '\n\n' +
              markdown(p.lead) +
              '\n\n' +
              (p.caption ? '> 图注　' + p.caption + '\n\n' : '') +
              markdown(p.body) +
              noteMd(p),
          )
          .join('\n\n'),
    )
    .join('\n\n');
  download('TableMax规则修订稿.md', draft, 'text/markdown');
  tell('已请求下载全部游戏的 Markdown 文字稿');
};
document.addEventListener('keydown', (e) => {
  if (
    e.isComposing ||
    !(e.ctrlKey || e.metaKey) ||
    document.querySelector('dialog[open]')
  )
    return;
  const k = e.key.toLowerCase();
  if (!['z', 's', 'y', 'b'].includes(k)) return;
  e.preventDefault();
  if (k === 's') $('save').click();
  else if (editing) {
    if (k === 'b') format('strong');
    else $(k === 'y' || e.shiftKey ? 'redo' : 'undo').click();
  }
});
new ResizeObserver(() =>
  document.documentElement.style.setProperty(
    '--top',
    document.querySelector('header').offsetHeight + 'px',
  ),
).observe(document.querySelector('header'));

const fieldNames = {
  title: '标题',
  body: '正文',
  lead: '概述',
  caption: '图注',
};
const items = (ch) => (Array.isArray(ch.notes) ? ch.notes : []);
let selectedNote = null,
  activeRef = null,
  editID = null,
  removeID = null,
  lastRange = null,
  paintID;
function selectionInfo() {
  const s = getSelection();
  if (!s.rangeCount || s.isCollapsed) return null;
  const r = s.getRangeAt(0),
    field = fields.find((k) => $(k).contains(r.commonAncestorContainer));
  if (!field) return null;
  const full = $(field).textContent,
    quote = r.toString();
  if (!quote.trim()) return null;
  const before = r.cloneRange();
  before.selectNodeContents($(field));
  before.setEnd(r.startContainer, r.startOffset);
  const start = before.toString().length;
  return {
    field,
    quote,
    start,
    left: full.slice(Math.max(0, start - 28), start),
    right: full.slice(start + quote.length, start + quote.length + 28),
  };
}
function findRef(n) {
  if (!n.quote || !fields.includes(n.field)) return;
  const node = $(n.field),
    full = node.textContent;
  let a = -1,
    best = -1,
    tied = false;
  for (
    let pos = full.indexOf(n.quote);
    pos !== -1;
    pos = full.indexOf(n.quote, pos + 1)
  ) {
    let score = 0;
    for (let k = 1; k <= n.left.length && full[pos - k] === n.left.at(-k); k++)
      score++;
    for (
      let k = 0;
      k < n.right.length && full[pos + n.quote.length + k] === n.right[k];
      k++
    )
      score++;
    if (pos === n.start) score += 0.1;
    if (score > best) {
      best = score;
      a = pos;
      tied = false;
    } else if (score === best) tied = true;
  }
  if (a < 0 || tied) return;
  const range = document.createRange(),
    walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let at = 0,
    found = false,
    x;
  while ((x = walk.nextNode())) {
    const end = at + x.length;
    if (!found && a < end) {
      range.setStart(x, a - at);
      found = true;
    }
    if (found && a + n.quote.length <= end) {
      range.setEnd(x, a + n.quote.length - at);
      return range;
    }
    at = end;
  }
}
function paint() {
  if (!CSS.highlights || !window.Highlight) return;
  const all = new Highlight(),
    focus = new Highlight();
  if (editing)
    for (const n of items(current())) {
      const r = findRef(n);
      if (r) {
        if (n.id === selectedNote) focus.add(r);
        else if (!n.done) all.add(r);
      }
    }
  CSS.highlights.set('noteRefs', all);
  CSS.highlights.set('currentNote', focus);
}
function panel(on) {
  $('panel').hidden = !on;
  document.body.classList.toggle('noting', on);
  $('notesToggle').setAttribute('aria-expanded', String(on));
  if (on) renderNotes();
  else {
    selectedNote = null;
    paint();
  }
}
function noteUI(parent, tag, text, cls, fn) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  if (fn) el.onclick = fn;
  parent.append(el);
  return el;
}
function jump(i, j, n) {
  if (i !== g || j !== c) show(i, j);
  selectedNote = n.id;
  renderNotes();
  const range = findRef(n);
  if (matchMedia('(max-width:1159px)').matches) panel(false);
  selectedNote = n.id;
  paint();
  if (n.quote && !range) tell('原文已修改，批注中保留了原文摘录');
  const box = (range || $(n.field || 'title')).getBoundingClientRect();
  window.scrollBy({ top: box.top - innerHeight * 0.43, behavior: 'instant' });
  if (range && !CSS.highlights) {
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(range);
  }
}
function renderNotes() {
  const list = $('noteList'),
    filter = $('scope').value;
  const all = books.flatMap((b, i) =>
    b.flatMap((ch, j) => items(ch).map((n) => ({ n, i, j }))),
  );
  $('count').textContent = all.length;
  $('notesToggle').title =
    '共 ' +
    all.length +
    ' 条批注，待处理 ' +
    all.filter((x) => !x.n.done).length +
    ' 条';
  $('addGeneral').hidden = !editing;
  paint();
  if ($('panel').hidden) return;
  const shown = all.filter(
    ({ n, i, j }) =>
      filter === 'all' ||
      (filter === 'game' && i === g) ||
      (filter === 'chapter'
        ? i === g && j === c
        : filter === 'open'
          ? !n.done
          : n.done),
  );
  list.replaceChildren();
  if (!shown.length) {
    const empty = noteUI(list, 'div', '', 'empty');
    empty.append($('notesToggle').querySelector('svg').cloneNode(true));
    noteUI(empty, 'strong', '暂无批注');
    noteUI(
      empty,
      'p',
      editing
        ? '选中文字后点击“加批注”，也可直接写章节备注。'
        : '切回编辑模式可添加批注。',
    );
    return;
  }
  for (const { i, j, n } of shown) {
    const item = noteUI(
      list,
      'article',
      '',
      (n.id === selectedNote ? 'active ' : '') + (n.done ? 'done' : ''),
    );
    item.dataset.note = n.id;
    noteUI(
      item,
      'button',
      names[i] + ' / ' + (books[i][j].title || '未命名章节'),
      'location',
      () => jump(i, j, n),
    );
    if (n.quote) {
      noteUI(item, 'button', n.quote, 'quote', () => jump(i, j, n));
      if (i === g && j === c && !findRef(n))
        noteUI(item, 'small', '原文已修改，保留原摘录');
    } else noteUI(item, 'small', '章节备注');
    noteUI(item, 'p', n.text);
    if (n.done) noteUI(item, 'small', '已解决');
    if (!editing) continue;
    const row = noteUI(item, 'div', '', 'noteActions');
    const change = () => {
      if (i !== g || j !== c) show(i, j);
      selectedNote = n.id;
    };
    noteUI(row, 'button', n.done ? '重新打开' : '解决', '', () => {
      change();
      applyNotes(
        items(current()).map((x) =>
          x.id === n.id ? { ...x, done: !x.done } : x,
        ),
      );
      selectedNote = null;
      renderNotes();
    });
    noteUI(row, 'button', '编辑', '', () => {
      change();
      compose(n, n.id);
    });
    noteUI(row, 'button', '删除', '', () => {
      change();
      removeID = n.id;
      $('toDelete').textContent = n.text;
      $('removeAsk').showModal();
    });
  }
}
function applyNotes(next) {
  saveBefore('notes', true);
  current().notes = next;
  persist();
  navigation();
  renderNotes();
  controls();
}
function compose(info, id = null) {
  if (!editing) return;
  editID = id;
  activeRef = info;
  lastRange = null;
  $('formTitle').textContent = id
    ? '编辑批注'
    : info?.quote
      ? '添加批注'
      : '章节备注';
  $('noteWhere').textContent =
    names[g] +
    ' / ' +
    current().title +
    (info?.field ? ' / ' + fieldNames[info.field] : '');
  $('ref').hidden = !info?.quote;
  $('ref').textContent = info?.quote || '';
  $('noteText').value = id ? info.text : '';
  $('noteOK').disabled = !$('noteText').value.trim();
  $('noteForm').showModal();
  $('noteText').focus();
}
$('noteText').oninput = () =>
  ($('noteOK').disabled = !$('noteText').value.trim());
$('noteText').onkeydown = (e) => {
  if (!e.isComposing && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    $('noteOK').click();
  }
};
$('noteCancel').onclick = () => $('noteForm').close();
$('noteOK').onclick = () => {
  const text = $('noteText').value.trim();
  if (!text) return;
  const n = {
    ...activeRef,
    id: editID || Date.now().toString(36) + Math.random().toString(36).slice(2),
    text,
  };
  $('noteForm').close();
  getSelection().removeAllRanges();
  selectedNote = n.id;
  if (!editID) $('scope').value = 'chapter';
  applyNotes(
    editID
      ? items(current()).map((x) => (x.id === editID ? n : x))
      : [n, ...items(current())],
  );
  panel(true);
  const item = $('noteList').querySelector('.active');
  if (item) $('noteList').scrollTop = item.offsetTop - $('noteList').offsetTop;
  tell(editID ? '批注已更新' : '批注已添加');
};
$('removeNo').onclick = () => $('removeAsk').close();
$('removeYes').onclick = () => {
  $('removeAsk').close();
  selectedNote = null;
  applyNotes(items(current()).filter((n) => n.id !== removeID));
  tell('批注已删除，可以撤销');
};
$('notesToggle').onclick = () => panel($('panel').hidden);
$('closePanel').onclick = () => panel(false);
$('scope').onchange = renderNotes;
$('addGeneral').onclick = () => compose(null);
$('newNote').onpointerdown = (e) => {
  lastRange = selectionInfo();
  if (e.pointerType === 'mouse') e.preventDefault();
};
$('newNote').onclick = () => compose(lastRange || selectionInfo());
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.isComposing) return;
  if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'm') {
    e.preventDefault();
    compose(selectionInfo());
  }
  if (e.key === 'Escape') panel(false);
});
function noteMd(ch) {
  if (!items(ch).length) return '';
  return (
    '\n\n### 批注\n\n' +
    items(ch)
      .map((n, i) => {
        const quote = (s) =>
          s
            .split('\n')
            .map((l) => '> ' + l.replaceAll('<', '&lt;'))
            .join('\n');
        return (
          '**' +
          (i + 1) +
          '　' +
          (n.done ? '已解决' : '待处理') +
          '　' +
          (fieldNames[n.field] || '章节备注') +
          '**\n\n' +
          (n.quote ? quote('原文　' + n.quote) + '\n\n' : '') +
          quote(n.text)
        );
      })
      .join('\n\n')
  );
}
function validDraft(b, legacy = false) {
  return (
    Array.isArray(b) &&
    (b.length === base.length || (legacy && b.length === 2)) &&
    b.every(
      (v, i) =>
        Array.isArray(v) &&
        v.length === base[i].length &&
        v.every(
          (p) =>
            p &&
            fields.every((k) => typeof p[k] === 'string') &&
            (!p.notes ||
              (Array.isArray(p.notes) &&
                p.notes.every(
                  (n) =>
                    typeof n?.id === 'string' &&
                    typeof n.text === 'string' &&
                    (!n.quote ||
                      (fields.includes(n.field) &&
                        ['left', 'quote', 'right'].every(
                          (k) => typeof n[k] === 'string',
                        ))),
                ))),
        ),
    )
  );
}

function reviewImport(obj) {
  if (
    !validDraft(obj.saved, true) ||
    (obj.games
      ? obj.games.length !== obj.saved.length ||
        obj.games.some((game, i) => game.id !== games[i].id)
      : obj.saved.length !== 2)
  )
    throw Error('修订稿无效');
  const original = validDraft(obj.base, true) ? obj.base : null;
  const list = $('changes');
  list.replaceChildren();
  const decisions = [],
    merged = structuredClone(books);
  let unknown = false,
    notesAdded = 0;
  obj.saved.forEach((chapters, i) =>
    chapters.forEach((ch, j) => {
      const next = merged[i][j],
        prev = original?.[i][j];
      const changes = [];
      for (const field of [...fields, 'label']) {
        if (typeof ch[field] !== 'string') continue;
        const rich = field === 'lead' || field === 'body';
        const normalize = (x) => (rich ? clean(x) : x);
        const incoming = normalize(ch[field]);
        if (
          incoming === next[field] ||
          (prev && incoming === normalize(prev[field]))
        )
          continue;
        const detail = noteUI(list, 'details', '');
        const summary = noteUI(detail, 'summary', '');
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked =
          next[field] === base[i][j][field] &&
          (field === 'caption' ||
            !prev ||
            normalize(prev[field]) === base[i][j][field]);
        const name =
          names[i] +
          ' / ' +
          next.title +
          ' / ' +
          (fieldNames[field] || '目录短名');
        summary.append(check, document.createTextNode(name));
        const plain = (s) => (rich ? markdown(s) : s);
        noteUI(
          detail,
          'pre',
          '当前稿\n' +
            plain(next[field] ?? '') +
            '\n\n导入稿\n' +
            plain(incoming),
        );
        if (incoming.includes('unknownObject')) unknown = true;
        changes.push(() => {
          if (!check.checked) return;
          next[field] = incoming;
          if (field === 'caption' && !photos[i + '-' + j]) {
            const old = ch.legacyFigure ?? obj.photos?.[i + '-' + j];
            if (
              typeof old?.src === 'string' &&
              /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(old.src)
            )
              next.legacyFigure = {
                src: old.src,
                alt: String(old.alt ?? '局部图'),
              };
          }
        });
      }
      const combined = [...items(next)];
      for (const n of items(ch)) {
        if (
          combined.some(
            (old) =>
              old.text === n.text &&
              old.quote === n.quote &&
              old.field === n.field &&
              !!old.done === !!n.done,
          )
        )
          continue;
        const id = combined.some((old) => old.id === n.id)
          ? crypto.randomUUID()
          : n.id;
        combined.push({ ...n, id });
        notesAdded++;
      }
      next.notes = combined;
      decisions.push(...changes);
    }),
  );
  noteUI(
    list,
    'p',
    '文字差异 ' +
      decisions.length +
      ' 项，新增批注 ' +
      notesAdded +
      ' 条。' +
      (unknown ? '未知对象保留原文字，请核对。' : ''),
  );
  $('diff').showModal();
  $('apply').onclick = () => {
    for (const apply of decisions) apply();
    books = merged;
    undo = [];
    redo = [];
    $('diff').close();
    const index =
      Number.isInteger(obj.game) && obj.saved[obj.game] ? obj.game : 0;
    show(
      index,
      Number.isInteger(obj.chapter) && books[index][obj.chapter]
        ? obj.chapter
        : 0,
    );
    persist();
    tell('修订稿已合并，原文件保持不变');
  };
}
$('dismiss').onclick = () => $('diff').close();
$('importOld').onclick = () => $('importFile').click();
$('importFile').onchange = async () => {
  const file = $('importFile').files[0];
  $('importFile').value = '';
  if (!file) return;
  try {
    const raw = await file.text(),
      start = '<script type="application/json" id="data">',
      i = raw.indexOf(start),
      j = raw.indexOf('</scr' + 'ipt>', i);
    if (i < 0 || j < 0) throw Error();
    reviewImport(JSON.parse(raw.slice(i + start.length, j)));
  } catch {
    tell('请选择用“另存 HTML”导出的规则修订稿');
  }
};
$('mobileImport').onclick = () => $('importOld').click();
function openLinkedGame() {
  const game = games.findIndex((entry) => entry.id === location.hash.slice(1));
  if (game < 0) return false;
  show(game, 0);
  return true;
}
window.addEventListener('hashchange', openLinkedGame);
if (!openLinkedGame()) show(g, c);
