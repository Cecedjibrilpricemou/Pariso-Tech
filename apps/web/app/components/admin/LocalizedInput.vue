<script setup lang="ts">
/**
 * Champ bilingue : le français est obligatoire si le champ l'est, l'anglais
 * toujours facultatif (le site affiche le français à défaut).
 */
const props = defineProps<{
  id: string;
  label: string;
  help?: string;
  required?: boolean;
  max?: number;
  long?: boolean;
  /** Mise en forme Markdown, avec aperçu. */
  markdown?: boolean;
  /** Texte affiché quand le champ est vide (valeur par défaut du site). */
  placeholders?: { fr?: string; en?: string };
}>();
const model = defineModel<{ fr: string; en: string }>({ required: true });

const preview = ref(false);
const stacked = computed(() => props.markdown);
const rows = computed(() => (props.markdown ? 16 : props.max && props.max <= 300 ? 3 : 6));
const describedBy = computed(() => (props.help ? `${props.id}-aide` : undefined));
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="font-medium">
      {{ label }}<span v-if="required" class="text-ardoise">{{ ' ' + tr('(obligatoire)') }}</span>
    </legend>
    <p v-if="help" :id="`${id}-aide`" class="mt-1 text-sm text-ardoise">{{ help }}</p>

    <div v-if="markdown" class="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-ardoise">
      <p>
        {{ tr('Mise en forme :') }} <code>{{ tr('## Intertitre') }}</code>, <code>{{ tr('**gras**') }}</code>, <code>{{ tr('- liste') }}</code>,
        <code>{{ tr('[texte du lien](https://…)') }}</code>
      </p>
      <AdminToggle v-model="preview" :label="tr('Afficher l’aperçu')" :on="tr('Aperçu affiché')" :off="tr('Aperçu')" />
    </div>

    <div class="mt-3 grid gap-4" :class="stacked ? '' : 'sm:grid-cols-2'">
      <div v-for="lang in (['fr', 'en'] as const)" :key="lang" class="min-w-0">
        <label :for="`${id}-${lang}`" class="mb-1.5 flex items-center gap-2 text-sm text-ardoise">
          <span class="rounded bg-brume px-1.5 py-0.5 text-xs font-semibold text-nuit">{{ lang.toUpperCase() }}</span>
          {{ lang === 'fr' ? tr('Français') : tr('Anglais, facultatif') }}
        </label>
        <div v-if="markdown && preview" class="prose min-h-32 rounded-lg border border-trait bg-surface p-4">
          <!-- eslint-disable-next-line vue/no-v-html : HTML produit par markdown-it, HTML brut désactivé -->
          <div v-if="model[lang].trim()" v-html="renderMarkdown(model[lang])" />
          <p v-else class="text-ardoise">{{ tr('Rien à afficher.') }}</p>
        </div>
        <textarea
          v-else-if="long"
          :id="`${id}-${lang}`"
          v-model="model[lang]"
          :rows="rows"
          :maxlength="max"
          :required="required && lang === 'fr'"
          :aria-describedby="describedBy"
          :lang="lang"
          :placeholder="placeholders?.[lang]"
          class="champ min-h-0 py-3 leading-relaxed"
          :class="markdown ? 'font-mono text-[0.9375rem]' : ''"
        />
        <input
          v-else
          :id="`${id}-${lang}`"
          v-model="model[lang]"
          type="text"
          :maxlength="max"
          :required="required && lang === 'fr'"
          :aria-describedby="describedBy"
          :lang="lang"
          :placeholder="placeholders?.[lang]"
          class="champ"
        />
      </div>
    </div>
  </fieldset>
</template>
