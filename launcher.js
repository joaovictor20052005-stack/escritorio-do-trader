// Iniciador do EscritorioDoTrader.exe
// 1) liga o servidor (preços e notícias) escondido  2) abre a janela do escritório no Chrome ou Edge
// 3) quando você fecha a janela, desliga tudo.
// Também é o instalador: aberto fora da pasta de instalação, ele pergunta se quer instalar
// (cria atalhos na Área de Trabalho e no Menu Iniciar e aparece em Configurações > Aplicativos).
// O "server" usado aqui é o server.js, colado junto pelo build-exe.js.
const { spawn, spawnSync } = require('child_process');
const net = require('net');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 37455;   // porta própria do .exe (as carteiras salvas ficam ligadas a ela)
const DATA = path.join(process.env.LOCALAPPDATA || os.homedir(), 'EscritorioDoTrader');
fs.mkdirSync(DATA, { recursive: true });

// Sem janela preta: tudo que seria escrito na tela vai para um arquivo de registro.
const LOG = path.join(DATA, 'registro.txt');
try { if (fs.statSync(LOG).size > 2e6) fs.unlinkSync(LOG); } catch (e) {}
const log = (...a) => { try { fs.appendFileSync(LOG, new Date().toLocaleString('pt-BR') + '  ' + a.join(' ') + '\n'); } catch (e) {} };
console.log = console.info = console.warn = console.error = log;
process.on('uncaughtException', e => log('ERRO:', e.stack || e));
process.on('unhandledRejection', e => log('ERRO:', (e && e.stack) || e));

// ---------------- instalação ----------------
const APP = 'EscritorioDoTrader', NOME = 'Escritório do Trader', VERSAO = '1.2.0';
const INSTALL_DIR = path.join(process.env.LOCALAPPDATA || os.homedir(), 'Programs', APP);   // por usuário: não precisa de administrador
const INSTALLED_EXE = path.join(INSTALL_DIR, APP + '.exe');
const ARGS = process.argv.filter(a => a.startsWith('--'));
const IS_EXE = (() => { try { return require('node:sea').isSea(); } catch (e) { return false; } })();
const sameFile = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

// Roda um comando do PowerShell escondido (os textos vão por variáveis de ambiente, sem problema com acentos/aspas)
function ps(script, env = {}) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { env: { ...process.env, ...env }, windowsHide: true, encoding: 'utf8' });
  if (r.status !== 0) log('PowerShell falhou:', r.stderr);
  return (r.stdout || '').trim();
}
// Caixa de mensagem do Windows. botoes: OK | YesNo | YesNoCancel. Devolve 'Yes', 'No', 'Cancel' ou 'OK'.
function caixa(msg, botoes = 'OK', icone = 'Information') {
  return ps(`Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.Form; $f.TopMost = $true;
    [System.Windows.Forms.MessageBox]::Show($f, $env:ET_MSG, $env:ET_TITULO, $env:ET_BOT, $env:ET_ICO).ToString()`,
    { ET_MSG: msg, ET_TITULO: NOME, ET_BOT: botoes, ET_ICO: icone }) || 'Cancel';
}
const portaEmUso = () => new Promise(ok => { const s = net.connect(PORT, '127.0.0.1');
  s.once('connect', () => { s.destroy(); ok(true); }); s.once('error', () => ok(false)); });

async function instalar(silencioso) {
  if (await portaEmUso() && fs.existsSync(INSTALLED_EXE)) {
    if (!silencioso) caixa('O Escritório do Trader está aberto. Feche a janela dele e abra o instalador de novo.', 'OK', 'Warning');
    return false;
  }
  fs.mkdirSync(INSTALL_DIR, { recursive: true });
  fs.copyFileSync(process.execPath, INSTALLED_EXE);
  try { fs.unlinkSync(INSTALLED_EXE + ':Zone.Identifier'); } catch (e) {}   // a cópia instalada não é mais "arquivo baixado"
  const tamanhoKB = Math.round(fs.statSync(INSTALLED_EXE).size / 1024);
  ps(`$s = New-Object -ComObject WScript.Shell
    foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
      $l = $s.CreateShortcut((Join-Path $d ($env:ET_NOME + '.lnk')))
      $l.TargetPath = $env:ET_EXE; $l.WorkingDirectory = $env:ET_DIR; $l.IconLocation = $env:ET_EXE + ',0'
      $l.Description = 'Escritório 2D de trading com dinheiro simulado'; $l.Save() }
    $k = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\' + $env:ET_APP
    New-Item -Path $k -Force | Out-Null
    Set-ItemProperty $k DisplayName $env:ET_NOME
    Set-ItemProperty $k DisplayVersion $env:ET_VER
    Set-ItemProperty $k Publisher $env:ET_NOME
    Set-ItemProperty $k DisplayIcon ($env:ET_EXE + ',0')
    Set-ItemProperty $k InstallLocation $env:ET_DIR
    Set-ItemProperty $k UninstallString ('"' + $env:ET_EXE + '" --desinstalar')
    New-ItemProperty $k NoModify -Value 1 -PropertyType DWord -Force | Out-Null
    New-ItemProperty $k NoRepair -Value 1 -PropertyType DWord -Force | Out-Null
    New-ItemProperty $k EstimatedSize -Value ([int]$env:ET_KB) -PropertyType DWord -Force | Out-Null`,
    { ET_NOME: NOME, ET_EXE: INSTALLED_EXE, ET_DIR: INSTALL_DIR, ET_APP: APP, ET_VER: VERSAO, ET_KB: String(tamanhoKB) });
  log('Instalado em', INSTALL_DIR);
  return true;
}

async function desinstalar(silencioso) {
  if (await portaEmUso()) {
    if (!silencioso) caixa('O Escritório do Trader está aberto. Feche a janela dele e tente desinstalar de novo.', 'OK', 'Warning');
    return;
  }
  if (!silencioso && caixa('Desinstalar o Escritório do Trader deste computador?', 'YesNo', 'Question') !== 'Yes') return;
  const apagarDados = !silencioso && caixa('Apagar também as carteiras salvas (dinheiro simulado e anotações da carteira real)?\n\nSe escolher Não, elas voltam se você instalar de novo.', 'YesNo', 'Question') === 'Yes';
  ps(`foreach ($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
      Remove-Item -LiteralPath (Join-Path $d ($env:ET_NOME + '.lnk')) -ErrorAction SilentlyContinue }
    Remove-Item -LiteralPath ('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\' + $env:ET_APP) -Recurse -ErrorAction SilentlyContinue`,
    { ET_NOME: NOME, ET_APP: APP });
  // o próprio .exe não pode se apagar enquanto roda: um comando espera ele fechar e apaga a pasta
  let cmd = `ping 127.0.0.1 -n 3 > nul & rmdir /s /q "${INSTALL_DIR}"`;
  if (apagarDados) cmd += ` & rmdir /s /q "${DATA}"`;
  spawn('cmd.exe', ['/d', '/s', '/c', `"${cmd}"`],
    { cwd: os.tmpdir(), detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref();
  if (!silencioso) caixa('Pronto, o Escritório do Trader foi desinstalado.' + (apagarDados ? '' : '\nAs carteiras salvas foram mantidas.'));
  log('Desinstalado.', apagarDados ? '(dados apagados)' : '(dados mantidos)');
}

function findBrowser() {
  const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const list = [];
  for (const base of pf) list.push(path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  for (const base of pf) list.push(path.join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
  return list.find(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } });
}

async function main() {
  if (IS_EXE && ARGS.includes('--desinstalar')) { await desinstalar(ARGS.includes('--silencioso')); process.exit(0); }
  // Aberto fora da pasta de instalação (ex.: o arquivo baixado): oferece instalar
  if (IS_EXE && !sameFile(process.execPath, INSTALLED_EXE) && !ARGS.includes('--sem-instalar')) {
    const silencioso = ARGS.includes('--instalar-silencioso');
    const jaTem = fs.existsSync(INSTALLED_EXE);
    const resp = silencioso ? 'Yes' : caixa(
      (jaTem ? 'O Escritório do Trader já está instalado neste computador.\nDeseja atualizar para esta versão (' + VERSAO + ')?'
             : 'Deseja instalar o Escritório do Trader neste computador?') +
      '\n\n• Cria um atalho na Área de Trabalho e no Menu Iniciar' +
      '\n• Não precisa de senha de administrador' +
      '\n• Para remover: Configurações > Aplicativos > Escritório do Trader' +
      '\n\nSim = instalar    Não = só abrir agora    Cancelar = sair', 'YesNoCancel', 'Question');
    if (resp === 'Cancel') process.exit(0);
    if (resp === 'Yes') {
      let ok = false;
      try { ok = await instalar(silencioso); }
      catch (e) { log('Falha ao instalar:', e.stack || e); if (!silencioso) caixa('Não consegui instalar: ' + e.message, 'OK', 'Error'); }
      if (!ok) process.exit(1);
      if (silencioso) process.exit(0);
      caixa(`Instalado! ✔\n\nO atalho "${NOME}" está na sua Área de Trabalho e no Menu Iniciar.\nAbrindo agora...`);
      spawn(INSTALLED_EXE, [], { cwd: INSTALL_DIR, detached: true, stdio: 'ignore' }).unref();
      process.exit(0);
    }
    // 'No': só abre agora, sem instalar
  }
  log('--- abrindo o Escritório do Trader ---');
  let own = true;
  try { await server.start(PORT); }
  catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    own = false;                       // já tem um aberto: só abre outra janela
    log('Servidor já estava ligado; abrindo só a janela.');
  }
  const url = `http://localhost:${PORT}`;
  const browser = findBrowser();
  if (!browser) {
    log('Chrome/Edge não encontrado; abrindo no navegador padrão.');
    spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    if (!own) process.exit(0);
    return;                            // sem janela própria para vigiar: o servidor fica ligado
  }
  log('Abrindo janela em', browser);
  const win = spawn(browser, [
    `--app=${url}`,
    '--start-maximized',
    `--user-data-dir=${path.join(DATA, 'navegador')}`,  // perfil só do escritório (não mexe no seu Chrome)
    '--no-first-run', '--no-default-browser-check', '--disable-features=Translate',
  ], { stdio: 'ignore' });
  win.on('error', e => { log('Falha ao abrir a janela:', e.message); process.exit(1); });
  win.on('exit', () => { log('Janela fechada. Desligando.'); process.exit(0); });
}
main().catch(e => { log('ERRO ao iniciar:', e.stack || e); process.exit(1); });
