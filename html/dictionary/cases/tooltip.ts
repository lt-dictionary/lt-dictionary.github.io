/**
 * The tooltip of a case link: on hover or focus it shows the case's name, questions and description,
 * read from the page's `<template id="case-notes">`. Without this script, or on a touch screen, a case
 * link is a plain link to its section of the case page.
 */
const template = document.getElementById('case-notes') as HTMLTemplateElement | null;

// A touch screen has no hover: the first tap would open the tooltip instead of following the link.
if (template && window.matchMedia('(hover: hover)').matches) {
	const notes = new Map<string, Element>();
	for (const note of Array.from(template.content.children)) notes.set(note.getAttribute('data-case') ?? '', note);

	const tip = document.createElement('div');
	tip.id = 'case-tip';
	tip.className = 'case-tip';
	tip.setAttribute('role', 'tooltip');
	tip.hidden = true;
	document.body.appendChild(tip);

	let current: HTMLElement | null = null;
	let timer = 0;
	// The pointer crosses a gap of 6 px from the link to the tooltip; without a delay the tooltip would close on the way.
	const CLOSE_DELAY_MS = 300;
	const cancelHide = () => window.clearTimeout(timer);
	const hideLater = () => {
		cancelHide();
		timer = window.setTimeout(hide, CLOSE_DELAY_MS);
	};

	const linkOf = (target: EventTarget | null): HTMLElement | null =>
		target instanceof Element ? (target.closest('a[data-case]') as HTMLElement | null) : null;

	// The browser would show an abbreviation's own title over the tooltip; it is set aside while the tooltip is open.
	const setTitleAside = (link: HTMLElement) => {
		const abbr = link.querySelector('abbr[title]');
		if (!abbr) return;
		abbr.setAttribute('data-title', abbr.getAttribute('title') ?? '');
		abbr.removeAttribute('title');
	};
	const restoreTitle = (link: HTMLElement) => {
		const abbr = link.querySelector('abbr[data-title]');
		if (!abbr) return;
		abbr.setAttribute('title', abbr.getAttribute('data-title') ?? '');
		abbr.removeAttribute('data-title');
	};
	const release = (link: HTMLElement) => {
		link.removeAttribute('aria-describedby');
		restoreTitle(link);
	};

	const show = (link: HTMLElement) => {
		cancelHide();
		const note = notes.get(link.getAttribute('data-case') ?? '');
		if (!note) return;
		if (current && current !== link) release(current);
		current = link;
		setTitleAside(link);
		tip.innerHTML = '';
		tip.appendChild(note.cloneNode(true));
		tip.hidden = false;
		link.setAttribute('aria-describedby', tip.id);
		const box = link.getBoundingClientRect();
		const width = tip.offsetWidth;
		const left = Math.max(8, Math.min(box.left, document.documentElement.clientWidth - width - 8));
		// Below the link, or above it when there is no room below.
		const below = box.bottom + 6;
		const top = below + tip.offsetHeight > window.innerHeight && box.top > tip.offsetHeight + 6 ? box.top - tip.offsetHeight - 6 : below;
		tip.style.left = `${left + window.scrollX}px`;
		tip.style.top = `${top + window.scrollY}px`;
	};

	const hide = () => {
		cancelHide();
		if (current) release(current);
		current = null;
		tip.hidden = true;
	};

	document.addEventListener('mouseover', (event) => {
		const link = linkOf(event.target);
		if (link) show(link);
	});
	document.addEventListener('mouseout', (event) => {
		const link = linkOf(event.target);
		if (link && link === current && !link.contains(event.relatedTarget as Node | null)) hideLater();
	});
	tip.addEventListener('mouseenter', cancelHide);
	tip.addEventListener('mouseleave', hideLater);
	document.addEventListener('focusin', (event) => {
		const link = linkOf(event.target);
		if (link) show(link);
	});
	document.addEventListener('focusout', (event) => {
		if (linkOf(event.target) === current) hide();
	});
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && current) hide();
	});
}
