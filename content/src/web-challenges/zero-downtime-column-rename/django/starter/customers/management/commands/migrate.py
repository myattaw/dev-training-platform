"""`manage.py migrate` for the sandbox (provided configuration).

The sandbox runs `manage.py migrate` (without arguments) when the project starts. That must
create release 1's schema only: your expand and contract migrations are applied later, step by
step, by POST /api/_diagnostics/migrate/{step}. So without an app label this command migrates
every other app fully and `customers` only to 0001. With an app label it is Django's migrate.
"""
from django.core.management.commands.migrate import Command as DjangoMigrateCommand


class Command(DjangoMigrateCommand):
    def handle(self, *args, **options):
        if options.get("app_label"):
            return super().handle(*args, **options)
        for app_label in ("contenttypes", "auth"):
            super().handle(*args, **{**options, "app_label": app_label, "migration_name": None})
        return super().handle(*args, **{**options, "app_label": "customers", "migration_name": "0001"})
