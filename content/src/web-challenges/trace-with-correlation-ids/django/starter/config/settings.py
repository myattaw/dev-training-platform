"""Settings for the sandbox: no secrets, no external services, no database tables needed."""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = "pracstack-sandbox-not-a-secret"
DEBUG = False
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.auth",
    "rest_framework",
    "shop",
]

# Outermost first. RequestContextCheckMiddleware (provided diagnostics) wraps yours.
MIDDLEWARE = [
    "shop.diagnostics.RequestContextCheckMiddleware",
    "shop.correlation.CorrelationIdMiddleware",
    "django.middleware.common.CommonMiddleware",
]

ROOT_URLCONF = "config.urls"
APPEND_SLASH = False

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.AutoField"
USE_TZ = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "UNAUTHENTICATED_USER": None,
    # Malformed JSON and other DRF errors are answered as problem details too (shop/errors.py).
    "EXCEPTION_HANDLER": "shop.errors.api_exception_handler",
}

# Every log line of the application's loggers goes through your CorrelationIdLogFilter, then to
# the Output tab (with the id in brackets) and to the in-memory log capture that
# GET /api/_diagnostics/logs reads.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "filters": {"correlation_id": {"()": "shop.correlation.CorrelationIdLogFilter"}},
    "formatters": {
        "with_id": {"format": "%(asctime)s %(levelname)-5s [%(correlation_id)s] %(name)-15s %(message)s"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "filters": ["correlation_id"], "formatter": "with_id"},
        "capture": {"class": "shop.log_capture.LogCaptureHandler", "filters": ["correlation_id"]},
    },
    "loggers": {
        "checkout": {"handlers": ["console", "capture"], "level": "INFO", "propagate": False},
        "payment-service": {"handlers": ["console", "capture"], "level": "INFO", "propagate": False},
        "shop": {"handlers": ["console", "capture"], "level": "INFO", "propagate": False},
        "django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False},
    },
}
