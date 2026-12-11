import { defineStore } from 'pinia';
import Decimal from 'decimal.js';
import { mockUser, mockAccount, mockLoan, mockTransactions, customers, pendingApprovals } from '../utils/mockData';

export const MINIMUM_BALANCE = 500;
export const ANNUAL_INTEREST_RATE = 0.04;
export const MERCHANT_CASHBACK_RATE = 0.02;

export const useAccountStore = defineStore('account', {
  state: () => ({
    user: { ...mockUser },
    account: { ...mockAccount },
    loan: { ...mockLoan },
    transactions: [...mockTransactions],
    customers: customers.map((c) => ({ ...c, kycStatus: c.id === 3 ? 'Pending' : 'Verified' })),
    pendingApprovals: [...pendingApprovals],
    kycSubmissions: [
      {
        id: 201,
        applicantName: 'Juan Dela Cruz',
        email: 'juan@bank.local',
        idType: "Driver's License",
        idNumber: 'N02-21-004812',
        ageVerified: true,
        status: 'Pending',
        submittedAt: '2026-12-10T09:15:00Z',
      },
      {
        id: 202,
        applicantName: 'Clara Mendoza',
        email: 'clara@bank.local',
        idType: 'National ID',
        idNumber: 'PSN-7741-9920-1184',
        ageVerified: true,
        status: 'Pending',
        submittedAt: '2026-12-10T11:40:00Z',
      },
    ],
    auditLogs: [
      { id: 1, action: 'AUTH_LOGIN', user: 'liam@bank.local', detail: 'Web portal sign-in', ip: '192.168.1.45', status: 'Success', timestamp: '2026-12-10T14:00:00Z' },
      { id: 2, action: 'TRANSFER_OUT', user: 'liam@bank.local', detail: '₱1,500.00 to Juan Dela Cruz', ip: '192.168.1.45', status: 'Success', timestamp: '2026-12-10T14:12:00Z' },
      { id: 3, action: 'AUTH_LOGIN', user: 'unknown', detail: 'Invalid credentials', ip: '45.22.19.11', status: 'Failed', timestamp: '2026-12-10T15:05:00Z' },
    ],
    kyc: {
      idType: null,
      idNumber: null,
      policyAccepted: false,
      acceptedAt: null,
    },
    cards: [
      {
        id: 1,
        type: 'Virtual',
        label: 'Primary Virtual Card',
        cardNumber: '4532891044178024',
        expiry: '12/28',
        cvv: '418',
        status: 'Active',
        dailyOnlineLimit: 50000,
        dailyAtmLimit: 20000,
        spentToday: {
          online: 15000,
          atm: 0,
        },
      },
    ],
    apiConnected: false,
    apiSyncing: false,
    lastSyncedAt: null,
  }),

  actions: {
    syncApi(path, options = {}) {
      const fetcher = globalThis.$fetch;
      if (typeof fetcher !== 'function') return Promise.resolve(null);
      this.apiSyncing = true;
      return fetcher(path, options)
        .then((res) => {
          this.apiConnected = true;
          this.lastSyncedAt = new Date().toISOString();
          return res;
        })
        .catch(() => null)
        .finally(() => {
          this.apiSyncing = false;
        });
    },

    async hydrateFromApi() {
      const fetcher = globalThis.$fetch;
      if (typeof fetcher !== 'function') return { ok: false, error: '$fetch unavailable' };
      this.apiSyncing = true;
      try {
        const [acctRes, txRes, cardsRes, adminRes] = await Promise.all([
          fetcher('/api/account'),
          fetcher('/api/transactions'),
          fetcher('/api/cards'),
          fetcher('/api/admin'),
        ]);
        if (acctRes?.ok) {
          if (acctRes.user) this.user = acctRes.user;
          if (acctRes.account) this.account = acctRes.account;
          if (acctRes.loan) this.loan = acctRes.loan;
          if (acctRes.kyc) this.kyc = acctRes.kyc;
        }
        if (txRes?.ok && Array.isArray(txRes.transactions)) {
          this.transactions = txRes.transactions;
        }
        if (cardsRes?.ok && Array.isArray(cardsRes.cards)) {
          this.cards = cardsRes.cards;
        }
        if (adminRes?.ok) {
          if (Array.isArray(adminRes.customers)) this.customers = adminRes.customers;
          if (Array.isArray(adminRes.pendingApprovals)) this.pendingApprovals = adminRes.pendingApprovals;
          if (Array.isArray(adminRes.kycSubmissions)) this.kycSubmissions = adminRes.kycSubmissions;
          if (Array.isArray(adminRes.auditLogs)) this.auditLogs = adminRes.auditLogs;
        }
        this.apiConnected = true;
        this.lastSyncedAt = new Date().toISOString();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err?.message || 'Failed to sync with API' };
      } finally {
        this.apiSyncing = false;
      }
    },

    syncPrimaryCustomerBalance() {
      const primary = this.customers.find((c) => c.accountNumber === this.account?.account_number);
      if (primary && this.account) {
        primary.balance = this.account.balance;
      }
    },

    login(payload = {}) {
      if (!this.user) this.user = { ...mockUser };
      if (!this.account) this.account = { ...mockAccount };
      if (payload.email?.trim()) {
        this.user.email = payload.email.trim();
      }
      this.syncApi('/api/auth/login', {
        method: 'POST',
        body: { email: this.user.email },
      });
    },

    logout() {
      this.user = null;
      this.account = null;
    },

    registerAccount({ fullName, phone, email, dob, idType, idNumber, policyAccepted }) {
      const parts = (fullName || '').trim().split(/\s+/);
      const firstName = parts[0] || mockUser.first_name;
      const lastName = parts.slice(1).join(' ') || mockUser.last_name;

      this.user = {
        ...mockUser,
        first_name: firstName,
        last_name: lastName,
        email: email?.trim() || mockUser.email,
        phone_number: phone?.trim() || mockUser.phone_number,
        dob: dob || null,
      };
      this.account = {
        ...this.account,
        status: 'active',
      };
      this.kyc = {
        idType,
        idNumber: idNumber?.trim() || null,
        policyAccepted: Boolean(policyAccepted),
        acceptedAt: policyAccepted ? new Date().toISOString() : null,
      };

      const full = `${firstName} ${lastName}`.trim();
      this.kycSubmissions.unshift({
        id: Date.now(),
        applicantName: full,
        email: this.user.email,
        idType: idType || 'National ID',
        idNumber: idNumber?.trim() || 'N/A',
        ageVerified: true,
        status: 'Pending',
        submittedAt: new Date().toISOString(),
      });
      this.logAudit('KYC_SUBMITTED', this.user.email, `${idType} (${idNumber?.trim()})`, 'Success');

      this.syncApi('/api/auth/register', {
        method: 'POST',
        body: { fullName, phone, email, dob, idType, idNumber, policyAccepted },
      });
    },

    logAudit(action, user, detail, status = 'Success') {
      this.auditLogs.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        action,
        user: user || this.user?.email || 'system',
        detail,
        ip: '127.0.0.1',
        status,
        timestamp: new Date().toISOString(),
      });
    },

    transferFunds({ amount, description, destination }) {
      const currentBalance = new Decimal(this.account.balance);
      const transferAmount = new Decimal(amount);

      if (!transferAmount.isFinite() || transferAmount.lte(0)) {
        return { ok: false, error: 'Transfer amount must be greater than 0.' };
      }
      if (transferAmount.gt(currentBalance)) {
        return { ok: false, error: 'Insufficient funds for this transfer.' };
      }

      const balanceAfterTransfer = currentBalance.minus(transferAmount);
      if (balanceAfterTransfer.lt(MINIMUM_BALANCE)) {
        const maxAllowed = Decimal.max(0, currentBalance.minus(MINIMUM_BALANCE)).toFixed(2);
        return {
          ok: false,
          error: `Transaction blocked: Minimum maintaining balance of ₱${MINIMUM_BALANCE.toFixed(2)} is required. You can transfer up to ₱${maxAllowed}.`,
        };
      }

      this.account.balance = balanceAfterTransfer.toFixed(2);
      this.syncPrimaryCustomerBalance();

      const txId = Date.now();
      this.transactions.unshift({
        id: txId,
        source_account_id: this.account.id,
        destination_account_id: destination,
        amount: `-${transferAmount.toFixed(2)}`,
        type: 'transfer',
        status: 'completed',
        description,
        created_at: new Date().toISOString(),
      });

      this.logAudit('TRANSFER_OUT', this.user?.email, `₱${transferAmount.toFixed(2)} to ${destination}`, 'Success');
      this.syncApi('/api/transactions', {
        method: 'POST',
        body: { action: 'transfer', id: txId, amount: transferAmount.toFixed(2), description, destination },
      });
      return { ok: true };
    },

    creditDailyInterest() {
      const currentBalance = new Decimal(this.account.balance);
      if (currentBalance.lt(MINIMUM_BALANCE)) {
        return {
          ok: false,
          error: `Account balance must be at least ₱${MINIMUM_BALANCE.toFixed(2)} to earn daily interest.`,
        };
      }

      const dailyInterest = currentBalance
        .times(ANNUAL_INTEREST_RATE)
        .div(365)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

      if (dailyInterest.lte(0)) {
        return { ok: false, error: 'Calculated daily interest is too small to credit.' };
      }

      this.account.balance = currentBalance.plus(dailyInterest).toFixed(2);
      this.syncPrimaryCustomerBalance();

      const txId = Date.now();
      this.transactions.unshift({
        id: txId,
        source_account_id: null,
        destination_account_id: this.account.id,
        amount: dailyInterest.toFixed(2),
        type: 'interest',
        status: 'completed',
        description: 'Daily Interest Credit',
        created_at: new Date().toISOString(),
      });

      this.logAudit('INTEREST_CREDITED', this.user?.email, `+₱${dailyInterest.toFixed(2)} (${(ANNUAL_INTEREST_RATE * 100).toFixed(1)}% p.a.)`, 'Success');
      this.syncApi('/api/transactions', {
        method: 'POST',
        body: { action: 'daily_interest', id: txId },
      });
      return { ok: true, interest: dailyInterest.toFixed(2) };
    },

    payViaQr({ recipient, recipientAccount = '', amount, qrType, reqId = '' }) {
      const payAmount = new Decimal(amount);
      if (!payAmount.isFinite() || payAmount.lte(0)) {
        return { ok: false, error: 'Payment amount must be greater than 0.' };
      }

      const currentBalance = new Decimal(this.account.balance);
      if (payAmount.gt(currentBalance)) {
        return { ok: false, error: 'Insufficient funds for this QR payment.' };
      }

      const balanceAfterPayment = currentBalance.minus(payAmount);
      if (balanceAfterPayment.lt(MINIMUM_BALANCE)) {
        const maxAllowed = Decimal.max(0, currentBalance.minus(MINIMUM_BALANCE)).toFixed(2);
        return {
          ok: false,
          error: `Transaction blocked: Minimum maintaining balance of ₱${MINIMUM_BALANCE.toFixed(2)} is required. You can spend up to ₱${maxAllowed}.`,
        };
      }

      const now = Date.now();
      let updatedBalance = balanceAfterPayment;

      this.transactions.unshift({
        id: now,
        source_account_id: this.account.id,
        destination_account_id: recipientAccount || recipient,
        amount: `-${payAmount.toFixed(2)}`,
        type: 'qr_payment',
        status: 'completed',
        description: qrType === 'merchant'
          ? `Merchant QR Payment to ${recipient}`
          : `Personal QR Payment to ${recipient}`,
        created_at: new Date(now).toISOString(),
      });

      let cashbackAmount = new Decimal(0);
      if (qrType === 'merchant') {
        cashbackAmount = payAmount
          .times(MERCHANT_CASHBACK_RATE)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

        if (cashbackAmount.gt(0)) {
          updatedBalance = updatedBalance.plus(cashbackAmount);
          this.transactions.unshift({
            id: now + 1,
            source_account_id: null,
            destination_account_id: this.account.id,
            amount: cashbackAmount.toFixed(2),
            type: 'cashback',
            status: 'completed',
            description: 'Merchant QR Cashback (2%)',
            created_at: new Date(now + 1).toISOString(),
          });
        }
      }

      this.account.balance = updatedBalance.toFixed(2);
      this.syncPrimaryCustomerBalance();

      const senderName = `${this.user?.first_name || 'SecureBank'} ${this.user?.last_name || 'User'}`.trim();
      this.logAudit('QR_PAYMENT', this.user?.email, `₱${payAmount.toFixed(2)} (${qrType}) to ${recipient}`, 'Success');
      this.syncApi('/api/transactions', {
        method: 'POST',
        body: {
          action: 'qr_payment',
          recipient,
          recipientAccount,
          senderName,
          amount: payAmount.toFixed(2),
          qrType,
          reqId,
        },
      });

      return { ok: true, cashback: cashbackAmount.toFixed(2) };
    },

    receiveQrPayment({ amount, senderName = 'SecureBank User', reqId = '' }) {
      const incoming = new Decimal(amount || 0);
      if (!incoming.isFinite() || incoming.lte(0)) return { ok: false };

      // Guard against duplicate credit for the same QR session
      if (reqId && this.transactions.some((tx) => tx.qr_req_id === reqId)) {
        return { ok: true, duplicate: true };
      }

      const currentBalance = new Decimal(this.account.balance);
      this.account.balance = currentBalance.plus(incoming).toFixed(2);
      this.syncPrimaryCustomerBalance();

      this.transactions.unshift({
        id: Date.now(),
        qr_req_id: reqId || undefined,
        source_account_id: senderName,
        destination_account_id: this.account.id,
        amount: incoming.toFixed(2),
        type: 'qr_receive',
        status: 'completed',
        description: `QR Payment Received from ${senderName}`,
        created_at: new Date().toISOString(),
      });

      this.logAudit('QR_RECEIVED', this.user?.email, `+₱${incoming.toFixed(2)} from ${senderName}`, 'Success');
      return { ok: true };
    },

    depositFunds(amount, method = 'Mobile Cash-In') {
      const depositAmount = new Decimal(amount);
      if (!depositAmount.isFinite() || depositAmount.lte(0)) return;

      const currentBalance = new Decimal(this.account.balance);
      this.account.balance = currentBalance.plus(depositAmount).toFixed(2);
      this.syncPrimaryCustomerBalance();

      const txId = Date.now();
      this.transactions.unshift({
        id: txId,
        source_account_id: null,
        destination_account_id: this.account.id,
        amount: depositAmount.toFixed(2),
        type: 'deposit',
        status: 'completed',
        description: `Deposit via ${method}`,
        created_at: new Date().toISOString(),
      });

      this.logAudit('DEPOSIT_IN', this.user?.email, `+₱${depositAmount.toFixed(2)} via ${method}`, 'Success');
      this.syncApi('/api/transactions', {
        method: 'POST',
        body: { action: 'deposit', id: txId, amount: depositAmount.toFixed(2), method },
      });
    },

    toggleCustomerStatus(id) {
      const customer = this.customers.find((c) => c.id === id);
      if (!customer) return;
      customer.status = customer.status === 'Active' ? 'Frozen' : 'Active';

      if (this.account && customer.accountNumber === this.account.account_number) {
        this.account.status = customer.status.toLowerCase();
      }

      this.logAudit(
        customer.status === 'Frozen' ? 'ACCOUNT_FROZEN' : 'ACCOUNT_UNFROZEN',
        customer.name,
        `${customer.accountNumber} marked ${customer.status}`,
        'Success'
      );

      this.syncApi('/api/admin/action', {
        method: 'POST',
        body: { action: 'toggle_customer_status', id },
      });
    },

    resolveApproval(id, decision) {
      if (decision !== 'approve' && decision !== 'reject') return;
      const target = this.pendingApprovals.find((a) => a.id === id);
      this.pendingApprovals = this.pendingApprovals.filter((a) => a.id !== id);
      if (target) {
        this.logAudit(
          decision === 'approve' ? 'APPROVAL_APPROVED' : 'APPROVAL_REJECTED',
          target.customerName,
          `${target.type} (₱${Number(target.amount).toLocaleString('en-PH')})`,
          decision === 'approve' ? 'Success' : 'Failed'
        );
      }

      this.syncApi('/api/admin/action', {
        method: 'POST',
        body: { action: 'resolve_approval', id, decision },
      });
    },

    resolveKyc(id, decision) {
      if (decision !== 'approve' && decision !== 'reject') return;
      const entry = this.kycSubmissions.find((k) => k.id === id);
      if (!entry) return;
      entry.status = decision === 'approve' ? 'Verified' : 'Rejected';

      const matchingCustomer = this.customers.find((c) => c.name === entry.applicantName);
      if (matchingCustomer) {
        matchingCustomer.kycStatus = entry.status;
        if (decision === 'approve' && matchingCustomer.status === 'Frozen') {
          matchingCustomer.status = 'Active';
        }
      }

      this.logAudit(
        decision === 'approve' ? 'KYC_APPROVED' : 'KYC_REJECTED',
        entry.email || entry.applicantName,
        `${entry.idType} • ${entry.idNumber}`,
        decision === 'approve' ? 'Success' : 'Failed'
      );

      this.syncApi('/api/admin/action', {
        method: 'POST',
        body: { action: 'resolve_kyc', id, decision },
      });
    },

    toggleCardFreeze(cardId) {
      const card = this.cards.find((c) => c.id === cardId);
      if (!card || card.status === 'Pending Activation') return { ok: false, error: 'Card must be activated first.' };
      card.status = card.status === 'Frozen' ? 'Active' : 'Frozen';
      this.logAudit(card.status === 'Frozen' ? 'CARD_FROZEN' : 'CARD_UNFROZEN', this.user?.email, card.label, 'Success');
      this.syncApi(`/api/cards/${card.id}`, {
        method: 'PATCH',
        body: { action: 'toggle_freeze' },
      });
      return { ok: true, status: card.status };
    },

    requestCard({ type, label, dailyOnlineLimit, dailyAtmLimit }) {
      const randomDigits = (len) =>
        Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('');
      const cardType = type === 'Physical' ? 'Physical' : 'Virtual';
      const newCard = {
        id: Date.now(),
        type: cardType,
        label: label?.trim() || `${cardType} Debit Card`,
        cardNumber: `4532${randomDigits(12)}`,
        expiry: '08/30',
        cvv: randomDigits(3),
        status: cardType === 'Physical' ? 'Pending Activation' : 'Active',
        dailyOnlineLimit: Number(dailyOnlineLimit) || 50000,
        dailyAtmLimit: Number(dailyAtmLimit) || 20000,
        spentToday: {
          online: 0,
          atm: 0,
        },
      };
      this.cards.push(newCard);
      this.logAudit('CARD_ISSUED', this.user?.email, `${newCard.type} • ${newCard.label}`, 'Success');
      this.syncApi('/api/cards', {
        method: 'POST',
        body: newCard,
      });
      return newCard;
    },

    activateCard({ cardId, verificationCode }) {
      const card = this.cards.find((c) => c.id === cardId);
      if (!card) return { ok: false, error: 'Card not found.' };
      if (card.status !== 'Pending Activation') {
        return { ok: false, error: 'Card is already activated.' };
      }
      const code = (verificationCode || '').trim();
      if (!/^\d{4}$/.test(code)) {
        return { ok: false, error: 'Enter the 4-digit PIN or last 4 digits of your card.' };
      }
      card.status = 'Active';
      this.logAudit('CARD_ACTIVATED', this.user?.email, `${card.label} (••${card.cardNumber.slice(-4)})`, 'Success');
      this.syncApi(`/api/cards/${card.id}`, {
        method: 'PATCH',
        body: { action: 'activate', verificationCode: code },
      });
      return { ok: true };
    },

    updateCardLimits({ cardId, dailyOnlineLimit, dailyAtmLimit }) {
      const card = this.cards.find((c) => c.id === cardId);
      if (!card) return { ok: false, error: 'Card not found.' };
      card.dailyOnlineLimit = Math.max(1000, Number(dailyOnlineLimit) || card.dailyOnlineLimit);
      card.dailyAtmLimit = Math.max(1000, Number(dailyAtmLimit) || card.dailyAtmLimit);
      this.logAudit('CARD_LIMITS_UPDATED', this.user?.email, `${card.label}: Online ₱${card.dailyOnlineLimit}, ATM ₱${card.dailyAtmLimit}`, 'Success');
      this.syncApi(`/api/cards/${card.id}`, {
        method: 'PATCH',
        body: {
          action: 'update_limits',
          dailyOnlineLimit: card.dailyOnlineLimit,
          dailyAtmLimit: card.dailyAtmLimit,
        },
      });
      return { ok: true };
    },

    payWithCard({ cardId, amount, merchant = 'Online Merchant' }) {
      const card = this.cards.find((c) => c.id === cardId) || this.cards[0];
      if (!card) return { ok: false, error: 'No debit card available.' };
      if (card.status === 'Frozen') {
        return { ok: false, error: `Card payment blocked: ${card.label} is currently frozen.` };
      }
      if (card.status !== 'Active') {
        return { ok: false, error: `Card payment blocked: ${card.label} is pending activation.` };
      }

      const payAmount = new Decimal(amount);
      if (!payAmount.isFinite() || payAmount.lte(0)) {
        return { ok: false, error: 'Payment amount must be greater than 0.' };
      }

      const currentBalance = new Decimal(this.account.balance);
      const balanceAfter = currentBalance.minus(payAmount);
      if (balanceAfter.lt(MINIMUM_BALANCE)) {
        return {
          ok: false,
          error: `Transaction blocked: Minimum maintaining balance of ₱${MINIMUM_BALANCE.toFixed(2)} is required.`,
        };
      }

      if (card.spentToday.online + payAmount.toNumber() > card.dailyOnlineLimit) {
        return { ok: false, error: 'Payment exceeds your daily online purchase limit.' };
      }

      this.account.balance = balanceAfter.toFixed(2);
      this.syncPrimaryCustomerBalance();
      card.spentToday.online += payAmount.toNumber();

      this.transactions.unshift({
        id: Date.now(),
        source_account_id: this.account.id,
        destination_account_id: merchant,
        amount: `-${payAmount.toFixed(2)}`,
        type: 'card_payment',
        status: 'completed',
        description: `Card Payment (${card.label}) - ${merchant}`,
        created_at: new Date().toISOString(),
      });

      this.logAudit('CARD_PAYMENT', this.user?.email, `₱${payAmount.toFixed(2)} at ${merchant}`, 'Success');
      this.syncApi(`/api/cards/${card.id}`, {
        method: 'PATCH',
        body: { action: 'pay', amount: payAmount.toFixed(2), merchant },
      });
      return { ok: true };
    },

    withdrawFunds({ amount, channel = 'SecureBank ATM' }) {
      const withdrawAmount = new Decimal(amount);
      if (!withdrawAmount.isFinite() || withdrawAmount.lte(0)) {
        return { ok: false, error: 'Withdrawal amount must be greater than 0.' };
      }

      const currentBalance = new Decimal(this.account.balance);
      if (withdrawAmount.gt(currentBalance)) {
        return { ok: false, error: 'Insufficient funds for this withdrawal.' };
      }

      const balanceAfter = currentBalance.minus(withdrawAmount);
      if (balanceAfter.lt(MINIMUM_BALANCE)) {
        const maxAllowed = Decimal.max(0, currentBalance.minus(MINIMUM_BALANCE)).toFixed(2);
        return {
          ok: false,
          error: `Transaction blocked: Minimum maintaining balance of ₱${MINIMUM_BALANCE.toFixed(2)} is required. You can withdraw up to ₱${maxAllowed}.`,
        };
      }

      this.account.balance = balanceAfter.toFixed(2);
      this.syncPrimaryCustomerBalance();

      const txId = Date.now();
      this.transactions.unshift({
        id: txId,
        source_account_id: this.account.id,
        destination_account_id: channel,
        amount: `-${withdrawAmount.toFixed(2)}`,
        type: 'withdrawal',
        status: 'completed',
        description: `Cash Withdrawal (${channel})`,
        created_at: new Date().toISOString(),
      });

      this.logAudit('CASH_WITHDRAWAL', this.user?.email, `₱${withdrawAmount.toFixed(2)} via ${channel}`, 'Success');
      this.syncApi('/api/transactions', {
        method: 'POST',
        body: { action: 'withdraw', id: txId, amount: withdrawAmount.toFixed(2), channel },
      });
      return { ok: true };
    },

    payBill({ biller, accountNumber, amount }) {
      if (!biller || !accountNumber?.trim()) {
        return { ok: false, error: 'Please select a biller and enter your subscriber account number.' };
      }

      const billAmount = new Decimal(amount);
      if (!billAmount.isFinite() || billAmount.lte(0)) {
        return { ok: false, error: 'Bill payment amount must be greater than 0.' };
      }

      const currentBalance = new Decimal(this.account.balance);
      if (billAmount.gt(currentBalance)) {
        return { ok: false, error: 'Insufficient funds to pay this bill.' };
      }

      const balanceAfter = currentBalance.minus(billAmount);
      if (balanceAfter.lt(MINIMUM_BALANCE)) {
        const maxAllowed = Decimal.max(0, currentBalance.minus(MINIMUM_BALANCE)).toFixed(2);
        return {
          ok: false,
          error: `Transaction blocked: Minimum maintaining balance of ₱${MINIMUM_BALANCE.toFixed(2)} is required. You can pay up to ₱${maxAllowed}.`,
        };
      }

      this.account.balance = balanceAfter.toFixed(2);
      this.syncPrimaryCustomerBalance();

      const txId = Date.now();
      this.transactions.unshift({
        id: txId,
        source_account_id: this.account.id,
        destination_account_id: accountNumber.trim(),
        amount: `-${billAmount.toFixed(2)}`,
        type: 'bills_payment',
        status: 'completed',
        description: `Bills Payment - ${biller} (${accountNumber.trim()})`,
        created_at: new Date().toISOString(),
      });

      this.logAudit('BILLS_PAYMENT', this.user?.email, `₱${billAmount.toFixed(2)} to ${biller}`, 'Success');
      this.syncApi('/api/transactions', {
        method: 'POST',
        body: { action: 'pay_bill', id: txId, biller, accountNumber: accountNumber.trim(), amount: billAmount.toFixed(2) },
      });
      return { ok: true };
    },

    buyLoad({ network, mobileNumber, promoName, amount }) {
      if (!network || !mobileNumber?.trim()) {
        return { ok: false, error: 'Please select a mobile network and enter a valid recipient number.' };
      }

      const loadAmount = new Decimal(amount);
      if (!loadAmount.isFinite() || loadAmount.lte(0)) {
        return { ok: false, error: 'Load amount must be greater than 0.' };
      }

      const currentBalance = new Decimal(this.account.balance);
      if (loadAmount.gt(currentBalance)) {
        return { ok: false, error: 'Insufficient funds for this load purchase.' };
      }

      const balanceAfter = currentBalance.minus(loadAmount);
      if (balanceAfter.lt(MINIMUM_BALANCE)) {
        const maxAllowed = Decimal.max(0, currentBalance.minus(MINIMUM_BALANCE)).toFixed(2);
        return {
          ok: false,
          error: `Transaction blocked: Minimum maintaining balance of ₱${MINIMUM_BALANCE.toFixed(2)} is required. Maximum load amount is ₱${maxAllowed}.`,
        };
      }

      this.account.balance = balanceAfter.toFixed(2);
      this.syncPrimaryCustomerBalance();

      const label = promoName ? `${network} ${promoName}` : `${network} Regular Load`;
      const txId = Date.now();
      this.transactions.unshift({
        id: txId,
        source_account_id: this.account.id,
        destination_account_id: mobileNumber.trim(),
        amount: `-${loadAmount.toFixed(2)}`,
        type: 'mobile_load',
        status: 'completed',
        description: `Mobile Load Purchase - ${label} (${mobileNumber.trim()})`,
        created_at: new Date().toISOString(),
      });

      this.logAudit('MOBILE_LOAD', this.user?.email, `₱${loadAmount.toFixed(2)} (${label})`, 'Success');
      this.syncApi('/api/transactions', {
        method: 'POST',
        body: {
          action: 'buy_load',
          id: txId,
          network,
          mobileNumber: mobileNumber.trim(),
          promoName,
          amount: loadAmount.toFixed(2),
        },
      });
      return { ok: true };
    },
  },
});
