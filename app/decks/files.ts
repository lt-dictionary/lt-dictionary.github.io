/** `Gatvė ir kt.` gives `Gatve-ir-kt.txt`: Lithuanian letters folded to Latin, every other run of non-alphanumerics one `-`. */
export function fileName(deckName: string, extension: string): string {
	const folded = deckName
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^A-Za-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return `${folded || 'deck'}.${extension}`;
}

/** Saves a file through the browser's download, without a server. */
export function saveFile(name: string, text: string, mediaType = 'text/plain'): void {
	const url = URL.createObjectURL(new Blob([text], { type: `${mediaType};charset=utf-8` }));
	const link = document.createElement('a');
	link.href = url;
	link.download = name;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
