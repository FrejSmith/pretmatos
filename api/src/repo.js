// Accès aux données MySQL. Couvert par les tests d'intégration.

const SELECT_MATERIEL = `
  SELECT m.id, m.nom, m.categorie, (p.id IS NULL) AS disponible
  FROM materiels m
  LEFT JOIN prets p ON p.materiel_id = m.id AND p.rendu = 0`;

function versMateriel(ligne) {
  return { ...ligne, disponible: Boolean(ligne.disponible) };
}

function versPret(ligne) {
  return {
    id: ligne.id,
    materielId: ligne.materiel_id,
    emprunteur: ligne.emprunteur,
    datePret: ligne.date_pret,
    rendu: Boolean(ligne.rendu),
  };
}

export function createRepo(pool) {
  return {
    async listMateriels() {
      const [lignes] = await pool.query(`${SELECT_MATERIEL} ORDER BY m.id`);
      return lignes.map(versMateriel);
    },

    async getMateriel(id) {
      const [lignes] = await pool.query(`${SELECT_MATERIEL} WHERE m.id = ?`, [id]);
      return lignes.length ? versMateriel(lignes[0]) : null;
    },

    async getPret(id) {
      const [lignes] = await pool.query('SELECT * FROM prets WHERE id = ?', [id]);
      return lignes.length ? versPret(lignes[0]) : null;
    },

    async createPret(materielId, emprunteur) {
      const [resultat] = await pool.query(
        'INSERT INTO prets (materiel_id, emprunteur) VALUES (?, ?)',
        [materielId, emprunteur],
      );
      return this.getPret(resultat.insertId);
    },

    async marquerRendu(id) {
      await pool.query('UPDATE prets SET rendu = 1 WHERE id = ?', [id]);
      return this.getPret(id);
    },
  };
}
