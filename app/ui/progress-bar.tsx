/** `kind` names the colour in styles/components/progress.css. */
export type ProgressPart = { kind: string; text: string; count: number };

/** A bar whose parts are as long as their counts, over the counts by name, which alone are read by a screen reader. */
export function ProgressBar({ parts }: { parts: ProgressPart[] }) {
	return (
		<>
			<div class="progress-bar" aria-hidden="true">
				{parts.map(({ kind, count }) => (
					<span key={kind} class={count ? kind : `${kind} empty`} style={{ flexGrow: count }} />
				))}
			</div>
			<p class="progress-counts">
				{parts.map(({ kind, text, count }) => (
					<span key={kind} class={kind}>{`${text}: ${count}`}</span>
				))}
			</p>
		</>
	);
}
