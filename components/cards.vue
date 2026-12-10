<script setup>
import { computed, ref } from 'vue';
import {
  AlertCircle, Check, Copy, CreditCard, Eye, EyeOff, KeyRound,
  Lock, Plus, SlidersHorizontal, Snowflake, Unlock, X
} from 'lucide-vue-next';
import { useAccountStore } from '~/stores/accountStore';

// Bring in your global state
const accountStore = useAccountStore();

const CARD_CLASS = 'rounded-[2rem] border border-slate-200 bg-white shadow-sm dark:border-slate-700/60 dark:bg-slate-800 dark:shadow-lg';
const INPUT_CLASS = 'w-full rounded-xl border border-slate-200 bg-slate-100/90 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-slate-700/60 dark:bg-slate-900/60 dark:text-white dark:placeholder:text-slate-500';
const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500';

const selectedCardId = ref(accountStore.cards[0]?.id ?? 1);
const showDetails = ref(false);
const copied = ref(false);

// Request New Card Modal
const requestModalOpen = ref(false);
const newCardType = ref('Virtual');
const newCardLabel = ref('');
const newOnlineLimit = ref(50000);
const newAtmLimit = ref(20000);

// Edit Limits Modal
const limitsModalOpen = ref(false);
const editOnlineLimit = ref(50000);
const editAtmLimit = ref(20000);

// Activate Physical Card Modal
const activateModalOpen = ref(false);
const activationCode = ref('');
const activationError = ref('');

const selectedCard = computed(() =>
  accountStore.cards.find((c) => c.id === selectedCardId.value) ?? accountStore.cards[0]
);

const cardholderName = computed(() =>
  `${accountStore.user.first_name.toUpperCase()} ${accountStore.user.last_name.toUpperCase()}`
);

const cardNumberGroups = computed(() => {
  const num = selectedCard.value?.cardNumber || '0000000000000000';
  if (showDetails.value) {
    return num.match(/.{1,4}/g) || [num];
  }
  return ['****', '****', '****', num.slice(-4)];
});

const onlinePct = computed(() => {
  const limit = selectedCard.value?.dailyOnlineLimit || 1;
  return Math.min(100, Math.round(((selectedCard.value?.spentToday?.online || 0) / limit) * 100));
});

const atmPct = computed(() => {
  const limit = selectedCard.value?.dailyAtmLimit || 1;
  return Math.min(100, Math.round(((selectedCard.value?.spentToday?.atm || 0) / limit) * 100));
});

const formatCompactPHP = (value) => {
  const num = Number(value) || 0;
  if (num >= 1000 && num % 1000 === 0) return `₱${num / 1000}k`;
  return `₱${num.toLocaleString('en-PH')}`;
};

const selectCard = (id) => {
  selectedCardId.value = id;
  showDetails.value = false;
  copied.value = false;
};

const copyCardNumber = async () => {
  const num = selectedCard.value?.cardNumber;
  if (!num) return;
  try {
    await navigator.clipboard?.writeText(num);
  } catch {
    // Fallback ignored if clipboard API is unavailable
  }
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 2000);
};

const toggleFreeze = () => {
  if (!selectedCard.value) return;
  accountStore.toggleCardFreeze(selectedCard.value.id);
};

const openLimitsModal = () => {
  if (!selectedCard.value) return;
  editOnlineLimit.value = selectedCard.value.dailyOnlineLimit;
  editAtmLimit.value = selectedCard.value.dailyAtmLimit;
  limitsModalOpen.value = true;
};

const saveLimits = () => {
  if (!selectedCard.value) return;
  accountStore.updateCardLimits({
    cardId: selectedCard.value.id,
    dailyOnlineLimit: editOnlineLimit.value,
    dailyAtmLimit: editAtmLimit.value,
  });
  limitsModalOpen.value = false;
};

const openRequestModal = () => {
  newCardType.value = 'Virtual';
  newCardLabel.value = '';
  newOnlineLimit.value = 50000;
  newAtmLimit.value = 20000;
  requestModalOpen.value = true;
};

const submitRequestCard = () => {
  const created = accountStore.requestCard({
    type: newCardType.value,
    label: newCardLabel.value,
    dailyOnlineLimit: newOnlineLimit.value,
    dailyAtmLimit: newAtmLimit.value,
  });
  selectedCardId.value = created.id;
  showDetails.value = false;
  requestModalOpen.value = false;
};

const openActivateModal = () => {
  activationCode.value = '';
  activationError.value = '';
  activateModalOpen.value = true;
};

const submitActivation = () => {
  activationError.value = '';
  if (!selectedCard.value) return;
  const res = accountStore.activateCard({
    cardId: selectedCard.value.id,
    verificationCode: activationCode.value,
  });
  if (!res.ok) {
    activationError.value = res.error;
    return;
  }
  activateModalOpen.value = false;
};
</script>

<template>
  <div class="flex w-full flex-col gap-6 animate-in fade-in duration-300">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-slate-900 dark:text-white">Card Management</h1>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Manage your virtual and physical cards</p>
      </div>
      <span class="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {{ accountStore.cards.length }} {{ accountStore.cards.length === 1 ? 'Card' : 'Cards' }}
      </span>
    </header>

    <!-- CARD CAROUSEL / SELECTOR -->
    <div class="flex gap-2 overflow-x-auto pb-1">
      <button
        v-for="card in accountStore.cards"
        :key="card.id"
        type="button"
        @click="selectCard(card.id)"
        :class="`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${FOCUS_RING} ${
          selectedCard?.id === card.id
            ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700/60 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
        }`"
      >
        <span
          :class="`h-2 w-2 rounded-full ${
            card.status === 'Active'
              ? 'bg-emerald-500'
              : card.status === 'Frozen'
                ? 'bg-sky-400'
                : 'bg-amber-400'
          }`"
        ></span>
        <span>{{ card.label }}</span>
        <span class="font-mono text-[11px] opacity-70">••{{ card.cardNumber.slice(-4) }}</span>
        <span class="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] dark:bg-slate-700/70">{{ card.type }}</span>
      </button>
    </div>

    <div class="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
      <!-- VIRTUAL / PHYSICAL CARD DISPLAY -->
      <div :class="`${CARD_CLASS} p-8 xl:col-span-2 flex flex-col items-center justify-center`">
        <!-- The card face stays rich emerald when Active, or frosted slate when Frozen -->
        <div
          :class="`relative w-full max-w-md aspect-[1.586/1] rounded-2xl overflow-hidden p-6 flex flex-col justify-between shadow-2xl border border-white/20 transition-all duration-300 ${
            selectedCard?.status === 'Frozen' ? 'grayscale opacity-90' : ''
          }`"
        >
          <div
            :class="`absolute inset-0 z-0 transition-colors duration-300 ${
              selectedCard?.status === 'Frozen'
                ? 'bg-gradient-to-br from-slate-500 via-slate-700 to-slate-900 opacity-95'
                : 'bg-gradient-to-br from-emerald-400 via-emerald-600 to-emerald-900 opacity-90'
            }`"
          ></div>

          <!-- Frosted overlay badge when Frozen or Pending Activation -->
          <div
            v-if="selectedCard?.status === 'Frozen'"
            class="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/25 backdrop-blur-[2px] pointer-events-none"
          >
            <span class="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-slate-900/70 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-sky-200 shadow-lg">
              <Snowflake class="h-3.5 w-3.5" /> Frozen
            </span>
          </div>
          <div
            v-else-if="selectedCard?.status === 'Pending Activation'"
            class="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/25 backdrop-blur-[2px] pointer-events-none"
          >
            <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-slate-900/75 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-amber-300 shadow-lg">
              <KeyRound class="h-3.5 w-3.5" /> Pending Activation
            </span>
          </div>

          <div class="relative z-10 flex justify-between items-start w-full">
            <div>
              <span class="text-xl font-bold tracking-widest text-white drop-shadow-md">SecureBank</span>
              <p class="text-[10px] uppercase tracking-widest text-white/75 mt-0.5">
                {{ selectedCard?.type }} • {{ selectedCard?.label }}
              </p>
            </div>
            <CreditCard class="h-8 w-8 text-white/80" />
          </div>

          <div class="relative z-10 w-full mt-auto">
            <div class="flex items-center justify-between gap-2 mb-2">
              <div class="flex gap-3 sm:gap-4">
                <span
                  v-for="(group, idx) in cardNumberGroups"
                  :key="idx"
                  class="text-lg sm:text-2xl font-mono tracking-[0.18em] text-white drop-shadow-md"
                >
                  {{ group }}
                </span>
              </div>
              <button
                type="button"
                @click="copyCardNumber"
                :title="copied ? 'Copied!' : 'Copy Card Number'"
                class="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
              >
                <Check v-if="copied" class="h-3 w-3 text-emerald-300" />
                <Copy v-else class="h-3 w-3" />
                <span>{{ copied ? 'Copied' : 'Copy' }}</span>
              </button>
            </div>

            <div class="flex justify-between items-end">
              <div class="flex flex-col">
                <span class="text-[10px] text-white/60 uppercase tracking-widest">Cardholder</span>
                <span class="text-sm font-medium text-white tracking-widest">{{ cardholderName }}</span>
              </div>
              <div class="flex gap-5">
                <div class="flex flex-col">
                  <span class="text-[10px] text-white/60 uppercase tracking-widest">Expires</span>
                  <span class="text-sm font-medium text-white tracking-widest font-mono">
                    {{ showDetails ? selectedCard?.expiry : '••/••' }}
                  </span>
                </div>
                <div class="flex flex-col">
                  <span class="text-[10px] text-white/60 uppercase tracking-widest">CVV</span>
                  <span class="text-sm font-medium text-white tracking-widest font-mono">
                    {{ showDetails ? selectedCard?.cvv : '•••' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-8 flex flex-wrap gap-3 w-full max-w-md">
          <button
            v-if="selectedCard?.status === 'Pending Activation'"
            type="button"
            @click="openActivateModal"
            :class="`flex-1 flex items-center justify-center gap-2 rounded-xl bg-amber-500/15 border border-amber-500/30 py-3 text-sm font-medium text-amber-700 hover:bg-amber-500/25 transition-colors dark:text-amber-300 ${FOCUS_RING}`"
          >
            <KeyRound class="h-4 w-4" /> Activate Card
          </button>

          <button
            v-else
            type="button"
            @click="toggleFreeze"
            :class="`flex-1 flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-medium transition-colors ${FOCUS_RING} ${
              selectedCard?.status === 'Frozen'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/20 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400'
            }`"
          >
            <Unlock v-if="selectedCard?.status === 'Frozen'" class="h-4 w-4" />
            <Lock v-else class="h-4 w-4" />
            {{ selectedCard?.status === 'Frozen' ? 'Unfreeze Card' : 'Freeze Card' }}
          </button>

          <button
            type="button"
            @click="showDetails = !showDetails"
            :class="`flex-1 flex items-center justify-center gap-2 rounded-xl bg-slate-100 border border-slate-200 py-3 text-sm font-medium text-slate-900 hover:bg-slate-200 transition-colors dark:bg-white/5 dark:border-slate-600 dark:text-white dark:hover:bg-white/10 ${FOCUS_RING}`"
          >
            <Eye v-if="showDetails" class="h-4 w-4" />
            <EyeOff v-else class="h-4 w-4" />
            {{ showDetails ? 'Hide Details' : 'Show Details' }}
          </button>
        </div>
      </div>

      <!-- CARD SETTINGS -->
      <div class="flex flex-col gap-6">
        <div :class="`${CARD_CLASS} p-6`">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-sm font-medium text-slate-700 dark:text-slate-300">Spending Limits</h3>
            <button
              type="button"
              @click="openLimitsModal"
              :class="`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-500/10 transition-colors dark:text-emerald-400 ${FOCUS_RING}`"
            >
              <SlidersHorizontal class="h-3.5 w-3.5" />
              Edit Limits
            </button>
          </div>
          <div class="space-y-4">
            <div>
              <div class="flex justify-between text-xs mb-2">
                <span class="text-slate-500 dark:text-slate-400">Online Purchases</span>
                <span class="text-emerald-700 dark:text-emerald-400 font-mono">
                  {{ formatCompactPHP(selectedCard?.spentToday?.online) }} / {{ formatCompactPHP(selectedCard?.dailyOnlineLimit) }}
                </span>
              </div>
              <div class="w-full bg-slate-200 dark:bg-slate-700/50 rounded-full h-1.5 overflow-hidden">
                <div class="bg-emerald-500 h-1.5 rounded-full transition-all duration-300" :style="{ width: `${onlinePct}%` }"></div>
              </div>
            </div>
            <div>
              <div class="flex justify-between text-xs mb-2">
                <span class="text-slate-500 dark:text-slate-400">ATM Withdrawals</span>
                <span class="text-emerald-700 dark:text-emerald-400 font-mono">
                  {{ formatCompactPHP(selectedCard?.spentToday?.atm) }} / {{ formatCompactPHP(selectedCard?.dailyAtmLimit) }}
                </span>
              </div>
              <div class="w-full bg-slate-200 dark:bg-slate-700/50 rounded-full h-1.5 overflow-hidden">
                <div class="bg-emerald-500 h-1.5 rounded-full transition-all duration-300" :style="{ width: `${atmPct}%` }"></div>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          @click="openRequestModal"
          :class="`flex items-center justify-center gap-2 w-full rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50 p-6 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-all dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-white ${FOCUS_RING}`"
        >
          <Plus class="h-5 w-5" />
          <span class="font-medium text-sm">Request Virtual / Physical Card</span>
        </button>
      </div>
    </div>

    <!-- MODALS (Teleported to body so mobile & desktop center cleanly) -->
    <Teleport to="body">
      <!-- Request New Card Modal -->
      <div
        v-if="requestModalOpen"
        role="dialog"
        aria-modal="true"
        aria-label="Request New Card"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm dark:bg-slate-950/80"
        @click.self="requestModalOpen = false"
      >
        <div class="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/60 dark:bg-slate-800">
          <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700/60">
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">Request New Card</h2>
            <button type="button" @click="requestModalOpen = false" class="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700">
              <X class="h-5 w-5" />
            </button>
          </div>
          <form @submit.prevent="submitRequestCard" class="space-y-4 p-6">
            <div>
              <label class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Card Type</label>
              <div class="grid grid-cols-2 gap-2">
                <button
                  v-for="typeOption in ['Virtual', 'Physical']"
                  :key="typeOption"
                  type="button"
                  @click="newCardType = typeOption"
                  :class="`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                    newCardType === typeOption
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300'
                  }`"
                >
                  {{ typeOption }} Card
                </button>
              </div>
              <p class="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                {{ newCardType === 'Physical' ? 'Physical cards start as Pending Activation until activated.' : 'Virtual cards are active immediately for online use.' }}
              </p>
            </div>

            <div>
              <label for="card-nickname" class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Card Nickname</label>
              <input id="card-nickname" v-model="newCardLabel" type="text" placeholder="e.g. Online Shopping or Travel" :class="INPUT_CLASS" />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="req-online-limit" class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Online Limit (₱)</label>
                <input id="req-online-limit" v-model.number="newOnlineLimit" type="number" min="1000" step="1000" :class="`${INPUT_CLASS} font-mono`" />
              </div>
              <div>
                <label for="req-atm-limit" class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">ATM Limit (₱)</label>
                <input id="req-atm-limit" v-model.number="newAtmLimit" type="number" min="1000" step="1000" :class="`${INPUT_CLASS} font-mono`" />
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" @click="requestModalOpen = false" class="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400">Issue Card</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Edit Spending Limits Modal -->
      <div
        v-if="limitsModalOpen"
        role="dialog"
        aria-modal="true"
        aria-label="Edit Spending Limits"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm dark:bg-slate-950/80"
        @click.self="limitsModalOpen = false"
      >
        <div class="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/60 dark:bg-slate-800">
          <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700/60">
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">Edit Spending Limits</h2>
            <button type="button" @click="limitsModalOpen = false" class="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700">
              <X class="h-5 w-5" />
            </button>
          </div>
          <form @submit.prevent="saveLimits" class="space-y-5 p-6">
            <div>
              <div class="flex justify-between text-xs font-medium mb-2">
                <label for="online-limit-range" class="text-slate-600 dark:text-slate-300">Daily Online Purchases</label>
                <span class="font-mono text-emerald-700 dark:text-emerald-400">₱{{ Number(editOnlineLimit).toLocaleString('en-PH') }}</span>
              </div>
              <input id="online-limit-range" v-model.number="editOnlineLimit" type="range" min="5000" max="200000" step="5000" class="w-full accent-emerald-500" />
            </div>

            <div>
              <div class="flex justify-between text-xs font-medium mb-2">
                <label for="atm-limit-range" class="text-slate-600 dark:text-slate-300">Daily ATM Withdrawals</label>
                <span class="font-mono text-emerald-700 dark:text-emerald-400">₱{{ Number(editAtmLimit).toLocaleString('en-PH') }}</span>
              </div>
              <input id="atm-limit-range" v-model.number="editAtmLimit" type="range" min="5000" max="100000" step="5000" class="w-full accent-emerald-500" />
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button type="button" @click="limitsModalOpen = false" class="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400">Save Limits</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Activate Physical Card Modal -->
      <div
        v-if="activateModalOpen"
        role="dialog"
        aria-modal="true"
        aria-label="Activate Physical Card"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm dark:bg-slate-950/80"
        @click.self="activateModalOpen = false"
      >
        <div class="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/60 dark:bg-slate-800">
          <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700/60">
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">Activate Physical Card</h2>
            <button type="button" @click="activateModalOpen = false" class="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700">
              <X class="h-5 w-5" />
            </button>
          </div>
          <form @submit.prevent="submitActivation" class="space-y-4 p-6">
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Enter the last 4 digits of your physical card (<span class="font-mono font-semibold text-slate-700 dark:text-slate-200">{{ selectedCard?.cardNumber.slice(-4) }}</span>) or set a 4-digit PIN to activate.
            </p>
            <div v-if="activationError" class="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
              <AlertCircle class="h-4 w-4 shrink-0" />
              <p>{{ activationError }}</p>
            </div>
            <div>
              <label for="activation-pin" class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">4-Digit PIN / Last 4 Digits</label>
              <input id="activation-pin" v-model="activationCode" type="text" maxlength="4" placeholder="e.g. 1234" :class="`${INPUT_CLASS} font-mono tracking-widest`" />
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" @click="activateModalOpen = false" class="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Cancel</button>
              <button type="submit" class="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400">Activate Now</button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>
