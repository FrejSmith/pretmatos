import { describe, expect, it } from 'vitest';
import {
  HttpError,
  validerEmprunteur,
  validerId,
  verifierDisponible,
  verifierRetour,
} from '../../src/regles.js';

describe('validerEmprunteur', () => {
  it('renvoie le nom sans les espaces autour', () => {
    expect(validerEmprunteur('  Inès ')).toBe('Inès');
  });

  it('refuse un nom vide (400)', () => {
    expect(() => validerEmprunteur('   ')).toThrow(HttpError);
    try {
      validerEmprunteur('');
    } catch (err) {
      expect(err.status).toBe(400);
    }
  });

  it('refuse un nom absent', () => {
    expect(() => validerEmprunteur(undefined)).toThrow(HttpError);
  });

  it('refuse un nom de plus de 80 caractères', () => {
    expect(() => validerEmprunteur('a'.repeat(81))).toThrow(HttpError);
  });
});

describe('validerId', () => {
  it('accepte un entier positif, même en texte', () => {
    expect(validerId('12')).toBe(12);
  });

  it('refuse zéro, un négatif ou un texte', () => {
    expect(() => validerId(0)).toThrow(HttpError);
    expect(() => validerId(-3)).toThrow(HttpError);
    expect(() => validerId('abc')).toThrow(HttpError);
  });
});

describe('verifierDisponible', () => {
  it('laisse passer un matériel disponible', () => {
    expect(() => verifierDisponible({ id: 1, disponible: true })).not.toThrow();
  });

  it('refuse un matériel déjà prêté (409)', () => {
    try {
      verifierDisponible({ id: 1, disponible: false });
      expect.unreachable();
    } catch (err) {
      expect(err.status).toBe(409);
    }
  });

  it('refuse un matériel inexistant (404)', () => {
    try {
      verifierDisponible(null);
      expect.unreachable();
    } catch (err) {
      expect(err.status).toBe(404);
    }
  });
});

describe('verifierRetour', () => {
  it('laisse passer un prêt en cours', () => {
    expect(() => verifierRetour({ id: 1, rendu: false })).not.toThrow();
  });

  it('refuse un prêt déjà rendu (409)', () => {
    try {
      verifierRetour({ id: 1, rendu: true });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(HttpError);
      expect(err.status).toBe(409);
    }
  });

  it('refuse un prêt inexistant (404)', () => {
    try {
      verifierRetour(null);
      expect.unreachable();
    } catch (err) {
      expect(err.status).toBe(404);
    }
  });
});
