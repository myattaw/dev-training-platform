"""Step 1, expand: runs once, on release 1's schema, while release 1 is serving traffic.

Applied by POST /api/_diagnostics/migrate/expand (call_command("migrate", "customers", "0002")).
The table before this release: customers(id, name varchar(100) NOT NULL, phone varchar(30) NOT NULL).
"""
# BEGIN EDITABLE: imports
from django.db import migrations, models
# END EDITABLE: imports


class Migration(migrations.Migration):
    dependencies = [("customers", "0001_initial")]

    operations = [
        # BEGIN EDITABLE: expand-migration
        # Release 2.4's migration, as it ran during INC-7310.
        migrations.RenameField(model_name="customer", old_name="phone", new_name="phone_number"),
        # END EDITABLE: expand-migration
    ]
