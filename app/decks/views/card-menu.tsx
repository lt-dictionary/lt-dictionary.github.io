import { CHECK_MARK, TRASH, TURN_BACK } from '../../../shared/icons';
import { DECK_LABELS as L } from '../../labels';
import { ActionMenu } from '../../ui/action-menu';
import { Choice } from '../../ui/choice';
import type { Settings } from '../settings';

/** What the learner can do with the card shown, without leaving the session. */
export type CardAct = 'retire' | 'erase' | 'remove';

type Props = { settings: Settings; onSettings: (settings: Settings) => void; onAct: (act: CardAct) => void };

export function CardMenu({ settings, onSettings, onAct }: Props) {
	const choice = (name: keyof Settings, text: string) => (
		<Choice type="checkbox" checked={settings[name]} onChange={(event) => onSettings({ ...settings, [name]: event.currentTarget.checked })}>
			{text}
		</Choice>
	);
	return (
		<ActionMenu
			label={L.cardMenu}
			actions={[
				{ text: L.retire, icon: CHECK_MARK, onChoose: () => onAct('retire') },
				{ text: L.erase, icon: TURN_BACK, onChoose: () => onAct('erase') },
				{ text: L.removeFromDeck, icon: TRASH, onChoose: () => onAct('remove') }
			]}
		>
			{choice('stressMarks', L.showStress)}
			{choice('caseQuestion', L.showQuestion)}
			{choice('letterKeys', L.showLetters)}
		</ActionMenu>
	);
}
