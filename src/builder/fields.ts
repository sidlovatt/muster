// Form descriptions for every step type. Field keys match SESSION_FORMAT.md.
import type { Step } from '../types';
import { APPS } from '../validate.js';

export type Field =
  | { k: string; label: string; kind: 'text' | 'textarea' | 'icon'; help?: string; optional?: boolean }
  | { k: string; label: string; kind: 'number'; help?: string; optional?: boolean }
  | { k: string; label: string; kind: 'bool'; help?: string }
  | { k: string; label: string; kind: 'select'; options: string[]; help?: string; optional?: boolean }
  | { k: string; label: string; kind: 'strings'; help?: string; item?: string }
  | { k: string; label: string; kind: 'list'; fields: Field[]; item: string; blank: () => any; help?: string }
  | { k: string; label: string; kind: 'group'; fields: Field[]; optional?: boolean; help?: string }
  | { k: string; label: string; kind: 'message'; tags?: boolean; help?: string }
  | { k: string; label: string; kind: 'options'; correctKey: string; help?: string }
  | { k: string; label: string; kind: 'explanations'; help?: string }
  | { k: string; label: string; kind: 'script'; help?: string }
  | { k: string; label: string; kind: 'image'; optional?: boolean; help?: string }
  | { k: string; label: string; kind: 'target'; help?: string };

export const TYPE_LABEL: Record<Step['type'], string> = {
  cover: 'Cover', join: 'Join (QR code)', content: 'Teaching slide', phone: 'Phone message', flip: 'Flip card',
  timer: 'Timer', scoreboard: 'Scoreboard', checklist: 'Checklist', 'word-cloud': 'Word cloud', poll: 'Poll',
  'find-it': 'Find it', 'swipe-sort': 'Swipe sort', submit: 'Entry wall', 'chat-reaction': 'Red flag chat', quiz: 'Quiz',
  order: 'Put in order', scale: 'Scale', pin: 'Pin on image', 'type-answer': 'Type the answer', guess: 'Guess the number',
  qa: 'Questions (Q&A)', grid: '2 by 2 grid',
};
export const INTERACTIVE = ['word-cloud', 'poll', 'find-it', 'swipe-sort', 'submit', 'chat-reaction', 'quiz', 'order', 'scale', 'pin', 'type-answer', 'guess', 'qa', 'grid'];
/** Types that can add to scores. */
export const SCORABLE = ['find-it', 'swipe-sort', 'chat-reaction', 'quiz', 'order', 'pin', 'type-answer', 'guess'];

const iconItem: Field[] = [
  { k: 'icon', label: 'Icon', kind: 'icon', help: 'Lucide icon name, for example shield-alert' },
  { k: 'heading', label: 'Heading', kind: 'text' },
  { k: 'body', label: 'Body', kind: 'textarea', optional: true },
];

export const FIELDS: Record<Step['type'], Field[]> = {
  cover: [{ k: 'tagline', label: 'Tagline', kind: 'text', optional: true }],
  join: [],
  content: [
    { k: 'layout', label: 'Layout', kind: 'select', options: ['cards', 'rows', 'grid', 'statement'] },
    { k: 'statement', label: 'Statement', kind: 'textarea', optional: true, help: 'Statement layout only' },
    { k: 'items', label: 'Items', kind: 'list', item: 'item', fields: iconItem, blank: () => ({ icon: 'circle', heading: 'New item', body: '' }) },
    { k: 'image', label: 'Picture', kind: 'image', optional: true, help: 'Shown on the big screen beside the content.' },
    { k: 'banner', label: 'Yellow banner', kind: 'group', optional: true, fields: [
      { k: 'lead', label: 'Bold lead-in', kind: 'text' }, { k: 'text', label: 'Rest of the line', kind: 'text', optional: true },
    ] },
  ],
  phone: [
    { k: 'message', label: 'Message', kind: 'message' },
    { k: 'reveal', label: 'Reveal line (next click)', kind: 'textarea', optional: true },
  ],
  flip: [
    { k: 'front', label: 'Front', kind: 'group', fields: [
      { k: 'heading', label: 'Heading', kind: 'text' }, { k: 'lines', label: 'Lines', kind: 'strings', item: 'line' },
      { k: 'avatar', label: 'Blank profile picture', kind: 'bool' },
    ] },
    { k: 'back', label: 'Back', kind: 'group', fields: [
      { k: 'heading', label: 'Heading', kind: 'text' }, { k: 'lines', label: 'Lines', kind: 'strings', item: 'line' },
    ] },
  ],
  timer: [
    { k: 'seconds', label: 'Seconds', kind: 'number' },
    { k: 'instructions', label: 'Instructions', kind: 'strings', item: 'instruction' },
  ],
  scoreboard: [{ k: 'mode', label: 'Mode', kind: 'select', options: ['live', 'final'], help: 'Live has + and - buttons. Final reveals last to first.' }],
  checklist: [{ k: 'items', label: 'Items', kind: 'list', item: 'item', fields: iconItem, blank: () => ({ icon: 'check', heading: 'New item', body: '' }) }],
  'word-cloud': [
    { k: 'prompt', label: 'Prompt', kind: 'text' },
    { k: 'maxWordsPerPlayer', label: 'Words per player', kind: 'number', optional: true },
    { k: 'maxLength', label: 'Max letters per word', kind: 'number', optional: true },
  ],
  poll: [
    { k: 'question', label: 'Question', kind: 'text' },
    { k: 'options', label: 'Options', kind: 'strings', item: 'option' },
    { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'With phones. Leave empty for no limit.' },
  ],
  order: [
    { k: 'prompt', label: 'Prompt', kind: 'text' },
    { k: 'items', label: 'Items, in the correct order', kind: 'strings', item: 'item', help: 'Phones get them shuffled. 100 points per item in the right place.' },
    { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'With phones. Default 45. 0 for no limit.' },
    { k: 'image', label: 'Picture', kind: 'image', optional: true, help: 'Shown on the big screen beside the content.' },
  ],
  scale: [
    { k: 'question', label: 'Question', kind: 'text' },
    { k: 'min', label: 'Lowest', kind: 'number', optional: true, help: 'Default 1' },
    { k: 'max', label: 'Highest', kind: 'number', optional: true, help: 'Default 10' },
    { k: 'minLabel', label: 'Label for the low end', kind: 'text', optional: true },
    { k: 'maxLabel', label: 'Label for the high end', kind: 'text', optional: true },
    { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'With phones. Default 20. 0 for no limit.' },
  ],
  pin: [
    { k: 'prompt', label: 'Prompt', kind: 'text' },
    { k: 'image', label: 'Picture', kind: 'image', help: 'Cadets tap a spot on this picture.' },
    { k: 'target', label: 'Right spot', kind: 'target', help: 'Optional. Click the picture to set the right spot, which makes it scored (300 points).' },
    { k: 'why', label: 'Why (shown on reveal)', kind: 'textarea', optional: true },
    { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'With phones. Default 20. 0 for no limit.' },
  ],
  'type-answer': [
    { k: 'question', label: 'Question', kind: 'textarea' },
    { k: 'answers', label: 'Accepted answers', kind: 'strings', item: 'answer', help: 'Ignores capitals, spaces and punctuation. The first is shown on reveal. 500 points.' },
    { k: 'why', label: 'Why', kind: 'textarea', optional: true },
    { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'With phones. Default 30. 0 for no limit.' },
    { k: 'image', label: 'Picture', kind: 'image', optional: true, help: 'Shown on the big screen beside the content.' },
  ],
  guess: [
    { k: 'question', label: 'Question', kind: 'textarea' },
    { k: 'answer', label: 'Answer', kind: 'number' },
    { k: 'unit', label: 'Unit (optional, e.g. metres)', kind: 'text', optional: true },
    { k: 'why', label: 'Why', kind: 'textarea', optional: true },
    { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'With phones. Default 30. 0 for no limit.' },
  ],
  qa: [
    { k: 'prompt', label: 'Prompt', kind: 'text' },
    { k: 'maxPerPlayer', label: 'Questions per cadet', kind: 'number', optional: true, help: 'Default 3' },
    { k: 'showNames', label: 'Show names on the big screen', kind: 'bool', help: 'Off means anonymous.' },
  ],
  grid: [
    { k: 'prompt', label: 'Prompt', kind: 'text' },
    { k: 'items', label: 'Items to place', kind: 'strings', item: 'item' },
    { k: 'x', label: 'Across (left to right)', kind: 'group', fields: [{ k: 'low', label: 'Left', kind: 'text' }, { k: 'high', label: 'Right', kind: 'text' }] },
    { k: 'y', label: 'Up (bottom to top)', kind: 'group', fields: [{ k: 'low', label: 'Bottom', kind: 'text' }, { k: 'high', label: 'Top', kind: 'text' }] },
    { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'With phones. Default 60. 0 for no limit.' },
  ],
  'find-it': [
    { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'With phones. Default 30. 0 for no limit. Reveals when time is up or everyone is done.' },
    { k: 'tags', label: 'Warning signs to find', kind: 'strings', item: 'tag', help: 'Short ids, for example rush, reward, request, real-looking. One pick per tag on phones.' },
    { k: 'message', label: 'Message', kind: 'message', tags: true, help: 'Split the message into parts. Tag the warning signs. Leave at least 2 parts untagged as decoys.' },
    { k: 'explanations', label: 'Why each one is a warning sign', kind: 'explanations' },
  ],
  'swipe-sort': [
    { k: 'seconds', label: 'Seconds per message', kind: 'number', optional: true, help: 'With phones. Default 10. 0 for no limit.' },
    { k: 'left', label: 'Left side', kind: 'group', fields: [{ k: 'label', label: 'Label', kind: 'text' }, { k: 'icon', label: 'Icon', kind: 'icon', optional: true }] },
    { k: 'right', label: 'Right side', kind: 'group', fields: [{ k: 'label', label: 'Label', kind: 'text' }, { k: 'icon', label: 'Icon', kind: 'icon', optional: true }] },
    { k: 'items', label: 'Messages', kind: 'list', item: 'message', blank: () => ({ message: blankMessage(), answer: 'left', explanation: '' }), fields: [
      { k: 'message', label: 'Message', kind: 'message' },
      { k: 'answer', label: 'Answer', kind: 'select', options: ['left', 'right'] },
      { k: 'explanation', label: 'Explanation', kind: 'textarea' },
    ] },
  ],
  submit: [
    { k: 'prompt', label: 'Prompt', kind: 'text' },
    { k: 'perTeam', label: 'One entry per team', kind: 'bool' },
    { k: 'seconds', label: 'Timer seconds', kind: 'number', optional: true },
    { k: 'maxLength', label: 'Max characters', kind: 'number', optional: true },
    { k: 'votePoints', label: 'Points per volunteer vote', kind: 'number', optional: true, help: 'Default 250. Each volunteer taps their favourite entry. 0 turns voting off.' },
    { k: 'hint', label: 'Hints on phones', kind: 'strings', item: 'hint' },
  ],
  'chat-reaction': [
    { k: 'app', label: 'App style', kind: 'select', options: APPS },
    { k: 'contact', label: 'Contact', kind: 'group', fields: [{ k: 'name', label: 'Name', kind: 'text' }, { k: 'initial', label: 'Initial', kind: 'text' }] },
    { k: 'script', label: 'Chat', kind: 'script', help: 'One line per click. Add a flag reason to lines that are red flags.' },
  ],
  quiz: [
    { k: 'questions', label: 'Questions', kind: 'list', item: 'question', blank: () => ({ question: 'New question', options: ['True', 'False'], correct: 0, why: '', seconds: 20 }), fields: [
      { k: 'question', label: 'Question', kind: 'textarea' },
      { k: 'options', label: 'Options (2 or 4)', kind: 'options', correctKey: 'correct' },
      { k: 'why', label: 'Why', kind: 'textarea' },
      { k: 'seconds', label: 'Seconds to answer', kind: 'number', optional: true, help: 'Default 20' },
      { k: 'image', label: 'Picture', kind: 'image', optional: true },
    ] },
  ],
};

export function blankMessage() {
  return { app: 'sms', sender: 'Sender', time: '12:00', segments: [{ text: 'Message text.' }] };
}

export function blankStep(type: Step['type'], id: string): Step {
  const base = { id, title: TYPE_LABEL[type], notes: `${TYPE_LABEL[type].toUpperCase()}\n` };
  const t: Record<string, any> = {
    cover: { tagline: '' },
    join: {},
    content: { layout: 'cards', items: [{ icon: 'circle', heading: 'Heading', body: 'One short sentence.' }] },
    phone: { message: blankMessage() },
    flip: { front: { heading: 'Front', lines: ['Line'] }, back: { heading: 'Back', lines: ['Line'] } },
    timer: { seconds: 120, instructions: [] },
    scoreboard: { mode: 'live', title: 'Scores so far' },
    checklist: { items: [{ icon: 'check', heading: 'Do this', body: '' }] },
    'word-cloud': { prompt: 'One word for...', maxWordsPerPlayer: 3 },
    poll: { question: 'Question?', options: ['Option A', 'Option B'] },
    'find-it': {
      scored: true, title: 'Find the Rs', tags: ['rush'],
      message: { app: 'sms', sender: 'Sender', time: '12:00', segments: [{ text: 'Hi there.' }, { text: ' ' }, { text: 'Reply in the next 5 minutes.', tag: 'rush' }, { text: ' ' }, { text: 'Thanks.' }] },
      explanations: { rush: 'A deadline is there to stop you thinking.' },
    },
    'swipe-sort': { scored: true, left: { label: 'Bait', icon: 'fish' }, right: { label: 'Legit', icon: 'check' }, items: [{ message: blankMessage(), answer: 'left', explanation: '' }] },
    submit: { prompt: 'Write your entry', perTeam: true, seconds: 300, maxLength: 280, hint: [] },
    'chat-reaction': { app: 'instagram', contact: { name: 'Contact', initial: 'C' }, script: [{ from: 'them', text: 'hey' }] },
    order: { scored: true, prompt: 'Put these in order', items: ['First', 'Second', 'Third', 'Fourth'], seconds: 45 },
    scale: { question: 'How confident do you feel?', min: 1, max: 10, minLabel: 'Not at all', maxLabel: 'Very', seconds: 20 },
    pin: { prompt: 'Tap the spot', image: { src: '', alt: '' }, seconds: 20 },
    'type-answer': { scored: true, question: 'Question?', answers: ['answer'], why: '', seconds: 30 },
    guess: { scored: true, question: 'How many...?', answer: 100, why: '', seconds: 30 },
    qa: { title: 'Your questions', prompt: 'Ask anything. Vote for the questions you want answered.', maxPerPlayer: 3 },
    grid: { prompt: 'Where does each one go?', items: ['Item 1', 'Item 2', 'Item 3'], x: { low: 'Unlikely', high: 'Likely' }, y: { low: 'Harmless', high: 'Harmful' }, seconds: 60 },
    quiz: { scored: true, questions: [{ question: 'Question?', options: ['A', 'B', 'C', 'D'], correct: 0, why: '', seconds: 20 }] },
  };
  return { ...base, type, ...t[type] } as Step;
}
