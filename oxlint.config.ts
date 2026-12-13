import { defineConfig } from "oxlint";

export default defineConfig({
  ignorePatterns: [
    "node_modules",
    "dist",
    ".alchemy",
    "tools/oxlint/anti-slop",
    // Copia de @canvas-ui/cloth-react (canvas-ui): código de terceros con useState/useEffect y
    // refs locales de React. No se edita desde aquí; ver canvasui/LEEME.md.
    "packages/ui/src/components/canvasui",
    ".agents",
    ".claude",
    ".codex",
    ".opencode",
  ],
  plugins: ["react", "react-hooks", "typescript", "oxc", "import"],
  jsPlugins: [
    { name: "anti-slop", specifier: "./tools/oxlint/anti-slop/index.ts" },
    { name: "anti-slop-effect", specifier: "./tools/oxlint/anti-slop/effect/index.ts" },
  ],
  // Mirrors the rule set used by dmmulroy/overseer, with `no-record-type`
  // replaced by its current successor and the Effect-specific group enabled.
  rules: {
    "anti-slop/no-chained-type-assertions": "error",
    "anti-slop/no-conditional-empty-object-spread": "error",
    "anti-slop/no-known-value-widening": "error",
    "anti-slop/no-object-parameters": "error",
    "anti-slop/no-runtime-typeof": "error",
    "anti-slop/no-shape-in-symbol-names": "error",
    "anti-slop/no-unknown-parameters": "error",
    "anti-slop/no-unknown-type-aliases": "error",
    "anti-slop/no-unsafe-dictionary-type": "error",
    "anti-slop/no-widen-then-assert": "error",
    "anti-slop-effect/no-manual-effect-error-tag": "error",
    "anti-slop-effect/no-manual-tag-comparison": "error",
    "anti-slop-effect/no-manual-tagged-construction": "error",
    "anti-slop-effect/no-service-constructor-imports": "error",
    "anti-slop-effect/prefer-effect-match": "error",
    "import/no-cycle": "error",
    "no-restricted-imports": [
      "error",
      {
        paths: [
          {
            name: "react",
            importNames: ["useEffect", "useLayoutEffect", "useState"],
            message:
              "Do not use React state or effect hooks. Use Effect Atom for async/domain state and XState for UI flows.",
          },
        ],
      },
    ],
    "react/jsx-key": "error",
    "react/jsx-no-duplicate-props": "error",
    "react-hooks/exhaustive-deps": "error",
    "react-hooks/rules-of-hooks": "error",
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/no-explicit-any": "error",
    "typescript/no-non-null-assertion": "error",
    "typescript/no-unnecessary-type-assertion": "error",
    "typescript/no-unsafe-type-assertion": "error",
  },
});
