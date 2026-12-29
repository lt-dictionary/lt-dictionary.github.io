import { CASE_QUESTIONS } from '../shared/case-questions';
import { cardCount, quoted } from '../shared/decks/labels';
import { CARD_LIMIT } from '../shared/decks/store';
import type { DeckOutcome } from './decks/join';

export { cardCount } from '../shared/decks/labels';

/** Every text the practice app shows; Lithuanian only, as the dictionary website's builder page. */
export const LABELS = {
	title: 'Pratybos',
	description: 'Sakinių pratimai su lietuvių kalbos veiksmažodžiais: įrašykite trūkstamą veiksmažodį arba žodžių junginį.',
	intro: 'Sakinių pratimai: įrašykite trūkstamą veiksmažodį arba žodžių junginį. Pratybų nuoroda visada atveria tuos pačius pratimus.',
	noScript: 'Pratyboms ir kaladėms reikia JavaScript.',
	builder: 'Sakinių pavyzdžius be JavaScript rasite žodyno sakinių konstruktoriuje.',
	builderLink: 'Sakinių konstruktorius',
	types: 'Pratimų tipai',
	typeNames: { 'fill-verb': 'Įrašyti veiksmažodį', 'fill-group': 'Įrašyti žodžių junginį' },
	verbs: 'Veiksmažodžiai',
	count: 'Pratimų skaičius',
	start: 'Pradėti',
	needType: 'Pasirinkite bent vieną pratimo tipą.',
	needVerb: 'Pasirinkite bent vieną veiksmažodį.',
	cannotOpen: 'Šios pratybų nuorodos atidaryti negalima. Pasirinkite naujas pratybas.',
	unavailable: 'Pratybų duomenų įkelti nepavyko. Bandykite vėliau.',
	loading: 'Įkeliama…',
	loadFailed: 'Puslapio įkelti nepavyko.',
	retry: 'Bandyti dar kartą',
	of: 'iš',
	prompts: { 'fill-verb': 'Įrašykite veiksmažodį', 'fill-group': 'Įrašykite žodžių junginį' },
	check: 'Tikrinti',
	right: 'Teisingai!',
	wrong: 'Neteisingai.',
	answer: 'Teisingas atsakymas:',
	next: 'Kitas pratimas',
	finish: 'Rezultatas',
	score: 'Rezultatas',
	scoreText: 'Teisingai atsakyta:',
	again: 'Pradėti iš naujo',
	other: 'Kitos pratybos',
	home: 'Pradžia'
};

/** Every text the deck list and its study sessions show. */
export const DECK_LABELS = {
	title: 'Kaladės',
	noCards: 'Kaladėje kortelių nėra.',
	together: 'Keisti visas korteles kartu',
	pronoun: 'Įvardis',
	adjective: 'Būdvardis ar dalyvis',
	closeSearch: 'Uždaryti paiešką',
	clearSearch: 'Išvalyti paiešką',
	addCards: 'Pridėti kortelių',
	findWord: 'Ieškoti žodžio',
	allForms: 'Visos formos',
	loadingForms: 'Įkeliama…',
	removeWord: 'Pašalinti žodį',
	noPronoun: 'Šauksmininkas be įvardžio',
	repeated: 'Tokia kortelė kaladėje jau yra.',
	formsFailed: 'Žodžio formų įkelti nepavyko.',
	noForms: 'Šis žodis neturi reikiamų formų.',
	searchNone: 'Nieko nerasta',
	searchUnavailable: 'Paieška šiuo metu neveikia.',
	dropWords: 'Bus pašalinti žodžiai:',
	dropCards: 'Sutampančios kortelės bus pašalintos:',
	join: 'Sujungti',
	description: 'Jūsų kortelių kaladės su lietuvių kalbos žodžių formomis: mokykitės jų ir eksportuokite į Anki.',
	intro: 'Kaladės laikomos tik šioje naršyklėje. Formas į kaladę pridėkite kaladės puslapyje arba žodyno straipsnių puslapiuose.',
	unavailable: 'Šioje naršyklėje kaladžių išsaugoti negalima.',
	newer: 'Kaladės išsaugotos naujesne pratybų versija. Atnaujinkite puslapį.',
	unreadable: 'Kaladžių šioje naršyklėje perskaityti nepavyko.',
	saveFailed: 'Kaladžių išsaugoti nepavyko.',
	empty: 'Kaladžių dar nėra. Sukurkite kaladę arba pridėkite formas žodyno straipsnių puslapiuose.',
	newDeck: 'Nauja kaladė',
	create: 'Sukurti',
	cancel: 'Atšaukti',
	current: 'Dabartinė',
	makeCurrent: 'Padaryti dabartine',
	rename: 'Pervadinti',
	newName: 'Naujas pavadinimas',
	save: 'Išsaugoti',
	remove: 'Pašalinti',
	delete: 'Ištrinti',
	export: 'Eksportuoti į Anki',
	exportCsv: 'Eksportuoti į CSV',
	/** The CSV table has this column besides `columns` and the way of answering. */
	hint: 'Užuomina',
	cardsHeading: 'Kortelės',
	columns: { base: 'Žodis', label: 'Forma', words: 'Žodžiai', forms: 'Atsakymas', mark: 'Žymė', actions: 'Veiksmai' },
	updated: 'atnaujinta',
	marks: { retired: 'Išmokta, nebekartojama', difficult: 'Sunki' },
	backToDeck: 'Atgal į kaladę',
	unfinished: 'Turite nebaigtą sesiją.',
	resume: 'Tęsti',
	mode: 'Režimas',
	modes: { own: 'Pratimai', flashcards: 'Kortelės' },
	order: 'Tvarka',
	orders: { shuffled: 'Sumaišyti', deck: 'Kaip kaladėje' },
	start: 'Pradėti',
	startAgain: 'Pradėti iš naujo',
	wholeDeck: 'Visa kaladė',
	newCards: 'Naujos kortelės',
	allNew: 'Neriboti naujų kortelių',
	newPerDay: 'Naujų kortelių per dieną',
	dayDone: 'Šiandien viskas pakartota.',
	remaining: 'Liko atsakyti:',
	of: 'iš',
	prompt: 'Įrašykite formą',
	check: 'Tikrinti',
	right: 'Teisingai!',
	wrong: 'Neteisingai.',
	answer: 'Teisingas atsakymas:',
	typed: 'Įrašėte:',
	expected: 'Turėjo būti:',
	openFirstLetter: 'Rodyti raidę',
	openAnotherLetter: 'Rodyti dar vieną raidę',
	letters: 'Lietuviškos raidės',
	noLetterToOpen: 'Visos raidės jau įrašytos.',
	openedLetters: 'Parodyta raidžių:',
	cardRepeated: 'Kortelė bus pakartota.',
	/** Read by a screen reader: `Raidė 2 iš 6: a`, `Raidžių: 6`. */
	letter: 'Raidė',
	letterCount: 'Raidžių:',
	reveal: 'Rodyti atsakymą',
	howItWent: 'Kaip sekėsi?',
	grades: { again: 'Dar kartą', hard: 'Sunku', good: 'Gerai', easy: 'Lengva' },
	finish: 'Rezultatas',
	/** Under the progress bar: `Teisingai: 1`. */
	progress: { right: 'Teisingai', repeat: 'Kartoti', open: 'Neatsakyta' },
	deckProgressName: 'Kaladės pažanga',
	/** Under the bar of a deck: `Vėliau: 14`. */
	deckProgress: { later: 'Vėliau', due: 'Kartoti', fresh: 'Naujos', retired: 'Nebekartojamos' },
	cardMenu: 'Kortelės veiksmai ir nustatymai',
	showStress: 'Rodyti kirčius kortelėse',
	showQuestion: 'Rodyti linksnio klausimą',
	showLetters: 'Rodyti lietuviškas raides',
	retire: 'Pažymėti kaip išmoktą',
	erase: 'Ištrinti pažangą',
	removeFromDeck: 'Pašalinti iš kaladės',
	did: { retire: 'Kortelė pažymėta kaip išmokta.', erase: 'Kortelės pažanga ištrinta.', remove: 'Kortelė pašalinta iš kaladės.' },
	returnToStudy: 'Grąžinti į kartojimą',
	allRetired: 'Visos kortelės pažymėtos kaip išmoktos.',
	firstTime: 'Iš pirmo karto:',
	exportErrors: 'Eksportuoti klaidas į Anki',
	chooseWord: 'Pasirinkite žodį',
	randomWord: 'Atsitiktinai',
	/** The exercises, as the deck page names them. The ways of answering are in shared/decks/labels.ts. */
	wordForm: 'Forma',
	stress: 'Kirtis',
	chooseOption: 'Pasirinkite formą',
	chooseSyllable: 'Paspauskite kirčiuotą skiemenį',
	unknownCards: 'Nežinomos kortelės',
	keeping: {
		open: 'Trūkstant vietos naršyklė gali kalades ištrinti.',
		kept: 'Trūkstant vietos naršyklė kaladžių neištrins.',
		safari: 'Naršyklė „Safari“ ištrina svetainės duomenis, jei per 7 naudojimosi ja dienas svetainėje nieko nepaspaudžiate.',
		ask: 'Prašyti neištrinti',
		refused: 'Naršyklė kol kas nesutiko. Vėliau ji gali sutikti.'
	},
	file: {
		save: 'Išsaugoti į failą',
		load: 'Įkelti iš failo',
		neverSaved: 'Į failą dar nesaugota.',
		question: 'Įkelti kalades iš failo?',
		confirm: 'Įkelti',
		close: 'Uždaryti',
		loaded: 'Kaladės įkeltos iš failo.',
		notAll: 'Įkeltos ne visos kaladės: kai kurios netelpa.',
		nothingNew: 'Faile naujų duomenų nėra.',
		unreadable: 'Faile kaladžių rasti nepavyko.',
		newer: 'Failas išsaugotas naujesne pratybų versija. Atnaujinkite puslapį.'
	},
	copies: {
		offer: 'Kaladžių kopijas naršyklė gali pati rašyti į jūsų kompiuterio aplanką. Sukurkite joms atskirą aplanką.',
		choose: 'Rinktis aplanką',
		chooseOther: 'Rinktis kitą aplanką',
		allow: 'Leisti rašyti',
		end: 'Neberašyti',
		none: 'Kopijų dar nėra.',
		refused: 'Naršyklė neleido rašyti į aplanką.',
		unusable: 'Šio aplanko naudoti nepavyko.',
		question: 'Įkelti kalades iš aplanko?',
		skip: 'Neįkelti',
		replaced: 'Paspaudus „Neįkelti“, šios dienos kopija aplanke bus pakeista.',
		loaded: 'Kaladės įkeltos iš aplanko.',
		newer: 'Kopija aplanke išsaugota naujesne pratybų versija. Atnaujinkite puslapį.',
		install: 'Įdiegti programėlę',
		installed: 'Įdiegtai programėlei leisti rašyti užtenka vieną kartą.'
	}
};

type WordSet = [string, ...string[]];

/**
 * The words a study card's hint asks for a form with, in place of case, number, tense and person
 * names. Each tense and case has a set of words that call for it; the learner may choose among them
 * during a session, and the first word is shown before any choice and in the Anki export. The forms of
 * nãmas and gãtvė are copied from the dictionary data; the numerals come from the removed SvelteKit
 * app's number hint.
 */
export const HINT_WORDS = {
	pronouns: {
		firstSingular: 'aš',
		secondSingular: 'tu',
		thirdSingular: 'jis / ji',
		firstPlural: 'mes',
		secondPlural: 'jūs',
		thirdPlural: 'jie / jos'
	} as Record<string, string>,
	tenses: {
		present: ['dabar', 'šiandien', 'kasdien', 'šiuo metu'],
		past: ['vakar', 'užvakar', 'neseniai', 'praėjusią savaitę'],
		pastFrequent: ['anksčiau dažnai', 'vaikystėje dažnai', 'seniau kasdien'],
		future: ['rytoj', 'poryt', 'kitą savaitę', 'netrukus'],
		conditional: ['mielai', 'galbūt', 'su malonumu']
	} as Record<string, WordSet>,
	please: 'prašau',
	comparative: 'dar',
	/** Each word governs its case and reads naturally before the forms of both nãmas and gãtvė. */
	cases: {
		nominative: ['čia yra', 'štai', 'tai'],
		genitive: ['be', 'nėra', 'prie', 'iki'],
		dative: ['dovana', 'dėkoju', 'padedu'],
		accusative: ['į', 'matau', 'per'],
		instrumental: ['su', 'kartu su', 'didžiuojuosi'],
		locative: ['esu', 'gyvenu', 'dirbu']
	} as Record<string, WordSet>,
	/** Follow the words of the case on a card that asks for a plural form: `daug gatvių`, but not `daug gatvės`. */
	pluralCases: { genitive: ['daug'] } as Record<string, string[]>,
	questions: CASE_QUESTIONS,
	/** The hint adds the comma: `labas, ___!`. */
	vocative: ['labas', 'ačiū', 'atsiprašau'] as WordSet,
	marks: { singular: '[1]', plural: '[2-9]' } as Record<string, string>,
	/** The noun after an agreeing form's blank, by gender, number and case. */
	nouns: {
		masculine: {
			singular: { nominative: 'nãmas', genitive: 'nãmo', dative: 'nãmui', accusative: 'nãmą', instrumental: 'namù', locative: 'namè', vocative: 'nãme' },
			plural: { nominative: 'namaĩ', genitive: 'namų̃', dative: 'namáms', accusative: 'namùs', instrumental: 'namaĩs', locative: 'namuosè', vocative: 'namaĩ' }
		},
		feminine: {
			singular: { nominative: 'gãtvė', genitive: 'gãtvės', dative: 'gãtvei', accusative: 'gãtvę', instrumental: 'gatvè', locative: 'gãtvėje', vocative: 'gãtve' },
			plural: { nominative: 'gãtvės', genitive: 'gãtvių', dative: 'gãtvėms', accusative: 'gatvès', instrumental: 'gãtvėmis', locative: 'gãtvėse', vocative: 'gãtvės' }
		}
	} as Record<string, Record<string, Record<string, string>>>,
	/** The numeral a number mark shows, by gender, number and case. */
	numerals: {
		masculine: {
			singular: { nominative: 'víenas', genitive: 'víeno', dative: 'víenam', accusative: 'víeną', instrumental: 'víenu', locative: 'vienamè', vocative: 'víenas' },
			plural: {
				nominative: 'dù–devynì',
				genitive: 'dviejų̃–devynių̃',
				dative: 'dvíem–devyníems',
				accusative: 'dù–devynìs',
				instrumental: 'dvíem–devyniaĩs',
				locative: 'dviejuosè–devyniuosè',
				vocative: 'dù–devynì'
			}
		},
		feminine: {
			singular: { nominative: 'vienà', genitive: 'vienõs', dative: 'víenai', accusative: 'víeną', instrumental: 'vienà', locative: 'vienojè', vocative: 'vienà' },
			plural: {
				nominative: 'dvì–devýnios',
				genitive: 'dviejų̃–devynių̃',
				dative: 'dvíem–devynióms',
				accusative: 'dvì–devýnias',
				instrumental: 'dvíem–devyniomìs',
				locative: 'dviejosè–devyniosè',
				vocative: 'dvì–devýnios'
			}
		}
	} as Record<string, Record<string, Record<string, string>>>
};

export const deckActions = (name: string) => `Kaladės ${quoted(name)} veiksmai`;
export const willDelete = (name: string) => `Kaladžių gali būti ne daugiau kaip 10: nauja kaladė ištrins kaladę ${quoted(name)}.`;
export const confirmDelete = (name: string) => `Ištrinti kaladę ${quoted(name)} su visomis kortelėmis?`;

export const lastSavedAt = (day: string) => `Paskutinį kartą saugota į failą: ${day}`;
export const fileSavedAt = (day: string) => `Failas išsaugotas ${day}.`;
export const copiesGoTo = (folder: string) => `Kaladžių kopijos rašomos į aplanką ${quoted(folder)}.`;
export const copiesBlocked = (folder: string) => `Naršyklė neleidžia rašyti į aplanką ${quoted(folder)}.`;
export const copyFailed = (folder: string) => `Kopijos įrašyti į aplanką ${quoted(folder)} nepavyko.`;
export const lastCopiedAt = (day: string) => `Paskutinė kopija: ${day}.`;
export const copySavedAt = (day: string) => `Kopija išsaugota ${day}.`;
export const placesText = (places: number) => (places ? `Telpa dar kaladžių: ${places}. Pasirinkite, kurias įkelti.` : 'Kaladžių gali būti ne daugiau kaip 10, naujos nebetelpa.');

/** What loading a file does to one of its decks, after the deck's name. */
export function outcomeText(outcome: DeckOutcome): string {
	switch (outcome.kind) {
		case 'new':
			return `nauja kaladė, ${cardCount(outcome.cards)}`;
		case 'joined':
			if (!outcome.updated) return `pridedama kortelių: ${outcome.added}`;
			return outcome.added ? `pridedama kortelių: ${outcome.added}, atnaujinama: ${outcome.updated}` : `atnaujinama kortelių: ${outcome.updated}`;
		case 'same':
			return 'be pakeitimų';
		case 'too large':
			return `netelpa, kaladėje gali būti ne daugiau kaip ${cardCount(CARD_LIMIT)}`;
	}
}

const MONTHS = ['sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio', 'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio'];

export const forTodayText = (due: number, fresh: number) => `Šiandien: kartoti ${due}, naujos ${fresh}`;

/** The day of the next cards, `days` from today: `Kita kortelė: sausio 6 d. (2 kortelės)`. */
export function nextDayText(day: string, days: number, count: number): string {
	const [year, month, date] = day.split('-').map(Number);
	const name = days === 1 ? 'rytoj' : `${days >= 365 ? `${year} m. ` : ''}${MONTHS[month - 1]} ${date} d.`;
	return `Kita kortelė: ${name} (${cardCount(count)})`;
}

/** When a card is due, a number of days from today. */
export const dueText = (days: number) => (days <= 0 ? 'šiandien' : days === 1 ? 'rytoj' : `po ${days} d.`);

/** On a grade: how long until the card is shown again. */
export const waitText = (wait: { minutes: number } | { days: number }) => ('minutes' in wait ? `${wait.minutes} min.` : `${wait.days} d.`);
