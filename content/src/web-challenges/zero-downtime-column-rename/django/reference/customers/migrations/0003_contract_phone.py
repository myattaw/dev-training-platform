"""Step 3, contract: runs once, after release 1 was retired and every row is in sync.

Applied by POST /api/_diagnostics/migrate/contract (call_command("migrate", "customers", "0003")),
which refuses while release 1 runs or while any row is out of sync.
"""
# BEGIN EDITABLE: imports
from django.db import migrations
# END EDITABLE: imports


class Migration(migrations.Migration):
    dependencies = [("customers", "0002_expand_phone_number")]

    operations = [
        # BEGIN EDITABLE: contract-migration
        migrations.RemoveField(model_name="customer", name="phone"),
        # END EDITABLE: contract-migration
    ]
