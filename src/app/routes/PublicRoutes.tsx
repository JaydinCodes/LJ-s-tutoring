import type { FormEvent, ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Atom, BookOpen, ChartPie, GraduationCap, TriangleRight, UsersRound } from 'lucide-react';
import { AboutContent } from './AboutContent';
import { StructuredData } from '../../components/seo/StructuredData';
import { GreekDivider } from '../../components/ui/GreekDivider';
import '../../styles/marketing.css';
import '../../styles/about.css';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

// Library-mode Vite emits this public-only stylesheet separately. Wait for it
// before rendering so the page does not flash unstyled content on navigation.
let publicStylesPromise: Promise<void> | null = null;
export async function withPublicStyles<T>(route: T): Promise<T> {
  if (import.meta.env.DEV) return route;
  if (!publicStylesPromise) {
    publicStylesPromise = new Promise<void>((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      const version = document.querySelector<HTMLMetaElement>('meta[name="po-release"]')?.content;
      link.href = '/react-app-dist/PublicRoutes.css' + (version ? `?v=${version}` : '');
      link.onload = () => resolve();
      link.onerror = () => {
        publicStylesPromise = null;
        link.remove();
        reject(new Error('Public page stylesheet could not be loaded'));
      };
      document.head.appendChild(link);
    });
  }
  await publicStylesPromise;
  return route;
}



const tutors = [
  {
    name: 'Jaydin Morrison',
    subject: 'Mathematics',
    role: 'Co-Founder',
    focus: 'Building exam confidence',
    bio: 'Jaydin helps learners rebuild confidence through patient explanations, exam-focused practice, and a clear plan for closing foundational gaps.',
    // Versioned filename prevents a visitor's existing media cache from serving
    // the retired portrait after deployment.
    image: '/images/jaydin-morrison-20260812.webp',
    imagePosition: 'center 30%',
    imageWidth: 1200,
    imageHeight: 1600,
  },
  {
    name: 'Nicholas Dreyer',
    subject: 'Physical Sciences',
    role: 'Physical Sciences Tutor',
    focus: 'Physics through examples',
    bio: 'Nicholas makes Physics feel less abstract by connecting the theory to clear examples, structured calculations, and the reasoning behind every formula.',
    image: '/images/nicholas-dreyer.webp',
    imagePosition: 'center top',
    imageWidth: 792,
    imageHeight: 798,
  },
  {
    name: 'Liam Newton',
    subject: 'Mathematics',
    role: 'Co-Founder',
    focus: 'Calculus step by step',
    bio: 'Liam focuses on problem-solving habits and calculus foundations, helping learners turn difficult questions into manageable steps and build momentum.',
    image: '/images/liam-newton.webp',
    imagePosition: 'center center',
    imageWidth: 1200,
    imageHeight: 900,
  },
  {
    name: 'Logan Petrus',
    subject: 'Mathematical Literacy',
    role: 'Mathematical Literacy Tutor',
    focus: 'Money, data & measurement',
    bio: 'Logan makes Mathematical Literacy practical and approachable, helping learners apply data handling, finance, and measurement skills with confidence.',
    image: '/images/logan-petrus.webp',
    imagePosition: 'center 20%',
    imageWidth: 960,
    imageHeight: 1280,
  },
  {
    name: 'Aaliyah Parker',
    subject: 'Mathematical Literacy',
    role: 'Mathematical Literacy Tutor',
    focus: 'Maths in everyday life',
    bio: 'Aaliyah helps learners see the logic behind everyday Mathematics, using relatable examples, guided practice, and supportive explanations to build accuracy and independence.',
    image: '/images/aaliyah.jpeg',
    imagePosition: 'center center',
    imageWidth: 960,
    imageHeight: 1280,
  },
];

const faqs = [
  {
    question: 'How do the tutoring sessions work?',
    answer:
      'Sessions are usually in person at a convenient home or study space, with each hour focused on specific gaps, upcoming tests, exam preparation, and week-to-week progress.',
  },
  {
    question: 'What if I need to reschedule a session?',
    answer:
      'Give us 24 hours notice and we will reschedule at no extra charge. Same-day cancellations may forfeit the session, but we try to be flexible where possible.',
  },
  {
    question: 'Do you offer online tutoring?',
    answer:
      'In-person tutoring is the main offer, but online Zoom or Google Meet sessions can be arranged for package holders who occasionally cannot meet in person.',
  },
  {
    question: 'What grades and subjects do you tutor?',
    answer:
      'We tutor CAPS Mathematics, Mathematical Literacy, and Physical Sciences for Grade 8 to Grade 12 learners, from core foundation gaps through to distinction-level exam preparation with personalized pacing and affordable lesson packages.',
  },
];

const contactEmail = 'projectodysseus.maths@gmail.com';
const whatsappNumber = '27679327754';
const whatsappEnquiryHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
  'Hi Project Odysseus. I would like to ask about tutoring support.',
)}`;
const enquiryThrottleKey = 'po_react_enquiry_last_submit';
const enquiryThrottleMs = 30000;
const businessUrl = 'https://projectodysseus.live';

const localBusinessSchema = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  '@id': `${businessUrl}/#business`,
  name: 'Project Odysseus Tutoring',
  description:
    'CAPS-aligned tutoring and learning intelligence for Grade 8-12 learners in Cape Town, including Mathematics, Mathematical Literacy, and Physical Sciences.',
  url: businessUrl,
  image: `${businessUrl}/images/og-image-placeholder.svg`,
  email: contactEmail,
  telephone: `+${whatsappNumber}`,
  areaServed: {
    '@type': 'City',
    name: 'Cape Town',
  },
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Cape Town',
    addressRegion: 'Western Cape',
    addressCountry: 'ZA',
  },
};

const faqPageSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  })),
};

type EnquiryFormState = {
  name: string;
  email: string;
  grade: string;
  message: string;
  website: string;
};

type EnquiryStatus =
  | { tone: 'idle'; message: string }
  | { tone: 'success' | 'error' | 'info'; message: string };

const initialEnquiryForm: EnquiryFormState = {
  name: '',
  email: '',
  grade: '',
  message: '',
  website: '',
};

const feedback = [
  ['Parent', 'They focus on your weak points and do not just explain the concept but enable understanding on how to solve it and what to do if you get stuck.'],
  ['Learner', 'Excellent quality of tutoring'],
  ['Parent', 'Their main concern is the learner who is in need!'],
  ['Learner', 'It’s very helpful for people who don’t understand'],
  ['Parent', 'Attention to detail'],
];

function Impact() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (paused || reduced) return;
    const timer = window.setInterval(() => {
      setIndex(current => (current + 1) % feedback.length);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [paused, reduced]);

  return (
    <section className="po-impact po-wrap po-block" id="impact">
      <div>
        <p className="po-label">2026 family survey</p>
        <h2>What families noticed</h2>
        <div className="po-stats">
          <p><strong>6 of 6</strong>parents and guardians saw better subject understanding.</p>
          <p><strong>5 of 6</strong>parents and guardians rated the tutoring experience 5 out of 5.</p>
          <p><strong>9 of 10</strong>learners reported feeling more confident in their subject.</p>
        </div>
      </div>
      <figure
        aria-label="Family feedback"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {feedback.map(([role, quote], i) => (
          <div key={quote} aria-hidden={!reduced && index !== i}>
            <blockquote>“{quote}”</blockquote>
            <p>{role}</p>
          </div>
        ))}
      </figure>
    </section>
  );
}

const subjects = [
  { title: 'Mathematics', icon: TriangleRight, grades: '8–12', text: 'Work through algebra, geometry and functions. Learn how to choose a method when an exam question looks unfamiliar.' },
  { title: 'Mathematical Literacy', icon: ChartPie, grades: '10–12', text: 'Use budgets, maps and everyday data to practise calculations and explain what the numbers mean.' },
  { title: 'Physical Sciences', icon: Atom, grades: '10–12', text: 'Connect forces, circuits and chemical reactions to real situations before tackling the equations.' },
];

function SubjectList() {
  return (
    <section className="po-subjects">
      <div className="po-wrap po-block">
        <p className="po-label">CAPS curriculum</p>
        <h2>Our programmes</h2>
        {subjects.map(({ title, grades, text, icon: Icon }) => (
          <article key={title}>
            <Icon aria-hidden="true" strokeWidth={1.35} />
            <div><small>Grades {grades}</small><h3>{title}</h3></div>
            <p>{text}</p>
            <a href="/#enquiry" aria-label={`Enquire about ${title}`}><ArrowUpRight /></a>
          </article>
        ))}
        <Link to="/programs">Explore grades and availability <ArrowRight /></Link>
      </div>
    </section>
  );
}

function WhyOdysseusSection() {
  return (
    <section id="approach" className="po-block po-wrap po-approach">
      <div>
        <p className="po-label">The Odysseus approach</p>
        <h2>More than tutoring.<br /><em>Progress you can see.</em></h2>
        <ol>
          <li><b>Assess the gaps.</b> We look at recent work together and find the first step that feels difficult.</li>
          <li><b>Teach at their pace.</b> A tutor works through an example, then asks your child to explain it back.</li>
          <li><b>Practise with purpose.</b> Short exercises target the exact skill that needs attention.</li>
          <li><b>Track progress.</b> See what’s improving and which topic your child will tackle next.</li>
        </ol>
      </div>
      <div className="po-example">
        <img loading="lazy" src="/images/pexels-5905494.webp" width="1800" height="1200" alt="A tutor working alongside a learner" />
        <figure>
          <figcaption>Mathematics · 2026 learner survey</figcaption>
          <p>Before tutoring <span>Most recent mark</span></p>
          {[[40, 87], [13, 58], [25, 29]].map(([before, recent]) => (
            <div className="po-marks" key={before}>
              <span>{before}%</span>
              <ArrowRight aria-hidden="true" />
              <strong>{recent}%</strong>
            </div>
          ))}
          <small>Three learners shared these marks in our survey. Individual results vary.</small>
        </figure>
      </div>
    </section>
  );
}

export function PublicHomeRoute() {
  return (
    <PublicLayout>
      <StructuredData data={[localBusinessSchema, faqPageSchema]} />
      <section className="po-hero po-wrap">
        <div>
          <p className="po-label">Grades 8–12 <span>•</span> CAPS tutoring</p>
          <h1>Great minds<br /> aren’t born.<br /> <em>They’re developed.</em></h1>
          <p className="po-lead">Personalised tutoring in Cape Town that builds confidence, deepens understanding and helps learners reach their potential.</p>
          <a className="po-button" href="#enquiry">Start your learning journey <ArrowUpRight /></a>
          <p className="po-topics">Mathematics <span>·</span> Maths Literacy <span>·</span> Physical Sciences</p>
        </div>
        <div className="po-art">
          <img src="/images/pexels-7495319.webp" width="1800" height="1200" fetchPriority="high" alt="Smiling student holding an open notebook in class" />
          <svg className="po-stars" viewBox="0 0 100 100" aria-hidden="true">
            <path d="M42 17Q46 53 75 57Q46 61 42 97Q38 61 9 57Q38 53 42 17" />
            <path d="M82 1Q84 18 99 21Q84 23 82 42Q80 23 65 21Q80 18 82 1" />
          </svg>
          <svg className="po-seal" viewBox="0 0 140 140" aria-hidden="true">
            <circle cx="70" cy="70" r="69" />
            <defs><path id="seal-ring" d="M70 70m-50 0a50 50 0 1 1 100 0a50 50 0 1 1 -100 0" /></defs>
            <text><textPath href="#seal-ring" textLength="311">PROJECT ODYSSEUS ✦ CAPE TOWN ✦ </textPath></text>
            <BookOpen x="45" y="52" width="50" height="50" strokeWidth="1.4" />
            <path d="M70 47v-11m-9 13-6-9m24 9 6-9" stroke="currentColor" strokeWidth="2.5" />
          </svg>
        </div>
      </section>
      <div className="po-strip">
        <div className="po-wrap">
          <span><BookOpen />Personalised learning</span>
          <span><GraduationCap />CAPS aligned</span>
          <span><UsersRound />Human-led tutoring</span>
        </div>
      </div>
      <Impact />
      <GreekDivider background="parchment" tone="gold" />
      <SubjectList />
      <WhyOdysseusSection />
      <TutorSection />
      <GreekDivider background="white" tone="gold" />
      <FaqSection />
      <GreekDivider background="slate" tone="gold" />
      <EnquirySection />
    </PublicLayout>
  );
}

export function AboutRoute() {
  return (
    <PublicLayout>
      <AboutContent contactEmail={contactEmail} tutors={<TutorSection />} />
    </PublicLayout>
  );
}

export function ProgramsRoute() {
  const programmes = [
    ['Grade 8-9 foundations', 'Strengthen core number skills, algebra, geometry, and problem-solving habits before gaps compound.'],
    ['Grade 10-11 progression', 'Build confidence with functions, trigonometry, analytical geometry, and exam-style application.'],
    ['Grade 12 exam preparation', 'Target weak topics, sharpen exam technique, and practise under realistic time pressure.'],
  ];

  return (
    <PublicLayout>
      <section className="bg-brand-parchment px-6 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-700">Grade 8-12 support</p>
            <h1 className="greek-display mt-3 text-4xl font-semibold tracking-tight text-slate-950">CAPS tutoring programmes</h1>
            <p className="mt-4 text-sm leading-7 text-slate-600">
              Focused tutoring plans for Mathematics, Mathematical Literacy, and Physical Sciences learners who need stronger foundations, clearer methods, and measurable progress.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {programmes.map(([title, description]) => (
              <article key={title} className="rounded-[1.5rem] border border-brand-marble bg-white p-6 shadow-sm shadow-slate-200/50">
                <h2 className="text-xl font-semibold text-brand-obsidian">{title}</h2>
                <p className="mt-3 text-sm leading-7 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
          <div className="mt-10 grid gap-6 border-t border-brand-marble pt-8 text-sm leading-7 text-slate-600 sm:grid-cols-3">
            <div><h2 className="font-semibold text-brand-obsidian">Where</h2><p>In-person tutoring in Cape Town, usually at a home or study space.</p></div>
            <div><h2 className="font-semibold text-brand-obsidian">When</h2><p>Monday to Sunday, subject to tutor availability.</p></div>
            <div><h2 className="font-semibold text-brand-obsidian">Fees and packages</h2><p>Contact us for current pricing and package options.</p></div>
          </div>
          <a className="mt-8 inline-flex rounded-full bg-brand-navy px-5 py-3 text-sm font-semibold text-white" href="/#enquiry">
            Ask about the right programme
          </a>
        </div>
      </section>
      <SubjectList />
    </PublicLayout>
  );
}


export function PrivacyRoute() {
  return (
    <LegalRoute title="Privacy">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Last updated: 9 August 2026</p>
      <p>
        This privacy notice explains how Project Odysseus handles personal information for tutoring, learner progress tracking,
        parent or guardian reporting, tutor operations, NGO partner reporting, and platform administration. It is written for
        practical launch readiness and should be reviewed by a legal professional.
      </p>

      <LegalSection title="Information We Collect">
        <p>Depending on how you use the platform, we may collect and process:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Learner information such as name, grade, school context, contact details, account email, assigned tutor, cohort, status, and onboarding information.</li>
          <li>Parent or guardian information such as name, email, phone number, relationship to the learner, communication preference, and report-access permissions.</li>
          <li>Tutor information such as profile details, assigned learners or classes, session records, notes needed for tutoring operations, availability or workflow status, and payment-adjacent admin records where applicable.</li>
          <li>Academic and operational records such as assignments, submissions, uploaded files, marks, feedback, released results, progress summaries, attendance, session notes, and support history.</li>
          <li>NGO partner records such as partner name, permitted cohorts, contact person, and aggregate reporting outputs.</li>
          <li>Account, security, and technical information such as login events, role permissions, audit logs, privacy request records, browser or device diagnostics, and error reports.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Learners And Minors">
        <p>
          Many learners using Project Odysseus are minors. We treat learner names, contact details, marks, feedback, uploaded
          work, tutor notes, attendance, and progress information as sensitive education data. Parent or guardian involvement
          may be required for onboarding, reporting, correction requests, deletion requests, and other privacy decisions.
        </p>
      </LegalSection>

      <LegalSection title="How We Use Information">
        <p>We use personal information to:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>provide tutoring services, assignments, feedback, progress tracking, and learner support;</li>
          <li>manage accounts, roles, tutor allocations, classes, results, releases, reports, and operational workflows;</li>
          <li>communicate with learners, parents, guardians, tutors, admins, and approved partners;</li>
          <li>protect the platform through authentication, role-based access, audit logs, retention controls, and error monitoring;</li>
          <li>respond to access, correction, deletion, retention, safety, and support requests.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Who Can Access Data">
        <p>
          Access is role-based. Learners see their own dashboard, assignments, results, progress, and support surfaces. Tutors
          see only the learners, classes, submissions, and session workflows assigned to them. Admin users can manage operational
          records needed to run the tutoring service. Parents or guardians can see released reports only for linked learners
          where report access is enabled. NGO partners receive cohort-level reporting intended to exclude learner names,
          guardian contacts, individual feedback, and raw submission content.
        </p>
      </LegalSection>

      <LegalSection title="Uploads And Learning Records">
        <p>
          Assignment submissions and uploaded files may include learner answers, images, documents, or other schoolwork. These
          files are used for review, marking, feedback, progress tracking, and auditability. Learners and guardians should avoid
          uploading unrelated personal documents or sensitive information that is not needed for tutoring.
        </p>
      </LegalSection>

      <LegalSection title="Third-Party Services">
        <p>
          Project Odysseus uses service providers to operate the platform, including Supabase for authentication, database, and
          storage services, hosting providers for the website and portal, Formspree for website enquiries, and the visitor's email or WhatsApp app when those contact options are used,
          and error monitoring for technical diagnostics. We do not intentionally send learner
          marks, private notes, uploaded file contents, or guardian contact details to monitoring tools.
        </p>
        <p>
          Project Odysseus includes an AI careers assistant ("Odie"). To generate a response, we send the learner's current
          question, up to eight preceding chat messages, and the careers-profile details shown in Odie (interests, preferred
          subjects, saved careers, and APS target) to third-party AI provider Groq. Groq may process this information on servers
          outside South Africa. We do not intentionally send guardian contact details, marks, uploaded files, or full identity
          records to the AI provider. If you would prefer that your child not use the AI assistant, please contact us.
        </p>
        <p>
          Project Odysseus also uses AI-assisted assignment grading. When a learner submits work, the platform may send the
          submitted answer sheet or uploaded file and the assignment rubric to Google Gemini so it can draft marks and feedback
          for a human reviewer. Private legacy tutor memos are not sent to Gemini. Gemini may process this information on
          servers outside South Africa. Draft AI marks are never released automatically; a tutor or admin still reviews and
          saves the final mark manually.
        </p>
      </LegalSection>

      <LegalSection title="Security And Retention">
        <p>
          We use Supabase authentication, role-based access controls, row-level security, audit logging, and operational
          retention processes to reduce the risk of unauthorised access. No online service can guarantee perfect security.
          Records are retained only as long as needed for tutoring operations, support, audit, legal, financial, or safety
          reasons, then deleted or anonymised where the platform retention process allows.
        </p>
      </LegalSection>

      <LegalSection title="POPIA And Privacy Requests" id="privacy-requests">
        <p>
          You may ask to access, correct, or delete personal information, subject to identity checks, guardian authority where
          a learner is a minor, and any retention duties that require us to keep or anonymise records instead of deleting them.
          To make a privacy request, email <a className="font-semibold text-brand-deepBlue underline-offset-4 hover:underline" href={`mailto:${contactEmail}?subject=${encodeURIComponent('Privacy request - Project Odysseus')}`}>{contactEmail}</a> with your name,
          the learner or account involved, the request type, and enough detail for us to verify and respond safely.
        </p>
      </LegalSection>
    </LegalRoute>
  );
}

export function TermsRoute() {
  return (
    <LegalRoute title="Terms">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Last updated: 8 June 2026</p>
      <p>
        These terms apply to Project Odysseus tutoring services, learner dashboards, tutor workflows, parent or guardian report
        access, NGO partner reporting, and related admin features.
      </p>

      <LegalSection title="Tutoring Service Expectations">
        <p>
          Project Odysseus provides educational support, tutoring structure, assignments, feedback, and progress visibility. It
          does not replace school attendance, school assessment duties, medical advice, legal advice, or professional educational
          assessments, and it does not guarantee a specific mark, grade, result, or admission outcome.
        </p>
      </LegalSection>

      <LegalSection title="Accounts And Role Access">
        <p>
          Portal access is role-based. Students, parents or guardians, tutors, admins, and NGO partners must use only their own
          accounts and must not try to view another role's protected information. Login details must be kept private. If account
          details, learner records, guardian links, tutor allocations, or report permissions look incorrect, tell Project
          Odysseus promptly so the record can be reviewed.
        </p>
      </LegalSection>

      <LegalSection title="Learner Work, Uploads, And Feedback">
        <p>
          Learners may submit assignments, documents, images, answers, or other schoolwork for tutoring review. Uploaded content
          must be relevant to the tutoring task and must not include material the learner is not allowed to share. Tutors and
          admins may review, mark, return, replace, or remove submissions where needed for the tutoring workflow, safety, or
          platform operation.
        </p>
      </LegalSection>

      <LegalSection title="Sessions, Attendance, And Communication">
        <p>
          Tutoring sessions depend on agreed scheduling, learner readiness, accurate contact details, and respectful
          communication. Session notes, attendance records, progress summaries, and parent or guardian communications may be
          recorded so the team can support the learner consistently and resolve disputes or operational questions.
        </p>
      </LegalSection>

      <LegalSection title="Parent, Guardian, And NGO Access">
        <p>
          Parent or guardian access is limited to linked learners and released reports that Project Odysseus has enabled for
          that guardian relationship. NGO partner reports are intended for authorised cohort-level reporting and should not be
          used to identify individual learners unless a separate, approved process exists.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable Use">
        <p>You must not misuse the service, including by:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>impersonating another learner, parent, guardian, tutor, admin, or partner;</li>
          <li>attempting to bypass role permissions, Supabase security rules, or protected routes;</li>
          <li>uploading harmful, illegal, unrelated, or privacy-invasive content;</li>
          <li>sharing another person's academic records, feedback, contact details, or private notes without permission;</li>
          <li>using tutoring communication channels for harassment, spam, or non-tutoring purposes.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Payments And Admin Records">
        <p>
          Where payments, packages, invoices, tutor pay, or reconciliation records apply, those records are handled for
          operational administration, support, and retention purposes. Specific pricing, cancellation, refund, or package terms
          may be confirmed separately during onboarding or direct communication.
        </p>
      </LegalSection>

      <LegalSection title="Suspension, Corrections, And Changes">
        <p>
          Project Odysseus may restrict access where an account is misused, where a learner safety or privacy concern exists,
          where payment or operational records need review, or where the platform must protect other users. We may update these
          terms as the tutoring platform changes. For account, correction, deletion, or privacy questions, contact
          <a className="ml-1 font-semibold text-brand-deepBlue underline-offset-4 hover:underline" href={`mailto:${contactEmail}?subject=${encodeURIComponent('Terms or account question - Project Odysseus')}`}>{contactEmail}</a>.
        </p>
      </LegalSection>
    </LegalRoute>
  );
}

function PublicLayout({ children }: { children: ReactNode }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isContactObscured, setIsContactObscured] = useState(false);
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  const closeMenu = () => setIsMenuOpen(false);

  useEffect(() => {
    if (!isMenuOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isMenuOpen]);

  useEffect(() => {
    setIsContactObscured(false);
    const sections = ['tutors', 'enquiry'].map((id) => document.getElementById(id)).filter((section): section is HTMLElement => section !== null);
    if (!sections.length) return;

    const visibleSections = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visibleSections.add(entry.target);
        else visibleSections.delete(entry.target);
      });
      setIsContactObscured(visibleSections.size > 0);
    });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <div className="po-site min-h-screen text-slate-950">
      <header className="sticky top-0 z-40 border-b border-brand-navy/10 bg-white/80 shadow-sm shadow-brand-navy/10 backdrop-blur-xl supports-[backdrop-filter]:bg-white/70">
        <nav className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link className="flex min-w-0 items-center gap-2 rounded-lg text-base font-semibold tracking-tight text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean focus-visible:ring-offset-2 sm:gap-3 sm:text-lg" to="/" onClick={closeMenu}>
            <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-2xl">
              <img className="h-full w-full object-contain" src="/images/project-odysseus-logo-transparent.png" alt="" />
            </span>
            <span className="greek-display truncate text-xl">Project Odysseus</span>
          </Link>
          <div className="hidden items-center gap-2 text-sm font-semibold md:flex">
            <Link className="rounded-full px-3 py-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean focus-visible:ring-offset-2" to="/about">About</Link>
            <Link className="rounded-full px-3 py-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean focus-visible:ring-offset-2" to="/programs">Programmes</Link>
            <a href="/#tutors">Our tutors</a>
            <a href="/#approach">Results</a>
            <a className="rounded-full px-3 py-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean focus-visible:ring-offset-2" href="/#faq">FAQ</a>
          </div>
          <a className="po-button" href="/#enquiry" onClick={closeMenu}>Enquire now <ArrowUpRight /></a>
          <button
            className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white text-brand-navy shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean focus-visible:ring-offset-2 md:hidden"
            type="button"
            aria-controls="public-mobile-menu"
            aria-expanded={isMenuOpen}
            aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setIsMenuOpen((current) => !current)}
          >
            <span className="sr-only">{isMenuOpen ? 'Close menu' : 'Open menu'}</span>
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {isMenuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
          <div
            id="public-mobile-menu"
            className={`absolute inset-x-0 top-full border-b border-slate-200 bg-white px-4 py-4 shadow-lg md:hidden ${
              isMenuOpen ? 'block' : 'hidden'
            }`}
          >
            <div className="mx-auto grid max-w-7xl gap-1 text-sm font-semibold">
              <Link className="rounded-lg px-4 py-3 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean" to="/about" onClick={closeMenu}>About</Link>
              <Link className="rounded-lg px-4 py-3 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean" to="/programs" onClick={closeMenu}>Programmes</Link>
              <a className="px-4 py-3" href="/#tutors" onClick={closeMenu}>Our tutors</a>
              <a className="px-4 py-3" href="/#approach" onClick={closeMenu}>Results</a>
              <a className="rounded-lg px-4 py-3 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean" href="/#faq" onClick={closeMenu}>FAQ</a>
            </div>
          </div>
        </nav>
      </header>
      <main>{children}</main>
      {!isContactObscured && <a
        className="fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-700 text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2 md:hidden"
        href={whatsappEnquiryHref}
        target="_blank"
        rel="noreferrer"
        aria-label="Ask about tutoring support on WhatsApp"
        title="WhatsApp us about tutoring"
      >
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12.04 2a9.84 9.84 0 0 0-8.52 14.76L2 22l5.38-1.42A9.98 9.98 0 0 0 12.04 22 10 10 0 0 0 12.04 2Zm0 18.18a8.18 8.18 0 0 1-4.17-1.14l-.3-.18-3.2.84.86-3.1-.2-.32a8.02 8.02 0 0 1-1.25-4.32 8.22 8.22 0 1 1 8.26 8.22Zm4.5-6.16c-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.13-.16.24-.63.8-.77.96-.14.16-.29.18-.53.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.14-.25-.02-.38.1-.5.12-.1.25-.28.37-.42.13-.14.17-.24.25-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47c-.16 0-.43.06-.65.3-.23.25-.86.84-.86 2.05s.88 2.38 1 2.54c.12.16 1.73 2.64 4.19 3.7.59.25 1.04.4 1.4.52.59.19 1.12.16 1.54.1.47-.07 1.46-.6 1.67-1.17.2-.58.2-1.07.14-1.17-.06-.1-.22-.16-.47-.28Z" />
        </svg>
        <span className="sr-only">WhatsApp us about tutoring</span>
      </a>}
      <footer className="border-t border-slate-200 bg-white px-6 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 text-sm text-slate-600">
          <p>Project Odysseus · CAPS tutoring in Cape Town</p>
          <div className="flex flex-wrap gap-4">
            <Link to="/about">About</Link>
            <Link to="/programs">Tutoring programmes</Link>
            <Link to="/privacy">Privacy</Link>
            <a href="/privacy#privacy-requests">POPIA requests</a>
            <Link to="/terms">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function TutorSection() {
  const mobileCarouselRef = useRef<HTMLDivElement>(null);
  const [activeTutor, setActiveTutor] = useState(0);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const container = mobileCarouselRef.current;

    if (!container) return;

    let scrollTimeout: number;
    const handleScroll = () => {
      window.clearTimeout(scrollTimeout);

      scrollTimeout = window.setTimeout(() => {
        const cards = Array.from(container.children) as HTMLElement[];

        const containerBounds = container.getBoundingClientRect();
        const containerCenter = containerBounds.left + containerBounds.width / 2;

        let closestIndex = 0;
        let closestDistance = Infinity;

        cards.forEach((card, index) => {
          const cardBounds = card.getBoundingClientRect();
          const cardCenter = cardBounds.left + cardBounds.width / 2;
          const distance = Math.abs(containerCenter - cardCenter);

          if (distance < closestDistance) {
            closestDistance = distance;
            closestIndex = index;
          }
        });

        setActiveTutor(closestIndex);
      }, 100);

    };

    container.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      container.removeEventListener("scroll", handleScroll);
      window.clearTimeout(scrollTimeout);
    };
  }, []);

  return (
    <section id="tutors" className="bg-brand-parchment py-16">
      <div className="mx-auto max-w-7xl px-6">
        <SectionIntro title="Meet your tutors" eyebrow="Our tutors">
          Find a teaching style that fits how you learn.
        </SectionIntro>

        {/* Mobile carousel */}
        <div
          ref={mobileCarouselRef}
          className="
            mt-10 flex items-start gap-4 overflow-x-auto snap-x snap-mandatory pb-4
            [-ms-overflow-style:none]
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
            sm:hidden
          "
        >
          {tutors.map((tutor) => (
            <div
              key={tutor.name}
              className="w-[85%] shrink-0 snap-center"
            >
              <TutorCard tutor={tutor} />
            </div>
          ))}
        </div>

        {/* Mobile carousel indicators */}
        <div className="mt-2 flex justify-center sm:hidden">
          {tutors.map((tutor, index) => (
            <button
              key={tutor.name}
              type="button"
              aria-label={`Show ${tutor.name}`}
              aria-pressed={index === activeTutor}
              onClick={() => {
                const container = mobileCarouselRef.current;
                const card = container?.children[index] as HTMLElement | undefined;

                if (!card) return;

                container?.scrollTo({
                  left: card.getBoundingClientRect().left - container.getBoundingClientRect().left + container.scrollLeft - (container.clientWidth - card.clientWidth) / 2,
                  behavior: prefersReducedMotion ? 'instant' : 'smooth',
                });

                setActiveTutor(index);
              }}
              className="grid h-11 w-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean"
            >
              <span className={`h-2 rounded-full transition-all motion-reduce:transition-none ${index === activeTutor ? 'w-6 bg-brand-deepBlue' : 'w-2 bg-slate-400'}`} />
            </button>
          ))}
        </div>

        {/* Tablet + desktop grid */}
        <div className="mt-10 hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3">
          {tutors.map((tutor) => (
            <TutorCard key={tutor.name} tutor={tutor} />
          ))}
        </div>
      </div>
    </section>
  );
}

function TutorCard({ tutor }: { tutor: (typeof tutors)[number] }) {
  const [isBioVisible, setIsBioVisible] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();
  const bioId = useId();
  const transitionClass = prefersReducedMotion ? '' : 'transition duration-300 ease-out';

  return (
    <article
      data-reveal-child
      className="group overflow-hidden rounded-[1.5rem] border border-brand-marble bg-white shadow-sm shadow-slate-200/50"
    >
      <div className="relative overflow-hidden">
        <img
          className={`aspect-[4/3] w-full object-cover ${transitionClass} ${prefersReducedMotion ? '' : 'group-hover:scale-[1.03]'}`}
          src={tutor.image}
          style={{ objectPosition: tutor.imagePosition }}
          alt={`${tutor.name}, ${tutor.role} for ${tutor.subject}`}
          decoding="async"
          height={tutor.imageHeight}
          loading="lazy"
          width={tutor.imageWidth}
        />
      </div>
      <div className="p-5">
        <h3 className="text-xl font-semibold text-brand-obsidian">{tutor.name}</h3>
        <p className="mt-2 text-sm font-semibold text-brand-deepBlue">{tutor.subject}</p>
        <p className="po-focus">{tutor.focus}</p>
        <button
          aria-controls={bioId}
          aria-expanded={isBioVisible}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-brand-aegean/30 bg-brand-aegean/[0.06] px-4 text-sm font-semibold text-brand-deepBlue transition hover:bg-brand-aegean/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-aegean"
          onClick={() => setIsBioVisible((visible) => !visible)}
          type="button"
        >
          {isBioVisible ? 'Hide tutor bio' : 'Read tutor bio'}
        </button>
        <div id={bioId} hidden={!isBioVisible} className="mt-4 text-sm leading-6 text-slate-600">
          <strong className="block">{tutor.role}</strong>
          {tutor.bio}
        </div>
      </div>
    </article>
  );
}



function FaqSection() {
  return (
    <section id="faq" className="bg-white py-16">
      <div className="mx-auto max-w-4xl px-6">
        <SectionIntro title="Frequently asked questions" eyebrow="Tutoring details">
          Find quick answers about sessions, subjects, rescheduling, and online support.
        </SectionIntro>
        <div className="mt-10 grid gap-3">
          {faqs.map((faq, index) => <FaqItem key={faq.question} faq={faq} index={index} />)}
        </div>
      </div>
    </section>
  );
}

function FaqItem({ faq, index }: { faq: (typeof faqs)[number]; index: number }) {
  const [isOpen, setIsOpen] = useState(false);
  const answerId = `faq-answer-${index}`;
  const questionId = `faq-question-${index}`;

  return (
    <article data-reveal-child className="rounded-lg border border-brand-marble bg-brand-parchment">
      <h3>
        <button
          id={questionId}
          className="flex w-full items-center justify-between gap-4 rounded-lg px-5 py-4 text-left text-base font-semibold text-slate-950 transition hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-aegean"
          type="button"
          aria-controls={answerId}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((current) => !current)}
        >
          <span>{faq.question}</span>
          <svg
            className={`h-5 w-5 shrink-0 text-brand-aegean transition-transform duration-200 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </button>
      </h3>
      <div
        id={answerId}
        className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
        role="region"
        aria-labelledby={questionId}
        aria-hidden={!isOpen}
      >
        <div className="overflow-hidden">
          <p className="px-5 pb-5 text-sm leading-6 text-slate-600">{faq.answer}</p>
        </div>
      </div>
    </article>
  );
}



const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function EnquirySection() {
  const [days, setDays] = useState<string[]>([]);
  const preference = days.length ? 'Preferred days: ' + days.join(', ') : '';
  const [form, setForm] = useState<EnquiryFormState>(initialEnquiryForm);
  const [status, setStatus] = useState<EnquiryStatus>({ tone: 'idle', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formspreeEndpoint = (window as Window & { __PO_FORMSPREE_ENDPOINT__?: string })
    .__PO_FORMSPREE_ENDPOINT__?.trim();

  function updateField(field: keyof EnquiryFormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function buildWhatsappHref(details: EnquiryFormState) {
    const message = `Hi Project Odysseus. My name is ${details.name || 'a learner/parent'}${
      details.grade ? ` for Grade ${details.grade}` : ''
    }. I would like to enquire about tutoring for 2027.`;

    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent([message, preference].filter(Boolean).join(' '))}`;
  }

  const enquiryMessage = [form.message.trim(), preference].filter(Boolean).join('\n');

  function validateForm() {
    const name = form.name.trim();
    const email = form.email.trim();
    const message = enquiryMessage;

    if (form.website.trim()) {
      return 'Spam protection blocked this submission.';
    }

    if (name.length < 2 || name.length > 80 || /<[^>]+>/.test(name)) {
      return 'Please enter a valid name.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return 'Please enter a valid email address.';
    }

    if (!form.grade) {
      return "Please select the student's grade.";
    }

    if (/<[^>]+>/.test(message) || message.length > 2000) {
      return 'Please keep the message under 2000 characters and remove HTML.';
    }

    const lastSubmit = Number(window.sessionStorage.getItem(enquiryThrottleKey) || '0');
    if (Date.now() - lastSubmit < enquiryThrottleMs) {
      return 'Please wait a few seconds before submitting again.';
    }

    return '';
  }

  async function submitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationMessage = validateForm();
    if (validationMessage) {
      setStatus({ tone: 'error', message: validationMessage });
      return;
    }

    if (!formspreeEndpoint) {
      setStatus({ tone: 'error', message: 'Enquiries are not configured yet. Please use WhatsApp or email us.' });
      return;
    }

    const trimmedForm = {
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      message: enquiryMessage,
    };

    setIsSubmitting(true);
    setStatus({ tone: 'info', message: 'Sending your enquiry...' });

    try {
      const response = await fetch(formspreeEndpoint, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedForm.name,
          email: trimmedForm.email,
          grade: trimmedForm.grade,
          message: trimmedForm.message,
          _subject: `Tutoring enquiry from ${trimmedForm.name}`,
        }),
      });

      if (!response.ok) {
        throw new Error('Formspree rejected the enquiry.');
      }

      window.sessionStorage.setItem(enquiryThrottleKey, String(Date.now()));
      setForm(initialEnquiryForm);
      setDays([]);
      setStatus({ tone: 'success', message: 'Thanks — your enquiry has been sent. We will be in touch shortly.' });
    } catch {
      setStatus({ tone: 'error', message: 'We could not send your enquiry. Please try again or contact us by WhatsApp or email.' });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section id="enquiry" className="bg-slate-950 px-6 py-16 text-white">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[minmax(0,1fr)_480px] lg:items-start">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-brand-gold">2027 enrolment</p>
          <h2 className="mt-3 text-4xl font-semibold tracking-tight">Plan your child’s 2027 school year.</h2>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300">
            We tutor Monday to Sunday, subject to available slots. Tell us which days suit your family and we’ll check with a tutor for your subject.
          </p>
          <fieldset className="po-days" disabled={isSubmitting}>
            <legend>Which days work for you? (Optional)</legend>
            <div>
              {weekdays.map(day => (
                <button type="button" key={day} aria-label={day} aria-pressed={days.includes(day)}
                  onClick={() => setDays(current => current.includes(day)
                    ? current.filter(item => item !== day)
                    : [...current, day])}>
                  {day.slice(0, 3)}
                </button>
              ))}
            </div>
            <p aria-live="polite">{preference || 'Select any days to include them in your enquiry.'}</p>
          </fieldset>
          <div className="mt-6 flex flex-wrap gap-3">
            <a className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800" href={buildWhatsappHref(form)} target="_blank" rel="noreferrer">
              WhatsApp us
            </a>
            <a className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10" href={`mailto:${contactEmail}${preference ? `?body=${encodeURIComponent(preference)}` : ''}`}>
              Email us
            </a>
          </div>
        </div>
        <form className="rounded-lg border border-white/10 bg-white/10 p-5 backdrop-blur" aria-describedby="enquiry-helper" onSubmit={submitEnquiry}>
          <h3 className="text-xl font-semibold text-white">Quick enquiry</h3>
          <div className="hidden" aria-hidden="true">
            <label htmlFor="enquiry-website">Website</label>
            <input
              id="enquiry-website"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(event) => updateField('website', event.target.value)}
            />
          </div>
          <div className="mt-5 grid gap-4">
            <label className="grid gap-1 text-sm font-medium text-slate-300" htmlFor="enquiry-name">
              Your name
              <input
                id="enquiry-name"
                name="name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                aria-describedby="enquiry-helper enquiry-status"
                className="rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/40"
                placeholder="John Smith"
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium text-slate-300" htmlFor="enquiry-email">
              Email address
              <input
                id="enquiry-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                aria-describedby="enquiry-helper enquiry-status"
                className="rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/40"
                placeholder="john@example.com"
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium text-slate-300" htmlFor="enquiry-grade">
              Student grade
              <select
                id="enquiry-grade"
                name="grade"
                required
                aria-describedby="enquiry-helper enquiry-status"
                className="rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-white outline-none transition focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/40"
                value={form.grade}
                onChange={(event) => updateField('grade', event.target.value)}
              >
                <option className="text-slate-950" value="">Select grade...</option>
                {['8', '9', '10', '11', '12'].map((grade) => (
                  <option className="text-slate-950" key={grade} value={grade}>
                    Grade {grade}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium text-slate-300" htmlFor="enquiry-message">
              Message
              <textarea
                id="enquiry-message"
                name="message"
                rows={4}
                maxLength={2000}
                aria-describedby="enquiry-helper enquiry-status"
                className="resize-none rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/40"
                placeholder="Tell us about the learner's goals or current challenge."
                value={form.message}
                onChange={(event) => updateField('message', event.target.value)}
              />
            </label>
          </div>
          <p
            id="enquiry-status"
            className={
              status.message
                ? `mt-4 rounded-lg px-3 py-2 text-sm ${
                status.tone === 'success'
                  ? 'bg-green-500/[0.15] text-green-200'
                  : status.tone === 'error'
                    ? 'bg-red-500/[0.15] text-red-200'
                    : 'bg-sky-500/[0.15] text-sky-200'
                  }`
                : 'sr-only'
            }
            role={status.tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
          >
            {status.message}
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-5 w-full rounded-lg bg-brand-gold px-4 py-3 text-sm font-semibold text-brand-obsidian transition hover:bg-[#f7d24f]"
          >
            {isSubmitting ? 'Sending enquiry...' : 'Send enquiry'}
          </button>
          <p id="enquiry-helper" className="mt-3 text-xs leading-5 text-slate-400">
            Your enquiry is sent securely to Project Odysseus. You can also contact us by WhatsApp or email.
          </p>
        </form>
      </div>
    </section>
  );
}

function LegalRoute({ title, children }: { title: string; children: ReactNode }) {
  return (
    <PublicLayout>
      <main className="px-6 py-16">
        <article className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-950">{title}</h1>
          <div className="mt-6 space-y-4 text-sm leading-7 text-slate-600">{children}</div>
          <Link className="mt-8 inline-flex rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800" to="/">Back home</Link>
        </article>
      </main>
    </PublicLayout>
  );
}

function LegalSection({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight text-slate-950">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function SectionIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-700">{eyebrow}</p>
      <h2 className="greek-display mt-3 text-4xl font-semibold tracking-tight text-slate-950">{title}</h2>
      <p className="mt-4 text-sm leading-7 text-slate-600">{children}</p>
    </div>
  );
}
