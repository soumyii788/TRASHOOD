from decimal import Decimal
from django.db import transaction
from django.db.models import Sum, Q
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Transaction
from .serializers import TransactionSerializer, WithdrawSerializer


class WalletBalanceView(APIView):
    """GET /api/v1/wallet/balance/ – Total net balance plus pending."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        totals = Transaction.objects.filter(user=user).aggregate(
            credits=Sum(
                'amount',
                filter=Q(txn_type=Transaction.TxnType.CREDIT, status=Transaction.TxnStatus.SUCCESS),
            ),
            debits=Sum(
                'amount',
                filter=Q(txn_type=Transaction.TxnType.DEBIT, status=Transaction.TxnStatus.SUCCESS),
            ),
            pending=Sum(
                'amount',
                filter=Q(status=Transaction.TxnStatus.PENDING),
            ),
        )
        credits = totals['credits'] or Decimal('0.00')
        debits = totals['debits'] or Decimal('0.00')
        pending = totals['pending'] or Decimal('0.00')

        return Response({
            'balance': credits - debits,
            'pending': pending,
            'lifetime_credits': credits,
            'currency': 'INR',
        })


class TransactionListView(generics.ListAPIView):
    """GET /api/v1/wallet/transactions/ – Payouts and charges ledger."""
    serializer_class = TransactionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Transaction.objects.filter(user=self.request.user).select_related('pickup')
        txn_type = self.request.query_params.get('txn_type')
        txn_status = self.request.query_params.get('status')
        if txn_type and txn_type.upper() in Transaction.TxnType.values:
            qs = qs.filter(txn_type=txn_type.upper())
        if txn_status and txn_status.upper() in Transaction.TxnStatus.values:
            qs = qs.filter(status=txn_status.upper())
        return qs


class WalletWithdrawView(APIView):
    """POST /api/v1/wallet/withdraw/ – Request a debit of available balance."""
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        serializer = WithdrawSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        amount = serializer.validated_data['amount']

        totals = Transaction.objects.filter(user=request.user).aggregate(
            credits=Sum(
                'amount',
                filter=Q(txn_type=Transaction.TxnType.CREDIT, status=Transaction.TxnStatus.SUCCESS),
            ),
            debits=Sum(
                'amount',
                filter=Q(txn_type=Transaction.TxnType.DEBIT, status=Transaction.TxnStatus.SUCCESS),
            ),
        )
        credits = totals['credits'] or Decimal('0.00')
        debits = totals['debits'] or Decimal('0.00')
        balance = credits - debits

        if amount > balance:
            raise ValidationError({'amount': 'Insufficient wallet balance.'})

        txn = Transaction.objects.create(
            user=request.user,
            amount=amount,
            txn_type=Transaction.TxnType.DEBIT,
            status=Transaction.TxnStatus.PENDING,
            reference='withdrawal_request',
        )
        return Response(TransactionSerializer(txn).data, status=status.HTTP_201_CREATED)
