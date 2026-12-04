// Fiziksel kutu için kalıcı QR kod üretir (SVG). Kullanım:
//   node tools/kutu-qr.js https://oyununuzun-adresi.com/  [cikti.svg]
// Not: Yalnızca oyun gerçekten yayınlandıktan sonra, yayın adresiyle üretin.
const fs = require('fs');
const QR = require('../shared/qr.js');
const url = process.argv[2];
if (!url || !/^https?:\/\//.test(url)) { console.error('Yayın adresini verin: node tools/kutu-qr.js https://...'); process.exit(1); }
const out = process.argv[3] || 'issiz-ada-kutu-qr.svg';
fs.writeFileSync(out, QR.svg(url, { size: 1024, dark: '#000000', light: '#ffffff' }));
console.log('Kalıcı kutu QR kodu yazıldı:', out, '→', url);
