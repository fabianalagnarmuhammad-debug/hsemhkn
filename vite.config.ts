import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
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
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Grup vendor terpisah agar chunk awal kecil; library ekspor/QR/grafik
          // hanya dimuat saat workspace atau aksi yang membutuhkannya dibuka.
          manualChunks(id: string) {
            if (!id.includes('node_modules')) {
              return undefined;
            }
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
              return 'vendor-react';
            }
            if (/[\\/]node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor)[\\/]/.test(id)) {
              return 'vendor-charts';
            }
            if (/[\\/]node_modules[\\/]exceljs[\\/]/.test(id)) return 'vendor-exceljs';
            if (/[\\/]node_modules[\\/]xlsx[\\/]/.test(id)) return 'vendor-xlsx';
            if (/[\\/]node_modules[\\/](jspdf|canvg|dompurify)[\\/]/.test(id)) return 'vendor-pdf';
            if (/[\\/]node_modules[\\/]docx[\\/]/.test(id)) return 'vendor-docx';
            if (/[\\/]node_modules[\\/]html-to-image[\\/]/.test(id)) return 'vendor-image';
            if (/[\\/]node_modules[\\/](fflate|jszip)[\\/]/.test(id)) return 'vendor-zip';
            if (/[\\/]node_modules[\\/](jsqr|qrcode|jsbarcode)[\\/]/.test(id)) {
              return 'vendor-qr';
            }
            if (/[\\/]node_modules[\\/]lucide-react[\\/]/.test(id)) {
              return 'vendor-icons';
            }
            return 'vendor';
          },
        },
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
