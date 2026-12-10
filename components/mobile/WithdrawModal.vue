<script setup>
import { ref, watch } from 'vue';
import { AlertCircle, Banknote, Check, X } from 'lucide-vue-next';
import { useAccountStore, MINIMUM_BALANCE } from '~/stores/accountStore';

const props = defineProps({
  isOpen: Boolean,
});

const emit = defineEmits(['close']);
const accountStore = useAccountStore();

const CHANNELS = [
  { id: 'SecureBank ATM (Cardless)', label: 'Cardless ATM' },
  { id: '7-Eleven Cash-Out', label: '7-Eleven' },
  { id: 'Partner Counter', label: 'Partner Counter' },
];
const PRESETS = [500, 1000, 2000, 5000];

const phpFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
const exactFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

const channel = ref(CHANNELS[0].id);
const amount = ref('');
const error = ref('');
const isConfirmed = ref(false);
const receipt = ref(null);

const createCashOutCode = () =>
  `${Math.floor(100 + Math.random() * 900)}-${Math.floor(100 + Math.random() * 900)}`;

watch(() => props.isOpen, (open) => {
  if (!open) return;
  channel.value = CHANNELS[0].id;
  amount.value = '';
  error.value = '';
  isConfirmed.value = false;
  receipt.value = null;
});

const selectPreset = (val) => {
  amount.value = String(val);
  error.value = '';
};

const close = () => {
  amount.value = '';
  error.value = '';
  emit('close');
};

const handleSubmit = () => {
  error.value = '';
  const numAmount = parseFloat(amount.value);

  if (Number.isNaN(numAmount) || numAmount <= 0) {
    error.value = 'Withdrawal amount must be greater than 0.';
    return;
  }

  const res = accountStore.withdrawFunds({
    amount: numAmount,
    channel: channel.value,
  });

  if (!res.ok) {
    error.value = res.error;
    return;
  }

  receipt.value = {
    amount: numAmount,
    channel: channel.value,
    code: createCashOutCode(),
  };
  amount.value = '';
  isConfirmed.value = true;
};
</script>

<template>
  <Transition appear name="liquid-backdrop">
    <div
      v-if="isOpen"
      class="liquid-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm dark:bg-slate-950/80"
      @click.self="close"
    >
      <ConfettiBurst v-if="isConfirmed" />
      <Transition appear name="liquid-modal">
        <div v-if="isOpen" class="mx-auto flex w-full max-w-md justify-center">
          <div class="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-xl backdrop-blur-md transition-colors duration-300 dark:border-slate-800 dark:bg-slate-900 dark:shadow-2xl">
            <Transition mode="out-in" name="fade-scale">
              <div v-if="!isConfirmed" key="form">
                <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                  <div class="flex items-center gap-2.5">
                    <span class="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <Banknote class="h-4 w-4" />
                    </span>
                    <div>
                      <h2 class="text-base font-semibold text-slate-900 dark:text-white">Cash Withdrawal</h2>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400">Free cardless ATM &amp; partner cash-out</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    @click="close"
                    class="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <X class="h-5 w-5" />
                  </button>
                </div>

                <form @submit.prevent="handleSubmit" class="space-y-4 p-6">
                  <div v-if="error" class="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
                    <AlertCircle class="h-4 w-4 shrink-0" />
                    <p>{{ error }}</p>
                  </div>

                  <div>
                    <p class="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">Cash-out channel</p>
                    <div class="grid grid-cols-3 gap-2">
                      <button
                        v-for="item in CHANNELS"
                        :key="item.id"
                        type="button"
                        @click="channel = item.id"
                        :class="`rounded-xl border px-2 py-2 text-[11px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                          channel === item.id
                            ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-500/30 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:text-white'
                        }`"
                      >
                        {{ item.label }}
                      </button>
                    </div>
                  </div>

                  <div>
                    <p class="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">Quick amounts</p>
                    <div class="grid grid-cols-4 gap-2">
                      <button
                        v-for="preset in PRESETS"
                        :key="preset"
                        type="button"
                        @click="selectPreset(preset)"
                        :class="`rounded-lg border px-1.5 py-2 font-mono text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                          Number(amount) === preset
                            ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-500/40 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200'
                        }`"
                      >
                        {{ phpFormatter.format(preset) }}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label for="withdraw-amount" class="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                      <span>Withdrawal amount</span>
                      <span class="text-[11px] text-slate-400 dark:text-slate-500">
                        Balance: {{ exactFormatter.format(Number(accountStore.account.balance)) }}
                      </span>
                    </label>
                    <div class="relative">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">₱</span>
                      <input
                        id="withdraw-amount"
                        v-model="amount"
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        class="w-full rounded-lg border border-slate-200 bg-slate-100/90 py-2.5 pl-8 pr-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-slate-700/60 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                      />
                    </div>
                    <p class="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                      Maintaining balance of ₱{{ MINIMUM_BALANCE.toFixed(2) }} must remain in your account.
                    </p>
                  </div>

                  <div class="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      @click="close"
                      class="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      class="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      Confirm Withdrawal
                    </button>
                  </div>
                </form>
              </div>

              <div v-else key="receipt" class="flex flex-col items-center px-6 py-8 text-center">
                <div class="grid h-16 w-16 place-items-center rounded-full border border-emerald-400/40 bg-emerald-500/20 shadow-[0_0_24px_rgba(16,185,129,0.4)]">
                  <Check aria-hidden="true" class="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 class="mt-4 text-lg font-semibold text-slate-900 dark:text-white">Cash-Out Ready</h2>
                <p class="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                  {{ exactFormatter.format(receipt.amount) }}
                </p>
                <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{{ receipt.channel }}</p>
                <div class="mt-4 w-full rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5">
                  <p class="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">One-Time Cash-Out PIN</p>
                  <p class="mt-0.5 font-mono text-lg font-bold tracking-widest text-emerald-800 dark:text-emerald-300">{{ receipt.code }}</p>
                </div>
                <button
                  type="button"
                  @click="close"
                  class="mt-6 w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  Done
                </button>
              </div>
            </Transition>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>
