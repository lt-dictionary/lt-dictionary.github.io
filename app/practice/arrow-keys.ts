/** Moves the focus between the buttons of `group` with the arrow keys, from the first or the last when none has it. */
export function moveWithArrows(event: KeyboardEvent, group: HTMLElement): void {
	const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
	const buttons = [...group.querySelectorAll<HTMLButtonElement>('button:enabled')];
	if (!step || !buttons.length) return;
	event.preventDefault();
	const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
	const from = at < 0 && step < 0 ? 0 : at;
	buttons[(from + step + buttons.length) % buttons.length].focus();
}
