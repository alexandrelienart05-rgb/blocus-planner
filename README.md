# 📘 Blocus Planner

Une app pour organiser son blocus : matières et sous-matières, importance, types de journées,
examens, calendrier, to-do lists, mode focus avec chrono flottant, récap du jour et simulateur
du temps de travail nécessaire.

## Utiliser l'app

- **Dans le navigateur** : la version en ligne (GitHub Pages) — voir le lien « Website » à droite de ce dépôt.
- **Sur Windows** : télécharge `Blocus Planner Setup x.y.z.exe` dans les **Releases** de ce dépôt.
  Au premier lancement, Windows peut afficher « Éditeur inconnu » : *Informations complémentaires → Exécuter quand même*.
- **Sur iPhone / Android** : ouvre la version en ligne, puis « Ajouter à l'écran d'accueil ».

Toutes les données restent sur ton appareil (stockage local). Pense à faire une sauvegarde
de temps en temps : ⚙️ → Exporter.

## Organisation du code

| Dossier | Contenu |
|---|---|
| `Blocus planner/` | l'app elle-même (HTML, CSS, JavaScript, sans dépendance) — c'est ce dossier qui est publié sur GitHub Pages |
| `blocus-app/` | l'emballage en application Windows (Electron) et Android (Capacitor) — voir [`blocus-app/LISEZMOI.md`](blocus-app/LISEZMOI.md) |
| `.github/workflows/pages.yml` | publication automatique du site à chaque envoi sur `main` |

Pour tester l'app web en local : ouvre `Blocus planner/index.html` dans un navigateur,
ou lance `python -m http.server` dans ce dossier.
