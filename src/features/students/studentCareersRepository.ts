import { parseStudentCareersApiResponse } from '../../types/studentApiContracts';
import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import careersDataset from '../../data/odie-careers/careers.v1.json';
import coursesDataset from '../../data/odie-careers/courses.v1.json';
import { careerSubjectOptions, expandCareerCatalogue } from '../../data/odie-careers/careerCatalogue';

export interface CareerSummary {
  id: string;
  title: string;
  description?: string;
  category?: string;
  sectorId?: string;
  fieldId?: string;
  suggestedSubjects?: string[];
  artworkId?: string;
  searchTerms?: string[];
  salaryRange?: {
    low: number;
    median: number;
    high: number;
  };
  demandLabel?: string;
  growthLabel?: string;
  pathCategories?: string[];
  forecast?: {
    summary?: string;
    confidence?: string;
    forecastScore?: number;
  };
  relatedCareerIds?: string[];
  educationRoutes?: string[];
  institutionPathCategories?: string[];
  timeToEnterMonths?: { min: number; max: number };
  sourceUrls?: string[];
}

export interface CareerSubjectRequirement {
  label: string;
  acceptedSubjects: string[];
  minimumPercentage: number;
  notes?: string;
}

export interface CareerProgramme {
  id: string;
  institutionId: string;
  institutionName: string;
  qualificationType: string;
  programmeName: string;
  faculty?: string;
  institutionTypes?: string[];
  alignedCareerIds: string[];
  alignmentTags?: string[];
  requirementConfidence?: string;
  applicationNotes?: string[];
  sourceUrl?: string;
  requirements?: {
    minimumAps?: number;
    minimumEnglishPercentage?: number;
    subjectRequirements?: CareerSubjectRequirement[];
    notes?: string[];
  };
}

export interface CareerInstitution {
  id: string;
  name: string;
  city: string;
  institutionTypes?: string[];
  sourceUrl?: string;
}

export interface StudentCareerProfile {
  interests: string[];
  preferredSubjects: string[];
  targetCareers: string[];
  apsTarget: number | null;
  savedCareers: string[];
}

export interface CareerOverview {
  careers?: CareerSummary[];
  institutions?: CareerInstitution[];
  programmes?: CareerProgramme[];
  supportedSubjects?: string[];
  profile?: StudentCareerProfile;
}

const emptyProfile: StudentCareerProfile = {
  interests: [],
  preferredSubjects: [],
  targetCareers: [],
  apsTarget: null,
  savedCareers: [],
};

const E2E_CAREER_PROFILE_STORAGE_KEY = 'project-odysseus:e2e-career-profile';

type CareerProfileRow = {
  interests_json?: unknown;
  preferred_subjects_json?: unknown;
  target_careers_json?: unknown;
  aps_target?: number | null;
  saved_careers_json?: unknown;
};

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function mapProfileRow(row: CareerProfileRow | null): StudentCareerProfile {
  if (!row) {
    return emptyProfile;
  }
  return {
    interests: toStringArray(row.interests_json),
    preferredSubjects: toStringArray(row.preferred_subjects_json),
    targetCareers: toStringArray(row.target_careers_json),
    apsTarget: typeof row.aps_target === 'number' ? row.aps_target : null,
    savedCareers: toStringArray(row.saved_careers_json),
  };
}

async function currentStudentId(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) {
    return null;
  }
  // Capture the non-null client so narrowing survives the awaits below.
  const client = supabase;
  const { data, error } = await client.rpc('current_student_id');
  if (error) throw error;
  return typeof data === 'string' ? data : null;
}

function loadE2ECareerProfile() {
  if (typeof window === 'undefined') return emptyProfile;
  try {
    const value = JSON.parse(window.localStorage.getItem(E2E_CAREER_PROFILE_STORAGE_KEY) ?? 'null') as unknown;
    if (!value || typeof value !== 'object') return emptyProfile;
    const row = value as Partial<StudentCareerProfile>;
    return {
      interests: toStringArray(row.interests),
      preferredSubjects: toStringArray(row.preferredSubjects),
      targetCareers: toStringArray(row.targetCareers),
      apsTarget: typeof row.apsTarget === 'number' ? row.apsTarget : null,
      savedCareers: toStringArray(row.savedCareers),
    };
  } catch {
    return emptyProfile;
  }
}

function saveE2ECareerProfile(profile: StudentCareerProfile) {
  if (typeof window === 'undefined') throw new Error('e2e_storage_unavailable');
  window.localStorage.setItem(E2E_CAREER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  return profile;
}

// Single-stack migration: careers reference data (careers, institutions, subjects)
// is static and bundled; only the learner's own career profile is read from
// Supabase (student_career_profiles, RLS-scoped to the signed-in student),
// replacing the legacy /odie-careers/overview API.
export async function loadCareersOverview() {
  const base = {
    careers: expandCareerCatalogue(careersDataset.careers),
    institutions: coursesDataset.institutions,
    programmes: coursesDataset.courses,
    supportedSubjects: [...new Set([...coursesDataset.supportedSubjects, ...careerSubjectOptions])],
    profile: emptyProfile,
  };
  if (isE2EAuthMockEnabled()) {
    return parseStudentCareersApiResponse({ ...base, profile: loadE2ECareerProfile() }, base);
  }
  if (!isSupabaseConfigured || !supabase) {
    return parseStudentCareersApiResponse(base, base);
  }
  // RLS scopes this to the current student's single row (unique student_id).
  const profileResult = await supabase.from('student_career_profiles').select('*').maybeSingle();
  if (profileResult.error) {
    throw profileResult.error;
  }
  const profile = mapProfileRow((profileResult.data as CareerProfileRow | null) ?? null);
  return parseStudentCareersApiResponse({ ...base, profile }, base);
}

// Student-owned upsert into student_career_profiles (allowed direct Supabase write
// per ADR-0001: a low-risk self-service record, RLS-scoped to the student),
// replacing the legacy PUT /odie-careers/profile API.
export async function saveCareerProfile(profile: StudentCareerProfile): Promise<{ profile: StudentCareerProfile }> {
  if (isE2EAuthMockEnabled()) {
    return { profile: saveE2ECareerProfile(profile) };
  }
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('supabase_not_configured');
  }
  // Capture the non-null client so narrowing survives the await below.
  const client = supabase;
  const studentId = await currentStudentId();
  if (!studentId) {
    throw new Error('student_profile_missing');
  }
  const payload = {
    student_id: studentId,
    interests_json: profile.interests,
    preferred_subjects_json: profile.preferredSubjects,
    target_careers_json: profile.targetCareers,
    aps_target: profile.apsTarget,
    saved_careers_json: profile.savedCareers,
    updated_at: new Date().toISOString(),
  };
  // supabase-js insert/upsert typing resolves the values arg to never[] for some
  // tables; the codebase's established pattern (see classManagementMutations) is to
  // cast the query builder to the upsert shape.
  const result = await (client.from('student_career_profiles') as unknown as {
    upsert: (row: typeof payload, options: { onConflict: string }) => {
      select: (columns: string) => { single: () => Promise<{ data: unknown; error: Error | null }> };
    };
  })
    .upsert(payload, { onConflict: 'student_id' })
    .select('*')
    .single();
  if (result.error) {
    throw result.error;
  }
  return { profile: mapProfileRow(result.data as CareerProfileRow) };
}
