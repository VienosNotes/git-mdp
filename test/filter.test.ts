// テストファイルの除外と、Markdown とソースを一緒に表示するページ（--both）を確認する
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadAssets } from '../src/assets.js';
import { buildDocuments, type FileChange } from '../src/changes.js';
import { isTestFile } from '../src/paths.js';
import { renderPage } from '../src/render.js';

const src = (dir: string, f: string) => readFileSync(join('fixtures-source', dir, f), 'utf8');
const cs = (path: string): FileChange => ({ status: 'M', oldPath: path, newPath: path, oldText: src('cs', 'before.cs'), patch: src('cs', 'diff.patch') });
const md: FileChange = { status: 'M', oldPath: 'doc.md', newPath: 'doc.md', oldText: '# 見出し\n\n本文\n', patch: '@@ -3 +3 @@\n-本文\n+本文の変更\n' };
const page = (files: FileChange[], kind?: 'markdown' | 'source' | 'both') => renderPage(buildDocuments(files), loadAssets(), { kind });
const article = (html: string, path: string) => new RegExp(`<article [^>]*>\\n<header class="file-header">[^\\n]*<h2>[^<]*${path.replace(/\./g, '\\.')}</h2>`).exec(html)?.[0] ?? '';
const item = (html: string, path: string) => new RegExp(`<li [^>]*><a href="#file-\\d+">[^<]*${path.replace(/\./g, '\\.')}</a>`).exec(html)?.[0] ?? '';

test('ファイル名が Test.cs・Tests.cs で終わるファイルをテストファイルとする', () => {
  for (const path of ['FooTest.cs', 'FooTests.cs', 'src/App.Tests/OrderServiceTests.cs', 'Tests.cs']) assert.ok(isTestFile(path), path);
  for (const path of ['Foo.cs', 'Testing.cs', 'Latest.cs', 'FooTests.cshtml', 'FooTests.csx', 'Tests/Helper.cs', 'FooTests.md']) assert.ok(!isTestFile(path), path);
});

test('テストファイルは既定で隠し、除外のチェックボックスと件数を表示する', () => {
  const html = page([cs('OrderService.cs'), cs('OrderServiceTests.cs'), cs('tests/HelperTest.cs')], 'source');
  assert.match(html, /<input type="checkbox" id="test-toggle" checked> テストを除外/);
  assert.match(html, /<span id="summary">1 ファイル \/ 2 hunks（テスト 2 件を除外）<\/span>/);
  assert.doesNotMatch(article(html, 'OrderService.cs'), /data-test|hidden/);
  for (const path of ['OrderServiceTests.cs', 'tests/HelperTest.cs']) {
    assert.match(article(html, path), /data-test hidden>/, path);
    assert.match(item(html, path), /data-test hidden>/, path);
  }
  assert.match(html, /<p id="no-files" hidden>/);
});

test('テストファイルがなければチェックボックスを出さない。すべてテストなら、その旨を表示する', () => {
  const none = page([cs('OrderService.cs')], 'source');
  assert.doesNotMatch(none, /<input type="checkbox" id="test-toggle"/);
  assert.match(none, /<span id="summary">1 ファイル \/ 2 hunks<\/span>/);
  const only = page([cs('ATests.cs')], 'source');
  assert.match(only, /<span id="summary">0 ファイル \/ 0 hunks（テスト 1 件を除外）<\/span>/);
  assert.match(only, /<p id="no-files">表示するファイルがありません。<\/p>/);
});

test('--both では、ファイルごとに Markdown とソースの本文を生成し、種類のタブを出す', () => {
  const rename: FileChange = { status: 'R', oldPath: 'notes.txt', newPath: 'notes.md', oldText: 'a\n', patch: '@@ -1 +1 @@\n-a\n+b\n' };
  const html = page([md, cs('OrderService.cs'), rename], 'both');
  assert.match(html, /<button type="button" data-kind="all" aria-pressed="true">すべて<\/button><button type="button" data-kind="markdown" aria-pressed="false">ドキュメント<\/button><button type="button" data-kind="source" aria-pressed="false">ソース<\/button>/);
  assert.match(html, /<input type="checkbox" id="split-toggle" checked>/);
  assert.match(article(html, 'doc.md'), /data-kind="markdown">/);
  assert.match(article(html, 'notes.md'), /data-kind="markdown">/);
  assert.match(article(html, 'OrderService.cs'), /data-kind="source">/);
  assert.match(item(html, 'OrderService.cs'), /data-kind="source">/);
  // Markdown は 4 通り、ソースは変更行の分割によらない 2 通りの本文
  const docs = (path: string) => {
    const start = html.indexOf(article(html, path));
    const body = html.slice(start, html.indexOf('</article>', start));
    return [...body.matchAll(/<section class="doc"[^>]*>/g)].map((m) => m[0]);
  };
  assert.equal(docs('doc.md').length, 4);
  assert.deepEqual(docs('OrderService.cs'), ['<section class="doc" data-mode="merged">', '<section class="doc" data-mode="new" hidden>']);
  assert.match(html, /<table class="source">/);
  assert.match(html, /<div class="markdown-body">\n<h1/);
});

test('ソースだけ・Markdown だけのページには、種類のタブを出さない', () => {
  assert.doesNotMatch(page([cs('A.cs')], 'source'), /<span class="kind-tabs"| data-kind="/);
  assert.doesNotMatch(page([md]), /<span class="kind-tabs"| data-kind="|<input type="checkbox" id="test-toggle"/);
  // --both でもソースしかなければ「変更行を独立して表示」は出さない
  assert.doesNotMatch(page([cs('A.cs')], 'both'), /<input type="checkbox" id="split-toggle"/);
});
