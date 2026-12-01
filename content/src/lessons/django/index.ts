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
  {
    skillId: 'dj-views',
    version: 1,
    versions: 'Django 5.2 LTS on Python 3.14',
    summary:
      'How Django views turn an `HttpRequest` into an `HttpResponse`: function and class-based views, reading request data, choosing status codes, restricting HTTP methods and using the shortcuts.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A view is any callable that accepts an `HttpRequest` (plus the arguments captured from the URL) and returns an `HttpResponse`. Django does nothing else with the return value: it does not turn dictionaries into JSON or `None` into an empty page. Every path through a view must end in a response object, and choosing that object is how the view chooses the status code, the headers and the body.',
      },
      {
        kind: 'list',
        items: [
          '`HttpResponse(content, status=200, content_type=...)`: any body; subclasses such as `HttpResponseBadRequest` (400), `HttpResponseNotFound` (404) and `HttpResponseNotAllowed` (405) only change the default status.',
          '`JsonResponse(data, status=...)`: serializes `data` with `json.dumps` and sets `Content-Type: application/json`. It accepts only a `dict` unless you pass `safe=False`.',
          '`redirect(...)`: 302 by default, 301 with `permanent=True`. It accepts a URL, a route name with arguments, or a model that has `get_absolute_url()`.',
          'Raising `Http404` (directly or through `get_object_or_404()`) produces a 404 response; an uncaught `DoesNotExist` would be a 500.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The request carries the input. `request.method` is the verb, `request.GET` holds the query string and `request.POST` the form-encoded or multipart body; both are `QueryDict`s, where `get(key)` returns the last value for a key and `getlist(key)` all of them. A JSON body is not parsed for you: it stays in `request.body` as bytes. Headers are in `request.headers`, a case-insensitive mapping; the same values also appear in `request.META` under WSGI names such as `HTTP_USER_AGENT`.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A plain function view accepts every HTTP method. If it changes data, restrict it with `@require_POST` or `@require_http_methods([...])`, otherwise a crawler or a link (a GET) can trigger the change. Restricted methods are answered with 405 and an `Allow` header.',
      },
    ],
    concepts: [
      {
        term: 'Function-based views',
        text: 'A plain function is the simplest view and the easiest to read. Branch on `request.method` when one URL serves both a form (GET) and its submission (POST), and use the decorators in `django.views.decorators.http` to reject methods you do not support.',
      },
      {
        term: 'Class-based views and `as_view()`',
        text: '`View.as_view()` returns a function that, for every request, creates a new instance of the class, calls `setup()` and then `dispatch()`. `dispatch()` calls the method named after the HTTP verb (`get`, `post`, `put`...) and answers 405 if there is none or the verb is missing from `http_method_names`. Keyword arguments to `as_view()` override class attributes, and only existing attributes are accepted, so a typo fails with `TypeError` when the URLconf is imported.',
      },
      {
        term: 'Free behavior in `View`',
        text: 'Without a `head()` method, a HEAD request is handled by `get()` and the body is dropped. `View.options()` answers OPTIONS with an `Allow` header listing the methods the class implements. Generic views such as `TemplateView`, `ListView` and `DetailView` add rendering on top; extend `get_context_data()` by calling `super()` first and adding keys.',
      },
      {
        term: 'Per-request state',
        text: 'Instances live for one request, but the class lives as long as the worker process. Attributes assigned on `self` inside `setup()` or a handler are private to the request; a mutable object stored as a class attribute is shared by every request and every user that process serves.',
      },
      {
        term: 'Conditional responses',
        text: 'The `etag` and `last_modified` decorators (or `condition()`) compute a validator before the view runs. When the client already holds that version, Django answers 304 Not Modified without calling the view at all, which saves the rendering work. The validator function must be cheap and must change whenever the content does.',
      },
    ],
    examples: [
      {
        title: 'A JSON endpoint with input checks',
        goal: 'Accept a JSON body with POST only, read a query parameter, and answer with the right status for each case.',
        code: python(
          `import json

import django
from django.conf import settings

settings.configure(ROOT_URLCONF=__name__, ALLOWED_HOSTS=["testserver"])
django.setup()

from django.http import JsonResponse
from django.test import Client
from django.urls import path
from django.views.decorators.http import require_POST

@require_POST
def add_reading(request):
    try:
        payload = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({"error": "invalid JSON"}, status=400)
    unit = request.GET.get("unit", "celsius")
    return JsonResponse({"value": payload["value"], "unit": unit}, status=201)

urlpatterns = [path("readings/", add_reading)]

client = Client()
r = client.post("/readings/?unit=kelvin", {"value": 291}, content_type="application/json")
print(r.status_code, r.json())
r = client.post("/readings/", "not json", content_type="application/json")
print(r.status_code, r.json()["error"])
r = client.get("/readings/")
print(r.status_code, r["Allow"])`,
          "201 {'value': 291, 'unit': 'kelvin'}\n400 invalid JSON\n405 POST",
        ),
        steps: [
          'The test client sends the dictionary as a JSON body because of `content_type`; the view parses `request.body` itself, since `request.POST` is only filled for form data.',
          'A query string can accompany a POST; `request.GET` reads it, with a default for a missing key.',
          'Malformed input is the client’s fault, so the view answers 400 instead of letting the exception become a 500.',
          '`@require_POST` answers the GET with 405 and lists the allowed method in the `Allow` header.',
        ],
      },
      {
        title: 'One class, two configurations',
        goal: 'Write a class-based view that handles GET and POST and reuse it under two URLs with different settings.',
        code: python(
          `import django
from django.conf import settings

settings.configure(ROOT_URLCONF=__name__, ALLOWED_HOSTS=["testserver"])
django.setup()

from django.http import HttpResponse
from django.test import Client
from django.urls import path
from django.views import View

class Locker(View):
    area = "gym"

    def get(self, request, number):
        return HttpResponse(f"{self.area} locker {number} is free")

    def post(self, request, number):
        holder = request.POST.get("holder", "nobody")
        return HttpResponse(f"{self.area} locker {number} taken by {holder}", status=201)

urlpatterns = [
    path("gym/<int:number>/", Locker.as_view()),
    path("pool/<int:number>/", Locker.as_view(area="pool")),
]

c = Client()
print(c.get("/gym/4/").content.decode())
r = c.post("/pool/9/", {"holder": "Imani"})
print(r.status_code, r.content.decode())
print(c.delete("/gym/4/").status_code)
print(c.options("/gym/4/")["Allow"])`,
          'gym locker 4 is free\n201 pool locker 9 taken by Imani\n405\nGET, POST, HEAD, OPTIONS',
        ),
        steps: [
          '`dispatch()` routes GET to `get()` and POST to `post()`; the URL keyword argument `number` arrives as an `int` thanks to the converter.',
          '`as_view(area="pool")` sets the attribute on every instance created for the second route, so one class serves both.',
          'There is no `delete()` method, so DELETE gets 405.',
          'OPTIONS is answered by `View` itself; HEAD is listed because `get()` exists.',
        ],
      },
      {
        title: 'Create, redirect, show',
        goal: 'Use `get_object_or_404()` and `redirect()` to build the post/redirect/get flow for a small model.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class KitchenConfig(AppConfig):
    name = "__main__"
    label = "kitchen"

settings.configure(
    INSTALLED_APPS=["__main__.KitchenConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
)
django.setup()

from django.db import connection, models
from django.http import HttpResponse, HttpResponseBadRequest
from django.shortcuts import get_object_or_404, redirect
from django.test import Client
from django.urls import path
from django.views.decorators.http import require_POST

class Recipe(models.Model):
    title = models.CharField(max_length=60)

with connection.schema_editor() as editor:
    editor.create_model(Recipe)

def recipe_detail(request, pk):
    recipe = get_object_or_404(Recipe, pk=pk)
    return HttpResponse(recipe.title)

@require_POST
def recipe_create(request):
    title = request.POST.get("title", "").strip()
    if not title:
        return HttpResponseBadRequest("title is required")
    recipe = Recipe.objects.create(title=title)
    return redirect("recipe-detail", pk=recipe.pk)

urlpatterns = [
    path("recipes/", recipe_create),
    path("recipes/<int:pk>/", recipe_detail, name="recipe-detail"),
]

c = Client()
r = c.post("/recipes/", {"title": "Lentil soup"})
print(r.status_code, r["Location"])
print(c.get(r["Location"]).content.decode())
print(c.get("/recipes/40/").status_code, c.post("/recipes/", {"title": "  "}).status_code)`,
          '302 /recipes/1/\nLentil soup\n404 400',
        ),
        steps: [
          'After a successful POST the view redirects instead of rendering, so reloading the page does not submit the form again.',
          '`redirect()` reverses the route name with `pk`, exactly like `reverse()`.',
          'A missing row raises `Http404` inside `get_object_or_404()`, which Django turns into a 404 response.',
          'Blank input is rejected with 400 before anything is written. In real projects a form does this validation.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A branch that returns nothing',
        text: 'If one `if` branch returns and the other falls off the end, the function returns `None` and Django raises `ValueError` saying the view did not return an `HttpResponse`. Make sure every path ends in a `return` of a response.',
      },
      {
        title: 'Returning a dictionary',
        text: 'Some frameworks serialize dictionaries automatically; Django does not. A dictionary returned from a view fails later with a confusing `AttributeError` deep in the handler. Wrap the data: `return JsonResponse({"total": total})`.',
      },
      {
        title: 'Passing a list to `JsonResponse`',
        text: 'With the default `safe=True`, a top-level list raises `TypeError`. Either pass `safe=False`, or better, wrap the list in an object such as `{"results": [...]}` so fields like a count can be added later.',
      },
      {
        title: 'Mutable class attributes on class-based views',
        text: 'A list or dict defined at class level is created once and shared by all requests in the process, so data from one user leaks into the next response. Assign per-request values in `setup()` or inside the handler.',
        wrong: fragment(
          'python',
          `class Cart(View):
    lines = []          # one list for the whole process`,
        ),
        right: fragment(
          'python',
          `class Cart(View):
    def setup(self, request, *args, **kwargs):
        super().setup(request, *args, **kwargs)
        self.lines = []  # a new list per request`,
        ),
      },
      {
        title: 'Looking for JSON in `request.POST`',
        text: '`request.POST` is empty for a JSON request, so `request.POST.get("name")` silently returns `None`. Parse `json.loads(request.body)` and handle `JSONDecodeError`, or use Django REST Framework, whose `request.data` parses JSON.',
      },
    ],
    api: [
      {
        name: 'HttpRequest',
        signature: 'request.method, .GET, .POST, .body, .headers, .META, .user',
        summary: 'The incoming request; `GET` and `POST` are `QueryDict`s.',
      },
      {
        name: 'HttpResponse',
        signature: 'HttpResponse(content=b"", content_type=None, status=200, headers=None)',
        summary: 'A response with a body; subclasses fix the status code.',
      },
      {
        name: 'JsonResponse',
        signature: 'JsonResponse(data, safe=True, status=200)',
        summary: 'Serializes `data` as JSON; non-dict data needs `safe=False`.',
      },
      {
        name: 'get_object_or_404 / redirect',
        signature:
          'get_object_or_404(Model, pk=pk); redirect(to, *args, permanent=False, name=value)',
        summary:
          'Fetch one object or raise `Http404`; return a 302 (or 301) to a URL or route name.',
      },
      {
        name: 'require_http_methods',
        signature: '@require_http_methods(["GET", "POST"]), @require_GET, @require_POST',
        summary: 'Answer other methods with 405 Method Not Allowed.',
      },
      {
        name: 'View.as_view',
        signature: 'MyView.as_view(attribute=value, ...)',
        summary: 'The view function for a class; creates one instance per request.',
      },
    ],
    patterns: [
      {
        title: 'Post/redirect/get',
        text: 'Form submissions that change data end with a redirect to the page that shows the result. Refreshing that page repeats a harmless GET instead of resubmitting the POST.',
      },
      {
        title: 'Thin views',
        text: 'Keep views about HTTP: read input, call a form or a service function, choose the response. Business rules in model methods or service modules can then be reused from management commands, APIs and tests.',
      },
    ],
    docs: [
      doc('Django: Writing views', 'https://docs.djangoproject.com/en/5.2/topics/http/views/'),
      doc(
        'Django: Request and response objects',
        'https://docs.djangoproject.com/en/5.2/ref/request-response/',
      ),
      doc(
        'Django: Class-based views',
        'https://docs.djangoproject.com/en/5.2/topics/class-based-views/',
      ),
      doc(
        'Django: Shortcut functions',
        'https://docs.djangoproject.com/en/5.2/topics/http/shortcuts/',
      ),
    ],
  },
  {
    skillId: 'dj-templates',
    version: 1,
    versions: 'Django 5.2 LTS (Django template language)',
    summary:
      'How the Django template language renders variables, filters, loops and conditions, how pages share a layout through inheritance, and how auto-escaping keeps user data from becoming markup.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A template is text with two kinds of markup: `{{ variable }}` outputs a value and `{% tag %}` runs logic such as loops, conditions and inheritance. The view supplies a context (a dictionary of names), the engine renders the template with it, and the result is usually HTML. The language is intentionally limited: it can display and lightly format data, but the work of fetching and computing data belongs in the view.',
      },
      {
        kind: 'paragraph',
        text: 'Inside a variable, the dot does every kind of lookup. For `{{ a.b }}` the engine tries a dictionary key, then an attribute, then a list index. If the result is callable, it is called without arguments, so methods appear without parentheses. A variable that cannot be resolved renders as an empty string by default (the `string_if_invalid` option), which keeps pages working but also hides typos.',
      },
      {
        kind: 'code',
        caption: 'Lookups, filters, loops and conditions rendered with a standalone engine.',
        code: python(
          `import django
from django.conf import settings

settings.configure()
django.setup()

from django.template import Context, Engine

class Venue:
    def __init__(self, name, seats):
        self.name = name
        self.seats = seats

    def seat_label(self):
        return f"{self.seats} seats"

engine = Engine()
page = engine.from_string(
    "{{ event.title|title }} at {{ venue.name }} ({{ venue.seat_label }}), "
    "tagged {{ event.tags.0 }}. Fee: {{ fee|default_if_none:'free' }}. "
    "Host: [{{ host_name }}]"
)
print(page.render(Context({
    "event": {"title": "late jazz session", "tags": ["live", "acoustic"]},
    "venue": Venue("The Cellar", 80),
    "fee": None,
})))

guests = engine.from_string(
    "{% for g in guests %}{{ forloop.counter }}. {{ g.name|capfirst }}"
    "{% if g.extra %} +{{ g.extra }}{% endif %}{% if not forloop.last %}; {% endif %}"
    "{% empty %}no guests yet{% endfor %}"
)
print(guests.render(Context({"guests": [{"name": "rosa", "extra": 2}, {"name": "tomas", "extra": 0}]})))
print(guests.render(Context({"guests": []})))`,
          'Late Jazz Session at The Cellar (80 seats), tagged live. Fee: free. Host: []\n1. Rosa +2; 2. Tomas\nno guests yet',
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'In a project you rarely create an `Engine` yourself: views call `render(request, "page.html", context)`, and the `TEMPLATES` setting decides where templates are found. The language is the same.',
      },
    ],
    concepts: [
      {
        term: 'Filters',
        text: 'A filter transforms a value: `{{ value|filter }}` or `{{ value|filter:argument }}`. Filters chain from left to right. `default` replaces any falsy value (including `0` and `""`), while `default_if_none` replaces only `None`. Other everyday filters: `length`, `join`, `upper`, `date`, `floatformat`, `truncatechars` and `pluralize` (which adds `s` unless the value is 1, or a suffix you pass).',
      },
      {
        term: 'Loops and conditions',
        text: '`{% for %}` exposes `forloop.counter` (from 1), `counter0` (from 0), `first` and `last`, and renders its optional `{% empty %}` part when the sequence is empty. `{% if %}` supports `==`, `!=`, `<`, `>=`, `in`, `not in`, `and`, `or` and `not`, with `{% elif %}` and `{% else %}`. Empty collections and `None` are false, as in Python.',
      },
      {
        term: 'Template inheritance',
        text: 'A base template defines named `{% block %}` regions with default content. A child starts with `{% extends "base.html" %}` and overrides the blocks it needs; `{{ block.super }}` brings back what the parent had in that block. In a child, anything outside a block is ignored, and `{% extends %}` must be the first tag.',
      },
      {
        term: 'Auto-escaping',
        text: 'Variable output is HTML-escaped: `<`, `>`, `&`, `"` and `\'` become entities, so text from users is shown, not executed. A value marked safe skips escaping: the `|safe` filter, `mark_safe()` in Python, and the result of `format_html()`, which escapes each argument before inserting it into its format string.',
      },
      {
        term: 'Callables in templates',
        text: 'The engine calls a callable only if it needs no arguments; otherwise the lookup fails silently. Methods marked `alters_data = True` (as `Model.save()` and `delete()` are) are never called, and classes with `do_not_call_in_templates = True` (such as Django’s enumeration types) are used as they are, so `{{ Status.DONE }}` reads a member instead of calling the class.',
      },
    ],
    examples: [
      {
        title: 'A layout with blocks',
        goal: 'Share a layout between pages and extend, rather than replace, part of it.',
        code: python(
          `import django
from django.conf import settings

settings.configure()
django.setup()

from django.template import Context, Engine

engine = Engine(loaders=[("django.template.loaders.locmem.Loader", {
    "layout.html": (
        "<title>{% block title %}Garden Club{% endblock %}</title>"
        "|{% block crumbs %}Home{% endblock %}|{% block main %}{% endblock %}"
    ),
    "events.html": (
        '{% extends "layout.html" %}'
        "{% block title %}Events - {{ block.super }}{% endblock %}"
        "{% block crumbs %}{{ block.super }} > Events{% endblock %}"
        "this text is outside every block"
        "{% block main %}{{ count }} upcoming{% endblock %}"
    ),
})])
print(engine.get_template("events.html").render(Context({"count": 3})))`,
          '<title>Events - Garden Club</title>|Home > Events|3 upcoming',
        ),
        steps: [
          'The locmem loader keeps templates in a dictionary, which is handy for small examples; projects load files from `templates/` directories.',
          '`{{ block.super }}` places the layout’s own text inside the overridden block, so the title and breadcrumbs grow instead of being replaced.',
          'The sentence between blocks never appears: a child template only contributes block contents.',
          'The child’s blocks are rendered with the same context as the rest of the page.',
        ],
      },
      {
        title: 'Escaping, safe strings and JSON for scripts',
        goal: 'See what auto-escaping does to user data and how to output trusted HTML and JSON correctly.',
        code: python(
          `import django
from django.conf import settings

settings.configure()
django.setup()

from django.template import Context, Engine
from django.utils.html import format_html
from django.utils.safestring import mark_safe

engine = Engine()
card = engine.from_string("<p>{{ bio }}</p> {{ badge }} {{ profile_link }}")
print(card.render(Context({
    "bio": '<b onclick="steal()">Hi</b>',
    "badge": mark_safe("<em>staff</em>"),
    "profile_link": format_html('<a href="/members/{}/">{}</a>', 12, "<Sam & Co>"),
})))
script = engine.from_string('{{ options|json_script:"app-config" }}')
print(script.render(Context({"options": {"formula": "a < b & c"}})))`,
          '<p>&lt;b onclick=&quot;steal()&quot;&gt;Hi&lt;/b&gt;</p> <em>staff</em> <a href="/members/12/">&lt;Sam &amp; Co&gt;</a>\n<script id="app-config" type="application/json">{"formula": "a \\u003C b \\u0026 c"}</script>',
        ),
        steps: [
          'The user-supplied `bio` is escaped, quotes included, so the markup is displayed as text and the handler never runs.',
          '`mark_safe()` is only for HTML you wrote yourself; here it is a constant.',
          '`format_html()` escapes its arguments and marks the result safe, so the link works while the name stays text.',
          '`json_script` outputs a JSON `<script>` element and escapes `<`, `>` and `&` as Unicode escapes, so data cannot close the script tag. JavaScript reads it with `JSON.parse(document.getElementById("app-config").textContent)`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `|safe` on user input',
        text: '`|safe` and `mark_safe()` switch escaping off, so any `<script>` or event handler in the value runs in the visitor’s browser (cross-site scripting). Keep user data escaped and build HTML snippets with `format_html()`.',
      },
      {
        title: 'Escaping for HTML when the context is JavaScript',
        text: 'HTML escaping does not make a value safe inside a `<script>` block or a JavaScript string. Pass data to scripts with `json_script` instead of printing variables into code.',
      },
      {
        title: 'Expecting Python syntax',
        text: 'Templates have no brackets and no call parentheses: `{{ items[0] }}` and `{{ user.get_name() }}` are syntax errors. Write `{{ items.0 }}` and `{{ user.get_name }}`, and compute anything that needs arguments in the view.',
      },
      {
        title: 'Typos that render nothing',
        text: 'A misspelled variable renders as an empty string, while an unknown filter or an unclosed tag (`{% for %}` without `{% endfor %}`) raises `TemplateSyntaxError` when the template is compiled. Test that important values actually appear, for example with `assertContains`.',
      },
      {
        title: 'Database queries hidden in loops',
        text: 'Following a relation inside `{% for %}` (`{{ order.customer.name }}`) runs one query per row. The template cannot batch those queries; the view should pass a queryset built with `select_related()` or `prefetch_related()`.',
      },
    ],
    api: [
      {
        name: 'render',
        signature: 'render(request, template_name, context=None, status=None)',
        summary: 'Renders a template with a context and returns an `HttpResponse`.',
      },
      {
        name: 'Template tags',
        signature:
          '{% for %} {% empty %} {% if %} {% elif %} {% extends %} {% block %} {% include %} {% url %} {% csrf_token %}',
        summary: 'Loops, conditions, inheritance, inclusion, links and the CSRF field.',
      },
      {
        name: 'Common filters',
        signature:
          'default, default_if_none, length, join, pluralize, date, upper, truncatechars, json_script',
        summary: 'Transform values for display; chain them with `|`.',
      },
      {
        name: 'format_html / mark_safe',
        signature: 'format_html(format_string, *args); mark_safe(text)',
        summary: 'Build safe HTML with escaped arguments; mark trusted text as safe.',
      },
    ],
    patterns: [
      {
        title: 'Three-level layouts',
        text: 'Projects often use a site-wide `base.html`, a section layout that extends it (for example with a sidebar), and page templates that extend the section layout. Each level overrides only the blocks it owns.',
      },
      {
        title: 'Custom filters for display rules',
        text: 'Formatting that is repeated in many templates (currency, status badges) goes into a custom filter or tag in an app’s `templatetags` module, loaded with `{% load %}`. Keep them free of database queries.',
      },
    ],
    docs: [
      doc('Django: Templates', 'https://docs.djangoproject.com/en/5.2/topics/templates/'),
      doc(
        'Django: The Django template language',
        'https://docs.djangoproject.com/en/5.2/ref/templates/language/',
      ),
      doc(
        'Django: Built-in template tags and filters',
        'https://docs.djangoproject.com/en/5.2/ref/templates/builtins/',
      ),
    ],
  },
  {
    skillId: 'dj-models',
    version: 1,
    versions: 'Django 5.2 LTS (`CheckConstraint(condition=...)` since 5.1)',
    summary:
      'How a Django model describes a database table: field types and options, primary keys, relationships with their `on_delete` behavior, choices, constraints and model methods.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A model is a Python class that subclasses `models.Model`; each class attribute that is a field becomes a column. Django derives the table name from the app label and the model name (`clinic_appointment`), adds an auto-incrementing `id` primary key unless a field sets `primary_key=True`, and gives every model a manager, `objects`, for queries. `pk` is an alias for whichever field is the primary key.',
      },
      {
        kind: 'paragraph',
        text: 'Field options fall into two groups, and confusing them causes most model bugs. Database options shape the column: `null`, `unique`, `db_index`, `db_default`. Validation options are checked by `full_clean()`, model forms, the admin and serializers, but not by `save()`: `blank`, `choices`, `validators` and the format checks of fields like `EmailField`. `default` is applied in Python when an instance is created without that value.',
      },
      {
        kind: 'code',
        caption: 'Fields, choices, a default, `__str__` and a computed property.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class ClinicConfig(AppConfig):
    name = "__main__"
    label = "clinic"

settings.configure(
    INSTALLED_APPS=["__main__.ClinicConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from datetime import date
from django.db import connection, models

class Appointment(models.Model):
    class Kind(models.TextChoices):
        CHECKUP = "checkup", "Routine checkup"
        VACCINE = "vaccine", "Vaccination"

    patient = models.CharField(max_length=60)
    kind = models.CharField(max_length=10, choices=Kind, default=Kind.CHECKUP)
    day = models.DateField()
    notes = models.TextField(blank=True)
    minutes = models.PositiveSmallIntegerField(default=20)

    def __str__(self):
        return f"{self.patient} on {self.day:%b %d}"

    @property
    def is_long(self):
        return self.minutes > 30

with connection.schema_editor() as editor:
    editor.create_model(Appointment)

a = Appointment.objects.create(patient="Noor", day=date(2026, 3, 9))
b = Appointment.objects.create(
    patient="Ivo", day=date(2026, 3, 10), kind=Appointment.Kind.VACCINE, minutes=45
)
print(a.pk, str(a), a.kind, repr(a.notes), a.is_long)
print(b.id, b.get_kind_display(), b.is_long)
print(Appointment._meta.db_table, [f.name for f in Appointment._meta.get_fields()])`,
          "1 Noor on Mar 09 checkup '' False\n2 Vaccination True\nclinic_appointment ['id', 'patient', 'kind', 'day', 'notes', 'minutes']",
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The examples are single scripts: they install the script itself as an app with an `AppConfig` and create tables with the schema editor. In a project, models live in an app’s `models.py` and tables come from migrations.',
      },
    ],
    concepts: [
      {
        term: '`null` versus `blank`',
        text: '`null=True` lets the column store NULL; `blank=True` lets validation accept an empty value. Text fields normally use `blank=True` alone and store `""` for empty, so there is only one kind of empty. The exception is a text field that is both optional and `unique`: NULLs never collide, empty strings do, so it needs `null=True`. A foreign key or number that may be missing needs both options.',
      },
      {
        term: 'Choices',
        text: '`TextChoices` and `IntegerChoices` define the allowed values with labels. The database stores the value, and Django adds `get_<field>_display()` to return the label. Choices are validation only: `save()` and `create()` happily store any other value, so add a `CheckConstraint` when the database must refuse it.',
      },
      {
        term: 'Relationships',
        text: '`ForeignKey` is many-to-one and stores the related id in a column named `<field>_id`, readable without a query. The reverse side is a manager named by `related_name` (default `<model>_set`). `ManyToManyField` creates a join table and adds links with `add()`, ignoring links that already exist. `OneToOneField` is a unique foreign key whose reverse side is a single object, not a manager.',
      },
      {
        term: '`on_delete`',
        text: 'Every `ForeignKey` and `OneToOneField` says what happens when the referenced row is deleted. `CASCADE` deletes the dependent rows too, `PROTECT` refuses with `ProtectedError`, `RESTRICT` refuses unless the rows are also being deleted by another cascade, `SET_NULL` clears the column (it needs `null=True`), and `SET_DEFAULT` and `SET(...)` assign a value. Django carries these out in Python before deleting.',
      },
      {
        term: 'Constraints',
        text: '`Meta.constraints` adds rules to the table itself, so every write path is covered, including `QuerySet.update()` and raw SQL. `UniqueConstraint(fields=[...])` makes a combination unique, and with `condition=Q(...)` only the matching rows take part. `CheckConstraint(condition=Q(...))` checks a row and can compare columns with `F()`. Violations raise `IntegrityError` from the database; `full_clean()` reports them earlier as a `ValidationError`.',
      },
      {
        term: 'Model methods',
        text: '`__str__` controls how an instance is displayed in the admin, the shell and templates (the default is `Appointment object (1)`). Properties compute values from fields but are not columns, so they cannot be used in `filter()`. Overriding `save()` is possible, but bulk operations and `update()` do not call it.',
      },
    ],
    examples: [
      {
        title: 'Relationships and what deleting does',
        goal: 'Model a team, its players, badges and contracts, and watch `PROTECT`, `SET_NULL` and `CASCADE` at work.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class LeagueConfig(AppConfig):
    name = "__main__"
    label = "league"

settings.configure(
    INSTALLED_APPS=["__main__.LeagueConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django.db import connection, models

class Team(models.Model):
    name = models.CharField(max_length=40)

class Player(models.Model):
    name = models.CharField(max_length=40)
    team = models.ForeignKey(
        Team, on_delete=models.SET_NULL, null=True, blank=True, related_name="roster"
    )

class Badge(models.Model):
    label = models.CharField(max_length=40)
    holders = models.ManyToManyField(Player, related_name="badges")

class Contract(models.Model):
    player = models.OneToOneField(Player, on_delete=models.CASCADE)
    salary = models.IntegerField()

class Fixture(models.Model):
    home = models.ForeignKey(Team, on_delete=models.PROTECT)

with connection.schema_editor() as editor:
    for model in [Team, Player, Badge, Contract, Fixture]:
        editor.create_model(model)

owls = Team.objects.create(name="Owls")
kim = Player.objects.create(name="Kim", team=owls)
Player.objects.create(name="Lee", team=owls)
Contract.objects.create(player=kim, salary=900)
mvp = Badge.objects.create(label="MVP")
mvp.holders.add(kim)
mvp.holders.add(kim)
print(kim.team_id, sorted(p.name for p in owls.roster.all()))
print(mvp.holders.count(), [b.label for b in kim.badges.all()], kim.contract.salary)

fixture = Fixture.objects.create(home=owls)
try:
    owls.delete()
except models.ProtectedError:
    print("refused: a fixture still points to the team")
fixture.delete()
owls.delete()
kim.refresh_from_db()
print(kim.team, Player.objects.count())
deleted, per_model = kim.delete()
print(deleted, sorted(per_model.items()))`,
          "1 ['Kim', 'Lee']\n1 ['MVP'] 900\nrefused: a fixture still points to the team\nNone 2\n3 [('league.Badge_holders', 1), ('league.Contract', 1), ('league.Player', 1)]",
        ),
        steps: [
          '`kim.team_id` is the stored column; `owls.roster` is the reverse manager named by `related_name`.',
          'Adding the same badge twice still leaves one link, and the reverse accessor `kim.badges` reads the same join table.',
          'The `OneToOneField` gives `kim.contract`, a single object.',
          '`PROTECT` stops the first delete before any row is removed. Once the fixture is gone, deleting the team sets the players’ `team` to NULL instead of deleting them; `refresh_from_db()` reloads the in-memory player.',
          'Deleting the player cascades to the contract and removes the join-table row, and `delete()` reports the counts per model.',
        ],
      },
      {
        title: 'Rules enforced by the database',
        goal: 'Allow one active booking per room and night, limit the number of guests, and see where each violation is caught.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class HotelConfig(AppConfig):
    name = "__main__"
    label = "hotel"

settings.configure(
    INSTALLED_APPS=["__main__.HotelConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from datetime import date
from django.core.exceptions import ValidationError
from django.db import IntegrityError, connection, models, transaction
from django.db.models import Q

class Booking(models.Model):
    room = models.CharField(max_length=10)
    night = models.DateField()
    guests = models.PositiveSmallIntegerField()
    cancelled = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["room", "night"], condition=Q(cancelled=False), name="one_active_booking"
            ),
            models.CheckConstraint(condition=Q(guests__lte=4), name="at_most_four_guests"),
        ]

with connection.schema_editor() as editor:
    editor.create_model(Booking)

night = date(2026, 7, 1)
Booking.objects.create(room="12", night=night, guests=2, cancelled=True)
Booking.objects.create(room="12", night=night, guests=3)
try:
    with transaction.atomic():
        Booking.objects.create(room="12", night=night, guests=1)
except IntegrityError as e:
    print("database:", e)

try:
    Booking(room="14", night=night, guests=6).full_clean()
except ValidationError as e:
    print("validation:", e.messages)
print(Booking.objects.count())`,
          "database: UNIQUE constraint failed: hotel_booking.room, hotel_booking.night\nvalidation: ['Constraint “at_most_four_guests” is violated.']\n2",
        ),
        steps: [
          'The conditional unique constraint ignores the cancelled booking, so the second booking is accepted and the third is refused by the database.',
          'The failing insert runs inside `transaction.atomic()`, so the error is contained; on PostgreSQL that matters, because a failed statement breaks the surrounding transaction.',
          '`full_clean()` checks fields and `Meta.constraints` before anything is written and raises `ValidationError`, which is what a model form shows as an error.',
          'Only two rows exist: neither invalid booking reached the table.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting `save()` to validate',
        text: '`save()` and `create()` do not call `full_clean()`, so `choices`, `blank=False`, `max_length` on SQLite and `EmailField` formats are not checked there. Call `full_clean()` yourself, go through a form or serializer, or move the rule into a constraint.',
      },
      {
        title: '`null=True` on text fields',
        text: 'Allowing NULL on a `CharField` creates two empty values, `None` and `""`, and queries must check both. Use `blank=True` and the empty string, unless the field is unique and optional.',
      },
      {
        title: 'A required field left out',
        text: 'A field without a default and without `null=True` starts as `None`, and the INSERT fails with `IntegrityError: NOT NULL constraint failed`. This is common for foreign keys: pass the related object, or make the relation optional with `null=True, blank=True`.',
      },
      {
        title: '`SET_NULL` without `null=True`',
        text: 'Django cannot set a NOT NULL column to NULL; the system check framework reports the field as invalid (`fields.E320`). Add `null=True` (and usually `blank=True`) or choose another `on_delete`.',
        wrong: fragment('python', 'owner = models.ForeignKey(User, on_delete=models.SET_NULL)'),
        right: fragment(
          'python',
          'owner = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)',
        ),
      },
      {
        title: 'Checking uniqueness in Python only',
        text: 'Code that asks "does this row exist?" before inserting has a race: two requests can both see nothing and both insert. Only a unique constraint in the database prevents duplicates; catch `IntegrityError` where a duplicate is expected.',
      },
    ],
    api: [
      {
        name: 'Common fields',
        signature:
          'CharField(max_length=...), TextField, IntegerField, DecimalField, BooleanField, DateField, DateTimeField, EmailField, SlugField',
        summary: 'Column types with matching validation.',
      },
      {
        name: 'Relationship fields',
        signature:
          'ForeignKey(To, on_delete=..., related_name=...), ManyToManyField(To), OneToOneField(To, on_delete=...)',
        summary: 'Many-to-one, many-to-many and one-to-one relations.',
      },
      {
        name: 'Field options',
        signature: 'null, blank, default, db_default, unique, choices, primary_key, db_index',
        summary: 'Column behavior (`null`, `unique`) and validation behavior (`blank`, `choices`).',
      },
      {
        name: 'Meta.constraints',
        signature:
          'UniqueConstraint(fields=[...], condition=Q(...), name=...); CheckConstraint(condition=Q(...), name=...)',
        summary: 'Table-level rules enforced by the database and by `full_clean()`.',
      },
      {
        name: 'Model instance methods',
        signature: 'save(), delete(), full_clean(), refresh_from_db(), get_FOO_display()',
        summary: 'Persist, remove, validate and reload an instance; `FOO` is the field name.',
      },
    ],
    patterns: [
      {
        title: 'Status fields with choices and a constraint',
        text: 'Workflow states (`draft`, `published`, `archived`) are a `TextChoices` class on the model, used in code as `Article.Status.PUBLISHED`. A `CheckConstraint` with `status__in` keeps scripts and bulk updates from writing anything else.',
      },
      {
        title: 'Soft references for history',
        text: 'Records that must survive, such as invoices, point to customers with `PROTECT`, while optional links such as "assigned to" use `SET_NULL`. Choosing `on_delete` per relation is a business decision, not a default to copy.',
      },
    ],
    docs: [
      doc('Django: Models', 'https://docs.djangoproject.com/en/5.2/topics/db/models/'),
      doc(
        'Django: Model field reference',
        'https://docs.djangoproject.com/en/5.2/ref/models/fields/',
      ),
      doc(
        'Django: Constraints reference',
        'https://docs.djangoproject.com/en/5.2/ref/models/constraints/',
      ),
    ],
  },
  {
    skillId: 'dj-orm',
    version: 1,
    versions: 'Django 5.2 LTS',
    summary:
      'How to read and change data with the Django ORM: QuerySets, `filter()`, `exclude()` and `get()`, field lookups, `Q` and `F` expressions, ordering, `values()`, aggregation and annotation.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A model’s manager (`Trail.objects`) creates QuerySets. A QuerySet describes a query and is lazy: `filter()`, `exclude()`, `order_by()` and the rest each return a new QuerySet without touching the database. The SQL runs when you need the rows: iterating, `list()`, slicing with a step, `len()`, `bool()`, or methods that return a value such as `get()`, `count()`, `first()` and `exists()`.',
      },
      {
        kind: 'paragraph',
        text: 'Conditions are keyword arguments of the form `field__lookup=value`. The double underscore separates the field from the lookup (`length_km__lte=9`) and also follows relations (`region__name="Alps"`, `trails__is_open=True`). Without a lookup the comparison is `exact`. Several keyword arguments in one call are combined with AND.',
      },
      {
        kind: 'list',
        items: [
          'Comparison: `gt`, `gte`, `lt`, `lte`, `range` (inclusive at both ends), `in`.',
          'Text: `contains`, `icontains`, `startswith`, `istartswith`, `iexact`.',
          'Missing values: `isnull=True`.',
          'Dates: `year`, `month`, `date`, combinable with comparisons (`day__year__gte=2025`).',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: '`get()` must match exactly one row: it raises `Model.DoesNotExist` for none and `Model.MultipleObjectsReturned` for several. When "none" is a normal outcome, use `filter(...).first()`, which returns `None`.',
      },
    ],
    concepts: [
      {
        term: '`Q` objects',
        text: 'Keyword arguments can only say AND. `Q(...)` wraps a condition so it can be combined with `|` (OR), `&` (AND) and `~` (NOT). Python’s precedence applies, so `&` binds tighter than `|`; add parentheses whenever you mix them. `Q` objects passed positionally must come before keyword arguments.',
      },
      {
        term: '`F` expressions',
        text: '`F("field")` refers to a column inside the query. It lets one column be compared with another (`visits__gt=F("length_km") * 40`) and lets `update()` change values in SQL (`visits=F("visits") + 1`), which avoids lost updates when two requests change the same row. After assigning an `F` to an instance attribute and saving, reload with `refresh_from_db()` to see the number.',
      },
      {
        term: 'Ordering and slicing',
        text: '`order_by("name")` sorts ascending, `"-name"` descending, and several fields break ties in order. Slicing becomes `LIMIT` and `OFFSET`. `first()` and `last()` respect the ordering (falling back to the primary key) and return `None` when nothing matches.',
      },
      {
        term: '`values()` and `values_list()`',
        text: '`values("name", "region__name")` returns dictionaries and `values_list(..., flat=True)` plain values for one field: cheaper than model instances when you only need a few columns. `distinct()` removes duplicate rows, which appear when a query follows a one-to-many relation.',
      },
      {
        term: 'Aggregation and annotation',
        text: '`aggregate()` turns the whole QuerySet into one dictionary of totals; unnamed results are keyed like `length_km__sum`. `annotate()` adds a computed value to every row, grouping by the model, for example a count of related rows. Aggregates over no rows return `None` except `Count` (0); pass `default=0` to get a number. An aggregate can take `filter=Q(...)` to count only some rows.',
      },
    ],
    examples: [
      {
        title: 'Filters, lookups and single objects',
        goal: 'Select trails with lookups and relations, and handle the errors of `get()`.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class HikingConfig(AppConfig):
    name = "__main__"
    label = "hiking"

settings.configure(
    INSTALLED_APPS=["__main__.HikingConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django.db import connection, models

class Region(models.Model):
    name = models.CharField(max_length=30)

class Trail(models.Model):
    name = models.CharField(max_length=40)
    region = models.ForeignKey(Region, on_delete=models.CASCADE, related_name="trails")
    length_km = models.IntegerField()
    is_open = models.BooleanField(default=True)

with connection.schema_editor() as editor:
    editor.create_model(Region)
    editor.create_model(Trail)

alps, coast = Region.objects.create(name="Alps"), Region.objects.create(name="Coast")
for name, region, km, is_open in [
    ("Ridge Walk", alps, 12, True), ("Lake Loop", alps, 5, True),
    ("Glacier Path", alps, 18, False), ("Dune Trail", coast, 7, True),
    ("Cliff Edge", coast, 9, True),
]:
    Trail.objects.create(name=name, region=region, length_km=km, is_open=is_open)

def names(qs):
    return [t.name for t in qs.order_by("name")]

print(names(Trail.objects.filter(length_km__lte=9)))
print(names(Trail.objects.filter(region__name="Alps").exclude(is_open=False)))
print(names(Trail.objects.filter(length_km__range=(7, 12), name__icontains="e")))
print(Trail.objects.filter(name__startswith="X").first())

for lookup in [{"region": coast}, {"name": "Summit Run"}]:
    try:
        Trail.objects.get(**lookup)
    except Trail.MultipleObjectsReturned:
        print("more than one trail")
    except Trail.DoesNotExist:
        print("no such trail")`,
          "['Cliff Edge', 'Dune Trail', 'Lake Loop']\n['Lake Loop', 'Ridge Walk']\n['Cliff Edge', 'Dune Trail', 'Ridge Walk']\nNone\nmore than one trail\nno such trail",
        ),
        steps: [
          '`length_km__lte=9` is `length_km <= 9`.',
          '`region__name` joins the region table; `exclude()` removes the closed glacier path from the Alps trails.',
          'Two conditions in one `filter()` must both hold: 7 to 12 km and an `e` anywhere in the name, ignoring case.',
          '`first()` on an empty result returns `None` instead of raising.',
          '`get()` raises a different exception for "several" and "none"; both are attributes of the model class.',
        ],
      },
      {
        title: '`Q`, `F`, ordering and `values()`',
        goal: 'Combine conditions with OR, update a counter in the database, compare two columns and fetch just the columns you need.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class HikingConfig(AppConfig):
    name = "__main__"
    label = "hiking"

settings.configure(
    INSTALLED_APPS=["__main__.HikingConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django.db import connection, models
from django.db.models import F, Q

class Trail(models.Model):
    name = models.CharField(max_length=40)
    difficulty = models.CharField(max_length=10)
    length_km = models.IntegerField()
    visits = models.IntegerField(default=0)

with connection.schema_editor() as editor:
    editor.create_model(Trail)

Trail.objects.bulk_create([
    Trail(name="Ridge Walk", difficulty="hard", length_km=12, visits=340),
    Trail(name="Lake Loop", difficulty="easy", length_km=5, visits=910),
    Trail(name="Glacier Path", difficulty="hard", length_km=18, visits=75),
    Trail(name="Dune Trail", difficulty="easy", length_km=7, visits=520),
])

hard_or_busy = Trail.objects.filter(Q(difficulty="hard") | Q(visits__gt=500))
print(sorted(hard_or_busy.values_list("name", flat=True)))
print(Trail.objects.filter(~Q(difficulty="hard"), length_km__gt=6).values_list("name", flat=True)[0])

print(Trail.objects.filter(difficulty="easy").update(visits=F("visits") + 10))
print(list(Trail.objects.filter(visits__gt=F("length_km") * 70).values_list("name", "visits")))
print(list(Trail.objects.order_by("-visits", "name").values("name")[:2]))`,
          "['Dune Trail', 'Glacier Path', 'Lake Loop', 'Ridge Walk']\nDune Trail\n2\n[('Lake Loop', 920), ('Dune Trail', 530)]\n[{'name': 'Lake Loop'}, {'name': 'Dune Trail'}]",
        ),
        steps: [
          'The `|` between two `Q` objects is an OR: the hard trails plus the busy ones.',
          '`~Q` negates its condition and is ANDed with the keyword argument that follows it.',
          '`update()` runs one `UPDATE ... SET visits = visits + 10` and returns the number of rows changed; no instances are loaded.',
          '`F("length_km") * 70` is computed per row in SQL, so each trail is compared with its own length.',
          '`values()` with a slice returns dictionaries for the two most visited trails, using `LIMIT 2`.',
        ],
      },
      {
        title: 'Totals and per-group values',
        goal: 'Compute totals for all trails and statistics per region in single queries.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class HikingConfig(AppConfig):
    name = "__main__"
    label = "hiking"

settings.configure(
    INSTALLED_APPS=["__main__.HikingConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django.db import connection, models
from django.db.models import Count, Max, Q, Sum

class Region(models.Model):
    name = models.CharField(max_length=30)

class Trail(models.Model):
    region = models.ForeignKey(Region, on_delete=models.CASCADE, related_name="trails")
    length_km = models.IntegerField()
    is_open = models.BooleanField(default=True)

with connection.schema_editor() as editor:
    editor.create_model(Region)
    editor.create_model(Trail)

alps, coast, plains = (Region.objects.create(name=n) for n in ["Alps", "Coast", "Plains"])
for region, km, is_open in [(alps, 12, True), (alps, 5, True), (alps, 18, False), (coast, 7, True)]:
    Trail.objects.create(region=region, length_km=km, is_open=is_open)

print(Trail.objects.aggregate(Sum("length_km"), longest=Max("length_km")))
print(Trail.objects.filter(length_km__gt=50).aggregate(total=Sum("length_km", default=0)))

regions = Region.objects.annotate(
    trail_count=Count("trails"),
    open_count=Count("trails", filter=Q(trails__is_open=True)),
    km=Sum("trails__length_km"),
).order_by("name")
for r in regions:
    print(r.name, r.trail_count, r.open_count, r.km)
print([r.name for r in regions.filter(trail_count__gte=2)])`,
          "{'longest': 18, 'length_km__sum': 42}\n{'total': 0}\nAlps 3 2 35\nCoast 1 1 7\nPlains 0 0 None\n['Alps']",
        ),
        steps: [
          '`aggregate()` returns one dictionary; the unnamed sum gets the key `length_km__sum`.',
          'No trail is longer than 50 km, so `Sum` would be `None`; `default=0` turns it into 0.',
          '`annotate()` groups by region. `Count` gives 0 for the region without trails, while `Sum` gives `None` there.',
          'The `filter` argument counts only open trails without restricting the other annotations.',
          'Filtering on an annotation becomes a `HAVING` clause and keeps or drops whole groups.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting a QuerySet to run when it is built',
        text: 'Building a QuerySet runs no SQL, and an unused one never runs. Conversely, each new QuerySet derived with `filter()` or `all()` runs its own query when evaluated. Evaluate once and reuse the result when you need the rows several times.',
      },
      {
        title: 'Using `get()` for optional lookups',
        text: 'An uncaught `DoesNotExist` in a view becomes a 500 error. Catch it, use `filter(...).first()`, or in views `get_object_or_404()`. Also validate input types first: `get(pk="abc")` raises `ValueError`.',
      },
      {
        title: 'Mixing `&` and `|` without parentheses',
        text: '`Q(a) | Q(b) & Q(c)` means `a OR (b AND c)`, which is rarely what the reader assumes. Write the parentheses even when precedence would give the right answer.',
      },
      {
        title: 'Read, change, save for counters',
        text: 'Loading a row, adding one in Python and saving loses updates when two requests interleave. Let the database do the arithmetic.',
        wrong: fragment(
          'python',
          `trail = Trail.objects.get(pk=pk)
trail.visits += 1
trail.save()`,
        ),
        right: fragment('python', 'Trail.objects.filter(pk=pk).update(visits=F("visits") + 1)'),
      },
      {
        title: 'Counting across two relations at once',
        text: 'Annotating `Count("trails")` and `Count("guides")` on the same query joins both tables, so each count is multiplied by the other. Use `Count(..., distinct=True)` for counts, or subqueries for sums.',
      },
    ],
    api: [
      {
        name: 'Narrowing',
        signature: 'filter(...), exclude(...), get(...), first(), last(), distinct()',
        summary: 'Select rows; `get()` expects exactly one.',
      },
      {
        name: 'Expressions',
        signature: 'Q(...) | Q(...), ~Q(...), F("field") + 1',
        summary: 'OR and NOT conditions; column references computed in SQL.',
      },
      {
        name: 'Shaping results',
        signature: 'order_by("-field"), values(...), values_list(..., flat=True), qs[:10]',
        summary: 'Sort, select columns and limit.',
      },
      {
        name: 'Aggregation',
        signature: 'aggregate(total=Sum("f", default=0)), annotate(n=Count("rel", filter=Q(...)))',
        summary: 'Totals for the whole QuerySet, or a value per row.',
      },
      {
        name: 'Writing',
        signature: 'create(...), update(...), delete(), get_or_create(...), update_or_create(...)',
        summary:
          'Insert, change and remove rows; `update()` and `delete()` work on the whole QuerySet.',
      },
    ],
    patterns: [
      {
        title: 'Query methods on a custom QuerySet',
        text: 'Projects name their common filters with a `QuerySet` subclass (`Trail.objects.open().in_region(alps)`) attached with `as_manager()`. Views then read like the business rules and the conditions live in one place.',
      },
      {
        title: 'Dashboards from one query',
        text: 'Counts and totals per category come from `annotate()` with conditional aggregates, not from a loop that queries each category. One grouped query stays fast as data grows.',
      },
    ],
    docs: [
      doc('Django: Making queries', 'https://docs.djangoproject.com/en/5.2/topics/db/queries/'),
      doc(
        'Django: QuerySet API reference',
        'https://docs.djangoproject.com/en/5.2/ref/models/querysets/',
      ),
      doc('Django: Aggregation', 'https://docs.djangoproject.com/en/5.2/topics/db/aggregation/'),
    ],
  },
  {
    skillId: 'dj-migrations',
    version: 1,
    versions: 'Django 5.2 LTS',
    summary:
      'How Django migrations record schema changes as files, apply them to each database in order, carry data changes with `RunPython`, and how to read, reverse and repair them.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Migrations are the version history of your schema. `makemigrations` compares your models with the state described by the existing migration files and writes a new file with the operations needed to get from one to the other; it never touches a database. `migrate` applies unapplied migrations to the database and records each one by app and name in the `django_migrations` table. Migration files are code: they are reviewed and committed, and every environment applies the same files.',
      },
      {
        kind: 'list',
        items: [
          '`python manage.py makemigrations [app] [--name descriptive_name] [--dry-run]` writes (or with `--dry-run` only reports) new migrations.',
          '`python manage.py migrate [app] [target]` applies migrations, or unapplies back to `target`; `zero` unapplies all of an app’s migrations.',
          '`python manage.py showmigrations` lists migrations with `[X]` for applied and `[ ]` for pending.',
          '`python manage.py sqlmigrate app 0002` prints the SQL a migration would run.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Each migration has `dependencies` (the migrations that must run first, including ones in other apps when a relation crosses apps) and a list of `operations` such as `CreateModel`, `AddField`, `AlterField`, `RenameField`, `AddConstraint` and `RunPython`. The numbers in file names only order an app’s migrations by convention; the dependency graph is what `migrate` follows.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Always read a generated migration before committing it. If you renamed a field and the autodetector could not tell, it may produce `RemoveField` plus `AddField`, which drops the column and its data; the fix is a `RenameField` operation.',
      },
    ],
    concepts: [
      {
        term: 'Historical models',
        text: 'Inside `RunPython`, get models with `apps.get_model("app_label", "Model")`, never by importing them. The `apps` argument holds the models as they were at that point in the migration history: the fields that existed then, without your custom methods, and with custom managers only if they set `use_in_migrations = True`. Importing the current model would break as soon as a later change renames or removes a field.',
      },
      {
        term: 'Operation order',
        text: 'Operations in one migration run in sequence and each sees the state left by the previous ones. A data migration that uses a new field must come after the `AddField`, in the same migration or a later one.',
      },
      {
        term: 'Reversibility',
        text: 'Schema operations know their inverse, so `migrate app 0001` can undo them. `RunPython` and `RunSQL` are reversible only when given reverse code: a function, `RunPython.noop` when undoing needs no work, or `reverse_sql`. Unapplying an irreversible migration raises `IrreversibleError` before anything changes.',
      },
      {
        term: 'One-off defaults',
        text: 'Adding a non-null field to a table with rows needs a value for those rows. `makemigrations` asks for one; it is written into the migration with `preserve_default=False`, which means the value fills existing rows during the migration but does not become the model’s default.',
      },
      {
        term: 'Conflicts and merges',
        text: 'When two branches each add a migration on top of the same parent, the app has two leaf nodes and `migrate` refuses to run. `makemigrations --merge` creates a migration that depends on both. Renaming files does not help, because the graph comes from `dependencies`.',
      },
    ],
    syntax: [
      {
        title: 'A generated migration that adds a required field',
        code: fragment(
          'python',
          `class Migration(migrations.Migration):
    dependencies = [("garden", "0002_seed_plants")]

    operations = [
        migrations.AddField(
            model_name="plant",
            name="sunlight",
            field=models.CharField(max_length=10, default="partial"),
            preserve_default=False,   # "partial" only fills existing rows
        ),
    ]`,
        ),
      },
    ],
    examples: [
      {
        title: 'The migration workflow end to end',
        goal: 'Apply two committed migrations (one of them a reversible data migration), see what `makemigrations` would add next, then roll back.',
        code: python(
          `import os
import sys
import tempfile
from pathlib import Path

import django
from django.apps import AppConfig
from django.conf import settings

# Two migration files, as makemigrations would have written them.
package = Path(tempfile.mkdtemp()) / "garden_migrations"
package.mkdir()
(package / "__init__.py").write_text("")
(package / "0001_initial.py").write_text('''
from django.db import migrations, models

class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel("Plant", [
            ("id", models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("name", models.CharField(max_length=40)),
        ]),
    ]
''')
(package / "0002_seed_plants.py").write_text('''
from django.db import migrations

def seed(apps, schema_editor):
    Plant = apps.get_model("garden", "Plant")
    Plant.objects.bulk_create([Plant(name="Fern"), Plant(name="Basil")])

def unseed(apps, schema_editor):
    apps.get_model("garden", "Plant").objects.filter(name__in=["Fern", "Basil"]).delete()

class Migration(migrations.Migration):
    dependencies = [("garden", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
''')
sys.path.insert(0, str(package.parent))
os.chdir(package.parent)

class GardenConfig(AppConfig):
    name = "__main__"
    label = "garden"

settings.configure(
    INSTALLED_APPS=["__main__.GardenConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    MIGRATION_MODULES={"garden": "garden_migrations"},
)
django.setup()

from django.core.management import call_command
from django.db import models

class Plant(models.Model):  # the current model has a field the migrations lack
    name = models.CharField(max_length=40)
    height_cm = models.PositiveIntegerField(null=True)

call_command("showmigrations", "garden")
call_command("migrate", "garden")
print(sorted(Plant.objects.values_list("name", flat=True)))
call_command("makemigrations", "garden", "--dry-run")
call_command("migrate", "garden", "0001")
print(Plant.objects.count())`,
          "garden\n [ ] 0001_initial\n [ ] 0002_seed_plants\nOperations to perform:\n  Apply all migrations: garden\nRunning migrations:\n  Applying garden.0001_initial... OK\n  Applying garden.0002_seed_plants... OK\n['Basil', 'Fern']\nMigrations for 'garden':\n  garden_migrations/0003_plant_height_cm.py\n    + Add field height_cm to plant\nOperations to perform:\n  Target specific migration: 0001_initial, from garden\nRunning migrations:\n  Rendering model states... DONE\n  Unapplying garden.0002_seed_plants... OK\n0",
        ),
        steps: [
          '`MIGRATION_MODULES` points the app at the package of migration files; in a project they live in the app’s `migrations/` folder.',
          '`showmigrations` lists both as pending, and `migrate` applies them in dependency order. The data migration creates rows through the historical `Plant`.',
          '`makemigrations --dry-run` diffs the current model against the state the two files describe and reports the one missing operation, named after the change, without writing a file.',
          'Migrating back to `0001` runs `unseed`, the reverse function, so the rows disappear while the table stays.',
        ],
      },
      {
        title: 'Which operations can be undone',
        goal: 'Read the description and reversibility of typical operations without running them.',
        code: python(
          `import django
from django.conf import settings

settings.configure()
django.setup()

from django.db import migrations, models

def fill_codes(apps, schema_editor):
    pass

operations = [
    migrations.AddField("plant", "height_cm", models.PositiveIntegerField(null=True)),
    migrations.AlterField("plant", "name", models.CharField(max_length=80)),
    migrations.RenameModel("Plant", "Specimen"),
    migrations.RunPython(fill_codes),
    migrations.RunPython(fill_codes, migrations.RunPython.noop),
    migrations.RunSQL("UPDATE garden_plant SET name = TRIM(name)"),
]
for operation in operations:
    print(operation.describe(), "->", operation.reversible)`,
          'Add field height_cm to plant -> True\nAlter field name on plant -> True\nRename model Plant to Specimen -> True\nRaw Python operation -> False\nRaw Python operation -> True\nRaw SQL operation -> False',
        ),
        steps: [
          '`describe()` is the text `makemigrations` and `migrate --plan` print for each operation.',
          'Schema operations compute their inverse from the state, so they are always reversible.',
          '`RunPython` without a second function, and `RunSQL` without `reverse_sql`, cannot be undone.',
          '`RunPython.noop` declares that rolling back needs no work, which is honest for changes that may safely stay, such as trimming whitespace.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Importing models in a data migration',
        text: '`from garden.models import Plant` inside a migration uses today’s model, so the migration breaks for anyone who runs it after the model changes. Inside the function, write `Plant = apps.get_model("garden", "Plant")` instead.',
      },
      {
        title: 'Editing a migration that was already applied',
        text: 'Django tracks applied migrations by name, not by content. Changing an applied file means fresh databases get the new version and existing ones never do. Add a new migration instead.',
      },
      {
        title: 'Deleting migrations to fix a problem',
        text: 'Deleting or regenerating migration files rewrites shared history; other environments then disagree about what has been applied. For "no such table" errors, run `showmigrations` and apply what is pending. For conflicts, create a merge migration.',
      },
      {
        title: 'Running `makemigrations` on servers',
        text: 'Generating migrations per environment produces different files and names, and the histories drift apart. Create migrations in development, commit them, and only run `migrate` during deployment.',
      },
      {
        title: 'Renaming columns in one step under load',
        text: 'During a rolling deployment, old app servers still query the old column name. For zero downtime, add the new column, write to both, backfill, switch reads, and remove the old column in a later release.',
      },
    ],
    api: [
      {
        name: 'Commands',
        signature: 'makemigrations, migrate, showmigrations, sqlmigrate, makemigrations --merge',
        summary: 'Write, apply, list, inspect and merge migrations.',
      },
      {
        name: 'Schema operations',
        signature:
          'CreateModel, DeleteModel, AddField, RemoveField, AlterField, RenameField, AddIndex, AddConstraint',
        summary: 'Reversible changes generated by the autodetector.',
      },
      {
        name: 'RunPython',
        signature: 'RunPython(code, reverse_code=None); RunPython.noop',
        summary: 'Data changes in Python using historical models from `apps`.',
      },
      {
        name: 'RunSQL',
        signature: 'RunSQL(sql, reverse_sql=None)',
        summary: 'Raw SQL, reversible only with `reverse_sql`.',
      },
    ],
    patterns: [
      {
        title: 'Migrate as a deployment step',
        text: 'Pipelines run `migrate` once per deployment, before or while new code starts, and CI runs `makemigrations --check --dry-run` to fail the build when a model change has no migration.',
      },
      {
        title: 'Expand, then contract',
        text: 'Large or risky changes are split across releases: first add nullable columns or new tables, backfill in batches, then add constraints and remove old columns once no running code uses them.',
      },
    ],
    docs: [
      doc('Django: Migrations', 'https://docs.djangoproject.com/en/5.2/topics/migrations/'),
      doc(
        'Django: Migration operations',
        'https://docs.djangoproject.com/en/5.2/ref/migration-operations/',
      ),
      doc(
        'Django: Writing migrations',
        'https://docs.djangoproject.com/en/5.2/howto/writing-migrations/',
      ),
    ],
  },
  {
    skillId: 'dj-forms',
    version: 1,
    versions: 'Django 5.2 LTS',
    summary:
      'How Django forms turn submitted strings into validated Python values, report errors per field, add custom and cross-field rules, and save model instances safely with `ModelForm`.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Everything a browser submits is text. A form class declares the fields you expect; binding it to data (`SignupForm(request.POST)`) and calling `is_valid()` runs validation for every field: convert the string to a Python value, check it with validators, then run your own cleaning methods. Valid values end up in `form.cleaned_data`; problems end up in `form.errors`, a dictionary of messages per field that templates render next to the inputs.',
      },
      {
        kind: 'paragraph',
        text: 'A form created without data is unbound: `is_valid()` is `False` but there are no errors, which is what you want when a page first shows an empty form. Any data argument, even an empty dictionary, makes the form bound. That is why views often write `SignupForm(request.POST or None)`. `initial` values only fill the inputs of an unbound form; they are not defaults for submitted data.',
      },
      {
        kind: 'code',
        caption: 'Binding, conversion and errors.',
        code: python(
          `import django
from django.conf import settings

settings.configure()
django.setup()

from django import forms

class SignupForm(forms.Form):
    nickname = forms.CharField(max_length=12)
    age = forms.IntegerField(min_value=13)
    newsletter = forms.BooleanField(required=False)
    website = forms.URLField(required=False, assume_scheme="https")

empty = SignupForm()
print(empty.is_bound, empty.is_valid(), dict(empty.errors))

form = SignupForm({"nickname": "  pixel  ", "age": "27", "website": ""})
print(form.is_bound, form.is_valid())
print(form.cleaned_data)

bad = SignupForm({"nickname": "a-very-long-nickname", "age": "ten", "website": "nope"})
print(bad.is_valid(), sorted(bad.errors))
print(bad.errors["nickname"][0])
print({name: [e["code"] for e in errs] for name, errs in bad.errors.get_json_data().items()})`,
          "False False {}\nTrue True\n{'nickname': 'pixel', 'age': 27, 'newsletter': False, 'website': ''}\nFalse ['age', 'nickname', 'website']\nEnsure this value has at most 12 characters (it has 20).\n{'nickname': ['max_length'], 'age': ['invalid'], 'website': ['invalid']}",
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Read values from `cleaned_data`, never from `request.POST`, after validation: only `cleaned_data` holds converted, checked values (`27`, not `"27"`; stripped text; `False` for an unchecked box).',
      },
    ],
    concepts: [
      {
        term: 'Field cleaning',
        text: 'Each field first converts the raw value (`to_python()`); if that fails, its validators do not run. Then the required check and validators such as `max_length` and `min_value` run. `CharField` strips surrounding whitespace by default, so a value of only spaces counts as missing. Fields are required unless `required=False`, which matters for `BooleanField`: required means the box must be checked.',
      },
      {
        term: '`clean_<field>()`',
        text: 'A method named after a field runs after that field’s own validation, reads `self.cleaned_data["field"]`, and must return the value to keep; whatever it returns replaces the value. Raising `ValidationError` attaches the message to that field.',
      },
      {
        term: '`clean()` and `add_error()`',
        text: '`clean()` runs after all field cleaning, even if some fields failed, so read values with `cleaned_data.get()`. An error raised there belongs to no field and is listed by `non_field_errors()` (key `__all__`). `self.add_error("field", message)` attaches a cross-field error to one field and removes that field from `cleaned_data`.',
      },
      {
        term: 'Error codes',
        text: 'Every error has a machine-readable `code` (`required`, `invalid`, `max_length`...) as well as a translated message. `errors.get_json_data()` and `errors.as_json()` expose both, and JavaScript or APIs should branch on the code.',
      },
      {
        term: '`ModelForm`',
        text: 'A `ModelForm` builds fields from a model, listed in `Meta.fields`. Validation also runs model validation, including `unique` checks with a query and `Meta.constraints`, and copies the cleaned values onto `form.instance`. `save()` writes the instance; `save(commit=False)` returns it unsaved so the view can set values the user must not control.',
      },
    ],
    examples: [
      {
        title: 'Field rules and cross-field rules',
        goal: 'Normalize one field, reject a value, and compare two dates in `clean()`.',
        code: python(
          `import django
from django.conf import settings

settings.configure()
django.setup()

from django import forms

class TripForm(forms.Form):
    destination = forms.CharField()
    depart = forms.DateField()
    return_on = forms.DateField()
    travelers = forms.IntegerField(min_value=1)

    def clean_destination(self):
        value = self.cleaned_data["destination"].title()
        if value == "Atlantis":
            raise forms.ValidationError("We do not fly there.", code="unknown")
        return value

    def clean(self):
        cleaned = super().clean()
        depart, back = cleaned.get("depart"), cleaned.get("return_on")
        if depart and back and back < depart:
            self.add_error("return_on", "Return must not be before departure.")
        if cleaned.get("travelers", 0) > 6:
            raise forms.ValidationError("Groups over six must call us.")
        return cleaned

ok = TripForm({"destination": "lisbon", "depart": "2026-05-02",
               "return_on": "2026-05-09", "travelers": "2"})
print(ok.is_valid(), ok.cleaned_data["destination"], ok.cleaned_data["depart"])

trip = TripForm({"destination": "atlantis", "depart": "2026-05-09",
                 "return_on": "2026-05-02", "travelers": "8"})
print(trip.is_valid())
for name, messages in trip.errors.items():
    print(name, list(messages))
print("return_on" in trip.cleaned_data, list(trip.non_field_errors()))`,
          "True Lisbon 2026-05-02\nFalse\ndestination ['We do not fly there.']\nreturn_on ['Return must not be before departure.']\n__all__ ['Groups over six must call us.']\nFalse ['Groups over six must call us.']",
        ),
        steps: [
          '`clean_destination()` returns the title-cased value, so `cleaned_data` holds `Lisbon`; the date field already converted its string to a `date`.',
          'For the second form, the destination error is attached to its field and validation continues with the other fields.',
          '`clean()` uses `.get()` because a field that failed is missing from `cleaned_data`.',
          '`add_error()` puts the date message on `return_on` and removes that value; the raised error is a non-field error under `__all__`.',
        ],
      },
      {
        title: 'A `ModelForm` with a safe field list',
        goal: 'Let members edit their profile, catch duplicate emails, and set fields the user must not control in the view.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class ClubConfig(AppConfig):
    name = "__main__"
    label = "club"

settings.configure(
    INSTALLED_APPS=["__main__.ClubConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django import forms
from django.db import connection, models

class Member(models.Model):
    email = models.EmailField(unique=True)
    display_name = models.CharField(max_length=40)
    bio = models.TextField(blank=True)
    is_moderator = models.BooleanField(default=False)
    invited_by = models.CharField(max_length=40, blank=True)

class ProfileForm(forms.ModelForm):
    class Meta:
        model = Member
        fields = ["email", "display_name", "bio"]

with connection.schema_editor() as editor:
    editor.create_model(Member)
Member.objects.create(email="mo@example.org", display_name="Mo")

duplicate = ProfileForm({"email": "mo@example.org", "display_name": "Copycat"})
print(duplicate.is_valid(), duplicate.errors["email"][0])

form = ProfileForm({"email": "ana@example.org", "display_name": "Ana", "is_moderator": "on"})
print(form.is_valid(), list(form.fields))
member = form.save(commit=False)
member.invited_by = "Mo"
member.save()
print(member.pk, member.is_moderator, member.invited_by, repr(member.bio))

edit = ProfileForm({"email": "ana@example.org", "display_name": "Ana B."}, instance=member)
print(edit.is_valid(), edit.save().display_name, Member.objects.count())`,
          "False Member with this Email already exists.\nTrue ['email', 'display_name', 'bio']\n2 False Mo ''\nTrue Ana B. 2",
        ),
        steps: [
          'Model validation checks `unique=True` with a query, so the duplicate becomes a form error instead of an `IntegrityError`.',
          'Only the listed fields exist on the form; the submitted `is_moderator` is ignored, which protects against users granting themselves rights.',
          '`save(commit=False)` lets the view fill `invited_by` before saving. `bio` has `blank=True`, so it is optional and stored as an empty string.',
          'Editing with `instance=member` updates the same row, and the unique check skips the instance being edited.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading `cleaned_data` before `is_valid()`',
        text: 'The attribute is created by validation, so accessing it first raises `AttributeError`. Ignoring the result of `is_valid()` is just as bad: failed fields are missing from `cleaned_data`, and the view crashes instead of showing the form again.',
        right: fragment(
          'python',
          `form = TripForm(request.POST)
if form.is_valid():
    book_trip(**form.cleaned_data)
    return redirect("trips:list")
return render(request, "trips/new.html", {"form": form})`,
        ),
      },
      {
        title: 'Forgetting to return from `clean_<field>()`',
        text: 'The return value replaces the field’s value. A method that only checks and then ends returns `None`, and the form is valid with the value silently lost.',
      },
      {
        title: '`exclude` or `"__all__"` on a `ModelForm`',
        text: 'Attackers can post any field name. With `fields = "__all__"` or `exclude`, every field (including ones added to the model later, such as `is_moderator`) becomes editable by users. List the editable fields explicitly.',
      },
      {
        title: 'Treating `initial` as a default',
        text: '`initial` is only shown in an unbound form. If the user clears the input, the submitted empty string is validated as is. Use a model default, `required=False` plus handling in `clean_<field>()`, or both.',
      },
    ],
    api: [
      {
        name: 'Form',
        signature: 'MyForm(data=None, files=None, initial=None); is_valid(); cleaned_data; errors',
        summary: 'Declare fields, bind data, validate and read results.',
      },
      {
        name: 'Validation hooks',
        signature: 'clean_<field>(self) -> value; clean(self) -> dict; add_error(field, error)',
        summary: 'Per-field and cross-field rules.',
      },
      {
        name: 'ValidationError',
        signature: 'ValidationError(message, code=None, params=None)',
        summary: 'Raised by validators and clean methods; carries a code.',
      },
      {
        name: 'ModelForm',
        signature: 'class Meta: model = M; fields = [...]; form.save(commit=True)',
        summary: 'A form generated from a model that validates and saves instances.',
      },
      {
        name: 'Errors',
        signature: 'form.errors, form.non_field_errors(), errors.get_json_data(), errors.as_json()',
        summary: 'Messages and codes per field.',
      },
    ],
    patterns: [
      {
        title: 'The standard form view',
        text: 'On GET, show an unbound form; on POST, bind it, and if it is valid save and redirect, otherwise render the same template with the bound form so the user sees their values and the errors.',
      },
      {
        title: 'Forms outside HTML',
        text: 'Forms are also useful for validating query parameters, CSV rows or webhook payloads: the same conversion and error reporting, with no template involved.',
      },
    ],
    docs: [
      doc('Django: Working with forms', 'https://docs.djangoproject.com/en/5.2/topics/forms/'),
      doc(
        'Django: Form and field validation',
        'https://docs.djangoproject.com/en/5.2/ref/forms/validation/',
      ),
      doc(
        'Django: Creating forms from models',
        'https://docs.djangoproject.com/en/5.2/topics/forms/modelforms/',
      ),
    ],
  },
  {
    skillId: 'dj-auth',
    version: 1,
    versions: 'Django 5.2 LTS (`django.contrib.auth`)',
    summary:
      'How Django identifies users and decides what they may do: the `User` model and password hashing, `authenticate()` and sessions, permissions and groups, view protection and object-level access.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Authentication answers "who is this?" and authorization answers "may they do this?". `django.contrib.auth` provides both: a `User` model, password hashing, authentication backends, permissions and groups. With `SessionMiddleware` and `AuthenticationMiddleware` installed, every request has a `request.user`: the logged-in `User`, or an `AnonymousUser` whose `is_authenticated` is `False`.',
      },
      {
        kind: 'list',
        items: [
          '`User.objects.create_user(username, email, password)` hashes the password; plain `create()` stores whatever string you pass.',
          '`user.set_password(raw)` hashes a new password but does not save; `user.check_password(raw)` compares.',
          '`authenticate(request, username=..., password=...)` asks each backend in `AUTHENTICATION_BACKENDS`; it returns the user or `None`, never raises for bad credentials.',
          '`login(request, user)` stores the user’s id in the session, `logout(request)` flushes it.',
        ],
      },
      {
        kind: 'code',
        caption: 'Creating users, hashing and checking credentials.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    # A fast hasher only to keep the example quick; never in a real project.
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
django.setup()

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.core.management import call_command

call_command("migrate", verbosity=0)

ines = User.objects.create_user("ines", "ines@example.org", "tulip-garden-42")
print(ines.password.count("$"), "tulip" in ines.password, ines.check_password("tulip-garden-42"))
print(authenticate(username="ines", password="Tulip-garden-42"))
print(authenticate(username="ines", password="tulip-garden-42"))

legacy = User.objects.create(username="legacy", password="hunter-2")
print(authenticate(username="legacy", password="hunter-2"))
legacy.set_password("hunter-2")
legacy.save()
print(authenticate(username="legacy", password="hunter-2"))

ines.is_active = False
ines.save()
print(authenticate(username="ines", password="tulip-garden-42"))
print(User.objects.create_user("sso-only").has_usable_password())`,
          '2 False True\nNone\nines\nNone\nlegacy\nNone\nFalse',
        ),
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Keep the default password hasher (PBKDF2, or Argon2 or bcrypt if installed) in real projects. Hashes are one-way and deliberately slow, so leaked hashes are expensive to guess; nobody can decrypt them, which is why a reset sets a new password.',
      },
    ],
    concepts: [
      {
        term: 'Stored password format',
        text: 'The `password` column holds `algorithm$...$salt$hash` (the exact parts depend on the hasher), never the password. A random salt per user means equal passwords produce different hashes. A user created without a password gets an unusable one, which no input can match: right for accounts that sign in only through single sign-on.',
      },
      {
        term: 'Backends',
        text: 'The default `ModelBackend` checks the username and password and rejects inactive users. You can add backends (for example log in by email); `authenticate()` tries them in order. A backend returns `None` to mean "not mine, ask the next one" and raises `PermissionDenied` to stop the whole attempt.',
      },
      {
        term: 'Permissions and groups',
        text: 'Each model gets `add_`, `change_`, `delete_` and `view_` permissions. A user has the permissions granted directly plus those of their groups. `has_perm("app_label.codename")` needs the app label prefix. Active superusers pass every check, even for permissions that do not exist; inactive users pass none.',
      },
      {
        term: 'Permission caching',
        text: '`ModelBackend` loads a user’s permissions on the first check and caches them on that instance. Granting a permission afterwards is not visible through the same object; the next request loads a fresh user, and in a script or test you re-fetch it.',
      },
      {
        term: 'Sessions and password changes',
        text: 'The session cookie contains only a random key; the data lives on the server (the `django_session` table by default). The session also stores a hash derived from the user’s password, so changing the password logs out every session. `update_session_auth_hash(request, user)` keeps the current session logged in, as Django’s password change view does.',
      },
      {
        term: 'Object-level access',
        text: 'Model permissions are global: "may change documents", not "may change this document". Ownership rules belong in the query: fetch objects with `get_object_or_404(Document, pk=pk, owner=request.user)` so another user’s id leads to a 404. Merely checking `login_required` lets any logged-in user read any id (an insecure direct object reference).',
      },
    ],
    examples: [
      {
        title: 'Groups, direct permissions and the cache',
        goal: 'Grant permissions through a group and directly, and see how superusers, inactive users and the permission cache behave.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
django.setup()

from django.contrib.auth.models import Group, Permission, User
from django.core.management import call_command

call_command("migrate", verbosity=0)

moderators = Group.objects.create(name="moderators")
moderators.permissions.add(Permission.objects.get(codename="change_user"))
omar = User.objects.create_user("omar", password="pw-omar-1")
omar.groups.add(moderators)
print(omar.has_perm("auth.change_user"), omar.has_perm("change_user"), omar.has_perm("auth.delete_user"))

omar.user_permissions.add(Permission.objects.get(codename="delete_user"))
print(omar.has_perm("auth.delete_user"))
omar = User.objects.get(pk=omar.pk)
print(omar.has_perm("auth.delete_user"), sorted(omar.get_all_permissions()))

root = User.objects.create_superuser("root", password="pw-root-1")
print(root.has_perm("billing.refund_everything"))
root.is_active = False
print(root.has_perm("auth.view_user"))`,
          "True False False\nFalse\nTrue ['auth.change_user', 'auth.delete_user']\nTrue\nFalse",
        ),
        steps: [
          'The group’s permission counts for its member. Without the `auth.` prefix the check matches nothing.',
          'The first `has_perm()` call cached Omar’s permissions, so the newly granted one is not seen on the same object.',
          'Fetching the user again loads the permissions from the database, including both sources.',
          'An active superuser passes any check, even an invented permission; once inactive, it passes none.',
        ],
      },
      {
        title: 'Protecting views and scoping objects',
        goal: 'Require login, require a permission, and make sure users only reach their own documents.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class FilesConfig(AppConfig):
    name = "__main__"
    label = "files"

settings.configure(
    INSTALLED_APPS=[
        "django.contrib.contenttypes", "django.contrib.auth", "django.contrib.sessions",
        "__main__.FilesConfig",
    ],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
    SECRET_KEY="example-only-not-a-real-secret",
    MIDDLEWARE=[
        "django.contrib.sessions.middleware.SessionMiddleware",
        "django.contrib.auth.middleware.AuthenticationMiddleware",
    ],
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
)
django.setup()

from django.contrib.auth.decorators import login_required, permission_required
from django.contrib.auth.models import User
from django.core.management import call_command
from django.db import connection, models
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.test import Client
from django.urls import path

class Document(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE)
    title = models.CharField(max_length=50)

call_command("migrate", verbosity=0)
with connection.schema_editor() as editor:
    editor.create_model(Document)

@login_required
def document_detail(request, pk):
    document = get_object_or_404(Document, pk=pk, owner=request.user)
    return HttpResponse(document.title)

@permission_required("auth.view_user", raise_exception=True)
def member_report(request):
    return HttpResponse("report")

urlpatterns = [
    path("documents/<int:pk>/", document_detail),
    path("report/", member_report),
]

ana = User.objects.create_user("ana", password="pw-ana-1")
ben = User.objects.create_user("ben", password="pw-ben-1")
own = Document.objects.create(owner=ana, title="Ana's budget")
other = Document.objects.create(owner=ben, title="Ben's diary")

c = Client()
r = c.get(f"/documents/{own.pk}/")
print(r.status_code, r["Location"])
c.force_login(ana)
print(c.get(f"/documents/{own.pk}/").content.decode())
print(c.get(f"/documents/{other.pk}/").status_code, c.get("/report/").status_code)`,
          "302 /accounts/login/?next=/documents/1/\nAna's budget\n404 403",
        ),
        steps: [
          '`login_required` redirects anonymous visitors to `LOGIN_URL` with `next` set, so the login page can send them back.',
          '`force_login()` creates a session for Ana, as a real login would.',
          'Ben’s document is filtered out by `owner=request.user`, so Ana gets a 404 and learns nothing about it.',
          'With `raise_exception=True`, a missing permission is a 403 instead of a redirect to the login page.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assigning `user.password` directly',
        text: 'Writing a raw password to the field (or passing it to `User.objects.create()`) stores plain text, which `authenticate()` treats as a hash and never matches. Use `create_user()` or `set_password()` followed by `save()`.',
      },
      {
        title: 'Checking `request.user is None`',
        text: 'With the auth middleware, `request.user` is never `None`; anonymous visitors get an `AnonymousUser`. Test `request.user.is_authenticated`.',
      },
      {
        title: 'Treating login as authorization',
        text: '`login_required` only proves that someone is logged in. Every view that takes an object id must also restrict the query to objects the user may see.',
        wrong: fragment('python', 'invoice = get_object_or_404(Invoice, pk=pk)'),
        right: fragment(
          'python',
          'invoice = get_object_or_404(Invoice, pk=pk, customer=request.user)',
        ),
      },
      {
        title: 'Starting without a custom user model',
        text: 'Changing `AUTH_USER_MODEL` after tables and foreign keys exist is a difficult migration. New projects should define a custom user (even an empty subclass of `AbstractUser`) before the first migration, and code should refer to it through `settings.AUTH_USER_MODEL` or `get_user_model()`.',
      },
    ],
    api: [
      {
        name: 'User manager',
        signature:
          'User.objects.create_user(username, email=None, password=None); create_superuser(...)',
        summary: 'Create users with hashed passwords.',
      },
      {
        name: 'Passwords',
        signature: 'user.set_password(raw); user.check_password(raw); user.has_usable_password()',
        summary: 'Hash, verify and inspect passwords.',
      },
      {
        name: 'Login flow',
        signature:
          'authenticate(request, username=..., password=...); login(request, user); logout(request)',
        summary: 'Verify credentials, then attach or remove the user in the session.',
      },
      {
        name: 'Permission checks',
        signature:
          'user.has_perm("app.codename"); user.has_perms([...]); user.get_all_permissions()',
        summary: 'Global permission checks, including groups.',
      },
      {
        name: 'View protection',
        signature:
          '@login_required; @permission_required(perm, raise_exception=True); LoginRequiredMixin; PermissionRequiredMixin',
        summary: 'Redirect anonymous users or answer 403.',
      },
    ],
    patterns: [
      {
        title: 'Roles as groups',
        text: 'Applications model roles ("editors", "support") as groups with a set of permissions, and assign users to groups instead of granting permissions one by one. Data migrations can create the groups so every environment has them.',
      },
      {
        title: 'Querysets scoped to the user',
        text: 'Views start from `Document.objects.filter(owner=request.user)` (or a manager method such as `visible_to(user)`) for lists and details alike, so ownership is enforced in one place.',
      },
    ],
    docs: [
      doc(
        'Django: Using the authentication system',
        'https://docs.djangoproject.com/en/5.2/topics/auth/default/',
      ),
      doc(
        'Django: Password management',
        'https://docs.djangoproject.com/en/5.2/topics/auth/passwords/',
      ),
      doc(
        'Django: Customizing authentication',
        'https://docs.djangoproject.com/en/5.2/topics/auth/customizing/',
      ),
      doc(
        'Django: How to use sessions',
        'https://docs.djangoproject.com/en/5.2/topics/http/sessions/',
      ),
    ],
  },
  {
    skillId: 'dj-middleware',
    version: 1,
    versions: 'Django 5.2 LTS (new-style `MIDDLEWARE`)',
    summary:
      'How Django middleware wraps every request and response, in which order the layers run, how a layer can answer on its own, and how the hooks for views, exceptions and CSRF fit in.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Middleware is a chain of layers around your views. Each entry in `MIDDLEWARE` is a factory: Django calls it once at startup with `get_response`, the next layer in the chain, and keeps the returned object. For every request Django calls that object with the request; it may do work, call `get_response(request)` to continue inward, do more work with the response, and must return a response.',
      },
      {
        kind: 'code',
        caption: 'The shape of a middleware class, installed and exercised with the test client.',
        code: python(
          `import uuid

import django
from django.conf import settings

settings.configure(
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
    MIDDLEWARE=["__main__.RequestIdMiddleware"],
)
django.setup()

from django.http import HttpResponse
from django.test import Client
from django.urls import path

class RequestIdMiddleware:
    def __init__(self, get_response):  # once, at startup
        self.get_response = get_response

    def __call__(self, request):  # every request
        request.request_id = request.headers.get("X-Request-Id") or uuid.uuid4().hex
        response = self.get_response(request)  # the next layer, finally the view
        response["X-Request-Id"] = request.request_id
        return response

def status(request):
    return HttpResponse(f"handled {request.request_id[:6]}")

urlpatterns = [path("status/", status)]

c = Client()
r = c.get("/status/", headers={"X-Request-Id": "abc123-from-proxy"})
print(r.content.decode(), r["X-Request-Id"])
print(len(c.get("/status/")["X-Request-Id"]))`,
          'handled abc123 abc123-from-proxy\n32',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The list order matters. Requests pass through the middleware from top to bottom and responses come back from bottom to top, like the layers of an onion. A layer that depends on another must come after it: `AuthenticationMiddleware` needs the `request.session` that `SessionMiddleware` sets, and `SecurityMiddleware` sits near the top so its redirects and headers apply to everything.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Middleware runs for every request, including static files in development, health checks and the admin. Use it for cross-cutting concerns (request ids, security headers, timing, maintenance mode), not for logic that belongs to one view.',
      },
    ],
    concepts: [
      {
        term: 'Short-circuiting',
        text: 'A middleware that returns a response without calling `get_response()` stops the request: the layers below it and the view never run, but the layers above it still see the response on its way out. Caching, maintenance pages, IP blocks and API key checks work this way. Because middleware sees every path, it must check `request.path` itself when a rule applies to only part of the site.',
      },
      {
        term: '`process_view()`',
        text: 'After all `__call__` methods have passed the request inward and the URL has been resolved, Django calls each middleware’s optional `process_view(request, view_func, view_args, view_kwargs)` in order. Returning `None` continues; returning a response skips the view. It is the place for rules that depend on which view will run.',
      },
      {
        term: '`process_exception()` and errors',
        text: 'If the view raises, `process_exception(request, exception)` is called, bottom to top. Returning a response handles the error; returning `None` lets Django’s normal handling produce a 500. Django also converts exceptions raised inside any layer into responses before they reach the layer above, so outer middleware always receives a response object.',
      },
      {
        term: '`process_template_response()`',
        text: 'For a `TemplateResponse` (as generic views return), rendering is deferred until after the view, so `process_template_response()` can still change the template or context. Plain `HttpResponse` objects are already rendered and skip this hook.',
      },
      {
        term: 'CSRF protection',
        text: '`CsrfViewMiddleware` rejects unsafe requests (POST, PUT, PATCH, DELETE) that lack a valid token with 403; GET, HEAD, OPTIONS and TRACE are not checked. Templates include the token with `{% csrf_token %}`. `@csrf_exempt` disables the check for one view, acceptable only when callers authenticate another way, such as a signed webhook.',
      },
      {
        term: 'One instance, many requests',
        text: 'The middleware object lives as long as the worker process and is shared by all requests, including concurrent ones in threaded servers. Store per-request data on the request, never on `self`.',
      },
    ],
    examples: [
      {
        title: 'Order, short-circuit and the view hook',
        goal: 'Trace three middleware layers and see what runs when one of them answers by itself.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
    MIDDLEWARE=["__main__.Trace", "__main__.ApiKey", "__main__.ViewLog"],
)
django.setup()

from django.http import HttpResponse, JsonResponse
from django.test import Client
from django.urls import path

class Trace:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        print("trace in", request.path)
        response = self.get_response(request)
        response["X-Trace"] = "on"
        print("trace out", response.status_code)
        return response

class ApiKey:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/") and request.headers.get("X-Api-Key") != "k-123":
            return JsonResponse({"error": "missing key"}, status=401)
        return self.get_response(request)

class ViewLog:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        return self.get_response(request)

    def process_view(self, request, view_func, view_args, view_kwargs):
        print("about to run", view_func.__name__)

def stock(request):
    return HttpResponse("42 units")

def home(request):
    return HttpResponse("welcome")

urlpatterns = [path("api/stock/", stock), path("", home)]

c = Client()
r = c.get("/api/stock/")
print(r.status_code, r["X-Trace"])
r = c.get("/api/stock/", headers={"X-Api-Key": "k-123"})
print(r.content.decode())
c.get("/")`,
          'trace in /api/stock/\ntrace out 401\n401 on\ntrace in /api/stock/\nabout to run stock\ntrace out 200\n42 units\ntrace in /\nabout to run home\ntrace out 200',
        ),
        steps: [
          '`Trace` is first in the list, so it sees every request first and every response last; it adds its header even to the 401.',
          'Without the key, `ApiKey` returns a response itself: `ViewLog` and the view never run.',
          'With the key, the request continues; `process_view()` runs after URL resolution and just before the view.',
          'The home page is not under `/api/`, so the key check lets it through.',
        ],
      },
      {
        title: 'Handling an exception and checking CSRF',
        goal: 'Turn a known exception into a 503, and see which requests CSRF protection rejects.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
    MIDDLEWARE=["django.middleware.csrf.CsrfViewMiddleware", "__main__.UpstreamErrors"],
)
django.setup()

from django.http import HttpResponse
from django.test import Client
from django.urls import path
from django.views.decorators.csrf import csrf_exempt

class UpstreamDown(Exception):
    pass

class UpstreamErrors:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        return self.get_response(request)

    def process_exception(self, request, exception):
        if isinstance(exception, UpstreamDown):
            return HttpResponse("shipping rates unavailable", status=503)
        return None

def rates(request):
    raise UpstreamDown()

def order(request):
    return HttpResponse(f"{request.method} ok")

@csrf_exempt
def webhook(request):
    return HttpResponse("received")

urlpatterns = [path("rates/", rates), path("order/", order), path("hook/", webhook)]

c = Client(enforce_csrf_checks=True)
r = c.get("/rates/")
print(r.status_code, r.content.decode())
print(c.get("/order/").status_code, c.post("/order/").status_code, c.post("/hook/").status_code)
print(Client().post("/order/").status_code)`,
          '503 shipping rates unavailable\n200 403 200\n200',
        ),
        steps: [
          '`process_exception()` recognizes `UpstreamDown` and answers 503; for any other exception it returns `None` and Django’s 500 handling takes over.',
          'GET is never checked; the POST without a token gets 403 from `CsrfViewMiddleware`.',
          'The exempt webhook accepts the POST, so it must verify its callers some other way.',
          'The default test client skips CSRF checks, which is why tests pass even when a form forgets `{% csrf_token %}`; `enforce_csrf_checks=True` turns the check on.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting to return the response',
        text: 'A `__call__` that modifies `response` but does not return it hands `None` to the layer above, which then fails with an `AttributeError` far from the cause. Every path through `__call__` must return a response.',
      },
      {
        title: 'A constructor without `get_response`',
        text: 'Django calls each middleware class with `get_response` at startup. A class whose `__init__` takes no argument fails with `TypeError` before the first request. Store it and call it in `__call__`.',
      },
      {
        title: 'Authentication above sessions',
        text: 'If `AuthenticationMiddleware` is listed before `SessionMiddleware`, there is no `request.session` yet when it runs, and Django raises `ImproperlyConfigured`. Keep the order from the `startproject` template.',
      },
      {
        title: 'Per-request data on `self`',
        text: 'The middleware instance is shared, so `self.current_user = request.user` leaks one request’s data into another and races under concurrency.',
        wrong: fragment(
          'python',
          `def __call__(self, request):
    self.started = time.monotonic()     # shared by every request
    response = self.get_response(request)
    response["X-Elapsed"] = str(time.monotonic() - self.started)
    return response`,
        ),
        right: fragment(
          'python',
          `def __call__(self, request):
    started = time.monotonic()          # local to this call
    response = self.get_response(request)
    response["X-Elapsed"] = str(time.monotonic() - started)
    return response`,
        ),
      },
      {
        title: 'Reading the whole body or content',
        text: 'Middleware that reads `response.content` breaks on `StreamingHttpResponse`, which only has `streaming_content`, and reading `request.body` after the view has parsed a multipart upload raises an error. Check `response.streaming` and avoid touching bodies unless you must.',
      },
    ],
    api: [
      {
        name: 'Middleware factory',
        signature:
          'Middleware(get_response) at startup; middleware(request) -> HttpResponse per request',
        summary: 'Set up once; handle each request and return a response.',
      },
      {
        name: 'Hooks',
        signature:
          'process_view(request, view_func, view_args, view_kwargs); process_exception(request, exception); process_template_response(request, response)',
        summary: 'Optional methods called around the view.',
      },
      {
        name: 'CSRF helpers',
        signature:
          '{% csrf_token %}; @csrf_exempt; @csrf_protect; Client(enforce_csrf_checks=True)',
        summary: 'Include, disable, enforce and test CSRF checks.',
      },
      {
        name: 'Built-in order',
        signature:
          'SecurityMiddleware, SessionMiddleware, CommonMiddleware, CsrfViewMiddleware, AuthenticationMiddleware, MessageMiddleware, XFrameOptionsMiddleware',
        summary: 'The default `startproject` list, top to bottom.',
      },
    ],
    patterns: [
      {
        title: 'Request ids for logging',
        text: 'A middleware near the top reads an incoming `X-Request-Id` or generates one, stores it on the request for log records, and echoes it in the response, so a support ticket can be matched to the server logs.',
      },
      {
        title: 'Maintenance mode',
        text: 'A middleware checks a setting or cache flag and returns a 503 page for everyone except staff or a health-check path, without touching any view.',
      },
    ],
    docs: [
      doc('Django: Middleware', 'https://docs.djangoproject.com/en/5.2/topics/http/middleware/'),
      doc('Django: Middleware reference', 'https://docs.djangoproject.com/en/5.2/ref/middleware/'),
      doc(
        'Django: How to use CSRF protection',
        'https://docs.djangoproject.com/en/5.2/howto/csrf/',
      ),
    ],
  },
  {
    skillId: 'dj-drf-serializers',
    version: 1,
    versions: 'Django REST Framework 3.16 on Django 5.2 LTS',
    summary:
      'How Django REST Framework serializers validate incoming JSON, turn objects into output data, protect fields with `read_only` and `write_only`, and save model instances, including nested data.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Django REST Framework (DRF) is a separately installed package, added to `INSTALLED_APPS` as `rest_framework`. Its serializers do two jobs that mirror each other. For input, `Serializer(data=...)` validates primitive data much like a Django form: `is_valid()`, then `validated_data` or `errors`. For output, `Serializer(instance)` turns an object into primitive data in `.data`, ready to be rendered as JSON.',
      },
      {
        kind: 'list',
        items: [
          '`read_only=True`: included in output, ignored in input (submitted values are dropped silently, not rejected).',
          '`write_only=True`: accepted in input, never included in output, as for passwords.',
          '`required=False` or a `default`: the field may be missing from input.',
          '`source="venue.name"`: read the value from another attribute or a related object.',
        ],
      },
      {
        kind: 'code',
        caption: 'Field validation, field hooks and object-level validation.',
        code: python(
          `import django
from django.conf import settings

settings.configure(INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "rest_framework"])
django.setup()

from rest_framework import serializers

class SeatSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    row = serializers.CharField(max_length=2)
    number = serializers.IntegerField(min_value=1, max_value=40)
    holder_pin = serializers.CharField(write_only=True)
    wheelchair = serializers.BooleanField(default=False)

    def validate_row(self, value):
        value = value.upper()
        if value == "I":
            raise serializers.ValidationError("Row I does not exist.")
        return value

    def validate(self, attrs):
        if attrs["row"] == "A" and attrs["number"] > 20:
            raise serializers.ValidationError("Row A has only 20 seats.")
        return attrs

def show(errors):
    return {name: [str(e) for e in messages] for name, messages in errors.items()}

seat = SeatSerializer(data={"id": 99, "row": "c", "number": "12", "holder_pin": "4321"})
print(seat.is_valid(), sorted(seat.validated_data.items()))
print(seat.data)

broken = SeatSerializer(data={"row": "i", "number": "50"})
print(broken.is_valid(), show(broken.errors))

front = SeatSerializer(data={"row": "a", "number": "25", "holder_pin": "1"})
print(front.is_valid(), show(front.errors))`,
          "True [('holder_pin', '4321'), ('number', 12), ('row', 'C'), ('wheelchair', False)]\n{'row': 'C', 'number': 12, 'wheelchair': False}\nFalse {'row': ['Row I does not exist.'], 'number': ['Ensure this value is less than or equal to 40.'], 'holder_pin': ['This field is required.']}\nFalse {'non_field_errors': ['Row A has only 20 seats.']}",
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'In views, write `serializer.is_valid(raise_exception=True)`. DRF’s exception handler turns the `ValidationError` into a 400 response whose body is the `errors` dictionary.',
      },
    ],
    concepts: [
      {
        term: 'Validation order',
        text: 'Each field converts and validates its value, then `validate_<field>(value)` runs for that field and returns the value to keep. Only when every field is valid does `validate(attrs)` run, so it can rely on all values being present and clean; its errors are reported under `non_field_errors`. This differs from a Django form, whose `clean()` runs even when fields failed.',
      },
      {
        term: 'Validate before reading `.data`',
        text: 'A serializer created with `data=` must have `is_valid()` called before `.data`, `.validated_data` or `.errors` are read; DRF raises an `AssertionError` otherwise. For output alone, pass the instance instead: `ConcertSerializer(concert).data`.',
      },
      {
        term: 'Saving',
        text: '`save()` calls `create(validated_data)`, or `update(instance, validated_data)` when the serializer was given an instance. A plain `Serializer` must implement those methods. Keyword arguments to `save()` are added to `validated_data`, which is how views set values the client must not choose, such as the owner.',
      },
      {
        term: '`ModelSerializer`',
        text: 'A `ModelSerializer` builds fields from the model listed in `Meta.model` and `Meta.fields`, makes the auto primary key read-only, turns `unique=True` into a `UniqueValidator`, treats fields with `blank=True` or a default as optional, represents foreign keys as primary keys (checked against the database on input), and implements `create()` and `update()`. `read_only_fields` lists further fields clients may not set.',
      },
      {
        term: 'Partial updates',
        text: 'With an instance and `data`, the serializer performs a full update: every required field must be present, as for PUT. `partial=True`, which DRF uses for PATCH, validates only the submitted fields and keeps the others.',
      },
      {
        term: 'Context and computed fields',
        text: 'A serializer only sees per-request information through `self.context`; generic views pass `{"request": ..., "view": ...}` automatically. `SerializerMethodField` computes a read-only value with `get_<name>(obj)`, and `HiddenField(default=CurrentUserDefault())` sets the current user without accepting input or showing up in output.',
      },
    ],
    syntax: [
      {
        title: 'Writable nested data needs your own `create()`',
        code: fragment(
          'python',
          `class OrderSerializer(serializers.ModelSerializer):
    lines = LineSerializer(many=True)

    class Meta:
        model = Order
        fields = ["id", "note", "lines"]

    def create(self, validated_data):
        lines = validated_data.pop("lines")          # plain dicts
        with transaction.atomic():
            order = Order.objects.create(**validated_data)
            Line.objects.bulk_create(Line(order=order, **line) for line in lines)
        return order`,
        ),
        text: 'The default `create()` refuses writable nested fields, because DRF cannot know whether to create, reuse or update related rows.',
      },
    ],
    examples: [
      {
        title: 'A `ModelSerializer` from input to output',
        goal: 'Validate and save a model through a serializer, show related data, and compare full and partial updates.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class StageConfig(AppConfig):
    name = "__main__"
    label = "stage"

settings.configure(
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "rest_framework", "__main__.StageConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django.db import connection, models
from rest_framework import serializers

class Venue(models.Model):
    name = models.CharField(max_length=40, unique=True)

class Concert(models.Model):
    venue = models.ForeignKey(Venue, on_delete=models.CASCADE, related_name="concerts")
    title = models.CharField(max_length=60)
    capacity = models.PositiveIntegerField(default=100)
    sold = models.PositiveIntegerField(default=0)

with connection.schema_editor() as editor:
    editor.create_model(Venue)
    editor.create_model(Concert)

class ConcertSerializer(serializers.ModelSerializer):
    venue_name = serializers.CharField(source="venue.name", read_only=True)

    class Meta:
        model = Concert
        fields = ["id", "title", "venue", "venue_name", "capacity", "sold"]
        read_only_fields = ["sold"]

class VenueSerializer(serializers.ModelSerializer):
    concerts = ConcertSerializer(many=True, read_only=True)

    class Meta:
        model = Venue
        fields = ["name", "concerts"]

hall = Venue.objects.create(name="Harbor Hall")
created = ConcertSerializer(data={"title": "Spring Gala", "venue": hall.pk, "sold": 80})
print(created.is_valid())
concert = created.save()
print(concert.capacity, concert.sold, ConcertSerializer(concert).data)

missing_venue = ConcertSerializer(data={"title": "Encore", "venue": 999})
print(missing_venue.is_valid(), missing_venue.errors["venue"][0])
print(VenueSerializer(data={"name": "Harbor Hall"}).is_valid())

print(ConcertSerializer(concert, data={"capacity": 250}).is_valid())
patch = ConcertSerializer(concert, data={"capacity": 250}, partial=True)
print(patch.is_valid(), patch.save().capacity, concert.title)
print(VenueSerializer(hall).data["concerts"][0]["capacity"])`,
          "True\n100 0 {'id': 1, 'title': 'Spring Gala', 'venue': 1, 'venue_name': 'Harbor Hall', 'capacity': 100, 'sold': 0}\nFalse Invalid pk \"999\" - object does not exist.\nFalse\nFalse\nTrue 250 Spring Gala\n250",
        ),
        steps: [
          '`sold` is read-only, so the submitted 80 is dropped and the model default applies; `capacity` is optional because the model has a default.',
          'On output the foreign key is the venue’s id, and `venue_name` follows the relation through `source`.',
          'On input the venue id is looked up, so a missing venue is a validation error, not a database error. The duplicate venue name fails the generated `UniqueValidator`.',
          'Updating with only `capacity` fails as a full update (title and venue are required) and succeeds with `partial=True`.',
          'The nested, read-only `ConcertSerializer(many=True)` lists the venue’s concerts through the reverse relation.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading `.data` before validating',
        text: 'Accessing `.data` on a serializer created with `data=` and not yet validated raises an `AssertionError`. Call `is_valid()` first, or serialize an instance when you only need output.',
      },
      {
        title: 'Expecting `read_only` input to be rejected',
        text: 'A client that sends `id` or another read-only field gets no error; the value is ignored. If you need to reject unknown or protected keys, check `self.initial_data` in `validate()`.',
      },
      {
        title: 'Calling `save()` on a plain `Serializer`',
        text: 'The base class does not know how to store anything: `save()` raises `NotImplementedError` until you implement `create()` (and `update()` for edits), or switch to `ModelSerializer`.',
      },
      {
        title: 'Expecting `validate()` to run after field errors',
        text: 'Cross-field rules in `validate()` are skipped while any field is invalid, so a client may fix one round of errors and then see new ones. That is normal; report both kinds clearly.',
      },
      {
        title: 'Nested writes without a custom `create()`',
        text: 'Declaring a nested serializer without `read_only=True` makes validation accept the nested data, but the default `create()` raises an error about writable nested fields. Pop the nested data and create the related rows yourself, inside `transaction.atomic()`.',
      },
    ],
    api: [
      {
        name: 'Serializer',
        signature: 'S(instance=None, data=empty, many=False, partial=False, context=None)',
        summary: 'Validate input (`data`) or represent output (`instance`).',
      },
      {
        name: 'Results',
        signature:
          'is_valid(raise_exception=False); validated_data; errors; data; save(field=value)',
        summary: 'Validate, read the outcome, and create or update.',
      },
      {
        name: 'Validation hooks',
        signature: 'validate_<field>(self, value); validate(self, attrs)',
        summary: 'Field-level and object-level rules; raise `serializers.ValidationError`.',
      },
      {
        name: 'Field options',
        signature: 'read_only, write_only, required, default, allow_null, source',
        summary: 'Control input, output and where values come from.',
      },
      {
        name: 'ModelSerializer.Meta',
        signature: 'model, fields, read_only_fields, extra_kwargs',
        summary: 'Generate fields from a model and adjust them.',
      },
      {
        name: 'Special fields',
        signature:
          'SerializerMethodField(); HiddenField(default=CurrentUserDefault()); PrimaryKeyRelatedField(queryset=...)',
        summary: 'Computed output, server-set input and related objects by id.',
      },
    ],
    patterns: [
      {
        title: 'Separate read and write shapes',
        text: 'APIs often show rich nested data but accept only ids: a nested read-only serializer for output and a `PrimaryKeyRelatedField` for input, or two serializers chosen per action in the view.',
      },
      {
        title: 'Validate many items at once',
        text: '`Serializer(data=[...], many=True)` validates a list; one invalid item makes the whole list invalid, and `errors` is a list aligned with the input. Bulk imports report per-row errors this way.',
      },
    ],
    docs: [
      doc(
        'Django: Form and field validation (the model DRF validation follows)',
        'https://docs.djangoproject.com/en/5.2/ref/forms/validation/',
      ),
      doc(
        'Django: Model field reference',
        'https://docs.djangoproject.com/en/5.2/ref/models/fields/',
      ),
    ],
  },
  {
    skillId: 'dj-drf-views',
    version: 1,
    versions: 'Django REST Framework 3.16 on Django 5.2 LTS',
    summary:
      'How Django REST Framework handles API requests: `@api_view` and `APIView`, generic views and viewsets, routers, pagination, and permission classes that keep users to their own data.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'DRF views wrap Django’s request in a `Request` with `request.data` (the parsed body, whether JSON, form or multipart) and `request.query_params` (the query string), run authentication, permission and throttling checks, and render a `Response` with content negotiation. Exceptions such as `ValidationError`, `NotFound` and `Http404` become 4xx responses with a JSON body instead of server errors.',
      },
      {
        kind: 'list',
        items: [
          '`@api_view(["GET", "POST"])` on a function: methods not listed get 405.',
          '`APIView`: one method per HTTP verb, like Django’s `View`, with DRF’s request handling.',
          'Generic views such as `ListCreateAPIView` and `RetrieveUpdateDestroyAPIView`: combine `queryset` (or `get_queryset()`) with `serializer_class`.',
          'Viewsets such as `ModelViewSet`: one class for list, create, retrieve, update, partial update and destroy, wired to URLs by a router.',
        ],
      },
      {
        kind: 'code',
        caption: 'A function view and a class view.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "rest_framework"],
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
)
django.setup()

from django.urls import path
from rest_framework import serializers, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.test import APIClient
from rest_framework.views import APIView

@api_view(["GET", "POST"])
def notes(request):
    if request.method == "POST":
        return Response({"saved": request.data["text"]}, status=status.HTTP_201_CREATED)
    return Response({"search": request.query_params.get("q", "")})

class TargetSerializer(serializers.Serializer):
    celsius = serializers.IntegerField(min_value=5, max_value=30)

class Thermostat(APIView):
    def get(self, request):
        return Response({"celsius": 20})

    def put(self, request):
        serializer = TargetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data)

urlpatterns = [path("notes/", notes), path("thermostat/", Thermostat.as_view())]

client = APIClient()
r = client.post("/notes/", {"text": "call the plumber"}, format="json")
print(r.status_code, r.json())
print(client.get("/notes/?q=plumber").json(), client.delete("/notes/").status_code)
r = client.put("/thermostat/", {"celsius": 45}, format="json")
print(r.status_code, r.json())
print(client.put("/thermostat/", {"celsius": 22}, format="json").json())`,
          "201 {'saved': 'call the plumber'}\n{'search': 'plumber'} 405\n400 {'celsius': ['Ensure this value is less than or equal to 30.']}\n{'celsius': 22}",
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Use the constants in `rest_framework.status` (`HTTP_201_CREATED`, `HTTP_204_NO_CONTENT`) instead of bare numbers, so the intent is readable.',
      },
    ],
    concepts: [
      {
        term: 'Generic view hooks',
        text: '`get_queryset()` runs per request and may depend on `self.request` (the user, query parameters); prefer it to a fixed `queryset` whenever results depend on who asks. `get_object()` looks up the detail object in that queryset (404 if missing) and then checks object permissions. `perform_create(serializer)` and `perform_update()` call `serializer.save(...)` and are where server-side values such as `owner=self.request.user` are added.',
      },
      {
        term: 'Routers',
        text: 'A router turns a viewset into URL patterns: `register("tasks", TaskViewSet)` creates `tasks/` (name `task-list`) and `tasks/{pk}/` (name `task-detail`). The basename comes from the viewset’s `queryset` model in lowercase, or must be given when the viewset only defines `get_queryset()`. `@action(detail=True, methods=["post"])` adds an extra route such as `tasks/{pk}/complete/`.',
      },
      {
        term: 'Pagination',
        text: 'Lists are unpaginated unless a pagination class is configured, globally in `REST_FRAMEWORK` with `PAGE_SIZE` or on the view. `PageNumberPagination` wraps results in an envelope: `count` (all items), `next` and `previous` (absolute URLs or `null`) and `results` (the page).',
      },
      {
        term: 'Permissions and 401 versus 403',
        text: 'Permission classes run before the handler: `AllowAny`, `IsAuthenticated`, `IsAdminUser` (checks `is_staff`) and `IsAuthenticatedOrReadOnly` (safe methods for everyone). An unauthenticated request is refused with 401 only when the first authentication class sends a `WWW-Authenticate` challenge (basic or token authentication); with session authentication first, which is the default, it gets 403.',
      },
      {
        term: 'Object permissions',
        text: '`has_object_permission(request, view, obj)` runs only when the view calls `get_object()`: retrieve, update and destroy. It never filters lists, so scoping a list to the user’s rows is the job of `get_queryset()`. Use both: the queryset for visibility, object permissions for finer rules such as "only the author may edit".',
      },
      {
        term: 'Per-action configuration',
        text: 'Viewsets expose `self.action` (`list`, `retrieve`, `create`...). Override `get_permissions()` to return permission instances per action, or `get_serializer_class()` to use a small serializer for lists and a full one for details. Throttle classes such as `AnonRateThrottle` limit request rates and answer 429.',
      },
    ],
    examples: [
      {
        title: 'A viewset scoped to the current user',
        goal: 'Build a task API with a router, pagination, server-set owners, a custom action and per-user visibility.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class BoardConfig(AppConfig):
    name = "__main__"
    label = "board"

settings.configure(
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "rest_framework", "__main__.BoardConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
    REST_FRAMEWORK={
        "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
        "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
        "PAGE_SIZE": 2,
    },
)
django.setup()

from django.contrib.auth.models import User
from django.core.management import call_command
from django.db import connection, models
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework.test import APIClient

class Task(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE)
    title = models.CharField(max_length=60)
    done = models.BooleanField(default=False)

class TaskSerializer(serializers.ModelSerializer):
    owner = serializers.ReadOnlyField(source="owner.username")

    class Meta:
        model = Task
        fields = ["id", "title", "done", "owner"]

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer

    def get_queryset(self):
        return Task.objects.filter(owner=self.request.user).order_by("id")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        task = self.get_object()
        task.done = True
        task.save()
        return Response({"done": task.done})

router = DefaultRouter()
router.register("tasks", TaskViewSet, basename="task")
urlpatterns = router.urls
print(sorted({p.name for p in router.urls}))

call_command("migrate", verbosity=0)
with connection.schema_editor() as editor:
    editor.create_model(Task)
mia, leo = User.objects.create_user("mia"), User.objects.create_user("leo")
hidden = Task.objects.create(owner=leo, title="Leo's errand")

client = APIClient()
print(client.get("/tasks/").status_code)
client.force_authenticate(user=mia)
for title in ["Buy paint", "Fix gate", "Plant bulbs"]:
    r = client.post("/tasks/", {"title": title, "owner": "leo"}, format="json")
print(r.status_code, r.json()["owner"])
page = client.get("/tasks/").json()
print(page["count"], page["next"], [t["title"] for t in page["results"]])
print(client.post("/tasks/2/complete/").json(), client.get("/tasks/2/complete/").status_code)
print(client.get(f"/tasks/{hidden.pk}/").status_code, client.delete("/tasks/3/").status_code)`,
          "['api-root', 'task-complete', 'task-detail', 'task-list']\n403\n201 mia\n3 http://testserver/tasks/?page=2 ['Buy paint', 'Fix gate']\n{'done': True} 405\n404 204",
        ),
        steps: [
          'The router names the routes from the basename; `DefaultRouter` also adds an API root view, and the action gets its own route name.',
          'The anonymous request is refused by `IsAuthenticated`. With session authentication first in the default list there is no challenge, so the status is 403, not 401.',
          '`perform_create()` sets the owner from the authenticated user, and the read-only `owner` field ignores the submitted `"leo"`.',
          'The list is paginated: `count` covers all three of Mia’s tasks, the page holds two, and `next` is an absolute URL.',
          'The action accepts only POST. Leo’s task is outside `get_queryset()`, so `get_object()` answers 404, and the delete returns 204 No Content.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A fixed `queryset` for per-user data',
        text: '`queryset = Task.objects.all()` with an object permission still lists everyone’s rows, because object permissions are only checked for single objects. Filter in `get_queryset()`.',
      },
      {
        title: 'Taking the owner from the request body',
        text: 'If `owner` is a writable field, clients can create rows for other users. Make it read-only (or a `HiddenField` with `CurrentUserDefault()`) and set it in `perform_create()` with `serializer.save(owner=self.request.user)`, as the example does.',
      },
      {
        title: 'Returning classes from `get_permissions()`',
        text: '`permission_classes` holds classes, but `get_permissions()` must return instances: `[IsAdminUser()]`, not `[IsAdminUser]`.',
      },
      {
        title: 'Expecting `?page=` to work without configuration',
        text: 'Without a pagination class the parameter is ignored and the whole table is returned as a plain list. Configure `DEFAULT_PAGINATION_CLASS` and `PAGE_SIZE`, or set `pagination_class` on the view.',
      },
      {
        title: 'Testing for 401 when the API answers 403',
        text: 'Whether anonymous requests get 401 or 403 depends on the first authentication class. Decide which you want, configure the classes accordingly, and test the real status code.',
      },
    ],
    api: [
      {
        name: 'Views',
        signature:
          '@api_view([...]); APIView; ListCreateAPIView; RetrieveUpdateDestroyAPIView; ModelViewSet; ReadOnlyModelViewSet',
        summary: 'From one function to a full CRUD class.',
      },
      {
        name: 'Generic hooks',
        signature:
          'get_queryset(); get_object(); get_serializer_class(); get_permissions(); perform_create(serializer)',
        summary: 'Customize per request or per action.',
      },
      {
        name: 'Routing',
        signature:
          'DefaultRouter().register(prefix, viewset, basename=None); @action(detail=True, methods=[...])',
        summary: 'Generate list, detail and extra routes.',
      },
      {
        name: 'Request and response',
        signature:
          'request.data; request.query_params; Response(data, status=...); status.HTTP_201_CREATED',
        summary: 'Parsed input and negotiated output.',
      },
      {
        name: 'Permissions',
        signature:
          'AllowAny, IsAuthenticated, IsAdminUser, IsAuthenticatedOrReadOnly; BasePermission.has_object_permission',
        summary: 'Request-level and object-level access rules.',
      },
      {
        name: 'Testing',
        signature:
          'APIClient(); client.force_authenticate(user=...); client.post(url, data, format="json")',
        summary: 'Exercise endpoints in tests.',
      },
    ],
    patterns: [
      {
        title: 'Read for all, write for staff',
        text: 'Catalog APIs often let anyone list and retrieve while only staff create or change: `get_permissions()` returns `[AllowAny()]` for `list` and `retrieve` and `[IsAdminUser()]` otherwise, in one viewset.',
      },
      {
        title: 'Lean lists, rich details',
        text: '`get_serializer_class()` returns a summary serializer for `list` and a detailed one elsewhere, and `get_queryset()` adds `select_related()` so neither runs one query per row.',
      },
    ],
    docs: [
      doc(
        'Django: Introduction to class-based views',
        'https://docs.djangoproject.com/en/5.2/topics/class-based-views/intro/',
      ),
      doc('Django: Pagination', 'https://docs.djangoproject.com/en/5.2/topics/pagination/'),
    ],
  },
  {
    skillId: 'dj-testing',
    version: 1,
    versions: 'Django 5.2 LTS (DRF 3.16 for API tests)',
    summary:
      'How to test a Django application with `TestCase` and the test client: isolated test data, view and API tests, `RequestFactory` for focused view tests, query-count assertions and transaction callbacks.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Django’s test tools build on Python’s `unittest`. `python manage.py test` creates a separate test database, runs migrations, finds test classes and runs them. Each test is a method whose name starts with `test`. An assertion that does not hold is a failure (the code ran but behaved differently than expected); any other exception is an error (the test itself broke).',
      },
      {
        kind: 'list',
        items: [
          '`SimpleTestCase`: no database access at all; any query fails the test. Fast, for views, forms and helpers that do not touch the database.',
          '`TestCase`: wraps each test in a transaction that is rolled back afterwards, so tests cannot see each other’s data. The usual choice.',
          '`TransactionTestCase`: really commits and empties the tables afterwards; slower, needed only to test transaction behavior itself.',
          '`APITestCase` (from DRF): a `TestCase` whose `self.client` is an `APIClient`.',
        ],
      },
      {
        kind: 'paragraph',
        text: '`self.client` sends requests through the whole stack (URL resolution, middleware, view, templates) without a server. It returns the response with extras for tests: `status_code`, `content`, `json()`, the `context` and templates used. Assertions such as `assertContains`, `assertRedirects` and `assertTemplateUsed` combine several checks in one line.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The examples run test classes inside a script and print each test’s outcome, so you can see the results; in a project you run `python manage.py test`.',
      },
    ],
    concepts: [
      {
        term: '`setUpTestData()` versus `setUp()`',
        text: '`setUp()` runs before every test. `setUpTestData()` is a class method that runs once per class inside an outer transaction; each test’s changes are rolled back to that point, and objects assigned to the class are deep-copied for each test, so a test that modifies `self.room` in memory does not affect the next one. It is faster for data many tests read.',
      },
      {
        term: 'Test data in code',
        text: 'Create the rows a test needs in the test (or in small factory functions with sensible defaults), so the values that matter are visible. JSON fixtures hide intent and go stale as models change, and production data does not belong in tests.',
      },
      {
        term: '`RequestFactory`',
        text: '`RequestFactory` builds a request object that you pass straight to a view function. No URL resolution and no middleware run, so anything middleware would add (`request.user`, `request.session`) must be set by hand. It suits focused tests of one view’s logic; the test client suits tests of the behavior a user sees.',
      },
      {
        term: 'Query-count assertions',
        text: '`with self.assertNumQueries(n):` fails when the block runs a different number of queries. Wrapped around a list view, it catches N+1 regressions (one query per row) as soon as someone adds a related field to a template.',
      },
      {
        term: 'Transactions inside tests',
        text: 'Because `TestCase` never commits, `transaction.on_commit()` callbacks such as "send the confirmation email" never run on their own; `self.captureOnCommitCallbacks(execute=True)` collects and runs them. And since each test is already inside `atomic()`, a caught `IntegrityError` breaks the transaction for the rest of the test unless the failing statement has its own `transaction.atomic()` block.',
      },
      {
        term: 'Exceptions in views',
        text: 'The test client re-raises exceptions from views in the test, so a crash shows up as an error with a traceback instead of a quiet 500. `Client(raise_request_exception=False)` returns the 500 response instead, for testing error pages.',
      },
    ],
    examples: [
      {
        title: 'View tests with shared data',
        goal: 'Test a list view and a create view, check that tests stay isolated, and pin the number of queries.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class OfficeConfig(AppConfig):
    name = "__main__"
    label = "office"

settings.configure(
    INSTALLED_APPS=["__main__.OfficeConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
)
django.setup()

import unittest
from django.db import connection, models
from django.http import HttpResponse
from django.shortcuts import redirect
from django.test import TestCase
from django.urls import path
from django.views.decorators.http import require_POST

class Room(models.Model):
    name = models.CharField(max_length=30)
    floor = models.IntegerField()

with connection.schema_editor() as editor:
    editor.create_model(Room)

def room_list(request):
    return HttpResponse(", ".join(room.name for room in Room.objects.order_by("name")))

@require_POST
def room_create(request):
    Room.objects.create(name=request.POST["name"], floor=int(request.POST["floor"]))
    return redirect("rooms")

urlpatterns = [path("rooms/", room_list, name="rooms"), path("rooms/new/", room_create)]

class RoomViewTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.lobby = Room.objects.create(name="Lobby", floor=0)

    def test_list_shows_rooms(self):
        self.assertContains(self.client.get("/rooms/"), "Lobby")

    def test_create_saves_and_redirects(self):
        response = self.client.post("/rooms/new/", {"name": "Attic", "floor": "3"})
        self.assertRedirects(response, "/rooms/")
        self.assertEqual(Room.objects.count(), 2)

    def test_rename(self):
        self.lobby.name = "Foyer"
        self.lobby.save()
        self.assertEqual(Room.objects.get().name, "Foyer")

    def test_starts_from_clean_data(self):
        self.assertEqual(self.lobby.name, "Lobby")
        self.assertEqual(list(Room.objects.values_list("name", flat=True)), ["Lobby"])

    def test_list_runs_one_query(self):
        with self.assertNumQueries(1):
            self.client.get("/rooms/")

    def test_get_is_not_allowed(self):
        self.assertEqual(self.client.get("/rooms/new/").status_code, 200)

def run(case):
    result = unittest.TestResult()
    unittest.defaultTestLoader.loadTestsFromTestCase(case).run(result)
    outcome = {t._testMethodName: "FAIL" for t, _ in result.failures}
    outcome |= {t._testMethodName: "ERROR" for t, _ in result.errors}
    for name in unittest.defaultTestLoader.getTestCaseNames(case):
        print(name, outcome.get(name, "ok"))

run(RoomViewTests)`,
          'test_create_saves_and_redirects ok\ntest_get_is_not_allowed FAIL\ntest_list_runs_one_query ok\ntest_list_shows_rooms ok\ntest_rename ok\ntest_starts_from_clean_data ok',
        ),
        steps: [
          '`setUpTestData()` creates the lobby once; every test starts from exactly that row, whatever order the tests run in (alphabetical here).',
          '`assertRedirects` checks the 302, the target URL, and that the target page loads.',
          '`test_rename` changes the row and the in-memory object; `test_starts_from_clean_data` still sees "Lobby", because the database change was rolled back and the class attribute was copied per test.',
          '`assertNumQueries(1)` documents that the list view needs a single query.',
          'The last test makes a wrong claim (the view answers 405), so it is reported as a failure, not an error.',
        ],
      },
      {
        title: 'Focused view tests and commit callbacks',
        goal: 'Call a view directly with `RequestFactory`, and test code that sends a notification only after the transaction commits.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

import unittest
from django.contrib.auth.models import AnonymousUser, User
from django.db import transaction
from django.http import HttpResponse
from django.test import RequestFactory, TestCase

def greeting(request):
    name = request.user.username if request.user.is_authenticated else "guest"
    return HttpResponse(f"Hello, {name}")

outbox = []

def place_order(item):
    transaction.on_commit(lambda: outbox.append(f"confirmation for {item}"))

class GreetingTests(TestCase):
    def test_anonymous(self):
        request = RequestFactory().get("/hello/")
        request.user = AnonymousUser()
        self.assertEqual(greeting(request).content, b"Hello, guest")

    def test_without_user(self):
        greeting(RequestFactory().get("/hello/"))

class OrderTests(TestCase):
    def setUp(self):
        outbox.clear()  # a Python list is not rolled back like the database

    def test_plain_call_sends_nothing(self):
        place_order("lamp")
        self.assertEqual(outbox, [])

    def test_callbacks_captured(self):
        with self.captureOnCommitCallbacks(execute=True) as callbacks:
            place_order("desk")
        self.assertEqual(len(callbacks), 1)
        self.assertEqual(outbox, ["confirmation for desk"])

def run(case):
    result = unittest.TestResult()
    unittest.defaultTestLoader.loadTestsFromTestCase(case).run(result)
    outcome = {t._testMethodName: "FAIL" for t, _ in result.failures}
    outcome |= {t._testMethodName: "ERROR" for t, _ in result.errors}
    for name in unittest.defaultTestLoader.getTestCaseNames(case):
        print(name, outcome.get(name, "ok"))

run(GreetingTests)
run(OrderTests)`,
          'test_anonymous ok\ntest_without_user ERROR\ntest_callbacks_captured ok\ntest_plain_call_sends_nothing ok',
        ),
        steps: [
          'The factory’s request has no `user`, because no middleware ran; the first test sets one, the second crashes with `AttributeError`, which is an error rather than a failure.',
          'Inside a `TestCase` the transaction is rolled back, never committed, so the `on_commit` callback is dropped and nothing is sent.',
          '`captureOnCommitCallbacks(execute=True)` collects the callbacks registered in the block and runs them when it exits, so the test can check the side effect.',
          'Rollback only resets the database. State kept in Python, such as the `outbox` list, must be reset in `setUp()`; without it, the alphabetically earlier test would leave a message behind.',
        ],
      },
      {
        title: 'API tests with `APITestCase`',
        goal: 'Test an authenticated endpoint, including the status code anonymous clients really get.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "rest_framework"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
)
django.setup()

import unittest
from django.contrib.auth.models import User
from django.core.management import call_command
from django.urls import path
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.test import APITestCase

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def profile(request):
    return Response({"username": request.user.username})

urlpatterns = [path("api/profile/", profile)]
call_command("migrate", verbosity=0)

class ProfileApiTests(APITestCase):
    def test_anonymous_is_refused(self):
        self.assertEqual(self.client.get("/api/profile/").status_code, 403)

    def test_authenticated(self):
        self.client.force_authenticate(User.objects.create_user("tess"))
        response = self.client.get("/api/profile/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {"username": "tess"})

result = unittest.TestResult()
unittest.defaultTestLoader.loadTestsFromTestCase(ProfileApiTests).run(result)
print(result.testsRun, len(result.failures), len(result.errors))`,
          '2 0 0',
        ),
        steps: [
          '`APITestCase` provides an `APIClient` as `self.client`.',
          'With the default authentication classes (session first), an anonymous request is refused with 403; the test pins that down.',
          '`force_authenticate()` skips credentials entirely, so the test focuses on the endpoint, and `response.data` holds the data before rendering.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Tests that depend on each other',
        text: 'A test that expects rows created by another test passes or fails depending on order. With `TestCase` every test starts clean; create what each test needs, or share read-only data through `setUpTestData()`.',
      },
      {
        title: 'Testing CSRF with the default client',
        text: 'The test client skips CSRF checks, so a form without `{% csrf_token %}` still passes. Use `Client(enforce_csrf_checks=True)` for tests about CSRF.',
      },
      {
        title: 'Catching `IntegrityError` without a savepoint',
        text: 'Inside `TestCase`, the failed INSERT leaves the transaction broken, and the next query raises `TransactionManagementError`. Wrap the statement you expect to fail in `transaction.atomic()`.',
        right: fragment(
          'python',
          `with self.assertRaises(IntegrityError), transaction.atomic():
    Room.objects.create(name="Lobby", floor=0)   # violates a unique constraint
self.assertEqual(Room.objects.count(), 1)       # still usable`,
        ),
      },
      {
        title: 'Mocking the ORM',
        text: 'Replacing querysets with mocks hides real query bugs, missing migrations and constraint violations. Use the test database and real rows; mock only external services such as payment gateways or email providers.',
      },
    ],
    api: [
      {
        name: 'Test classes',
        signature: 'SimpleTestCase, TestCase, TransactionTestCase, APITestCase',
        summary: 'From no database to full transaction behavior.',
      },
      {
        name: 'Clients',
        signature:
          'self.client.get/post(...); Client(enforce_csrf_checks=True); force_login(user); APIClient.force_authenticate(user)',
        summary: 'Send requests through the full stack.',
      },
      {
        name: 'Assertions',
        signature:
          'assertContains, assertRedirects, assertTemplateUsed, assertNumQueries, assertFormError',
        summary: 'Django-specific checks on responses, queries and forms.',
      },
      {
        name: 'Helpers',
        signature:
          'RequestFactory().get(path); setUpTestData(cls); captureOnCommitCallbacks(execute=True); override_settings(...)',
        summary: 'Direct view calls, shared data, commit callbacks and setting overrides.',
      },
    ],
    patterns: [
      {
        title: 'Test behavior through the public interface',
        text: 'Good tests send a request or call a function and check the response and side effects: the row created, the email queued, the status code. They do not re-test Django itself or snapshot whole HTML pages.',
      },
      {
        title: 'Query budgets for important pages',
        text: 'Teams wrap the busiest list views and API endpoints in `assertNumQueries` with realistic data (several rows with relations), so performance regressions fail CI instead of reaching production.',
      },
    ],
    docs: [
      doc(
        'Django: Writing and running tests',
        'https://docs.djangoproject.com/en/5.2/topics/testing/overview/',
      ),
      doc('Django: Testing tools', 'https://docs.djangoproject.com/en/5.2/topics/testing/tools/'),
      doc(
        'Django: Advanced testing topics',
        'https://docs.djangoproject.com/en/5.2/topics/testing/advanced/',
      ),
    ],
  },
  {
    skillId: 'dj-performance',
    version: 1,
    versions: 'Django 5.2 LTS',
    summary:
      'How to keep Django database access fast: count the queries your code runs, fix N+1 problems with `select_related` and `prefetch_related`, fetch only what you need, use bulk operations knowingly, and group writes in transactions.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most slow Django pages are not slow because of Python; they run too many queries or queries that scan too much. The ORM makes both easy to write by accident, because a QuerySet runs its SQL only when evaluated and related objects are loaded on first access. Performance work therefore starts with counting: the debug toolbar in development, `assertNumQueries` in tests, or `CaptureQueriesContext` in a script, as below.',
      },
      {
        kind: 'paragraph',
        text: 'An evaluated QuerySet keeps its rows in a result cache: iterating it again, or calling `len()` on it, runs no new query. Methods that return a new QuerySet (`all()`, `filter()`, `order_by()`) start with an empty cache, and methods such as `count()`, `exists()` and `first()` on an unevaluated QuerySet ask the database directly.',
      },
      {
        kind: 'list',
        items: [
          'N+1: one query for a list, then one per row when a loop touches a relation (`piece.composer.name`).',
          '`select_related("composer")`: a SQL JOIN for foreign keys and one-to-one relations; one query in total.',
          '`prefetch_related("pieces")`: a second query with `WHERE composer_id IN (...)` for reverse foreign keys and many-to-many, joined up in Python; two queries for any number of rows.',
          'Reading `piece.composer_id` needs no query: the column is part of the row.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Measure before and after every change. A page with ten queries and a missing index on its main filter needs an index, not a cache; a page with three hundred queries needs `select_related`, not faster hardware.',
      },
    ],
    concepts: [
      {
        term: 'Using prefetched data',
        text: 'Prefetched rows are used only through `.all()` on the relation. Calling `filter()`, `order_by()` or `count()` on the related manager builds a new query per object and wastes the prefetch. Filter in Python over `.all()`, or prefetch the filtered set with `Prefetch("pieces", queryset=..., to_attr="long_pieces")`, which stores a list under a separate name.',
      },
      {
        term: 'Aggregates instead of loading rows',
        text: 'If you only need a number per object, annotate it: `Composer.objects.annotate(n=Count("pieces"))` computes every count in one grouped query, while prefetching loads every related row just to count it.',
      },
      {
        term: 'Selecting less',
        text: '`values()` and `values_list()` fetch only the named columns as dictionaries or tuples, which is ideal for exports and reports. `only()` and `defer()` keep model instances but skip columns; touching a deferred column later runs one query per object, so use them only when the columns are truly unused.',
      },
      {
        term: '`exists()` and `count()`',
        text: '`exists()` asks for at most one row and no columns; `count()` returns one number from `SELECT COUNT(*)`. Writing `if queryset:` or `len(queryset)` loads every row, which is only right when you are about to use them anyway.',
      },
      {
        term: 'Bulk operations',
        text: '`bulk_create()` inserts many objects in one statement (batched for very large lists), and `QuerySet.update()` and `delete()` change many rows in one statement. They skip `save()` methods and `pre_save`/`post_save` signals, so logic that lives there does not run.',
      },
      {
        term: 'Transactions',
        text: '`transaction.atomic()` makes a block all-or-nothing: an exception leaving the block rolls back everything in it. Nested `atomic()` blocks create savepoints, so an inner failure can be rolled back alone while the outer work continues. Catching a database error inside an `atomic()` block without an inner savepoint leaves the transaction unusable (`TransactionManagementError`).',
      },
    ],
    examples: [
      {
        title: 'Counting queries for related data',
        goal: 'Measure the N+1 problem and the fixes for both directions of a relation.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class MusicConfig(AppConfig):
    name = "__main__"
    label = "music"

settings.configure(
    INSTALLED_APPS=["__main__.MusicConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django.db import connection, models
from django.db.models import Count, Prefetch
from django.test.utils import CaptureQueriesContext

class Composer(models.Model):
    name = models.CharField(max_length=40)

class Piece(models.Model):
    composer = models.ForeignKey(Composer, on_delete=models.CASCADE, related_name="pieces")
    title = models.CharField(max_length=60)
    minutes = models.IntegerField()

with connection.schema_editor() as editor:
    editor.create_model(Composer)
    editor.create_model(Piece)

for name, works in [("Clara", [("Romance", 4), ("Trio", 28)]),
                    ("Fanny", [("Easter Sonata", 22), ("Lied", 3)]),
                    ("Amy", [("Gaelic Symphony", 41), ("Fireflies", 2)])]:
    composer = Composer.objects.create(name=name)
    for title, minutes in works:
        Piece.objects.create(composer=composer, title=title, minutes=minutes)

def measure(label, work):
    with CaptureQueriesContext(connection) as ctx:
        result = work()
    print(f"{label}: {len(ctx.captured_queries)} queries", result)

long_pieces = Piece.objects.filter(minutes__gte=20)
measure("built, not run", lambda: type(long_pieces).__name__)
measure("evaluated twice", lambda: (len(long_pieces), len(long_pieces)))
measure("N+1", lambda: [p.composer.name for p in Piece.objects.all()][:2])
measure("select_related", lambda: [p.composer.name for p in Piece.objects.select_related("composer")][:2])
measure("prefetch", lambda: [len(c.pieces.all()) for c in Composer.objects.prefetch_related("pieces")])
measure("prefetch, then filter", lambda: [c.pieces.filter(minutes__gte=20).count() for c in Composer.objects.prefetch_related("pieces")])
measure("annotate", lambda: [c.n for c in Composer.objects.annotate(n=Count("pieces")).order_by("pk")])
measure("Prefetch to_attr", lambda: [[p.title for p in c.long_ones] for c in Composer.objects.prefetch_related(
    Prefetch("pieces", queryset=Piece.objects.filter(minutes__gte=20), to_attr="long_ones"))])`,
          "built, not run: 0 queries QuerySet\nevaluated twice: 1 queries (3, 3)\nN+1: 7 queries ['Clara', 'Clara']\nselect_related: 1 queries ['Clara', 'Clara']\nprefetch: 2 queries [2, 2, 2]\nprefetch, then filter: 5 queries [1, 1, 1]\nannotate: 1 queries [2, 2, 2]\nPrefetch to_attr: 2 queries [['Trio'], ['Easter Sonata'], ['Gaelic Symphony']]",
        ),
        steps: [
          'Defining `long_pieces` runs nothing; the first `len()` runs one query and fills the cache, the second reuses it.',
          'The plain loop runs one query for the six pieces plus one per piece for its composer: 1 + 6.',
          '`select_related` joins the composer table, so the same loop needs one query.',
          '`prefetch_related` loads all pieces of all composers in a second query. Filtering the related manager afterwards ignores that data and queries once per composer: 2 + 3.',
          '`annotate(Count(...))` gets the counts in one grouped query; `Prefetch` with `to_attr` prefetches just the long pieces in two queries.',
        ],
      },
      {
        title: 'Bulk writes and transactions',
        goal: 'Insert and update many rows with few queries, and see what `atomic()` and a savepoint roll back.',
        code: python(
          `import django
from django.apps import AppConfig
from django.conf import settings

class StockConfig(AppConfig):
    name = "__main__"
    label = "stock"

settings.configure(
    INSTALLED_APPS=["__main__.StockConfig"],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django.db import IntegrityError, connection, models, transaction
from django.db.models import F
from django.test.utils import CaptureQueriesContext

class Part(models.Model):
    code = models.CharField(max_length=10, unique=True)
    quantity = models.IntegerField(default=0)
    label = models.CharField(max_length=40, blank=True)

    def save(self, *args, **kwargs):
        self.label = self.label or f"Part {self.code}"
        super().save(*args, **kwargs)

with connection.schema_editor() as editor:
    editor.create_model(Part)

with CaptureQueriesContext(connection) as ctx:
    Part.objects.bulk_create(Part(code=f"P{n:03}", quantity=n) for n in range(40))
    changed = Part.objects.filter(quantity__lt=10).update(quantity=F("quantity") + 100)
print(len([q for q in ctx.captured_queries if q["sql"].startswith(("INSERT", "UPDATE"))]), changed)
print(repr(Part.objects.get(code="P001").label), Part.objects.filter(quantity__gte=100).exists())

try:
    with transaction.atomic():
        Part.objects.create(code="X1")
        Part.objects.create(code="P000")
except IntegrityError:
    print("rolled back:", Part.objects.filter(code="X1").exists())

with transaction.atomic():
    Part.objects.create(code="Y1")
    try:
        with transaction.atomic():
            Part.objects.create(code="P002")
    except IntegrityError:
        print("inner block undone")
    Part.objects.create(code="Y2")
print(Part.objects.filter(code__startswith="Y").count(), Part.objects.count())`,
          "2 10\n'' True\nrolled back: False\ninner block undone\n2 42",
        ),
        steps: [
          'Forty objects go into one INSERT, and ten rows change in one UPDATE computed by the database.',
          'The custom `save()` never ran for the bulk-created rows, so their label is empty: keep such logic out of `save()` when you rely on bulk operations, or fill the value before calling them.',
          'In the first block the second insert violates the unique code, so the exception leaves `atomic()` and the first insert is rolled back too.',
          'In the second block the inner `atomic()` is a savepoint: only the failing insert is undone, and the outer transaction continues and commits both `Y` parts.',
        ],
      },
    ],
    mistakes: [
      {
        title: '`select_related` on a reverse or many-to-many relation',
        text: 'A JOIN can bring only one related row per row, so `select_related("pieces")` on composers raises `FieldError` and lists the valid choices. Use `prefetch_related` for "many" relations.',
      },
      {
        title: 'Querying inside a template loop',
        text: '`{{ piece.composer.name }}` in a loop is the same N+1 as in Python. Load relations in the view’s queryset; the template cannot.',
      },
      {
        title: '`only()` followed by the deferred field',
        text: 'Deferring a column you then read in a loop adds one query per object. Profile first, and prefer `values()` when you need a fixed set of columns.',
      },
      {
        title: 'Catching database errors inside `atomic()`',
        text: 'After a failed statement the transaction is broken until the block ends; further queries raise `TransactionManagementError`. Put the statement that may fail in its own `atomic()`, as the second example does, or catch the error outside the block.',
        wrong: fragment(
          'python',
          `with transaction.atomic():
    try:
        Part.objects.create(code=code)
    except IntegrityError:
        pass
    Part.objects.count()   # TransactionManagementError`,
        ),
      },
    ],
    api: [
      {
        name: 'Loading relations',
        signature:
          'select_related("fk"); prefetch_related("reverse"); Prefetch(lookup, queryset=..., to_attr=...)',
        summary: 'JOIN for single-valued relations, a second query for multi-valued ones.',
      },
      {
        name: 'Selecting less',
        signature: 'values(...); values_list(..., flat=True); only(...); defer(...)',
        summary: 'Fetch only the columns you need.',
      },
      {
        name: 'Cheap checks',
        signature: 'exists(); count(); aggregate(...); annotate(n=Count(...))',
        summary: 'Let the database answer with a number instead of rows.',
      },
      {
        name: 'Bulk operations',
        signature:
          'bulk_create(objs, batch_size=None); bulk_update(objs, fields); update(...); delete()',
        summary: 'Write many rows in few statements; no `save()` or signals.',
      },
      {
        name: 'Transactions',
        signature: 'with transaction.atomic(): ...; transaction.on_commit(func)',
        summary: 'All-or-nothing blocks, savepoints when nested, and work after commit.',
      },
    ],
    patterns: [
      {
        title: 'Optimize the queryset in one place',
        text: 'List views and API viewsets put `select_related` and `prefetch_related` in `get_queryset()`, next to the serializer or template that uses the relations, and a test with `assertNumQueries` keeps it that way.',
      },
      {
        title: 'Indexes that match the query',
        text: 'For a frequent query such as "open orders of a customer, newest first", a composite index on the filter columns followed by the sort column (`models.Index(fields=["customer", "status", "-created"])`) lets the database find and order rows without scanning the table.',
      },
    ],
    docs: [
      doc(
        'Django: Database access optimization',
        'https://docs.djangoproject.com/en/5.2/topics/db/optimization/',
      ),
      doc(
        'Django: Database transactions',
        'https://docs.djangoproject.com/en/5.2/topics/db/transactions/',
      ),
      doc(
        'Django: QuerySet API reference',
        'https://docs.djangoproject.com/en/5.2/ref/models/querysets/',
      ),
    ],
  },
  {
    skillId: 'dj-operations',
    version: 1,
    versions: 'Django 5.2 LTS',
    summary:
      'How to run Django safely in production: configuration and secrets from the environment, `DEBUG` and `ALLOWED_HOSTS`, the deployment checklist and security headers, HTTPS behind proxies, logging, static files and the application server.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'The same code runs on a laptop and in production; what changes is configuration. Values that differ per environment or must stay secret (`SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, database credentials, API keys) are read from environment variables or a secrets manager in `settings.py`, never committed. Environment variables are always strings, so parse them deliberately.',
      },
      {
        kind: 'code',
        caption: 'Parsing environment variables (plain Python, as in a settings module).',
        code: python(
          `import os

os.environ.update({
    "APP_DEBUG": "False",
    "APP_ALLOWED_HOSTS": "shop.example.com, .cdn.example.net,",
})

def env_bool(name, default=False):
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}

def env_list(name):
    return [item.strip() for item in os.environ.get(name, "").split(",") if item.strip()]

print(bool(os.environ["APP_DEBUG"]), env_bool("APP_DEBUG"))
print(env_list("APP_ALLOWED_HOSTS"))
try:
    SECRET_KEY = os.environ["APP_SECRET_KEY"]
except KeyError as missing:
    print("refusing to start without", missing)`,
          "True False\n['shop.example.com', '.cdn.example.net']\nrefusing to start without 'APP_SECRET_KEY'",
        ),
      },
      {
        kind: 'paragraph',
        text: 'Reading a required secret with `os.environ[...]` makes a misconfigured server fail at startup, loudly, instead of running with a fallback key that is committed to the repository and therefore public. `SECRET_KEY` signs sessions, password reset links and other signed data, so anyone who knows it can forge them; an empty key makes Django raise `ImproperlyConfigured` as soon as something needs it.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`DEBUG = True` in production shows tracebacks, local variables and settings to anyone who triggers an error, and keeps every SQL query in memory. Django masks settings whose names contain words like `KEY`, `TOKEN`, `SECRET` or `PASSWORD`, but values with other names are shown in full.',
      },
    ],
    concepts: [
      {
        term: '`ALLOWED_HOSTS`',
        text: 'Django compares the request’s Host header with `ALLOWED_HOSTS` when it needs the host (`CommonMiddleware` asks on every request) and answers 400 Bad Request with `DisallowedHost` for anything else. An entry matches that exact name; a leading dot (`.example.com`) matches the domain and all its subdomains. A name that merely starts with an allowed host is a different domain. With `DEBUG = True` and an empty list, local hosts are allowed for convenience.',
      },
      {
        term: 'The deployment checklist',
        text: '`python manage.py check --deploy` runs the security checks and reports warnings such as `security.W004` (no HSTS), `W008` (no HTTPS redirect), `W009` (a weak secret key), `W012` and `W016` (session and CSRF cookies not marked secure) and `W018` (debug on). Run it in CI against the production settings.',
      },
      {
        term: 'Security headers',
        text: '`SecurityMiddleware` sends `X-Content-Type-Options: nosniff` by default, redirects HTTP to HTTPS with `SECURE_SSL_REDIRECT`, and adds `Strict-Transport-Security` on HTTPS responses when `SECURE_HSTS_SECONDS` is set. `XFrameOptionsMiddleware` sends `X-Frame-Options: DENY` against clickjacking. Start HSTS with a short duration: browsers remember it.',
      },
      {
        term: 'HTTPS behind a proxy',
        text: 'When a load balancer terminates TLS and forwards plain HTTP, Django sees every request as insecure: `SECURE_SSL_REDIRECT` then redirects forever and CSRF origin checks fail. `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")` tells Django to trust that header, which is safe only if the proxy always sets or overwrites it; otherwise clients could claim HTTPS themselves. `CSRF_TRUSTED_ORIGINS` lists HTTPS origins for cross-origin form posts.',
      },
      {
        term: 'Logging',
        text: 'The `LOGGING` setting is applied with `logging.config.dictConfig` during setup. A record goes to its logger’s handlers and then propagates to the parents’ handlers; a logger’s level is checked only where the record is created, not by the parents it propagates to. Attaching handlers to both a logger and the root without `propagate: False` prints messages twice. Errors in requests are logged by the `django.request` logger.',
      },
      {
        term: 'Static files and servers',
        text: '`runserver` is a development server and serves static files only with `DEBUG = True`. In production, `collectstatic` copies every app’s files into `STATIC_ROOT`, and a web server, CDN or WhiteNoise serves them. With `ManifestStaticFilesStorage`, file names get content hashes for long caching, and referencing a file missing from the manifest raises `ValueError`. Python code runs in a WSGI server (Gunicorn, uWSGI) loading `wsgi.py`, or an ASGI server (Uvicorn, Daphne) loading `asgi.py` for async views.',
      },
    ],
    examples: [
      {
        title: 'Hosts, HTTPS redirects and headers',
        goal: 'Check which hosts are accepted and what the security middleware does for plain and proxied HTTPS requests.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["shop.example.com", ".cdn.example.net"],
    MIDDLEWARE=[
        "django.middleware.security.SecurityMiddleware",
        "django.middleware.common.CommonMiddleware",
        "django.middleware.clickjacking.XFrameOptionsMiddleware",
    ],
    SECURE_SSL_REDIRECT=True,
    SECURE_HSTS_SECONDS=3600,
    SECURE_PROXY_SSL_HEADER=("HTTP_X_FORWARDED_PROTO", "https"),
)
django.setup()

from django.http import HttpResponse
from django.test import Client
from django.urls import path

def ping(request):
    return HttpResponse("pong")

urlpatterns = [path("ping/", ping)]

c = Client()
for host in ["shop.example.com", "img.cdn.example.net", "cdn.example.net", "shop.example.com.evil.test"]:
    print(host, c.get("/ping/", HTTP_HOST=host, secure=True).status_code)
r = c.get("/ping/", HTTP_HOST="shop.example.com")
print(r.status_code, r["Location"])
r = c.get("/ping/", HTTP_HOST="shop.example.com", HTTP_X_FORWARDED_PROTO="https")
print(r.status_code, r["Strict-Transport-Security"], r["X-Frame-Options"], r["X-Content-Type-Options"])`,
          'shop.example.com 200\nimg.cdn.example.net 200\ncdn.example.net 200\nshop.example.com.evil.test 400\n301 https://shop.example.com/ping/\n200 max-age=3600 DENY nosniff',
        ),
        steps: [
          'The exact name passes, and `.cdn.example.net` admits both the subdomain and the bare domain.',
          'The last host only starts with an allowed name; `CommonMiddleware` asks for the host and the request ends with 400.',
          'A plain HTTP request is redirected permanently to the HTTPS URL.',
          'A request that the proxy marks as HTTPS is served, with HSTS (sent only over HTTPS), the frame and content-type headers.',
        ],
      },
      {
        title: 'Running the deployment checks',
        goal: 'List the security warnings for development-style settings and confirm that hardened settings clear them.',
        code: python(
          `import django
from django.conf import settings

settings.configure(
    DEBUG=True,
    SECRET_KEY="dev-key",
    ALLOWED_HOSTS=["shop.example.com"],
    INSTALLED_APPS=["django.contrib.sessions"],
    MIDDLEWARE=[
        "django.middleware.security.SecurityMiddleware",
        "django.contrib.sessions.middleware.SessionMiddleware",
        "django.middleware.csrf.CsrfViewMiddleware",
        "django.middleware.clickjacking.XFrameOptionsMiddleware",
    ],
)
django.setup()

from django.core.checks import run_checks
from django.core.management.utils import get_random_secret_key
from django.test import override_settings

def deploy_warnings():
    return sorted(message.id for message in run_checks(include_deployment_checks=True))

print(deploy_warnings())
with override_settings(
    DEBUG=False,
    SECRET_KEY=get_random_secret_key(),
    SECURE_SSL_REDIRECT=True,
    SECURE_HSTS_SECONDS=31536000,
    SECURE_HSTS_INCLUDE_SUBDOMAINS=True,
    SECURE_HSTS_PRELOAD=True,
    SESSION_COOKIE_SECURE=True,
    CSRF_COOKIE_SECURE=True,
):
    print(deploy_warnings())`,
          "['security.W004', 'security.W008', 'security.W009', 'security.W012', 'security.W016', 'security.W018']\n[]",
        ),
        steps: [
          '`run_checks(include_deployment_checks=True)` is what `manage.py check --deploy` runs.',
          'The development settings trigger six warnings: no HSTS, no HTTPS redirect, a short key, insecure session and CSRF cookies, and debug mode.',
          'With HSTS (including subdomains and preload), the redirect, secure cookies, debug off and a long random key, nothing is reported. In production the key comes from the environment, not from code.',
        ],
      },
      {
        title: 'Logging without lost or doubled messages',
        goal: 'Configure loggers, levels and propagation, and see where each record ends up.',
        code: python(
          `import django
from django.conf import settings

settings.configure(LOGGING={
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"short": {"format": "{levelname} {name}: {message}", "style": "{"}},
    "handlers": {
        "out": {"class": "logging.StreamHandler", "stream": "ext://sys.stdout", "formatter": "short"},
    },
    "loggers": {
        "billing": {"handlers": ["out"], "level": "INFO", "propagate": False},
        "payments": {"handlers": ["out"], "level": "INFO"},
    },
    "root": {"handlers": ["out"], "level": "WARNING"},
})
django.setup()

import logging

logging.getLogger("billing.invoices").debug("draft built")
logging.getLogger("billing.invoices").info("invoice 17 sent")
logging.getLogger("search").info("index warmed")
logging.getLogger("search").error("index missing")
logging.getLogger("payments").warning("card declined")`,
          'INFO billing.invoices: invoice 17 sent\nERROR search: index missing\nWARNING payments: card declined\nWARNING payments: card declined',
        ),
        steps: [
          '`billing.invoices` has no configuration of its own, so its effective level comes from `billing`: the debug record is dropped and the info record is handled.',
          '`propagate: False` stops billing records from also reaching the root handler.',
          '`search` is not configured and inherits the root level `WARNING`, so only the error appears.',
          '`payments` has its own handler and still propagates, so the same record is printed by its handler and the root’s: a duplicate.',
        ],
      },
    ],
    mistakes: [
      {
        title: '`bool()` on an environment variable',
        text: 'Any non-empty string is true, so `DEBUG = bool(os.environ.get("DJANGO_DEBUG"))` turns debug on for `"False"` and `"0"`. Compare against explicit values instead.',
        wrong: fragment('python', 'DEBUG = bool(os.environ.get("DJANGO_DEBUG", ""))'),
        right: fragment(
          'python',
          'DEBUG = os.environ.get("DJANGO_DEBUG", "").lower() in {"1", "true", "yes"}',
        ),
      },
      {
        title: 'Splitting host lists without stripping',
        text: '`"a.com, b.com".split(",")` keeps the space before `b.com`, which never matches a Host header, so that site answers 400. Strip each item and drop empty ones.',
      },
      {
        title: 'Trusting a forwarded header the proxy does not control',
        text: 'With `SECURE_PROXY_SSL_HEADER` set, Django believes `X-Forwarded-Proto` from anyone. If clients can reach Django directly, or the proxy passes the header through, a plain HTTP request is treated as secure. Set it only behind a proxy that always overwrites the header.',
      },
      {
        title: 'Missing static files after deployment',
        text: 'Pages without CSS in production usually mean `collectstatic` did not run, `STATIC_ROOT` is not served, or a manifest entry is missing. `runserver` hid all of this in development because it serves static files itself when debugging.',
      },
      {
        title: 'Running `runserver` in production',
        text: 'The development server is not built for security or performance. Use a WSGI server such as Gunicorn with `myproject.wsgi:application`, or an ASGI server with `myproject.asgi:application`, behind a reverse proxy.',
      },
    ],
    api: [
      {
        name: 'Core settings',
        signature: 'DEBUG, SECRET_KEY, ALLOWED_HOSTS, CSRF_TRUSTED_ORIGINS',
        summary: 'Values that must be set per environment.',
      },
      {
        name: 'HTTPS settings',
        signature:
          'SECURE_SSL_REDIRECT, SECURE_HSTS_SECONDS, SECURE_HSTS_INCLUDE_SUBDOMAINS, SECURE_PROXY_SSL_HEADER, SESSION_COOKIE_SECURE, CSRF_COOKIE_SECURE',
        summary: 'Redirects, HSTS, proxy detection and secure cookies.',
      },
      {
        name: 'Checks',
        signature: 'python manage.py check --deploy',
        summary: 'Reports settings that are unsafe for production.',
      },
      {
        name: 'Static files',
        signature:
          'STATIC_URL, STATIC_ROOT, STORAGES["staticfiles"]; python manage.py collectstatic',
        summary: 'Collect files from all apps into one served directory.',
      },
      {
        name: 'Logging',
        signature: 'LOGGING = {"version": 1, "handlers": {...}, "loggers": {...}, "root": {...}}',
        summary: 'A `dictConfig` dictionary applied during setup.',
      },
    ],
    patterns: [
      {
        title: 'Fail fast at startup',
        text: 'Production settings read required values with `os.environ[...]`, so a missing secret stops the deployment instead of starting a half-configured site. A health-check endpoint and `check --deploy` in the pipeline catch the rest.',
      },
      {
        title: 'Diagnose by symptom',
        text: 'A 400 for every request points at `ALLOWED_HOSTS`; CSRF failures only in production point at HTTPS detection behind the proxy or `CSRF_TRUSTED_ORIGINS`; unstyled pages point at static files; 500s after a deployment often point at unapplied migrations. Logs from `django.request` show the details that `DEBUG = False` hides from visitors.',
      },
    ],
    docs: [
      doc(
        'Django: Deployment checklist',
        'https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/',
      ),
      doc('Django: Security in Django', 'https://docs.djangoproject.com/en/5.2/topics/security/'),
      doc('Django: Logging', 'https://docs.djangoproject.com/en/5.2/topics/logging/'),
      doc(
        'Django: How to manage static files',
        'https://docs.djangoproject.com/en/5.2/howto/static-files/',
      ),
    ],
  },
];
