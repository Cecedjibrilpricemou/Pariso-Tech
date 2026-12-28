<script setup lang="ts">
import { CircleAlert } from '@lucide/vue';

/**
 * Lien de l'e-mail « Mot de passe oublié » : la personne choisit un nouveau
 * mot de passe. Un compte à application d'authentification donne aussi son
 * code, ou un code de secours. L'adresse du back office n'est pas dans
 * l'e-mail : l'API la rend seulement après le changement.
 */
definePageMeta({ layout: false });
useHead({
  title: 'Nouveau mot de passe – Pariso Tech',
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    // Le jeton est dans l'adresse : il ne doit pas partir vers d'autres sites.
    { name: 'referrer', content: 'no-referrer' },
  ],
});

const MIN = 12;
const route = useRoute();
const token = ref('');
const state = ref<'loading' | 'invalid' | 'form' | 'done'>('loading');
const email = ref('');
const needsCode = ref(false);
const password = ref('');
const confirm = ref('');
const code = ref('');
const error = ref('');
const pending = ref(false);

onMounted(async () => {
  token.value = typeof route.query.jeton === 'string' ? route.query.jeton : '';
  // Le jeton quitte la barre d'adresse (historique, captures d'écran).
  if (token.value) history.replaceState(history.state, '', route.path);
  if (!token.value) {
    state.value = 'invalid';
    return;
  }
  try {
    const info = await $fetch<{ email: string; needsCode: boolean }>('/api/auth/password-reset', {
      query: { token: token.value },
    });
    email.value = info.email;
    needsCode.value = info.needsCode;
    state.value = 'form';
  } catch {
    state.value = 'invalid';
  }
});

async function submit() {
  error.value = '';
  if (password.value.length < MIN) {
    error.value = `Le mot de passe doit faire au moins ${MIN} caractères.`;
    return;
  }
  if (password.value !== confirm.value) {
    error.value = 'Les deux mots de passe ne sont pas identiques.';
    return;
  }
  if (needsCode.value && !code.value.trim()) {
    error.value = 'Saisissez le code de votre application d’authentification, ou un code de secours.';
    return;
  }
  pending.value = true;
  try {
    const result = await $fetch<{ loginPath: string | null; email: string }>('/api/auth/password-reset', {
      method: 'POST',
      body: { token: token.value, password: password.value, ...(needsCode.value ? { code: code.value.trim() } : {}) },
    });
    password.value = '';
    confirm.value = '';
    code.value = '';
    state.value = 'done';
    if (result.loginPath) await navigateTo(result.loginPath, { external: true, replace: true });
  } catch (e) {
    code.value = '';
    error.value = apiErrorMessage(e, 'Le mot de passe n’a pas pu être enregistré. Vérifiez votre réseau et réessayez.');
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <main class="grid min-h-dvh place-items-center bg-brume px-5 py-10">
    <div class="w-full max-w-md">
      <div class="mb-8 flex items-center justify-center gap-3">
        <AppLogo :with-name="false" />
        <span class="leading-tight">
          <span class="block font-display font-semibold">Pariso Tech</span>
          <span class="block text-sm text-ardoise">Back office</span>
        </span>
      </div>

      <div class="rounded-2xl border border-trait bg-surface p-7 shadow-[0_12px_32px_-12px_rgb(10_26_51/0.18)] sm:p-9">
        <p v-if="state === 'loading'" class="text-ardoise" role="status">Vérification du lien…</p>

        <div v-else-if="state === 'invalid'" role="alert">
          <CircleAlert class="size-8 text-erreur" :stroke-width="1.75" aria-hidden="true" />
          <h1 class="mt-4 text-2xl">Ce lien ne marche plus</h1>
          <p class="mt-2 text-ardoise">
            Il a déjà servi, ou ses 30 minutes sont passées. Faites une nouvelle demande avec « Mot de passe oublié ? » sur
            la page de connexion.
          </p>
        </div>

        <p v-else-if="state === 'done'" role="status" class="font-medium">
          Mot de passe changé. Toutes vos sessions ont été fermées. Ouverture de la page de connexion…
        </p>

        <form v-else class="space-y-5" @submit.prevent="submit">
          <div>
            <h1 class="text-2xl">Nouveau mot de passe</h1>
            <p class="mt-2 text-ardoise">Choisissez un nouveau mot de passe pour votre compte du back office.</p>
          </div>
          <div>
            <label for="reset-email" class="block font-medium">Adresse e-mail</label>
            <input id="reset-email" :value="email" type="email" autocomplete="username" readonly class="champ mt-2 bg-brume" />
          </div>
          <div>
            <label for="reset-mdp" class="block font-medium">Nouveau mot de passe</label>
            <p id="reset-mdp-aide" class="mt-1 text-sm text-ardoise">
              Au moins {{ MIN }} caractères. Une phrase facile à retenir convient bien.
            </p>
            <AdminPasswordInput
              id="reset-mdp"
              v-model="password"
              autocomplete="new-password"
              :minlength="MIN"
              describedby="reset-mdp-aide"
              class="mt-2"
            />
          </div>
          <div>
            <label for="reset-confirmation" class="block font-medium">Confirmer le mot de passe</label>
            <AdminPasswordInput id="reset-confirmation" v-model="confirm" autocomplete="new-password" class="mt-2" />
          </div>
          <div v-if="needsCode">
            <label for="reset-code" class="block font-medium">Code de vérification</label>
            <p id="reset-code-aide" class="mt-1 text-sm text-ardoise">
              Le code à 6 chiffres de votre application d’authentification. Téléphone perdu : un de vos codes de secours.
            </p>
            <input
              id="reset-code"
              v-model="code"
              type="text"
              autocomplete="one-time-code"
              autocapitalize="characters"
              spellcheck="false"
              required
              maxlength="20"
              aria-describedby="reset-code-aide"
              class="champ mt-2 font-mono tracking-wider"
            />
          </div>
          <p v-if="error" role="alert" class="font-medium text-erreur">{{ error }}</p>
          <AppButton type="submit" class="w-full disabled:opacity-40" :disabled="pending">
            {{ pending ? 'Enregistrement…' : 'Changer mon mot de passe' }}
          </AppButton>
        </form>
      </div>
    </div>
  </main>
</template>
