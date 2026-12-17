export const CONTENT_MODES = Object.freeze({
  fun_fact: { researchRequired: true, label: 'Eğlenceli gerçek bilgi' },
  comedy_sketch: { researchRequired: false, label: 'Komedi skeçi' },
  story: { researchRequired: true, label: 'Gerçek olay hikâyesi' },
  fiction: { researchRequired: false, label: 'Kurgu hikâye' },
  factual_explainer: { researchRequired: true, label: 'Gerçek bilgi' }
});

export const TONES = Object.freeze(['funny', 'curious', 'documentary', 'storytelling', 'mysterious', 'energetic', 'comedic']);

/** Content mode determines truth/research policy; tone only affects delivery. */
export function normalizeContentPlan(value = {}) {
  const contentMode = CONTENT_MODES[value.contentMode] ? value.contentMode : 'factual_explainer';
  const mode = CONTENT_MODES[contentMode];
  return {
    ...value,
    contentMode,
    tone: TONES.includes(value.tone) ? value.tone : (contentMode === 'comedy_sketch' ? 'comedic' : 'curious'),
    researchRequired: mode.researchRequired,
    isFiction: ['comedy_sketch', 'fiction'].includes(contentMode)
  };
}
