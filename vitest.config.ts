import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  plugins: [react()],

  // إعدادات التطبيق
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@components": path.resolve(__dirname, "./src/components"),
      "@pages": path.resolve(__dirname, "./src/pages"),
      "@hooks": path.resolve(__dirname, "./src/hooks"),
      "@services": path.resolve(__dirname, "./src/services"),
      "@lib": path.resolve(__dirname, "./src/lib"),
      "@utils": path.resolve(__dirname, "./src/utils"),
      "@types": path.resolve(__dirname, "./src/types"),
      "@assets": path.resolve(__dirname, "./src/assets"),
    },
  },

  // إعدادات Vitest
  test: {
    // بيئة الاختبار
    environment: "jsdom",

    environmentOptions: {
      jsdom: {
        url: "http://localhost/",
      },
    },

    // الاختبارات العامة
    globals: true,

    // ملف تهيئة الاختبارات
    setupFiles: ["./src/test/setup.ts"],

    // ملفات الاختبار المعتمدة
    include: ["src/**/*.{test,spec}.{ts,tsx}"],

    // استثناء الملفات غير المطلوبة
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/.git/**",
      "**/e2e/**",
    ],

    // إدارة المحاكاة
    clearMocks: true,
    restoreMocks: true,

    // عزل الاختبارات
    isolate: true,

    // المهلة الزمنية
    testTimeout: 10_000,
    hookTimeout: 10_000,

    // التعامل مع الاختبارات
    passWithNoTests: false,

    // تقارير الاختبار
    reporters: ["default"],

    // إعدادات التنفيذ
    pool: "forks",

    // إعدادات التغطية
    coverage: {
      // Coverage is opt-in via `bun run test:coverage` so the default
      // `test:ci` gate stays fast. When enabled, thresholds guard the
      // already-tested core helpers without pretending UI/server code is
      // covered by unit tests alone (see docs/testing-strategy-ar.md).
      enabled: false,
      provider: "istanbul",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.d.ts",
        "src/**/*.test.{ts,tsx}",
        "src/**/*.spec.{ts,tsx}",
        "src/test/**",
        "src/**/*.stories.{ts,tsx}",
      ],
      reporter: ["text", "json", "html"],
      reportsDirectory: "./coverage",
      // Measured baseline on 2026-12-25: lines 6.97%, statements 6.69%,
      // functions 4.49%, branches 1.20%. Thresholds sit just below the
      // measured baseline so coverage can only move up. Raise them as
      // real tests land; never lower them to make a run green.
      thresholds: {
        lines: 6,
        functions: 4,
        branches: 1,
        statements: 6,
      },
    },
  },
});
