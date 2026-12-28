import type { NonEmpty } from './task';

export type ResultTexts = { lang: string; right: string; wrong: string; answer: string };

/** Whether the answer was right, with every right answer after a wrong one, a `note` on how it was given and a `warning` of what follows from it. Empty before the answer: a live region announces only what changes inside it. */
export function ResultLine({ right, answers, texts, note, warning }: { right: boolean | null; answers: NonEmpty<string>; texts: ResultTexts; note?: string; warning?: string }) {
	return (
		<p class={right === null ? 'result' : `result ${right ? 'right' : 'wrong'}`} role="status" aria-live="polite">
			{right === null ? null : right ? (
				texts.right
			) : (
				<>
					{`${texts.wrong} ${texts.answer} `}
					<span lang={texts.lang} class="answer">
						{answers.join(', ')}
					</span>
				</>
			)}
			{right !== null && note ? <span class="result-note"> {note}</span> : null}
			{right !== null && warning ? <span class="result-warning"> {warning}</span> : null}
		</p>
	);
}
