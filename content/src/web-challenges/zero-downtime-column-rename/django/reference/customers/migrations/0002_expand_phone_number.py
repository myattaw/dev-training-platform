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
        # Additive and nullable: release 1 never mentions the column, and its INSERTs leave it NULL.
        migrations.AddField(
            model_name="customer",
            name="phone_number",
            field=models.CharField(max_length=30, null=True),
        ),
        # END EDITABLE: expand-migration
    ]
