import { DECK_LABELS as L } from '../../labels';
import { Button } from '../../ui/button';
import { type Keeping, requestKeeping } from '../keeping';

type Props = { keeping: Keeping; onKept: () => void; say: (text: string) => void };

/** What the browser says of deleting the decks by itself, with the button that asks it not to. */
export function KeepingNote({ keeping, onKept, say }: Props) {
	const ask = () =>
		requestKeeping().then((agreed) => {
			if (agreed) onKept();
			say(agreed ? L.keeping.kept : L.keeping.refused);
		});
	return (
		<div class="keeping">
			<p>{keeping === 'unknown' ? L.keeping.safari : `${L.keeping[keeping]} ${L.keeping.safari}`}</p>
			{keeping === 'open' ? (
				<Button kind="outlined" onClick={ask}>
					{L.keeping.ask}
				</Button>
			) : null}
		</div>
	);
}
