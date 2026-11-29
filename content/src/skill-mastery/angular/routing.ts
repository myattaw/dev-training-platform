import type { QuestionSource } from '@pracstack/content-model';
import {
  blankFamily,
  choiceFamilyFor,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  ngTypes,
  renderFamily,
  scenarioFamily,
  throwsFamily,
  typeFamily,
} from './builders';

/*
 * Router questions. The checker renders the root component without a
 * bootstrap, so the router's initial navigation does not run on its own:
 * every runnable snippet navigates explicitly from the root component's
 * constructor (`inject(Router).navigateByUrl(...)`), and the routes are added
 * to the application through an exported `providers` array.
 */

// ---------------------------------------------------------------- ng-routes

export const routes: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-routes-basics',
    1,
    'Think about what each router piece is responsible for: configuration, placement, or links.',
    [
      {
        key: 'outlet',
        question: 'What does `<router-outlet />` in the root component’s template do?',
        correct: 'It marks where the router renders the component of the active route',
        wrong: [
          'It renders a list of links to every configured route',
          'It loads the route configuration from the server at startup',
          'It renders every routed component at once and hides the inactive ones',
        ],
        why: 'The outlet is a placeholder: when a route is activated, the router creates its component and inserts it right after the outlet element.',
      },
      {
        key: 'provide',
        question:
          'In a standalone Angular application, where is the route configuration registered?',
        correct:
          'With `provideRouter(routes)` in the application providers (usually `app.config.ts`)',
        wrong: [
          'With `RouterModule.forChild(routes)` in the `imports` of every component',
          'With a `[routes]` input on the `<router-outlet>` element',
          'With a `routes` property in the root component’s `@Component` metadata',
        ],
        why: '`provideRouter` registers the router and its configuration once, for the whole application. `RouterModule.forRoot`/`forChild` is the NgModule-based legacy way.',
      },
      {
        key: 'path',
        question: 'Which route definition matches the URL `/orders/history`?',
        correct: "`{ path: 'orders/history', component: OrderHistory }`",
        wrong: [
          "`{ path: '/orders/history', component: OrderHistory }`",
          "`{ url: 'orders/history', component: OrderHistory }`",
          "`{ path: 'orders/history', loadComponent: OrderHistory }`",
        ],
        why: 'Route paths are written without a leading slash (the router rejects one), and a path may span several segments. `loadComponent` expects a function that loads the component, not the class itself.',
      },
    ],
  ),
  ...renderFamily(
    'ng-routes-match',
    2,
    'Find the route whose `path` matches the URL; the outlet shows only that component.',
    [
      {
        key: 'static',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-home', template: '<p>Welcome</p>' })
export class Home {}
@Component({ selector: 'app-about', template: '<p>About us</p>' })
export class About {}
@Component({ selector: 'app-not-found', template: '<p>Page not found</p>' })
export class NotFound {}

const routes: Routes = [
  { path: '', component: Home },
  { path: 'about', component: About },
  { path: '**', component: NotFound },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>Shop</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/about'); }
}`,
        correct: 'Shop About us',
        wrong: ['Shop Welcome About us', 'Shop About us Page not found', 'Shop'],
        why: 'The router picks one route for the URL, `about`, and renders its component next to the outlet; the `h1` of the root component stays.',
      },
      {
        key: 'wildcard',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-home', template: '<p>Welcome</p>' })
export class Home {}
@Component({ selector: 'app-about', template: '<p>About us</p>' })
export class About {}
@Component({ selector: 'app-not-found', template: '<p>Page not found</p>' })
export class NotFound {}

const routes: Routes = [
  { path: '', component: Home },
  { path: 'about', component: About },
  { path: '**', component: NotFound },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>Shop</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/pricing'); }
}`,
        correct: 'Shop Page not found',
        wrong: ['Shop Welcome', 'Shop', 'Shop Welcome Page not found'],
        why: 'No route matches `pricing`, so the wildcard `**` route, which matches any URL, renders the not-found page. The empty path only matches the empty URL here.',
      },
      {
        key: 'redirect',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-home', template: '<p>Home</p>' })
export class Home {}

const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: Home },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet /><p>{{ router.url }}</p>' })
export class App {
  router = inject(Router);
  constructor() { this.router.navigateByUrl('/'); }
}`,
        correct: 'Home /home',
        wrong: ['Home /', '/home', '/'],
        why: 'The empty URL matches the redirect, so the router continues with `/home`: the `Home` component is shown and `router.url` reports the URL after the redirect.',
      },
    ],
  ),
  ...renderFamily(
    'ng-routes-links',
    2,
    'A `routerLink` click navigates inside the app: only the outlet’s content changes.',
    [
      {
        key: 'click',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterLink, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-home', template: '<p>Welcome</p>' })
export class Home {}
@Component({ selector: 'app-about', template: '<p>About us</p>' })
export class About {}

const routes: Routes = [{ path: '', component: Home }, { path: 'about', component: About }];
export const providers = [provideRouter(routes)];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: '<a routerLink="/">Home</a> <a routerLink="/about">About</a><router-outlet />',
})
export class App {
  constructor() { inject(Router).navigateByUrl('/'); }
}`,
        actions: [{ click: 'a', nth: 1 }],
        correct: 'Home About About us',
        wrong: ['Home About Welcome', 'About us', 'Home About Welcome About us'],
        why: 'The click on the second link navigates to `/about`; the links are part of the root template and stay, while the outlet now shows `About` instead of `Home`.',
      },
      {
        key: 'array',
        code: `import { Component, inject } from '@angular/core';
import { ActivatedRoute, provideRouter, Router, RouterLink, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-product', template: '<p>Product {{ id }}</p>' })
export class Product {
  id = inject(ActivatedRoute).snapshot.paramMap.get('id');
}
@Component({ selector: 'app-list', template: '<p>List</p>' })
export class List {}

const routes: Routes = [{ path: '', component: List }, { path: 'products/:id', component: Product }];
export const providers = [provideRouter(routes)];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: '<a [routerLink]="[\\'/products\\', top]">Top seller</a><router-outlet />',
})
export class App {
  top = 42;
  constructor() { inject(Router).navigateByUrl('/'); }
}`,
        actions: [{ click: 'a' }],
        correct: 'Top seller Product 42',
        wrong: ['Top seller List', 'Top seller Product top', 'Top seller Product'],
        why: "The link-parameters array `['/products', top]` builds the URL `/products/42` from the segments, so the product route matches with `id` = `42`.",
      },
    ],
  ),
  ...blankFamily(
    'ng-routes-config-blanks',
    2,
    'Redirect routes need a matching strategy; catch-all routes use a special path.',
    [
      {
        key: 'full',
        prompt: 'Complete the redirect so that only the empty URL redirects to `dashboard`.',
        template: `import { Component } from '@angular/core';
import { Routes } from '@angular/router';

@Component({ selector: 'app-dashboard', template: '<p>Dashboard</p>' })
export class Dashboard {}

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: '{{blank:match}}' },
  { path: 'dashboard', component: Dashboard },
];`,
        blanks: { match: ['full'] },
        why: "`pathMatch: 'full'` makes the redirect match only when the whole remaining URL is empty; with the default `'prefix'`, the empty path would match every URL.",
      },
      {
        key: 'wildcard',
        prompt: 'Complete the last route so that it catches every URL no other route matches.',
        template: `import { Component } from '@angular/core';
import { Routes } from '@angular/router';

@Component({ selector: 'app-home', template: '<p>Home</p>' })
export class Home {}
@Component({ selector: 'app-not-found', template: '<p>Not found</p>' })
export class NotFound {}

export const routes: Routes = [
  { path: '', component: Home },
  { path: '{{blank:path}}', component: NotFound },
];`,
        blanks: { path: ['**'] },
        why: 'The `**` path matches any URL. Because the router takes the first matching route, it must come last.',
      },
    ],
  ),
  ...renderFamily(
    'ng-routes-order',
    3,
    'The router tries routes from top to bottom and stops at the first one that matches.',
    [
      {
        key: 'wildcard-first',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-about', template: '<p>About us</p>' })
export class About {}
@Component({ selector: 'app-not-found', template: '<p>Page not found</p>' })
export class NotFound {}

const routes: Routes = [
  { path: '**', component: NotFound },
  { path: 'about', component: About },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/about'); }
}`,
        correct: 'Page not found',
        wrong: ['About us', 'About us Page not found', 'Page not found About us'],
        why: 'Route order matters: `**` matches every URL, and because it is listed first, `about` is never reached. Wildcard routes belong at the end.',
      },
      {
        key: 'param-before-static',
        code: `import { Component, inject } from '@angular/core';
import { ActivatedRoute, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-detail', template: '<p>Product {{ id }}</p>' })
export class ProductDetail {
  id = inject(ActivatedRoute).snapshot.paramMap.get('id');
}
@Component({ selector: 'app-new', template: '<p>New product form</p>' })
export class NewProduct {}

const routes: Routes = [
  { path: 'products/:id', component: ProductDetail },
  { path: 'products/new', component: NewProduct },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/products/new'); }
}`,
        correct: 'Product new',
        wrong: ['New product form', 'Product', 'Product :id'],
        why: '`:id` matches any single segment, including `new`, and that route comes first, so the detail page opens with `id` = `new`. Put static paths like `products/new` before parameterized ones.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-routes-config-errors',
    3,
    'The router validates its configuration when it is created (in development mode).',
    [
      {
        key: 'prefix-redirect',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-home', template: '<p>Home</p>' })
export class Home {}

const routes: Routes = [
  { path: '', redirectTo: 'home' },
  { path: 'home', component: Home },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/'); }
}`,
        error: 'Invalid configuration of route',
        correct: 'The router rejects the configuration: an empty-path redirect needs `pathMatch`',
        wrong: [
          'It shows `Home`: the redirect works as intended',
          'It redirects every URL to `home` forever, until the browser stops it',
          'It shows nothing, without any error',
        ],
        why: "With the default `'prefix'` matching, an empty path matches every URL, which is almost never intended, so the router refuses an empty-path redirect without `pathMatch` and asks for `'full'`.",
      },
      {
        key: 'leading-slash',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-about', template: '<p>About</p>' })
export class About {}

const routes: Routes = [{ path: '/about', component: About }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/about'); }
}`,
        error: 'path cannot start with a slash',
        correct: 'The router rejects the configuration because the path starts with a slash',
        wrong: [
          'It shows `About`: the leading slash is ignored',
          'It shows nothing, because `/about` only matches `//about`',
          'It compiles but logs a warning and shows `About`',
        ],
        why: "Paths in `Routes` are relative to the parent route and never start with `/`; the router throws `Invalid configuration of route '/about': path cannot start with a slash`.",
      },
      {
        key: 'component-and-redirect',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-home', template: '<p>Home</p>' })
export class Home {}

const routes: Routes = [
  { path: '', component: Home, redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: Home },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/'); }
}`,
        error: 'Invalid configuration of route',
        correct: 'The router rejects the route: `redirectTo` and `component` cannot be combined',
        wrong: [
          'It shows `Home` once, from the empty route, and skips the redirect',
          'It shows `Home` twice: once for each matching route',
          'It shows nothing, without any error',
        ],
        why: 'A route either redirects or renders something; a redirect route with a `component` is contradictory, so the router throws when it validates the configuration.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-routes-template-imports',
    3,
    'Router directives used in a template must be in the component’s `imports`; a plain attribute is not a binding.',
    [
      {
        key: 'outlet-missing',
        code: `import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  template: '<h1>Shop</h1><router-outlet />',
})
export class App {}`,
        compiles: false,
        why: '`router-outlet` is an unknown element unless `RouterOutlet` is in `imports`; standalone components only know what they import, and strict templates report it.',
      },
      {
        key: 'static-link',
        code: `import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<a routerLink="/about">About</a><router-outlet />',
})
export class App {}`,
        compiles: true,
        why: 'Without `RouterLink` imported, `routerLink="/about"` is just an unknown attribute, which is allowed, so it compiles, but the link does nothing. A common silent bug.',
      },
      {
        key: 'bound-link',
        code: `import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<a [routerLink]="[\\'/orders\\', 7]">Order</a><router-outlet />',
})
export class App {}`,
        compiles: false,
        why: "A property binding needs a matching input: `<a>` has no `routerLink` property, so without `RouterLink` in `imports` strict templates report `Can't bind to 'routerLink'`.",
      },
    ],
  ),
  ...logsFamily(
    'ng-routes-title',
    3,
    'The router sets the document title from the `title` of the deepest activated route that has one.',
    [
      {
        key: 'simple',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-orders-page', template: '<p>Orders</p>' })
export class OrdersPage {}

const routes: Routes = [{ path: 'orders', component: OrdersPage, title: 'Orders | Shop' }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-title-demo', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() {
    inject(Router).navigateByUrl('/orders').then(() => console.log(document.title));
  }
}`,
        correct: 'Orders | Shop',
        wrong: ['Orders', 'orders', 'Shop'],
        why: 'After a successful navigation the default `TitleStrategy` copies the route’s `title` to `document.title`.',
      },
      {
        key: 'no-title',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-cart-page', template: '<p>Cart</p>' })
export class CartPage {}
@Component({ selector: 'app-help-page', template: '<p>Help</p>' })
export class HelpPage {}

const routes: Routes = [
  { path: 'cart', component: CartPage, title: 'Cart' },
  { path: 'help', component: HelpPage },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-title-demo-2', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/cart')
      .then(() => this.router.navigateByUrl('/help'))
      .then(() => console.log(document.title));
  }
}`,
        correct: 'Cart',
        wrong: ['Help', 'help', 'undefined'],
        why: 'A route without `title` does not change the document title, so the previous page’s title stays. Give every route a title, or a custom `TitleStrategy` with a default.',
      },
    ],
  ),
  ...renderFamily(
    'ng-routes-active-links',
    4,
    '`routerLinkActive` uses prefix matching by default: a link is active when the URL starts with its path.',
    [
      {
        key: 'root-always',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterLink, RouterLinkActive, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-page', template: '' })
export class Page {}
const routes: Routes = [{ path: '', component: Page }, { path: 'orders', component: Page }];
export const providers = [provideRouter(routes)];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: \`
    <a routerLink="/" routerLinkActive #home="routerLinkActive">Home{{ home.isActive ? '*' : '' }}</a>
    <a routerLink="/orders" routerLinkActive #orders="routerLinkActive">Orders{{ orders.isActive ? '*' : '' }}</a>
    <router-outlet />\`,
})
export class App {
  constructor() { inject(Router).navigateByUrl('/orders'); }
}`,
        correct: 'Home* Orders*',
        wrong: ['Home Orders*', 'Home* Orders', 'Home Orders'],
        why: 'Every URL starts with `/`, so with the default subset matching the Home link counts as active on every page. Add `[routerLinkActiveOptions]="{ exact: true }"` to the root link.',
      },
      {
        key: 'exact-and-child',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterLink, RouterLinkActive, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-page', template: '' })
export class Page {}
const routes: Routes = [{ path: '', component: Page }, { path: 'orders/:id', component: Page }];
export const providers = [provideRouter(routes)];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: \`
    <a routerLink="/" routerLinkActive [routerLinkActiveOptions]="{ exact: true }" #home="routerLinkActive">Home{{ home.isActive ? '*' : '' }}</a>
    <a routerLink="/orders" routerLinkActive #orders="routerLinkActive">Orders{{ orders.isActive ? '*' : '' }}</a>
    <router-outlet />\`,
})
export class App {
  constructor() { inject(Router).navigateByUrl('/orders/7'); }
}`,
        correct: 'Home Orders*',
        wrong: ['Home* Orders*', 'Home Orders', 'Home* Orders'],
        why: 'The exact option keeps Home inactive on `/orders/7`, while the Orders link, with default prefix matching, stays active on its child URLs, as a navigation menu should.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-routes-debugging',
    4,
    'Ask whether Angular handles the URL at all, and in which order the routes are tried.',
    [
      {
        key: 'deep-link-404',
        scenario:
          'Navigating inside the deployed app works, but refreshing the browser on `/orders/42`, or opening that link from an email, shows the web server’s 404 page.',
        question: 'What is the fix?',
        correct:
          'Configure the server to answer unknown paths with `index.html`, so Angular’s router can handle the URL',
        wrong: [
          'Add a `**` wildcard route to the Angular route configuration',
          'Use `routerLink` instead of `href` for every link to orders',
          "Add `pathMatch: 'full'` to the `orders/:id` route",
        ],
        why: 'On a refresh the browser asks the server for `/orders/42`; only `index.html` loads Angular, so the server needs a fallback for client-side routes. A wildcard route cannot help because Angular never starts.',
      },
      {
        key: 'merged-wildcard',
        scenario:
          "The app's routes are built as `[...coreRoutes, ...reportRoutes]`. `coreRoutes` ends with `{ path: '**', component: NotFound }`. Every report URL shows the not-found page.",
        question: 'Why?',
        correct:
          'The wildcard from `coreRoutes` comes before the report routes, and the first match wins',
        wrong: [
          'Spread route arrays are not supported; routes must be one literal array',
          'The wildcard route is only matched after all lazy routes fail to load',
          "Report routes need `pathMatch: 'full'` to win over the wildcard",
        ],
        why: 'The router walks the array in order and `**` matches everything, so nothing after it is reachable. Keep the wildcard as the very last entry of the final array.',
      },
      {
        key: 'href-reload',
        scenario:
          'Clicking “Checkout” in the header loses the shopping cart that is held in a service; other links keep it. The header uses `<a href="/checkout">Checkout</a>`.',
        question: 'What causes it?',
        correct:
          '`href` makes the browser load the page again, which restarts the app; `routerLink` navigates without reloading',
        wrong: [
          'The checkout route destroys every service when it is activated',
          '`href` links skip the route guards, which clears the cart',
          'Header links are outside `<router-outlet>`, so they cannot navigate',
        ],
        why: 'A plain `href` triggers a full page load, so the app and all in-memory state start fresh. `routerLink` intercepts the click and lets the router change only the routed view.',
      },
    ],
  ),
  ...renderFamily(
    'ng-routes-redirect-details',
    5,
    'A redirect replaces the matched segments; the rest of the URL, and its query parameters, are kept.',
    [
      {
        key: 'prefix-remainder',
        code: `import { Component, inject } from '@angular/core';
import { ActivatedRoute, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-guide-page', template: '<p>Page {{ page }}</p>' })
export class GuidePage {
  page = inject(ActivatedRoute).snapshot.paramMap.get('page');
}

const routes: Routes = [
  { path: 'docs', redirectTo: 'guide' },
  { path: 'guide/:page', component: GuidePage },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet /><p>{{ router.url }}</p>' })
export class App {
  router = inject(Router);
  constructor() { this.router.navigateByUrl('/docs/install'); }
}`,
        correct: 'Page install /guide/install',
        wrong: ['/guide', 'Page install /docs/install', 'Page guide /guide/install'],
        why: 'With prefix matching, `docs` consumes the first segment and is replaced by `guide`; the remaining `install` segment is kept, so the URL becomes `/guide/install`.',
      },
      {
        key: 'query-kept',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-home', template: '<p>Home</p>' })
export class Home {}

const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: Home },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet /><p>{{ router.url }}</p>' })
export class App {
  router = inject(Router);
  constructor() { this.router.navigateByUrl('/?ref=newsletter'); }
}`,
        correct: 'Home /home?ref=newsletter',
        wrong: ['Home /home', 'Home /?ref=newsletter', '/?ref=newsletter'],
        why: 'A string redirect keeps the query parameters and fragment of the original URL, so campaign parameters like `ref` survive the redirect.',
      },
      {
        key: 'function',
        code: `import { Component, inject } from '@angular/core';
import { ActivatedRoute, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-item', template: '<p>Item {{ id }}</p>' })
export class Item {
  id = inject(ActivatedRoute).snapshot.paramMap.get('id');
}

const routes: Routes = [
  { path: 'legacy/item/:id', redirectTo: ({ params }) => 'items/' + params['id'] },
  { path: 'items/:id', component: Item },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet /><p>{{ router.url }}</p>' })
export class App {
  router = inject(Router);
  constructor() { this.router.navigateByUrl('/legacy/item/9'); }
}`,
        correct: 'Item 9 /items/9',
        wrong: ['Item :id /items/:id', 'Item 9 /legacy/item/9', '/legacy/item/9'],
        why: '`redirectTo` can be a function that receives the matched route data (params, query params) and returns the new URL, useful for mapping old URLs to new ones.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-route-params

export const routeParams: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-route-params-basics',
    1,
    'Path parameters are URL segments; query parameters come after `?`.',
    [
      {
        key: 'matches',
        question: "Which URL matches the route `{ path: 'users/:id', component: UserPage }`?",
        correct: '`/users/42`',
        wrong: ['`/users`', '`/users/42/edit`', '`/user/42`'],
        why: '`:id` stands for exactly one segment, so `users/:id` matches two segments starting with `users`; `/users/42/edit` has an extra segment.',
      },
      {
        key: 'query',
        question:
          'A search page is opened with `/search?q=shoes&page=2`. Where does the router expose `q` and `page`?',
        correct: 'In the query parameters (`queryParamMap`), not in the route’s path parameters',
        wrong: [
          'In `paramMap`, because every URL parameter is a path parameter',
          'Nowhere: the route must declare `search/:q/:page` to read them',
          'In the route’s `data` object, next to resolved data',
        ],
        why: 'Query parameters do not need to be declared in the route config; they are optional, shared by the whole URL, and read from `queryParamMap` (or bound to inputs).',
      },
    ],
  ),
  ...renderFamily(
    'ng-route-params-inputs',
    2,
    'With `withComponentInputBinding()`, path and query parameters are set on inputs with the same name.',
    [
      {
        key: 'path-and-query',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes, withComponentInputBinding } from '@angular/router';

@Component({ selector: 'app-product', template: '<p>Product {{ id() }}, tab {{ tab() }}</p>' })
export class ProductPage {
  id = input<string>();
  tab = input<string>();
}

const routes: Routes = [{ path: 'products/:id', component: ProductPage }];
export const providers = [provideRouter(routes, withComponentInputBinding())];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/products/7?tab=reviews'); }
}`,
        correct: 'Product 7, tab reviews',
        wrong: ['Product 7, tab', 'Product :id, tab reviews', 'Product , tab'],
        why: 'Input binding covers path parameters (`id`) and query parameters (`tab`); the router sets each input whose name matches a key.',
      },
      {
        key: 'no-feature',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-product', template: '<p>Product {{ id() ?? "unknown" }}</p>' })
export class ProductPage {
  id = input<string>();
}

const routes: Routes = [{ path: 'products/:id', component: ProductPage }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/products/7'); }
}`,
        correct: 'Product unknown',
        wrong: ['Product 7', 'Product :id', 'Product'],
        why: 'Route parameters are bound to inputs only when `withComponentInputBinding()` is passed to `provideRouter`; without it the input keeps its initial `undefined`.',
      },
      {
        key: 'data',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes, withComponentInputBinding } from '@angular/router';

@Component({ selector: 'app-list', template: '<p>{{ heading() }}: {{ status() }}</p>' })
export class OrderList {
  heading = input<string>();
  status = input<string>();
}

const routes: Routes = [{ path: 'orders', component: OrderList, data: { heading: 'Orders' } }];
export const providers = [provideRouter(routes, withComponentInputBinding())];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/orders?status=open'); }
}`,
        correct: 'Orders: open',
        wrong: ['Orders:', ': open', 'heading: status'],
        why: 'Besides path and query parameters, static route `data` (and resolved data) is bound to inputs too, so one input-based API covers everything the route provides.',
      },
    ],
  ),
  ...blankFamily(
    'ng-route-params-read',
    2,
    '`ActivatedRoute` has a snapshot and observables; maps are read with `get`.',
    [
      {
        key: 'snapshot',
        prompt:
          'Complete the code to read the `id` path parameter once, when the component is created.',
        template: `import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({ selector: 'app-invoice', template: '<p>Invoice {{ id }}</p>' })
export class InvoicePage {
  id = inject(ActivatedRoute).{{blank:snap}}.paramMap.get('id');
}`,
        blanks: { snap: ['snapshot'] },
        why: "`snapshot` holds the route state at the time it was read; `snapshot.paramMap.get('id')` returns the value or `null`.",
      },
      {
        key: 'query-map',
        prompt: 'Complete the code to follow the `q` query parameter as it changes.',
        template: `import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

@Component({ selector: 'app-search', imports: [AsyncPipe], template: '<p>{{ q$ | async }}</p>' })
export class SearchPage {
  q$ = inject(ActivatedRoute).{{blank:map}}.pipe(map((p) => p.get('q')));
}`,
        blanks: { map: ['queryParamMap'] },
        why: '`queryParamMap` is an observable of the query parameters; it emits again when they change while the component stays on screen.',
      },
      {
        key: 'binding',
        prompt: 'Complete the configuration so route parameters are bound to component inputs.',
        template: `import { ApplicationConfig } from '@angular/core';
import { provideRouter, Routes, withComponentInputBinding } from '@angular/router';

const routes: Routes = [];

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, {{blank:feature}}())],
};`,
        blanks: { feature: ['withComponentInputBinding'] },
        why: 'Router features are passed to `provideRouter` after the routes; `withComponentInputBinding()` turns on binding of params, query params and data to inputs.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-route-params-navigate-api',
    2,
    '`navigate` takes link segments plus options; `navigateByUrl` takes a complete URL.',
    [
      {
        key: 'build',
        question:
          'In a component, `productId` is `42`. Which call navigates to `/products/42?tab=reviews`?',
        correct: "`router.navigate(['/products', productId], { queryParams: { tab: 'reviews' } })`",
        wrong: [
          "`router.navigateByUrl(['/products', productId], { queryParams: { tab: 'reviews' } })`",
          "`router.navigate('/products/:id', { params: { id: productId, tab: 'reviews' } })`",
          "`router.navigate(['/products', productId, { tab: 'reviews' }])`",
        ],
        why: '`navigate` builds the URL from segments, and query parameters go in the `queryParams` option. An object inside the segments array would become matrix parameters (`;tab=reviews`).',
      },
      {
        key: 'by-url',
        question:
          'When is `router.navigateByUrl(...)` the natural choice over `router.navigate(...)`?',
        correct:
          'When you already have a complete URL, such as a saved `returnUrl` from a login redirect',
        wrong: [
          'When the target is relative to the current route',
          'When you need to add query parameters to the current URL',
          'When the URL contains a path parameter like `:id`',
        ],
        why: '`navigateByUrl` takes an absolute URL string or `UrlTree` as is; relative navigation (`relativeTo`) and `queryParamsHandling` are options of `navigate`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-route-params-reuse',
    3,
    'Navigating to the same route with another parameter reuses the component instance.',
    [
      {
        key: 'snapshot-stale',
        code: `import { Component, inject } from '@angular/core';
import { ActivatedRoute, provideRouter, Router, RouterLink, RouterOutlet, Routes } from '@angular/router';

@Component({
  selector: 'app-product',
  imports: [RouterLink],
  template: '<p>Product {{ id }}</p><a routerLink="/products/2">Next</a>',
})
export class ProductPage {
  id = inject(ActivatedRoute).snapshot.paramMap.get('id');
}

const routes: Routes = [{ path: 'products/:id', component: ProductPage }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/products/1'); }
}`,
        actions: [{ click: 'a' }],
        correct: 'Product 1 Next',
        wrong: ['Product 2 Next', 'Product Next', 'Product 1 Product 2 Next'],
        why: 'The router keeps the same `ProductPage` instance when only the parameter changes, and the snapshot was read once in the field initializer, so the page still shows 1.',
      },
      {
        key: 'observable',
        code: `import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { ActivatedRoute, provideRouter, Router, RouterLink, RouterOutlet, Routes } from '@angular/router';
import { map } from 'rxjs';

@Component({
  selector: 'app-product',
  imports: [RouterLink, AsyncPipe],
  template: '<p>Product {{ id$ | async }}</p><a routerLink="/products/2">Next</a>',
})
export class ProductPage {
  id$ = inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id')));
}

const routes: Routes = [{ path: 'products/:id', component: ProductPage }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/products/1'); }
}`,
        actions: [{ click: 'a' }],
        correct: 'Product 2 Next',
        wrong: ['Product 1 Next', 'Product Next', 'Product 1 Product 2 Next'],
        why: 'The component is reused, but `paramMap` emits the new parameters, so the observable (or an input bound by the router) follows the change.',
      },
      {
        key: 'input',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, Router, RouterLink, RouterOutlet, Routes, withComponentInputBinding } from '@angular/router';

@Component({
  selector: 'app-product',
  imports: [RouterLink],
  template: '<p>Product {{ id() }}</p><a routerLink="/products/2">Next</a>',
})
export class ProductPage {
  id = input<string>();
}

const routes: Routes = [{ path: 'products/:id', component: ProductPage }];
export const providers = [provideRouter(routes, withComponentInputBinding())];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/products/1'); }
}`,
        actions: [{ click: 'a' }],
        correct: 'Product 2 Next',
        wrong: ['Product 1 Next', 'Product Next', 'Product 1 Product 2 Next'],
        why: 'The router updates bound inputs on the reused component, so a signal input always reflects the current parameter, with no subscription needed.',
      },
    ],
  ),
  ...typeFamily(
    'ng-route-params-types',
    3,
    'Route parameters are strings in the URL, and may be missing.',
    [
      {
        key: 'get',
        code: `import { ActivatedRoute } from '@angular/router';

declare const route: ActivatedRoute;
const id = route.snapshot.paramMap.get('id');`,
        expression: 'id',
        correct: 'string | null',
        wrong: ['string', 'number | null', 'string | undefined'],
        why: '`ParamMap.get` returns the first value as a string, or `null` when the key is missing; numbers have to be converted by you.',
      },
      {
        key: 'param-map',
        code: `import { ActivatedRoute } from '@angular/router';

declare const route: ActivatedRoute;
const params = route.paramMap;`,
        expression: 'params',
        correct: 'Observable<ParamMap>',
        wrong: ['ParamMap', 'Observable<Params>', 'Signal<ParamMap>'],
        why: '`paramMap` is an observable that emits a `ParamMap` each time the parameters change; `snapshot.paramMap` is the plain current value.',
      },
      {
        key: 'navigate',
        code: `import { Router } from '@angular/router';

declare const router: Router;
const done = router.navigate(['/orders', 7]);`,
        expression: 'done',
        correct: 'Promise<boolean>',
        wrong: ['void', 'Promise<void>', 'Observable<boolean>'],
        why: 'Navigation is asynchronous: the promise resolves to `true` on success and `false` when a guard cancels it (and rejects on navigation errors).',
      },
    ],
    (code) => `${ngTypes(code)}\nimport type { ParamMap, Params } from '@angular/router';`,
  ),
  ...scenarioFamily(
    'ng-route-params-design',
    3,
    'Think about what must survive a reload or a shared link, and what happens when the component is reused.',
    [
      {
        key: 'shareable-filters',
        scenario:
          'Users of an order list want to send a colleague a link that opens the list with the same status filter and page. Today the filter lives in a component signal.',
        question: 'What is the best approach?',
        correct:
          'Keep the filter and page in query parameters and navigate with `queryParams` when they change',
        wrong: [
          'Store the filter in `localStorage` and read it when the list opens',
          'Move the filter into a root service so it outlives the component',
          'Add `status/:status/page/:page` path segments to every order route',
        ],
        why: 'Only state in the URL travels with a link and survives a reload. Query parameters suit optional, combinable filters; required identity (which order) belongs in the path.',
      },
      {
        key: 'stale-detail',
        scenario:
          'A product page has “Previous” and “Next” links to `/products/:id`. The URL changes when they are clicked, but the page keeps showing the first product. The id is read in the constructor from `route.snapshot`.',
        question: 'What is the most direct fix?',
        correct:
          'Read the id from an input bound by the router (or from `paramMap`), so changes on the reused component are seen',
        wrong: [
          'Use `href` instead of `routerLink` so the page is created again',
          "Add `pathMatch: 'full'` to the product route",
          'Call `router.navigateByUrl` instead of using `routerLink`',
        ],
        why: 'Same route, different parameter: the router reuses the component, so a one-time snapshot never updates. A reactive source (bound input or `paramMap`) reflects each change; a full reload would only hide the bug.',
      },
    ],
  ),
  ...logsFamily(
    'ng-route-params-query-handling',
    4,
    '`queryParamsHandling` decides what happens to the current query parameters.',
    [
      {
        key: 'default',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-qp-list-a', template: '' })
export class List {}
const routes: Routes = [{ path: 'list', component: List }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-qp-demo-a', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/list?page=2&sort=name')
      .then(() => this.router.navigate(['/list'], { queryParams: { page: 3 } }))
      .then(() => console.log(this.router.url));
  }
}`,
        correct: '/list?page=3',
        wrong: ['/list?page=3&sort=name', '/list?page=2&sort=name', '/list?sort=name&page=3'],
        why: 'By default a navigation replaces the query parameters with the ones you pass, so `sort` is dropped.',
      },
      {
        key: 'merge',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-qp-list-b', template: '' })
export class List {}
const routes: Routes = [{ path: 'list', component: List }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-qp-demo-b', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/list?page=2&sort=name')
      .then(() => this.router.navigate(['/list'], { queryParams: { page: 3 }, queryParamsHandling: 'merge' }))
      .then(() => console.log(this.router.url));
  }
}`,
        correct: '/list?page=3&sort=name',
        wrong: ['/list?page=3', '/list?page=2&sort=name', '/list?page=2&sort=name&page=3'],
        why: "`'merge'` keeps the current query parameters and overrides the ones you pass, so `page` changes and `sort` stays: the usual choice for pagination.",
      },
      {
        key: 'remove-key',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-qp-list-c', template: '' })
export class List {}
const routes: Routes = [{ path: 'list', component: List }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-qp-demo-c', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/list?page=2&sort=name')
      .then(() => this.router.navigate(['/list'], { queryParams: { page: null }, queryParamsHandling: 'merge' }))
      .then(() => console.log(this.router.url));
  }
}`,
        correct: '/list?sort=name',
        wrong: ['/list?page=null&sort=name', '/list?page=&sort=name', '/list?page=2&sort=name'],
        why: 'When merging, a `null` value removes that key, which is how you clear one filter while keeping the others.',
      },
    ],
  ),
  ...logsFamily(
    'ng-route-params-relative',
    4,
    'Without `relativeTo`, `navigate` resolves segments against the root, even when they look relative.',
    [
      {
        key: 'relative-to',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { ActivatedRoute, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-rel-order-a', template: '' })
export class OrderPage {
  router = inject(Router);
  constructor() {
    this.router.navigate(['edit'], { relativeTo: inject(ActivatedRoute) })
      .then(() => console.log(this.router.url));
  }
}
@Component({ selector: 'app-rel-other-a', template: '' })
export class Other {}

const routes: Routes = [{ path: 'orders/:id', component: OrderPage }, { path: '**', component: Other }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-rel-demo-a', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/orders/5'); }
}`,
        correct: '/orders/5/edit',
        wrong: ['/edit', '/orders/edit', '/orders/5'],
        why: 'With `relativeTo` set to the current route, `edit` is appended to that route’s URL, `/orders/5`.',
      },
      {
        key: 'no-relative-to',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-rel-order-b', template: '' })
export class OrderPage {
  router = inject(Router);
  constructor() {
    this.router.navigate(['edit']).then(() => console.log(this.router.url));
  }
}
@Component({ selector: 'app-rel-other-b', template: '' })
export class Other {}

const routes: Routes = [{ path: 'orders/:id', component: OrderPage }, { path: '**', component: Other }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-rel-demo-b', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/orders/5'); }
}`,
        correct: '/edit',
        wrong: ['/orders/5/edit', '/orders/edit', '/orders/5'],
        why: 'Unlike `routerLink`, which is relative to its route, `router.navigate` resolves from the root unless you pass `relativeTo`; the wildcard catches `/edit` here.',
      },
      {
        key: 'parent',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { ActivatedRoute, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-rel-order-c', template: '' })
export class OrderPage {
  router = inject(Router);
  constructor() {
    this.router.navigate(['../6'], { relativeTo: inject(ActivatedRoute) })
      .then(() => console.log(this.router.url));
  }
}
@Component({ selector: 'app-rel-other-c', template: '' })
export class Other {}

const routes: Routes = [{ path: 'orders/:id', component: OrderPage }, { path: '**', component: Other }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-rel-demo-c', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/orders/5'); }
}`,
        correct: '/orders/6',
        wrong: ['/6', '/orders/5/6', '/orders/5/../6'],
        why: '`..` goes up one segment from the route’s URL (`/orders/5` to `/orders`), then `6` is appended: a handy way to move to a sibling.',
      },
    ],
  ),
  ...renderFamily(
    'ng-route-params-strings',
    4,
    'Everything in a URL is text, whatever type the input declares.',
    [
      {
        key: 'string-plus',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes, withComponentInputBinding } from '@angular/router';

@Component({ selector: 'app-page', template: '<p>Next page: {{ (page() ?? 0) + 1 }}</p>' })
export class ResultsPage {
  page = input<number>();
}

const routes: Routes = [{ path: 'results', component: ResultsPage }];
export const providers = [provideRouter(routes, withComponentInputBinding())];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/results?page=7'); }
}`,
        correct: 'Next page: 71',
        wrong: ['Next page: 8', 'Next page: 1', 'Next page: NaN'],
        why: "The router sets the input to the string `'7'`; the `number` type is not checked at run time, so `+ 1` concatenates. Convert with a transform such as `numberAttribute`.",
      },
      {
        key: 'transform',
        code: `import { Component, inject, input, numberAttribute } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes, withComponentInputBinding } from '@angular/router';

@Component({ selector: 'app-page', template: '<p>Next page: {{ page() + 1 }}</p>' })
export class ResultsPage {
  page = input(1, { transform: numberAttribute });
}

const routes: Routes = [{ path: 'results', component: ResultsPage }];
export const providers = [provideRouter(routes, withComponentInputBinding())];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/results?page=7'); }
}`,
        correct: 'Next page: 8',
        wrong: ['Next page: 71', 'Next page: 2', 'Next page: NaN'],
        why: "The router sets inputs like a parent binding does, so the input’s `transform` runs: `numberAttribute` turns `'7'` into `7`.",
      },
    ],
  ),
  ...renderFamily(
    'ng-route-params-inheritance',
    5,
    'Check how child routes inherit their parents’ parameters in this Angular version.',
    [
      {
        key: 'always',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes, withComponentInputBinding } from '@angular/router';

@Component({ selector: 'app-team', imports: [RouterOutlet], template: '<h2>Team</h2><router-outlet />' })
export class TeamPage {}
@Component({ selector: 'app-member', template: '<p>{{ teamId() }}/{{ memberId() }}</p>' })
export class MemberPage {
  teamId = input<string>();
  memberId = input<string>();
}

const routes: Routes = [
  { path: 'teams/:teamId', component: TeamPage, children: [{ path: 'members/:memberId', component: MemberPage }] },
];
export const providers = [provideRouter(routes, withComponentInputBinding())];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/teams/t1/members/m9'); }
}`,
        correct: 'Team t1/m9',
        wrong: ['Team /m9', 'Team t1/', '/m9'],
        why: "In Angular 22 the default `paramsInheritanceStrategy` is `'always'`: a child route sees all its ancestors’ parameters, so `teamId` reaches the member page.",
      },
      {
        key: 'empty-only',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes, withComponentInputBinding, withRouterConfig } from '@angular/router';

@Component({ selector: 'app-team', imports: [RouterOutlet], template: '<h2>Team</h2><router-outlet />' })
export class TeamPage {}
@Component({ selector: 'app-member', template: '<p>{{ teamId() }}/{{ memberId() }}</p>' })
export class MemberPage {
  teamId = input<string>();
  memberId = input<string>();
}

const routes: Routes = [
  { path: 'teams/:teamId', component: TeamPage, children: [{ path: 'members/:memberId', component: MemberPage }] },
];
export const providers = [
  provideRouter(routes, withComponentInputBinding(), withRouterConfig({ paramsInheritanceStrategy: 'emptyOnly' })),
];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/teams/t1/members/m9'); }
}`,
        correct: 'Team /m9',
        wrong: ['Team t1/m9', 'Team t1/', '/m9'],
        why: "With the legacy `'emptyOnly'` strategy, a child with its own path and a parent with a component does not inherit the parent's parameters, so `teamId` stays `undefined`.",
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-route-guards

export const guards: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-route-guards-basics',
    1,
    'A guard answers one question for one navigation: may it continue, or where should it go instead?',
    [
      {
        key: 'false',
        question: 'A `canActivate` guard returns `false`. What happens to the navigation?',
        correct: 'It is canceled, and the user stays on the page they were on',
        wrong: [
          'The route’s component is created but hidden',
          'The router tries the next route with the same path',
          'The router shows the wildcard `**` route instead',
        ],
        why: '`false` cancels the navigation: the URL and the current page stay. To send the user elsewhere, return a `UrlTree` or a `RedirectCommand`.',
      },
      {
        key: 'deactivate',
        question: 'Which guard fits “warn before leaving a form with unsaved changes”?',
        correct: '`canDeactivate`, which receives the component that is being left',
        wrong: [
          '`canActivate` on every route the user might go to next',
          '`canMatch` on the form’s route',
          'A resolver that returns `false` while the form is dirty',
        ],
        why: '`canDeactivate` runs when the user navigates away from the route and gets the component instance, so it can check its dirty state and ask for confirmation.',
      },
    ],
  ),
  ...renderFamily(
    'ng-route-guards-outcome',
    2,
    'Follow the guard’s return value: `true` continues, `false` cancels, a `UrlTree` redirects.',
    [
      {
        key: 'false',
        code: `import { Component, inject } from '@angular/core';
import { CanActivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-admin', template: '<p>Admin</p>' })
export class AdminPage {}

const adminGuard: CanActivateFn = () => false;
const routes: Routes = [{ path: 'admin', component: AdminPage, canActivate: [adminGuard] }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>Shop</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/admin'); }
}`,
        correct: 'Shop',
        wrong: ['Shop Admin', 'Admin', 'Shop Page not found'],
        why: 'The guard cancels the navigation, so no route is activated and the outlet stays empty; only the root template is shown.',
      },
      {
        key: 'url-tree',
        code: `import { Component, inject } from '@angular/core';
import { CanActivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-admin', template: '<p>Admin</p>' })
export class AdminPage {}
@Component({ selector: 'app-login', template: '<p>Please sign in</p>' })
export class LoginPage {}

const adminGuard: CanActivateFn = () => inject(Router).parseUrl('/login');
const routes: Routes = [
  { path: 'admin', component: AdminPage, canActivate: [adminGuard] },
  { path: 'login', component: LoginPage },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>Shop</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/admin'); }
}`,
        correct: 'Shop Please sign in',
        wrong: ['Shop', 'Shop Admin', 'Shop Admin Please sign in'],
        why: 'Returning a `UrlTree` cancels the current navigation and starts a new one to that URL, so the login page is shown instead of the admin page.',
      },
      {
        key: 'service',
        code: `import { Component, inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class Auth {
  readonly user = signal<string | null>('ada');
}
@Component({ selector: 'app-account', template: '<p>Account of {{ auth.user() }}</p>' })
export class AccountPage { auth = inject(Auth); }

const signedIn: CanActivateFn = () => inject(Auth).user() !== null || inject(Router).parseUrl('/');
const routes: Routes = [{ path: 'account', component: AccountPage, canActivate: [signedIn] }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>Shop</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/account'); }
}`,
        correct: 'Shop Account of ada',
        wrong: ['Shop', 'Shop Account of', 'Shop Account of null'],
        why: 'Functional guards run in an injection context, so they can `inject` services. A user is signed in, so the guard returns `true` and the account page opens.',
      },
    ],
  ),
  ...blankFamily(
    'ng-route-guards-write',
    2,
    'A functional guard is typed with its `…Fn` type and listed in the route’s guard array.',
    [
      {
        key: 'type',
        prompt: 'Complete the type of this guard.',
        template: `import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const loggedIn: {{blank:type}} = () => {
  const signedIn = localStorage.getItem('token') !== null;
  return signedIn || inject(Router).parseUrl('/login');
};`,
        blanks: { type: ['CanActivateFn'] },
        why: '`CanActivateFn` describes a guard function that receives the route snapshot and router state and returns `boolean`, `UrlTree` or `RedirectCommand`, possibly asynchronously.',
      },
      {
        key: 'url-tree',
        prompt:
          'Complete the guard so that it redirects to `/login` with a `UrlTree` built from link segments.',
        template: `import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const loggedIn: CanActivateFn = () => {
  const signedIn = localStorage.getItem('token') !== null;
  return signedIn || inject(Router).{{blank:method}}(['/login']);
};`,
        blanks: { method: ['createUrlTree'] },
        why: '`createUrlTree` builds a `UrlTree` from link segments, like `navigate` does; `parseUrl` does the same from a URL string.',
      },
      {
        key: 'route-key',
        prompt: 'Complete the route so the guard runs before the settings page is activated.',
        template: `import { Component } from '@angular/core';
import { CanActivateFn, Routes } from '@angular/router';

@Component({ selector: 'app-settings', template: '<p>Settings</p>' })
export class SettingsPage {}
const loggedIn: CanActivateFn = () => true;

export const routes: Routes = [{ path: 'settings', component: SettingsPage, {{blank:key}}: [loggedIn] }];`,
        blanks: { key: ['canActivate'] },
        why: '`canActivate` takes an array of guards; all of them must allow the navigation before the component is activated.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-route-guards-return-types',
    3,
    'A guard returns `boolean`, `UrlTree` or `RedirectCommand`, directly or as an Observable or Promise.',
    [
      {
        key: 'string',
        code: `import { CanActivateFn } from '@angular/router';

export const loggedIn: CanActivateFn = () => {
  return localStorage.getItem('token') ? true : '/login';
};`,
        compiles: false,
        why: "A URL string is not a valid guard result; redirects must be a `UrlTree` (`router.parseUrl('/login')`) or a `RedirectCommand`.",
      },
      {
        key: 'observable',
        code: `import { inject, Injectable } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { map, Observable, of } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Session {
  user(): Observable<string | null> { return of('ada'); }
}

export const loggedIn: CanActivateFn = () =>
  inject(Session).user().pipe(map((user) => user !== null));`,
        compiles: true,
        why: 'Guards may be asynchronous: an `Observable<boolean>` is fine, and the router uses its first emitted value.',
      },
      {
        key: 'deactivate-component',
        code: `import { Component, signal } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

@Component({ selector: 'app-editor', template: '<textarea></textarea>' })
export class Editor {
  readonly dirty = signal(false);
}

export const unsaved: CanDeactivateFn<Editor> = (editor) =>
  !editor.isDirty() || confirm('Discard changes?');`,
        compiles: false,
        why: '`CanDeactivateFn<Editor>` types the first argument as the `Editor` instance, so the compiler rejects `isDirty`, which does not exist; it would be `editor.dirty()`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-route-guards-deactivate',
    3,
    '`canDeactivate` runs only when the route is really left, and `false` keeps the user where they are.',
    [
      {
        key: 'dirty',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { CanDeactivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-cd-edit-a', template: '<p>Edit</p>' })
export class EditPage { dirty = true; }
@Component({ selector: 'app-cd-home-a', template: '<p>Home</p>' })
export class HomePage {}

const unsaved: CanDeactivateFn<EditPage> = (page) => !page.dirty;
const routes: Routes = [
  { path: 'edit', component: EditPage, canDeactivate: [unsaved] },
  { path: 'home', component: HomePage },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-cd-demo-a', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/edit')
      .then(() => this.router.navigateByUrl('/home'))
      .then((ok) => console.log(ok, this.router.url));
  }
}`,
        correct: 'false /edit',
        wrong: ['true /home', 'false /home', 'true /edit'],
        why: 'The page is dirty, so the guard returns `false`: the navigation promise resolves to `false` and the router stays on `/edit`.',
      },
      {
        key: 'clean',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { CanDeactivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-cd-edit-b', template: '<p>Edit</p>' })
export class EditPage { dirty = false; }
@Component({ selector: 'app-cd-home-b', template: '<p>Home</p>' })
export class HomePage {}

const unsaved: CanDeactivateFn<EditPage> = (page) => !page.dirty;
const routes: Routes = [
  { path: 'edit', component: EditPage, canDeactivate: [unsaved] },
  { path: 'home', component: HomePage },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-cd-demo-b', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/edit')
      .then(() => this.router.navigateByUrl('/home'))
      .then((ok) => console.log(ok, this.router.url));
  }
}`,
        correct: 'true /home',
        wrong: ['false /edit', 'false /home', 'true /edit'],
        why: 'Nothing is unsaved, the guard returns `true`, and the navigation to `/home` succeeds.',
      },
      {
        key: 'same-route',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { CanDeactivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-cd-edit-c', template: '<p>Edit</p>' })
export class EditPage { dirty = true; }

const unsaved: CanDeactivateFn<EditPage> = (page) => !page.dirty;
const routes: Routes = [{ path: 'edit', component: EditPage, canDeactivate: [unsaved] }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-cd-demo-c', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/edit')
      .then(() => this.router.navigateByUrl('/edit?tab=notes'))
      .then((ok) => console.log(ok, this.router.url));
  }
}`,
        correct: 'true /edit?tab=notes',
        wrong: ['false /edit', 'true /edit', 'false /edit?tab=notes'],
        why: 'Only a query parameter changes, so the `edit` route is not left and, with the default `runGuardsAndResolvers`, its guards do not run again; the navigation succeeds.',
      },
    ],
  ),
  ...renderFamily(
    'ng-route-guards-resolvers',
    3,
    'A resolver’s value is available once the route activates, under the key used in `resolve`.',
    [
      {
        key: 'input',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, ResolveFn, Router, RouterOutlet, Routes, withComponentInputBinding } from '@angular/router';

const customer: ResolveFn<string> = (route) => 'Customer #' + route.paramMap.get('id');

@Component({ selector: 'app-customer', template: '<p>{{ customer() }}</p>' })
export class CustomerPage {
  customer = input<string>();
}

const routes: Routes = [{ path: 'customers/:id', component: CustomerPage, resolve: { customer } }];
export const providers = [provideRouter(routes, withComponentInputBinding())];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/customers/12'); }
}`,
        correct: 'Customer #12',
        wrong: ['Customer #null', 'Customer #:id', '12'],
        why: 'The resolver reads the parameter from the route snapshot it receives; its result is stored under `customer` and, with input binding, set on the `customer` input.',
      },
      {
        key: 'data',
        code: `import { Component, inject } from '@angular/core';
import { ActivatedRoute, provideRouter, ResolveFn, Router, RouterOutlet, Routes } from '@angular/router';

const plan: ResolveFn<string> = () => new Promise((resolve) => setTimeout(() => resolve('Pro'), 20));

@Component({ selector: 'app-billing', template: '<p>Plan: {{ plan }}</p>' })
export class BillingPage {
  plan = inject(ActivatedRoute).snapshot.data['plan'];
}

const routes: Routes = [{ path: 'billing', component: BillingPage, resolve: { plan } }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/billing'); }
}`,
        correct: 'Plan: Pro',
        wrong: ['Plan:', 'Plan: undefined', 'Plan: [object Promise]'],
        why: 'The router waits for the resolver’s promise before it activates the route, so the data is already in `snapshot.data` when the component is created.',
      },
      {
        key: 'redirect',
        code: `import { Component, inject, input } from '@angular/core';
import { provideRouter, RedirectCommand, ResolveFn, Router, RouterOutlet, Routes, withComponentInputBinding } from '@angular/router';

const names: Record<string, string> = { '1': 'Ada' };
const user: ResolveFn<string> = (route) =>
  names[route.paramMap.get('id') ?? ''] ?? new RedirectCommand(inject(Router).parseUrl('/missing'));

@Component({ selector: 'app-user', template: '<p>User {{ user() }}</p>' })
export class UserPage { user = input<string>(); }
@Component({ selector: 'app-missing', template: '<p>No such user</p>' })
export class Missing {}

const routes: Routes = [{ path: 'users/:id', component: UserPage, resolve: { user } }, { path: 'missing', component: Missing }];
export const providers = [provideRouter(routes, withComponentInputBinding())];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/users/7'); }
}`,
        correct: 'No such user',
        wrong: ['User', 'User undefined', 'User 7'],
        why: 'A resolver can return a `RedirectCommand` instead of data: the navigation is redirected, which is a clean way to handle a missing record.',
      },
    ],
  ),
  ...renderFamily(
    'ng-route-guards-can-match',
    4,
    '`canMatch` decides whether the route counts as a match at all; `canActivate` runs after a route has matched.',
    [
      {
        key: 'fallthrough',
        code: `import { Component, inject } from '@angular/core';
import { CanMatchFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-admin-dash', template: '<p>Admin dashboard</p>' })
export class AdminDashboard {}
@Component({ selector: 'app-user-dash', template: '<p>User dashboard</p>' })
export class UserDashboard {}

const isAdmin: CanMatchFn = () => false;
const routes: Routes = [
  { path: 'dashboard', component: AdminDashboard, canMatch: [isAdmin] },
  { path: 'dashboard', component: UserDashboard },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/dashboard'); }
}`,
        correct: 'App User dashboard',
        wrong: ['App Admin dashboard', 'App', 'App Admin dashboard User dashboard'],
        why: 'When `canMatch` returns `false`, the router treats the route as not matching and keeps looking, so the second `dashboard` route is used.',
      },
      {
        key: 'can-activate',
        code: `import { Component, inject } from '@angular/core';
import { CanActivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-admin-dash', template: '<p>Admin dashboard</p>' })
export class AdminDashboard {}
@Component({ selector: 'app-user-dash', template: '<p>User dashboard</p>' })
export class UserDashboard {}

const isAdmin: CanActivateFn = () => false;
const routes: Routes = [
  { path: 'dashboard', component: AdminDashboard, canActivate: [isAdmin] },
  { path: 'dashboard', component: UserDashboard },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/dashboard'); }
}`,
        correct: 'App',
        wrong: ['App User dashboard', 'App Admin dashboard', 'App Admin dashboard User dashboard'],
        why: 'The first route already matched; `canActivate` returning `false` cancels the whole navigation instead of falling through to the next route.',
      },
      {
        key: 'all-rejected',
        code: `import { Component, inject } from '@angular/core';
import { CanMatchFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-reports', template: '<p>Reports</p>' })
export class Reports {}
@Component({ selector: 'app-not-found', template: '<p>Not found</p>' })
export class NotFound {}

const hasFeature: CanMatchFn = () => false;
const routes: Routes = [
  { path: 'reports', component: Reports, canMatch: [hasFeature] },
  { path: '**', component: NotFound },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/reports'); }
}`,
        correct: 'App Not found',
        wrong: ['App Reports', 'App', 'App Reports Not found'],
        why: 'The feature route does not match for this user, so matching continues and ends at the wildcard: the user cannot tell the hidden route exists.',
      },
    ],
  ),
  ...logsFamily(
    'ng-route-guards-sequence',
    4,
    'Guards run first, resolvers only after every guard has allowed the navigation, then the component is created.',
    [
      {
        key: 'allowed',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { CanActivateFn, provideRouter, ResolveFn, Router, RouterOutlet, Routes } from '@angular/router';

const guard: CanActivateFn = () => { console.log('guard'); return true; };
const data: ResolveFn<number> = () => { console.log('resolve'); return 1; };

@Component({ selector: 'app-seq-page-a', template: '' })
export class Page { constructor() { console.log('component'); } }

const routes: Routes = [{ path: 'page', component: Page, canActivate: [guard], resolve: { data } }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-seq-demo-a', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/page'); }
}`,
        correct: 'guard, resolve, component',
        wrong: [
          'resolve, guard, component',
          'component, guard, resolve',
          'guard, component, resolve',
        ],
        why: 'The router checks guards, then runs resolvers, and only creates the component once the data is ready.',
      },
      {
        key: 'denied',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { CanActivateFn, provideRouter, ResolveFn, Router, RouterOutlet, Routes } from '@angular/router';

const guard: CanActivateFn = () => { console.log('guard'); return false; };
const data: ResolveFn<number> = () => { console.log('resolve'); return 1; };

@Component({ selector: 'app-seq-page-b', template: '' })
export class Page { constructor() { console.log('component'); } }

const routes: Routes = [{ path: 'page', component: Page, canActivate: [guard], resolve: { data } }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-seq-demo-b', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/page'); }
}`,
        correct: 'guard',
        wrong: ['guard, resolve', 'guard, resolve, component', 'resolve, guard'],
        why: 'A rejected guard stops the navigation before resolvers run, so no data is fetched for a page the user may not open.',
      },
      {
        key: 'parent-child',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { CanActivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

const parent: CanActivateFn = () => { console.log('parent'); return true; };
const child: CanActivateFn = () => { console.log('child'); return true; };

@Component({ selector: 'app-seq-shell-c', imports: [RouterOutlet], template: '<router-outlet />' })
export class Shell {}
@Component({ selector: 'app-seq-page-c', template: '' })
export class Page {}

const routes: Routes = [
  { path: 'admin', component: Shell, canActivate: [parent], children: [{ path: 'users', component: Page, canActivate: [child] }] },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-seq-demo-c', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/admin/users'); }
}`,
        correct: 'parent, child',
        wrong: ['child, parent', 'parent', 'child'],
        why: '`canActivate` guards are checked from the top of the route tree down, so a guard on the parent protects every child and runs first.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-route-guards-design',
    4,
    'Consider what the guard really protects, and how a redirect should leave the guard.',
    [
      {
        key: 'not-security',
        scenario:
          "An admin page is protected by a `canActivate` guard that checks `user.role === 'admin'`. A security review asks whether this is enough to protect the admin data.",
        question: 'What is the right answer?',
        correct:
          'No: guards only shape the UI; the API must check the user’s permissions on every request',
        wrong: [
          'Yes, if the guard is a `canMatch` guard instead of `canActivate`',
          'Yes, because guards run before any admin code is downloaded',
          'Yes, as long as the guard reads the role from a signed JWT',
        ],
        why: 'Everything in the browser can be changed by the user: guards improve the experience, but authorization must be enforced on the server.',
      },
      {
        key: 'navigate-inside',
        scenario:
          "A guard does `router.navigate(['/login']); return false;` when the user is signed out. Sometimes users end up on the wrong page, and redirects from several guards race each other.",
        question: 'What is the better way to redirect from a guard?',
        correct:
          'Return a `UrlTree` (or a `RedirectCommand`) and let the router perform the redirect',
        wrong: [
          'Call `router.navigateByUrl` instead of `router.navigate`',
          'Wrap the `navigate` call in `setTimeout` so it runs after the guard',
          'Return `true` and redirect from the component’s constructor',
        ],
        why: 'Returning the redirect target lets the router cancel the current navigation and start the redirect itself, with clear priority when several guards redirect.',
      },
    ],
  ),
  ...logsFamily(
    'ng-route-guards-async-redirect',
    5,
    'Follow the navigation promise and the browser URL separately: a redirect is a new navigation.',
    [
      {
        key: 'skip-location',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { CanActivateFn, provideRouter, RedirectCommand, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-rc-page-a', template: '' })
export class Page {}

const signedIn: CanActivateFn = () =>
  new RedirectCommand(inject(Router).parseUrl('/login'), { skipLocationChange: true });
const routes: Routes = [
  { path: 'home', component: Page },
  { path: 'account', component: Page, canActivate: [signedIn] },
  { path: 'login', component: Page },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-rc-demo-a', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/home')
      .then(() => this.router.navigateByUrl('/account'))
      .then(() => console.log(this.router.url, location.pathname));
  }
}`,
        correct: '/login /home',
        wrong: ['/login /login', '/account /account', '/home /home'],
        why: 'The redirect is performed, so the router is at `/login`, but `skipLocationChange` does not write it to the browser: the address bar still shows the last committed URL, `/home`.',
      },
      {
        key: 'inject-before-await',
        component: 'App',
        code: `import { Component, inject } from '@angular/core';
import { CanActivateFn, provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-rc-page-b', template: '' })
export class Page {}

const signedIn: CanActivateFn = async () => {
  const router = inject(Router);
  await new Promise((resolve) => setTimeout(resolve, 20));
  return router.parseUrl('/login');
};
const routes: Routes = [
  { path: 'account', component: Page, canActivate: [signedIn] },
  { path: 'login', component: Page },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-rc-demo-b', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() {
    this.router.navigateByUrl('/account').then((ok) => console.log(ok, this.router.url));
  }
}`,
        correct: 'true /login',
        wrong: ['false /login', 'true /account', 'false /account'],
        why: 'The router waits for the async guard; its `UrlTree` replaces the navigation, and the original promise resolves with the redirect’s result. Note that `inject` is called before the `await`: after it, the injection context is gone.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-route-guards-choices',
    5,
    'Think about what each value means to the router, and when each guard runs relative to matching and loading.',
    [
      {
        key: 'redirect-results',
        question:
          'Inside a `CanActivateFn` (with `const router = inject(Router)`), which return values send a signed-out user to `/login`?',
        options: [
          "`router.parseUrl('/login')`",
          "`new RedirectCommand(router.parseUrl('/login'))`",
          "`of(router.createUrlTree(['/login']))`",
          "`'/login'`",
          "`{ redirectTo: '/login' }`",
        ],
        correct: [
          "`router.parseUrl('/login')`",
          "`new RedirectCommand(router.parseUrl('/login'))`",
          "`of(router.createUrlTree(['/login']))`",
        ],
        why: 'A `UrlTree` or `RedirectCommand` redirects, also when wrapped in an Observable or Promise. Strings and route-like objects are not guard results and do not compile.',
      },
      {
        key: 'download',
        question:
          'Admin routes use `loadChildren`, without preloading. Which of these on the admin route keep the admin code from being downloaded for users who may not enter?',
        options: [
          '`canMatch`',
          '`canActivate`',
          '`canActivateChild`',
          '`canDeactivate`',
          'A resolver',
        ],
        correct: ['`canMatch`'],
        why: '`canMatch` runs while the router matches routes, before `loadChildren` is called. `canActivate`, `canActivateChild` and resolvers run after matching, when the children are already loaded.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-lazy-loading

export const lazyLoading: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-lazy-loading-basics',
    1,
    'Lazy loading is about when the browser downloads a feature’s code.',
    [
      {
        key: 'purpose',
        question: 'What does `loadComponent` on a route achieve?',
        correct:
          'The component’s code goes into a separate chunk that is downloaded the first time the route is visited',
        wrong: [
          'The component is created again on every visit instead of being reused',
          'The component is rendered on the server and sent to the browser as HTML',
          'The component is downloaded at startup but rendered only when visible',
        ],
        why: 'A dynamic `import()` lets the build split the component into its own file, so the initial bundle is smaller and the feature loads on demand.',
      },
      {
        key: 'static-import',
        question:
          "`app.routes.ts` has `import { Reports } from './reports/reports';` at the top and the route `{ path: 'reports', loadComponent: () => import('./reports/reports').then((m) => m.Reports) }`. Is `Reports` lazy loaded?",
        correct: 'No: the static import at the top already puts `Reports` into the main bundle',
        wrong: [
          'Yes: `loadComponent` always creates a separate chunk',
          'Yes, but only in production builds',
          'No, because `loadComponent` needs a default export',
        ],
        why: 'A chunk can only be split off when nothing imports the file statically. One leftover `import` (for example to use the class as a type) silently undoes lazy loading.',
      },
    ],
  ),
  ...renderFamily(
    'ng-lazy-loading-children',
    2,
    'Child routes render inside the parent component’s own `<router-outlet>`.',
    [
      {
        key: 'nested',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-settings', imports: [RouterOutlet], template: '<h2>Settings</h2><router-outlet />' })
export class Settings {}
@Component({ selector: 'app-profile', template: '<p>Profile</p>' })
export class Profile {}

const routes: Routes = [
  { path: 'settings', component: Settings, children: [{ path: 'profile', component: Profile }] },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/settings/profile'); }
}`,
        correct: 'App Settings Profile',
        wrong: ['App Profile', 'App Settings', 'Settings Profile'],
        why: 'The root outlet shows `Settings`, and the outlet inside `Settings` shows the child `Profile`: one outlet per level of the route tree.',
      },
      {
        key: 'no-outlet',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-settings', template: '<h2>Settings</h2>' })
export class Settings {}
@Component({ selector: 'app-profile', template: '<p>Profile</p>' })
export class Profile {}

const routes: Routes = [
  { path: 'settings', component: Settings, children: [{ path: 'profile', component: Profile }] },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/settings/profile'); }
}`,
        correct: 'App Settings',
        wrong: ['App Settings Profile', 'App Profile', 'App'],
        why: 'The navigation succeeds, but `Settings` has no outlet, so there is nowhere to render the child. A frequent cause of “my child route shows nothing”.',
      },
      {
        key: 'default-child',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-settings', imports: [RouterOutlet], template: '<h2>Settings</h2><router-outlet />' })
export class Settings {}
@Component({ selector: 'app-overview', template: '<p>Overview</p>' })
export class Overview {}
@Component({ selector: 'app-profile', template: '<p>Profile</p>' })
export class Profile {}

const routes: Routes = [
  { path: 'settings', component: Settings, children: [
    { path: '', component: Overview },
    { path: 'profile', component: Profile },
  ] },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/settings'); }
}`,
        correct: 'App Settings Overview',
        wrong: ['App Settings', 'App Settings Overview Profile', 'App Overview'],
        why: 'The empty-path child matches when nothing follows `settings`, so it acts as the default page of the section.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-lazy-loading-syntax',
    2,
    'The router needs a function it can call later; the function returns the dynamic import.',
    [
      {
        key: 'named',
        question:
          '`./admin/admin-page.ts` contains `export class AdminPage {}`. Which route lazy loads it?',
        correct:
          "`{ path: 'admin', loadComponent: () => import('./admin/admin-page').then((m) => m.AdminPage) }`",
        wrong: [
          "`{ path: 'admin', loadComponent: import('./admin/admin-page').then((m) => m.AdminPage) }`",
          "`{ path: 'admin', component: () => import('./admin/admin-page').then((m) => m.AdminPage) }`",
          "`{ path: 'admin', loadComponent: './admin/admin-page#AdminPage' }`",
        ],
        why: '`loadComponent` takes a function, so the import only starts when the route is visited; calling `import()` directly would start loading at startup. String paths are long removed.',
      },
      {
        key: 'default',
        question:
          '`./admin/admin-page.ts` contains `export default class AdminPage {}`. Which is the shortest correct `loadComponent`?',
        correct: "`loadComponent: () => import('./admin/admin-page')`",
        wrong: [
          "`loadComponent: () => import('./admin/admin-page').default`",
          "`loadComponent: () => import('./admin/admin-page').then((m) => m.AdminPage)`",
          "`loadComponent: () => import('./admin/admin-page', { default: true })`",
        ],
        why: 'The router unwraps a module’s `default` export itself, so the promise from `import()` can be returned as is. `import()` returns a promise, which has no `default` property.',
      },
      {
        key: 'children',
        question:
          '`./admin/admin.routes.ts` contains `export default [ … ] satisfies Routes;`. Which route lazy loads that whole section?',
        correct: "`{ path: 'admin', loadChildren: () => import('./admin/admin.routes') }`",
        wrong: [
          "`{ path: 'admin', loadComponent: () => import('./admin/admin.routes') }`",
          "`{ path: 'admin', children: () => import('./admin/admin.routes') }`",
          "`{ path: 'admin', loadChildren: import('./admin/admin.routes') }`",
        ],
        why: '`loadChildren` loads a route array (here the default export) and mounts it under `admin`; `loadComponent` loads a single component, and `children` expects a plain array.',
      },
    ],
  ),
  ...blankFamily(
    'ng-lazy-loading-blanks',
    2,
    'Route arrays are loaded with one key; preloading is a router feature passed to `provideRouter`.',
    [
      {
        key: 'load-children',
        prompt:
          "Complete the route so the report routes are loaded on demand (the `Promise` stands in for `import('./reports/reports.routes')`).",
        template: `import { Component } from '@angular/core';
import { Routes } from '@angular/router';

@Component({ selector: 'app-report-list', template: '<p>Reports</p>' })
export class ReportList {}
const reportRoutes: Routes = [{ path: '', component: ReportList }];

export const routes: Routes = [
  { path: 'reports', {{blank:key}}: () => Promise.resolve({ default: reportRoutes }) },
];`,
        blanks: { key: ['loadChildren'] },
        why: '`loadChildren` accepts a function returning routes, directly or as a module whose `default` export is the array.',
      },
      {
        key: 'preloading',
        prompt:
          'Complete the configuration so lazy routes are downloaded in the background after startup.',
        template: `import { ApplicationConfig } from '@angular/core';
import { PreloadAllModules, provideRouter, Routes, withPreloading } from '@angular/router';

const routes: Routes = [];

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes, {{blank:feature}}(PreloadAllModules))],
};`,
        blanks: { feature: ['withPreloading'] },
        why: '`withPreloading` takes a preloading strategy; `PreloadAllModules` fetches every lazy route once the first navigation has finished, so later visits are instant.',
      },
    ],
  ),
  ...renderFamily(
    'ng-lazy-loading-render',
    3,
    'Lazy routes behave like eager ones once loaded; only the moment of loading differs.',
    [
      {
        key: 'component',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-reports', template: '<p>Reports</p>' })
export default class Reports {}

const routes: Routes = [
  // The Promise stands in for import('./reports'), a module with a default export.
  { path: 'reports', loadComponent: () => Promise.resolve({ default: Reports }) },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/reports'); }
}`,
        correct: 'App Reports',
        wrong: ['App', 'Reports', 'App [object Object]'],
        why: 'The router waits for the loader, unwraps the `default` export, and renders the component in the outlet as if it had been declared with `component`.',
      },
      {
        key: 'children',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-users', template: '<p>Users</p>' })
export class Users {}
@Component({ selector: 'app-admin-home', template: '<p>Admin home</p>' })
export class AdminHome {}
const adminRoutes: Routes = [{ path: '', component: AdminHome }, { path: 'users', component: Users }];

const routes: Routes = [
  { path: 'admin', loadChildren: () => Promise.resolve(adminRoutes) },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/admin/users'); }
}`,
        correct: 'App Users',
        wrong: ['App Admin home Users', 'App Admin home', 'App'],
        why: 'The loaded routes become the children of `admin`, so `/admin/users` matches the `users` child. With no component on `admin`, the child renders in the root outlet.',
      },
      {
        key: 'nested-shell',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-admin-shell', imports: [RouterOutlet], template: '<h2>Admin</h2><router-outlet />' })
export class AdminShell {}
@Component({ selector: 'app-admin-home', template: '<p>Home</p>' })
export class AdminHome {}
const adminRoutes: Routes = [
  { path: '', component: AdminShell, children: [{ path: '', component: AdminHome }] },
];

const routes: Routes = [{ path: 'admin', loadChildren: () => Promise.resolve(adminRoutes) }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<h1>App</h1><router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/admin'); }
}`,
        correct: 'App Admin Home',
        wrong: ['App Admin', 'App Home', 'App'],
        why: 'A common lazy-section pattern: an empty-path shell component with its own outlet, and an empty-path child as the default page. Both empty paths match `/admin`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-lazy-loading-types',
    3,
    '`loadComponent` must resolve to one component type; `loadChildren` to routes (or a module).',
    [
      {
        key: 'routes-as-component',
        code: `import { Component } from '@angular/core';
import { Routes } from '@angular/router';

@Component({ selector: 'app-users', template: '<p>Users</p>' })
export class Users {}
const adminRoutes: Routes = [{ path: 'users', component: Users }];

export const routes: Routes = [
  { path: 'admin', loadComponent: () => Promise.resolve(adminRoutes) },
];`,
        compiles: false,
        why: '`loadComponent` expects a component type (or a module with a default export of one); a route array belongs in `loadChildren`.',
      },
      {
        key: 'children-promise',
        code: `import { Component } from '@angular/core';
import { Routes } from '@angular/router';

@Component({ selector: 'app-users', template: '<p>Users</p>' })
export class Users {}
const adminRoutes: Routes = [{ path: 'users', component: Users }];

export const routes: Routes = [
  { path: 'admin', loadChildren: () => Promise.resolve({ default: adminRoutes }) },
];`,
        compiles: true,
        why: "`loadChildren` accepts a promise of routes or of a module whose `default` export is a route array, exactly what `import('./admin.routes')` returns.",
      },
      {
        key: 'not-a-function',
        code: `import { Component } from '@angular/core';
import { Routes } from '@angular/router';

@Component({ selector: 'app-reports', template: '<p>Reports</p>' })
export class Reports {}

export const routes: Routes = [
  { path: 'reports', loadComponent: Promise.resolve(Reports) },
];`,
        compiles: false,
        why: '`loadComponent` must be a function (`() => …`) the router calls on the first visit; a promise is already started, so the type does not fit.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-lazy-loading-preloading',
    3,
    'Preloading trades bandwidth after startup for faster later navigations.',
    [
      {
        key: 'slow-first-visit',
        scenario:
          'After lazy loading every feature, the start page is fast, but users on slow networks wait a second the first time they open any other section.',
        question: 'Which change addresses this with the least effort?',
        correct: 'Add `withPreloading(PreloadAllModules)` to `provideRouter`',
        wrong: [
          'Switch the features back to `component` so they are in the main bundle',
          'Add `canMatch` guards to every lazy route',
          'Replace `loadChildren` with `loadComponent` everywhere',
        ],
        why: 'The start page stays small, and after it loads the router fetches the lazy chunks in the background, so later sections usually open without waiting.',
      },
      {
        key: 'default',
        scenario:
          'A new project uses `provideRouter(routes)` with several `loadComponent` routes and no router features.',
        question: 'When are the lazy components downloaded?',
        correct: 'Each one when its route is first visited: the default is no preloading',
        wrong: [
          'All of them right after the first navigation',
          'All of them at startup, in parallel with the main bundle',
          'Only when the user hovers over a link to the route',
        ],
        why: 'Without `withPreloading`, the router uses `NoPreloading`. Preloading strategies, built in or custom, are opt-in.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-lazy-loading-route-providers',
    4,
    'Route `providers` create an injector for that route and its children only.',
    [
      {
        key: 'root-injects',
        component: 'App',
        code: `import { Component, inject, Injectable } from '@angular/core';
import { provideRouter, RouterOutlet, Routes } from '@angular/router';

@Injectable()
export class ReportStore { readonly title = 'Reports'; }
@Component({ selector: 'app-reports', template: '<p>{{ store.title }}</p>' })
export class Reports { store = inject(ReportStore); }

const routes: Routes = [{ path: 'reports', component: Reports, providers: [ReportStore] }];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  store = inject(ReportStore);
}`,
        error: 'No provider',
        correct: 'It fails with `NG0201: No provider found for ReportStore`',
        wrong: [
          'It renders, and `App` gets the same instance as `Reports` later',
          'It renders, and `App` gets its own separate instance',
          'It fails at compile time because the service is not `providedIn: root`',
        ],
        why: 'The route’s environment injector sits below the root: the root component cannot see it. Only the route’s components and children can inject `ReportStore`.',
      },
      {
        key: 'sibling-route',
        component: 'App',
        code: `import { Component, inject, Injectable } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Injectable()
export class ReportStore { readonly title = 'Reports'; }
@Component({ selector: 'app-reports', template: '<p>{{ store.title }}</p>' })
export class Reports { store = inject(ReportStore); }
@Component({ selector: 'app-dashboard', template: '<p>{{ store.title }}</p>' })
export class Dashboard { store = inject(ReportStore); }

const routes: Routes = [
  { path: 'reports', component: Reports, providers: [ReportStore] },
  { path: 'dashboard', component: Dashboard },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() {
    inject(Router).navigateByUrl('/dashboard').catch((e: Error) => console.error(e.message));
  }
}`,
        error: 'No provider',
        correct:
          'The navigation to `/dashboard` fails (its promise rejects) with `No provider found for ReportStore`',
        wrong: [
          'The dashboard shows `Reports`: route providers are shared by all routes',
          'The dashboard renders empty, because the store is created lazily',
          'It fails at compile time because `Dashboard` cannot see the route config',
        ],
        why: "`dashboard` is a sibling, not a child, of `reports`, so it does not see that route’s providers. Move the provider to a common parent route, or use `providedIn: 'root'`.",
      },
    ],
  ),
  ...logsFamily(
    'ng-lazy-loading-shared-instance',
    4,
    'One provider in one injector means one instance for everyone below it.',
    [
      {
        key: 'parent-route',
        component: 'App',
        code: `import { Component, inject, Injectable } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Injectable()
export class Counter { count = 0; }
@Component({ selector: 'app-sh-list-a', template: '' })
export class List { constructor() { console.log(++inject(Counter).count); } }
@Component({ selector: 'app-sh-detail-a', template: '' })
export class Detail { constructor() { console.log(++inject(Counter).count); } }

const routes: Routes = [
  { path: 'orders', providers: [Counter], children: [{ path: '', component: List }, { path: ':id', component: Detail }] },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-sh-demo-a', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() { this.router.navigateByUrl('/orders').then(() => this.router.navigateByUrl('/orders/7')); }
}`,
        correct: '1, 2',
        wrong: ['1, 1', '2, 2', '1'],
        why: 'Both child pages inject from the `orders` route’s injector, which lives as long as the route config: the instance (and its state) is shared across the section.',
      },
      {
        key: 'component-providers',
        component: 'App',
        code: `import { Component, inject, Injectable } from '@angular/core';
import { provideRouter, Router, RouterOutlet, Routes } from '@angular/router';

@Injectable()
export class Counter { count = 0; }
@Component({ selector: 'app-sh-list-b', template: '', providers: [Counter] })
export class List { constructor() { console.log(++inject(Counter).count); } }
@Component({ selector: 'app-sh-detail-b', template: '', providers: [Counter] })
export class Detail { constructor() { console.log(++inject(Counter).count); } }

const routes: Routes = [
  { path: 'orders', children: [{ path: '', component: List }, { path: ':id', component: Detail }] },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-sh-demo-b', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  router = inject(Router);
  constructor() { this.router.navigateByUrl('/orders').then(() => this.router.navigateByUrl('/orders/7')); }
}`,
        correct: '1, 1',
        wrong: ['1, 2', '2, 2', '1'],
        why: 'Component `providers` create a new instance for every component instance, so each page starts from zero; use route providers to share state across a feature.',
      },
    ],
  ),
  ...renderFamily(
    'ng-lazy-loading-relative-links',
    4,
    'A `routerLink` without a leading slash is resolved from the route of the component that contains it.',
    [
      {
        key: 'child-link',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterLink, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-settings', imports: [RouterOutlet, RouterLink], template: '<a routerLink="security">Security</a><router-outlet />' })
export class Settings {}
@Component({ selector: 'app-security', template: '<p>Security page</p>' })
export class Security {}
@Component({ selector: 'app-top-security', template: '<p>Top-level security</p>' })
export class TopSecurity {}

const routes: Routes = [
  { path: 'settings', component: Settings, children: [{ path: 'security', component: Security }] },
  { path: 'security', component: TopSecurity },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/settings'); }
}`,
        actions: [{ click: 'a' }],
        correct: 'Security Security page',
        wrong: ['Security Top-level security', 'Top-level security', 'Security'],
        why: 'The link sits in `Settings`, whose route is `/settings`, so `security` resolves to `/settings/security`, the child route.',
      },
      {
        key: 'sibling-link',
        code: `import { Component, inject } from '@angular/core';
import { provideRouter, Router, RouterLink, RouterOutlet, Routes } from '@angular/router';

@Component({ selector: 'app-settings', imports: [RouterOutlet], template: '<h2>Settings</h2><router-outlet />' })
export class Settings {}
@Component({ selector: 'app-profile', imports: [RouterLink], template: '<a routerLink="../security">Security</a>' })
export class Profile {}
@Component({ selector: 'app-security', template: '<p>Security page</p>' })
export class Security {}

const routes: Routes = [
  { path: 'settings', component: Settings, children: [
    { path: 'profile', component: Profile },
    { path: 'security', component: Security },
  ] },
];
export const providers = [provideRouter(routes)];

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() { inject(Router).navigateByUrl('/settings/profile'); }
}`,
        actions: [{ click: 'a' }],
        correct: 'Settings Security page',
        wrong: ['Settings Security', 'Security page', 'Settings'],
        why: 'From `/settings/profile`, `../security` goes up to `/settings` and then to its `security` child; the `Settings` shell stays and only the inner outlet changes.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-lazy-loading-production',
    5,
    'Think about what the browser has cached, what the router loads before guards run, and which injector a provider lands in.',
    [
      {
        key: 'chunk-error',
        scenario:
          'After each deployment, some users who kept the app open get an error when they open a lazy section for the first time: the browser asks for a chunk file name that no longer exists on the server.',
        question: 'What is a sound way to handle this?',
        correct:
          'Keep the old chunks available for a while, and handle the failed navigation (for example with `withNavigationErrorHandler`) by reloading the app at the target URL',
        wrong: [
          'Turn off lazy loading so that all code is in one file',
          'Add `canMatch` guards so the router checks that the chunk exists',
          'Add the chunk files to `providers` so they are cached',
        ],
        why: 'The open tab still runs the old build, which knows only the old chunk names. Keeping old files and recovering by reloading into the new build avoids broken navigations.',
      },
      {
        key: 'preload-guarded',
        scenario:
          'The admin section uses `loadChildren` and a `canMatch` guard for admins, and the app uses `withPreloading(PreloadAllModules)`. The team notices that regular users still download the admin chunk.',
        question: 'Why?',
        correct:
          '`PreloadAllModules` preloads lazy routes regardless of `canMatch`; it only skips routes with the deprecated `canLoad` guard',
        wrong: [
          '`canMatch` guards never prevent downloads, with or without preloading',
          'The guard runs after the chunk is downloaded on every navigation',
          'Preloading ignores `loadChildren` and downloads every component in the project',
        ],
        why: '`canMatch` only prevents the download when the user navigates. To keep the admin code from these users entirely, use a custom `PreloadingStrategy` (for example based on route `data`) or no preloading for that route.',
      },
      {
        key: 'double-instance',
        scenario:
          "A `CartStore` is decorated with `@Injectable({ providedIn: 'root' })`. A lazy checkout route also lists `CartStore` in its route `providers`. Items added on the product pages are missing on the checkout pages.",
        question: 'What explains it?',
        correct:
          'The route providers create a second `CartStore` for the checkout section, which shadows the root instance',
        wrong: [
          "`providedIn: 'root'` services are recreated for every lazy chunk",
          'Lazy routes cannot inject services from the root injector',
          'Signals in a service are reset when a lazy route is loaded',
        ],
        why: 'Injection uses the nearest provider: the checkout route’s injector has its own `CartStore`. Remove it from the route `providers` to share the root singleton.',
      },
    ],
  ),
];
