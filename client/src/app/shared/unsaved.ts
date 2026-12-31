import { CanDeactivateFn } from '@angular/router';
import { Signal, inject } from '@angular/core';
import { Dialog } from './dialog';

/**
 * Editors that can lose typing when someone navigates away. `dirty` is true while something is not
 * saved yet: typing sets it (see `UNSAVED_HOST`) and a successful save clears it.
 */
export interface HasUnsaved {
  readonly dirty: Signal<boolean>;
}

/** The browser's own "Leave site?" warning when closing the tab or reloading with unsaved work. */
export const WARN_ON_CLOSE = { '(window:beforeunload)': 'dirty() && $event.preventDefault()' };

/** For a page that is one form: any typing or picking marks it as changed. */
export const UNSAVED_HOST = {
  ...WARN_ON_CLOSE,
  '(input)': 'dirty.set(true)',
  '(change)': 'dirty.set(true)',
};

/** Asks before leaving an editor with unsaved changes. */
export const unsavedGuard: CanDeactivateFn<HasUnsaved> = (page) =>
  !page?.dirty?.() || inject(Dialog).ask('Leave this page? Your unsaved changes will be lost.', 'Leave without saving');
