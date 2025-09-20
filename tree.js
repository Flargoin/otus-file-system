#!/usr/bin/env node
//  делает файл исполняемым как CLI.

// fs/promises — сразу получаем промисы для ассинхронных вызовов.
const fs = require('fs/promises');
const path = require('path');

// Разбираем аргументы командной строки(путь и глубину)
function parseArgs(argv) {
	const args = argv.slice(2);
	let targetPath = '.';
	let depth = Infinity;

	for (let i = 0; i < args.length; i += 1) {
		const arg = args[i];
		if (arg === '-d' || arg === '--depth') {
			const next = args[i + 1];
			if (!next || isNaN(Number(next))) {
				throw new Error('Depth must be a number after -d/--depth');
			}
			depth = Number(next);
			i += 1;
		} else if (!arg.startsWith('-')) {
			targetPath = arg;
		}
	}

	return { targetPath, depth };
}

/**
 * 
 * @param {String} absoluteDirPath абсолютный путь до директории
 * @returns Получаем Dirent и превращаем в объект с именем, типом и булевыми флагами
 */
// 
async function getDirEntries(absoluteDirPath) {
	const dirents = await fs.readdir(absoluteDirPath, { withFileTypes: true });
	return dirents
		.map((d) => ({
			name: d.name,
			isDirectory: d.isDirectory(),
			isFile: d.isFile(),
		}))
		.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/**
 *  Построение дерева директории
 */
async function printTree(absolutePath, name, prefix, currentLevel, maxDepth) {
	console.log(prefix + name);

	const stats = await fs.lstat(absolutePath);
	let dirCount = stats.isDirectory() ? 1 : 0;
	let fileCount = stats.isFile() ? 1 : 0;

	if (currentLevel >= maxDepth || !stats.isDirectory()) {
		return { dirCount, fileCount };
	}

	const entries = await getDirEntries(absolutePath);
	const lastIdx = entries.length - 1;

	for (let i = 0; i < entries.length; i += 1) {
		const entry = entries[i];
		const isLast = i === lastIdx;

		const branch = isLast ? '└── ' : '├── ';
		const nextPrefix = prefix + (isLast ? '    ' : '│   ');

		const childPath = path.join(absolutePath, entry.name);
		const childResult = await printTree(childPath, branch + entry.name, nextPrefix, currentLevel + 1, maxDepth);

		dirCount += childResult.dirCount;
		fileCount += childResult.fileCount;
	}

	return { dirCount, fileCount };
}

// Точка входа
async function main() {
	try {
		const { targetPath, depth } = parseArgs(process.argv);
		const absolute = path.resolve(process.cwd(), targetPath);
		const rootName = path.basename(absolute);

		const exists = await fs.access(absolute).then(() => true).catch(() => false);
		if (!exists) {
			throw new Error(`Path not found: ${targetPath}`);
		}

		const result = await printTree(absolute, rootName, '', 0, depth);
		// Корневую директорию обычно не считают в "directories" — вычтем 1, если это директория
		const adjustedDirs = result.dirCount > 0 ? result.dirCount - 1 : 0;
		console.log('');
		console.log(`${adjustedDirs} directories, ${result.fileCount} files`);
	} catch (err) {
		console.error(err.message);
		process.exit(1);
	}
}

main();