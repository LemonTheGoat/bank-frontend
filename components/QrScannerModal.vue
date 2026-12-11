<script setup>
import { computed, ref, watch } from 'vue';
import { AlertCircle, Check, ScanLine, Store, User, X } from 'lucide-vue-next';
import { useAccountStore, MERCHANT_CASHBACK_RATE, MINIMUM_BALANCE } from '~/stores/accountStore';

const props = defineProps({
  isOpen: Boolean
});

const emit = defineEmits(['close', 'scanned']);
const accountStore = useAccountStore();

const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500';
const INPUT_CLASS = 'w-full rounded-lg border border-slate-200 bg-slate-100/90 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-slate-700/60 dark:bg-slate-900/60 dark:text-white dark:placeholder:text-slate-500';
const TABS = [
  { id: 'scan', label: 'Scan' },
  { id: 'my-qr', label: 'My QR' },
];

const SAMPLE_MERCHANT = { name: 'Mercury Drug Store', accountNumber: 'PH-MERCH-8821-00', qrType: 'merchant' };
const SAMPLE_PERSONAL = { name: 'Maria Santos', accountNumber: 'PH-4417-0356-18', qrType: 'personal' };

const phpFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

const tab = ref('scan');
const scannedTarget = ref(null);
const amount = ref('');
const error = ref('');
const receipt = ref(null);

const fullName = computed(() => `${accountStore.user.first_name} ${accountStore.user.last_name}`);
const myAccountNumber = computed(() => accountStore.account.account_number);
const cashbackPct = computed(() => Math.round(MERCHANT_CASHBACK_RATE * 100));

watch(() => props.isOpen, (open) => {
  if (!open) return;
  tab.value = 'scan';
  scannedTarget.value = null;
  amount.value = '';
  error.value = '';
  receipt.value = null;
});

// Deterministic 21x21 placeholder QR pattern with three finder squares
const QR_SIZE = 21;
const finderCell = (r, c) => {
  const origins = [[0, 0], [0, QR_SIZE - 7], [QR_SIZE - 7, 0]];
  for (const [r0, c0] of origins) {
    const lr = r - r0;
    const lc = c - c0;
    if (lr >= 0 && lr < 7 && lc >= 0 && lc < 7) {
      return lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
    }
  }
  return null;
};
const qrCells = Array.from({ length: QR_SIZE * QR_SIZE }, (_, i) => {
  const r = Math.floor(i / QR_SIZE);
  const c = i % QR_SIZE;
  const finder = finderCell(r, c);
  if (finder !== null) return finder;
  return Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 > 0.5;
});

const simulateScan = (target) => {
  error.value = '';
  amount.value = '';
  receipt.value = null;
  scannedTarget.value = target;
};

const handleQrPay = () => {
  error.value = '';
  const numAmount = parseFloat(amount.value);
  if (isNaN(numAmount) || numAmount <= 0) {
    error.value = 'Payment amount must be greater than 0.';
    return;
  }

  const res = accountStore.payViaQr({
    recipient: scannedTarget.value.name,
    amount: numAmount,
    qrType: scannedTarget.value.qrType,
  });

  if (!res.ok) {
    error.value = res.error;
    return;
  }

  receipt.value = {
    recipient: scannedTarget.value.name,
    qrType: scannedTarget.value.qrType,
    amount: numAmount,
    cashback: Number(res.cashback || 0),
  };
};

const close = () => {
  tab.value = 'scan';
  scannedTarget.value = null;
  receipt.value = null;
  error.value = '';
  emit('close');
};
</script>

<template>
  <Transition appear name="liquid-backdrop">
    <div
      v-if="isOpen"
      class="liquid-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-slate-950/80"
      @click.self="close"
    >
      <ConfettiBurst v-if="receipt" />
      <Transition appear name="liquid-modal">
        <div v-if="isOpen" class="mx-auto flex w-full max-w-md justify-center px-4">
          <div class="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-xl backdrop-blur-md transition-colors duration-300 dark:border-slate-800 dark:bg-slate-900 dark:shadow-2xl">

            <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <h2 class="text-lg font-semibold text-slate-900 dark:text-white">QR Pay</h2>
              <button type="button" @click="close" class="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white">
                <X class="h-5 w-5" />
              </button>
            </div>

            <div role="tablist" aria-label="QR views" class="flex gap-5 border-b border-slate-200 px-6 dark:border-slate-800">
              <button
                v-for="t in TABS"
                :key="t.id"
                type="button"
                role="tab"
                :aria-selected="tab === t.id"
                @click="tab = t.id"
                :class="`relative rounded-sm pb-2.5 pt-3 text-sm font-medium transition-colors ${FOCUS_RING} ${tab === t.id ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`"
              >
                {{ t.label }}
                <span v-if="tab === t.id" aria-hidden="true" class="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-emerald-500"></span>
              </button>
            </div>

            <!-- SCAN TAB -->
            <div v-if="tab === 'scan'" class="p-6">
              <!-- Step 1: Camera Frame -->
              <div v-if="!scannedTarget" class="flex flex-col items-center gap-4">
                <div class="relative aspect-square w-48 overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-950/80">
                  <span class="absolute left-3 top-3 h-7 w-7 rounded-tl-lg border-l-2 border-t-2 border-emerald-500"></span>
                  <span class="absolute right-3 top-3 h-7 w-7 rounded-tr-lg border-r-2 border-t-2 border-emerald-500"></span>
                  <span class="absolute bottom-3 left-3 h-7 w-7 rounded-bl-lg border-b-2 border-l-2 border-emerald-500"></span>
                  <span class="absolute bottom-3 right-3 h-7 w-7 rounded-br-lg border-b-2 border-r-2 border-emerald-500"></span>
                  <span aria-hidden="true" class="scan-line absolute inset-x-6 h-0.5 rounded-full bg-emerald-500/80 shadow-[0_0_12px_rgba(16,185,129,0.8)]"></span>
                  <div class="absolute inset-0 grid place-items-center">
                    <ScanLine aria-hidden="true" class="h-8 w-8 text-slate-300 dark:text-slate-700" />
                  </div>
                </div>

                <p class="text-center text-xs text-slate-500 dark:text-slate-400">
                  Merchant QR payments earn <span class="font-semibold text-emerald-600 dark:text-emerald-400">{{ cashbackPct }}% cashback</span>. Personal QR transfers earn 0%.
                </p>

                <div class="flex w-full flex-col gap-2">
                  <button
                    type="button"
                    @click="simulateScan(SAMPLE_MERCHANT)"
                    :class="`flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 ${FOCUS_RING}`"
                  >
                    <Store aria-hidden="true" class="h-4 w-4" />
                    Scan Merchant QR ({{ cashbackPct }}% Cashback)
                  </button>
                  <button
                    type="button"
                    @click="simulateScan(SAMPLE_PERSONAL)"
                    :class="`flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 ${FOCUS_RING}`"
                  >
                    <User aria-hidden="true" class="h-4 w-4" />
                    Scan Personal QR (0% Cashback)
                  </button>
                </div>
              </div>

              <!-- Step 2: Payment Form -->
              <form v-else-if="!receipt" @submit.prevent="handleQrPay" class="space-y-4">
                <div class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-slate-900 dark:text-white">{{ scannedTarget.name }}</p>
                    <p class="font-mono text-[11px] text-slate-500 dark:text-slate-400">{{ scannedTarget.accountNumber }}</p>
                  </div>
                  <span :class="`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${scannedTarget.qrType === 'merchant' ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400' : 'bg-slate-200/70 text-slate-600 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'}`">
                    {{ scannedTarget.qrType === 'merchant' ? `Merchant • ${cashbackPct}% Cashback` : 'Personal • 0% Cashback' }}
                  </span>
                </div>

                <div v-if="error" class="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
                  <AlertCircle class="h-4 w-4 shrink-0" />
                  <p>{{ error }}</p>
                </div>

                <div>
                  <label for="qr-amount" class="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                    <span>Amount</span>
                    <span class="text-slate-400 dark:text-slate-500">Maintaining: ₱{{ MINIMUM_BALANCE.toFixed(2) }}</span>
                  </label>
                  <div class="relative">
                    <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">₱</span>
                    <input id="qr-amount" type="number" step="0.01" v-model="amount" placeholder="0.00" :class="`${INPUT_CLASS} py-2 pl-8 pr-3 font-mono`" />
                  </div>
                </div>

                <div class="flex items-center justify-end gap-2 pt-2">
                  <button type="button" @click="scannedTarget = null; error = ''" class="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">Back</button>
                  <button type="submit" :class="`rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 ${FOCUS_RING}`">Pay Now</button>
                </div>
              </form>

              <!-- Step 3: Confirmation Receipt -->
              <div v-else class="flex flex-col items-center py-4 text-center">
                <div class="grid h-14 w-14 place-items-center rounded-full border border-emerald-400/40 bg-emerald-500/20">
                  <Check aria-hidden="true" class="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h3 class="mt-4 text-base font-semibold text-slate-900 dark:text-white">QR Payment Sent</h3>
                <p class="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{{ phpFormatter.format(receipt.amount) }}</p>
                <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">To {{ receipt.recipient }}</p>
                <p v-if="receipt.qrType === 'merchant'" class="mt-3 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">
                  +{{ phpFormatter.format(receipt.cashback) }} Merchant Cashback ({{ cashbackPct }}%) Credited
                </p>
                <p v-else class="mt-3 text-[11px] text-slate-400 dark:text-slate-500">
                  Personal QR transfer • 0% cashback applied
                </p>
                <button type="button" @click="close" :class="`mt-6 w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 ${FOCUS_RING}`">Done</button>
              </div>
            </div>

            <!-- MY QR TAB -->
            <div v-else class="flex flex-col items-center gap-5 p-6">
              <div class="w-full rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/60">
                <div class="mx-auto w-48 rounded-xl bg-white p-3">
                  <div
                    class="grid aspect-square w-full gap-px"
                    :style="{ gridTemplateColumns: `repeat(${QR_SIZE}, minmax(0, 1fr))` }"
                  >
                    <span
                      v-for="(on, i) in qrCells"
                      :key="i"
                      :class="on ? 'bg-slate-900' : 'bg-white'"
                    ></span>
                  </div>
                </div>
                <div class="mt-5 text-center">
                  <p class="text-sm font-medium text-slate-900 dark:text-white">{{ fullName }}</p>
                  <p class="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">{{ myAccountNumber }}</p>
                </div>
              </div>
              <p class="text-center text-xs text-slate-500 dark:text-slate-400">Show this code to receive money from another SecureBank user.</p>
            </div>

          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<style scoped>
@keyframes scanLine {
  0% { top: 12%; }
  50% { top: 84%; }
  100% { top: 12%; }
}
.scan-line {
  animation: scanLine 2.4s ease-in-out infinite;
}
</style>
