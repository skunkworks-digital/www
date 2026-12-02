import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('Vite entry point is present', () => {
  assert.match(read('index.html'), /src="\/src\/main\.tsx"/);
  assert.match(read('src/main.tsx'), /createRoot/);
});
test('existing public routes are retained', () => {
  const app = read('src/App.tsx');
  for (const route of ['/', '/case-studies', '/process', '/go-to-market']) assert.ok(app.includes(`path="${route}"`), route);
});
test('manifest and lockfile root dependency declarations agree', () => {
  const manifest = JSON.parse(read('package.json'));
  const root = JSON.parse(read('package-lock.json')).packages[''];
  for (const key of ['dependencies', 'devDependencies']) assert.deepEqual(root[key], manifest[key]);
});
