import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
// الدخول app.html والناتج dist/app.html (ملف واحد). أمر npm run build ينسخه فوق index.html.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  build: {
    rollupOptions: {
      input: 'app.html',
      // الأيقونات والـmanifest تفضل بأسمائها الثابتة (زي ما هي في جذر المستودع) بدل أسماء فيها هاش،
      // عشان الروابط في index.html ما تتكسرش بعد كل بناء.
      output: {
        assetFileNames: (info) => {
          const name = info.names?.[0] ?? info.name ?? '';
          return /\.(png|webmanifest)$/i.test(name) ? '[name][extname]' : 'assets/[name]-[hash][extname]';
        },
      },
    },
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 99999,
  },
});
