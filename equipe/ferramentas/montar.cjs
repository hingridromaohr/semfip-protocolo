// Monta o post a partir de posts/<post>/trabalho/roteiro.json
//   node equipe/ferramentas/montar.cjs posts/<post>
//   node equipe/ferramentas/montar.cjs posts/<post> --conferir   (folha de imagens para o diretor)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const RAIZ = path.resolve(__dirname, '../..');
const parar = m => { console.error('PAREI: ' + m); process.exit(1); };
const pasta = path.resolve(process.argv[2] || '');
if (!pasta.startsWith(path.join(RAIZ, 'posts') + path.sep)) parar('indique uma pasta dentro de posts.');
const trabalho = path.join(pasta, 'trabalho'), tmp = path.join(trabalho, 'montagem');
const r = JSON.parse(fs.readFileSync(path.join(trabalho, 'roteiro.json'), 'utf8'));
const v = JSON.parse(fs.readFileSync(path.join(RAIZ, 'equipe/visual.json'), 'utf8')), c = v.cores;
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: ['ignore', 'pipe', 'inherit'] });
const medir = f => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f]));
const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
const b64 = f => fs.readFileSync(f).toString('base64');
const palavras = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const midia = f => {
  const p = path.resolve(pasta, f || '');
  if (!p.startsWith(trabalho + path.sep)) parar(`use a cópia em trabalho/, não "${f}".`);
  if (!fs.existsSync(p)) parar('não achei ' + f);
  return p;
};
const fonte = (n, p, a) => `@font-face{font-family:${n};font-weight:${p};src:url(data:font/woff2;base64,${b64(path.join(RAIZ, 'equipe/fontes', a))})}`;
const base = fonte('Titulo', 600, 'lora-latin-600-normal.woff2') + fonte('Texto', 400, 'source-sans-3-latin-400-normal.woff2')
  + fonte('Texto', 600, 'source-sans-3-latin-600-normal.woff2')
  + `*{box-sizing:border-box;margin:0}body{width:1080px;overflow:hidden;font-family:Texto}
  h1{font:600 84px/1.12 Titulo;text-wrap:balance}h2{font:600 62px/1.18 Titulo;text-wrap:balance}
  p{font-size:43px;line-height:1.38;text-wrap:pretty}small{font-size:28px;display:block}`;

function logo(modelo) {
  const f = path.join(RAIZ, 'marca', ['capa', 'destaque'].includes(modelo) ? 'logo-fundo-escuro.png' : 'logo-fundo-claro.png');
  return fs.existsSync(f) ? `<img src="data:image/png;base64,${b64(f)}" style="width:460px;margin-top:56px">` : '';
}

function pagina(p) {
  const img = p.foto ? `url(data:image/jpeg;base64,${b64(midia(p.foto))})` : '';
  const T = p.modelo === 'capa' ? 'h1' : 'h2';
  const miolo = (p.titulo ? `<${T}>${esc(p.titulo)}</${T}>` : '') + (p.texto ? `<p>${esc(p.texto)}</p>` : '')
    + (p.fonte ? `<small>Fonte: ${esc(p.fonte)}</small>` : '')
    + (p.assinatura ? logo(p.modelo) : '')
    + (p.assinatura && v.assinatura ? `<small>${esc(v.assinatura)}</small>` : '');
  const css = {
    capa: `body{background:${img} center/cover}#t{color:#fff;justify-content:flex-end;padding:90px 84px 100px;background:linear-gradient(transparent 42%,rgba(35,22,16,.80) 82%)}`,
    foto: `body{background:#fff ${img} top/1080px 760px no-repeat}#t{top:760px;height:590px;color:${c.texto};justify-content:center;padding:44px 84px}h2{color:${c.marrom};font-size:54px}p{font-size:40px}`,
    texto: `body{background:#fff}#t{color:${c.texto};justify-content:center;padding:100px 100px}h2{color:${c.marrom}}`,
    destaque: `body{background:${c.marrom}}#t{color:#fff;justify-content:center;padding:100px 100px}`,
  }[p.modelo];
  if (!css) parar('modelo desconhecido: ' + p.modelo);
  if (['capa', 'foto'].includes(p.modelo) && !p.foto) parar(`o modelo ${p.modelo} precisa de foto.`);
  return `<meta charset=utf8><style>${base}#t{position:absolute;left:0;top:0;width:1080px;height:1350px;display:flex;flex-direction:column;gap:32px}${css}</style><div id=t>${miolo}</div>`;
}

function letreiro(s) {
  // Fica fora das áreas que o Instagram cobre com botões e legenda.
  const y = { topo: 'top:270px', meio: 'top:50%;transform:translateY(-50%)', baixo: 'bottom:460px' }[s.posicao || 'baixo'];
  if (!y) parar('posição desconhecida: ' + s.posicao);
  const cartao = s.estilo === 'cartao';
  const sombra = { topo: 'linear-gradient(rgba(35,22,16,.68) 25%,transparent 55%)', meio: 'linear-gradient(transparent 15%,rgba(35,22,16,.58) 40% 60%,transparent 85%)', baixo: 'linear-gradient(transparent 38%,rgba(35,22,16,.70) 68%)' }[s.posicao || 'baixo'];
  return `<meta charset=utf8><style>${base}#f{position:absolute;inset:0;height:1920px;background:${cartao ? 'none' : sombra}}
  #t{position:absolute;left:84px;width:850px;${y};${cartao ? `background:#fff;color:${c.marrom};padding:44px 48px;width:auto;max-width:850px` : 'color:#fff'}}
  #t{font:600 ${s.destaque ? 82 : 62}px/1.2 ${s.destaque ? 'Titulo' : 'Texto'};text-wrap:balance}</style><div id=f></div><div id=t>${esc(s.texto)}</div>`;
}

async function carrossel(b) {
  if (!(r.paginas || []).length || r.paginas.length > 10) parar('o carrossel precisa ter de 1 a 10 páginas.');
  const pg = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  fs.readdirSync(pasta).filter(f => /^pagina-\d+\.png$/.test(f)).forEach(f => fs.unlinkSync(path.join(pasta, f)));
  for (const [i, p] of r.paginas.entries()) {
    await pg.setContent(pagina(p)); await pg.evaluate(() => document.fonts.ready);
    if (await pg.evaluate(() => { const t = document.getElementById('t'); return t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1; }))
      parar(`o texto não cabe na página ${i + 1}. Encurte o texto.`);
    if (palavras(p.titulo) + palavras(p.texto) > 50) console.log(`AVISO: página ${i + 1} tem mais de 50 palavras.`);
    await pg.screenshot({ path: path.join(pasta, `pagina-${String(i + 1).padStart(2, '0')}.png`) });
  }
  console.log(`Carrossel pronto: ${r.paginas.length} páginas.`);
}

async function video(b) {
  const cenas = r.cenas || [], total = cenas.reduce((s, x) => s + x.duracao, 0);
  if (!(total >= 15 && total <= 30)) parar(`o vídeo tem ${total}s; precisa ter de 15 a 30.`);
  const mov = cenas.filter(x => x.movimento && x.movimento !== 'parado').map(x => x.movimento);
  if (mov.length > 2 && new Set(mov).size === 1) parar('todas as cenas têm o mesmo movimento. Varie ou deixe paradas.');
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } }), partes = [];
  for (const [i, s] of cenas.entries()) {
    const n = i + 1, arq = midia(s.arquivo), q = Math.round(s.duracao * 30), saida = path.join(tmp, `cena-${n}.mp4`);
    const minimo = palavras(s.texto) ? palavras(s.texto) / 2.5 + 1 : 0;
    if (s.duracao < minimo) parar(`cena ${n}: ${palavras(s.texto)} palavras pedem ${minimo.toFixed(1)}s e ela tem ${s.duracao}s.`);
    const eVideo = /\.(mp4|mov|m4v|webm)$/i.test(arq);
    if (eVideo && +medir(arq).format.duration - (s.inicio || 0) < s.duracao) parar(`cena ${n}: a gravação é mais curta que ${s.duracao}s.`);
    const letra = path.join(tmp, `texto-${n}.png`);
    await pg.setContent(s.texto ? letreiro(s) : '<body></body>'); await pg.evaluate(() => document.fonts.ready);
    if (s.texto) {
      const cabe = await pg.evaluate(() => { const q = document.getElementById('t').getBoundingClientRect(); return q.top >= 250 && q.bottom <= 1500 && q.right <= 960; });
      if (!cabe) parar(`cena ${n}: o texto sai da área segura. Encurte.`);
    }
    await pg.screenshot({ path: letra, omitBackground: true });
    const z = { parado: '1', aproxima: `1+0.05*on/${q}`, afasta: `1.05-0.05*on/${q}`, esquerda: '1.05', direita: '1.05' }[s.movimento || 'parado'];
    if (!z) parar('movimento desconhecido: ' + s.movimento);
    const x = { esquerda: `(iw-iw/zoom)*(1-on/${q})`, direita: `(iw-iw/zoom)*on/${q}` }[s.movimento] || '(iw-iw/zoom)/2';
    const f = eVideo ? 'fps=30,scale=1080:1920' : `scale=4320:7680,zoompan=z='${z}':x='${x}':y='(ih-ih/zoom)/2':d=${q}:s=1080x1920:fps=30`;
    ff(...(eVideo ? ['-ss', String(s.inicio || 0)] : []), '-i', arq, '-i', letra, '-filter_complex',
      `[0:v]${f},setsar=1[a];[a][1:v]overlay=0:0,format=yuv420p[v]`, '-map', '[v]', '-frames:v', String(q), '-c:v', 'libx264', '-crf', '17', saida);
    partes.push(saida);
  }
  const lista = path.join(tmp, 'lista.txt');
  fs.writeFileSync(lista, partes.map(p => `file '${path.basename(p)}'`).join('\n'));
  // Trilha muda: nunca há voz. A música é escolhida no Instagram, na hora de postar.
  ff('-f', 'concat', '-safe', '0', '-i', lista, '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest', '-c:v', 'copy', '-c:a', 'aac', '-movflags', '+faststart', path.join(pasta, 'video.mp4'));
  console.log(`Vídeo pronto: ${total}s, ${cenas.length} cenas.`);
}

function conferir() {
  const folha = path.join(trabalho, 'conferencia.png');
  if (r.tipo === 'video') {
    const f = path.join(pasta, 'video.mp4'), m = medir(f), s = m.streams.find(x => x.codec_type === 'video');
    console.log(`Medidas: ${s.width}x${s.height}, ${(+m.format.duration).toFixed(1)}s`);
    let t = 0; const imgs = [];
    r.cenas.forEach((x, i) => [0.1, 0.9].forEach((k, j) => {
      const o = path.join(tmp, `quadro-${String(i * 2 + j + 1).padStart(2, '0')}.png`);
      ff('-ss', String(t + x.duracao * k), '-i', f, '-frames:v', '1', o); imgs.push(o); if (j) t += x.duracao;
    }));
    ff('-start_number', '1', '-i', path.join(tmp, 'quadro-%02d.png'), '-frames:v', '1', '-vf', `scale=405:-1,tile=4x${Math.ceil(imgs.length / 4)}:nb_frames=${imgs.length}:padding=12:color=white`, folha);
    console.log('Dois quadros por cena, no começo e no fim.');
  } else {
    const n = r.paginas.length;
    ff('-i', path.join(pasta, 'pagina-%02d.png'), '-frames:v', '1', '-vf', `scale=480:-1,tile=4x${Math.ceil(n / 4)}:nb_frames=${n}:padding=12:color=gray`, folha);
  }
  console.log('Folha para conferir:', path.relative(RAIZ, folha));
}

(async () => {
  if (!['video', 'carrossel'].includes(r.tipo)) parar('tipo precisa ser "video" ou "carrossel".');
  if (process.argv.includes('--conferir')) { fs.mkdirSync(tmp, { recursive: true }); return conferir(); }
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const b = await chromium.launch();
  try { await (r.tipo === 'video' ? video(b) : carrossel(b)); } finally { await b.close(); }
})().catch(e => parar(e.message));
