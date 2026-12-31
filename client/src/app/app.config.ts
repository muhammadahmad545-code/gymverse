import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TitleStrategy, provideRouter, withComponentInputBinding, withInMemoryScrolling, withNavigationErrorHandler } from '@angular/router';
import { routes } from './app.routes';
import { Auth } from './core/auth';
import { Gym } from './core/gym';
import { authInterceptor } from './core/http';
import { manageScroll } from './core/scroll';
import { loadNewVersion } from './core/update';
import { PageTitles } from './core/titles';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ anchorScrolling: 'enabled' }), withNavigationErrorHandler(loadNewVersion)),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: TitleStrategy, useClass: PageTitles },
    provideAppInitializer(manageScroll),
    // Check the stored session. Pages that need it wait for the answer (see core/guards.ts).
    provideAppInitializer(() => {
      inject(Auth).restore().subscribe();
    }),
    // The gym's address and hours appear on many pages, so ask for them at once. The first page does
    // not wait: they fill in when they arrive.
    provideAppInitializer(() => {
      inject(Gym).load();
    }),
  ],
};
