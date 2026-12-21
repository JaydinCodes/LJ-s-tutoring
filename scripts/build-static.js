const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const routeManifest = require(path.join(root, 'src', 'app', 'route-manifest.json'));
const buildVersion = process.env.RELEASE_VERSION || process.env.GITHUB_SHA || String(Date.now());
const safeBuildVersion = `po-v-${buildVersion}`.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);

// react-app.js/.css are content-hashed by Vite (see vite.app.config.ts), same as
// chunks/*.js, so both the HTML entry reference and every lazy chunk's internal
// `import ... from "../react-app-<hash>.js"` resolve to the exact same immutable
// URL. Previously the entry files kept a static, unhashed name and were
// cache-busted only on the HTML <script>/<link> tags via a `?v=` query string;
// chunk-to-entry imports emitted by Rollup never carried that query string, so a
// CDN edge cache could keep serving a stale pre-deploy build of react-app.js at
// the bare URL for up to 24h while the HTML pulled the fresh one -- two different
// React module instances loaded on one page, causing minified React error #321.
const reactAppDistSrc = path.join(root, 'react-app-dist');
const reactAppJsFile = fs.readdirSync(reactAppDistSrc).find((f) => /^react-app-.*\.js$/.test(f));
const reactAppCssFile = fs.readdirSync(reactAppDistSrc).find((f) => /^react-app-.*\.css$/.test(f));
if (!reactAppJsFile || !reactAppCssFile) {
  throw new Error(`Could not locate hashed react-app.js/.css in ${reactAppDistSrc}`);
}

const copyTargets = [
  'health.json',
  'sw.js',
  'favicon.svg',
  'react-app-dist',
  'images',
];

const assetCopyTargets = [
  path.join('learning-studio', 'brand-mark.webp'),
  path.join('learning-studio', 'cormorant-garamond-LICENSE.txt'),
  path.join('learning-studio', 'cormorant-garamond-latin-wght-normal.woff2'),
  path.join('learning-studio', 'exploration.svg'),
  path.join('learning-studio', 'inter-LICENSE.txt'),
  path.join('learning-studio', 'inter-latin-wght-normal.woff2'),
  path.join('learning-studio', 'odie.webp'),
  path.join('learning-studio', 'portal.css'),
  'analytics.js',
  'analytics-module.js',
  'portal-config.js',
  'sw-register.js',
  'tailwind-input.css',
  path.join('lib', 'sanitize.js'),
];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const target of copyTargets) {
  const source = path.join(root, target);
  if (!fs.existsSync(source)) {
    continue;
  }
  const destination = path.join(dist, target);
  fs.cpSync(source, destination, { recursive: true });
}

for (const target of assetCopyTargets) {
  const source = path.join(root, 'assets', target);
  if (!fs.existsSync(source)) {
    continue;
  }
  const destination = path.join(dist, 'assets', target);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(source, destination, { recursive: true });
}

/* const reactDashboardRoutes = [
  '',
  'login',
  'about',
  'programs',
  'privacy',
  'terms',
  'admin/login',
  'student',
  'student/login',
  'tutor/login',
  'tutor/dashboard',
  'reports',
  'onboarding/student',
  'onboarding/tutor',
  'dashboard/login',
  'dashboard/student',
  'dashboard/student/assignments',
  'dashboard/student/progress',
  'dashboard/student/results',
  'dashboard/student/careers',
  'dashboard/student/reports',
  'dashboard/student/community',
  'dashboard/student/settings',
  'dashboard/parent',
  'dashboard/parent/reports',
  'dashboard/ngo',
  'dashboard/ngo/reports',
  'dashboard/admin',
  'dashboard/admin/users',
  'dashboard/admin/students',
  'dashboard/admin/tutors',
  'dashboard/admin/allocations',
  'dashboard/admin/classes',
  'dashboard/admin/assignments',
  'dashboard/admin/approvals',
  'dashboard/admin/payments',
  'dashboard/admin/payroll',
  'dashboard/admin/reconciliation',
  'dashboard/admin/reports',
  'dashboard/admin/results',
  'dashboard/admin/audit',
  'dashboard/admin/privacy-requests',
  'dashboard/admin/retention',
  'dashboard/admin/ops-runbook',
  'dashboard/tutor',
  'dashboard/tutor/classes',
  'dashboard/tutor/sessions',
  'dashboard/tutor/submissions',
  'dashboard/tutor/reports',
  'dashboard/tutor/risk',
]; */
const reactDashboardRoutes = routeManifest.routes
  .filter((route) => route.shell)
  .map((route) => route.path.replace(/^\//, ''));

/* const routeMeta = {
  '': {
    title: 'Maths Tutoring Cape Town and South Africa',
    description: 'Project Odysseus provides focused Grade 8-12 CAPS Mathematics, Mathematical Literacy, and Physical Sciences tutoring in Cape Town.',
  },
  about: {
    title: 'About Project Odysseus',
    description: 'Learn about the Project Odysseus tutoring approach and the people helping Grade 8-12 learners build confidence and stronger study habits.',
  },
  programs: {
    title: 'Grade 8-12 Maths Programs',
    description: 'CAPS tutoring programmes for Grade 8-12 learners who need stronger foundations, clearer methods, or focused exam preparation.',
  },
  guides: {
    title: 'Learning Guides',
    description: 'Practical Project Odysseus maths learning guides for Grade 8-12 learners and families.',
  },
  'guides/matric-maths-mistakes-guide': {
    title: 'Matric Maths Mistakes Guide',
    description: 'A concise Grade 12 maths guide for avoiding common exam mistakes and improving revision consistency.',
  },
  privacy: {
    title: 'Privacy',
    description: 'Project Odysseus privacy information for tutoring operations, learner data, tutor workflows, and portal access.',
  },
  terms: {
    title: 'Terms',
    description: 'Project Odysseus terms for tutoring services, learning workflows, portal access, and role-based LMS features.',
  },
}; */
const routeMeta = Object.fromEntries(routeManifest.routes
  .filter((route) => route.title && route.description)
  .map((route) => [route.path.replace(/^\//, ''), { title: route.title, description: route.description }]));

function titleFromRoute(route) {
  const title = routeMeta[route]?.title || route
    .split('/')
    .slice(route.startsWith('dashboard/') ? 1 : 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

  return title || 'Project Odysseus';
}

function publicPrerender(route) {
  const pages = {
    '': `
      <main data-prerendered-page="home">
        <section>
          <p>Grades 8–12 · CAPS tutoring in Cape Town</p>
          <h1>Great minds aren’t born. They’re developed.</h1>
          <p>CAPS-aligned Mathematics, Mathematical Literacy, and Physical Sciences tutoring that helps learners build confidence, close gaps, and know what to work on next.</p>
          <p><a href="#enquiry">Start your learning journey</a> <a href="#tutors">Meet our tutors</a></p>
        </section>
        <section>
          <h2>More than tutoring. Progress you can see.</h2>
          <p>All six parents or guardians in our 2026 survey reported improvement in subject understanding.</p>
        </section>
        <section id="tutors">
          <h2>Meet the tutors</h2>
          <p>Our tutors support Mathematics, Mathematical Literacy, and Physical Sciences learners through focused CAPS-aligned sessions.</p>
        </section>
        <section id="faq">
          <h2>Frequently asked questions</h2>
          <h3>How do the tutoring sessions work?</h3>
          <p>Sessions focus on specific gaps, upcoming tests, exam preparation, and week-to-week progress.</p>
          <h3>Do you offer online tutoring?</h3>
          <p>In-person tutoring is the main offer, with online sessions available when needed.</p>
        </section>
        <section id="enquiry">
          <h2>Plan your child’s 2027 school year.</h2>
          <p>Tell us what support the learner needs and we will reply with the next practical step.</p>
          <p><a href="mailto:projectodysseus.maths@gmail.com">Email Project Odysseus</a></p>
        </section>
      </main>`,
    about: `
      <main data-prerendered-page="about">
        <h1>Understand. Apply. Empower.</h1>
        <p>Project Odysseus is a community-rooted education organisation dedicated to advancing academic understanding, independent thinking and knowledge-sharing among the youth of Mitchell’s Plain.</p>
        <h2>Our mission</h2>
        <p>To provide accessible, structured and high-quality education through dedicated tutors, effective learning resources and meaningful community partnerships.</p>
        <h2>Our vision</h2>
        <p>To establish a lasting educational institution in Mitchell’s Plain that empowers generations of young people to understand, apply and share knowledge.</p>
        <h2>Our educational philosophy</h2>
        <p>We do not require learners to fall in love with a subject. We seek to equip them with the understanding, competence and independence to apply what they learn and pass that knowledge on to others.</p>
        <p>Learn → Understand → Apply → Teach</p>
        <h2>Our core values</h2>
        <ul><li>Understanding</li><li>Independence</li><li>Knowledge-sharing</li><li>Accessibility</li><li>Integrity</li><li>Community</li><li>Stewardship</li></ul>
        <h2>Our commitment to Mitchell’s Plain</h2>
        <p>Affordable education, university student employment, school partnerships, community programmes and educational accessibility.</p>
        <h2>Vision 2035</h2>
        <p>Our long-term ambition is to establish an Odysseus Education Centre in Mitchell’s Plain, with classrooms, study spaces, educational resources and community learning programmes. This is a future ambition, not an existing facility.</p>
        <p><a href="/#enquiry">Parents and guardians: enquire about tutoring</a> · <a href="mailto:projectodysseus.maths@gmail.com?subject=Prospective%20tutor%20enquiry">Prospective tutors</a> · <a href="mailto:projectodysseus.maths@gmail.com?subject=Community%20partnership%20enquiry">Community partners</a></p>
      </main>`,
    programs: `
      <main data-prerendered-page="programs">
        <h1>CAPS tutoring programmes</h1>
        <p>Focused tutoring plans for Mathematics, Mathematical Literacy, and Physical Sciences learners who need stronger foundations, clearer methods, and measurable progress.</p>
        <h2>Grade 8-9 foundations</h2>
        <p>Strengthen core number skills, algebra, geometry, and problem-solving habits before gaps compound.</p>
        <h2>Grade 10-11 progression</h2>
        <p>Build confidence with functions, trigonometry, analytical geometry, and exam-style application.</p>
        <h2>Grade 12 exam preparation</h2>
        <p>Target weak topics, sharpen exam technique, and practise under realistic time pressure.</p>
        <h2>Where</h2>
        <p>In-person tutoring in Cape Town, usually at a home or study space.</p>
        <h2>When</h2>
        <p>Monday to Sunday, subject to tutor availability.</p>
        <h2>Fees and packages</h2>
        <p>Contact us for current pricing and package options.</p>
      </main>`,
    privacy: `
      <main data-prerendered-page="privacy">
        <h1>Privacy</h1>
        <p>Project Odysseus processes learner and tutor data for tutoring operations, progress analytics, session workflows, and safety controls.</p>
      </main>`,
    terms: `
      <main data-prerendered-page="terms">
        <h1>Terms</h1>
        <p>These terms govern use of Project Odysseus learning services, tutor workflows, and portal features.</p>
      </main>`,
  };

  return pages[route] || '';
}

function reactShell(route) {
  const title = titleFromRoute(route);
  const meta = routeMeta[route];
  // The host also serves the root document for direct links to nested portal routes.
  const needsPortalStyles = !route || /^(login|student|dashboard|onboarding)(\/|$)/.test(route);
  const isProtected = route.startsWith('dashboard/') || route.startsWith('onboarding/');
  const canonicalPath = route ? (route.endsWith('/') ? route : `${route}/`) : '';
  const robots = isProtected
    ? '    <meta name="robots" content="noindex, nofollow, noarchive, nosnippet">\n'
    : '    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">\n';
  const description = meta
    ? `    <meta name="description" content="${meta.description}">\n`
    : '';
  const canonical = meta
    ? `    <link rel="canonical" href="https://projectodysseus.live/${canonicalPath}">\n`
    : '';
  const configScript = '    <script defer src="/assets/portal-config.js"></script>';
  const publicScripts = isProtected
    ? `${configScript}
    <script defer src="/assets/sw-register.js"></script>
`
    : `${configScript}
    <script defer src="/assets/analytics.js"></script>
    <script defer src="/assets/sw-register.js"></script>
`;
  const openGraph = meta
    ? `    <meta property="og:type" content="website">
    <meta property="og:title" content="${meta.title} | Project Odysseus">
    <meta property="og:description" content="${meta.description}">
    <meta property="og:url" content="https://projectodysseus.live/${canonicalPath}">
    <meta property="og:image" content="https://projectodysseus.live/images/og-image-placeholder.svg">
    <meta name="twitter:card" content="summary_large_image">
`
    : '';
  const prerenderedContent = publicPrerender(route);

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title} | Project Odysseus</title>
${description}${robots}${canonical}${openGraph}    <meta name="theme-color" content="#0f172a">
    <meta name="po-release" content="${safeBuildVersion}">
    <!--
      Partial CSP via meta: App Platform's static_sites component has no app
      spec mechanism to send this (or X-Frame-Options / X-Content-Type-Options /
      Strict-Transport-Security) as a real HTTP response header -- see the note
      in .do/app.yaml above the ingress rules. The production Cloudflare
      Worker supplies the enforceable header and a nonce for JSON-LD; this
      fallback deliberately allows inline scripts so it does not block schema
      markup when developing without that edge worker.
    -->
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://*.supabase.co/storage/v1/object/sign/assignment-submissions/; frame-src 'self' https://*.supabase.co/storage/v1/object/sign/assignment-submissions/; connect-src 'self' https://formspree.io https://*.supabase.co https://*.ingest.sentry.io https://*.ingest.us.sentry.io; object-src 'none'; base-uri 'self'; form-action 'self'">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <link rel="icon" type="image/svg+xml" href="/favicon.svg">
    <style>#root.app-booting { opacity: 0; }</style>
    ${route === '' ? '<link rel="preload" as="image" href="/images/pexels-7495319.webp" fetchpriority="high">' : ''}
    ${route === 'about' ? '<link rel="preload" as="image" href="/images/pexels-5905494.webp" fetchpriority="high">' : ''}
    ${meta ? `<link rel="preload" as="style" href="/react-app-dist/PublicRoutes.css?v=${safeBuildVersion}">` : ''}
    <link rel="stylesheet" href="/react-app-dist/${reactAppCssFile}">
    ${needsPortalStyles ? `<link rel="stylesheet" href="/assets/learning-studio/portal.css?v=${safeBuildVersion}">` : ''}
${publicScripts}
  </head>
  <body>
    <div id="root" class="app-booting">${prerenderedContent}</div>
    <script type="module" src="/react-app-dist/${reactAppJsFile}"></script>
  </body>
</html>
`;
}

for (const route of reactDashboardRoutes) {
  const routeDir = route ? path.join(dist, ...route.split('/')) : dist;
  fs.mkdirSync(routeDir, { recursive: true });
  fs.writeFileSync(path.join(routeDir, 'index.html'), reactShell(route));
}

const compatibilityHtmlFiles = [
  'dashboard/login.html',
];

for (const file of compatibilityHtmlFiles) {
  const filePath = path.join(dist, ...file.split('/'));
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, reactShell(file.replace(/\.html$/, '')));
}

const swPath = path.join(dist, 'sw.js');
if (fs.existsSync(swPath)) {
  const sw = fs.readFileSync(swPath, 'utf8')
    .replace('const VERSION = "po-v-dev";', `const VERSION = "${safeBuildVersion}";`)
    .replace('const REACT_APP_JS_PATH = "/react-app-dist/react-app.js";', `const REACT_APP_JS_PATH = "/react-app-dist/${reactAppJsFile}";`)
    .replace('const REACT_APP_CSS_PATH = "/react-app-dist/react-app.css";', `const REACT_APP_CSS_PATH = "/react-app-dist/${reactAppCssFile}";`);
  fs.writeFileSync(swPath, sw);
}

const publicRoutes = routeManifest.routes.filter((route) => route.public);
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicRoutes.map((route) => `  <url><loc>${routeManifest.siteUrl}${route.path === '/' ? '/' : `${route.path}/`}</loc></url>`).join('\n')}\n</urlset>\n`);
const privatePrefixes = ['/admin', '/dashboard', '/student', '/tutor', '/onboarding', '/reports', '/login', '/api'];
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\n${privatePrefixes.map((prefix) => `Disallow: ${prefix}`).join('\n')}\n\nSitemap: ${routeManifest.siteUrl}/sitemap.xml\n`);

process.stdout.write('Static site copied to dist/.\n');
