const PATHS = {
	remove: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
	add: 'M12 5v14M5 12h14',
	write: 'M4 20h4L19 9l-4-4L4 16v4M13 7l4 4',
	flashcards: 'M8 8V4h12v12h-4M4 8h12v12H4z',
	shuffled: 'M3 7h4l10 10h4M3 17h4L17 7h4M18 4l3 3-3 3M18 14l3 3-3 3',
	deck: 'M11 6h10M11 12h10M11 18h10M5 4v16M2 17l3 3 3-3'
};

export type IconName = keyof typeof PATHS;

/** Screen readers skip the icon: the button's text, or the label of an `IconButton`, names the action. */
export function Icon({ name }: { name: IconName }) {
	return (
		<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
			<path d={PATHS[name]} />
		</svg>
	);
}
