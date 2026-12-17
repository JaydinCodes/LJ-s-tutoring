import type { ReactNode } from 'react';
import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, GraduationCap, MapPin, UsersRound } from 'lucide-react';

const philosophy = [
  { name: 'Learn', definition: 'Encounter a new idea through clear explanations and guided practice.' },
  { name: 'Understand', definition: 'Make sense of the reasoning behind it, not just memorise the answer.' },
  { name: 'Apply', definition: 'Use that understanding independently in unfamiliar problems and real situations.' },
  { name: 'Teach', definition: 'Explain what you know to someone else and help them understand it too.' },
];

const values = [
  ['Understanding', 'Prioritise comprehension over memorisation.'],
  ['Independence', 'Develop learners who can think for themselves.'],
  ['Knowledge-sharing', 'Empower learners to educate others.'],
  ['Accessibility', 'Make quality education accessible wherever possible.'],
  ['Integrity', 'Maintain honesty, accountability and educational excellence.'],
  ['Community', 'Invest in the youth and future of Mitchell’s Plain.'],
  ['Stewardship', 'Use our resources responsibly and sustainably.'],
];

const commitments = [
  ['Affordable education', 'Keep structured, high-quality learning within reach of more families.'],
  ['University student employment', 'Create meaningful work opportunities for university students through tutoring.'],
  ['School partnerships', 'Build relationships with schools to support learners and complement classroom teaching.'],
  ['Community programmes', 'Develop opportunities for young people to learn together beyond the classroom.'],
  ['Educational accessibility', 'Work towards reducing barriers to learning and useful educational resources.'],
];

function LearningJourney() {
  const [active, setActive] = useState(0);

  return (
    <section className="po-about-journey" aria-labelledby="about-philosophy">
      <div className="po-wrap po-about-section">
        <div className="po-about-philosophy-intro">
          <h2 id="about-philosophy">Our educational philosophy</h2>
          <p>We do not require learners to fall in love with a subject. We seek to equip them with the understanding, competence and independence to apply what they learn and pass that knowledge on to others.</p>
        </div>
        <ol className="po-about-steps" aria-label="Learning journey">
          {philosophy.map((step, index) => (
            <li key={step.name}>
              <button type="button" aria-pressed={active === index} aria-controls="about-step-detail" onClick={() => setActive(index)}>
                <span>{step.name}</span>
                {index < philosophy.length - 1 && <ArrowRight aria-hidden="true" />}
                {index === philosophy.length - 1 && <UsersRound aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ol>
        <div className="po-about-step-detail" id="about-step-detail" aria-live="polite" aria-atomic="true">
          <strong>{philosophy[active].name}</strong>
          <p>{philosophy[active].definition}</p>
        </div>
      </div>
    </section>
  );
}

export function AboutContent({ contactEmail, tutors }: { contactEmail: string; tutors: ReactNode }) {
  const tutorEnquiry = `mailto:${contactEmail}?subject=${encodeURIComponent('Prospective tutor enquiry')}`;
  const partnershipEnquiry = `mailto:${contactEmail}?subject=${encodeURIComponent('Community partnership enquiry')}`;

  return (
    <div className="po-about">
      <section className="po-wrap po-about-hero" aria-labelledby="about-title">
        <div className="po-about-hero-copy">
          <p className="po-label">Who we are</p>
          <h1 id="about-title">Understand.<br />Apply.<br /><em>Empower.</em></h1>
          <p className="po-about-lead">Project Odysseus is a community-rooted education organisation dedicated to advancing academic understanding, independent thinking and knowledge-sharing among the youth of Mitchell’s Plain.</p>
          <a className="po-about-text-link" href="#vision-2035">Explore our vision <ArrowDown aria-hidden="true" /></a>
        </div>
        <figure className="po-about-hero-image">
          <img src="/images/pexels-5905494.webp" width="1800" height="1200" fetchPriority="high" alt="A teacher guiding a learner through written work" />
          <figcaption><MapPin aria-hidden="true" /> Our focus: Mitchell’s Plain, Cape Town</figcaption>
        </figure>
      </section>

      <section className="po-about-purpose" aria-label="Our mission and vision">
        <div className="po-wrap po-about-purpose-grid">
          <article>
            <BookOpen aria-hidden="true" />
            <h2>Our mission</h2>
            <p>To provide accessible, structured and high-quality education through dedicated tutors, effective learning resources and meaningful community partnerships.</p>
          </article>
          <article>
            <GraduationCap aria-hidden="true" />
            <h2>Our vision</h2>
            <p>To establish a lasting educational institution in Mitchell’s Plain that empowers generations of young people to understand, apply and share knowledge.</p>
          </article>
        </div>
      </section>

      <LearningJourney />

      <section className="po-about-values po-wrap po-about-section" aria-labelledby="about-values">
        <div>
          <p className="po-label">What guides us</p>
          <h2 id="about-values">Our core values</h2>
        </div>
        <dl>
          {values.map(([name, description]) => (
            <div key={name}>
              <dt>{name}</dt><dd>{description}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="po-about-community" aria-labelledby="about-community">
        <div className="po-wrap po-about-section po-about-community-grid">
          <div className="po-about-community-story">
            <p className="po-label">Our community</p>
            <h2 id="about-community">Our commitment to Mitchell’s Plain</h2>
            <img src="/images/tutoring-study-pexels-6503156.jpg" width="1600" height="1067" loading="lazy" decoding="async" alt="Two people working through learning resources together" />
          </div>
          <dl>
            {commitments.map(([name, description]) => (
              <div key={name}><dt>{name}</dt><dd>{description}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <section id="vision-2035" className="po-about-future" aria-labelledby="about-future-title">
        <div className="po-wrap po-about-section po-about-future-grid">
          <div>
            <p className="po-about-future-label">Vision 2035 · Our future ambition</p>
            <h2 id="about-future-title">A permanent home for learning.</h2>
            <p>Our long-term ambition is to establish an Odysseus Education Centre in Mitchell’s Plain — a permanent space where generations of young people can access education, study together and share knowledge.</p>
            <p className="po-about-future-note">This is a future ambition, not an existing facility.</p>
          </div>
          <div className="po-about-future-plan">
            <p>What we envision for the centre</p>
            <ul>
              <li><GraduationCap aria-hidden="true" /><span>Classrooms</span></li>
              <li><BookOpen aria-hidden="true" /><span>Study spaces</span></li>
              <li><BookOpen aria-hidden="true" /><span>Educational resources</span></li>
              <li><UsersRound aria-hidden="true" /><span>Community learning programmes</span></li>
            </ul>
          </div>
        </div>
      </section>

      {tutors}

      <section className="po-about-action po-wrap po-about-section" aria-labelledby="about-action">
        <div>
          <p className="po-label">Get involved</p>
          <h2 id="about-action">Help us build a future through education.</h2>
        </div>
        <div className="po-about-action-links">
          <a href="/#enquiry"><span><strong>Parents &amp; guardians</strong><small>Enquire about tutoring for your child.</small></span><ArrowUpRight aria-hidden="true" /></a>
          <a href={tutorEnquiry}><span><strong>Prospective tutors</strong><small>Register your interest in teaching with us.</small></span><ArrowUpRight aria-hidden="true" /></a>
          <a href={partnershipEnquiry}><span><strong>Community partners</strong><small>Start a conversation about working together.</small></span><ArrowUpRight aria-hidden="true" /></a>
        </div>
      </section>
    </div>
  );
}
