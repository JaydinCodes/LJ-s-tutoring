import { courseHandler } from './courses.mts';

const fixture = Deno.env.get('MOODLE_FIXTURE');
if (!fixture || fixture === 'disabled') throw new Error('Requires the isolated Moodle fixture');
Deno.serve(courseHandler(JSON.parse(fixture)));
