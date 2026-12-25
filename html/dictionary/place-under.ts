/** Places an absolutely positioned box under what it belongs to, or above it when there is no room below. */
export function placeUnder(anchor: Element, box: HTMLElement): void {
	const at = anchor.getBoundingClientRect();
	const left = Math.max(8, Math.min(at.left, document.documentElement.clientWidth - box.offsetWidth - 8));
	const below = at.bottom + 6;
	const top = below + box.offsetHeight > window.innerHeight && at.top > box.offsetHeight + 6 ? at.top - box.offsetHeight - 6 : below;
	box.style.left = `${left + window.scrollX}px`;
	box.style.top = `${top + window.scrollY}px`;
}
