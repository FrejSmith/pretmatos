import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Les tests d'intégration partagent une même base : on les exécute un fichier à la fois.
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.js'],
      // Le serveur et l'accès à MySQL sont couverts par les tests d'intégration.
      exclude: ['src/server.js', 'src/db.js', 'src/repo.js'],
      // Seuil de couverture : `npm run coverage` échoue si moins de 70 % des lignes sont couvertes.
      thresholds: {
        lines: 70,
      },
    },
  },
});
