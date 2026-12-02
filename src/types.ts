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
export interface QuizQuestion { question: string; options: string[]; correct: number; why: string; seconds?: number }
export interface QuizStep extends Base { type: 'quiz'; questions: QuizQuestion[] }

export type Step =
  | CoverStep | JoinStep | ContentStep | PhoneStep | FlipStep | TimerStep | ScoreboardStep
  | ChecklistStep | WordCloudStep | PollStep | FindItStep | SwipeSortStep | SubmitStep
  | ChatReactionStep | QuizStep;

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
  ['word-cloud', 'poll', 'find-it', 'swipe-sort', 'submit', 'chat-reaction', 'quiz'].includes(t);
