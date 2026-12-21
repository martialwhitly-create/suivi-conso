// ============ RÉGLAGES ============

// Une facture est signalée si son prix par unité s'écarte de plus de 25 % de ton habitude
const SEUIL_ALERTE = 0.25;

// Nombre minimum d'autres factures nécessaires pour définir ton « habitude »
const MIN_FACTURES_REFERENCE = 2;


// ============ ÉLÉMENTS DE LA PAGE ============

const formulaireReleve = document.getElementById("form-releve");
const listeReleves = document.getElementById("liste-releves");
const zoneConsommation = document.getElementById("zone-consommation");
const formulaireFacture = document.getElementById("form-facture");
const listeFactures = document.getElementById("liste-factures");


// ============ DONNÉES ENREGISTRÉES ============

let releves = JSON.parse(localStorage.getItem("releves")) || [];
let factures = JSON.parse(localStorage.getItem("factures")) || [];


// ============ OUTILS COMMUNS ============

// Transforme "2026-12-10" en "10/12/2026"
function formaterDate(dateIso) {
  const morceaux = dateIso.split("-"); // donne ["2026", "12", "10"]
  return morceaux[2] + "/" + morceaux[1] + "/" + morceaux[0];
}

// Nombre de jours entre deux dates au format "AAAA-MM-JJ"
function joursEntre(dateDebut, dateFin) {
  const debut = new Date(dateDebut);
  const fin = new Date(dateFin);
  const millisecondesParJour = 1000 * 60 * 60 * 24;
  return Math.round((fin - debut) / millisecondesParJour);
}

// Écrit un nombre à la française, avec 2 décimales au maximum : 2.7742 devient "2,77"
function formaterNombre(nombre) {
  return nombre.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

// La médiane : la valeur du milieu quand on range les nombres du plus petit au plus grand
function mediane(nombres) {
  const tries = nombres.slice().sort(function (a, b) {
    return a - b;
  });
  const milieu = Math.floor(tries.length / 2);

  if (tries.length % 2 === 0) {
    // Nombre pair : on fait la moyenne des deux valeurs du milieu
    return (tries[milieu - 1] + tries[milieu]) / 2;
  }
  return tries[milieu];
}

// Crée un élément HTML avec une classe CSS et un texte.
// Cela évite de répéter trois lignes à chaque fois.
function creerElement(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) {
    element.className = classe;
  }
  if (texte !== undefined) {
    element.textContent = texte;
  }
  return element;
}

// Crée un bouton « Supprimer ». Au clic, il lance la fonction qu'on lui donne.
function creerBoutonSupprimer(action) {
  const bouton = creerElement("button", "bouton-supprimer", "Supprimer");
  bouton.type = "button";
  bouton.addEventListener("click", action);
  return bouton;
}


// ============ RELEVÉS DE COMPTEUR ============

function afficherReleves() {
  listeReleves.innerHTML = "";

  // Les relevés les plus récents en premier
  releves.sort(function (a, b) {
    return b.date.localeCompare(a.date);
  });

  if (releves.length === 0) {
    listeReleves.appendChild(creerElement("li", "vide", "Aucun relevé pour l'instant. Ajoute ton premier relevé ci-dessous."));
  }

  for (const releve of releves) {
    const nom = releve.type === "electricite" ? "Électricité" : "Eau";
    const unite = releve.type === "electricite" ? "kWh" : "m³";

    // La classe "electricite" ou "eau" colore le bord gauche de la ligne
    const ligne = creerElement("li", "ligne " + releve.type);

    const texte = creerElement("div", "ligne-texte");
    texte.appendChild(creerElement("span", "chiffres", releve.valeur.toLocaleString("fr-FR")));
    texte.appendChild(creerElement("span", "unite", " " + unite));
    texte.appendChild(creerElement("div", "detail", nom + ", relevé du " + formaterDate(releve.date)));

    ligne.appendChild(texte);
    ligne.appendChild(creerBoutonSupprimer(function () {
      supprimerReleve(releve.id);
    }));
    listeReleves.appendChild(ligne);
  }

  // La consommation dépend des relevés : on la met à jour en même temps
  afficherConsommation();
}

function supprimerReleve(id) {
  if (confirm("Supprimer ce relevé ?")) {
    // On garde tous les relevés SAUF celui qu'on veut supprimer
    releves = releves.filter(function (releve) {
      return releve.id !== id;
    });
    localStorage.setItem("releves", JSON.stringify(releves));
    afficherReleves();
  }
}

formulaireReleve.addEventListener("submit", function (evenement) {
  evenement.preventDefault();

  const nouveauReleve = {
    id: Date.now(),
    type: document.getElementById("type").value,
    date: document.getElementById("date").value,
    valeur: Number(document.getElementById("valeur").value)
  };

  releves.push(nouveauReleve);
  localStorage.setItem("releves", JSON.stringify(releves));

  afficherReleves();
  formulaireReleve.reset();
});


// ============ FACTURES ============

function afficherFactures() {
  listeFactures.innerHTML = "";

  // Les factures les plus récentes en premier
  factures.sort(function (a, b) {
    return b.date.localeCompare(a.date);
  });

  if (factures.length === 0) {
    listeFactures.appendChild(creerElement("li", "vide", "Aucune facture pour l'instant. Ajoute ta première facture ci-dessous."));
  }

  for (const facture of factures) {
    const nom = facture.type === "electricite" ? "Électricité" : "Eau";
    const unite = facture.type === "electricite" ? "kWh" : "m³";
    const estPayee = facture.statut === "payee";

    const ligne = creerElement("li", "ligne " + facture.type);
    const texte = creerElement("div", "ligne-texte");

    // Première ligne : le montant et le statut (payée ou à payer)
    texte.appendChild(creerElement("span", "montant", facture.montant.toLocaleString("fr-FR") + " FCFA"));
    texte.appendChild(creerElement("span", estPayee ? "badge badge-payee" : "badge badge-a-payer", estPayee ? "Payée" : "À payer"));

    // Deuxième ligne : le détail de la facture
    let detail = nom + ", facture du " + formaterDate(facture.date);

    // La quantité est facultative : on l'affiche seulement si elle existe
    if (facture.quantite !== null) {
      detail = detail + ", " + facture.quantite.toLocaleString("fr-FR") + " " + unite + " facturés";
    }
    texte.appendChild(creerElement("div", "detail", detail));

    ligne.appendChild(texte);
    ligne.appendChild(creerBoutonSupprimer(function () {
      supprimerFacture(facture.id);
    }));

    // Dernière ligne : le verdict de la vérification ("ok", "alerte" ou "info")
    const verdict = verifierFacture(facture);
    ligne.appendChild(creerElement("div", "message message-" + verdict.etat, verdict.message));

    listeFactures.appendChild(ligne);
  }
}

function supprimerFacture(id) {
  if (confirm("Supprimer cette facture ?")) {
    factures = factures.filter(function (facture) {
      return facture.id !== id;
    });
    localStorage.setItem("factures", JSON.stringify(factures));
    afficherFactures();
  }
}

formulaireFacture.addEventListener("submit", function (evenement) {
  evenement.preventDefault();

  const quantiteSaisie = document.getElementById("quantite").value;

  const nouvelleFacture = {
    id: Date.now(),
    type: document.getElementById("type-facture").value,
    date: document.getElementById("date-facture").value,
    montant: Number(document.getElementById("montant").value),
    quantite: quantiteSaisie === "" ? null : Number(quantiteSaisie),
    statut: document.getElementById("statut").value
  };

  factures.push(nouvelleFacture);
  localStorage.setItem("factures", JSON.stringify(factures));

  afficherFactures();
  formulaireFacture.reset();

  // Si la nouvelle facture paraît suspecte, on te prévient tout de suite
  const verdict = verifierFacture(nouvelleFacture);
  if (verdict.etat === "alerte") {
    alert("Facture enregistrée, mais attention.\n\n" + verdict.message);
  }
});


// ============ VÉRIFICATION DES FACTURES ============

// Compare le prix par unité (FCFA par kWh ou par m³) d'une facture à ton habitude.
// Renvoie un verdict : { etat: "ok" ou "alerte" ou "info", message: "..." }
function verifierFacture(facture) {
  const unite = facture.type === "electricite" ? "kWh" : "m³";

  // Sans quantité facturée, impossible de calculer un prix par unité
  if (facture.quantite === null || facture.quantite <= 0) {
    return {
      etat: "info",
      message: "Ajoute la quantité facturée (écrite sur ta facture) pour pouvoir vérifier ce montant."
    };
  }

  const prixUnitaire = facture.montant / facture.quantite;

  // Les prix par unité des AUTRES factures du même type (celles qui ont une quantité)
  const autresPrix = [];
  for (const autre of factures) {
    if (autre.id !== facture.id && autre.type === facture.type && autre.quantite !== null && autre.quantite > 0) {
      autresPrix.push(autre.montant / autre.quantite);
    }
  }

  if (autresPrix.length < MIN_FACTURES_REFERENCE) {
    return {
      etat: "info",
      message: "Pas encore assez de factures avec quantité pour comparer (il en faut au moins " + (MIN_FACTURES_REFERENCE + 1) + " du même type)."
    };
  }

  // Ton habitude = la médiane des prix par unité des autres factures
  const habitude = mediane(autresPrix);

  if (habitude === 0) {
    return { etat: "info", message: "Comparaison impossible : le prix habituel est à 0." };
  }

  const ecart = (prixUnitaire - habitude) / habitude; // 0.32 veut dire +32 %

  const prixTexte = formaterNombre(prixUnitaire) + " FCFA par " + unite;
  const habitudeTexte = formaterNombre(habitude) + " FCFA par " + unite;

  if (Math.abs(ecart) > SEUIL_ALERTE) {
    const signe = ecart > 0 ? "+" : "";
    const montantHabituel = Math.round(habitude * facture.quantite);
    return {
      etat: "alerte",
      message: "⚠ Prix inhabituel : " + prixTexte + ", soit " + signe + Math.round(ecart * 100) + " % par rapport à ton habitude (" + habitudeTexte + "). Au prix habituel, cette facture serait d'environ " + formaterNombre(montantHabituel) + " FCFA. À vérifier."
    };
  }

  return { etat: "ok", message: "✓ Prix habituel : " + prixTexte + " (ton habitude : " + habitudeTexte + ")." };
}


// ============ CONSOMMATION ============

// Calcule la consommation entre chaque relevé et le précédent, pour un type de compteur
function calculerConsommations(type) {
  // 1. On garde seulement les relevés de ce type, du plus ancien au plus récent
  const relevesDuType = releves
    .filter(function (releve) {
      return releve.type === type;
    })
    .sort(function (a, b) {
      return a.date.localeCompare(b.date);
    });

  const resultats = [];

  // 2. On compare chaque relevé avec celui d'avant (on commence à 1, pas à 0)
  for (let i = 1; i < relevesDuType.length; i++) {
    const avant = relevesDuType[i - 1];
    const apres = relevesDuType[i];

    resultats.push({
      debut: avant.date,
      fin: apres.date,
      jours: joursEntre(avant.date, apres.date),
      quantite: apres.valeur - avant.valeur
    });
  }

  return resultats;
}

function afficherConsommation() {
  zoneConsommation.innerHTML = "";

  const compteurs = [
    { code: "electricite", nom: "Électricité", unite: "kWh" },
    { code: "eau", nom: "Eau", unite: "m³" }
  ];

  for (const compteur of compteurs) {
    zoneConsommation.appendChild(creerElement("h3", "", compteur.nom));

    const consommations = calculerConsommations(compteur.code);

    if (consommations.length === 0) {
      zoneConsommation.appendChild(creerElement("p", "vide", "Ajoute au moins deux relevés de ce compteur pour voir ta consommation."));
      continue; // on passe directement au compteur suivant
    }

    // La plus grande consommation sert de référence pour la longueur des barres
    let maxi = 0;
    for (const c of consommations) {
      if (c.quantite > maxi) {
        maxi = c.quantite;
      }
    }

    const liste = creerElement("ul");

    for (const c of consommations) {
      const ligne = creerElement("li", "ligne " + compteur.code);
      const texte = creerElement("div", "ligne-texte");

      // La période concernée, par exemple : "Du 12/10/2026 au 12/11/2026 (31 jours)"
      let periode = "Du " + formaterDate(c.debut) + " au " + formaterDate(c.fin);
      if (c.jours > 0) {
        periode = periode + " (" + c.jours + (c.jours > 1 ? " jours" : " jour") + ")";
      }

      if (c.quantite < 0) {
        // Un compteur ne peut pas redescendre : il y a sûrement une erreur de saisie
        texte.appendChild(creerElement("div", "detail", periode));
        texte.appendChild(creerElement("div", "message message-alerte", "⚠ Valeur incohérente : un compteur ne peut pas baisser. Vérifie tes relevés."));
      } else {
        const resume = creerElement("div", "resume");
        resume.appendChild(creerElement("span", "resultat", formaterNombre(c.quantite) + " " + compteur.unite));

        if (c.jours > 0) {
          const parJour = c.quantite / c.jours;
          resume.appendChild(creerElement("span", "par-jour", ", soit " + formaterNombre(parJour) + " " + compteur.unite + " par jour"));
        }

        texte.appendChild(resume);
        texte.appendChild(creerElement("div", "detail", periode));

        // La barre du graphique : sa longueur est proportionnelle à la consommation
        const barre = creerElement("div", "barre " + compteur.code);
        barre.style.width = (maxi > 0 ? (c.quantite / maxi) * 100 : 0) + "%";
        texte.appendChild(barre);
      }

      ligne.appendChild(texte);
      liste.appendChild(ligne);
    }

    zoneConsommation.appendChild(liste);
  }
}


// ============ DÉMARRAGE ============
// On affiche tout ce qui est déjà enregistré quand la page s'ouvre

afficherReleves();
afficherFactures();

// ============ INSTALLATION SUR LE TÉLÉPHONE ============
// On enregistre le « service worker » (le fichier sw.js). C'est lui qui permet
// à l'application de s'ouvrir même sans internet.

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(function (erreur) {
    console.log("Le service worker n'a pas pu démarrer :", erreur);
  });
}