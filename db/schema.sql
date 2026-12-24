-- PrêtMatos : création des tables et jeu de données.
-- Exécuté automatiquement par l'image MySQL au premier démarrage d'un volume vide.

CREATE TABLE IF NOT EXISTS materiels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(100) NOT NULL,
  categorie VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS prets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  materiel_id INT NOT NULL,
  emprunteur VARCHAR(80) NOT NULL,
  date_pret DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  rendu TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_prets_materiel FOREIGN KEY (materiel_id) REFERENCES materiels (id)
);

INSERT INTO materiels (nom, categorie) VALUES
  ('Portable Dell Latitude n°1', 'ordinateur'),
  ('Portable Dell Latitude n°2', 'ordinateur'),
  ('Portable Lenovo ThinkPad n°1', 'ordinateur'),
  ('Câble HDMI 2 m', 'câble'),
  ('Adaptateur USB-C vers HDMI', 'câble'),
  ('Casque audio Jabra', 'audio');
