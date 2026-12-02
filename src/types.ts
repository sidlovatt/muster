// Types for the Muster session format (SESSION_FORMAT.md, v1).

export type AppStyle =
  | 'sms' | 'whatsapp' | 'snapchat' | 'instagram' | 'tiktok'
  | 'discord' | 'roblox' | 'fortnite' | 'email' | 'teamapp';

export interface Segment { text: string; tag?: string }

export interface Message {
  app: AppStyle;
  sender: string;
  senderDetail?: string;
  senderTag?: string;
  time?: string;
  subject?: string;
  segments: Segment[];
}

/** A picture on the big screen. `src` is a path in the site (images/...) or a data: URL from the builder. */
export interface StepImage { src: string; alt: string }

export interface IconItem { icon: string; heading: string; body?: string }

interface Base {
  id: string;
  title: string;
  subtitle?: string;
  notes: string;
  scored?: boolean;
}

export interface CoverStep extends Base { type: 'cover'; tagline?: string }
export interface JoinStep extends Base { type: 'join' }
export interface ContentStep extends Base {
  type: 'content';
  layout: 'cards' | 'rows' | 'grid' | 'statement';
  items?: IconItem[];
  banner?: { lead: string; text?: string };
  statement?: string;
  image?: StepImage;
}
export interface PhoneStep extends Base { type: 'phone'; message: Message; reveal?: string }
export interface FlipStep extends Base {
  type: 'flip';
  front: { heading: string; lines: string[]; avatar?: boolean };
  back: { heading: string; lines: string[] };
}
export interface TimerStep extends Base { type: 'timer'; seconds: number; instructions?: string[] }
export interface ScoreboardStep extends Base { type: 'scoreboard'; mode: 'live' | 'final' }
export interface ChecklistStep extends Base { type: 'checklist'; items: IconItem[] }
export interface WordCloudStep extends Base {
  type: 'word-cloud'; prompt: string; maxWordsPerPlayer?: number; maxLength?: number;
}
export interface PollStep extends Base { type: 'poll'; question: string; options: string[]; seconds?: number }
export interface FindItStep extends Base {
  type: 'find-it'; message: Message; tags: string[]; explanations: Record<string, string>;
  /** Answer time in seconds (0 = no limit). Default 30. */
  seconds?: number;
}
export interface SwipeSortStep extends Base {
  type: 'swipe-sort';
  left: { label: string; icon?: string };
  right: { label: string; icon?: string };
  items: { message: Message; answer: 'left' | 'right'; explanation: string }[];
  /** Seconds to swipe each message (0 = no limit). Default 10. */
  seconds?: number;
}
export interface SubmitStep extends Base {
  type: 'submit'; prompt: string; perTeam?: boolean; maxLength?: number; seconds?: number; hint?: string[];
  /** Points per volunteer vote for an entry, to that entry's team. Default 250. */
  votePoints?: number;
}
export type ChatLine =
  | { from: 'them' | 'you'; text: string; flag?: string }
  | { vote: { question: string; options: string[]; best: number; why: string; seconds?: number } };
export interface ChatReactionStep extends Base {
  type: 'chat-reaction'; app: AppStyle; contact: { name: string; initial: string }; script: ChatLine[];
}
export interface QuizQuestion { question: string; options: string[]; correct: number; why: string; seconds?: number; image?: StepImage }
export interface QuizStep extends Base { type: 'quiz'; questions: QuizQuestion[] }
/** Put items in order. `items` is the correct order; phones get them shuffled. */
export interface OrderStep extends Base { type: 'order'; prompt: string; items: string[]; seconds?: number; image?: StepImage }
/** Everyone rates on a scale; the big screen shows the spread and the average. */
export interface ScaleStep extends Base {
  type: 'scale'; question: string; min?: number; max?: number; minLabel?: string; maxLabel?: string; seconds?: number;
}
/** Tap a spot on a picture. Optional `target` (percent of width and height) makes it scored. */
export interface PinStep extends Base {
  type: 'pin'; prompt: string; image: StepImage; target?: { x: number; y: number; r: number }; why?: string; seconds?: number;
}
/** Type the answer. Any of `answers` counts (ignores case, spaces and punctuation). */
export interface TypeAnswerStep extends Base {
  type: 'type-answer'; question: string; answers: string[]; why?: string; seconds?: number; image?: StepImage;
}
/** Guess a number; closest wins. */
export interface GuessStep extends Base {
  type: 'guess'; question: string; answer: number; unit?: string; why?: string; seconds?: number;
}
/** Questions from the room, with upvotes. */
export interface QAStep extends Base { type: 'qa'; prompt: string; maxPerPlayer?: number; showNames?: boolean }
/** Place each item on a 2 by 2 grid. */
export interface GridStep extends Base {
  type: 'grid'; prompt: string; items: string[];
  x: { low: string; high: string }; y: { low: string; high: string }; seconds?: number;
}

export type Step =
  | CoverStep | JoinStep | ContentStep | PhoneStep | FlipStep | TimerStep | ScoreboardStep
  | ChecklistStep | WordCloudStep | PollStep | FindItStep | SwipeSortStep | SubmitStep
  | ChatReactionStep | QuizStep | OrderStep | ScaleStep | PinStep | TypeAnswerStep | GuessStep | QAStep | GridStep;

export interface Session {
  format: 'muster-session/1';
  id: string;
  title: string;
  description?: string;
  author?: string;
  audience?: string;
  durationMinutes?: number;
  settings?: { teams?: boolean; strap?: { label: string; text: string } };
  steps: Step[];
}

// ---- live game state ----

export type Phase = 'open' | 'reveal';

export interface GameState {
  step: number;
  stepId: string;
  item: number;
  itemKey: string; // item as a string, for security rules
  phase: Phase;
  sub: number; // host-only detail within a position (reveal count, leaderboard)
  openedAt: number;
}

export interface Team { id: string; name: string; adjust: number }
export interface Player { nick: string; teamId?: string; joinedAt?: number; score?: number; removed?: boolean }
export type Responses = Record<string, Record<string, Record<string, any>>>; // stepId -> item -> uid -> answer
export interface Submission { uid: string; teamId?: string; text: string; at?: number; hidden?: boolean }
export type Submissions = Record<string, Record<string, Submission>>;

export const isInteractive = (t: Step['type']) =>
  ['word-cloud', 'poll', 'find-it', 'swipe-sort', 'submit', 'chat-reaction', 'quiz', 'order',
    'scale', 'pin', 'type-answer', 'guess', 'qa', 'grid'].includes(t);
