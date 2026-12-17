// Monta o dist/EscritorioDoTrader.exe (Windows) usando o recurso "Single Executable Application" do Node.
// Uso:  npm install   e depois   npm run build:exe   (só no Windows)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = __dirname, BUILD = path.join(ROOT, 'build'), DIST = path.join(ROOT, 'dist');
const EXE = path.join(DIST, 'EscritorioDoTrader.exe');
fs.mkdirSync(BUILD, { recursive: true }); fs.mkdirSync(DIST, { recursive: true });
const step = m => console.log('\n» ' + m);

// 1) Junta servidor + iniciador num arquivo só (o .exe só aceita um script)
step('Juntando servidor e iniciador');
const serverCode = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
const launcherCode = fs.readFileSync(path.join(ROOT, 'launcher.js'), 'utf8');
fs.writeFileSync(path.join(BUILD, 'sea-main.js'),
  `const server = (function () { const module = { exports: {} }; const exports = module.exports;\n${serverCode}\nreturn module.exports; })();\n${launcherCode}`);

// 2) Ícone em pixel art (monitor com gráfico subindo e moeda)
step('Desenhando o ícone');
const { ico } = require('./icone');
const ICO = path.join(ROOT, 'icone.ico');
fs.writeFileSync(ICO, ico());

// 3) Prepara o "blob" com o programa e a página
step('Preparando o programa');
fs.writeFileSync(path.join(BUILD, 'sea-config.json'), JSON.stringify({
  main: path.join(BUILD, 'sea-main.js'), output: path.join(BUILD, 'sea-prep.blob'),
  disableExperimentalSEAWarning: true,
  assets: { 'sala-trader.html': path.join(ROOT, 'sala-trader.html') },
}, null, 2));
execFileSync(process.execPath, ['--experimental-sea-config', path.join(BUILD, 'sea-config.json')], { stdio: 'inherit' });

// 4) Copia o node.exe, coloca o ícone e injeta o programa
step('Montando o .exe');
fs.copyFileSync(process.execPath, EXE);
// ícone trocado com funções do próprio Windows (set-icon.ps1), sem ferramenta baixada
execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'set-icon.ps1'), '-Exe', EXE, '-Ico', ICO], { stdio: 'inherit' });
execFileSync(process.execPath, [path.join(ROOT, 'node_modules', 'postject', 'dist', 'cli.js'), EXE, 'NODE_SEA_BLOB', path.join(BUILD, 'sea-prep.blob'),
  '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2'], { stdio: 'inherit' });

// 5) Programa de janela (sem a janela preta do terminal)
step('Tirando a janela preta');
const b = fs.readFileSync(EXE), pe = b.readUInt32LE(0x3c);
if (b.toString('latin1', pe, pe + 4) !== 'PE\0\0') throw new Error('arquivo .exe inesperado');
b.writeUInt16LE(2, pe + 24 + 68);    // Subsystem = Windows GUI
fs.writeFileSync(EXE, b);

console.log(`\n✔ Pronto: ${EXE} (${(fs.statSync(EXE).size / 1e6).toFixed(0)} MB)`);
