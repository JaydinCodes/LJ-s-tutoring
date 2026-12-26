import { ExternalLink } from 'lucide-react';
import { careerGuidance } from '../../data/odie-careers/careerCatalogue';

export function CareerSchoolSubjects({ careerId }: { careerId: string }) {
  const guidance = careerGuidance(careerId);
  if (!guidance) return null;
  return <div>
    <p>{guidance.field.why}</p>
    <ul className="discovery-subject-chips" aria-label="School subjects to consider">
      {guidance.subjects.map(subject => <li key={subject}>{subject}</li>)}
    </ul>
    <p>Use these subjects to explore your options. Check the exact programme for compulsory subjects, including which maths stream it accepts.</p>
  </div>;
}

export function CareerTrainingOptions({ careerId }: { careerId: string }) {
  const guidance = careerGuidance(careerId);
  if (!guidance) return null;
  return <div>
    <p>{guidance.next}</p>
    <p>Open the provider or professional body to confirm the programme, current intake and entry rules.</p>
    <ul className="discovery-training-list" aria-label="Training and institution links">
      {guidance.providers.map(route => <li key={route.url}>
        <div>
          <small>{route.type}</small>
          <a href={route.url}>{route.provider} <ExternalLink aria-hidden="true" /></a>
          <p>{route.title}</p>
        </div>
      </li>)}
    </ul>
  </div>;
}
