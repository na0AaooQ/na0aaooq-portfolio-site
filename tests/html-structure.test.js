const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT_DIR = path.resolve(__dirname, '..');

const HTML_PAGES = [
  { path: 'index.html', lang: 'ja' },
  { path: 'about.html', lang: 'ja' },
  { path: 'products.html', lang: 'ja' },
  { path: 'news.html', lang: 'ja' },
  { path: 'contact.html', lang: 'ja' },
  { path: 'privacy.html', lang: 'ja' },
  { path: 'usage.html', lang: 'ja' },
  { path: 'disclaimer.html', lang: 'ja' },
  { path: 'sitemap.html', lang: 'ja' },
  { path: '404.html', lang: 'ja' },
  { path: 'en/index.html', lang: 'en' },
  { path: 'en/about.html', lang: 'en' },
  { path: 'en/products.html', lang: 'en' },
  { path: 'en/news.html', lang: 'en' },
  { path: 'en/contact.html', lang: 'en' },
  { path: 'en/privacy.html', lang: 'en' },
  { path: 'en/usage.html', lang: 'en' },
  { path: 'en/disclaimer.html', lang: 'en' },
  { path: 'en/sitemap.html', lang: 'en' }
];

const REQUIRED_OGP_PROPERTIES = ['og:title', 'og:description', 'og:type', 'og:url', 'og:image'];

function readHtml(relativePath) {
  const filePath = path.join(ROOT_DIR, relativePath);

  assert.ok(fs.existsSync(filePath), `${relativePath} should exist`);

  return fs.readFileSync(filePath, 'utf8');
}

function getAttribute(tag, attributeName) {
  const pattern = new RegExp(`${attributeName}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i');
  const match = pattern.exec(tag);

  return match ? match[2] || match[3] || '' : '';
}

function getAttributeValues(html, attributeName) {
  const values = [];
  const pattern = new RegExp(`${attributeName}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'gi');
  let match = pattern.exec(html);

  while (match) {
    values.push(match[2] || match[3] || '');
    match = pattern.exec(html);
  }

  return values;
}

function isExternalReference(reference) {
  return /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(reference);
}

function removeQueryAndHash(reference) {
  return reference.split(/[?#]/)[0].trim();
}

function resolveLocalReference(reference, sourceHtmlPath) {
  const cleanReference = removeQueryAndHash(reference);

  if (
    !cleanReference ||
    cleanReference.startsWith('#') ||
    isExternalReference(cleanReference) ||
    /^(?:mailto|tel|javascript|data):/i.test(cleanReference)
  ) {
    return null;
  }

  if (cleanReference === '/') {
    return path.join(ROOT_DIR, 'index.html');
  }

  if (cleanReference.startsWith('/')) {
    return path.join(ROOT_DIR, cleanReference.slice(1));
  }

  const sourceDirectory = path.dirname(path.join(ROOT_DIR, sourceHtmlPath));
  const resolvedPath = path.resolve(sourceDirectory, cleanReference);

  if (cleanReference.endsWith('/')) {
    return path.join(resolvedPath, 'index.html');
  }

  return resolvedPath;
}

function assertMetaTagExists(html, name, htmlPath) {
  const pattern = new RegExp(`<meta\\b(?=[^>]*\\bname=["']${name}["'])[^>]*>`, 'i');

  assert.match(html, pattern, `${htmlPath} should include meta name="${name}"`);
}

function assertOgpPropertyExists(html, property, htmlPath) {
  const pattern = new RegExp(`<meta\\b(?=[^>]*\\bproperty=["']${property}["'])[^>]*>`, 'i');

  assert.match(html, pattern, `${htmlPath} should include ${property}`);
}

function assertLocalCssAndJsReferencesExist(html, htmlPath) {
  const references = [...getAttributeValues(html, 'href'), ...getAttributeValues(html, 'src')];
  const localCssAndJsReferences = references
    .map((reference) => ({
      reference,
      localPath: resolveLocalReference(reference, htmlPath)
    }))
    .filter(({ localPath }) => localPath && /\.(?:css|js)$/i.test(localPath));

  assert.ok(localCssAndJsReferences.length > 0, `${htmlPath} should reference local CSS or JS`);

  for (const { reference, localPath } of localCssAndJsReferences) {
    assert.ok(
      fs.existsSync(localPath),
      `${htmlPath} should reference an existing local CSS/JS file: ${reference}`
    );
  }
}

for (const page of HTML_PAGES) {
  test(`${page.path} has required HTML metadata and local assets`, () => {
    const html = readHtml(page.path);
    const htmlTagPattern = new RegExp(`<html\\s+[^>]*lang=["']${page.lang}["']`, 'i');
    const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(html);
    const canonicalMatch = /<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i.exec(html);

    assert.match(html, htmlTagPattern, `${page.path} should use lang="${page.lang}"`);
    assert.ok(titleMatch, `${page.path} should include a title`);
    assert.notEqual(titleMatch[1].trim(), '', `${page.path} should include a non-empty title`);
    assertMetaTagExists(html, 'description', page.path);
    assert.ok(canonicalMatch, `${page.path} should include a canonical link`);
    assert.notEqual(
      getAttribute(canonicalMatch[0], 'href').trim(),
      '',
      `${page.path} canonical href should not be empty`
    );

    for (const property of REQUIRED_OGP_PROPERTIES) {
      assertOgpPropertyExists(html, property, page.path);
    }

    assertLocalCssAndJsReferencesExist(html, page.path);
  });
}

test('About pages provide aligned Nanahoshi supporter artwork', () => {
  const japaneseAboutPage = readHtml('about.html');
  const englishAboutPage = readHtml('en/about.html');
  const imageFileName = 'kokoro-mimamori-kun-chan-close-friends.png';
  const originalIllustrationFileName = 'kokoro-mimamori-illustration.jpg';
  const originalPostUrl = 'https://x.com/nana_uranai/status/2075578479094153224';
  const profileUrl = 'https://x.com/nana_uranai';
  const noteSection = '<section class="note-articles-section">';

  assert.ok(japaneseAboutPage.includes('<h3>応援イラスト</h3>'));
  assert.ok(
    japaneseAboutPage.includes(
      '「こころみまもり」の活動を応援してくださっている方々からいただいたイラストをご紹介します。'
    )
  );
  assert.ok(englishAboutPage.includes('<h3>Supporter Artwork</h3>'));
  assert.ok(
    englishAboutPage.includes(
      'Here are illustrations kindly created by people who support the Kokoro Mimamori initiative.'
    )
  );

  assert.ok(japaneseAboutPage.includes(`src="assets/img/kokoro-mimamori/${imageFileName}"`));
  assert.ok(englishAboutPage.includes(`src="../assets/img/kokoro-mimamori/${imageFileName}"`));
  assert.ok(
    japaneseAboutPage.includes(
      'alt="「こころみまもりくん」と「こころみまもりちゃん」が仲良く手をつないでいる手描きイラスト"'
    )
  );
  assert.ok(
    englishAboutPage.includes(
      'alt="Hand-drawn illustration of Kokoro Mimamori-kun and Kokoro Mimamori-chan holding hands as close friends"'
    )
  );

  for (const html of [japaneseAboutPage, englishAboutPage]) {
    assert.ok(html.includes(`href="${originalPostUrl}"`));
    assert.ok(html.includes(`href="${profileUrl}"`));
    assert.ok(
      html.indexOf(originalIllustrationFileName) < html.indexOf(imageFileName),
      'the new illustration should follow the existing illustration'
    );
    assert.ok(
      html.indexOf(imageFileName) < html.indexOf(noteSection),
      'the new illustration should precede the related note articles'
    );

    for (const illustrationFileName of [originalIllustrationFileName, imageFileName]) {
      const imageIndex = html.indexOf(illustrationFileName);
      const buttonStartIndex = html.lastIndexOf('<button', imageIndex);
      const buttonEndIndex = html.indexOf('</button>', imageIndex);

      assert.ok(imageIndex >= 0, `${illustrationFileName} should be present`);
      assert.ok(buttonStartIndex >= 0, `${illustrationFileName} should be in a button`);
      assert.ok(
        buttonEndIndex > imageIndex,
        `${illustrationFileName} button should close after image`
      );
      assert.ok(
        html.slice(buttonStartIndex, buttonEndIndex).includes('data-image-modal-trigger'),
        `${illustrationFileName} should open the existing image modal`
      );
    }

    const ids = getAttributeValues(html, 'id').filter(Boolean);
    assert.equal(
      new Set(ids).size,
      ids.length,
      'About page should not include duplicate id attributes'
    );
  }
});

test('English top page provides products and news previews in the Japanese top page sequence', () => {
  const englishTopPage = readHtml('en/index.html');
  const productsIndex = englishTopPage.indexOf('<h2>Products</h2>');
  const aboutIndex = englishTopPage.indexOf('<h2>About the Developer</h2>');
  const newsIndex = englishTopPage.indexOf('<h2>News</h2>');

  assert.ok(productsIndex >= 0, 'en/index.html should include a Products section');
  assert.ok(aboutIndex >= 0, 'en/index.html should include an About the Developer section');
  assert.ok(newsIndex >= 0, 'en/index.html should include a News section');
  assert.ok(productsIndex < aboutIndex, 'Products should appear before About the Developer');
  assert.ok(aboutIndex < newsIndex, 'About the Developer should appear before News');
  assert.ok(
    englishTopPage.includes('id="top-products-list"'),
    'en/index.html should include the top products list'
  );
  assert.ok(
    englishTopPage.includes('id="top-news-list"'),
    'en/index.html should include the top news list'
  );
  assert.ok(
    englishTopPage.includes(
      'href="products.html" class="button button-secondary">View all products'
    ),
    'en/index.html should link to all products'
  );
  assert.ok(
    englishTopPage.includes('href="news.html" class="button button-secondary">View all news'),
    'en/index.html should link to all news'
  );
  assert.doesNotMatch(
    englishTopPage,
    /<h2>Selected Work<\/h2>/,
    'en/index.html should not retain the Selected Work section'
  );
  assert.ok(
    englishTopPage.includes('../assets/data/en/products-data.js'),
    'en/index.html should load English product data'
  );
  assert.ok(
    englishTopPage.includes('../assets/data/en/news-data.js'),
    'en/index.html should load English news data'
  );
});

test('Home pages embed the Kokoro Mimamori vision video after the mission cards', () => {
  const pages = [
    {
      file: 'index.html',
      title: '「こころみまもり」理念紹介動画',
      description: '「こころみまもり」が目指す社会や、大切にしている想いをご紹介します。',
      privacy:
        '動画の埋め込みには、YouTubeのプライバシー強化モードを使用しています。動画プレーヤーの読み込み時には、再生前でもYouTubeに接続します。',
      fallback: '動画が表示されない場合は、YouTubeで直接ご覧ください。'
    },
    {
      file: 'en/index.html',
      title: 'The Vision Behind Kokoro Mimamori',
      description:
        'This video introduces the society Kokoro Mimamori aims to help create and the values behind our work.',
      privacy:
        "This embedded video uses YouTube's privacy-enhanced mode. The player connects to YouTube when it loads, even before playback.",
      subtitles:
        "This video is narrated in Japanese. You can enable English subtitles using YouTube's captions and auto-translate features, when available.",
      fallback: 'If the video does not appear, please watch it directly on YouTube.'
    }
  ];

  for (const { file, title, description, privacy, subtitles, fallback } of pages) {
    const html = readHtml(file);
    const mission = html.match(/<section class="mission">[\s\S]*?<\/section>/);
    assert.ok(mission, file);
    assert.ok(
      mission.index + mission[0].length < html.indexOf('<section class="products-preview">'),
      file
    );

    const cardsAndVideo = mission[0].match(
      /<div class="mission-cards">([\s\S]*?)<\/div>\s*<div class="mission-video">([\s\S]*?)<\/div>/
    );
    assert.ok(cardsAndVideo, file);
    assert.equal((cardsAndVideo[1].match(/<\/article>/g) || []).length, 3, file);
    assert.doesNotMatch(cardsAndVideo[1], /<iframe\b/, file);

    const video = cardsAndVideo[2];
    const [iframe] = video.match(/<iframe\b[^>]*>/g) || [];
    assert.ok(iframe, file);
    assert.equal(
      getAttribute(iframe, 'src'),
      'https://www.youtube-nocookie.com/embed/U7txfb8YN-4?origin=https%3A%2F%2Fportfolio.na0aaooq.com',
      file
    );
    assert.equal(getAttribute(iframe, 'title'), title, file);
    assert.equal(getAttribute(iframe, 'loading'), 'lazy', file);
    assert.equal(getAttribute(iframe, 'referrerpolicy'), 'strict-origin-when-cross-origin', file);
    assert.match(iframe, /\sallowfullscreen(?=[\s>])/, file);
    assert.doesNotMatch(getAttribute(iframe, 'allow'), /\bautoplay\b/, file);
    assert.ok(video.includes('<h3>' + title + '</h3>'), file);
    assert.ok(video.includes('<p>' + description + '</p>'), file);
    assert.ok(video.includes('<p>' + privacy + '</p>'), file);
    if (subtitles) {
      assert.ok(video.includes('<p>' + subtitles + '</p>'), file);
    }
    const link = video.match(/(<a\b[^>]*>)([^<]+)<\/a>/);
    assert.ok(link, file);
    assert.equal(getAttribute(link[1], 'href'), 'https://youtu.be/U7txfb8YN-4', file);
    assert.equal(getAttribute(link[1], 'target'), '_blank', file);
    assert.equal(getAttribute(link[1], 'rel'), 'noopener noreferrer', file);
    assert.equal(link[2], fallback, file);
  }
});

test('About pages use the agreed Kokoro Mimamori-kun introduction', () => {
  const descriptions = {
    'about.html': [
      '「こころみまもりくん」は、人の心をそっと守る「盾」をイメージしたキャラクターです。',
      'やさしさ、あたたかさ、かわいらしさ、素朴さを大切にしているキャラクターです。',
      '誰かを責めるのではなく、少しでも安心して言葉と向き合えるよう、そっとお支えする「こころみまもり」の考え方を表しています。'
    ],
    'en/about.html': [
      "Kokoro Mimamori-kun is inspired by a shield that gently protects people's hearts.",
      'He embodies kindness, warmth, cuteness, and simplicity.',
      'He reflects Kokoro Mimamori’s belief in gently supporting people as they engage with words with a little more peace of mind, rather than blaming anyone.'
    ]
  };

  for (const [file, expected] of Object.entries(descriptions)) {
    const content = readHtml(file).match(/<div class="kokoro-character-content">([\s\S]*?)<\/div>/);
    assert.ok(content, file);
    const paragraphs = Array.from(content[1].matchAll(/<p>([\s\S]*?)<\/p>/g), (match) =>
      match[1].trim()
    );
    assert.deepEqual(paragraphs, expected, file);
  }
});

test('Home, Products, and News pages load the localized data and Home styles at the update version', () => {
  const version = '?v=20261229-portfolio-kokoro-update';

  for (const prefix of ['', 'en/']) {
    const assets = prefix ? '../assets/' : 'assets/';
    const data = assets + 'data/' + prefix;
    const home = readHtml(prefix + 'index.html');
    const products = readHtml(prefix + 'products.html');
    const news = readHtml(prefix + 'news.html');

    for (const html of [home, products]) {
      assert.deepEqual(
        getAttributeValues(html, 'src').filter((src) => /\/products-data\.js(?:[?#]|$)/.test(src)),
        [data + 'products-data.js' + version]
      );
    }
    for (const html of [home, news]) {
      assert.deepEqual(
        getAttributeValues(html, 'src').filter((src) => /\/news-data\.js(?:[?#]|$)/.test(src)),
        [data + 'news-data.js' + version]
      );
    }
    assert.deepEqual(
      getAttributeValues(home, 'href').filter((href) => /\/style\.css(?:[?#]|$)/.test(href)),
      [assets + 'css/style.css' + version]
    );
  }
});

test('Products pages provide the Kokoro Mimamori explanation and inquiry path before the product list', () => {
  const japaneseProductsPage = readHtml('products.html');
  const englishProductsPage = readHtml('en/products.html');

  assert.ok(
    japaneseProductsPage.includes(
      '人の心をそっと守る仕組みづくりの一環として、「こころみまもり」シリーズを中心に、アプリやプロダクトを開発しています。'
    )
  );
  assert.ok(
    japaneseProductsPage.includes(
      '「こころみまもり」とは、人の心をそっと守るための、やさしいコミュニケーションを支えるアプリ・プロダクトの総称です。'
    )
  );
  assert.ok(
    japaneseProductsPage.includes(
      '<a href="about.html" target="_blank" rel="noopener noreferrer">開発者について</a>'
    )
  );
  assert.ok(
    japaneseProductsPage.includes(
      '<a href="contact.html" class="button button-primary products-intro__cta">お仕事・取材のご相談はこちら</a>'
    )
  );
  assert.ok(
    japaneseProductsPage.indexOf('products-intro-section') <
      japaneseProductsPage.indexOf('products-list-section')
  );

  assert.ok(
    englishProductsPage.includes(
      'I develop apps and products centered on the “Kokoro Mimamori” series, with the aim of supporting people’s emotional well-being through gentler communication.'
    )
  );
  assert.ok(
    englishProductsPage.includes(
      '“Kokoro Mimamori” is the collective name for a series of apps and products designed to support gentler communication and help reduce emotional harm.'
    )
  );
  assert.ok(
    englishProductsPage.includes(
      '<a href="about.html" target="_blank" rel="noopener noreferrer">About</a>'
    )
  );
  assert.ok(
    englishProductsPage.includes(
      '<a href="contact.html" class="button button-primary products-intro__cta">Work &amp; Media Inquiries</a>'
    )
  );
  assert.ok(
    englishProductsPage.indexOf('products-intro-section') <
      englishProductsPage.indexOf('<section class="section">')
  );
});

test('Products pages provide accessible, source-driven theme filtering without adding it to top pages', () => {
  const japaneseProductsPage = readHtml('products.html');
  const englishProductsPage = readHtml('en/products.html');
  const japaneseTopPage = readHtml('index.html');
  const englishTopPage = readHtml('en/index.html');

  assert.ok(
    japaneseProductsPage.includes(
      '<label class="products-theme-filter__label" for="products-theme-select">対応テーマで絞り込む</label>'
    )
  );
  assert.ok(
    englishProductsPage.includes(
      '<label class="products-theme-filter__label" for="products-theme-select">Filter by theme</label>'
    )
  );

  for (const html of [japaneseProductsPage, englishProductsPage]) {
    assert.ok(html.includes('id="products-theme-select"'));
    assert.ok(html.includes('aria-describedby="products-theme-note"'));
    assert.ok(html.includes('id="products-theme-status" class="visually-hidden" role="status"'));
    assert.ok(html.includes('id="products-theme-empty" class="products-theme-empty" hidden'));
    assert.ok(html.includes('id="products-theme-reset"'));
  }

  assert.ok(
    japaneseProductsPage.includes(
      '「対応テーマ」は、このページに掲載している各プロダクトを探しやすくするための案内上の分類です。'
    )
  );
  assert.ok(
    japaneseProductsPage.includes(
      '個別の出来事や行為について、法的・医学的・社会学的な分類や判断を行うものではありません。'
    )
  );
  assert.ok(
    englishProductsPage.includes(
      '“Themes” are navigation categories designed to help you find products listed on this page.'
    )
  );
  assert.ok(
    englishProductsPage.includes(
      'They do not classify or assess individual events or actions from a legal, medical, or sociological perspective.'
    )
  );

  assert.ok(
    japaneseProductsPage.indexOf('assets/data/product-themes.js') <
      japaneseProductsPage.indexOf('assets/data/products-data.js')
  );
  assert.ok(
    japaneseProductsPage.indexOf('assets/data/products-data.js') <
      japaneseProductsPage.indexOf('assets/products.js')
  );
  assert.ok(
    englishProductsPage.indexOf('../assets/data/product-themes.js') <
      englishProductsPage.indexOf('../assets/data/en/products-data.js')
  );
  assert.ok(
    englishProductsPage.indexOf('../assets/data/en/products-data.js') <
      englishProductsPage.indexOf('../assets/products.js')
  );

  for (const html of [japaneseTopPage, englishTopPage]) {
    assert.doesNotMatch(html, /product-themes\.js/);
    assert.doesNotMatch(html, /products-theme-filter/);
  }
});

test('Japanese and English Home, Products, and About pages state the business policies', () => {
  const japanesePolicy = [
    '法令を遵守し、誠実かつ適正に活動してまいります。',
    '反社会的勢力との関係を持たず、取引その他の関与を行いません。'
  ];
  const englishPolicy = [
    'We comply with applicable laws and regulations and conduct our business with integrity.',
    'We do not maintain relationships or conduct transactions with organized crime groups or other antisocial forces.'
  ];

  for (const pagePath of ['index.html', 'products.html', 'about.html']) {
    const html = readHtml(pagePath);

    for (const sentence of japanesePolicy) {
      assert.ok(html.includes(sentence), `${pagePath} should include the Japanese business policy`);
    }
  }

  for (const pagePath of ['en/index.html', 'en/products.html', 'en/about.html']) {
    const html = readHtml(pagePath);

    for (const sentence of englishPolicy) {
      assert.ok(html.includes(sentence), `${pagePath} should include the English business policy`);
    }
  }

  assert.ok(
    readHtml('index.html').includes(
      'なお、「こころみまもり」シリーズの開発と運営元、個人事業主(屋号: こころみまもり)は、日本国内で事業活動を行っています。'
    )
  );
  assert.ok(
    readHtml('en/index.html').includes(
      'Additionally, the “Kokoro Mimamori” series is developed and operated by a sole proprietorship (business name: Kokoro Mimamori) based in Japan.'
    )
  );
});

test('Products pages place the business policy after inquiry guidance and use compact theme spacing', () => {
  const japaneseProductsPage = readHtml('products.html');
  const englishProductsPage = readHtml('en/products.html');
  const styles = fs.readFileSync(path.join(ROOT_DIR, 'assets/css/style.css'), 'utf8');

  for (const html of [japaneseProductsPage, englishProductsPage]) {
    assert.ok(html.indexOf('products-intro__about') < html.indexOf('products-intro__inquiry'));
    assert.ok(html.indexOf('products-intro__inquiry') < html.indexOf('products-intro__policy'));
  }

  assert.ok(
    japaneseProductsPage.includes(
      'なお、個人事業「こころみまもり」は、日本国内で事業活動を行っております。'
    )
  );
  assert.ok(
    englishProductsPage.includes(
      'In addition, “Kokoro Mimamori” is a sole proprietorship based in Japan.'
    )
  );
  assert.match(styles, /\.product-card__themes\s*\{[\s\S]*?padding: 0;[\s\S]*?margin-top: 0;/);
  assert.match(styles, /\.product-card__themes \+ \.card-link\s*\{\s*margin-top: 1em;/);
  assert.match(
    styles,
    /\.products-theme-filter__select\s*\{[\s\S]*?background: var\(--primary-soft\);/
  );
  assert.match(
    styles,
    /\.products-theme-filter__select\s*\{[\s\S]*?border: 2px solid var\(--primary\);/
  );
  assert.match(
    styles,
    /\.about-page \.business-info-card \.section-heading p\s*\{[\s\S]*?margin: 14px 0 0;[\s\S]*?text-align: left;/
  );
  assert.match(styles, /\.business-info-card \.business-policy\s*\{\s*text-align: left;/);
});

test('About pages link only the Kokoro Mimamori series name to Products', () => {
  const japaneseAboutPage = readHtml('about.html');
  const englishAboutPage = readHtml('en/about.html');

  assert.ok(
    japaneseAboutPage.includes(
      '<a href="products.html" target="_blank" rel="noopener noreferrer">「こころみまもり」シリーズ</a>'
    )
  );
  assert.ok(
    englishAboutPage.includes(
      '<a href="products.html" target="_blank" rel="noopener noreferrer">“Kokoro Mimamori” series</a>'
    )
  );
});

test('Contact pages expose the work inquiry category and the backend allows its value', () => {
  const japaneseContactPage = readHtml('contact.html');
  const englishContactPage = readHtml('en/contact.html');
  const lambdaSource = fs.readFileSync(
    path.join(ROOT_DIR, 'aws/lambda/portfolio-site-contact-form-lambda/lambda_function.py'),
    'utf8'
  );

  assert.ok(
    japaneseContactPage.includes(
      '<option value="media">掲載・取材について</option>\n              <option value="work">お仕事のご依頼について</option>\n              <option value="other">その他</option>'
    )
  );
  assert.ok(
    englishContactPage.includes(
      '<option value="media">Media / interview</option>\n              <option value="work">Work / Project Inquiries</option>\n              <option value="other">Other</option>'
    )
  );
  assert.match(
    lambdaSource,
    /ALLOWED_CATEGORIES = \{"service", "product", "media", "work", "other"\}/
  );
});

for (const page of [
  {
    path: 'privacy.html',
    updated: '最終更新日：2026年12月',
    month: '2026年12月',
    heading: '基本方針'
  },
  {
    path: 'en/privacy.html',
    updated: 'Last updated: December 2026',
    month: 'December 2026',
    heading: 'Basic Policy'
  }
]) {
  test(`${page.path} shows the fixed policy update month before the first card heading`, () => {
    const html = readHtml(page.path);
    const firstCard = /<article class="card legal-card">([\s\S]*?)<\/article>/.exec(html);
    const labels = [...html.matchAll(/<p class="legal-card__updated">([\s\S]*?)<\/p>/g)];

    assert.ok(firstCard, `${page.path} should include a policy card`);
    assert.equal(labels.length, 1, `${page.path} should include exactly one update label`);
    assert.equal(labels[0][1].replace(/<[^>]*>/g, '').trim(), page.updated);
    assert.ok(labels[0][1].includes(`<time datetime="2026-12">${page.month}</time>`));
    assert.match(
      firstCard[1],
      /^\s*<p class="legal-card__updated">[\s\S]*?<\/p>\s*<h2>/,
      'the update label should be the first content before the existing heading'
    );
    assert.ok(firstCard[1].includes(labels[0][0]));
    assert.ok(firstCard[1].includes(`<h2>${page.heading}</h2>`));
  });
}

test('Products introduction paragraphs use the agreed Japanese and English wording', () => {
  const pages = [
    {
      path: 'products.html',
      paragraphs: {
        'products-intro__about':
          '「こころみまもり」で目指している世界や未来、取り組みに込めた考えについては、「開発者について」ページでご紹介しております。',
        'products-intro__inquiry':
          'プロダクトについてのお問い合わせやご質問、お仕事のご依頼、掲載・取材などのご相談を受け付けております。 何かございましたら、お気軽にお問い合わせください。',
        'products-intro__policy':
          'なお、個人事業「こころみまもり」は、日本国内で事業活動を行っております。 法令を遵守し、誠実かつ適正に活動してまいります。 反社会的勢力との関係を持たず、取引その他の関与を行いません。'
      }
    },
    {
      path: 'en/products.html',
      paragraphs: {
        'products-intro__about':
          'Learn more about the vision, future, and ideas behind “Kokoro Mimamori” on the About page.',
        'products-intro__inquiry':
          'I welcome inquiries and questions about the products, requests for work or projects, and inquiries about media coverage and interviews. Please feel free to contact me.',
        'products-intro__policy':
          'In addition, “Kokoro Mimamori” is a sole proprietorship based in Japan. We comply with applicable laws and regulations and conduct our business with integrity. We do not maintain relationships or conduct transactions with organized crime groups or other antisocial forces.'
      }
    }
  ];

  for (const page of pages) {
    const html = readHtml(page.path);

    for (const [className, expectedText] of Object.entries(page.paragraphs)) {
      const pattern = new RegExp(`<p class="${className}">([\\s\\S]*?)<\\/p>`);
      const paragraphs = [...html.matchAll(new RegExp(pattern, 'g'))];

      assert.equal(paragraphs.length, 1, `${page.path} should keep one ${className} paragraph`);
      const text = paragraphs[0][1]
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      assert.equal(text, expectedText, `${page.path} should use the agreed ${className} text`);
    }
  }
});

test('GA4 configuration sanitizes page locations and referrers on all 18 pages without extra events', () => {
  const vm = require('node:vm');
  const cases = [
    'https://portfolio.na0aaooq.com/',
    'https://portfolio.na0aaooq.com/?example=one',
    'https://portfolio.na0aaooq.com/en/?one=1&two=2',
    'https://portfolio.na0aaooq.com/contact.html?test=%E6%97%A5%E6%9C%AC#part',
    'https://portfolio.na0aaooq.com/en/contact.html?test=one#section'
  ];
  const referrers = [
    ['https://portfolio.na0aaooq.com/contact.html', 'https://portfolio.na0aaooq.com/contact.html'],
    [
      'https://portfolio.na0aaooq.com/contact.html?privacy_test=D2_QUERY_JA',
      'https://portfolio.na0aaooq.com/contact.html'
    ],
    [
      'https://portfolio.na0aaooq.com/contact.html#test',
      'https://portfolio.na0aaooq.com/contact.html'
    ],
    [
      'https://portfolio.na0aaooq.com/en/contact.html?privacy_test=D2_QUERY_EN#test',
      'https://portfolio.na0aaooq.com/en/contact.html'
    ],
    ['', ''],
    ['not a valid URL', ''],
    ['about:blank', ''],
    ['file:///tmp/example', ''],
    ['https://example.com/path?privacy_test=TEST#fragment', 'https://example.com/path'],
    ['http://example.com/path?privacy_test=TEST', 'http://example.com/path']
  ];
  for (const page of HTML_PAGES.filter((item) => item.path !== '404.html')) {
    const html = readHtml(page.path);
    assert.equal((html.match(/googletagmanager\.com\/gtag\/js\?id=G-6018MG4PQ9/g) || []).length, 1);
    assert.equal(
      (html.match(/\bgtag\s*\(\s*['"]config['"]/g) || []).length,
      1,
      `${page.path}: GA4 config should occur once across the page`
    );
    assert.doesNotMatch(
      html,
      /\bgtag\s*\(\s*['"]event['"]/,
      `${page.path}: custom GA4 events should not be present`
    );
    const script = html.match(/<script>\s*(window\.dataLayer[\s\S]*?)<\/script>/);
    assert.ok(script, `${page.path}: GA4 inline configuration missing`);
    for (const [referrer, expectedReferrer] of referrers) {
      for (const input of cases) {
        const url = new URL(input);
        const context = { window: { location: url }, document: { referrer }, URL };
        context.dataLayer = [];
        context.window.dataLayer = context.dataLayer;
        vm.runInNewContext(script[1], context);
        assert.equal(context.dataLayer.length, 2);
        assert.equal(context.dataLayer[0][0], 'js');
        const config = context.dataLayer[1];
        assert.equal(config[0], 'config');
        assert.equal(config[1], 'G-6018MG4PQ9');
        assert.equal(config[2].page_location, url.origin + url.pathname);
        assert.equal(config[2].cookie_domain, 'portfolio.na0aaooq.com');
        assert.equal(config[2].page_referrer, expectedReferrer, `${page.path}: ${referrer}`);
        assert.deepEqual(Object.keys(config[2]).sort(), [
          'cookie_domain',
          'page_location',
          'page_referrer'
        ]);
        assert.equal(url.href, input);
      }
    }
  }
  assert.doesNotMatch(readHtml('404.html'), /googletagmanager\.com\/gtag\/js|gtag\(/);
});

test('Contact and Privacy pages contain the complete agreed inquiry notice before the form', () => {
  const cases = [
    {
      files: ['privacy.html', 'contact.html'],
      heading: 'お問い合わせ時のお願い',
      intro:
        '利用者様ご自身や第三者のプライバシーを守るため、お問い合わせへの対応に必要な範囲で情報をご記載ください。',
      items: [
        'お問い合わせ対応に不要な個人情報',
        '第三者の個人情報',
        'パスワードや認証情報',
        '誹謗中傷等によって実際に傷ついた投稿の具体的な内容',
        '誹謗中傷やハラスメント等に関係する相手のアカウント情報',
        'ご自身のSNSアカウント情報',
        'DM（ダイレクトメッセージ）やリプライ等の非公開情報やスクリーンショット',
        'いじめ、ハラスメント、差別、職場・学校・家庭の詳しい事情',
        '健康状態、病歴、心身の不調、希死念慮等に関するセンシティブな情報',
        '所属企業や所属組織などの機密情報'
      ],
      end: 'お問い合わせの際に、つらい経験や個人的な事情を詳しく説明していただく必要はありません。'
    },
    {
      files: ['en/privacy.html', 'en/contact.html'],
      heading: 'Before Sending an Inquiry',
      intro:
        'To protect your privacy and that of others, please provide only the information necessary for handling your inquiry.',
      items: [
        'Personal information unnecessary for handling your inquiry',
        'Personal information about other individuals',
        'Passwords or authentication credentials',
        'Specific content of posts that caused you distress through harassment or abuse',
        'Account information of individuals involved in harassment or abuse',
        'Your own social media account information',
        'Private information or screenshots of direct messages (DMs), replies, or similar communications',
        'Detailed circumstances involving bullying, harassment, discrimination, workplaces, schools, or family matters',
        'Sensitive information about health conditions, medical history, mental or physical distress, or suicidal thoughts',
        'Confidential information belonging to your employer or organizations with which you are affiliated'
      ],
      end: 'You do not need to describe distressing experiences or personal circumstances in detail when contacting us.'
    }
  ];
  for (const item of cases) {
    for (const file of item.files) {
      const html = readHtml(file);
      const section = html.slice(html.indexOf(item.heading));
      const list = section.match(/<ul class="legal-list">([\s\S]*?)<\/ul>/);
      assert.ok(list, `${file}: notice list missing`);
      assert.deepEqual(
        [...list[1].matchAll(/<li>(.*?)<\/li>/g)].map((match) => match[1]),
        item.items
      );
      assert.ok(section.includes(item.intro));
      assert.ok(section.includes(item.end));
      if (file.endsWith('contact.html')) assert.ok(html.indexOf(item.end) < html.indexOf('<form '));
    }
  }
});

test('Privacy policies describe approved disclosure and inquiry retention', () => {
  const japanese = readHtml('privacy.html');
  const english = readHtml('en/privacy.html');
  for (const phrase of [
    '当サイトでは、個人情報の販売や、広告目的またはその他の商業目的での第三者への提供は行いません。',
    '法令に基づく場合や、サイト運営に必要な範囲で外部サービスに情報の取り扱いを委託する場合等を除き、ご本人の同意なく個人情報を第三者に提供することはありません。',
    'お問い合わせ対応に使用するメールシステムにて適切に管理します。',
    '対応が終了し、受信日から180日を経過したお問い合わせ情報は、定期的に削除します。',
    '法令等に基づき保存が必要な場合を除きます。',
    '13歳未満',
    '通常の保存期間を待たず',
    'Google reCAPTCHA',
    '2か月',
    '重要な変更がある場合'
  ])
    assert.ok(japanese.includes(phrase), phrase);
  for (const phrase of [
    'This site does not sell personal information or disclose it to third parties for advertising or other commercial purposes.',
    "Personal information will not be disclosed to third parties without the individual's consent, except where permitted or required by applicable law, or where external service providers process information as necessary for site operations.",
    'appropriately managed in an email system used to handle inquiries',
    'periodically deleted once the inquiry has been resolved and 180 days have passed since its receipt',
    'except where retention is required by applicable law',
    'children under 13',
    'without waiting for the usual retention period',
    'Google reCAPTCHA',
    'two-month',
    'Important changes will be announced'
  ])
    assert.ok(english.includes(phrase), phrase);
  assert.ok(
    japanese.includes(
      'GA4のCookieの有効期限は2か月に設定しています。ただし、Cookieの種類や当サイトの利用状況等によっては、有効期限が更新・延長される場合があります。'
    )
  );
  assert.ok(
    english.includes(
      'GA4 cookies are configured to expire after two months. However, their expiration dates may be updated or extended depending on the type of cookie, how the site is used, and other factors.'
    )
  );
  assert.doesNotMatch(japanese, /再訪問によって延長しない/);
  assert.doesNotMatch(english, /without extending the expiration on return visits/);
  assert.ok(
    japanese.includes(
      'GA4のイベントデータとユーザーデータの保持期間はそれぞれ2か月に設定しています。'
    )
  );
  assert.ok(
    english.includes(
      'GA4 event data and user data are each configured for a two-month retention period'
    )
  );
  assert.doesNotMatch(japanese, /匿名的に収集|導入する予定|毎月上旬/);
  assert.doesNotMatch(english, /early part of each month/i);
  for (const html of [japanese, english]) assert.ok(html.includes('href="contact.html"'));
});

test('Disclaimer pages identify regions of availability', () => {
  assert.ok(readHtml('disclaimer.html').includes('開発状況、運営状況、提供地域、その他の事情'));
  assert.ok(readHtml('en/disclaimer.html').includes('availability, regions of availability'));
});

test('Privacy pages explain DNT, GPC, and third-party collection in order', () => {
  const cases = [
    {
      path: 'privacy.html',
      headings: [
        'Google Analytics・Cookieについて',
        'Do Not Track（DNT） および Global Privacy Control（GPC）について',
        '外部サービスによる情報収集について',
        'Google reCAPTCHAについて'
      ],
      phrases: [
        '信号に応じてアクセス解析を停止する機能は設けていません',
        'Google Analyticsオプトアウトアドオン',
        '継続的に収集される場合があります',
        '他のWebサイトやアプリで取得された情報と関連付けられる場合があります',
        '広告目的でのサイト横断的な追跡を目的とした機能を利用していません'
      ]
    },
    {
      path: 'en/privacy.html',
      headings: [
        'Google Analytics and Cookies',
        'Do Not Track (DNT) and Global Privacy Control (GPC)',
        'Information Collection by Third-Party Services',
        'Google reCAPTCHA'
      ],
      phrases: [
        'does not implement functionality that disables analytics in response to',
        'Google Analytics Opt-out Browser Add-on',
        "visitors' browsing activities over time",
        'associated with information collected through other websites or apps',
        'does not use features intended for cross-site tracking for advertising purposes'
      ]
    }
  ];
  for (const item of cases) {
    const html = readHtml(item.path);
    const positions = item.headings.map((heading) => html.indexOf(`<h2>${heading}</h2>`));
    assert.ok(positions.every((position) => position >= 0));
    assert.ok(positions.every((position, index) => index === 0 || positions[index - 1] < position));
    for (const phrase of item.phrases) assert.ok(html.includes(phrase), `${item.path}: ${phrase}`);
    for (const url of [
      'https://policies.google.com/privacy',
      'https://policies.google.com/technologies/partner-sites',
      'https://tools.google.com/dlpage/gaoptout'
    ])
      assert.ok(html.includes(url));
  }
});

test('Contact name labels and inputs retain their accessible form attributes', () => {
  const english = readHtml('en/contact.html');
  const japanese = readHtml('contact.html');
  assert.match(
    english,
    /<label for="name">\s*Name or Nickname\s*<span class="required">Required<\/span>\s*<\/label>/
  );
  assert.match(
    japanese,
    /<label for="name">お名前 \/ ハンドルネーム <span class="required">必須<\/span><\/label>/
  );
  for (const html of [english, japanese]) {
    const input = html.match(/<input\b[^>]*\bid="name"[^>]*>/);
    assert.ok(input);
    for (const attribute of [
      'type="text"',
      'name="name"',
      'autocomplete="name"',
      'maxlength="100"',
      'required'
    ])
      assert.ok(input[0].includes(attribute));
  }
  assert.ok(readHtml('en/privacy.html').includes('name or nickname'));
});
