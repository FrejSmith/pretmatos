// Les règles métier de PrêtMatos, sans accès à la base :
// elles se testent avec de simples tests unitaires.

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Un emprunteur est obligatoire, et son nom ne dépasse pas 80 caractères.
export function validerEmprunteur(emprunteur) {
  const nom = typeof emprunteur === 'string' ? emprunteur.trim() : '';
  if (nom.length === 0 || nom.length > 80) {
    throw new HttpError(400, "Le nom de l'emprunteur est obligatoire (80 caractères max).");
  }
  return nom;
}

// L'identifiant d'un matériel ou d'un prêt est un entier positif.
export function validerId(valeur) {
  const id = Number(valeur);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'Identifiant invalide.');
  }
  return id;
}

// On ne prête qu'un matériel qui existe et qui n'est pas déjà prêté.
export function verifierDisponible(materiel) {
  if (!materiel) {
    throw new HttpError(404, 'Matériel introuvable.');
  }
  if (!materiel.disponible) {
    throw new HttpError(409, 'Ce matériel est déjà prêté.');
  }
}

// On ne rend qu'un prêt qui existe et qui n'a pas déjà été rendu.
export function verifierRetour(pret) {
  if (!pret) {
    throw new HttpError(404, 'Prêt introuvable.');
  }
  if (pret.rendu) {
    throw new HttpError(409, 'Ce prêt a déjà été rendu.');
  }
}
