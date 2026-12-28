(function () {
  'use strict';

  const app = window.app;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const options = { ...app.defaultOptions };
  const input = document.getElementById('input-text');
  const removedInput = document.getElementById('removed-text');
  const svg = document.getElementById('svg-main');
  const resultInfo = document.getElementById('result-info');
  const distInfo = document.getElementById('dist-info');
  const detailInfo = document.getElementById('detail-info');
  const feedback = document.getElementById('feedback');
  const shareField = document.getElementById('share-field');
  const findButton = document.getElementById('find-kana');
  const candidates = document.getElementById('kana-candidates');
  const saveButton = document.getElementById('save-image');
  const otherPosition = { x: 0.5, y: 2.5 };
  let current;
  let frame = null;
  let revision = 0;
  let composing = false;
  let refreshCandidates = false;
  let pendingInput = false;

  function element(name, attributes = {}, text) {
    const node = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function coords(position) {
    const point = position || otherPosition;
    return { x: 40 + point.x * 40, y: 40 + point.y * 40 };
  }

  function drawBoard() {
    svg.replaceChildren();
    svg.appendChild(element('title', { id: 'board-title' }, '五十音表と文字の移動経路'));
    svg.appendChild(element('desc', { id: 'board-description' }, `${resultInfo.textContent}。${distInfo.textContent}`));
    svg.appendChild(element('rect', { width: 480, height: 240, fill: '#f8faff' }));
    app.charTable.forEach((column, col) => {
      Array.from(column).forEach((char, row) => {
        if (char === '　') return;
        const isOther = char === '他';
        if (isOther ? current.unknown.length === 0 : current.removed.has(char)) return;
        const { x, y } = coords(isOther ? null : { x: 10 - col, y: row });
        svg.appendChild(
          element('rect', {
            x: x - 20,
            y: y - 20,
            width: 40,
            height: 40,
            fill: isOther ? '#e0e9ff' : '#ffffff',
            stroke: '#333333',
            'stroke-width': 1.5,
          }),
        );
        svg.appendChild(
          element(
            'text',
            {
              x,
              y: y + 2,
              'font-family': 'sans-serif',
              'font-size': 28,
              'font-weight': 'bold',
              'dominant-baseline': 'middle',
              'text-anchor': 'middle',
              fill: '#222222',
            },
            char,
          ),
        );
      });
    });

    const paths = element('g', {
      fill: 'none',
      stroke: '#d00032',
      'stroke-width': 1.8,
    });
    const points = element('g', { fill: '#d00032' });
    const seenEdges = new Set();
    const seenPoints = new Set();
    current.tokens.forEach((token, index) => {
      const to = coords(token.position);
      const pointKey = `${to.x},${to.y}`;
      if (!seenPoints.has(pointKey)) {
        seenPoints.add(pointKey);
        points.appendChild(element('circle', { cx: to.x, cy: to.y, r: 4 }));
      }
      if (index === 0) return;
      const from = coords(current.tokens[index - 1].position);
      const edgeKey = `${from.x},${from.y}:${pointKey}`;
      if (seenEdges.has(edgeKey) || (from.x === to.x && from.y === to.y)) return;
      seenEdges.add(edgeKey);
      if (options.arc) {
        const radius = 3 * Math.hypot(to.x - from.x, to.y - from.y);
        paths.appendChild(
          element('path', {
            d: `M ${from.x} ${from.y} A ${radius} ${radius} 0 0 0 ${to.x} ${to.y}`,
          }),
        );
      } else {
        paths.appendChild(element('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y }));
      }
    });
    svg.append(paths, points);
    if (current.tokens.length > 0 && options.diamond) {
      for (const [token, color] of [
        [current.tokens[0], '#ffea70'],
        [current.tokens.at(-1), '#b8d1ff'],
      ]) {
        const { x, y } = coords(token.position);
        svg.appendChild(
          element('polygon', {
            points: `${x},${y - 8} ${x + 8},${y} ${x},${y + 8} ${x - 8},${y}`,
            fill: color,
            stroke: '#2857aa',
            'stroke-width': 2,
          }),
        );
      }
    }
  }

  function shortText(text, limit = 100) {
    const chars = app.splitCharacters(text);
    return chars.slice(0, limit).join('') + (chars.length > limit ? '…' : '');
  }

  function displayChar(char) {
    return char
      .replace(/\r\n|\n|\r/gu, '↵')
      .replace(/\t/gu, '⇥')
      .replace(/[ \u3000]/gu, '␣');
  }

  const invisibleNames = {
    0x09: 'タブ',
    0x0a: '改行',
    0x20: '半角スペース',
    0xa0: '改行しないスペース',
    0xad: 'ソフトハイフン',
    0x034f: '結合書記素接合子',
    0x2000: 'エンクワッド',
    0x2001: 'エムクワッド',
    0x2002: 'エンスペース',
    0x2003: 'エムスペース',
    0x2004: '三分スペース',
    0x2005: '四分スペース',
    0x2006: '六分スペース',
    0x2007: '数字幅スペース',
    0x2008: '句読点幅スペース',
    0x2009: '細いスペース',
    0x200a: '極細スペース',
    0x200b: 'ゼロ幅スペース',
    0x200c: 'ゼロ幅非接合子',
    0x200d: 'ゼロ幅接合子',
    0x200e: '左から右へのマーク',
    0x200f: '右から左へのマーク',
    0x2028: '行区切り',
    0x2029: '段落区切り',
    0x202f: '幅の狭い改行しないスペース',
    0x205f: '中幅の数学用スペース',
    0x2060: '単語結合子',
    0x2800: '点字の空白',
    0x3000: '全角スペース',
    0xfe0e: '異体字セレクター15',
    0xfe0f: '異体字セレクター16',
    0xfeff: 'ゼロ幅改行なしスペース',
  };

  function unknownDetails() {
    const visible = new Set();
    const notes = [];
    current.tokens.forEach(({ source, position }, index) => {
      if (position) return;
      const hidden = /^[\s\p{Default_Ignorable_Code_Point}\p{M}\p{Cc}\p{Cf}\u2800]+$/u.test(source);
      if (!hidden) {
        visible.add(displayChar(source));
        // 仮名と一体になった不可視文字も調べる。絵文字などは分解しない。
        if (!/^[\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}]/u.test(source)) return;
      }
      for (const char of source) {
        if (!hidden && !/\p{Default_Ignorable_Code_Point}/u.test(char)) continue;
        if (notes.length >= 10) {
          if (notes.length === 10) notes.push('ほかにも見えにくい文字があります。');
          return;
        }
        const code = char.codePointAt(0);
        const name = invisibleNames[code] || '見えにくい文字';
        const hex = code.toString(16).toUpperCase().padStart(4, '0');
        notes.push(`判定の${index + 1}文字目は「他」: ${name}（U+${hex}）`);
      }
    });
    if (visible.size > 0) {
      const chars = [...visible]
        .slice(0, 10)
        .map((char) => `「${char}」`)
        .join('、');
      notes.push(`「他」として扱う文字: ${chars}${visible.size > 10 ? ' ほか' : ''}`);
    }
    return notes;
  }

  function resetFeedback() {
    revision++;
    shareField.hidden = true;
    feedback.textContent = '';
  }

  function update() {
    resetFeedback();
    frame = null;
    pendingInput = false;
    candidates.replaceChildren();
    candidates.hidden = true;
    findButton.disabled = composing;
    current = app.analyze(input.value, options, removedInput.value);
    const count = current.tokens.length;
    findButton.hidden = count < 2 || current.tokens.filter((token) => token.source === '□').length !== 1;
    const primary = current.matches[0];
    if (current.unknown.length > 0) {
      resultInfo.dataset.kind = 'unknown';
    } else if (primary) {
      resultInfo.dataset.kind = primary.id;
    } else {
      resultInfo.dataset.kind = 'none';
    }
    if (count === 0) {
      resultInfo.textContent = '文字を入力すると判定します';
    } else if (current.unknown.length) {
      resultInfo.textContent = '表にない文字があるため、判定できません';
    } else if (count === 1) {
      resultInfo.textContent = '移動なし（1文字）';
    } else if (primary) {
      resultInfo.textContent = `${primary.symbol} ${primary.name}語です`;
    } else {
      resultInfo.textContent = '該当する駒はありません';
    }

    if (count === 0) {
      distInfo.textContent = '';
    } else if (current.distance === null) {
      distInfo.textContent = `文字数: ${count}文字`;
    } else {
      distInfo.textContent = `移動距離: ${current.distance} マス ／ ${count}文字`;
    }

    const normalizedText = document.getElementById('normalized-text');
    if (count === 0) {
      normalizedText.textContent = '—';
    } else {
      const characters = current.tokens.map((token) => (token.position ? token.normalized : '他')).join('');
      normalizedText.textContent = shortText(characters);
    }
    const details = current.unknown.length ? unknownDetails() : [];
    if (current.firstRookFailure !== null) {
      const i = current.firstRookFailure;
      const from = current.tokens[i - 1];
      const to = current.tokens[i];
      const same = from.normalized === to.normalized;
      details.push(
        `ルークでは動けない箇所: ${i}→${i + 1}文字目「${displayChar(from.source)}→${displayChar(to.source)}」${
          same ? '（同じ位置を許容しない設定）' : '（縦・横の両方が変わります）'
        }`,
      );
    }
    if (count > 1 && current.matches.length > 1) {
      details.push(
        `ほかに成立: ${current.matches
          .slice(1)
          .map((piece) => `${piece.symbol} ${piece.name}`)
          .join('、')}`,
      );
    }
    detailInfo.textContent = details.join('\n');
    document.getElementById('clear-text').disabled = input.value.length === 0;
    saveButton.disabled = count === 0;
    document.getElementById('endpoint-legend').hidden = !options.diamond || count === 0;
    drawBoard();
    if (!composing && refreshCandidates) {
      refreshCandidates = false;
      if (!findButton.hidden) showCandidates();
    }
  }

  function scheduleUpdate(event) {
    resetFeedback();
    pendingInput = true;
    // 変換中や再判定を待つ間は、直前の入力から作った仮名を使えないようにする。
    if ((composing || event.isComposing) && !candidates.hidden) refreshCandidates = true;
    for (const button of candidates.querySelectorAll('button')) button.disabled = true;
    findButton.disabled = true;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = composing || event.isComposing ? null : requestAnimationFrame(update);
  }

  function flushUpdate() {
    if (frame !== null) cancelAnimationFrame(frame);
    update();
  }

  function prepareExport() {
    if (pendingInput) flushUpdate();
    else resetFeedback();
    return revision;
  }

  async function copyUrl() {
    const request = prepareExport();
    const url = app.createShareUrl(window.location.href, input.value, options, removedInput.value);
    const field = document.getElementById('share-url');
    field.value = url;
    try {
      await navigator.clipboard.writeText(url);
      if (request === revision) feedback.textContent = '共有URLをコピーしました。';
    } catch {
      if (request !== revision) return;
      shareField.hidden = false;
      field.focus();
      field.select();
      feedback.textContent = 'コピーできない場合は、下のURLを選択してコピーしてください。';
    }
  }

  function imageNotes() {
    const notes = [];
    if (current.unknown.length) {
      notes.push(...unknownDetails().map((note) => shortText(note, 36)));
    } else if (current.firstRookFailure !== null) {
      notes.push(shortText(detailInfo.textContent.split('\n')[0], 36));
    }
    const labels = {
      katakana: 'カタカナを区別',
      small: '小さい仮名を区別',
      dakuten: '濁点・半濁点を区別',
      choonpu: '長音を変換しない',
      samePos: '同じ位置を許容しない',
      ignoreSpace: '空白を数える',
    };
    const changed = Object.keys(labels)
      .filter((key) => options[key] !== app.defaultOptions[key])
      .map((key) => labels[key]);
    while (changed.length) notes.push(changed.splice(0, 3).join(' ／ '));
    if (removedInput.value) notes.push(`除外文字「${shortText(displayChar(removedInput.value), 24)}」`);
    return notes;
  }

  async function saveImage() {
    const request = prepareExport();
    if (current.tokens.length === 0) return;
    saveButton.disabled = true;
    // Snapshot all labels before awaiting image loading.
    const text = options.ignoreSpace ? input.value.replace(/\s+/gu, ' ') : displayChar(input.value);
    const labels = [shortText(text, 24), resultInfo.textContent, distInfo.textContent];
    const notes = imageNotes();
    const imageUrl = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: 'image/svg+xml;charset=utf-8',
      }),
    );
    try {
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 1440;
      canvas.height = 3 * (370 + notes.length * 21);
      const context = canvas.getContext('2d');
      context.scale(3, 3);
      context.fillStyle = '#f8faff';
      context.fillRect(0, 0, 480, canvas.height / 3);
      context.fillStyle = '#222222';
      context.textAlign = 'center';
      context.font = 'bold 20px sans-serif';
      context.fillText(labels[0], 240, 30, 450);
      context.drawImage(image, 0, 45, 480, 240);
      context.font = 'bold 17px sans-serif';
      context.fillText(labels[1], 240, 315, 450);
      context.font = '14px sans-serif';
      context.fillText(labels[2], 240, 341, 450);
      context.fillStyle = '#3d5070';
      context.font = '13px sans-serif';
      notes.forEach((note, i) => context.fillText(note, 240, 364 + i * 21, 450));
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Image conversion failed');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'rook-word.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (request === revision) feedback.textContent = 'PNG画像を作成しました。';
    } catch {
      if (request === revision) feedback.textContent = '画像を保存できませんでした。もう一度お試しください。';
    } finally {
      URL.revokeObjectURL(imageUrl);
      saveButton.disabled = current.tokens.length === 0;
    }
  }

  const query = app.getQueryParams();
  // URLに指定のない設定は読み込み中の入力を使う。
  if (query.text !== undefined) input.value = query.text;
  if (query.removed !== undefined) removedInput.value = query.removed;
  for (const name of Object.keys(options)) {
    const checkbox = document.getElementById(`options-${name}`);
    if (query[name] === '0' || query[name] === '1') checkbox.checked = query[name] === '1';
    options[name] = checkbox.checked;
    checkbox.addEventListener('change', () => {
      options[name] = checkbox.checked;
      flushUpdate();
    });
  }
  for (const field of [input, removedInput]) {
    field.addEventListener('input', scheduleUpdate);
    field.addEventListener('compositionstart', (event) => {
      composing = true;
      scheduleUpdate(event);
    });
    field.addEventListener('compositionend', (event) => {
      composing = false;
      scheduleUpdate(event);
    });
  }
  const undoButton = document.getElementById('undo-text');
  let previousInput = null;
  function clearUndo() {
    previousInput = null;
    undoButton.hidden = true;
  }

  function replaceText(text) {
    if (text !== input.value) {
      previousInput = input.value;
      undoButton.hidden = false;
      input.value = text;
      flushUpdate();
    }
    input.focus();
  }

  input.addEventListener('input', (event) => {
    if (previousInput !== null && event.inputType === 'historyUndo') undoReplacement();
    else clearUndo();
  });
  function undoReplacement() {
    if (previousInput === null) return;
    input.value = previousInput;
    clearUndo();
    flushUpdate();
    input.focus();
  }

  // ボタンで置き換えた直後の1回だけ、入力欄の取り消し操作でも元の文字列を復元する。
  undoButton.addEventListener('click', undoReplacement);
  input.addEventListener('keydown', (event) => {
    if (previousInput === null || event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
    event.preventDefault();
    undoReplacement();
  });
  input.addEventListener('beforeinput', (event) => {
    if (previousInput === null || event.inputType !== 'historyUndo' || !event.cancelable || event.defaultPrevented) return;
    event.preventDefault();
    undoReplacement();
  });
  document.querySelectorAll('[data-example]').forEach((button) => {
    button.addEventListener('click', () => replaceText(button.dataset.example));
  });
  document.getElementById('clear-text').addEventListener('click', () => replaceText(''));
  document.getElementById('reset-options').addEventListener('click', () => {
    Object.assign(options, app.defaultOptions);
    for (const name of Object.keys(options)) document.getElementById(`options-${name}`).checked = options[name];
    removedInput.value = '';
    flushUpdate();
  });
  findButton.addEventListener('click', showCandidates);
  function showCandidates() {
    const text = input.value;
    const kana = app.findRookKana(text, options, removedInput.value);
    candidates.replaceChildren();
    candidates.hidden = false;
    if (kana.length === 0) candidates.textContent = 'ルーク語になる仮名はありません。';
    for (const char of kana) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = char;
      button.addEventListener('click', () => {
        if (!composing && !pendingInput && text === input.value && candidates.contains(button)) {
          replaceText(text.replace('□', char));
        }
      });
      candidates.append(button);
    }
  }
  document.getElementById('copy-url').addEventListener('click', copyUrl);
  saveButton.addEventListener('click', saveImage);
  window.addEventListener('pageshow', () => {
    // ブラウザによるフォームの復元は pageshow の直後になる場合がある。
    setTimeout(() => {
      for (const name of Object.keys(options)) options[name] = document.getElementById(`options-${name}`).checked;
      flushUpdate();
    }, 0);
  });
  flushUpdate();
})();
