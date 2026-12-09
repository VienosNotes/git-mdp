// パスによるファイルの分類。Node とブラウザの両方で使う

export const isMarkdown = (path: string | null) => path !== null && /\.(md|markdown)$/i.test(path);

// 変更前後のどちらかが Markdown なら Markdown として扱う
export const isMarkdownChange = (oldPath: string | null, newPath: string | null) => isMarkdown(oldPath) || isMarkdown(newPath);

// テストファイル。ファイル名が Test.cs・Tests.cs で終わるもの
export const isTestFile = (path: string) => /Tests?\.cs$/.test(path);
