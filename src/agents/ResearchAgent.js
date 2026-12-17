import { log } from '../logger.js';
import { askLLM } from '../llm/provider.js';
import { splitSentences } from '../utils/text.js';

// Kaynak havuzu: Türkçe ve İngilizce Wikipedia. Anahtar gerekmez.
const WIKI = {
  tr: 'https://tr.wikipedia.org',
  en: 'https://en.wikipedia.org'
};
const TIMEOUT_MS = 12000;
const MAX_SOURCE_CHARS = 2400;
const TARGET_FACTS = 7;
export function reconstructOpenAlexAbstract(index) {
  if (!index || typeof index !== 'object') return '';

  const words = [];

  for (const [word, positions] of Object.entries(index)) {
    if (!Array.isArray(positions)) continue;

    for (const position of positions) {
      if (Number.isInteger(position) && position >= 0) {
        words.push([position, word]);
      }
    }
  }

  words.sort((a, b) => a[0] - b[0]);

  return words.map((item) => item[1]).join(' ');
}


async function fetchJson(url) {
  const maxAttempts = 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'LocalAgentTeam/1.0 (whiteboard shorts)'
        }
      });

      if (res.ok) {
        return await res.json();
      }

      const retryable = res.status === 429 || res.status >= 500;

      if (!retryable || attempt === maxAttempts) {
        throw new Error(`HTTP ${res.status}`);
      }

      const retryAfter = Number(res.headers.get('retry-after'));
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 30000)
        : Math.min(2000 * (2 ** (attempt - 1)), 16000);

      log(
        'ResearchAgent',
        `HTTP ${res.status}; ${Math.round(waitMs / 1000)} sn bekleniyor (${attempt}/${maxAttempts}).`,
        'WARN'
      );

      await new Promise((resolve) => setTimeout(resolve, waitMs));
    } catch (err) {
      const retryable =
        err.name === 'AbortError' ||
        err.message === 'fetch failed' ||
        err.message.startsWith('HTTP 5');

      if (!retryable || attempt === maxAttempts) {
        throw err;
      }

      const waitMs = Math.min(2000 * (2 ** (attempt - 1)), 16000);

      log(
        'ResearchAgent',
        `Bağlantı hatası; ${Math.round(waitMs / 1000)} sn sonra tekrar (${attempt}/${maxAttempts}).`,
        'WARN'
      );

      await new Promise((resolve) => setTimeout(resolve, waitMs));
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Kaynak isteği başarısız: deneme sınırı aşıldı.');
}


const TR_STOPWORDS = new Set([
  'neden', 'niçin', 'nasıl', 'nedir', 'ne', 'mi', 'mı', 'mu', 'mü', 'midir', 'mıdır',
  'kaç', 'hangi', 'kim', 'nerede', 'nereden', 'neden', 'kadar', 'için', 'ile', 've',
  'bir', 'bu', 'şu', 'o', 'çok', 'daha', 'en', 'gibi', 'olan', 'olur', 'oldu', 'var',
  'yok', 'değil', 'mi?', 'soru', 'gerçek', 'aslında', 'hakkında', 'sır', 'sırrı',
  'gizem', 'gizemi', 'hikaye', 'hikayesi'
]);

// Türkçe çekim eklerini kabaca atar: "buzun" -> "buz", "suyun" -> "su",
// "ağırdır" -> "ağır", "piramitleri" -> "piramitler"
const TR_SUFFIXES = [
  'dırlar', 'dirler', 'dur', 'dür', 'dır', 'dir', 'tır', 'tir', 'tur', 'tür',
  'nun', 'nün', 'nin', 'nın', 'lar', 'ler', 'dan', 'den', 'tan', 'ten',
  'un', 'ün', 'ın', 'in', 'da', 'de', 'ta', 'te', 'ya', 'ye', 'yi', 'yı', 'yu', 'yü',
  'a', 'e', 'i', 'ı', 'u', 'ü'
];

export function stemTr(word) {
  let stem = String(word || '').toLocaleLowerCase('tr').trim();
  for (const suffix of TR_SUFFIXES) {
    if (stem.length - suffix.length >= 3 && stem.endsWith(suffix)) {
      stem = stem.slice(0, -suffix.length);
      break;
    }
  }
  // Kaynaştırma harfi: "suy" -> "su", "arıy" -> "arı"
  if (stem.length >= 3 && stem.endsWith('y') && /[aeıioöuü]/.test(stem.charAt(stem.length - 2))) {
    stem = stem.slice(0, -1);
  }
  return stem;
}

/** Metni gövdelenmiş kelime kümesine çevirir ("balık" ≠ "bal"). */
function stemSet(text) {
  return new Set(stemSequence(text));
}

/** Gövde kelimeleri sırayla döndürür; art arda öbekleri ("deniz fener") aramak için. */
function stemSequence(text) {
  return String(text || '')
    .toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1)
    .map((word) => stemTr(word))
    .filter((word) => word.length >= 2);
}

/**
 * Bitişik gövde çiftleri ("deniz fener" gibi). Dağınık kelime tesadüflerini
 * (Nokia maddesindeki "Deniz Yeşili" + "el feneri") gerçek öbeklerden ayıran
 * anahtar sinyal budur.
 */
function stemBigrams(text) {
  const seq = stemSequence(text);
  const bigrams = new Set();
  for (let i = 0; i + 1 < seq.length; i += 1) bigrams.add(`${seq[i]} ${seq[i + 1]}`);
  return bigrams;
}

/** Konudaki bitişik anahtar kelime çiftleri (sıra korunur). */
function topicPairs(keywords) {
  const pairs = [];
  for (let i = 0; i + 1 < keywords.length; i += 1) {
    pairs.push(`${keywords[i]} ${keywords[i + 1]}`);
  }
  return pairs;
}

/** Konudan Wikipedia araması için anahtar kelimeler (soru/süs kelimeleri atılır). */
export function topicKeywords(topic) {
  return [...new Set(
    String(topic || '')
      .toLocaleLowerCase('tr')
      .replace(/[?!.:;,]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 1 && !TR_STOPWORDS.has(word))
      .map((word) => stemTr(word))
      .filter((word) => word.length >= 2)
  )];
}

export function buildSearchQuery(topic) {
  const keywords = topicKeywords(topic);
  return keywords.slice(0, 4).join(' ') || String(topic || '').trim();
}

/**
 * Arama için konunun gerçek öbeği (gövdelemeden): "Deniz feneri nasıl çalışır?"
 * → "deniz feneri". Gövdeleme aramayı bozmasın diye ilk iki kelime olduğu gibi
 * gönderilir; Wikipedia'nın kendi eşlemelemesi doğru başlığı bulur.
 */
export function buildPhraseQuery(topic) {
  const words = String(topic || '')
    .toLocaleLowerCase('tr')
    .replace(/[?!.:;,]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1 && !TR_STOPWORDS.has(word));
  return words.slice(0, 2).join(' ') || buildSearchQuery(topic);
}

/**
 * Madde/özet konuyla gerçekten ilgili mi? 0-1 arası örtüşme puanı.
 * Kelime gövdeleri karşılaştırılır: "bal" ile "balık" eşleşmez (yanlış madde riski).
 *
 * Puanlama iki sinyal taşır:
 * - Kelime örtüşmesi (ağırlık 0.8): dağınık tesadüflere düşük tavan bırakır.
 * - Bitişik öbeği (ağırlık 0.3): "deniz feneri" gibi konunun gerçek ifadesi
 *   metinde yan yana geçiyorsa güçlü kanıttır. "Deniz Yeşili" + "el feneri"
 *   ayrı ayrı geçen bir metin ("Nokia C1-00" kazası) öbeği yenemez.
 */
export function relevanceScore(topic, text) {
  const keywords = topicKeywords(topic);
  if (!keywords.length) return 0;
  const stems = stemSet(text);
  const wordRatio = keywords.filter((keyword) => stems.has(keyword)).length / keywords.length;
  const bigrams = stemBigrams(text);
  const pairHits = topicPairs(keywords).filter((pair) => bigrams.has(pair)).length;
  return Math.min(1, wordRatio * 0.8 + Math.min(1, pairHits) * 0.3);
}

/**
 * Arama sonuçlarından konuya en uygun maddeyi seçer.
 * İlk sonucu körlemesine almak tehlikeli: "Buzun sırrı ne?" sorgusu
 * "Mehmed Selim Sırrı Paşa" maddesine gidebiliyor (kelime tesadüfü).
 *
 * Kurallar:
 * 1. Konunun ANA kelimesi başlıkta geçmeli YA DA konu öbeği (ör. "deniz fener")
 *    metinde yan yana bulunmalı — yalnızca dağınık kelime örtüşmesi yetmez.
 * 2. Başlıkta konu öbeği tam geçiyorsa ekstra güven (madde adı konunun kendisi).
 */

function rankArticles(topic, candidates, minScore = 0.34) {
  const keywords = topicKeywords(topic);
  const primary = keywords[0] || '';
  const pairs = topicPairs(keywords);
  const ranked = [];

  for (const candidate of candidates || []) {
    const title = String(candidate.title || '');
    const haystack = `${title} ${candidate.snippet || ''}`;
    const titleStems = stemSet(title);
    const hayBigrams = stemBigrams(haystack);

    const primaryInTitle =
      Boolean(primary) && titleStems.has(primary);

    const pairHit = pairs.some((pair) => hayBigrams.has(pair));

    if (!primaryInTitle && !pairHit) continue;

    const score = relevanceScore(topic, haystack);
    const titlePhraseHit =
      pairs.length > 0 && stemBigrams(title).has(pairs[0]);

    const total = Math.min(
      1,
      score +
        (primaryInTitle ? 0.15 : 0) +
        (titlePhraseHit ? 0.3 : 0)
    );

    if (total < minScore) continue;

    const exactTitle =
      titleStems.size > 0 &&
      [...titleStems].join(' ') ===
        keywords.slice(0, titleStems.size).join(' ');

    const rank = (exactTitle ? 1 : 0) + total;

    ranked.push({
      ...candidate,
      score: total,
      rank
    });
  }

  return ranked.sort((a, b) => b.rank - a.rank);
}

export function pickBestArticle(topic, candidates, minScore = 0.34) {
  return rankArticles(topic, candidates, minScore)[0] || null;
}


/** Wikipedia aramasında ilk N adayı özetiyle döner. */
async function findCandidates(host, query, limit = 5) {
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: String(limit),
    srprop: 'snippet',
    format: 'json',
    origin: '*'
  });
  const data = await fetchJson(`${host}/w/api.php?${params.toString()}`);
  return (data?.query?.search || []).map((item) => ({
    title: item.title,
    snippet: String(item.snippet || '').replace(/<[^>]+>/g, ' ')
  }));
}

/** Konuyla ilgili maddeyi seçer; ilgisizse null (yanlış bilgi yazmaktansa hiç yazmamak iyidir). */

async function findArticle(host, topic) {
  const query = buildSearchQuery(topic);
  const phraseQuery = buildPhraseQuery(topic);
  const minScore = Number(process.env.RESEARCH_MIN_MATCH || 0.34);

  const batches = [await findCandidates(host, query)];

  if (phraseQuery !== query) {
    try {
      batches.push(await findCandidates(host, phraseQuery));
    } catch (error) {
      log(
        'ResearchAgent',
        `Öbek araması başarısız: ${error.message}`,
        'WARN'
      );
    }
  }

  const seen = new Set();
  const candidates = [];

  for (const candidate of batches.flat()) {
    const key = String(candidate.title || '').toLocaleLowerCase('tr');

    if (seen.has(key)) continue;

    seen.add(key);
    candidates.push(candidate);
  }

  const ranked = rankArticles(topic, candidates, minScore);

  if (!ranked.length) {
    log(
      'ResearchAgent',
      'Konuyla yeterince eşleşen Wikipedia adayı bulunamadı.',
      'WARN'
    );
    return null;
  }

  // En iyi beş adayı tam metinleriyle doğrula.
  for (const candidate of ranked.slice(0, 5)) {
    let page;

    try {
      page = await articleExtract(host, candidate.title);
    } catch (error) {
      log(
        'ResearchAgent',
        `"${candidate.title}" maddesi alınamadı: ${error.message}`,
        'WARN'
      );
      continue;
    }

    if (!page.extract || page.extract.length < 200) {
      continue;
    }

    const actualScore = relevanceScore(
      topic,
      `${page.title} ${page.extract.slice(0, 800)}`
    );

    if (actualScore < minScore) {
      log(
        'ResearchAgent',
        `"${page.title}" tam metin kontrolünden geçemedi (%${(actualScore * 100).toFixed(0)}); sıradaki aday deneniyor.`,
        'WARN'
      );
      continue;
    }

    log(
      'ResearchAgent',
      `Doğrulanmış madde: "${page.title}" (%${(actualScore * 100).toFixed(0)}).`
    );

    return page;
  }

  log(
    'ResearchAgent',
    'İlk beş Wikipedia adayı tam metin kontrolünden geçemedi.',
    'WARN'
  );

  return null;
}


/** Maddenin düz metin özetini çeker (ilk N cümle). */
async function articleExtract(host, title, sentences = 12) {
  const params = new URLSearchParams({
    action: 'query',
    prop: 'extracts',
    explaintext: '1',
    exsentences: String(sentences),
    titles: title,
    format: 'json',
    origin: '*',
    redirects: '1'
  });
  const data = await fetchJson(`${host}/w/api.php?${params.toString()}`);
  const pages = data?.query?.pages || {};
  const page = Object.values(pages)[0] || {};
  return {
    title: page.title || title,
    extract: String(page.extract || '').replace(/\s+/g, ' ').trim()
  };
}

/**
 * OpenAlex üzerinden Türkçe akademik çalışmalar arar.
 * Geri çekilmiş, özetsiz veya konuyla yeterince örtüşmeyen
 * çalışmaları kabul etmez.
 */
export async function searchOpenAlex(topic, limit = 2) {
  const clean = String(topic || '').trim();
  if (!clean) return [];

  const params = new URLSearchParams({
    search: clean,
    filter: 'language:tr',
    per_page: '10',
    select: [
      'id',
      'title',
      'doi',
      'publication_year',
      'language',
      'type',
      'is_retracted',
      'abstract_inverted_index',
      'primary_location'
    ].join(',')
  });

  const data = await fetchJson(
    `https://api.openalex.org/works?${params.toString()}`
  );

  const results = Array.isArray(data?.results) ? data.results : [];
  const minScore = Number(process.env.RESEARCH_MIN_MATCH || 0.34);

  const accepted = [];

  for (const work of results) {
    if (!work || work.is_retracted === true) continue;
    if (work.language !== 'tr') continue;

    if (!['article', 'review', 'preprint'].includes(work.type)) {
      continue;
    }

    const title = String(work.title || '').trim();
    const abstract = reconstructOpenAlexAbstract(
      work.abstract_inverted_index
    );

    if (!title || abstract.length < 300) continue;

    const score = relevanceScore(topic, `${title} ${abstract}`);

    if (score < minScore) continue;

    const doi = String(work.doi || '').trim();
    const landingPage = work.primary_location?.landing_page_url;
    const url = doi || landingPage || work.id;

    if (!url) continue;

    accepted.push({
      lang: 'tr',
      title,
      url,
      text: abstract,
      year: work.publication_year || null,
      sourceType: 'openalex',
      score
    });
  }

  accepted.sort((a, b) => b.score - a.score);

  return accepted.slice(0, Math.max(1, limit));
}
function isPreventionTopicForPrompt(topic) {
  return /korun|hazırl|önlem|güven|afet|risk azalt|deprem çanta|prevention|preparedness|protection|safety|mitigation/i
    .test(String(topic || ''));
}
export function isLowValueFact(text, sourceLang = 'tr', topic = '') {
  const value = String(text || '').toLocaleLowerCase(
    sourceLang === 'en' ? 'en' : 'tr'
  );

  const trPatterns = [
    /\bbu\s+(?:makale|çalışma|araştırma|yazı)\b/i,
    /\b(?:makalenin|çalışmanın|araştırmanın|yazının)\s+(?:amacı|konusu|kapsamı|hazırlanması|derlenmesi)\b/i,
    /\b(?:amaçlanmıştır|amaçlamaktadır|amaç edinmiştir)\b/i,
    /\b(?:bilgi vermek|bilgi sunmak|özetlemek|derlemek)\s+(?:amacıyla|için)\b/i,
    /\b(?:makalede|çalışmada|araştırmada|yazıda)\s+(?:kısaca\s+)?(?:özetlenmiştir|sunulmuştur|ele alınmıştır)\b/i,
    /\b(?:makalenin|çalışmanın|yazının)\s+(?:derlenmesini|hazırlanmasını)\b/i
  ];

  const enPatterns = [
    /\bthe\s+(?:aim|purpose)\s+of\s+(?:this|the)\s+(?:article|paper|study)\b/i,
    /\b(?:aims?\s+to|is\s+intended\s+to|was\s+conducted\s+to)\b/i,
    /\b(?:this\s+article|this\s+paper)\b/i
  ];

  // Konu korunma, hazırlık veya risk azaltma üzerine mi?
  const preventionTopic =
    /korun|hazırl|önlem|güven|afet|risk azalt|deprem çanta|prevention|preparedness|protection|safety|mitigation/i
      .test(String(topic || ''));

  const recommendationPatterns = sourceLang === 'en'
    ? [
        /\b(?:should|must|ought to)\b/i,
        /\b(?:is recommended|are recommended|is advised)\b/i
      ]
    : [
        /\b[\p{L}]+(?:malı|meli)(?:dır|dir|tır|tir)?\b/iu,
        /\b(?:önerilir|önerilmektedir|tavsiye edilir)\b/i
      ];

  const introductionPatterns = sourceLang === 'en'
    ? enPatterns
    : trPatterns;

  if (introductionPatterns.some((pattern) => pattern.test(value))) {
    return true;
  }

  // Korunma konularında uygulanabilir önerileri eleme.
  if (
    !preventionTopic &&
    recommendationPatterns.some((pattern) => pattern.test(value))
  ) {
    return true;
  }

  return false;
}


export function isExactSourceSentence(sentence, source) {
  const normalizeQuote = (value) =>
    String(value || '')
      .normalize('NFKC')
      .toLocaleLowerCase('tr')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();

  const candidate = normalizeQuote(sentence);
  const original = normalizeQuote(source);

  return Boolean(candidate) && original.includes(candidate);
}


/** Bir cümlede somut veri var mı? (sayı, yıl, yüzde, özel isim) */
function looksConcrete(sentence) {
  if (/\d/.test(sentence)) return true;
  const words = sentence.split(/\s+/);
  return words.slice(1).some((word) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}/.test(word));
}

function normalize(text) {
  return String(text || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
}

function tokenSet(text) {
  return new Set(
    normalize(text)
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 3)
  );
}

/**
 * Modelin uydurduğu bilgiyi ayıklar.
 * Kural: kelimelerin en az %45'i kaynakta geçmeli VE olgudaki sayı/tarihler
 * kaynakta bulunmalı. ("toz şeker yedirmek kanunen yasaldır" gibi uydurmalar
 * 0.30 eşiğiyle geçiyordu.)
 */
function groundedInSource(fact, sourceTokens, sourceNumbers = new Set()) {
  const tokens = tokenSet(fact);
  if (!tokens.size) return false;
  let hits = 0;
  for (const token of tokens) if (sourceTokens.has(token)) hits += 1;
  const overlap = hits / tokens.size;
  if (overlap < Number(process.env.RESEARCH_FACT_OVERLAP || 0.45)) return false;

  const numbers = String(fact).match(/\d+(?:[.,]\d+)?/g) || [];
  for (const raw of numbers) {
    const canonical = raw.replace(/\./g, '').replace(',', '.');
    if (sourceNumbers.size && !sourceNumbers.has(canonical)) return false;
  }
  return true;
}

/** LLM'nin seçtiği cümle indekslerini kaynak ve konu bağlamıyla tekrar doğrular. */
export function filterFactIndices(rawIndices, candidates, sourceText, { topic = '', sourceLang = 'tr', limit = TARGET_FACTS } = {}) {
  if (!Array.isArray(rawIndices)) return [];
  const facts = [];
  const selected = new Set();

  for (const rawIndex of rawIndices) {
    const index = Number(rawIndex);
    if (!Number.isInteger(index) || index < 0 || index >= candidates.length || selected.has(index)) continue;
    const sentence = String(candidates[index] || '');
    if (!isExactSourceSentence(sentence, sourceText)) continue;
    if (isLowValueFact(sentence, sourceLang, topic)) continue;
    selected.add(index);
    facts.push(sentence);
    if (facts.length >= limit) break;
  }
  return facts;
}

/**
 * Kaynak metinden somut, doğrulanabilir olgular çıkarır.
 * Model kullanılamazsa cümle seçme yedeği devreye girer.
 */

export async function extractFacts(
  source,
  topic = '',
  limit = TARGET_FACTS,
  sourceLang = 'tr'
) {
  const text = String(source || '').replace(/\s+/g, ' ').trim();
  if (!text) return [];

  // Önce kaynakta gerçekten bulunan cümleleri hazırla.
  const candidates = [];
  const seen = new Set();

  for (const item of splitSentences(text)) {
    const sentence = String(item || '').replace(/\s+/g, ' ').trim();
    const words = sentence.split(' ').filter(Boolean).length;

    if (words < 6 || words > 32) continue;
    if (isLowValueFact(sentence, sourceLang, topic)) continue;
    if (!isExactSourceSentence(sentence, text)) continue;

    const key = normalize(sentence);

    if (seen.has(key)) continue;

    seen.add(key);
    candidates.push(sentence);

    if (candidates.length >= 40) break;
  }

  if (!candidates.length) return [];

  try {
    const raw = await askLLM({
      system:
        'Sen bir araştırma editörüsün. Yeni bilgi üretmezsin. ' +
        'Yalnızca verilen numaralı kaynak cümlelerinden seçim yaparsın. ' +
        'Cümleleri yeniden yazmaz, değiştirmez veya birleştirmezsin. ' +
        'Yalnızca JSON döndürürsün.',

      prompt: [
        `Konu: "${topic}"`,
        '',
        `En fazla ${limit} kaynak cümlesi seç.`,
        'Kurallar:',
        '- Yalnızca konuyla doğrudan ilgili cümleleri seç.',
        '- Bilimsel bulgu, neden-sonuç, ölçüm, yöntem ve somut bilgi içerenleri tercih et.',
        '- Makale amacı ve tanıtımını seçme.',
        isPreventionTopicForPrompt(topic)
          ? '- Konu korunma veya hazırlık ise kaynakta bulunan uygulanabilir önerileri seçebilirsin.'
          : '- Genel tavsiye cümleleri yerine somut bulgu ve neden-sonuç bilgilerini tercih et.',
        '- Anlamlı bilgi yoksa hiçbir cümle seçme.',
        '- Cümleleri yeniden yazma; sadece numaralarını döndür.',
        '',
        'Numaralı kaynak cümleleri:',
        ...candidates.map((sentence, index) => `${index}: ${sentence}`),
        '',
        'JSON biçimi:',
        '{"indices":[0,2]}'
      ].join('\n'),

      json: true,
      temperature: 0.1,
      numPredict: Math.min(400, 160 + limit * 25)
    });

    if (Array.isArray(raw?.indices)) {
      const facts = filterFactIndices(raw.indices, candidates, text, {
        topic,
        sourceLang,
        limit
      });
      log(
        'ResearchAgent',
        `Kaynak cümlelerinden ${facts.length} birebir olgu seçildi.`
      );
      return facts;
    }
  } catch (err) {
    log(
      'ResearchAgent',
      `Cümle seçme modeli kullanılamadı (${err.message}); kaynak cümleleri yedek olarak seçiliyor.`,
      'WARN'
    );
  }

  // LLM kullanılamazsa yalnızca kaynak cümlelerinden seçim yap.
  const concrete = candidates.filter(looksConcrete);
  const remaining = candidates.filter((sentence) => !looksConcrete(sentence));

  return [...concrete, ...remaining].slice(0, limit);
}


/** Kaynakları yalnızca gerçekten seçilmiş olgular varsa sonuç paketine alır. */
export function buildEvidenceBundle(collected = [], factsPerSource = [], limit = TARGET_FACTS) {
  const sources = [];
  const facts = [];
  const factRecords = [];
  const seenFacts = new Set();

  for (let index = 0; index < collected.length && facts.length < limit; index += 1) {
    const item = collected[index];
    const uniqueFacts = [...new Set((factsPerSource[index] || []).map((fact) => String(fact || '').trim()).filter(Boolean))]
      .filter((fact) => !seenFacts.has(normalize(fact)));
    if (!uniqueFacts.length) continue;

    const sourceId = `source_${String(sources.length + 1).padStart(2, '0')}`;
    const source = {
      id: sourceId,
      lang: item.lang,
      title: item.title,
      url: item.url,
      sourceType: item.sourceType || 'reference'
    };
    sources.push(source);

    for (const fact of uniqueFacts) {
      if (facts.length >= limit) break;
      const key = normalize(fact);
      if (seenFacts.has(key)) continue;
      seenFacts.add(key);
      facts.push(fact);
      factRecords.push({
        id: `fact_${String(factRecords.length + 1).padStart(2, '0')}`,
        fact,
        sourceId,
        sourceUrl: source.url
      });
    }
  }

  const summary = sources
    .map((source) => {
      const item = collected.find((candidate) => candidate.url === source.url && candidate.title === source.title);
      return `[${String(source.lang || '').toUpperCase()} · ${source.title}]\n${item?.text || ''}`;
    })
    .join('\n\n')
    .slice(0, MAX_SOURCE_CHARS);

  return { summary, facts, factRecords, sources };
}

/**
 * Konu hakkında kaynak metin ve doğrulanabilir olgular toplar.
 * Ağ yoksa boş sonuç döner; senaryo bilgi olmadan da yazılabilir.
 */
export class ResearchAgent {
  /** @returns {Promise<{summary:string,title:string,source:string,facts:string[],sources:Array}>} */
  async research(topic, { category = '', contentMode = 'factual_explainer' } = {}) {
    const clean = String(topic || '').trim();
    const empty = { summary: '', title: '', source: '', facts: [], sources: [] };
    if (!clean) return empty;

    if (process.env.RESEARCH_ENABLED === '0') {
      log('ResearchAgent', 'Araştırma kapalı (RESEARCH_ENABLED=0).');
      return empty;
    }

    const collected = [];
    const minScore = Number(process.env.RESEARCH_MIN_MATCH || 0.34);

    // Özet de konuyla örtüşüyor mu? (madde doğru başlıkta ama yanlış konuda olabilir)
    const accept = (lang, host, page) => {
      const haystack = `${page.title} ${page.extract.slice(0, 800)}`;
      const score = relevanceScore(clean, haystack);
      if (score < minScore) {
        log(
          'ResearchAgent',
          `"${page.title}" maddesi konuyla örtüşmüyor (%${(score * 100).toFixed(0)}); atlandı.`,
          'WARN'
        );
        return;
      }
      collected.push({
        lang,
        title: page.title,
        url: `${host}/wiki/${encodeURIComponent(page.title.replace(/\s+/g, '_'))}`,
        text: page.extract
      });
    };

    
// Türkçe ve İngilizce kaynakları birbirinden bağımsız dene.
try {
 const tr = await findArticle(WIKI.tr, clean);

if (tr?.extract) {
  accept('tr', WIKI.tr, tr);
}
} catch (err) {
  log(
    'ResearchAgent',
    `Türkçe kaynak alınamadı: ${err.message}. İngilizce kaynak denenecek.`,
    'WARN'
  );
}

const shouldTryEnglish =
  !collected.length || collected[0].text.length < 400;

if (shouldTryEnglish) {
  try {
    const en = await findArticle(WIKI.en, clean);

if (en?.extract && en.extract.length > 200) {
  accept('en', WIKI.en, en);
}
  } catch (err) {
    log(
      'ResearchAgent',
      `İngilizce kaynak da alınamadı: ${err.message}`,
      'WARN'
    );
  }
}


    // Akademik arama konu türüne göre yönlendirilir; her konuya OpenAlex yüklenmez.
    const academicAllowed = /bilim|teknoloji|sağlık|hayvan|tarih|bilgi/i.test(`${category} ${contentMode}`);
    if (academicAllowed) {
      try {
        const academicSources = await searchOpenAlex(clean, 2);
        for (const item of academicSources) {
          const alreadyExists = collected.some((source) => normalize(source.title) === normalize(item.title));
          if (!alreadyExists) collected.push(item);
        }
        log('ResearchAgent', `OpenAlex: ${academicSources.length} akademik kaynak bulundu.`);
      } catch (err) {
        log('ResearchAgent', `OpenAlex araması başarısız: ${err.message}`, 'WARN');
      }
    }

    if (!collected.length) {
      log('ResearchAgent', 'Wikipedia maddesi bulunamadı, araştırma atlandı.', 'WARN');
      return { ...empty, sources: [] };
    }

    const factsPerSource = [];

    for (const item of collected) {
      const sourceFacts = await extractFacts(
        item.text,
        clean,
        Math.max(3, Math.ceil(TARGET_FACTS / collected.length)),
        item.lang
      );
      factsPerSource.push(sourceFacts);
      log(
        'ResearchAgent',
        `${item.sourceType === 'openalex' ? 'OpenAlex' : `Wikipedia ${item.lang.toUpperCase()}`} | ${item.title}: ${sourceFacts.length} olgu.`
      );
    }

    const evidence = buildEvidenceBundle(collected, factsPerSource);
    if (!evidence.facts.length) {
      log('ResearchAgent', 'Seçilen kaynaklardan güvenilir olgu çıkarılamadı; kaynaklar senaryoya aktarılmadı.', 'WARN');
      return empty;
    }

    log(
      'ResearchAgent',
      `Araştırma: ${evidence.sources.length} olgu destekleyen kaynak, ${evidence.summary.length} karakter, ${evidence.facts.length} olgu.`
    );

    return {
      summary: evidence.summary,
      title: evidence.sources[0].title,
      source: evidence.sources[0].url,
      facts: evidence.facts,
      factRecords: evidence.factRecords,
      sources: evidence.sources
    };
  }
}
