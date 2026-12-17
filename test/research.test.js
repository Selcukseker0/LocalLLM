import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildSearchQuery,
  buildEvidenceBundle,
  filterFactIndices,
  pickBestArticle,
  relevanceScore,
  isLowValueFact,
  isExactSourceSentence,
  reconstructOpenAlexAbstract,
  stemTr,
  topicKeywords
} from '../src/agents/ResearchAgent.js';

// Gerçek olay: "Buzun sırrı ne?" konusu Wikipedia'da "Mehmed Selim Sırrı Paşa"
// maddesine gidiyordu; senaryo bambaşka bir konuda yazılıyordu.
test('soru kelimeleri arama sorgusundan temizlenir', () => {
  assert.equal(buildSearchQuery('Buzun sırrı ne?'), 'buz');
  assert.deepEqual(topicKeywords('Buzun sırrı ne?'), ['buz']);
  assert.ok(buildSearchQuery('Mısır piramitleri nasıl yapıldı?').startsWith('mısır'));
});

test('Türkçe çekim ekleri gövdeye indirilir', () => {
  assert.equal(stemTr('buzun'), 'buz');
  assert.equal(stemTr('suyun'), 'su');
  assert.equal(stemTr('kediler'), 'kedi');
  assert.equal(stemTr('ağırdır'), 'ağır');
});

test('konuyla ilgisiz madde seçilmez (kelime tesadüfü)', () => {
  const wrong = [{ title: 'Mehmed Selim Sırrı Paşa', snippet: 'Sırrı Paşa Osmanlı devlet adamıdır.' }];
  assert.equal(pickBestArticle('Buzun sırrı ne?', wrong), null);
});

test('doğru madde seçilir', () => {
  const candidates = [
    { title: 'Buzul', snippet: 'Buzullar binlerce yılda oluşur.' },
    { title: 'Buz', snippet: 'Su 0 derecenin altında donarak buzu oluşturur.' }
  ];
  assert.equal(pickBestArticle('Buzun sırrı ne?', candidates)?.title, 'Buz');
  assert.equal(
    pickBestArticle('Bal neden bozulmaz?', [{ title: 'Balık', snippet: 'Suda yaşayan hayvan.' }]),
    null,
    'bal ≠ balık'
  );
  assert.equal(
    pickBestArticle('Bal neden bozulmaz?', [{ title: 'Bal', snippet: 'Arıların ürettiği tatlı madde.' }])?.title,
    'Bal'
  );
});

test('alaka puanı 0-1 arasında ve örtüşmeyle artar', () => {
  const relevant = relevanceScore('Buzun sırrı ne?', 'Su donduğunda buz oluşur.');
  const irrelevant = relevanceScore('Buzun sırrı ne?', 'Osmanlı devlet adamı paşa.');
  assert.ok(relevant > irrelevant);
  assert.ok(relevant <= 1 && irrelevant >= 0);
});

// Gerçek olay: "Deniz feneri nasıl çalışır?" konusu Wikipedia'dan "Nokia C1-00"
// maddesini seçiyordu; maddedeki "Deniz Yeşili" (renk), "el feneri" ve "çalışır"
// kelimeleri dağınık tesadüfle %100 örtüşme veriyordu.
test('dağınık kelime tesadüfleri gerçek öbeği yenemez', () => {
  const nokia = {
    title: 'Nokia C1-00',
    snippet: 'Düşük fiyatlı GSM cep telefonudur. Orta Mavi, Kırmızı, Açık Gri, Deniz Yeşili '
      + 'renklerinde sunuldu. Kullanışlı bir el feneri ile birlikte geldi ve iki SIM kart ile çalışır.'
  };
  const lighthouse = {
    title: 'Deniz feneri',
    snippet: 'Deniz feneri, kıyı boyunca gemilere yol gösteren yapıdır. Işık kaynağı sayesinde '
      + 'denizciler güvenle seyreder ve düzenli olarak çalışır.'
  };
  // Sıradan bağımsız: doğru madde her zaman kazanmalı
  assert.equal(pickBestArticle('Deniz feneri nasıl çalışır?', [nokia, lighthouse])?.title, 'Deniz feneri');
  assert.equal(pickBestArticle('Deniz feneri nasıl çalışır?', [lighthouse, nokia])?.title, 'Deniz feneri');
  // Yalnızca tesadüf yığını olan aday tek başına bile seçilemez
  assert.equal(pickBestArticle('Deniz feneri nasıl çalışır?', [nokia]), null);
});

// Gerçek olay 2: "Deniz feneri nasıl çalışır?" için genel "Deniz feneri" maddesi
// yerine Estonya'daki "Keri Deniz Feneri" seçiliyordu (puan eşitliğinde sıra
// belirliyordu). Başlık konunun kendisiyse açık ara kazanmalı.
test('başlık konunun kendisiyse kapsayıcı başlıkları yener', () => {
  const keri = {
    title: 'Keri Deniz Feneri',
    snippet: 'Keri Deniz Feneri, Finlandiya Körfezi\'nde Keri Adası\'nda bulunan bir deniz feneridir. '
      + 'Fener 1858 yılında inşa edilmiştir ve otomatik olarak çalışır.'
  };
  const general = {
    title: 'Deniz feneri',
    snippet: 'Deniz feneri, gemilere yol gösteren ve nasıl çalıştığı merak edilen yapıdır. '
      + 'Düzenli olarak çalışır.'
  };
  assert.equal(pickBestArticle('Deniz feneri nasıl çalışır?', [keri, general])?.title, 'Deniz feneri');
  assert.equal(pickBestArticle('Deniz feneri nasıl çalışır?', [general, keri])?.title, 'Deniz feneri');
  // Konu belirli feneri soruyorsa o kazanmalı
  assert.equal(pickBestArticle('Keri deniz feneri nerede?', [general, keri])?.title, 'Keri Deniz Feneri');
});
test('OpenAlex ters indeks özeti doğru sırayla metne dönüştürülür', () => {
  const abstract = {
    'Water': [0],
    'freezes': [1],
    'at': [2],
    'zero': [3],
    'degrees.': [4]
  };

  assert.equal(
    reconstructOpenAlexAbstract(abstract),
    'Water freezes at zero degrees.'
  );

  assert.equal(reconstructOpenAlexAbstract(null), '');
  assert.equal(reconstructOpenAlexAbstract({}), '');
});

test('makale amacı ve kaynak tanıtımı olgu olarak kabul edilmez', () => {
  assert.equal(
    isLowValueFact(
      'Bu makalede deprem hakkında bilgi vermek amaçlanmıştır.'
    ),
    true
  );

  assert.equal(
    isLowValueFact(
      'Depremden korunma yöntemleri makalede kısaca özetlenmiştir.'
    ),
    true
  );

  assert.equal(
    isLowValueFact(
      'Deprem şiddeti ve büyüklüğünün karıştırılması yazının derlenmesini gerektirmiştir.'
    ),
    true
  );

  assert.equal(
    isLowValueFact(
      'Türkiye’de depremler farklı fay hatları üzerinde meydana gelir.'
    ),
    false
  );

  assert.equal(
    isLowValueFact(
      'The aim of this study is to review earthquake preparedness.',
      'en'
    ),
    true
  );
});

test('olgu cümlesi kaynakta birebir bulunmalıdır', () => {
  const source =
    'Depremler yer kabuğundaki fay hatlarında meydana gelir. ' +
    'Sarsıntının şiddeti Mercalli ölçeğiyle değerlendirilir.';

  assert.equal(
    isExactSourceSentence(
      'Depremler yer kabuğundaki fay hatlarında meydana gelir.',
      source
    ),
    true
  );

  assert.equal(
    isExactSourceSentence(
      'Depremler yer kabuğundaki bütün fay hatlarını harekete geçirir.',
      source
    ),
    false
  );

  assert.equal(isExactSourceSentence('', source), false);
});


test('korunma önerisi son fact filtresinde de topic bağlamıyla tutulur', () => {
  const advice = 'Modern ve depreme dayanıklı binalar inşa edilmelidir.';
  assert.deepEqual(
    filterFactIndices([0], [advice], advice, { topic: 'depremden korunma yöntemleri', sourceLang: 'tr' }),
    [advice]
  );
  assert.deepEqual(
    filterFactIndices([0], [advice], advice, { topic: 'deprem', sourceLang: 'tr' }),
    []
  );
});

test('kaynakta olgu yoksa senaryoya kaynak olarak eklenmez ve fact-source bağları korunur', () => {
  const bundle = buildEvidenceBundle(
    [
      { lang: 'tr', title: 'Uygun kaynak', url: 'https://example.org/primary', text: 'Kaynakta desteklenen içerik.' },
      { lang: 'tr', title: 'Olgu çıkmayan kaynak', url: 'https://example.org/empty', text: 'Alakasız kaynak metni.' }
    ],
    [
      ['Deprem öncesinde dolaplar duvara sabitlenmelidir.'],
      []
    ]
  );

  assert.equal(bundle.sources.length, 1);
  assert.equal(bundle.sources[0].title, 'Uygun kaynak');
  assert.equal(bundle.summary.includes('Olgu çıkmayan kaynak'), false);
  assert.deepEqual(bundle.facts, ['Deprem öncesinde dolaplar duvara sabitlenmelidir.']);
  assert.equal(bundle.factRecords[0].sourceId, bundle.sources[0].id);
  assert.equal(bundle.factRecords[0].sourceUrl, 'https://example.org/primary');
});

test('öneriler konu türüne göre filtrelenir', () => {
  const recommendation =
    'Modern ve depreme dayanıklı binalar inşa edilmelidir.';

  assert.equal(
    isLowValueFact(recommendation, 'tr', 'deprem'),
    true
  );

  assert.equal(
    isLowValueFact(
      recommendation,
      'tr',
      'depremden korunma yöntemleri'
    ),
    false
  );

  assert.equal(
    isLowValueFact(
      'Hasarlı ve dayanıksız binalar güçlendirilmeli veya yıkılmalıdır.',
      'tr',
      'depremden korunma'
    ),
    false
  );
});
