import type { CareerSummary } from '../../features/students/studentCareersRepository';
import { careerFields } from './careerFields';
import { careerProviders } from './careerProviders';
import { careerRoleById, careerRoles } from './careerRoles';

export function careerGuidance(id: string) {
  const role = careerRoleById.get(id);
  if (!role) return undefined;
  const field = careerFields[role.field];
  return {
    field,
    subjects: role.subjects ?? field.subjects,
    next: role.next ?? field.next,
    providers: (role.providers ?? field.providers).map(key => careerProviders[key]),
    artwork: role.artwork ?? field.artwork,
  };
}

export const careerSubjectOptions = [...new Set(careerRoles.flatMap(role =>
  [...(role.subjects ?? careerFields[role.field].subjects)],
))].sort();

export function expandCareerCatalogue(existing: readonly CareerSummary[]): CareerSummary[] {
  const byId = new Map(existing.map(career => [career.id, career]));
  for (const role of careerRoles) {
    const field = careerFields[role.field];
    const previous = byId.get(role.id);
    byId.set(role.id, {
      ...(previous ?? { id: role.id, title: role.title, description: role.work, category: field.title }),
      sectorId: field.sector,
      fieldId: role.field,
      suggestedSubjects: [...(role.subjects ?? field.subjects)],
      artworkId: role.artwork ?? field.artwork,
      searchTerms: [...(role.aliases ?? [])],
    });
  }
  return [...byId.values()];
}
