import parser from "@typescript-eslint/parser";
import typescript from "@typescript-eslint/eslint-plugin";
import hooks from "eslint-plugin-react-hooks";

export default [
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parser },
    plugins: { "react-hooks": hooks },
    rules: {
      "no-duplicate-case": "error",
      "no-unreachable": "error",
      "react-hooks/rules-of-hooks": "error",
    },
  },
  {
    files: ["src/lib/workspacePolling.ts", "backend/runtime/fetchWithTimeout.ts"],
    languageOptions: { parserOptions: { projectService: true } },
    plugins: { "@typescript-eslint": typescript },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
    },
  },
];
