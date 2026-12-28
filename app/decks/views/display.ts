import { createContext } from 'preact';

import { AS_STORED } from '../../practice/task';

/** How the learner chose to see the cards: a session, its summary and the deck page read it. */
export const CardDisplay = createContext(AS_STORED);
