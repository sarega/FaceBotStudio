import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const methods = new Set(["all", "get", "post", "put", "patch", "delete", "head", "options"]);
const normalize = value => value.replace(/\s+/g, " ").trim();

export function routeManifest(serverFile = "server.ts") {
  const parse = file => ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const routes = [];
  const registrationFunctions = new Map();
  for (const file of globSync("backend/routes/**/*.ts").sort()) {
    const source = parse(file);
    for (const declaration of source.statements) {
      if (ts.isFunctionDeclaration(declaration) && declaration.name && declaration.body &&
        declaration.name.text.startsWith("register")) {
        registrationFunctions.set(declaration.name.text, { node: declaration.body, source });
      }
    }
  }

  function visit(node, source) {
    if (ts.isCallExpression(node)) {
      const expression = node.expression;
      if (ts.isIdentifier(expression) && node.arguments[0]?.getText(source) === "app") {
        const registered = registrationFunctions.get(expression.text);
        if (registered) visit(registered.node, registered.source);
      }
      if (ts.isPropertyAccessExpression(expression) && expression.expression.getText(source) === "app" &&
        methods.has(expression.name.text) && node.arguments.length > 1) {
        const [path, ...handlers] = node.arguments;
        const middleware = handlers.slice(0, -1).map(handler => normalize(handler.getText(source)));
        routes.push([
          expression.name.text.toUpperCase(),
          ts.isStringLiteral(path) ? path.text : normalize(path.getText(source)),
          middleware.join(" → ") || "—",
        ].join("\t"));
      }
    }
    ts.forEachChild(node, child => visit(child, source));
  }
  const server = parse(serverFile);
  visit(server, server);
  return routes.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(routeManifest(process.argv[2]));
