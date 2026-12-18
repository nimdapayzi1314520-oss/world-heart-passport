import { defineConfig, mergeConfig } from "vite";
import base from "./vite.config";

// 试玩单文件构建：所有 JS/CSS 内联进一个 HTML（Babylon 懒加载块一并内联），
// 产物可直接放进静态托管/单文件打开。仅试玩打包用，不改正式构建口径。
export default mergeConfig(
  base,
  defineConfig({
    base: "./",
    build: {
      outDir: "dist/playtest-single",
      emptyOutDir: true,
      assetsInlineLimit: 100 * 1024 * 1024,
      cssCodeSplit: false,
      chunkSizeWarningLimit: 100000,
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  }),
);
