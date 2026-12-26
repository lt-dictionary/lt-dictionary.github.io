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
	home: 'Pradžia',
	dictionary: 'Žodynas'
};

/** Every text the deck list and its study sessions show. */
export const DECK_LABELS = {
	title: 'Kaladės',
	allDecks: 'Visos kaladės',
	noCards: 'Kaladėje kortelių nėra.',
	together: 'Keisti visas korteles kartu',
	pronoun: 'Įvardis',
	adjective: 'Būdvardis ar dalyvis',
	closeSearch: 'Uždaryti paiešką',
	removeWord: 'Pašalinti žodį',
	noPronoun: 'Šauksmininkas be įvardžio',
	repeated: 'Tokia kortelė kaladėje jau yra.',
	formsFailed: 'Žodžio formų įkelti nepavyko.',
	noForms: 'Šis žodis neturi reikiamų formų.',
	searchNone: 'Nieko nerasta',
	searchUnavailable: 'Paieška šiuo metu neveikia.',
	partsOfSpeech: { pronoun: 'įvardis', adjective: 'būdvardis', participle: 'dalyvis' } as Record<string, string>,
	dropWords: 'Bus pašalinti žodžiai:',
	dropCards: 'Sutampančios kortelės bus pašalintos:',
	join: 'Sujungti',
	description: 'Jūsų kortelių kaladės su lietuvių kalbos žodžių formomis: mokykitės jų ir eksportuokite į Anki.',
	intro: 'Kaladės laikomos tik šioje naršyklėje. Formas į kaladę pridėkite žodyno straipsnių puslapiuose.',
	unavailable: 'Šioje naršyklėje kaladžių išsaugoti negalima.',
	newer: 'Kaladės išsaugotos naujesne pratybų versija. Atnaujinkite puslapį.',
	unreadable: 'Kaladžių šioje naršyklėje perskaityti nepavyko.',
	saveFailed: 'Kaladžių išsaugoti nepavyko.',
	empty: 'Kaladžių dar nėra. Formas pridėkite žodyno straipsnių puslapiuose.',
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
	cardsHeading: 'Kortelės',
	columns: { base: 'Žodis', label: 'Forma', words: 'Žodžiai', forms: 'Atsakymas', mark: 'Žymė', actions: 'Veiksmai' },
	updated: 'atnaujinta',
	marks: { mastered: 'Išmokta', difficult: 'Sunki' },
	backToDeck: 'Atgal į kaladę',
	unfinished: 'Turite nebaigtą sesiją.',
	resume: 'Tęsti',
	mode: 'Režimas',
	modes: { own: 'Pratimai', flashcards: 'Kortelės' },
	order: 'Tvarka',
	orders: { shuffled: 'Sumaišyti', deck: 'Kaip kaladėje' },
	start: 'Pradėti',
	startAgain: 'Pradėti iš naujo',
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
	noLetterToOpen: 'Visos raidės jau įrašytos.',
	openedLetters: 'Parodyta raidžių:',
	cardRepeated: 'Kortelė bus pakartota.',
	/** Read by a screen reader: `Raidė 2 iš 6: a`, `Raidžių: 6`. */
	letter: 'Raidė',
	letterCount: 'Raidžių:',
	reveal: 'Rodyti atsakymą',
	howItWent: 'Kaip sekėsi?',
	grades: { again: 'Dar kartą', hard: 'Sunku', good: 'Gerai', easy: 'Lengva' },
	next: 'Kita kortelė',
	finish: 'Rezultatas',
	firstTime: 'Iš pirmo karto:',
	attempts: 'Bandymų:',
	exportErrors: 'Eksportuoti klaidas į Anki',
	sentences: 'Sakinių pratybos',
	chooseWord: 'Pasirinkite žodį',
	randomWord: 'Atsitiktinai',
	/** The exercises and the ways of answering, as the deck page names them. */
	wordForm: 'Forma',
	stress: 'Kirtis',
	enterAnswer: 'Įrašyti',
	enterLetters: 'Įrašyti į langelius',
	selectOption: 'Pasirinkti iš variantų',
	chooseOption: 'Pasirinkite formą',
	selectSyllable: 'Pažymėti kirtį',
	chooseSyllable: 'Paspauskite kirčiuotą skiemenį',
	unknownCards: 'Nežinomos kortelės'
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

/** `kortelė`, `kortelės` or `kortelių`, as Lithuanian counts them: 1 kortelė, 2 kortelės, 10 kortelių, 21 kortelė. */
export function cardCount(count: number): string {
	const tens = count % 100;
	const ones = count % 10;
	if (ones === 1 && tens !== 11) return `${count} kortelė`;
	if (ones >= 2 && (tens < 11 || tens > 19)) return `${count} kortelės`;
	return `${count} kortelių`;
}

export const quoted = (name: string) => `„${name}“`;
export const deckActions = (name: string) => `Kaladės ${quoted(name)} veiksmai`;
export const willDelete = (name: string) => `Kaladžių gali būti ne daugiau kaip 10: nauja kaladė ištrins kaladę ${quoted(name)}.`;
export const confirmDelete = (name: string) => `Ištrinti kaladę ${quoted(name)} su visomis kortelėmis?`;
