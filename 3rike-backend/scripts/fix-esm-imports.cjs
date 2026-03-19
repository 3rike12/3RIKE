/**
 * Post-build script: adds .js extensions to relative imports in dist/generated/
 * Prisma generates .ts files with extensionless imports (e.g. "./internal/class")
 * which break Node ESM resolution. This script fixes them after tsc compilation.
 */
const fs = require('fs');
const path = require('path');

function fixDir(dir) {
  for (const entry of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    if (fs.statSync(fullPath).isDirectory()) {
      fixDir(fullPath);
    } else if (fullPath.endsWith('.js')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      const updated = content.replace(
        /from\s+["'](\.\.?\/[^"']+?)(?<!\.js)["']/g,
        (match, importPath) => `from "${importPath}.js"`
      );
      if (updated !== content) {
        fs.writeFileSync(fullPath, updated);
      }
    }
  }
}

const generatedDir = path.resolve(__dirname, '../dist/generated');
if (fs.existsSync(generatedDir)) {
  fixDir(generatedDir);
  console.log('[fix-esm-imports] Fixed .js extensions in dist/generated/');
} else {
  console.warn('[fix-esm-imports] dist/generated/ not found, skipping');
}
