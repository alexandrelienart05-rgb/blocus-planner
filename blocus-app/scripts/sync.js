// Copie la version web (dossier « Blocus planner ») dans www/, utilisé par l'app Windows et l'app Android.
// → Tu continues à modifier l'app dans « Blocus planner », puis tu relances npm run start / dist / android.
const fs = require('fs');
const path = require('path');

const src = path.resolve(__dirname, '..', '..', 'Blocus planner');
const dst = path.resolve(__dirname, '..', 'www');
const files = ['index.html', 'style.css', 'app.js', 'icon.png'];

fs.mkdirSync(dst, { recursive: true });
for (const f of files) {
  const from = path.join(src, f);
  if (!fs.existsSync(from)) { console.error(`Fichier introuvable : ${from}`); process.exit(1); }
  fs.copyFileSync(from, path.join(dst, f));
}
console.log(`✔ ${files.length} fichiers copiés de « ${src} » vers www/`);
