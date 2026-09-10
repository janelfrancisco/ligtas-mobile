// Scoped, syntax-aware migration of UI copy only. Never rewrite record values or map files.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const excluded = /(?:components[\\/]map[\\/]|[\\/]map\.tsx$|emergency[\\/]evacuation\.tsx$|RoadReportForm\.tsx$)/;
const roots = ['app', 'src/screens', 'src/components'];
const props = new Set(['title', 'label', 'placeholder', 'accessibilityLabel', 'description', 'message', 'emptyText', 'subtitle', 'hint', 'buttonLabel']);
const files = roots.flatMap(dir => fs.readdirSync(path.join(root, dir), { recursive: true })
  .filter(file => file.endsWith('.tsx')).map(file => path.join(root, dir, file))).filter(file => !excluded.test(file));
const output = new Set();
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  function walk(node) {
    if (ts.isJsxText(node) && node.text.trim()) output.add(node.text.replace(/\s+/g, ' ').trim());
    if (ts.isJsxAttribute(node) && props.has(node.name.getText(ast)) && node.initializer && ts.isStringLiteral(node.initializer)) output.add(node.initializer.text);
    if (ts.isStringLiteral(node) && node.parent && (ts.isJsxExpression(node.parent) || ts.isConditionalExpression(node.parent))) output.add(node.text);
    if (ts.isCallExpression(node) && node.expression.getText(ast) === 'Alert.alert') {
      for (const arg of node.arguments.slice(0, 2)) if (ts.isStringLiteral(arg)) output.add(arg.text);
    }
    ts.forEachChild(node, walk);
  }
  walk(ast);
}
process.stdout.write(JSON.stringify([...output].sort(), null, 2));
