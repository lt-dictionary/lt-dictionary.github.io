/** A remark on what the page just did or could not do. Rendered empty while there is none: a live region announces only what changes inside it. */
export function Message({ text }: { text: string }) {
	return (
		<p id="message" class="message" role="status" aria-live="polite">
			{text}
		</p>
	);
}
