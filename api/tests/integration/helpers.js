// Connexion à la base de test. Les paramètres viennent des variables
// d'environnement DB_HOST, DB_PORT, DB_USER, DB_PASSWORD et DB_NAME.
// La base doit avoir été initialisée avec db/schema.sql.
import { createPool } from '../../src/db.js';

export function poolDeTest() {
  if (!process.env.DB_PASSWORD || !process.env.DB_USER || !process.env.DB_NAME) {
    throw new Error('Tests d\'intégration : définissez DB_USER, DB_PASSWORD et DB_NAME (voir README).');
  }
  return createPool();
}

// Repartir d'une base sans prêts avant chaque test.
export async function viderLesPrets(pool) {
  await pool.query('DELETE FROM prets');
}
