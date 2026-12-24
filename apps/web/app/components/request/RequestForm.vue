<script setup lang="ts">
import type {
  ContactChannel,
  DemoSlot,
  RequestOptions,
  RequestReceipt,
  RequestType,
} from '#shared/types/site';

/**
 * Formulaire « Faire une demande ».
 * Les questions changent selon le type ; l'API refait toutes les vérifications.
 * Liens préremplis : ?type=demo|devis|partenariat|support|candidature,
 * &produit=<slug>, &offre=<slug>, &service=<slug>.
 */
const props = defineProps<{ options: RequestOptions | null }>();
const { t, locale } = useI18n();
const { $api } = useNuxtApp();
const route = useRoute();
const localePath = useLocalePath();

const emptyAnswers = () => ({
  organizationSize: '',
  projectType: '',
  budget: '',
  deadline: '',
  partnershipType: '',
  organizationWebsite: '',
  urgency: '',
  linkedinUrl: '',
  portfolioUrl: '',
});

const form = reactive({
  type: null as RequestType | null,
  productId: '',
  serviceId: '',
  jobOfferId: '',
  slotId: '',
  fullName: '',
  companyName: '',
  channel: 'WHATSAPP' as ContactChannel,
  phone: '',
  email: '',
  message: '',
  website: '',
  answers: emptyAnswers(),
});
const cv = ref<File | null>(null);
const cvInput = ref<HTMLInputElement | null>(null);

const products = computed(() => props.options?.products ?? []);
const services = computed(() => props.options?.services ?? []);
const jobs = computed(() => props.options?.jobs ?? []);

// ─── Préremplissage depuis le lien ───
function applyQuery() {
  const q = route.query;
  form.type = requestTypeFromQuery(q.type) ?? form.type;
  const product = products.value.find((p) => p.slug === q.produit);
  if (product) form.productId = product.id;
  const job = jobs.value.find((j) => j.slug === q.offre);
  if (job) form.jobOfferId = job.id;
  const service = services.value.find((s) => s.slug === q.service);
  if (service) form.serviceId = service.id;
}
applyQuery();
watch(() => route.query, applyQuery);

// ─── Créneaux de démo (jamais en cache : chargés côté navigateur) ───
const slots = ref<DemoSlot[]>([]);
const slotsStatus = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
async function loadSlots() {
  slotsStatus.value = 'loading';
  try {
    slots.value = await $api<DemoSlot[]>('/public/demo-slots');
    slotsStatus.value = 'ready';
    if (form.slotId && !slots.value.some((s) => s.id === form.slotId))
      form.slotId = '';
  } catch {
    slotsStatus.value = 'error';
  }
}
onMounted(() => {
  watch(
    () => form.type,
    (type) => {
      if (type === 'DEMO' && slotsStatus.value === 'idle') loadSlots();
    },
    { immediate: true },
  );
});

// ─── Vérifications (affichées après le premier envoi) ───
const submitted = ref(false);
const serverErrors = reactive<Record<string, string>>({});

function check(): Record<string, string> {
  const e: Record<string, string> = {};
  const a = form.answers;
  const required = t('request.errors.required');
  if (!form.type) e.type = t('request.errors.type');
  if (!form.fullName.trim()) e.fullName = required;

  if (form.channel === 'WHATSAPP' && !form.phone.trim()) e.phone = required;
  else if (form.phone.trim() && !isPhone(form.phone))
    e.phone = t('request.errors.phone');
  if (form.channel === 'EMAIL' && !form.email.trim()) e.email = required;
  else if (form.email.trim() && !isEmail(form.email))
    e.email = t('request.errors.email');

  if (form.type && MESSAGE_REQUIRED.includes(form.type) && !form.message.trim())
    e.message = required;

  if (form.type === 'QUOTE' && !a.projectType)
    e.projectType = t('request.errors.choose');
  if (form.type === 'PARTNERSHIP') {
    if (!a.partnershipType) e.partnershipType = t('request.errors.choose');
    if (
      a.organizationWebsite.trim() &&
      !isUrl(withProtocol(a.organizationWebsite))
    )
      e.organizationWebsite = t('request.errors.url');
  }
  if (form.type === 'SUPPORT') {
    if (!form.productId) e.productId = t('request.errors.choose');
    if (!a.urgency) e.urgency = t('request.errors.choose');
  }
  if (form.type === 'APPLICATION') {
    for (const key of ['linkedinUrl', 'portfolioUrl'] as const) {
      if (a[key].trim() && !isUrl(withProtocol(a[key])))
        e[key] = t('request.errors.url');
    }
    if (cv.value && cv.value.type !== 'application/pdf')
      e.cv = t('request.errors.cvType');
    else if (cv.value && cv.value.size > CV_MAX_BYTES)
      e.cv = t('request.errors.cvSize');
    else if (!cv.value && !a.linkedinUrl.trim() && !a.portfolioUrl.trim())
      e.cv = t('request.errors.cvOrLink');
  }
  return e;
}

const errors = computed<Record<string, string>>(() =>
  submitted.value ? { ...check(), ...serverErrors } : {},
);
// Une correction efface l'erreur renvoyée par l'API pour ce champ.
watch(
  () => [form.slotId, form.type],
  () => delete serverErrors.slotId,
);
watch(cv, () => delete serverErrors.cv);

const FIELD_ORDER = [
  'type',
  'productId',
  'projectType',
  'partnershipType',
  'organizationWebsite',
  'urgency',
  'cv',
  'linkedinUrl',
  'portfolioUrl',
  'slotId',
  'message',
  'fullName',
  'phone',
  'email',
];
function focusFirstError() {
  const first = FIELD_ORDER.find((key) => errors.value[key]);
  if (!first) return;
  const el =
    first === 'type'
      ? document.querySelector<HTMLElement>('input[name="type"]')
      : first === 'slotId'
        ? document.querySelector<HTMLElement>('input[name="creneau"]')
        : document.getElementById(`demande-${first}`);
  el?.focus();
}

// ─── Envoi ───
const token = ref('');
const turnstile = ref<{ reset: () => void; enabled: boolean } | null>(null);
const state = ref<'idle' | 'sending' | 'sent'>('idle');
const alert = ref('');
const receipt = ref<RequestReceipt | null>(null);
const confirmation = ref<HTMLElement | null>(null);

const ANSWER_KEYS: Record<
  RequestType,
  (keyof ReturnType<typeof emptyAnswers>)[]
> = {
  DEMO: ['organizationSize'],
  QUOTE: ['projectType', 'budget', 'deadline'],
  PARTNERSHIP: ['partnershipType', 'organizationWebsite'],
  SUPPORT: ['urgency'],
  APPLICATION: ['linkedinUrl', 'portfolioUrl'],
};
const URL_ANSWERS = ['organizationWebsite', 'linkedinUrl', 'portfolioUrl'];

function payload(type: RequestType) {
  const answers: Record<string, string> = {};
  for (const key of ANSWER_KEYS[type]) {
    const value = form.answers[key].trim();
    if (value)
      answers[key] = URL_ANSWERS.includes(key) ? withProtocol(value) : value;
  }
  const optional = (value: string) => value.trim() || undefined;
  return {
    type,
    fullName: form.fullName.trim(),
    companyName:
      type === 'APPLICATION' ? undefined : optional(form.companyName),
    channel: form.channel,
    phone: form.phone.trim() ? normalizePhone(form.phone) : undefined,
    email: optional(form.email),
    message: optional(form.message),
    locale: locale.value,
    productId:
      type === 'DEMO' || type === 'SUPPORT'
        ? form.productId || undefined
        : undefined,
    serviceId: type === 'QUOTE' ? form.serviceId || undefined : undefined,
    jobOfferId:
      type === 'APPLICATION' ? form.jobOfferId || undefined : undefined,
    slotId: type === 'DEMO' ? form.slotId || undefined : undefined,
    answers,
    website: form.website,
  };
}

async function submit() {
  alert.value = '';
  submitted.value = true;
  for (const key of Object.keys(serverErrors)) delete serverErrors[key];
  if (Object.keys(errors.value).length || !form.type) {
    alert.value = t('request.errors.summary', Object.keys(errors.value).length);
    await nextTick();
    focusFirstError();
    return;
  }
  if (turnstile.value?.enabled && !token.value) {
    alert.value = t('form.turnstilePending');
    return;
  }

  const body = payload(form.type);
  const file = form.type === 'APPLICATION' ? cv.value : null;
  let sent: FormData | typeof body = body;
  if (file) {
    sent = new FormData();
    sent.append('payload', JSON.stringify(body));
    sent.append('cv', file);
  }

  state.value = 'sending';
  try {
    receipt.value = await $api<RequestReceipt>('/public/requests', {
      method: 'POST',
      body: sent,
      headers: token.value ? { 'X-Turnstile-Token': token.value } : undefined,
    });
    state.value = 'sent';
    await nextTick();
    confirmation.value?.scrollIntoView({ block: 'start' });
    confirmation.value?.focus({ preventScroll: true });
  } catch (e) {
    state.value = 'idle';
    turnstile.value?.reset();
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 409) {
      serverErrors.slotId = t('request.errors.slotTaken');
      form.slotId = '';
      loadSlots();
      alert.value = t('request.errors.slotTaken');
    } else if (status === 413) {
      serverErrors.cv = t('request.errors.cvSize');
      alert.value = t('request.errors.cvSize');
    } else if (status === 429) {
      alert.value = t('form.tooMany');
    } else if (status === 400 || status === 403) {
      alert.value = t('form.invalid');
      if (form.type === 'DEMO' && form.slotId) loadSlots();
    } else {
      alert.value = t('form.failed');
    }
  }
}

/** Nouvelle demande : on garde les coordonnées, on vide le reste. */
function restart() {
  Object.assign(form, {
    productId: '',
    serviceId: '',
    jobOfferId: '',
    slotId: '',
    message: '',
    website: '',
  });
  form.answers = emptyAnswers();
  cv.value = null;
  submitted.value = false;
  receipt.value = null;
  alert.value = '';
  state.value = 'idle';
  slotsStatus.value = 'idle';
  if (form.type === 'DEMO') loadSlots();
}

// ─── Fichier ───
function onCvChange(event: Event) {
  cv.value = (event.target as HTMLInputElement).files?.[0] ?? null;
}
function removeCv() {
  cv.value = null;
  if (cvInput.value) cvInput.value.value = '';
}
const cvSize = computed(() =>
  cv.value
    ? new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(
        cv.value.size / 1024 / 1024,
      )
    : '',
);

// ─── Confirmation ───
const appointmentLabel = computed(() =>
  receipt.value?.appointment
    ? new Intl.DateTimeFormat(locale.value, {
        timeZone: 'Africa/Conakry',
        dateStyle: 'full',
        timeStyle: 'short',
      }).format(new Date(receipt.value.appointment.startsAt))
    : '',
);
const replyText = computed(() =>
  form.channel === 'WHATSAPP'
    ? t('request.sent.replyWhatsapp', { phone: normalizePhone(form.phone) })
    : t('request.sent.replyEmail', { email: form.email.trim() }),
);

const messageLabel = computed(() =>
  form.type ? t(`request.message.${form.type}`) : '',
);
const messageOptional = computed(
  () => !form.type || !MESSAGE_REQUIRED.includes(form.type),
);
</script>

<template>
  <div
    v-if="state === 'sent' && receipt"
    ref="confirmation"
    tabindex="-1"
    aria-labelledby="titre-envoyee"
    class="scroll-mt-28 rounded-bloc bg-encre p-7 text-white outline-none sur-fond-sombre sm:p-10"
  >
    <h2 id="titre-envoyee" class="text-3xl sm:text-4xl">
      {{ t('request.sent.title') }}
    </h2>
    <p class="mt-8 text-sm text-ardoise-clair">
      {{ t('request.sent.reference') }}
    </p>
    <p
      class="mt-1 font-display text-4xl font-bold tracking-tight text-action sm:text-5xl"
    >
      {{ receipt.reference }}
    </p>
    <p class="mt-3 max-w-lg text-ardoise-clair">{{ t('request.sent.keep') }}</p>
    <p v-if="appointmentLabel" class="mt-8 max-w-lg text-lg">
      {{ t('request.sent.appointment', { date: appointmentLabel }) }}
    </p>
    <p class="mt-4 max-w-lg text-lg">{{ replyText }}</p>
    <div class="mt-10 flex flex-wrap gap-4">
      <AppButton :to="localePath('/')">{{ t('request.sent.home') }}</AppButton>
      <AppButton variant="contour-clair" @click="restart">{{
        t('request.sent.another')
      }}</AppButton>
    </div>
  </div>

  <form v-else class="relative space-y-12" novalidate @submit.prevent="submit">
    <RequestTypeChoice v-model="form.type" :error="errors.type" />

    <section v-if="form.type" aria-labelledby="titre-besoin" class="space-y-6">
      <h2 id="titre-besoin" class="text-2xl">{{ t('request.needTitle') }}</h2>

      <!-- Démonstration -->
      <template v-if="form.type === 'DEMO'">
        <FormField
          v-if="products.length"
          v-slot="field"
          id="demande-productId"
          :label="t('request.fields.demoProduct')"
          optional
        >
          <select v-model="form.productId" v-bind="field" class="champ">
            <option value="">{{ t('request.fields.productUndecided') }}</option>
            <option v-for="p in products" :key="p.id" :value="p.id">
              {{ p.name }}
            </option>
          </select>
        </FormField>
        <FormField
          v-slot="field"
          id="demande-organizationSize"
          :label="t('request.fields.organizationSize')"
          optional
        >
          <select
            v-model="form.answers.organizationSize"
            v-bind="field"
            class="champ"
          >
            <option value="">{{ t('request.fields.select') }}</option>
            <option
              v-for="v in ANSWER_CHOICES.organizationSize"
              :key="v"
              :value="v"
            >
              {{ t(`request.choices.organizationSize.${v}`) }}
            </option>
          </select>
        </FormField>
        <div>
          <RequestSlotPicker
            v-model="form.slotId"
            :slots="slots"
            :status="slotsStatus === 'idle' ? 'loading' : slotsStatus"
            @retry="loadSlots"
          />
          <p
            v-if="errors.slotId"
            class="mt-2 text-[0.9375rem] font-medium text-erreur"
          >
            {{ errors.slotId }}
          </p>
        </div>
      </template>

      <!-- Devis -->
      <template v-if="form.type === 'QUOTE'">
        <FormField
          v-slot="field"
          id="demande-projectType"
          :label="t('request.fields.projectType')"
          :error="errors.projectType"
        >
          <select
            v-model="form.answers.projectType"
            v-bind="field"
            class="champ"
            required
          >
            <option value="" disabled>{{ t('request.fields.select') }}</option>
            <option v-for="v in ANSWER_CHOICES.projectType" :key="v" :value="v">
              {{ t(`request.choices.projectType.${v}`) }}
            </option>
          </select>
        </FormField>
        <FormField
          v-if="services.length"
          v-slot="field"
          id="demande-serviceId"
          :label="t('request.fields.service')"
          optional
        >
          <select v-model="form.serviceId" v-bind="field" class="champ">
            <option value="">{{ t('request.fields.serviceNone') }}</option>
            <option v-for="s in services" :key="s.id" :value="s.id">
              {{ s.title ?? s.slug }}
            </option>
          </select>
        </FormField>
        <div class="grid gap-6 sm:grid-cols-2">
          <FormField
            v-slot="field"
            id="demande-budget"
            :label="t('request.fields.budget')"
            :hint="t('request.fields.budgetHint')"
            optional
          >
            <input
              v-model="form.answers.budget"
              v-bind="field"
              class="champ"
              maxlength="100"
            />
          </FormField>
          <FormField
            v-slot="field"
            id="demande-deadline"
            :label="t('request.fields.deadline')"
            optional
          >
            <select
              v-model="form.answers.deadline"
              v-bind="field"
              class="champ"
            >
              <option value="">{{ t('request.fields.select') }}</option>
              <option v-for="v in ANSWER_CHOICES.deadline" :key="v" :value="v">
                {{ t(`request.choices.deadline.${v}`) }}
              </option>
            </select>
          </FormField>
        </div>
      </template>

      <!-- Partenariat -->
      <template v-if="form.type === 'PARTNERSHIP'">
        <FormField
          v-slot="field"
          id="demande-partnershipType"
          :label="t('request.fields.partnershipType')"
          :error="errors.partnershipType"
        >
          <select
            v-model="form.answers.partnershipType"
            v-bind="field"
            class="champ"
            required
          >
            <option value="" disabled>{{ t('request.fields.select') }}</option>
            <option
              v-for="v in ANSWER_CHOICES.partnershipType"
              :key="v"
              :value="v"
            >
              {{ t(`request.choices.partnershipType.${v}`) }}
            </option>
          </select>
        </FormField>
        <FormField
          v-slot="field"
          id="demande-organizationWebsite"
          :label="t('request.fields.organizationWebsite')"
          :error="errors.organizationWebsite"
          optional
        >
          <input
            v-model="form.answers.organizationWebsite"
            v-bind="field"
            type="url"
            inputmode="url"
            autocomplete="url"
            placeholder="https://"
            class="champ"
          />
        </FormField>
      </template>

      <!-- Support -->
      <template v-if="form.type === 'SUPPORT'">
        <FormField
          v-slot="field"
          id="demande-productId"
          :label="t('request.fields.supportProduct')"
          :error="errors.productId"
        >
          <select
            v-model="form.productId"
            v-bind="field"
            class="champ"
            required
          >
            <option value="" disabled>{{ t('request.fields.select') }}</option>
            <option v-for="p in products" :key="p.id" :value="p.id">
              {{ p.name }}
            </option>
          </select>
        </FormField>
        <fieldset
          :aria-describedby="
            errors.urgency ? 'demande-urgency-erreur' : undefined
          "
        >
          <legend class="font-medium">{{ t('request.fields.urgency') }}</legend>
          <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label
              v-for="(v, i) in ANSWER_CHOICES.urgency"
              :key="v"
              class="relative flex h-12 cursor-pointer items-center justify-center rounded-md border px-3 font-medium transition-colors duration-150 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-nuit"
              :class="
                form.answers.urgency === v
                  ? 'border-nuit bg-nuit text-inverse'
                  : 'border-trait bg-surface hover:border-nuit'
              "
            >
              <input
                :id="i === 0 ? 'demande-urgency' : undefined"
                v-model="form.answers.urgency"
                type="radio"
                name="urgence"
                :value="v"
                class="sr-only"
              />
              {{ t(`request.choices.urgency.${v}`) }}
            </label>
          </div>
          <p
            v-if="errors.urgency"
            id="demande-urgency-erreur"
            class="mt-2 text-[0.9375rem] font-medium text-erreur"
          >
            {{ errors.urgency }}
          </p>
        </fieldset>
      </template>

      <!-- Candidature -->
      <template v-if="form.type === 'APPLICATION'">
        <FormField
          v-slot="field"
          id="demande-jobOfferId"
          :label="t('request.fields.job')"
        >
          <select v-model="form.jobOfferId" v-bind="field" class="champ">
            <option value="">{{ t('request.fields.jobSpontaneous') }}</option>
            <option v-for="j in jobs" :key="j.id" :value="j.id">
              {{ j.title ?? j.slug }}
            </option>
          </select>
        </FormField>
        <p class="text-ardoise">{{ t('request.fields.applicationHint') }}</p>
        <FormField
          v-slot="field"
          id="demande-cv"
          :label="t('request.fields.cv')"
          :hint="t('request.fields.cvHint')"
          :error="errors.cv"
        >
          <input
            ref="cvInput"
            v-bind="field"
            type="file"
            accept="application/pdf,.pdf"
            class="block w-full rounded-md text-[0.9375rem] text-ardoise file:mr-4 file:h-11 file:cursor-pointer file:rounded-md file:border-2 file:border-nuit file:bg-surface file:px-5 file:font-semibold file:text-nuit hover:file:bg-brume"
            @change="onCvChange"
          />
          <p
            v-if="cv"
            class="mt-2 flex flex-wrap items-baseline gap-x-3 text-[0.9375rem]"
          >
            <span class="font-medium">{{ cv.name }}</span>
            <span class="text-ardoise">{{
              t('request.fields.cvSize', { size: cvSize })
            }}</span>
            <button
              type="button"
              class="font-medium underline underline-offset-4"
              @click="removeCv"
            >
              {{ t('request.fields.cvRemove') }}
            </button>
          </p>
        </FormField>
        <div class="grid gap-6 sm:grid-cols-2">
          <FormField
            v-slot="field"
            id="demande-linkedinUrl"
            :label="t('request.fields.linkedinUrl')"
            :error="errors.linkedinUrl"
            optional
          >
            <input
              v-model="form.answers.linkedinUrl"
              v-bind="field"
              type="url"
              inputmode="url"
              class="champ"
            />
          </FormField>
          <FormField
            v-slot="field"
            id="demande-portfolioUrl"
            :label="t('request.fields.portfolioUrl')"
            :error="errors.portfolioUrl"
            optional
          >
            <input
              v-model="form.answers.portfolioUrl"
              v-bind="field"
              type="url"
              inputmode="url"
              class="champ"
            />
          </FormField>
        </div>
      </template>

      <FormField
        v-slot="field"
        id="demande-message"
        :label="messageLabel"
        :error="errors.message"
        :optional="messageOptional"
      >
        <textarea
          v-model="form.message"
          v-bind="field"
          :maxlength="MESSAGE_MAX"
          :required="!messageOptional"
          rows="6"
          class="champ"
        />
        <p
          v-if="form.message.length > MESSAGE_MAX - 500"
          class="mt-1 text-right text-sm text-ardoise"
        >
          {{ form.message.length }} / {{ MESSAGE_MAX }}
        </p>
      </FormField>
    </section>

    <section
      v-if="form.type"
      aria-labelledby="titre-coordonnees"
      class="space-y-6"
    >
      <h2 id="titre-coordonnees" class="text-2xl">
        {{ t('request.contactTitle') }}
      </h2>
      <div class="grid gap-6 sm:grid-cols-2">
        <FormField
          v-slot="field"
          id="demande-fullName"
          :label="t('request.fields.fullName')"
          :error="errors.fullName"
        >
          <input
            v-model="form.fullName"
            v-bind="field"
            class="champ"
            maxlength="120"
            autocomplete="name"
            required
          />
        </FormField>
        <FormField
          v-if="form.type !== 'APPLICATION'"
          v-slot="field"
          id="demande-companyName"
          :label="t('request.fields.companyName')"
          optional
        >
          <input
            v-model="form.companyName"
            v-bind="field"
            class="champ"
            maxlength="120"
            autocomplete="organization"
          />
        </FormField>
      </div>

      <fieldset>
        <legend class="font-medium">{{ t('request.fields.channel') }}</legend>
        <div class="mt-2 flex flex-wrap gap-x-8 gap-y-3">
          <label
            v-for="c in ['WHATSAPP', 'EMAIL'] as const"
            :key="c"
            class="flex cursor-pointer items-center gap-3"
          >
            <input
              v-model="form.channel"
              type="radio"
              name="canal"
              :value="c"
              class="size-5 accent-nuit"
            />
            {{ t(`request.channels.${c}`) }}
          </label>
        </div>
      </fieldset>

      <div class="grid gap-6 sm:grid-cols-2">
        <FormField
          v-slot="field"
          id="demande-phone"
          :label="t('request.fields.phone')"
          :hint="t('request.fields.phoneHint')"
          :error="errors.phone"
          :optional="form.channel !== 'WHATSAPP'"
        >
          <input
            v-model="form.phone"
            v-bind="field"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
            class="champ"
            :required="form.channel === 'WHATSAPP'"
            @blur="
              isPhone(form.phone) && (form.phone = normalizePhone(form.phone))
            "
          />
        </FormField>
        <FormField
          v-slot="field"
          id="demande-email"
          :label="t('request.fields.email')"
          :error="errors.email"
          :optional="form.channel !== 'EMAIL'"
        >
          <input
            v-model="form.email"
            v-bind="field"
            type="email"
            inputmode="email"
            autocomplete="email"
            maxlength="254"
            class="champ"
            :required="form.channel === 'EMAIL'"
          />
        </FormField>
      </div>
    </section>

    <!-- Champ piège : invisible pour les visiteurs, rempli par les robots. -->
    <div class="absolute -left-[9999px]" aria-hidden="true">
      <label for="demande-site">Site web</label>
      <input
        id="demande-site"
        v-model="form.website"
        tabindex="-1"
        autocomplete="off"
      />
    </div>

    <div v-if="form.type" class="space-y-5 border-t border-trait pt-8">
      <TurnstileWidget ref="turnstile" v-model="token" />
      <p v-if="alert" role="alert" class="font-medium text-erreur">
        {{ alert }}
      </p>
      <AppButton
        type="submit"
        size="lg"
        :disabled="state === 'sending'"
        class="w-full disabled:cursor-wait disabled:opacity-60 sm:w-auto"
      >
        {{ state === 'sending' ? t('request.sending') : t('request.submit') }}
      </AppButton>
      <p class="text-sm text-ardoise">
        {{ t('request.privacy') }}
        <NuxtLink :to="localePath('confidentialite')" class="font-medium text-nuit underline underline-offset-4">
          {{ t('legal.more') }}
        </NuxtLink>
      </p>
    </div>
  </form>
</template>
