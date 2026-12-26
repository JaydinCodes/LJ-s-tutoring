import { defineConfig, loadEnv, transformWithEsbuild, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const resolvePackage = createRequire(import.meta.url).resolve;

const deferredMinifiedChunks = new Set([
  'RenderedEquation',
  'supabase-auth-js',
  'supabase-postgrest-js',
  'supabase-storage-js',
  'CognitiveLevelGuide',
  'WholeNumbersPathway',
  'IntegersPathway',
  'ExponentsPathway',
  'PatternsPathway',
  'FormulaPathway',
  'Term2AlgebraPathway',
  'Term2GraphsGeometryPathway',
  'Term3GeometryPathway',
  'Term3DataProbPathway',
  'Term4SolidsPathway',
  'Term4TransformPathway',
  'Canvas3DViewer',
  'MathGraphCanvas',
  'StatChartCanvas',
  'math-graph-engine',
  'stat-chart-core',
  'stat-chart-helpers',
  'StudentResultsRoute',
  'AdminCommunicationsRoute',
  'assignment-mutations',
  'StudentLearningRoute',
  'StudentAssessmentRoutes',
  'StudentDiagnosticRoute',
  'WholeNumbersStudio',
  'TutorDashboardRoute',
  'ParentDashboardRoute',
  'TutorPortalRoutes',
  'StudentAssignmentsRoute',
  'StudentProgressRoute',
  'PortalApp',
  'monitoring',
  'motion-dom',
  'motion-react',
  'query',
  'ScrollTrigger',
  'lucide-icons',
  'index',
  'AdminMoodleSyncPanel',
  'AdminClassesRoute',
  'AdminStudentsRoute',
  'StudentAssignmentDetailRoute',
  'AdminInvoicesRoute',
  'AdminReportsRoute',
  'AdminTutorsRoute',
  'StudentCareersRoute',
  'PublicRoutes',
  'AdminDashboardRoute',
  'StudentDashboardRoute',
  'StudentLearningTopicRoute',
  'AdminLearningContentRoute',
  'AdminPayrollRoute',
  'OdieMarkdown',
  'career-data',
  'AdminOperationsRoutes',
  'SchedulingRoutes',
  'AdminAssessmentManagementRoute',
  'StudentActivityRoute',
  'markdown-renderer',
  'markdown-syntax',
  'supabase-realtime-js',
  'supabase-phoenix',
]);

// Library mode preserves whitespace in ES chunks. Fully minify the deferred
// auth SDK and equation renderer while preserving their separate lazy imports.
const minifyDeferredLibraries: Plugin = {
  name: 'project-odysseus-minify-deferred-libraries',
  apply: 'build',
  enforce: 'pre',
  resolveId(id: string) {
    if (id === 'temml') return '\0odysseus-temml';
    // Mafs re-exports an optional <LaTeX> helper backed by KaTeX; Project
    // Odysseus renders all equations with strict Temml MathML instead.
    if (id === 'katex') return '\0odysseus-no-katex';
    return null;
  },
  load(id: string) {
    if (id === '\0odysseus-no-katex') {
      return 'export default {};';
    }
    if (id !== '\0odysseus-temml') {
      return null;
    }
    const browserBuild = readFileSync(resolvePackage('temml/dist/temml.min.js'), 'utf8');
    return `${browserBuild}\nexport default temml;`;
  },
  renderChunk: {
    order: 'post',
    async handler(code, chunk) {
      if (!deferredMinifiedChunks.has(chunk.name)) {
        return null;
      }
      const result = await transformWithEsbuild(code, chunk.fileName, { loader: 'js', format: 'esm', charset: 'utf8', minify: true, legalComments: 'eof' });
      return { code: result.code, map: JSON.stringify(result.map) };
    },
  },
};

const localSupabaseCsp = {
  name: 'project-odysseus-local-supabase-csp',
  transformIndexHtml(html: string) {
    const signedSubmissionPath = '/storage/v1/object/sign/assignment-submissions/';
    const localPreviews = `http://127.0.0.1:54321${signedSubmissionPath} http://localhost:54321${signedSubmissionPath}`;
    return html
      .replace("img-src 'self'", `img-src 'self' ${localPreviews}`)
      .replace("frame-src 'self'", `frame-src 'self' ${localPreviews}`)
      .replace(
        "connect-src 'self'",
        "connect-src 'self' http://127.0.0.1:54321 http://localhost:54321 ws://127.0.0.1:54321 ws://localhost:54321",
      );
  },
};

function localRuntimeConfig(formspreeEndpoint: string) {
  return {
    name: 'project-odysseus-local-runtime-config',
    transformIndexHtml(html: string) {
      const endpoint = /^https:\/\/formspree\.io\/f\/[A-Za-z0-9_-]+$/.test(formspreeEndpoint)
        ? formspreeEndpoint
        : '';
      return html.replace(
        '</head>',
        `    <script>window.__PO_FORMSPREE_ENDPOINT__ = ${JSON.stringify(endpoint)};</script>\n  </head>`,
      );
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, rootDir, '');

  return {
  // The checked-in/production CSP permits only hosted Supabase. Vite's dev
  // server adds loopback Supabase origins so local Auth/RLS can be tested
  // without weakening the generated production documents.
    plugins: [
      react(),
      minifyDeferredLibraries,
      ...(command === 'serve' ? [localSupabaseCsp, localRuntimeConfig(env.FORMSPREE_ENDPOINT || '')] : []),
    ],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: path.resolve(rootDir, 'react-app-dist'),
    emptyOutDir: true,
    // Keep entry CSS within its verified budget. Learning-only styles ship as
    // a deferred stylesheet that App.tsx explicitly loads before rendering a
    // learning route (library mode does not inject lazy CSS automatically).
    cssCodeSplit: true,
    lib: {
      entry: path.resolve(rootDir, 'src/app/main.tsx'),
      formats: ['es'],
      fileName: () => 'react-app-[hash].js',
    },
    rollupOptions: {
      preserveEntrySignatures: false,
      output: {
        // Keep shared third-party code out of the initial application entry.
        // The route modules are already lazy; without explicit vendor chunks,
        // Rollup promotes their shared dependencies into the entry and makes
        // every first visit pay for all role dashboards.
        manualChunks(id) {
          const normalizedId = id.replace(/\\\\/g, '/');
          // Keep React's JSX runtime independent of the deferred Markdown renderer.
          if (normalizedId.includes('/node_modules/react/')) return 'react-runtime';
          if (normalizedId.endsWith('/src/lib/monitoring/errorReporting.ts')) return 'monitoring';
          if (normalizedId.endsWith('/src/features/assignments/assignmentMutations.ts')) return 'assignment-mutations';
          if (normalizedId.includes('/src/data/odie-careers/')) return 'career-data';
          if (normalizedId.includes('/node_modules/@tanstack/')) return 'query';
          if (normalizedId.includes('/node_modules/motion-dom/')) return 'motion-dom';
          if (normalizedId.includes('/node_modules/framer-motion/')) return 'motion-react';
          if (!normalizedId.includes('/node_modules/')) {
            return undefined;
          }
          if (normalizedId.includes('/node_modules/lucide-react/')) {
            return 'lucide-icons';
          }
          if (/\/node_modules\/(?:mafs|@use-gesture|vec-la|use-resize-observer|d3-interpolate|d3-color|d3-ease)(?:\/|$)/.test(normalizedId)) {
            return 'math-graph-engine';
          }
          if (/\/node_modules\/(?:@kurkle|chart\.js\/dist\/chunks)(?:\/|$)/.test(normalizedId)) {
            return 'stat-chart-helpers';
          }
          if (normalizedId.includes('/node_modules/chart.js/')) {
            return 'stat-chart-core';
          }
          if (/\/node_modules\/(?:micromark|micromark-|mdast-util-|character-entities|decode-named-character-reference|ccount|escape-string-regexp|markdown-table)(?:\/|$)/.test(normalizedId)) {
            return 'markdown-syntax';
          }
          if (/\/node_modules\/(?:react-markdown|remark-|rehype-|unified|vfile|vfile-|unist-util-|hast-util-|property-information|comma-separated-tokens|space-separated-tokens|html-url-attributes|trim-lines|bail|trough|devlop|is-plain-obj|zwitch)(?:\/|$)/.test(normalizedId)) {
            return 'markdown-renderer';
          }
          const supabasePackage = normalizedId.match(/\/node_modules\/@supabase\/([^/]+)\//)?.[1];
          if (supabasePackage) {
            return `supabase-${supabasePackage}`;
          }
          return undefined;
        },
        entryFileNames: 'react-app-[hash].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css' || assetInfo.name === 'main.css') {
            return 'react-app-[hash].css';
          }
          return '[name][extname]';
        },
      },
    },
  },
  };
});
