(function () {
  'use strict';

  const button = document.querySelector('.profile-icon');
  const icon = button.querySelector('img');
  const stage = document.getElementById('author-animation');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!stage.showModal || !ctx) return;

  function enable() {
    if (icon.naturalWidth === 400 && icon.naturalHeight === 400) button.disabled = false;
  }
  if (icon.complete) enable();
  else icon.addEventListener('load', enable, { once: true });
  button.addEventListener('click', play);

  function ease(t) {
    const u = Math.min(1, Math.max(0, t));
    return u * u * (3 - 2 * u);
  }

  // 原画の3体を一緒に切り抜き、上端で見切れている緑の頭を補う。
  const outline = new Path2D(
    'M169 0H258V14H238L245 44L291 45V100H255V129H264L270 146L350 150V245L287 258V267L314 352L304 349V365L275 376V367' +
      'L261 371V380L230 390V380L215 385L188 377L183 397L150 391L156 368L142 361V289L129 292L56 275V164L174 153V103H131V43H192V12H169Z',
  );

  function drawTatt(x, y, size, squash, amount) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((size / 400) * (1 + squash), (size / 400) * (1 - squash));
    ctx.translate(-200, -400);
    if (amount < 1) {
      ctx.globalAlpha = 1 - amount;
      ctx.drawImage(icon, 0, 0);
    }
    ctx.globalAlpha = amount;
    ctx.fillStyle = '#00bb00';
    ctx.fillRect(169, -21, 89, 22);
    ctx.fillStyle = '#058700';
    ctx.fillRect(169, -21, 22, 22);
    ctx.fillStyle = '#004800';
    ctx.fillRect(202, -12, 4, 10);
    ctx.fillRect(241, -11, 4, 10);
    ctx.clip(outline);
    ctx.globalAlpha = 1;
    ctx.drawImage(icon, 0, 0);
    ctx.restore();
  }

  function sparkle(x, y, r, t) {
    const a = Math.sin(ease(t) * Math.PI);
    if (a < 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r * a, r * a);
    ctx.fillStyle = '#f1a200';
    ctx.beginPath();
    ctx.moveTo(0, -1);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(0, 0, 1, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.fill();
    ctx.restore();
  }

  function play(event) {
    if (stage.open) return;
    const rect = icon.getBoundingClientRect();
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduced = motion.matches;
    const controller = new AbortController();
    const { signal } = controller;
    stage.classList.toggle('from-pointer', event.detail > 0);
    stage.showModal();
    const { clientWidth: width, clientHeight: height } = canvas;
    const density = Math.min(window.devicePixelRatio, 2, 2880 / Math.max(width, height));
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const scale = Math.min(width / scene.width, height / scene.height, scene.zoom);
    const left = (width - scene.width * scale) / 2;
    const top = (height - scene.height * scale) / 2;
    const start = performance.now();
    icon.style.visibility = 'hidden';
    stage.addEventListener('click', stop, { signal });
    stage.addEventListener('cancel', stop, { signal });
    stage.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Tab') stop();
      },
      { signal },
    );
    motion.addEventListener('change', stop, { signal });
    document.addEventListener('visibilitychange', stop, { signal });
    // キーボードでのフォーカス移動に伴う、再生前の遅延したscrollイベントは無視する。
    const startScrollX = window.scrollX;
    const startScrollY = window.scrollY;
    window.addEventListener(
      'scroll',
      () => {
        if (window.scrollX !== startScrollX || window.scrollY !== startScrollY) stop();
      },
      { signal },
    );
    for (const type of ['pagehide', 'resize', 'orientationchange']) window.addEventListener(type, stop, { signal });
    let frame;
    tick(start);

    function tick(now) {
      const elapsed = Math.max(0, (now - start) / 1000);
      if (elapsed >= scene.duration) return stop();
      const t = reduced ? scene.still : elapsed;
      const amount = ease(Math.min(t, scene.duration - t) / 0.38);
      stage.style.backgroundColor = 'rgba(255,255,255,' + amount + ')';
      ctx.save();
      ctx.scale(density, density);
      ctx.clearRect(0, 0, width + 1, height + 1);
      ctx.translate(left, top);
      ctx.scale(scale, scale);
      ctx.save();
      ctx.globalAlpha = amount;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pose = draw(t);
      ctx.restore();
      const u = 1 - amount;
      drawTatt(
        pose.x * amount + ((rect.left + rect.width / 2 - left) / scale) * u,
        pose.y * amount + ((rect.bottom - top) / scale) * u,
        pose.size * amount + (rect.width / scale) * u,
        pose.squash,
        amount,
      );
      ctx.restore();
      frame = reduced ? setTimeout(stop, 1800) : requestAnimationFrame(tick);
    }

    function stop() {
      if (reduced) clearTimeout(frame);
      else cancelAnimationFrame(frame);
      controller.abort();
      icon.style.removeProperty('visibility');
      stage.close();
      canvas.width = 0;
    }
  }

  const scene = { width: 420, height: 501, zoom: 1.28, duration: 4.55, still: 3.31 };
  const { charTable, analyze } = window.app;
  // 入力欄の設定にかかわらず、標準の判定で「た→つ→と」をたどる。
  const { tokens } = analyze('たっと');
  const landings = [0.48, 1.26, 2.04];
  const pitch = 70;
  const column = charTable.length - 1 - tokens[0].position.x;
  const centers = tokens.map(({ position }) => 58 + position.y * pitch);

  function draw(t) {
    const exit = ease((t - 2.42) / 0.48);
    let y = centers[0];
    for (let i = 1; i < 3; i++) {
      y += (centers[i] - centers[i - 1]) * ease(1 + (t - landings[i]) / 0.4);
    }

    // 五十音表の「た」行とその両隣2列を大きく表示する。
    ctx.save();
    ctx.translate(210, 58);
    ctx.font = 'bold 32px sans-serif';
    for (let col = -2; col <= 2; col++) {
      const chars = charTable[column - col];
      for (let row = 0; row < 5; row++) {
        const x = col * pitch;
        const cy = row * pitch;
        const hit = !col && centers.includes(cy + 58) && cy + 58 <= y;
        ctx.fillStyle = hit ? '#fff1c1' : !col ? '#e5eeff' : (col + row) % 2 ? '#f2f6ff' : '#ffffff';
        ctx.fillRect(x - 35, cy - 35, pitch, pitch);
        ctx.strokeStyle = '#bbc9de';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x - 35, cy - 35, pitch, pitch);
        ctx.fillStyle = hit ? '#143679' : !col ? '#41639c' : '#8394ad';
        if (!col && Math.abs(cy + 58 - y) < 38 && !exit) continue;
        const passed = !col && row % 2 && cy + 58 < y;
        if (passed) ctx.fillStyle = '#91a7cf';
        ctx.fillText(chars[row], x, cy + 2);
      }
    }
    ctx.restore();

    // 経路が文字にかぶらないよう、到着点の円の間だけをつなぐ。
    ctx.strokeStyle = '#d00032';
    ctx.lineWidth = 3.5;
    for (const cy of centers) {
      if (cy > y) break;
      ctx.beginPath();
      ctx.arc(210, cy, 28, 0, 2 * Math.PI);
      ctx.stroke();
      if (y > cy + 28) {
        ctx.beginPath();
        ctx.moveTo(210, cy + 28);
        ctx.lineTo(210, Math.min(y, cy + 2 * pitch - 28));
        ctx.stroke();
      }
    }

    // 3文字そろったら中央の「つ」が小さくなって作者名に。
    const finish = ease((t - 2.65) / 0.32);
    const wordX = 210 - 30 * finish;
    tokens.forEach(({ source, normalized }, i) => {
      const k = ease((t - landings[i] + 0.06) / 0.2);
      if (!k) return;
      ctx.save();
      ctx.translate(wordX + (i - 1) * 57, 421 - finish * 4);
      const flip = i === 1 ? Math.abs(1 - 2 * finish) : 1;
      ctx.scale(k, k * flip);
      ctx.font = 'bold 52px sans-serif';
      ctx.fillStyle = '#163a7c';
      ctx.fillText(finish < 0.5 ? normalized : source, 0, 0);
      ctx.restore();
    });
    if (finish) {
      ctx.save();
      ctx.globalAlpha *= finish;
      ctx.font = 'bold 21px sans-serif';
      ctx.fillStyle = '#244b96';
      ctx.fillText('♖  ルーク語  ♜', wordX, 465);
      ctx.restore();
    }
    sparkle(280, 406, 12, (t - 2.92) / 0.64);
    sparkle(367, 429, 14, (t - 3.05) / 0.7);
    sparkle(357, 401, 8, (t - 3.18) / 0.64);
    const impact = landings.reduce((sum, at) => sum + Math.sin(Math.PI * ease((t - at) / 0.2)), 0);
    return { x: 210 + 113 * exit, y: y + 28 + 109 * exit - 46 * Math.sin(exit * Math.PI), size: 53 + 30 * exit, squash: 0.14 * impact };
  }
})();
