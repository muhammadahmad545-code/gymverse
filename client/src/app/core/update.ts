import { inject } from '@angular/core';
import { NavigationError, Router } from '@angular/router';

/**
 * Each page is its own file, and a new version of the site replaces those files. A tab opened before
 * that cannot find them any more, so load the new version at the page the person asked for.
 */
export function loadNewVersion(e: NavigationError): void {
  const missing = /dynamically imported module|importing a module script/i.test(e.error?.message ?? '');
  // Not on the first page: it already comes from the newest version, so loading it again cannot help.
  if (missing && inject(Router).navigated) location.assign(e.url);
}
