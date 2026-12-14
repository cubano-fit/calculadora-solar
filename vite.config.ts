import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'absolute-og-urls',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          let siteBase = '';
          const ghRepo = process.env.GITHUB_REPOSITORY;
          if (ghRepo && ghRepo.includes('/')) {
            const [owner, repo] = ghRepo.split('/');
            siteBase =
              repo.toLowerCase() === `${owner.toLowerCase()}.github.io`
                ? `https://${owner}.github.io/`
                : `https://${owner}.github.io/${repo}/`;
          } else if (process.env.APP_URL && /^https?:\/\//.test(process.env.APP_URL)) {
            siteBase = `${process.env.APP_URL.replace(/\/+$/, '')}/`;
          }

          if (!siteBase) {
            return;
          }

          const indexHtmlPath = path.resolve(__dirname, 'dist', 'index.html');
          if (!fs.existsSync(indexHtmlPath)) {
            return;
          }

          const rawHtml = fs.readFileSync(indexHtmlPath, 'utf8');
          const updatedHtml = rawHtml
            .replace(
              /(property="og:url"\s+content=")\.\/"/g,
              `$1${siteBase}"`
            )
            .replace(
              /((?:property="og:image"|name="twitter:image")\s+content=")\.\//g,
              `$1${siteBase}`
            )
            .replace(
              /("image":\s*")\.\//g,
              `$1${siteBase}`
            );

          if (updatedHtml !== rawHtml) {
            fs.writeFileSync(indexHtmlPath, updatedHtml, 'utf8');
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
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
