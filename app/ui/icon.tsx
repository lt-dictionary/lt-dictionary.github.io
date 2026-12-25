/** `path`: an icon of shared/icons.ts. Screen readers skip it: the button's text, or the label of an `IconButton`, names the action. */
export function Icon({ path }: { path: string }) {
	return (
		<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
			<path d={path} />
		</svg>
	);
}
