import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type UserConfig} from 'vite';

const publicFirebaseFields = new Set([
  'apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId',
  'appId', 'measurementId', 'databaseURL', 'firestoreDatabaseId', 'oAuthClientId',
]);

function readPublicFirebaseConfig(): Record<string, string> {
  let fields: [string, unknown][];
  try {
    const config = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8'));
    fields = Object.entries(config);
  } catch {
    throw new Error('Provide a valid firebase-applet-config.json containing Firebase web app settings.');
  }

  const publicConfig: Record<string, string> = {};
  for (const [key, value] of fields) {
    if (publicFirebaseFields.has(key) && typeof value === 'string') publicConfig[key] = value;
  }
  if (!publicConfig.apiKey || !publicConfig.projectId || !publicConfig.authDomain || !publicConfig.appId) {
    throw new Error('Firebase web app settings require apiKey, projectId, authDomain, and appId.');
  }
  return publicConfig;
}

export default defineConfig((): UserConfig => {
  return {
    publicDir: false,
    define: { __FIREBASE_CLIENT_CONFIG__: JSON.stringify(readPublicFirebaseConfig()) },
    build: { sourcemap: false },
    plugins: [
      react(),
      tailwindcss(),
      // Keep image URLs already saved in articles and browser settings working.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets/images');
          const distAssets = path.resolve(distDir, 'src/assets/images');
          if (!fs.existsSync(distDir) || !fs.existsSync(srcAssets)) {
            return;
          }

          fs.mkdirSync(distAssets, { recursive: true });
          for (const image of fs.readdirSync(srcAssets, { withFileTypes: true })) {
            if (image.isFile() && /\.(?:png|jpe?g|webp|avif|gif)$/i.test(image.name)) {
              fs.copyFileSync(path.join(srcAssets, image.name), path.join(distAssets, image.name));
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      cors: false,
      fs: {
        deny: [
          '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der,jks}', '.npmrc', '.yarnrc.yml', '**/.git/**',
          '**/firebase-applet-config.json', '**/firebase-blueprint.json', '**/server.{ts,js}',
          '**/public/**', '**/design/**', '**/backups/**', '**/secrets/**', '*.{bak,backup,orig,old,sql,zip,tgz,tar,gz}',
          '**/.impeccable/**', '**/logs/**', '*.log', '*.log.*', '**/server/**',
        ],
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
