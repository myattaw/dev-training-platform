import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, python, text } from '../helpers';

export const djangoLessons: readonly LessonSource[] = [
  {
    skillId: 'dj-fundamentals',
    version: 1,
    versions: 'Django 5.2 LTS on Python 3.14 (Python 3.10 or later)',
    summary:
      'How a Django project is assembled from settings and applications, how Django starts, and the path a request takes from the web server to your view and back.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Django project is the configuration of one site: its settings, its root URL configuration and the WSGI and ASGI entry points that web servers call. An application is a Python package that provides one set of features (models, views, templates, migrations) and is switched on by listing it in `INSTALLED_APPS`. A project usually combines Django’s own apps such as `django.contrib.auth`, third-party apps and a few apps of your own.',
      },
      {
        kind: 'code',
        caption: 'What `django-admin startproject shop` and `manage.py startapp orders` create.',
        code: text(`shop/                      project root (run commands here)
    manage.py              command-line entry point; sets DJANGO_SETTINGS_MODULE
    shop/                  the project package
        settings.py        INSTALLED_APPS, MIDDLEWARE, DATABASES, ROOT_URLCONF ...
        urls.py            root URLconf: urlpatterns
        asgi.py, wsgi.py   entry points for application servers
    orders/                an application
        apps.py            OrdersConfig (AppConfig)
        models.py, views.py, admin.py, migrations/`),
      },
      {
        kind: 'paragraph',
        text: 'Starting Django always follows the same order. First the settings are located: `manage.py`, `wsgi.py` and `asgi.py` set the environment variable `DJANGO_SETTINGS_MODULE` (for example to `shop.settings`) unless it is already set. Then `django.setup()` loads the app registry: it imports every app in `INSTALLED_APPS`, then their models, then calls each app config’s `ready()` method. Only after that can models be defined and used.',
      },
      {
        kind: 'paragraph',
        text: 'The examples in this lesson are single-file scripts. Instead of a settings module they call `settings.configure(...)` before `django.setup()`, which is the documented way to use Django without a project; everything else works as in a full project.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Always read settings through `from django.conf import settings`. That object merges Django’s defaults with the module chosen by `DJANGO_SETTINGS_MODULE` and with test overrides; importing your settings module directly sees none of that.',
      },
    ],
    concepts: [
      {
        term: 'Settings and their defaults',
        text: 'Every documented setting has a default in `django.conf.global_settings`; your settings only override what they name. Setting names must be uppercase: `configure()` rejects a lowercase name, and a settings module silently ignores it. Projects may define their own uppercase settings, read safely with `getattr(settings, "NAME", default)`.',
      },
      {
        term: 'The app registry',
        text: '`django.apps.apps` knows every installed application. `get_app_config(label)` looks one up by its label (the last part of the dotted name unless the config sets another), `is_installed(name)` takes the full dotted name, and `get_model("app_label", "Model")` finds a model without importing it. An app that is not in `INSTALLED_APPS` has no models as far as Django is concerned, so `makemigrations` ignores it.',
      },
      {
        term: '`AppConfig`',
        text: 'Each app can describe itself with an `AppConfig` subclass in `apps.py`: `name` (the dotted package path), `label`, `verbose_name`, and `default_auto_field` for the primary key type of its models. Its `ready()` method runs once when the registry is fully loaded, which makes it the place to connect signal handlers.',
      },
      {
        term: 'The request lifecycle',
        text: 'The WSGI or ASGI handler turns the incoming request into an `HttpRequest` and passes it through the middleware listed in `MIDDLEWARE`, top to bottom. Inside the innermost layer the URL resolver matches the path against `urlpatterns` from `ROOT_URLCONF`, the first matching view runs and returns an `HttpResponse`, and the response travels back out through the middleware in reverse order. One long-running worker process handles many requests this way.',
      },
      {
        term: 'Settings per environment',
        text: 'Values that differ between development and production (`DEBUG`, `SECRET_KEY`, `ALLOWED_HOSTS`, database credentials) come from environment variables or a secrets store, or from a per-environment settings module selected with `DJANGO_SETTINGS_MODULE`. Secrets are never committed, and `DEBUG` is never `True` in production.',
      },
      {
        term: 'Overriding settings in tests',
        text: '`django.test.override_settings` replaces settings for the duration of a test or a `with` block and restores them afterwards. It only affects code that reads `settings.X` at that moment: a value copied into a module-level constant or cached earlier keeps its old value.',
      },
    ],
    examples: [
      {
        title: 'Defaults, overrides and custom settings',
        goal: 'See which values come from Django’s defaults and how to read a custom setting safely.',
        code: python(
          `import django
from django.conf import settings

settings.configure(DEBUG=True, SITE_TITLE="Harbor Tickets")
django.setup()

print(settings.DEBUG, settings.SITE_TITLE)
print(settings.LANGUAGE_CODE, settings.APPEND_SLASH)
print(getattr(settings, "SUPPORT_EMAIL", "not configured"))`,
          'True Harbor Tickets\nen-us True\nnot configured',
        ),
        steps: [
          '`DEBUG` and the custom `SITE_TITLE` come from the values passed to `configure()`.',
          '`LANGUAGE_CODE` and `APPEND_SLASH` were not set, so they keep Django’s global defaults.',
          '`SUPPORT_EMAIL` does not exist anywhere; `getattr` with a default avoids an `AttributeError`.',
        ],
      },
      {
        title: 'An application and its `ready()` hook',
        goal: 'Register an app with an `AppConfig` and watch when Django calls `ready()`.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class TicketsConfig(AppConfig):
    name = "__main__"  # in a project: the package name, "tickets"
    label = "tickets"
    verbose_name = "Ticket desk"

    def ready(self):
        print("tickets: ready() called")

settings.configure(
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "__main__.TicketsConfig"],
)
print("configured")
django.setup()

from django.apps import apps

print([config.label for config in apps.get_app_configs()])
print(apps.get_app_config("tickets").verbose_name)
print(apps.is_installed("django.contrib.auth"), apps.is_installed("auth"))`,
          "configured\ntickets: ready() called\n['contenttypes', 'auth', 'tickets']\nTicket desk\nTrue False",
        ),
        steps: [
          'Listing a dotted path to an `AppConfig` subclass in `INSTALLED_APPS` installs the app with that configuration.',
          '`ready()` runs during `django.setup()`, after all apps and models have been imported, so it prints between `configured` and the registry output.',
          '`get_app_configs()` keeps the `INSTALLED_APPS` order, which also decides template and static file lookup order.',
          '`is_installed` expects the full name, so the label `auth` gives `False`.',
        ],
      },
      {
        title: 'Following one request',
        goal: 'Trace a request through a middleware and a view with the test client.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
    MIDDLEWARE=["__main__.Timing"],
)
django.setup()

from django.http import HttpResponse
from django.test import Client
from django.urls import path

class Timing:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        print("before view:", request.path)
        response = self.get_response(request)
        print("after view:", response.status_code)
        return response

def health(request):
    print("view runs")
    return HttpResponse("all good")

urlpatterns = [path("health/", health)]

response = Client().get("/health/")
print(response.content.decode())
Client().get("/missing/")`,
          'before view: /health/\nview runs\nafter view: 200\nall good\nbefore view: /missing/\nafter view: 404',
        ),
        steps: [
          '`ROOT_URLCONF=__name__` makes this script the root URLconf, so its `urlpatterns` are used.',
          'The middleware runs first; calling `get_response` resolves the URL and runs the view.',
          'Code after `get_response` sees the finished response on the way out.',
          'For an unknown path no view runs, but the middleware still sees the 404 response that Django builds.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting to add the app to `INSTALLED_APPS`',
        text: 'Creating an app with `startapp` does not activate it. Until it is listed, its models are not loaded, `makemigrations` reports no changes, and its templates and static files are not found.',
      },
      {
        title: 'Lowercase or misspelled setting names',
        text: 'Django reads only uppercase names. `debug = True` in a settings module has no effect, and a typo such as `ALLOWED_HOST` simply defines a new, unused setting. Check the name against the settings reference when a setting seems to be ignored.',
      },
      {
        title: 'Using Django before it is set up',
        text: 'In a standalone script, reading a setting before `settings.configure()` (or without `DJANGO_SETTINGS_MODULE`) raises `ImproperlyConfigured`, and defining a model before `django.setup()` raises `AppRegistryNotReady`. Configure, then set up, then import models.',
        wrong: fragment(
          'python',
          `from django.conf import settings
from myapp.models import Order   # app registry not loaded yet
settings.configure(...)`,
        ),
        right: fragment(
          'python',
          `settings.configure(...)
django.setup()
from myapp.models import Order`,
        ),
      },
      {
        title: 'Importing the settings module directly',
        text: '`from shop import settings` skips Django’s defaults, ignores the module chosen by `DJANGO_SETTINGS_MODULE` in production, and does not see `override_settings` in tests. Use `from django.conf import settings`.',
      },
      {
        title: 'Copying settings at import time',
        text: 'A module-level `PAGE_SIZE = settings.PAGE_SIZE` freezes the value when the module is first imported, so test overrides have no effect on it. Read `settings.PAGE_SIZE` where the value is needed.',
      },
    ],
    api: [
      {
        name: 'django.conf.settings',
        signature: 'from django.conf import settings',
        summary:
          'The active settings: defaults plus the selected settings module or `configure()` values.',
      },
      {
        name: 'settings.configure / django.setup',
        signature: 'settings.configure(DEBUG=True, ...); django.setup()',
        summary: 'Configure Django without a settings module, then load the app registry.',
      },
      {
        name: 'AppConfig',
        signature: 'class OrdersConfig(AppConfig): name = "orders"',
        summary: 'Describes an application; `ready()` runs once the registry is loaded.',
      },
      {
        name: 'apps',
        signature:
          'apps.get_app_config(label), apps.get_model(label, name), apps.is_installed(name)',
        summary: 'The application registry.',
      },
      {
        name: 'override_settings',
        signature: 'with override_settings(DEBUG=True): ...',
        summary: 'Temporarily replaces settings in tests.',
      },
    ],
    patterns: [
      {
        title: 'One settings module per environment',
        text: 'Many projects keep a `base` module with shared settings and small `dev` and `prod` modules that import it and change what differs. Each environment selects its module with `DJANGO_SETTINGS_MODULE`, and secrets are read from the environment.',
      },
      {
        title: 'Small, focused apps',
        text: 'Split a project into apps by business area (`orders`, `catalog`, `accounts`). Each app owns its models, views, URLs and migrations, which keeps dependencies visible and makes apps easier to test and reuse.',
      },
    ],
    docs: [
      doc('Django: Settings', 'https://docs.djangoproject.com/en/5.2/topics/settings/'),
      doc('Django: Applications', 'https://docs.djangoproject.com/en/5.2/ref/applications/'),
      doc(
        'Django tutorial: Writing your first Django app, part 1',
        'https://docs.djangoproject.com/en/5.2/intro/tutorial01/',
      ),
      doc('Django: Middleware', 'https://docs.djangoproject.com/en/5.2/topics/http/middleware/'),
    ],
  },
  {
    skillId: 'dj-url-routing',
    version: 1,
    versions: 'Django 5.2 LTS (the `query` argument of `reverse()` is new in 5.2)',
    summary:
      'How Django maps a request path to a view with `path()` patterns and converters, and how named routes, `include()`, namespaces and `reverse()` keep URLs out of your code.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'The setting `ROOT_URLCONF` names a module, and that module’s `urlpatterns` list decides which view handles each request. Django strips the leading slash from the path and tries the patterns from top to bottom; the first pattern that matches wins, and its view is called with the request plus the values captured from the path. If nothing matches, the response is a 404.',
      },
      {
        kind: 'code',
        caption: 'Converters decide what a segment may contain and what type the view receives.',
        code: python(
          `import django
from django.conf import settings

settings.configure(ROOT_URLCONF=__name__)
django.setup()

from django.http import HttpResponse
from django.urls import path, resolve

def invoice(request, number):
    return HttpResponse()

def asset(request, location):
    return HttpResponse()

def track(request, code):
    return HttpResponse()

urlpatterns = [
    path("invoices/<int:number>/", invoice, name="invoice"),
    path("files/<path:location>", asset),
    path("track/<uuid:code>/", track),
]

match = resolve("/invoices/0815/")
print(match.func.__name__, match.kwargs, match.url_name)
print(resolve("/files/img/logo.svg").kwargs)
code = resolve("/track/12345678-1234-5678-1234-567812345678/").kwargs["code"]
print(type(code).__name__)`,
          "invoice {'number': 815} invoice\n{'location': 'img/logo.svg'}\nUUID",
        ),
      },
      {
        kind: 'list',
        items: [
          '`str` (the default when no converter is given): any non-empty text without a slash.',
          '`int`: digits, passed to the view as an `int`.',
          '`slug`: ASCII letters, digits, hyphens and underscores.',
          '`uuid`: a lowercase UUID, passed as a `uuid.UUID`.',
          '`path`: any non-empty text, slashes included.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Never hard-code URLs in views or templates. Give each route a `name` and build links with `reverse()` in Python or `{% url %}` in templates, so changing a pattern updates every link.',
      },
    ],
    concepts: [
      {
        term: 'First match wins',
        text: 'Patterns are tried in order and the search stops at the first match. A specific route such as `articles/new/` must come before a general one such as `articles/<slug:slug>/`, because `new` is a valid slug. A converter that rejects a segment is not an error: that pattern just does not match and the resolver moves on.',
      },
      {
        term: '`reverse()`',
        text: '`reverse(name, args=[...])` or `reverse(name, kwargs={...})` builds the path for a named route, with the leading slash. Each value must satisfy its converter, otherwise `NoReverseMatch` is raised, as it is for an unknown name or missing arguments. Since Django 5.2, `query={...}` and `fragment="..."` append a query string and a fragment.',
      },
      {
        term: '`include()` and namespaces',
        text: '`path("shop/", include("shop.urls"))` mounts another URLconf under a prefix: the included patterns match only the rest of the path. If the included module sets `app_name = "shop"` (or you pass a `(patterns, "shop")` tuple), its routes live in the `shop` namespace and are reversed as `"shop:detail"`. Namespaces let several apps use the same route names.',
      },
      {
        term: '`resolve()` and `ResolverMatch`',
        text: '`resolve(path)` runs the matching without a request and returns a `ResolverMatch`: `func`, `args`, `kwargs`, `url_name`, `namespace`, `view_name` (namespace and name together) and `route` (the full matched pattern). Views can read the same object from `request.resolver_match`.',
      },
      {
        term: '`re_path()`',
        text: '`re_path()` matches with a regular expression. Named groups become keyword arguments, but they are always strings: nothing converts them. Prefer `path()` with converters, or a custom converter, when you need typed values.',
      },
      {
        term: 'Trailing slashes',
        text: 'With the default `APPEND_SLASH = True`, `CommonMiddleware` redirects a path without a trailing slash to the same path with one, but only when the original does not match and the slashed version does. The redirect is a 301, so data posted to the slash-less URL is lost; without `CommonMiddleware` the request is simply a 404.',
      },
    ],
    syntax: [
      {
        title: 'A typical app URLconf and its inclusion',
        code: fragment(
          'python',
          `# orders/urls.py
app_name = "orders"
urlpatterns = [
    path("", views.order_list, name="list"),
    path("new/", views.order_create, name="create"),
    path("<int:pk>/", views.order_detail, name="detail"),
]

# shop/urls.py (ROOT_URLCONF)
urlpatterns = [path("orders/", include("orders.urls"))]

reverse("orders:detail", args=[42])   # "/orders/42/"`,
        ),
      },
      {
        title: 'A custom converter',
        code: fragment(
          'python',
          `class SkuConverter:
    regex = "[A-Z]{3}[0-9]{3}"
    def to_python(self, value): return value       # path -> view argument
    def to_url(self, value): return value.upper()  # reverse() -> path

register_converter(SkuConverter, "sku")
path("products/<sku:code>/", views.product)`,
        ),
      },
    ],
    examples: [
      {
        title: 'Named routes in a namespace',
        goal: 'Mount an app’s routes under a prefix and build URLs for them by name.',
        code: python(
          `import django
from django.conf import settings

settings.configure(ROOT_URLCONF=__name__)
django.setup()

from django.http import HttpResponse
from django.urls import include, path, resolve, reverse

def event_list(request):
    return HttpResponse()

def event_detail(request, year, slug):
    return HttpResponse()

events = (
    [
        path("", event_list, name="list"),
        path("<int:year>/<slug:slug>/", event_detail, name="detail"),
    ],
    "events",
)
urlpatterns = [path("events/", include(events))]

print(reverse("events:list"))
print(reverse("events:detail", kwargs={"year": 2026, "slug": "spring-meetup"}))
print(reverse("events:list", query={"city": "Oslo"}))
match = resolve("/events/2026/spring-meetup/")
print(match.view_name, match.route)`,
          '/events/\n/events/2026/spring-meetup/\n/events/?city=Oslo\nevents:detail events/<int:year>/<slug:slug>/',
        ),
        steps: [
          'The tuple passed to `include()` gives the patterns the namespace `events`, so names are written `events:list` and `events:detail`.',
          '`reverse()` adds the `events/` prefix of the including pattern and fills the converters from `kwargs`.',
          'The `query` argument (Django 5.2) encodes the query string for you.',
          '`resolve()` goes the other way; `route` shows the prefix and the included pattern joined together.',
        ],
      },
      {
        title: 'Pattern order and a custom converter',
        goal: 'Route fixed paths, product codes and slugs under one prefix without one pattern hiding another.',
        code: python(
          `import django
from django.conf import settings

settings.configure(ROOT_URLCONF=__name__)
django.setup()

from django.http import HttpResponse
from django.urls import path, register_converter, resolve, reverse

class SkuConverter:
    regex = "[A-Z]{3}[0-9]{3}"

    def to_python(self, value):
        return value

    def to_url(self, value):
        return value.upper()

register_converter(SkuConverter, "sku")

def product_new(request):
    return HttpResponse()

def product_by_sku(request, code):
    return HttpResponse()

def product_by_slug(request, slug):
    return HttpResponse()

urlpatterns = [
    path("products/new/", product_new),
    path("products/<sku:code>/", product_by_sku, name="product-sku"),
    path("products/<slug:slug>/", product_by_slug),
]

for url in ["/products/new/", "/products/ABC123/", "/products/blue-mug/"]:
    print(url, "->", resolve(url).func.__name__)
print(reverse("product-sku", args=["xyz789"]))`,
          '/products/new/ -> product_new\n/products/ABC123/ -> product_by_sku\n/products/blue-mug/ -> product_by_slug\n/products/XYZ789/',
        ),
        steps: [
          'The fixed route comes first; placed after the slug pattern, `new` would be treated as a slug.',
          '`ABC123` matches the custom regex, so the SKU view wins over the more general slug pattern below it.',
          '`blue-mug` fails the SKU regex, so that pattern does not match and the resolver continues to the slug route.',
          'When reversing, `to_url()` formats the value first and the result is checked against the regex, so lowercase input still produces a valid URL.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A general pattern above a specific one',
        text: 'If `posts/<slug:slug>/` comes before `posts/archive/`, the archive page is handled by the detail view. Order patterns from most specific to most general, and test with `resolve()` when in doubt.',
      },
      {
        title: 'Forgetting the namespace or the arguments in `reverse()`',
        text: 'Inside a namespace, `reverse("detail")` finds nothing; it must be `reverse("orders:detail", ...)`. A pattern with converters also needs a value for each one, of the right shape. Both mistakes raise `NoReverseMatch`, whose message lists the patterns that were tried.',
        wrong: fragment('python', 'reverse("detail")            # namespaced route, no pk'),
        right: fragment('python', 'reverse("orders:detail", args=[order.pk])'),
      },
      {
        title: 'Starting a route with a slash',
        text: 'Django matches against the path without its leading slash, so `path("/about/", ...)` never matches. Write `path("about/", ...)`; the system check framework warns about this.',
      },
      {
        title: 'Treating `re_path()` captures as numbers',
        text: 'A group such as `(?P<year>[0-9]{4})` passes `"2026"`, a string. Comparing it with an integer is always false. Convert it in the view, or switch to `path()` with the `int` converter.',
      },
      {
        title: 'Posting to a URL without the trailing slash',
        text: 'The `APPEND_SLASH` redirect turns the POST into a GET at the new address and the form data is lost (with `DEBUG = True` Django raises an error to point this out). Generate form actions with `{% url %}` so they always have the slash.',
      },
    ],
    api: [
      {
        name: 'path',
        signature: 'path(route, view, kwargs=None, name=None)',
        summary: 'A route with `<converter:name>` segments.',
      },
      {
        name: 're_path',
        signature: 're_path(regex, view, kwargs=None, name=None)',
        summary: 'A route matched by a regular expression; captured values are strings.',
      },
      {
        name: 'include',
        signature: 'include(module_or_patterns, namespace=None)',
        summary: 'Mounts another URLconf under the prefix of the including route.',
      },
      {
        name: 'reverse',
        signature: 'reverse(viewname, args=None, kwargs=None, query=None, fragment=None)',
        summary: 'Builds a path from a route name; raises `NoReverseMatch` when no pattern fits.',
      },
      {
        name: 'resolve',
        signature: 'resolve(path) -> ResolverMatch',
        summary: 'Matches a path and reports the view, arguments, name, namespace and route.',
      },
      {
        name: 'register_converter',
        signature: 'register_converter(converter_class, type_name)',
        summary: 'Adds a custom converter with `regex`, `to_python()` and `to_url()`.',
      },
    ],
    patterns: [
      {
        title: 'One URLconf per app',
        text: 'Each app keeps its routes in its own `urls.py` with an `app_name`, and the project URLconf only includes them under prefixes. Moving an app to another prefix then changes one line, and every `reverse()` call follows.',
      },
      {
        title: 'Redirects by name',
        text: 'After a successful form submission, views redirect with `redirect("orders:detail", pk=order.pk)`, which reverses the name for you. Templates use `{% url "orders:detail" order.pk %}` for the same reason.',
      },
    ],
    docs: [
      doc('Django: URL dispatcher', 'https://docs.djangoproject.com/en/5.2/topics/http/urls/'),
      doc(
        'Django: django.urls functions for use in URLconfs',
        'https://docs.djangoproject.com/en/5.2/ref/urls/',
      ),
      doc(
        'Django: django.urls utility functions',
        'https://docs.djangoproject.com/en/5.2/ref/urlresolvers/',
      ),
    ],
  },
];
