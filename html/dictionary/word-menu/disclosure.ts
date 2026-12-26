export type Disclosure = {
	button: HTMLButtonElement;
	panel: HTMLElement;
	/** Closes the panel and gives the focus to its button, before an action that may move it on. */
	leave(): void;
	close(): void;
};

/** Opens a panel under the button the page holds in `root`. Escape, a press outside and moving the focus out close it. */
export function disclosure(root: HTMLElement): Disclosure {
	const button = root.querySelector('button')!;
	const panel = document.createElement('div');
	panel.className = 'word-menu-panel';
	panel.hidden = true;
	root.appendChild(panel);

	const show = (open: boolean) => {
		panel.hidden = !open;
		button.setAttribute('aria-expanded', String(open));
	};
	const close = () => show(false);
	const leave = () => {
		close();
		button.focus();
	};

	button.addEventListener('click', () => show(panel.hidden));
	root.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && !panel.hidden) leave();
	});
	root.addEventListener('focusout', (event) => {
		// Safari focuses no button on a click, and then names no next element.
		const next = event.relatedTarget as Node | null;
		if (next && !root.contains(next)) close();
	});
	document.addEventListener('click', (event) => {
		if (!root.contains(event.target as Node)) close();
	});
	return { button, panel, leave, close };
}
