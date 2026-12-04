// Sunucusuz tek HTML dosyası üretir (yapay zekâya karşı oyun). Çevrim içi mod bu sürümde kapalıdır.
//   node tools/tek-dosya.js cikti.html
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), pub = path.join(root, 'public');
const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const files = [];
(function walk(dir, rel) { fs.readdirSync(dir).forEach(f => { const full = path.join(dir, f), r = rel ? rel + '/' + f : f; if (fs.statSync(full).isDirectory()) walk(full, r); else if (mime[path.extname(f)]) files.push(r); }); })(path.join(pub, 'assets'), '');
const uri = {}; files.forEach(f => { uri[f] = 'data:' + mime[path.extname(f)] + ';base64,' + fs.readFileSync(path.join(pub, 'assets', f)).toString('base64'); });
const swap = txt => files.slice().sort((a, b) => b.length - a.length).reduce((t, f) => t.split('../assets/' + f).join(uri[f]).split('assets/' + f).join(uri[f]), txt);
let html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
html = html.replace('<link rel="stylesheet" href="css/style.css">', () => '<style>' + swap(fs.readFileSync(path.join(pub, 'css/style.css'), 'utf8')) + '</style>');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  const file = src.startsWith('shared/') ? path.join(root, src) : path.join(pub, src);
  return '<script>' + swap(fs.readFileSync(file, 'utf8')).replace(/<\/script/g, '<\\/script') + '</script>';
});
const map = {}; files.filter(f => (/^kartlar\//.test(f) && !/arka_/.test(f)) || /^sprite_/.test(f)).forEach(f => { map['assets/' + f] = uri[f]; });
html = swap(html);
html = html.replace('<body>', () => '<body><script>window.ISSIZ_OFFLINE=true;window.ISSIZ_ASSETS=' + JSON.stringify(map) + ';</script>');
const out = process.argv[2] || 'issiz-ada-tek-dosya.html';
fs.writeFileSync(out, html); console.log('Yazıldı:', out, Math.round(html.length / 1024) + ' KB');
