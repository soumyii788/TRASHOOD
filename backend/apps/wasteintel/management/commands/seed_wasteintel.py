from django.core.management.base import BaseCommand
from apps.wasteintel.services.defaults import ensure_default_material_rates


class Command(BaseCommand):
    help = 'Seed default WasteIntel AI material rates and aligned ScrapCategory records.'

    def handle(self, *args, **options):
        rates = ensure_default_material_rates()
        self.stdout.write(
            self.style.SUCCESS(f'Ensured {len(rates)} WasteIntel material rates and scrap categories.')
        )
