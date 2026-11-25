import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// Money is computed only by the backend engine. Screens and components format integers they
// receive; they never do arithmetic on them (dapur-app Requirement 2).
const noRawMoney = {
  selector: "MemberExpression[property.name='_v']",
  message: "Read money values only through src/lib/format.ts.",
};
const noMoneyMath = [
  {
    selector: "MemberExpression[object.name='Math']",
    message: "No Math.* in screens or components: numbers come from the engine.",
  },
  { selector: "CallExpression[callee.name='parseFloat']", message: "No floats in the app." },
  {
    selector: "CallExpression[callee.property.name='toFixed']",
    message: "Format numbers with src/lib/format.ts.",
  },
];
const noRawIntImport = {
  patterns: [
    {
      group: ["**/lib/money"],
      importNames: ["rawInt"],
      message: "Only src/lib may unwrap money values.",
    },
  ],
};

export default tseslint.config(
  { ignores: ["dist", "node_modules", "public", "coverage", "playwright-report", "test-results"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-syntax": ["error", noRawMoney],
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}", "src/microapps/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": ["error", noRawMoney, ...noMoneyMath],
      "no-restricted-imports": ["error", noRawIntImport],
    },
  },
  {
    files: ["src/lib/money.ts", "src/lib/format.ts"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    files: ["*.config.{js,ts}"],
    languageOptions: { globals: globals.node },
  },
);
