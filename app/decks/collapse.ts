/**
 * Fades a table row out and collapses it to no height; resolves when it is done. A row cannot
 * animate its own height, so the `.cell` wrapper inside each cell shrinks instead.
 */
export function collapseRow(row: HTMLTableRowElement): Promise<void> {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
	const cells = Array.prototype.slice.call(row.querySelectorAll('.cell')) as HTMLElement[];
	return new Promise((resolve) => {
		let done = false;
		const finish = () => {
			if (done) return;
			done = true;
			row.removeEventListener('transitionend', onEnd);
			resolve();
		};
		const onEnd = (event: TransitionEvent) => {
			if (event.propertyName === 'max-height') finish();
		};
		row.addEventListener('transitionend', onEnd);
		// transitionend never fires in a hidden tab, nor when every cell is already empty.
		setTimeout(finish, 400);
		for (const cell of cells) cell.style.maxHeight = `${cell.scrollHeight}px`;
		row.classList.add('removing');
		// Reading a size forces the layout, so the pixel heights above are the transition's start.
		void row.offsetHeight;
		for (const cell of cells) cell.style.maxHeight = '0';
	});
}
