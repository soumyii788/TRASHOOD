import re
from decimal import Decimal
from rest_framework import serializers
from .models import CustomerProfile, Address

ZIP_REGEX = re.compile(r'^[0-9A-Za-z -]{3,10}$')


class AddressSerializer(serializers.ModelSerializer):
    lat = serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        min_value=Decimal('-90.0'),
        max_value=Decimal('90.0'),
    )
    long = serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        min_value=Decimal('-180.0'),
        max_value=Decimal('180.0'),
    )

    class Meta:
        model = Address
        fields = ['id', 'label', 'address_line1', 'city', 'state', 'zip_code', 'lat', 'long', 'is_default']
        read_only_fields = ['id']

    def validate_zip_code(self, value):
        cleaned = str(value).strip()
        if not ZIP_REGEX.match(cleaned):
            raise serializers.ValidationError('Enter a valid postal code (3-10 alphanumeric characters).')
        return cleaned

    def validate_address_line1(self, value):
        cleaned = str(value).strip()
        if not cleaned:
            raise serializers.ValidationError('Address line 1 cannot be empty.')
        return cleaned

    def validate_city(self, value):
        cleaned = str(value).strip()
        if not cleaned:
            raise serializers.ValidationError('City cannot be empty.')
        return cleaned

    def validate_state(self, value):
        cleaned = str(value).strip()
        if not cleaned:
            raise serializers.ValidationError('State cannot be empty.')
        return cleaned


class CustomerProfileSerializer(serializers.ModelSerializer):
    addresses = AddressSerializer(many=True, read_only=True)

    class Meta:
        model = CustomerProfile
        fields = ['first_name', 'last_name', 'customer_type', 'business_name', 'avatar', 'addresses']
