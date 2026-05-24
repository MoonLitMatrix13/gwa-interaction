/* ═══════════════════════════════════════════════════════
   Grouped Query Attention — Interactive Demo
   script.js
═══════════════════════════════════════════════════════ */

// ── Colour tokens (matches CSS vars, resolved once) ──────────
const C = {
    q:          '#6C63FF',
    qFill:      'rgba(108,99,255,0.12)',
    qGlow:      'rgba(108,99,255,0.55)',
    qText:      '#a09bff',
  
    kv:         '#00D4A0',
    kvFill:     'rgba(0,212,160,0.10)',
    kvGlow:     'rgba(0,212,160,0.50)',
    kvText:     '#00D4A0',
  
    shared:     '#F5A623',
    sharedFill: 'rgba(245,166,35,0.10)',
  
    line:       'rgba(108,99,255,0.22)',
    lineShared: 'rgba(245,166,35,0.28)',
  
    textPri:    '#edecea',
    textSec:    '#8a8a8a',
    textTer:    '#454545',
  };
  
  // ── State ─────────────────────────────────────────────────────
  let gqaMode = 'mha';
  
  // ── Mode switcher ─────────────────────────────────────────────
  function setMode(m) {
    gqaMode = m;
  
    ['mha', 'gqa', 'mqa'].forEach(id => {
      const btn = document.getElementById('btn-' + id);
      const active = id === m;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  
    const groupRow = document.getElementById('group-row');
    const slG = document.getElementById('sl-g');
    const isGqa = m === 'gqa';
    groupRow.style.opacity = isGqa ? '1' : '0.35';
    slG.disabled = !isGqa;
  
    // Update insight border colour by mode
    const insightEl = document.getElementById('insight');
    const borderMap = { mha: '#6C63FF', gqa: '#F5A623', mqa: '#00D4A0' };
    insightEl.style.borderLeftColor = borderMap[m];
  
    render();
  }
  
  // ── Main render ───────────────────────────────────────────────
  function render() {
    const H = parseInt(document.getElementById('sl-h').value, 10);
    let G   = parseInt(document.getElementById('sl-g').value, 10);
  
    // Clamp G to H
    if (G > H) {
      G = H;
      document.getElementById('sl-g').value = H;
    }
    document.getElementById('sl-g').max = H;
  
    // Update badge labels
    document.getElementById('out-h').textContent = H;
    document.getElementById('out-g').textContent = G;
  
    // Derived values
    const kvCount   = gqaMode === 'mha' ? H : gqaMode === 'mqa' ? 1 : G;
    const reduction = (H / kvCount).toFixed(1);
  
    // Stats
    document.getElementById('st-q').textContent   = H;
    document.getElementById('st-kv').textContent  = kvCount;
    document.getElementById('st-red').textContent = reduction + '×';
  
    // Insight text
    const insightMap = {
      mha: `Multi-Head Attention (MHA): every Query head owns a dedicated Key and Value head. `
         + `With ${H} Q heads you store ${H} KV caches. During long-context inference these `
         + `caches dominate GPU memory — this is the bottleneck GQA was designed to solve.`,
  
      gqa: `Grouped Query Attention (GQA): ${H} Query heads share ${kvCount} KV heads across `
         + `${G} group${G > 1 ? 's' : ''}. Each group of ~${Math.ceil(H / G)} Q heads reads `
         + `from the same KV cache. Memory drops ${reduction}× with minimal quality loss — used `
         + `in Mistral 7B, Llama 3, Gemma 2, and most modern open-weight LLMs.`,
  
      mqa: `Multi-Query Attention (MQA): the extreme case — all ${H} Query heads share a single `
         + `KV head. Maximum memory saving (${reduction}× vs MHA) at the cost of some model `
         + `quality. Favoured where inference throughput matters above all else.`,
    };
    document.getElementById('insight').textContent = insightMap[gqaMode];
  
    // ── Canvas setup ──
    const cvs   = document.getElementById('cvs');
    const dpr   = window.devicePixelRatio || 1;
    const Wcss  = cvs.parentElement.clientWidth || 720;
    const Hcss  = 300;
  
    cvs.width  = Wcss * dpr;
    cvs.height = Hcss * dpr;
    cvs.style.width  = Wcss + 'px';
    cvs.style.height = Hcss + 'px';
  
    const ctx = cvs.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, Wcss, Hcss);
  
    // ── Layout geometry ──
    const pad    = 24;
    const boxW   = Math.min(46, Math.floor((Wcss - pad * 2) / H) - 6);
    const boxH   = 30;
    const gapQ   = Math.min(8, (Wcss - pad * 2 - H * boxW) / Math.max(H - 1, 1));
    const gapKV  = Math.min(12, (Wcss - pad * 2 - kvCount * boxW) / Math.max(kvCount - 1, 1));
  
    const qRowY  = 40;
    const kvRowY = Hcss - 70;
  
    const totalQW  = H * boxW + (H - 1) * gapQ;
    const totalKVW = kvCount * boxW + (kvCount - 1) * gapKV;
  
    const qX0  = (Wcss - totalQW)  / 2;
    const kvX0 = (Wcss - totalKVW) / 2;
  
    // ── Assign each Q head → KV index ──
    const assignedKV = [];
    for (let i = 0; i < H; i++) {
      if      (gqaMode === 'mha') assignedKV.push(i);
      else if (gqaMode === 'mqa') assignedKV.push(0);
      else    assignedKV.push(Math.min(Math.floor(i / Math.ceil(H / G)), G - 1));
    }
  
    // ─── 1. Row labels ───────────────────────────────────────────
    ctx.font = `11px 'IBM Plex Mono', monospace`;
    ctx.fillStyle = C.textTer;
    ctx.textAlign = 'left';
    ctx.fillText('Query heads  (Q)', qX0, qRowY - 12);
    ctx.fillText('Key-Value heads  (KV)', kvX0, kvRowY - 12);
  
    // ─── 2. Group brackets (GQA / MQA) ──────────────────────────
    if (gqaMode !== 'mha') {
      for (let k = 0; k < kvCount; k++) {
        const qsInGroup = [];
        for (let i = 0; i < H; i++) if (assignedKV[i] === k) qsInGroup.push(i);
        if (qsInGroup.length === 0) continue;
  
        const firstQx = qX0 + qsInGroup[0]                      * (boxW + gapQ) + boxW / 2;
        const lastQx  = qX0 + qsInGroup[qsInGroup.length - 1]   * (boxW + gapQ) + boxW / 2;
  
        // Bracket rect
        ctx.beginPath();
        roundRect(ctx, firstQx - 6, qRowY + boxH + 4, lastQx - firstQx + 12, 22, 5);
        ctx.fillStyle = C.sharedFill;
        ctx.fill();
        ctx.strokeStyle = C.shared;
        ctx.lineWidth   = 0.8;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
  
        // Group label
        ctx.font = `10px 'IBM Plex Mono', monospace`;
        ctx.fillStyle   = C.shared;
        ctx.textAlign   = 'center';
        const labelX = (firstQx + lastQx) / 2;
        const label  = kvCount === 1 ? 'all' : `g${k + 1}`;
        ctx.fillText(label, labelX, qRowY + boxH + 18);
      }
    }
  
    // ─── 3. Bezier connectors ────────────────────────────────────
    for (let i = 0; i < H; i++) {
      const kv   = assignedKV[i];
      const qCx  = qX0  + i  * (boxW + gapQ)  + boxW / 2;
      const kvCx = kvX0 + kv * (boxW + gapKV) + boxW / 2;
      const midY = (qRowY + boxH + kvRowY) / 2;
  
      ctx.beginPath();
      ctx.moveTo(qCx, qRowY + boxH);
      ctx.bezierCurveTo(qCx, midY, kvCx, midY, kvCx, kvRowY);
      ctx.strokeStyle = gqaMode === 'mha' ? C.line : C.lineShared;
      ctx.lineWidth   = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  
    // ─── 4. Query head boxes ─────────────────────────────────────
    for (let i = 0; i < H; i++) {
      const x = qX0 + i * (boxW + gapQ);
      drawBox(ctx, x, qRowY, boxW, boxH, C.q, C.qFill, C.qGlow, C.qText, `Q${i + 1}`);
    }
  
    // ─── 5. KV head boxes ───────────────────────────────────────
    for (let k = 0; k < kvCount; k++) {
      const x = kvX0 + k * (boxW + gapKV);
      drawBox(ctx, x, kvRowY, boxW, boxH, C.kv, C.kvFill, C.kvGlow, C.kvText, `KV${k + 1}`);
    }
  
    // ─── 6. Bottom annotation ────────────────────────────────────
    ctx.font      = `11px 'IBM Plex Mono', monospace`;
    ctx.fillStyle = C.textTer;
    ctx.textAlign = 'center';
    ctx.fillText('↑  KV cache — this is what fills GPU memory during inference  ↑', Wcss / 2, kvRowY + boxH + 18);
  }
  
  // ── Helper: draw a rounded box with glow ─────────────────────
  function drawBox(ctx, x, y, w, h, stroke, fill, glow, textCol, label) {
    // Glow shadow
    ctx.save();
    ctx.shadowColor  = glow;
    ctx.shadowBlur   = 12;
    ctx.beginPath();
    roundRect(ctx, x, y, w, h, 6);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  
    // Border
    ctx.beginPath();
    roundRect(ctx, x, y, w, h, 6);
    ctx.strokeStyle = stroke;
    ctx.lineWidth   = 1.5;
    ctx.stroke();
  
    // Label
    ctx.font      = `500 10px 'IBM Plex Mono', monospace`;
    ctx.fillStyle = textCol;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 4);
  }
  
  // ── Polyfill: CanvasRenderingContext2D.roundRect ──────────────
  function roundRect(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  
  // ── Init ──────────────────────────────────────────────────────
  window.addEventListener('resize', render);
  render();