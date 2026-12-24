<script setup lang="ts">
/** Bloc de l'accueil : titre et sous-titre modifiables dans le back office. */
const props = withDefaults(
  defineProps<{
    /** Ancre de la section (liens du menu). */
    id?: string;
    /** Clé du bloc : sert à relier la section à son titre. */
    name: string;
    title: string;
    subtitle?: string | null;
    tone?: 'clair' | 'brume';
  }>(),
  { tone: 'clair', subtitle: null, id: undefined },
);
const headingId = computed(() => `titre-${props.name}`);
</script>

<template>
  <section
    :id="id"
    :aria-labelledby="headingId"
    class="scroll-mt-20 py-16 lg:py-24"
    :class="tone === 'brume' ? 'bg-brume' : 'bg-surface'"
  >
    <div class="mx-auto max-w-7xl px-5 sm:px-8">
      <div class="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div class="max-w-2xl">
          <h2 :id="headingId" class="text-3xl sm:text-4xl">{{ title }}</h2>
          <p v-if="subtitle" class="mt-4 text-lg text-ardoise">{{ subtitle }}</p>
        </div>
        <slot name="action" />
      </div>
      <div class="mt-12 lg:mt-14">
        <slot />
      </div>
    </div>
  </section>
</template>
