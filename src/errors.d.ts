/** Where in our own code: a file's path (or "page", for code in the page itself), its line and column. */
export type Place = { file: string; line: number; col: number };
/** All that is ever told of an error. The same words from an app without JavaScript, posted as JSON to `to`/`app`, are taken too. */
export type Report = { v: 1; where: 'browser' | 'server'; kind: string; at: Place[]; version: string; page: string };
export type ErrorsOptions = {
  /** The app's name on the server: its address, as the backoffice's server/apps.ts has it. */
  app: string;
  /** Which version runs: a commit, a tag, a day. */
  version?: string;
  /** The server that keeps them, without the app's name. */
  to?: string;
  where?: 'browser' | 'server';
  /** What our own files' addresses begin with; errors of any other code aren't told. A page: its own site. A server says its folder. */
  own?: string[];
  /** Which page, or which function: told as given, so say only names you know (an address can hold somebody's id). The server keeps it only if the app has declared it. */
  page?: string | (() => string);
  /** Another way to hand a report over, instead of a request. */
  send?: (report: Report) => unknown;
};
export type Errors = {
  /** Tells of one error, a caught one too. */
  report(error: unknown): Promise<void>;
  /** The same function, whose errors are told and thrown on. */
  guard<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => Promise<Awaited<R>>;
  /** Tells of every error the page doesn't catch, those EARLY kept first; gives what ends it. */
  watch(target?: Window | typeof globalThis): () => void;
};
/** The classic script for a page's <head>, before any other: keeps what goes wrong until watch() takes it over. */
export const EARLY: string;
/** What is told of an error: its kind and where in our own code it came from, innermost first. */
export function strip(error: unknown, own: string[], event?: { filename?: string; lineno?: number; colno?: number } | null): { kind: string; at: Place[] };
/** One app's errors, told with everything personal left out. */
export function errors(options: ErrorsOptions): Errors;
