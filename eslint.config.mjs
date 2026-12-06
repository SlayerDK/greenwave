import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const FRONTEND = "frontend/**";

const nextApp = [...nextVitals, ...nextTs]
  .filter((config) => Object.keys(config).some((key) => key !== "ignores"))
  .map((config) => ({
    ...config,
    files: config.files?.map((pattern) => `frontend/${pattern}`) ?? [FRONTEND],
  }));

const relativeImports = {
  group: [".*"],
  message: "Use '@/' path aliases instead of relative imports",
};

const eslintConfig = defineConfig([
  ...nextApp,
  {
    files: [FRONTEND],
    settings: { next: { rootDir: "frontend/" } },
  },
  globalIgnores([
    "frontend/.next/**",
    "frontend/out/**",
    "frontend/build/**",
    "frontend/next-env.d.ts",
    "database/src/generated/**",
    ".claude/**",
  ]),
  {
    files: ["**/*.ts", "**/*.tsx"],
    extends: [
      ...tseslint.configs.recommendedTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    rules: {
      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/consistent-type-definitions": "off",
      "@typescript-eslint/consistent-type-imports": [
        "warn",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["frontend/**/*.ts", "frontend/**/*.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [relativeImports] }],
    },
  },
  {
    files: ["frontend/src/components/ui/**"],
    rules: {
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unnecessary-type-assertion": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
    },
  },
  {
    files: ["frontend/**/*.ts", "frontend/**/*.tsx"],
    ignores: [
      "frontend/src/lib/**/queries.ts",
      "frontend/src/lib/**/mutations.ts",
      "frontend/src/lib/**/data-access.ts",
      "frontend/src/lib/**/actions.ts",
      "frontend/src/lib/**/serialization.ts",
      "frontend/src/lib/**/service.ts",
      "frontend/src/lib/**/*-service.ts",
      "frontend/src/lib/auth/auth.ts",
      "frontend/src/lib/config/prisma.ts",
      "frontend/src/app/**/_lib/**/queries.ts",
      "frontend/src/app/**/_lib/**/mutations.ts",
      "frontend/src/app/**/_lib/**/data-access.ts",
      "frontend/src/app/**/_lib/**/actions.ts",
      "frontend/src/app/**/_lib/**/serialization.ts",
      "frontend/scripts/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            relativeImports,
            {
              group: [
                "@/lib/*/queries",
                "@/lib/*/mutations",
                "@/lib/config/prisma",
                "@/app/**/_lib/**/queries",
                "@/app/**/_lib/**/mutations",
                "@greenwave/database",
              ],
              message:
                "Import from data-access or actions instead. Direct query/mutation/prisma imports are restricted.",
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
