"""Release 1's schema and its customers (provided, read-only)."""
from django.db import migrations, models

SEED = [
    (1, "Ana Ruiz", "+14155550101"),
    (2, "Ben Okafor", "+14155550102"),
    (3, "Chloe Martin", "+442079460103"),
    (4, "Dev Patel", "+17575550104"),
    (5, "Elena Novak", "+31205550105"),
    (6, "Felix Wagner", "+49305550106"),
    (7, "Grace Kim", "+82255550107"),
]


def seed(apps, schema_editor):
    customer = apps.get_model("customers", "Customer")
    for pk, name, phone in SEED:
        customer.objects.create(pk=pk, name=name, phone=phone)


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Customer",
            fields=[
                ("id", models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100)),
                ("phone", models.CharField(max_length=30)),
            ],
            options={"db_table": "customers", "ordering": ["id"]},
        ),
        migrations.RunPython(seed, migrations.RunPython.noop),
    ]
