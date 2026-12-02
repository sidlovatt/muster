import type { Session, Step } from './types';
export const TYPES: string[];
export const APPS: string[];
export function validateSession(s: Session | unknown, fileName?: string): string[];
export function estimateMinutes(st: Step): number;
