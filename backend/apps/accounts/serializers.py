"""
Serializers for accounts app – OTP flow and collector profile.
"""
import re
from decimal import Decimal
from rest_framework import serializers
from .models import User, CollectorProfile

PHONE_REGEX = re.compile(r'^\+?[1-9]\d{9,14}$')
OTP_REGEX = re.compile(r'^\d{6}$')


def validate_phone(value):
    cleaned = str(value).strip()
    if not PHONE_REGEX.match(cleaned):
        raise serializers.ValidationError('Enter a valid phone number (10-15 digits, optional leading +).')
    return cleaned


def validate_otp(value):
    cleaned = str(value).strip()
    if not OTP_REGEX.match(cleaned):
        raise serializers.ValidationError('OTP must be exactly 6 digits.')
    return cleaned


class CaseInsensitiveChoiceField(serializers.ChoiceField):
    def to_internal_value(self, data):
        if isinstance(data, str):
            data = data.upper()
        return super().to_internal_value(data)


class SendOTPSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=16, validators=[validate_phone])
    role = CaseInsensitiveChoiceField(choices=['CUSTOMER', 'COLLECTOR'], default='CUSTOMER')


class VerifyOTPSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=16, validators=[validate_phone])
    otp_code = serializers.CharField(max_length=6, validators=[validate_otp])


class SocialLoginSerializer(serializers.Serializer):
    """Payload from the frontend after Google/Apple SDK yields an ID token."""
    provider = serializers.ChoiceField(choices=['google', 'apple'])
    id_token = serializers.CharField()
    # Apple shares the user's name only on the very first authorization.
    first_name = serializers.CharField(max_length=50, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=50, required=False, allow_blank=True)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'phone_number', 'email', 'social_provider', 'role', 'is_verified', 'created_at']
        read_only_fields = ['id', 'is_verified', 'created_at']


class CollectorProfileSerializer(serializers.ModelSerializer):
    phone_number = serializers.CharField(source='user.phone_number', read_only=True)

    class Meta:
        model = CollectorProfile
        fields = [
            'id', 'phone_number', 'vehicle_type', 'kyc_status', 'is_available',
            'current_lat', 'current_long', 'last_location_at',
        ]
        read_only_fields = ['id', 'kyc_status', 'current_lat', 'current_long', 'last_location_at']


class CollectorLocationSerializer(serializers.Serializer):
    lat = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=Decimal('-90.0'), max_value=Decimal('90.0'))
    long = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=Decimal('-180.0'), max_value=Decimal('180.0'))


class AvailabilitySerializer(serializers.Serializer):
    is_available = serializers.BooleanField()
