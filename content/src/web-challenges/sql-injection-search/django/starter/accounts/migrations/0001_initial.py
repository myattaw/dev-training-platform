from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Customer",
            fields=[
                ("id", models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100)),
                ("city", models.CharField(max_length=60)),
                ("email", models.CharField(max_length=120)),
                ("signed_up", models.DateField()),
            ],
            options={"db_table": "customers"},
        ),
        migrations.CreateModel(
            name="ApiCredential",
            fields=[
                ("id", models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("service", models.CharField(max_length=60)),
                ("secret_value", models.CharField(max_length=120)),
            ],
            options={"db_table": "api_credentials"},
        ),
    ]
