import Decimal from 'decimal.js';
import {
  customers as seedCustomers,
  mockAccount,
  mockLoan,
  mockTransactions,
  mockUser,
  pendingApprovals as seedApprovals,
} from '~/utils/mockData.js';

export const MINIMUM_BALANCE = 500;
export const ANNUAL_INTEREST_RATE = 0.04;
export const MERCHANT_CASHBACK_RATE = 0.02;

const clone = (obj) => JSON.parse(JSON.stringify(obj));

const createInitialDb = () => ({
  user: clone(mockUser),
  account: clone(mockAccount),
  loan: clone(mockLoan),
  kyc: {
    idType: null,
    idNumber: null,
    policyAccepted: false,
    acceptedAt: null,
  },
  transactions: clone(mockTransactions),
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
  customers: clone(seedCustomers).map((c) => ({
    ...c,
    kycStatus: c.id === 3 ? 'Pending' : 'Verified',
  })),
  pendingApprovals: clone(seedApprovals),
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
    {
      id: 1,
      action: 'AUTH_LOGIN',
      user: 'liam@bank.local',
      detail: 'Web portal sign-in',
      ip: '192.168.1.45',
      status: 'Success',
      timestamp: '2026-12-10T14:00:00Z',
    },
    {
      id: 2,
      action: 'TRANSFER_OUT',
      user: 'liam@bank.local',
      detail: '₱1,500.00 to Juan Dela Cruz',
      ip: '192.168.1.45',
      status: 'Success',
      timestamp: '2026-12-10T14:12:00Z',
    },
    {
      id: 3,
      action: 'AUTH_LOGIN',
      user: 'unknown',
      detail: 'Invalid credentials',
      ip: '45.22.19.11',
      status: 'Failed',
      timestamp: '2026-12-10T15:05:00Z',
    },
  ],
});

const db = createInitialDb();
const qrReceipts = new Map();

export const getQrReceipt = (reqId) => qrReceipts.get(reqId) || null;

const recordQrReceipt = (reqId, receipt) => {
  if (!reqId) return;
  qrReceipts.set(String(reqId), receipt);
  if (qrReceipts.size > 200) {
    const oldestKey = qrReceipts.keys().next().value;
    if (oldestKey) qrReceipts.delete(oldestKey);
  }
};

export const getBankDb = () => db;

export const resetBankDb = () => {
  Object.assign(db, createInitialDb());
  return db;
};

export const appendAudit = (action, user, detail, status = 'Success') => {
  const entry = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    action,
    user: user || db.user?.email || 'system',
    detail,
    ip: '127.0.0.1',
    status,
    timestamp: new Date().toISOString(),
  };
  db.auditLogs.unshift(entry);
  return entry;
};

const syncPrimaryCustomer = () => {
  const primary = db.customers.find((c) => c.accountNumber === db.account?.account_number);
  if (primary && db.account) {
    primary.balance = db.account.balance;
  }
};

export const loginUser = (payload = {}) => {
  if (!db.user) db.user = clone(mockUser);
  if (!db.account) db.account = clone(mockAccount);
  if (payload.email?.trim()) {
    db.user.email = payload.email.trim();
  }
  appendAudit('AUTH_LOGIN', db.user.email, 'Authenticated via REST API', 'Success');
  return { ok: true, user: db.user, account: db.account };
};

export const registerUser = ({ fullName, phone, email, dob, idType, idNumber, policyAccepted } = {}) => {
  const parts = (fullName || '').trim().split(/\s+/);
  const firstName = parts[0] || mockUser.first_name;
  const lastName = parts.slice(1).join(' ') || mockUser.last_name;

  db.user = {
    ...clone(mockUser),
    first_name: firstName,
    last_name: lastName,
    email: email?.trim() || mockUser.email,
    phone_number: phone?.trim() || mockUser.phone_number,
    dob: dob || null,
  };
  db.account = {
    ...db.account,
    status: 'active',
  };
  db.kyc = {
    idType: idType || 'National ID',
    idNumber: idNumber?.trim() || null,
    policyAccepted: Boolean(policyAccepted),
    acceptedAt: policyAccepted ? new Date().toISOString() : null,
  };

  const kycSubmission = {
    id: Date.now(),
    applicantName: `${firstName} ${lastName}`.trim(),
    email: db.user.email,
    idType: db.kyc.idType,
    idNumber: db.kyc.idNumber || 'N/A',
    ageVerified: true,
    status: 'Pending',
    submittedAt: new Date().toISOString(),
  };
  db.kycSubmissions.unshift(kycSubmission);
  appendAudit('KYC_SUBMITTED', db.user.email, `${db.kyc.idType} (${db.kyc.idNumber})`, 'Success');

  return { ok: true, user: db.user, account: db.account, kyc: db.kyc, kycSubmission };
};

const checkOutflow = (rawAmount, label = 'transaction') => {
  const amt = new Decimal(rawAmount ?? 0);
  if (!amt.isFinite() || amt.lte(0)) {
    return { ok: false, error: 'Amount must be greater than 0.' };
  }
  const current = new Decimal(db.account.balance);
  if (amt.gt(current)) {
    return { ok: false, error: `Insufficient funds for this ${label}.` };
  }
  const after = current.minus(amt);
  if (after.lt(MINIMUM_BALANCE)) {
    const maxAllowed = Decimal.max(0, current.minus(MINIMUM_BALANCE)).toFixed(2);
    return {
      ok: false,
      error: `Transaction blocked: Minimum maintaining balance of ₱${MINIMUM_BALANCE.toFixed(2)} is required. Maximum allowable amount is ₱${maxAllowed}.`,
    };
  }
  return { ok: true, amount: amt, balanceAfter: after };
};

export const executeTransaction = (payload = {}) => {
  const { action } = payload;

  if (action === 'deposit') {
    const amt = new Decimal(payload.amount ?? 0);
    if (!amt.isFinite() || amt.lte(0)) {
      return { ok: false, error: 'Deposit amount must be greater than 0.' };
    }
    const method = payload.method || 'Mobile Cash-In';
    db.account.balance = new Decimal(db.account.balance).plus(amt).toFixed(2);
    syncPrimaryCustomer();
    const tx = {
      id: payload.id || Date.now(),
      source_account_id: null,
      destination_account_id: db.account.id,
      amount: amt.toFixed(2),
      type: 'deposit',
      status: 'completed',
      description: `Deposit via ${method}`,
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    appendAudit('DEPOSIT_IN', db.user?.email, `+₱${amt.toFixed(2)} via ${method}`, 'Success');
    return { ok: true, balance: db.account.balance, transaction: tx };
  }

  if (action === 'transfer') {
    const check = checkOutflow(payload.amount, 'transfer');
    if (!check.ok) return check;
    db.account.balance = check.balanceAfter.toFixed(2);
    syncPrimaryCustomer();
    const tx = {
      id: payload.id || Date.now(),
      source_account_id: db.account.id,
      destination_account_id: payload.destination,
      amount: `-${check.amount.toFixed(2)}`,
      type: 'transfer',
      status: 'completed',
      description: payload.description || 'Fund Transfer',
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    appendAudit('TRANSFER_OUT', db.user?.email, `₱${check.amount.toFixed(2)} to ${payload.destination}`, 'Success');
    return { ok: true, balance: db.account.balance, transaction: tx };
  }

  if (action === 'daily_interest') {
    const current = new Decimal(db.account.balance);
    if (current.lt(MINIMUM_BALANCE)) {
      return {
        ok: false,
        error: `Account balance must be at least ₱${MINIMUM_BALANCE.toFixed(2)} to earn daily interest.`,
      };
    }
    const dailyInterest = current
      .times(ANNUAL_INTEREST_RATE)
      .div(365)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    if (dailyInterest.lte(0)) {
      return { ok: false, error: 'Calculated daily interest is too small to credit.' };
    }
    db.account.balance = current.plus(dailyInterest).toFixed(2);
    syncPrimaryCustomer();
    const tx = {
      id: payload.id || Date.now(),
      source_account_id: null,
      destination_account_id: db.account.id,
      amount: dailyInterest.toFixed(2),
      type: 'interest',
      status: 'completed',
      description: 'Daily Interest Credit',
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    appendAudit('INTEREST_CREDITED', db.user?.email, `+₱${dailyInterest.toFixed(2)} (${(ANNUAL_INTEREST_RATE * 100).toFixed(1)}% p.a.)`, 'Success');
    return { ok: true, balance: db.account.balance, interest: dailyInterest.toFixed(2), transaction: tx };
  }

  if (action === 'qr_payment') {
    const check = checkOutflow(payload.amount, 'QR payment');
    if (!check.ok) return check;
    const now = Date.now();
    let updatedBalance = check.balanceAfter;
    const qrType = payload.qrType === 'merchant' ? 'merchant' : 'personal';
    const recipient = payload.recipient || 'QR Recipient';

    const paymentTx = {
      id: now,
      source_account_id: db.account.id,
      destination_account_id: recipient,
      amount: `-${check.amount.toFixed(2)}`,
      type: 'qr_payment',
      status: 'completed',
      description: qrType === 'merchant'
        ? `Merchant QR Payment to ${recipient}`
        : `Personal QR Payment to ${recipient}`,
      created_at: new Date(now).toISOString(),
    };
    db.transactions.unshift(paymentTx);

    let cashbackAmount = new Decimal(0);
    let cashbackTx = null;
    if (qrType === 'merchant') {
      cashbackAmount = check.amount
        .times(MERCHANT_CASHBACK_RATE)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      if (cashbackAmount.gt(0)) {
        updatedBalance = updatedBalance.plus(cashbackAmount);
        cashbackTx = {
          id: now + 1,
          source_account_id: null,
          destination_account_id: db.account.id,
          amount: cashbackAmount.toFixed(2),
          type: 'cashback',
          status: 'completed',
          description: 'Merchant QR Cashback (2%)',
          created_at: new Date(now + 1).toISOString(),
        };
        db.transactions.unshift(cashbackTx);
      }
    }

    db.account.balance = updatedBalance.toFixed(2);
    syncPrimaryCustomer();
    appendAudit('QR_PAYMENT', db.user?.email, `₱${check.amount.toFixed(2)} (${qrType}) to ${recipient}`, 'Success');

    if (payload.reqId) {
      recordQrReceipt(payload.reqId, {
        reqId: String(payload.reqId),
        recipient,
        recipientAccount: payload.recipientAccount || '',
        senderName: payload.senderName || `${db.user?.first_name || 'SecureBank'} ${db.user?.last_name || 'User'}`.trim(),
        amount: check.amount.toFixed(2),
        qrType,
        paidAt: new Date(now).toISOString(),
      });
    }

    return {
      ok: true,
      balance: db.account.balance,
      cashback: cashbackAmount.toFixed(2),
      transaction: paymentTx,
      cashbackTransaction: cashbackTx,
    };
  }

  if (action === 'withdraw') {
    const check = checkOutflow(payload.amount, 'withdrawal');
    if (!check.ok) return check;
    const channel = payload.channel || 'SecureBank ATM';
    db.account.balance = check.balanceAfter.toFixed(2);
    syncPrimaryCustomer();
    const tx = {
      id: payload.id || Date.now(),
      source_account_id: db.account.id,
      destination_account_id: channel,
      amount: `-${check.amount.toFixed(2)}`,
      type: 'withdrawal',
      status: 'completed',
      description: `Cash Withdrawal (${channel})`,
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    appendAudit('CASH_WITHDRAWAL', db.user?.email, `₱${check.amount.toFixed(2)} via ${channel}`, 'Success');
    return { ok: true, balance: db.account.balance, transaction: tx };
  }

  if (action === 'pay_bill') {
    if (!payload.biller || !payload.accountNumber?.trim()) {
      return { ok: false, error: 'Please select a biller and enter your subscriber account number.' };
    }
    const check = checkOutflow(payload.amount, 'bill payment');
    if (!check.ok) return check;
    const acctNo = payload.accountNumber.trim();
    db.account.balance = check.balanceAfter.toFixed(2);
    syncPrimaryCustomer();
    const tx = {
      id: payload.id || Date.now(),
      source_account_id: db.account.id,
      destination_account_id: acctNo,
      amount: `-${check.amount.toFixed(2)}`,
      type: 'bills_payment',
      status: 'completed',
      description: `Bills Payment - ${payload.biller} (${acctNo})`,
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    appendAudit('BILLS_PAYMENT', db.user?.email, `₱${check.amount.toFixed(2)} to ${payload.biller}`, 'Success');
    return { ok: true, balance: db.account.balance, transaction: tx };
  }

  if (action === 'buy_load') {
    if (!payload.network || !payload.mobileNumber?.trim()) {
      return { ok: false, error: 'Please select a mobile network and enter a valid recipient number.' };
    }
    const check = checkOutflow(payload.amount, 'load purchase');
    if (!check.ok) return check;
    const phone = payload.mobileNumber.trim();
    const label = payload.promoName ? `${payload.network} ${payload.promoName}` : `${payload.network} Regular Load`;
    db.account.balance = check.balanceAfter.toFixed(2);
    syncPrimaryCustomer();
    const tx = {
      id: payload.id || Date.now(),
      source_account_id: db.account.id,
      destination_account_id: phone,
      amount: `-${check.amount.toFixed(2)}`,
      type: 'mobile_load',
      status: 'completed',
      description: `Mobile Load Purchase - ${label} (${phone})`,
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    appendAudit('MOBILE_LOAD', db.user?.email, `₱${check.amount.toFixed(2)} (${label})`, 'Success');
    return { ok: true, balance: db.account.balance, transaction: tx };
  }

  return { ok: false, error: `Unsupported transaction action: ${action}` };
};

export const createCard = (payload = {}) => {
  const randomDigits = (len) =>
    Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('');
  const cardType = payload.type === 'Physical' ? 'Physical' : 'Virtual';
  const newCard = {
    id: payload.id || Date.now(),
    type: cardType,
    label: payload.label?.trim() || `${cardType} Debit Card`,
    cardNumber: payload.cardNumber || `4532${randomDigits(12)}`,
    expiry: payload.expiry || '08/30',
    cvv: payload.cvv || randomDigits(3),
    status: cardType === 'Physical' ? 'Pending Activation' : 'Active',
    dailyOnlineLimit: Number(payload.dailyOnlineLimit) || 50000,
    dailyAtmLimit: Number(payload.dailyAtmLimit) || 20000,
    spentToday: { online: 0, atm: 0 },
  };
  db.cards.push(newCard);
  appendAudit('CARD_ISSUED', db.user?.email, `${newCard.type} • ${newCard.label}`, 'Success');
  return { ok: true, card: newCard, cards: db.cards };
};

export const mutateCard = (cardId, payload = {}) => {
  const numericId = Number(cardId);
  const card = db.cards.find((c) => c.id === numericId) || (payload.action === 'pay' ? db.cards[0] : null);
  if (!card) return { ok: false, error: 'Card not found.' };

  if (payload.action === 'toggle_freeze') {
    if (card.status === 'Pending Activation') {
      return { ok: false, error: 'Card must be activated first.' };
    }
    card.status = card.status === 'Frozen' ? 'Active' : 'Frozen';
    appendAudit(card.status === 'Frozen' ? 'CARD_FROZEN' : 'CARD_UNFROZEN', db.user?.email, card.label, 'Success');
    return { ok: true, card, status: card.status };
  }

  if (payload.action === 'activate') {
    if (card.status !== 'Pending Activation') {
      return { ok: false, error: 'Card is already activated.' };
    }
    const code = String(payload.verificationCode || '').trim();
    if (!/^\d{4}$/.test(code)) {
      return { ok: false, error: 'Enter the 4-digit PIN or last 4 digits of your card.' };
    }
    card.status = 'Active';
    appendAudit('CARD_ACTIVATED', db.user?.email, `${card.label} (••${card.cardNumber.slice(-4)})`, 'Success');
    return { ok: true, card };
  }

  if (payload.action === 'update_limits') {
    card.dailyOnlineLimit = Math.max(1000, Number(payload.dailyOnlineLimit) || card.dailyOnlineLimit);
    card.dailyAtmLimit = Math.max(1000, Number(payload.dailyAtmLimit) || card.dailyAtmLimit);
    appendAudit('CARD_LIMITS_UPDATED', db.user?.email, `${card.label}: Online ₱${card.dailyOnlineLimit}, ATM ₱${card.dailyAtmLimit}`, 'Success');
    return { ok: true, card };
  }

  if (payload.action === 'pay') {
    if (card.status === 'Frozen') {
      return { ok: false, error: `Card payment blocked: ${card.label} is currently frozen.` };
    }
    if (card.status !== 'Active') {
      return { ok: false, error: `Card payment blocked: ${card.label} is pending activation.` };
    }
    const check = checkOutflow(payload.amount, 'card payment');
    if (!check.ok) return check;
    if (card.spentToday.online + check.amount.toNumber() > card.dailyOnlineLimit) {
      return { ok: false, error: 'Payment exceeds your daily online purchase limit.' };
    }
    const merchant = payload.merchant || 'Online Merchant';
    db.account.balance = check.balanceAfter.toFixed(2);
    syncPrimaryCustomer();
    card.spentToday.online += check.amount.toNumber();
    const tx = {
      id: Date.now(),
      source_account_id: db.account.id,
      destination_account_id: merchant,
      amount: `-${check.amount.toFixed(2)}`,
      type: 'card_payment',
      status: 'completed',
      description: `Card Payment (${card.label}) - ${merchant}`,
      created_at: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    appendAudit('CARD_PAYMENT', db.user?.email, `₱${check.amount.toFixed(2)} at ${merchant}`, 'Success');
    return { ok: true, card, balance: db.account.balance, transaction: tx };
  }

  return { ok: false, error: `Unsupported card action: ${payload.action}` };
};

export const executeAdminAction = (payload = {}) => {
  const { action } = payload;

  if (action === 'toggle_customer_status') {
    const customer = db.customers.find((c) => c.id === Number(payload.id));
    if (!customer) return { ok: false, error: 'Customer not found.' };
    customer.status = customer.status === 'Active' ? 'Frozen' : 'Active';
    if (db.account && customer.accountNumber === db.account.account_number) {
      db.account.status = customer.status.toLowerCase();
    }
    appendAudit(
      customer.status === 'Frozen' ? 'ACCOUNT_FROZEN' : 'ACCOUNT_UNFROZEN',
      customer.name,
      `${customer.accountNumber} marked ${customer.status}`,
      'Success'
    );
    return { ok: true, customer, customers: db.customers };
  }

  if (action === 'resolve_approval') {
    const { decision } = payload;
    if (decision !== 'approve' && decision !== 'reject') {
      return { ok: false, error: 'Decision must be approve or reject.' };
    }
    const target = db.pendingApprovals.find((a) => a.id === Number(payload.id));
    db.pendingApprovals = db.pendingApprovals.filter((a) => a.id !== Number(payload.id));
    if (target) {
      appendAudit(
        decision === 'approve' ? 'APPROVAL_APPROVED' : 'APPROVAL_REJECTED',
        target.customerName,
        `${target.type} (₱${Number(target.amount).toLocaleString('en-PH')})`,
        decision === 'approve' ? 'Success' : 'Failed'
      );
    }
    return { ok: true, pendingApprovals: db.pendingApprovals };
  }

  if (action === 'resolve_kyc') {
    const { decision } = payload;
    if (decision !== 'approve' && decision !== 'reject') {
      return { ok: false, error: 'Decision must be approve or reject.' };
    }
    const entry = db.kycSubmissions.find((k) => k.id === Number(payload.id));
    if (!entry) return { ok: false, error: 'KYC submission not found.' };
    entry.status = decision === 'approve' ? 'Verified' : 'Rejected';
    const matchingCustomer = db.customers.find((c) => c.name === entry.applicantName);
    if (matchingCustomer) {
      matchingCustomer.kycStatus = entry.status;
      if (decision === 'approve' && matchingCustomer.status === 'Frozen') {
        matchingCustomer.status = 'Active';
      }
    }
    appendAudit(
      decision === 'approve' ? 'KYC_APPROVED' : 'KYC_REJECTED',
      entry.email || entry.applicantName,
      `${entry.idType} • ${entry.idNumber}`,
      decision === 'approve' ? 'Success' : 'Failed'
    );
    return { ok: true, entry, kycSubmissions: db.kycSubmissions, customers: db.customers };
  }

  if (action === 'run_interest_batch') {
    return executeTransaction({ action: 'daily_interest' });
  }

  return { ok: false, error: `Unsupported admin action: ${action}` };
};
