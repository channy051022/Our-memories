<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2, Lock, ShieldCheck, X } from 'lucide-vue-next'
import { useMemoriesStore } from '@/stores/memories'

const store = useMemoriesStore()

const currentPasscode = ref('')
const passcode = ref('')
const confirmPasscode = ref('')
const showPasscode = ref(false)
const errorMessage = ref<string | null>(null)
const isShaking = ref(false)
const currentInputEl = ref<HTMLInputElement | null>(null)
const passcodeInputEl = ref<HTMLInputElement | null>(null)

const isSetup = computed(() => store.passcodeModalMode === 'setup')
const isChange = computed(() => store.passcodeModalMode === 'change')

const modalTitle = computed(() => {
  if (isSetup.value) return 'Set Vault Passcode'
  if (isChange.value) return 'Change Vault Passcode'
  return 'Hidden Vault'
})

const modalSubtitle = computed(() => {
  if (isSetup.value) return 'Create a passcode to protect your hidden photos and videos.'
  if (isChange.value) return 'Enter your current passcode and choose a new one.'
  return 'Enter your passcode to view hidden photos and videos.'
})

watch(
  () => store.isPasscodeModalOpen,
  async (open) => {
    if (open) {
      currentPasscode.value = ''
      passcode.value = ''
      confirmPasscode.value = ''
      showPasscode.value = false
      errorMessage.value = null
      await nextTick()
      if (isChange.value) {
        currentInputEl.value?.focus()
      } else {
        passcodeInputEl.value?.focus()
      }
    }
  }
)

function clearError(): void {
  if (errorMessage.value) {
    errorMessage.value = null
  }
}

function triggerShake(): void {
  isShaking.value = false
  window.requestAnimationFrame(() => {
    isShaking.value = true
    window.setTimeout(() => {
      isShaking.value = false
    }, 360)
  })
}

async function handleSubmit(): Promise<void> {
  if (store.isMutating) return

  const trimmedPass = passcode.value.trim()
  if (trimmedPass.length < 4) {
    errorMessage.value = 'Passcode must be at least 4 characters.'
    triggerShake()
    return
  }

  if (isSetup.value) {
    if (trimmedPass !== confirmPasscode.value.trim()) {
      errorMessage.value = 'Passcodes do not match.'
      triggerShake()
      return
    }
    const res = await store.submitVaultPasscode(trimmedPass)
    if (!res.ok) {
      errorMessage.value = res.error ?? 'Failed to set passcode.'
      triggerShake()
    }
    return
  }

  if (isChange.value) {
    if (!currentPasscode.value.trim()) {
      errorMessage.value = 'Enter your current passcode.'
      triggerShake()
      return
    }
    if (trimmedPass !== confirmPasscode.value.trim()) {
      errorMessage.value = 'New passcodes do not match.'
      triggerShake()
      return
    }
    const res = await store.changeVaultPasscode(currentPasscode.value.trim(), trimmedPass)
    if (!res.ok) {
      errorMessage.value = res.error ?? 'Current passcode is incorrect.'
      triggerShake()
    }
    return
  }

  const res = await store.submitVaultPasscode(trimmedPass)
  if (!res.ok) {
    passcode.value = ''
    errorMessage.value = res.error ?? 'Incorrect passcode. Please try again.'
    triggerShake()
    await nextTick()
    passcodeInputEl.value?.focus()
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && store.isPasscodeModalOpen && !store.isMutating) {
    store.closePasscodeModal()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <Transition
    enter-active-class="transition duration-150 ease-out"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition duration-100 ease-in"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="store.isPasscodeModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hidden-passcode-title"
      @click.self="!store.isMutating && store.closePasscodeModal()"
    >
      <form
        class="glass-dialog w-full max-w-sm rounded-2xl p-4 transition-transform"
        :class="isShaking ? 'passcode-shake' : ''"
        @submit.prevent="handleSubmit"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div
              class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white"
            >
              <ShieldCheck v-if="isSetup" class="size-4" />
              <KeyRound v-else-if="isChange" class="size-4" />
              <Lock v-else class="size-4" />
            </div>
            <div>
              <h2 id="hidden-passcode-title" class="text-[13.5px] font-semibold text-neutral-900">
                {{ modalTitle }}
              </h2>
              <p class="text-[11px] text-neutral-500">
                {{ modalSubtitle }}
              </p>
            </div>
          </div>

          <button
            type="button"
            :disabled="store.isMutating"
            aria-label="Close"
            class="flex size-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-40"
            @click="store.closePasscodeModal()"
          >
            <X class="size-3.5" />
          </button>
        </div>

        <div class="mt-4 flex flex-col gap-3">
          <div v-if="isChange">
            <label class="mb-1 block text-[11.5px] font-medium text-neutral-700">
              Current passcode
            </label>
            <input
              ref="currentInputEl"
              v-model="currentPasscode"
              :type="showPasscode ? 'text' : 'password'"
              autocomplete="off"
              placeholder="Current passcode"
              class="h-9 w-full rounded-xl border border-neutral-900/12 bg-white px-3 text-[13px] tracking-wider text-neutral-900 placeholder:tracking-normal placeholder:text-neutral-400 focus:border-neutral-900/30 focus:outline-none"
              @input="clearError"
            />
          </div>

          <div>
            <label class="mb-1 block text-[11.5px] font-medium text-neutral-700">
              {{ isChange ? 'New passcode' : 'Passcode' }}
            </label>
            <div class="relative flex items-center">
              <input
                ref="passcodeInputEl"
                v-model="passcode"
                :type="showPasscode ? 'text' : 'password'"
                autocomplete="off"
                :placeholder="isSetup || isChange ? 'At least 4 characters' : 'Enter passcode'"
                class="h-9 w-full rounded-xl border bg-white pr-9 pl-3 text-[13px] tracking-wider text-neutral-900 placeholder:tracking-normal placeholder:text-neutral-400 focus:outline-none"
                :class="
                  errorMessage
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-neutral-900/12 focus:border-neutral-900/30'
                "
                @input="clearError"
              />
              <button
                type="button"
                tabindex="-1"
                :aria-label="showPasscode ? 'Hide passcode' : 'Show passcode'"
                class="absolute right-2.5 flex size-6 items-center justify-center rounded-full text-neutral-400 hover:text-neutral-700"
                @click="showPasscode = !showPasscode"
              >
                <EyeOff v-if="showPasscode" class="size-3.5" />
                <Eye v-else class="size-3.5" />
              </button>
            </div>
          </div>

          <div v-if="isSetup || isChange">
            <label class="mb-1 block text-[11.5px] font-medium text-neutral-700">
              Confirm passcode
            </label>
            <input
              v-model="confirmPasscode"
              :type="showPasscode ? 'text' : 'password'"
              autocomplete="off"
              placeholder="Re-enter passcode"
              class="h-9 w-full rounded-xl border border-neutral-900/12 bg-white px-3 text-[13px] tracking-wider text-neutral-900 placeholder:tracking-normal placeholder:text-neutral-400 focus:border-neutral-900/30 focus:outline-none"
              @input="clearError"
            />
          </div>

          <div
            v-if="errorMessage"
            role="alert"
            class="flex items-center gap-1.5 rounded-xl border border-red-200/80 bg-red-50/90 px-2.5 py-1.5 text-[11.5px] font-medium text-red-600"
          >
            <AlertCircle class="size-3.5 shrink-0" />
            <span>{{ errorMessage }}</span>
          </div>
        </div>

        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            :disabled="store.isMutating"
            class="h-8 rounded-full px-3.5 text-[12px] font-medium text-neutral-600 hover:bg-neutral-900/5 disabled:opacity-40"
            @click="store.closePasscodeModal()"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="store.isMutating"
            class="inline-flex h-8 items-center gap-1.5 rounded-full bg-neutral-900 px-4 text-[12px] font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
          >
            <Loader2 v-if="store.isMutating" class="size-3.5 animate-spin" />
            <span>{{ isSetup ? 'Create & Unlock' : isChange ? 'Save Passcode' : 'Unlock' }}</span>
          </button>
        </div>
      </form>
    </div>
  </Transition>
</template>

<style scoped>
@keyframes passcodeShake {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-6px);
  }
  40% {
    transform: translateX(6px);
  }
  60% {
    transform: translateX(-4px);
  }
  80% {
    transform: translateX(4px);
  }
}

.passcode-shake {
  animation: passcodeShake 320ms ease-in-out;
}
</style>
