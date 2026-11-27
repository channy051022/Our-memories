<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

interface Props {
  variant?: 'default' | 'rose' | 'terracotta' | 'subtle'
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default'
})

const variantClasses: Record<NonNullable<Props['variant']>, string> = {
  default: 'bg-white/70 text-[#5d4239] border-white/80',
  rose: 'bg-[#c76d7e]/14 text-[#9a4455] border-[#c76d7e]/25',
  terracotta: 'bg-[#c96a4b]/14 text-[#9f492d] border-[#c96a4b]/25',
  subtle: 'bg-[#f4e2d6]/75 text-[#6f5247] border-white/60'
}
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight backdrop-blur-md',
        variantClasses[variant],
        props.class
      )
    "
  >
    <slot />
  </span>
</template>
