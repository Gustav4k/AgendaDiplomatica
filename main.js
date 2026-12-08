const { app, BrowserWindow, shell, session, Menu } = require('electron');
const path = require('path');

app.commandLine.appendSwitch('lang', 'pt-BR');
const FEEDS = ['https://agenciagov.ebc.com.br/*', 'https://agenciabrasil.ebc.com.br/*', 'https://www.elysee.fr/*', 'https://github.com/Gustav4k/AgendaDiplomatica/releases.atom'];

app.setAppUserModelId('io.github.agendadiplomatica'); // sem isso o Windows não mostra a notificação

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // os feeds oficiais não mandam cabeçalho CORS e a página do app é local: libera só esses endereços
  session.defaultSession.webRequest.onHeadersReceived({ urls: FEEDS }, (d, cb) => {
    const cab = Object.fromEntries(Object.entries(d.responseHeaders).filter(([k]) => k.toLowerCase() !== 'access-control-allow-origin'));
    cb({ responseHeaders: { ...cab, 'Access-Control-Allow-Origin': ['*'] } });
  });
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'clipboard-sanitized-write' || perm === 'notifications'));
  const win = new BrowserWindow({
    width: 1100, height: 760, minWidth: 360, minHeight: 520, title: 'Agenda Diplomática',
    icon: path.join(__dirname, 'icon.png'), backgroundColor: '#0e1218', autoHideMenuBar: true, show: false,
    webPreferences: { backgroundThrottling: false },
  });
  const fora = url => { if (/^https:\/\//.test(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { fora(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { e.preventDefault(); fora(url); });
  win.once('ready-to-show', () => win.show());
  win.loadFile('index.html');
});
app.on('window-all-closed', () => app.quit());
