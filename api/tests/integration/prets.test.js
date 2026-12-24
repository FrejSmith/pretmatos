import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createRepo } from '../../src/repo.js';
import { poolDeTest, viderLesPrets } from './helpers.js';

let pool;
let app;

beforeAll(() => {
  pool = poolDeTest();
  app = createApp({ repo: createRepo(pool), version: 'test' });
});

beforeEach(async () => {
  await viderLesPrets(pool);
});

afterAll(async () => {
  await pool.end();
});

describe('Le matériel, avec MySQL', () => {
  it('liste le matériel du jeu de données, tout disponible', async () => {
    const res = await request(app).get('/api/materiels');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(5);
    expect(res.body.every((m) => m.disponible)).toBe(true);
  });
});

describe('Les prêts, avec MySQL', () => {
  it('enregistre un prêt et rend le matériel indisponible', async () => {
    const res = await request(app).post('/api/prets').send({ materielId: 1, emprunteur: 'Inès' });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeGreaterThan(0);
    const liste = await request(app).get('/api/materiels');
    expect(liste.body.find((m) => m.id === 1).disponible).toBe(false);
  });

  it('refuse de prêter un matériel déjà prêté (409)', async () => {
    await request(app).post('/api/prets').send({ materielId: 2, emprunteur: 'Inès' });
    const res = await request(app).post('/api/prets').send({ materielId: 2, emprunteur: 'Tom' });
    expect(res.status).toBe(409);
  });

  it('enregistre le retour : le matériel redevient disponible', async () => {
    const pret = await request(app).post('/api/prets').send({ materielId: 3, emprunteur: 'Inès' });
    const res = await request(app).put(`/api/prets/${pret.body.id}/retour`);
    expect(res.status).toBe(200);
    expect(res.body.rendu).toBe(true);
    const liste = await request(app).get('/api/materiels');
    expect(liste.body.find((m) => m.id === 3).disponible).toBe(true);
  });

  it('refuse de rendre deux fois le même prêt (409)', async () => {
    const pret = await request(app).post('/api/prets').send({ materielId: 4, emprunteur: 'Inès' });
    const premier = await request(app).put(`/api/prets/${pret.body.id}/retour`);
    expect(premier.status).toBe(200);
    const second = await request(app).put(`/api/prets/${pret.body.id}/retour`);
    expect(second.status).toBe(409);
  });
});
