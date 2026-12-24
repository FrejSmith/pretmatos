// L'application Express est séparée du serveur (server.js) :
// les tests lui passent un faux dépôt de données, sans base ni port ouvert.
import express from 'express';
import {
  HttpError,
  validerEmprunteur,
  validerId,
  verifierDisponible,
  verifierRetour,
} from './regles.js';

export function createApp({ repo, version = 'dev' }) {
  const app = express();
  app.use(express.json());

  // Route de santé : utilisée par Docker, par le pipeline et par les vérifications
  // après déploiement.
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'pretmatos', version });
  });

  app.get('/api/materiels', async (req, res) => {
    res.json(await repo.listMateriels());
  });

  app.post('/api/prets', async (req, res) => {
    const emprunteur = validerEmprunteur(req.body?.emprunteur);
    const materielId = validerId(req.body?.materielId);
    verifierDisponible(await repo.getMateriel(materielId));
    const pret = await repo.createPret(materielId, emprunteur);
    res.status(201).json(pret);
  });

  app.put('/api/prets/:id/retour', async (req, res) => {
    const id = validerId(req.params.id);
    verifierRetour(await repo.getPret(id));
    res.json(await repo.marquerRendu(id));
  });

  // Les erreurs métier deviennent des réponses HTTP ; les autres sont des 500.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Erreur interne.' });
  });

  return app;
}
