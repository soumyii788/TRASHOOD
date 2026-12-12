from decimal import Decimal
from rest_framework import status
from rest_framework.test import APITestCase
from apps.accounts.models import User, UserRole
from apps.wallet.models import Transaction


class WalletAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            phone_number='9876543240',
            role=UserRole.CUSTOMER,
            is_verified=True,
        )
        # Create successful credit transaction: 500.00
        Transaction.objects.create(
            user=self.user,
            amount=Decimal('500.00'),
            txn_type=Transaction.TxnType.CREDIT,
            status=Transaction.TxnStatus.SUCCESS,
            reference='ref_1',
        )
        # Create successful debit transaction: 100.00
        Transaction.objects.create(
            user=self.user,
            amount=Decimal('100.00'),
            txn_type=Transaction.TxnType.DEBIT,
            status=Transaction.TxnStatus.SUCCESS,
            reference='ref_2',
        )
        # Create pending credit transaction: 50.00
        Transaction.objects.create(
            user=self.user,
            amount=Decimal('50.00'),
            txn_type=Transaction.TxnType.CREDIT,
            status=Transaction.TxnStatus.PENDING,
            reference='ref_3',
        )

    def test_wallet_balance_calculation(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.get('/api/v1/wallet/balance/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        # Net balance = 500 - 100 = 400
        self.assertEqual(Decimal(str(res.data['balance'])), Decimal('400.00'))
        self.assertEqual(Decimal(str(res.data['pending'])), Decimal('50.00'))
        self.assertEqual(Decimal(str(res.data['lifetime_credits'])), Decimal('500.00'))

    def test_wallet_transactions_list_and_filter(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.get('/api/v1/wallet/transactions/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('results', res.data)
        self.assertEqual(res.data['count'], 3)

        # Filter by txn_type
        res_credit = self.client.get('/api/v1/wallet/transactions/?txn_type=CREDIT')
        self.assertEqual(res_credit.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_credit.data['results']), 2)

        # Filter by status
        res_pending = self.client.get('/api/v1/wallet/transactions/?status=PENDING')
        self.assertEqual(res_pending.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_pending.data['results']), 1)

    def test_wallet_withdrawal_validation(self):
        self.client.force_authenticate(user=self.user)

        # Zero amount
        res_zero = self.client.post('/api/v1/wallet/withdraw/', {'amount': '0.00'})
        self.assertEqual(res_zero.status_code, status.HTTP_400_BAD_REQUEST)

        # Negative amount
        res_neg = self.client.post('/api/v1/wallet/withdraw/', {'amount': '-50.00'})
        self.assertEqual(res_neg.status_code, status.HTTP_400_BAD_REQUEST)

        # Insufficient balance (available balance is 400.00)
        res_exceed = self.client.post('/api/v1/wallet/withdraw/', {'amount': '450.00'})
        self.assertEqual(res_exceed.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('amount', res_exceed.data)

        # Successful withdrawal
        res_ok = self.client.post('/api/v1/wallet/withdraw/', {'amount': '150.00'})
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(str(res_ok.data['amount'])), Decimal('150.00'))
        self.assertEqual(res_ok.data['status'], 'PENDING')
