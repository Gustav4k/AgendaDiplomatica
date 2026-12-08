// Copia o app para www/, sincroniza com o projeto Android e gera AgendaDiplomatica.apk.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const { version } = require('./package.json');
const sdk = path.join(require('os').homedir(), 'Android');
process.env.JAVA_HOME ||= path.join(sdk, 'jdk-21.0.13.1+2');
process.env.ANDROID_HOME ||= path.join(sdk, 'sdk');

fs.mkdirSync('www', { recursive: true });
for (const f of ['index.html', 'estilo.css', 'core.js', 'eventos.js', 'app.js']) fs.copyFileSync(f, 'www/' + f);
fs.cpSync('fonts', 'www/fonts', { recursive: true });
execSync('npx cap sync android', { stdio: 'inherit' });

// versão do Android acompanha a do package.json, para a atualização instalar por cima
const gradle = 'android/app/build.gradle';
const codigo = version.split('.').reduce((t, n) => t * 100 + Number(n), 0);
fs.writeFileSync(gradle, fs.readFileSync(gradle, 'utf8').replace(/versionCode \d+/, 'versionCode ' + codigo).replace(/versionName "[^"]*"/, `versionName "${version}"`));

execSync(`"${path.resolve('android', 'gradlew.bat')}" assembleDebug`, { cwd: 'android', stdio: 'inherit' });
fs.copyFileSync('android/app/build/outputs/apk/debug/app-debug.apk', 'AgendaDiplomatica.apk');
console.log('Pronto: AgendaDiplomatica.apk');
