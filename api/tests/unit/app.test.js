import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

// Un faux dépôt de données en mémoire : les routes sont testées sans base MySQL.
function fauxRepo() {
  const materiels = [
    { id: 1, nom: 'Portable Dell n°1', categorie: 'ordinateur' },
    { id: 2, nom: 'Câble HDMI', categorie: 'câble' },
  ];
  const prets = [];
  const disponible = (id) => !prets.some((p) => p.materielId === id && !p.rendu);
  return {
    async listMateriels() {
      return materiels.map((m) => ({ ...m, disponible: disponible(m.id) }));
    },
    async getMateriel(id) {
      const m = materiels.find((x) => x.id === id);
      return m ? { ...m, disponible: disponible(id) } : null;
    },
    async getPret(id) {
      return prets.find((p) => p.id === id) ?? null;
    },
    async createPret(materielId, emprunteur) {
      const pret = { id: prets.length + 1, materielId, emprunteur, rendu: false };
      prets.push(pret);
      return pret;
    },
    async marquerRendu(id) {
      const pret = prets.find((p) => p.id === id);
      pret.rendu = true;
      return pret;
    },
  };
}

let app;
beforeEach(() => {
  app = createApp({ repo: fauxRepo(), version: '9.9.9' });
});

describe('GET /api/health', () => {
  it('répond ok avec la version', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'pretmatos', version: '9.9.9' });
  });
});

describe('GET /api/materiels', () => {
  it('liste le matériel avec sa disponibilité', async () => {
    const res = await request(app).get('/api/materiels');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].disponible).toBe(true);
  });
});

describe('POST /api/prets', () => {
  it('prête un matériel disponible (201)', async () => {
    const res = await request(app).post('/api/prets').send({ materielId: 1, emprunteur: 'Inès' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ materielId: 1, emprunteur: 'Inès', rendu: false });
  });

  it('refuse un emprunteur vide (400)', async () => {
    const res = await request(app).post('/api/prets').send({ materielId: 1, emprunteur: ' ' });
    expect(res.status).toBe(400);
  });

  it('refuse un matériel déjà prêté (409)', async () => {
    await request(app).post('/api/prets').send({ materielId: 2, emprunteur: 'Inès' });
    const res = await request(app).post('/api/prets').send({ materielId: 2, emprunteur: 'Tom' });
    expect(res.status).toBe(409);
  });

  it('refuse un matériel inexistant (404)', async () => {
    const res = await request(app).post('/api/prets').send({ materielId: 99, emprunteur: 'Inès' });
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/prets/:id/retour', () => {
  it('enregistre le retour, et le matériel redevient disponible', async () => {
    await request(app).post('/api/prets').send({ materielId: 1, emprunteur: 'Inès' });
    const res = await request(app).put('/api/prets/1/retour');
    expect(res.status).toBe(200);
    expect(res.body.rendu).toBe(true);
    const liste = await request(app).get('/api/materiels');
    expect(liste.body[0].disponible).toBe(true);
  });

  it('refuse un prêt inexistant (404)', async () => {
    const res = await request(app).put('/api/prets/42/retour');
    expect(res.status).toBe(404);
  });
});
