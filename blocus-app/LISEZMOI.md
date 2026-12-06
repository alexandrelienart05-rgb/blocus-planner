# Blocus Planner — versions à télécharger

L'app elle-même se trouve dans le dossier **`../Blocus planner`** (index.html, style.css, app.js).
C'est là que tu la modifies. Ce dossier-ci sert uniquement à la **fabriquer** pour Windows et Android.
Chaque commande ci-dessous recopie d'abord la dernière version de « Blocus planner » dans `www/`.

Toutes les commandes se lancent dans ce dossier (`blocus-app`), avec Node.js installé.

## Windows (.exe)

| Commande | Effet |
|---|---|
| `npm start` | ouvre l'app dans une fenêtre, pour tester |
| `npm run dist` | fabrique l'installateur `dist/Blocus Planner Setup 1.0.0.exe` |

* Pour une nouvelle version : change `"version"` dans `package.json`, puis relance `npm run dist`.
* Le mode focus s'ouvre dans une petite fenêtre **toujours au-dessus** des autres.
* Tes données sont gardées dans l'app (séparément de celles du navigateur) : utilise ⚙️ → Exporter / Importer pour les transférer.
* Windows affiche « Éditeur inconnu » (SmartScreen) au premier lancement : *Informations complémentaires → Exécuter quand même*.
  Pour l'éviter, il faut signer l'app avec un certificat de signature de code (payant), ou passer par le Microsoft Store.

### Microsoft Store (facultatif)
1. Crée un compte développeur sur **Partner Center** (Microsoft).
2. Réserve le nom « Blocus Planner » : Partner Center te donne un *Package/Identity/Name*, un *Publisher* (CN=…) et un *Publisher display name*.
3. Dans `package.json` → `build`, ajoute :
   ```json
   "appx": { "identityName": "…", "publisher": "CN=…", "publisherDisplayName": "…", "applicationId": "BlocusPlanner" }
   ```
   et ajoute `"appx"` dans `win.target`.
4. `npm run dist` crée un `.appx` à envoyer dans Partner Center (le Store le signe pour toi : plus d'avertissement Windows).

## Android (Play Store)

Il faut installer **Android Studio** (il contient Java et le SDK Android).

1. `npm run android` → recopie l'app et ouvre le projet dans Android Studio.
2. Pour tester : branche ton téléphone (mode développeur + débogage USB) ou crée un émulateur, puis ▶ *Run*.
3. Pour le Play Store : *Build → Generate Signed App Bundle / APK → Android App Bundle*.
   * Crée une **clé de signature** (`.jks`) et **garde-la précieusement** avec son mot de passe : sans elle, tu ne pourras plus jamais mettre l'app à jour. Ne la mets jamais dans un dossier partagé ou sur GitHub.
4. Sur la **Google Play Console** (compte développeur, frais d'inscription uniques) : crée l'app, remplis la fiche (description, captures d'écran, icône 512×512 = `build/icon.png`, politique de confidentialité), puis envoie le fichier `.aab`.
   * Pour un nouveau compte personnel, Google demande un test fermé avec des testeurs pendant quelques jours avant la publication publique.
5. Pour une mise à jour : augmente `versionCode` et `versionName` dans `android/app/build.gradle`, puis refais l'étape 3.

Sur téléphone, le chrono du mode focus s'affiche dans le bandeau en haut de l'app (pas de fenêtre flottante),
et ⚙️ → Exporter ouvre le partage (Drive, mail…) ou copie la sauvegarde.

## iPhone (App Store)

Impossible depuis Windows : il faut un **Mac** avec Xcode et un compte Apple Developer (abonnement annuel).
Sur Mac : `npm install @capacitor/ios`, `npx cap add ios`, `npx cap open ios`, puis *Product → Archive* dans Xcode.
En attendant, la version web publiée (Netlify / GitHub Pages) peut s'ajouter à l'écran d'accueil de l'iPhone via Safari → Partager → « Sur l'écran d'accueil ».
