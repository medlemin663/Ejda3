import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // --------------------------------------------------
  // 1. Global ignores
  // --------------------------------------------------
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "build/**",
      "coverage/**",
      ".output/**",
      ".vinxi/**",
      ".vercel/**",
      ".netlify/**",
      ".oj-cache/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },

  // --------------------------------------------------
  // 2. JavaScript and TypeScript recommended rules
  // --------------------------------------------------
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
    ],
    files: ["**/*.{js,jsx,ts,tsx}"],

    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
      },
    },

    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },

    rules: {
      // ----------------------------------------------
      // React Hooks
      // ----------------------------------------------
      ...reactHooks.configs.recommended.rules,

      // ----------------------------------------------
      // React Fast Refresh
      // ----------------------------------------------
      "react-refresh/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
        },
      ],

      // ----------------------------------------------
      // TypeScript
      // ----------------------------------------------
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],

      "@typescript-eslint/no-explicit-any": "warn",

      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          prefer: "type-imports",
          fixStyle: "inline-type-imports",
        },
      ],

      "@typescript-eslint/no-non-null-assertion": "warn",

      // ----------------------------------------------
      // JavaScript quality
      // ----------------------------------------------
      "no-console": [
        "warn",
        {
          allow: ["warn", "error"],
        },
      ],

      "no-debugger": "error",

      "no-alert": "warn",

      "no-duplicate-imports": "error",

      "no-unreachable": "error",

      "no-constant-condition": "error",

      "eqeqeq": [
        "error",
        "always",
      ],

      // ----------------------------------------------
      // TanStack Start architecture
      // ----------------------------------------------
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js server-only package. Use *.server.ts modules or @tanstack/react-start/server-only.",
            },
          ],
        },
      ],
    },
  },

  // --------------------------------------------------
  // 3. React component-specific rules
  // --------------------------------------------------
  {
    files: ["**/*.{jsx,tsx}"],

    rules: {
      "react-refresh/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
        },
      ],
    },
  },

  // --------------------------------------------------
  // 4. Node.js configuration files
  // --------------------------------------------------
  {
    files: [
      "*.config.{js,mjs,cjs,ts}",
      "**/*.config.{js,mjs,cjs,ts}",
      "scripts/**/*.{js,mjs,cjs,ts}",
    ],

    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },

  // --------------------------------------------------
  // 5. Prettier integration (must remain last)
  // --------------------------------------------------
  eslintPluginPrettier,
);