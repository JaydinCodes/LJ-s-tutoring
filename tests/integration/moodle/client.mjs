// Runs inside the internal Docker network. Only the bootstrap step has the disposable admin credential.
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf8'));
const auth = 'http://auth:9999';
const admin = process.env.SERVICE_KEY;
async function request(url, body, method = 'POST') {
  const response = await fetch(url, {
    method, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + admin, prefer: 'return=representation' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
  });
  const data = await response.json();
  if (!response.ok) {
    const code = String(data.code || data.error_code || 'unknown');
    throw new Error(url.split('?')[0].split('/').pop() + ' ' + response.status + ' ' + (/^\w+$/.test(code) ? code : 'error'));
  }
  return data;
}
const insert = async (table, body) => (await request('http://rest:3000/' + table, body))[0];

async function seed(password) {
  const students = {};
  const profiles = {};
  for (const label of ['alfa', 'bravo', 'peer', 'unlinked', 'pending', 'temporary', 'inactive', 'suspended',
    'tutor', 'admin', 'parent', 'ngo_partner']) {
    const email = label + '@example.test';
    const role = ['tutor', 'admin', 'parent', 'ngo_partner'].includes(label) ? label : 'student';
    const user = await request(auth + '/admin/users', {
      email, password, email_confirm: true, app_metadata: {
        onboarding_role: role, require_password_change: label === 'temporary',
      },
    });
    if (label === 'pending') {continue;}
    const profile = await insert('profiles', {
      auth_user_id: user.id, full_name: 'Fixture ' + label, role, email,
      account_status: label === 'suspended' ? 'suspended' : 'active',
    });
    profiles[label] = profile.id;
  }
  const org = async name => (await insert('organizations', { name, type: 'school', status: 'active' })).id;
  const west = await org('Fictional West');
  const east = await org('Fictional East');
  for (const label of ['alfa', 'bravo', 'peer', 'unlinked', 'temporary', 'inactive', 'suspended']) {
    const organization_id = label === 'bravo' ? east : west;
    const student = await insert('students', {
      profile_id: profiles[label], grade: 'Grade 9', school: 'Fixture School',
      organization_id, status: label === 'inactive' ? 'inactive' : 'active',
    });
    students[label] = { student: student.id, org: organization_id };
  }
  const tutor = await insert('tutors', {
    profile_id: profiles.tutor, subjects: ['Mathematics'], grades: ['Grade 9'], hourly_rate: 350, status: 'active',
  });
  await insert('tutor_vetting_records', {
    tutor_id: tutor.id, status: 'approved', reviewed_at: new Date(Date.now() - 86400000),
    expires_at: new Date(Date.now() + 86400000), evidence_reference: 'fictional-sandbox-vetting',
  });
  const classes = {};
  for (const label of ['alfa', 'bravo', 'hidden', 'extra']) {
    const org = label === 'bravo' ? east : west;
    const record = await insert('classes', {
      name: 'Fictional ' + label, tutor_id: tutor.id, organization_id: org, grade: 'Grade 9',
      day_of_week: 'Monday', start_time: '15:00', end_time: '16:00', status: 'active',
    });
    if (record.organization_id !== org) {throw new Error('Unexpected class organisation');}
    classes[label] = { org, classId: record.id };
    const student = students[label] ?? students.alfa;
    await insert('class_enrollments', { class_id: record.id, student_id: student.student, status: 'active' });
  }
  return { students, classes };
}

async function probe({ label, password, body = {}, invalid }) {
  if (admin) {throw new Error('The probe cannot use an admin key');}
  let token = 'invalid.token.signature';
  if (!invalid) {
    const response = await fetch(auth + '/token?grant_type=password', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: label + '@example.test', password }),
    });
    if (!response.ok) {throw new Error('Fixture sign-in failed ' + response.status);}
    token = (await response.json()).access_token;
  }
  const result = await fetch('http://edge:9000/', {
    method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(12000),
  });
  return { code: result.status, cache: result.headers.get('cache-control'), data: await result.json() };
}

try {
  process.stdout.write(JSON.stringify(input.seed ? await seed(input.password) : await probe(input)) + '\n');
} catch (error) {
  process.stdout.write(JSON.stringify({ failure: error.message.slice(0, 90) }) + '\n');
}
