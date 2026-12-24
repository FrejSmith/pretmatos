// Connexion à MySQL : tous les paramètres viennent des variables d'environnement.
import mysql from 'mysql2/promise';

export function createPool() {
  return mysql.createPool({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    // MySQL 8.4 authentifie par défaut avec caching_sha2_password : sans TLS, mysql2 refuse de
    // récupérer la clé publique du serveur, sauf demande explicite. On l'active par variable
    // d'environnement, pour les connexions sur le réseau privé de Docker et de la CI.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
    waitForConnections: true,
    connectionLimit: 5,
  });
}
