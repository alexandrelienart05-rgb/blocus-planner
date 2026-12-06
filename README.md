<div align="center">

<img src="blocus-app/build/icon.png" width="96" alt="">

# Blocus Planner

**Organise ton blocus en 5 minutes : l'app répartit ton temps d'étude jusqu'à chaque examen.**

Gratuit · sans compte · aucune donnée envoyée : tout reste sur ton appareil.

### [👉 Essayer maintenant (dans le navigateur)](https://alexandrelienart05-rgb.github.io/blocus-planner/) · [💾 Télécharger pour Windows](https://github.com/alexandrelienart05-rgb/blocus-planner/releases/latest)

<sub>Envie de voir sans rien encoder ? Clique sur « charger un exemple » à la première étape.</sub>

<img src="docs/captures/pc-calendrier-semaine.jpg" alt="Semaine de blocus remplie automatiquement" width="100%">

</div>

## Ce que fait l'app

- 📚 **Tes matières et sous-matières** (ex : Chimie → Thermo, Cinétique), avec leur importance, leur difficulté et ce que tu maîtrises déjà
- 🗓️ **Ton blocus** : dates, examens avec heure de début et de fin, jours de repos
- ⏰ **Tes journées types** : sessions de travail, pauses, repas, sport… et « matin = matière 1, après-midi = matière 2 »
- 🤖 **Remplissage automatique du calendrier** : chaque matière reçoit du temps **en proportion de ce qu'elle demande**, les premiers examens d'abord, une matière différente par partie de journée, et la veille d'un examen réservée à cette matière
- 🎓 **Jours d'examen** : ta journée s'adapte toute seule autour de l'heure de l'examen (trajet, retour, repas déplacés)
- ✅ **To-do lists** par matière, avec le temps estimé pour chaque tâche
- 🎯 **Mode focus** : un chrono dans une petite fenêtre flottante, calé sur ton programme (rappel avant chaque session, enchaînement des sessions)
- ↪ **Reporter une session** pas faite, et recalculer le planning automatiquement
- 📊 **Récap du jour** avec barres de progression par matière, et **simulateur** du temps de travail nécessaire
- 📅 Vues **mois / semaine / jour**, et tes propres **événements** (rendez-vous, sport, anniversaire…)

## En images

| Ta journée | La répartition jusqu'aux examens |
|---|---|
| <img src="docs/captures/pc-aujourdhui.jpg" alt="Programme du jour et récap"> | <img src="docs/captures/pc-bilan.jpg" alt="Bilan de la répartition et calendrier du mois"> |
| **Le mode focus** | **L'importance de chaque matière** |
| <img src="docs/captures/pc-focus.jpg" alt="Mode focus"> | <img src="docs/captures/pc-importance.jpg" alt="Importance des matières"> |

**Sur téléphone**

<p>
<img src="docs/captures/tel-aujourdhui.jpg" width="24%" alt="">
<img src="docs/captures/tel-programme.jpg" width="24%" alt="">
<img src="docs/captures/tel-calendrier-jour.jpg" width="24%" alt="">
<img src="docs/captures/tel-focus.jpg" width="24%" alt="">
</p>

## Utiliser l'app

| Sur… | Comment |
|---|---|
| **Ordinateur** | [ouvre le site](https://alexandrelienart05-rgb.github.io/blocus-planner/) dans Chrome ou Edge, ou installe [l'app Windows](https://github.com/alexandrelienart05-rgb/blocus-planner/releases/latest) (au premier lancement : *Informations complémentaires → Exécuter quand même*) |
| **iPhone** | ouvre le site dans Safari → Partager → **Sur l'écran d'accueil** |
| **Android** | ouvre le site dans Chrome → ⋮ → **Ajouter à l'écran d'accueil** |

Tes données sont enregistrées uniquement dans ton navigateur ou dans l'app.
Pense à faire une sauvegarde de temps en temps : ⚙️ → **Exporter**.

## 💬 Ton avis

C'est un projet étudiant, fait pendant le blocus. Ce qui t'aide, ce qui manque, un bug :
[**donne ton avis ici**](https://github.com/alexandrelienart05-rgb/blocus-planner/issues/new?template=avis.yml) (ou via le bouton « 💬 Avis » dans l'app).

---

<details>
<summary>Pour les développeurs</summary>

| Dossier | Contenu |
|---|---|
| `Blocus planner/` | l'app (HTML, CSS, JavaScript, sans dépendance), publiée sur GitHub Pages |
| `blocus-app/` | l'emballage Windows (Electron) et Android (Capacitor) — voir [`blocus-app/LISEZMOI.md`](blocus-app/LISEZMOI.md) |
| `.github/workflows/pages.yml` | publication automatique du site à chaque envoi sur `main` |

Tester en local : ouvre `Blocus planner/index.html`, ou lance `python -m http.server` dans ce dossier.
</details>
