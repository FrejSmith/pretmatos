import { createApp } from './app.js';
import { createPool } from './db.js';
import { createRepo } from './repo.js';

const port = Number(process.env.PORT ?? 3000);
const version = process.env.APP_VERSION ?? 'dev';

const app = createApp({ repo: createRepo(createPool()), version });

app.listen(port, () => {
  console.log(`PrêtMatos API ${version} à l'écoute sur le port ${port}`);
});
