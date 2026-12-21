// Le « service worker » : un petit programme que le navigateur garde en arrière-plan.
// Il permet à l'application de s'ouvrir même sans internet.

const NOM_CACHE = "suivi-conso-v1";

// Les fichiers dont on garde une copie dès la première visite
const FICHIERS = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "manifest.webmanifest"
];

// 1. Installation : on garde une copie des fichiers de l'application
self.addEventListener("install", function (evenement) {
  evenement.waitUntil(
    caches.open(NOM_CACHE).then(function (cache) {
      return cache.addAll(FICHIERS);
    })
  );
  self.skipWaiting(); // la nouvelle version prend la main tout de suite
});

// 2. Activation : on supprime les copies des anciennes versions
self.addEventListener("activate", function (evenement) {
  evenement.waitUntil(
    caches.keys().then(function (noms) {
      return Promise.all(
        noms
          .filter(function (nom) {
            return nom !== NOM_CACHE;
          })
          .map(function (nom) {
            return caches.delete(nom);
          })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

// 3. À chaque demande de fichier : on répond tout de suite avec la copie gardée,
//    et on va chercher la version la plus récente sur internet pour la prochaine ouverture.
self.addEventListener("fetch", function (evenement) {
  const requete = evenement.request;

  // On ne s'occupe que des fichiers de notre application
  if (requete.method !== "GET" || new URL(requete.url).origin !== self.location.origin) {
    return;
  }

  evenement.respondWith(
    caches.open(NOM_CACHE).then(function (cache) {
      return cache.match(requete, { ignoreSearch: true }).then(function (copie) {

        // La version la plus récente, sur internet
        const versionReseau = fetch(requete.url, { cache: "no-cache" }).then(function (reponse) {
          if (!reponse.ok) {
            return reponse;
          }
          return cache.put(requete, reponse.clone()).then(function () {
            return reponse;
          });
        });

        // On laisse le navigateur finir cette mise à jour, même si on a déjà répondu
        evenement.waitUntil(versionReseau.catch(function () {}));

        // Avec une copie : réponse immédiate. Sans copie : on attend internet.
        return copie || versionReseau;
      });
    })
  );
});