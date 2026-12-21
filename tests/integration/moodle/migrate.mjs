import { readdirSync, readFileSync } from 'node:fs';
import { docker } from './docker.mjs';

export function sql(env, input) {
  return docker(env, ['exec', '-T', 'db', 'psql', '-U', 'postgres', '-Atq', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'], input);
}

export function migrate(env) {
  const path = new URL('../../../supabase/migrations/', import.meta.url);
  const names = readdirSync(path).filter(name => /^\d{14}_.+\.sql$/.test(name)).sort();
  if (!names.length || sql(env, "select to_regclass('public.profiles') is null;") !== 't') {
    throw new Error('Migrations require a fresh portal fixture');
  }
  // Same timestamp order as the CLI, each migration in its own transaction.
  const statements = names.map(name =>
    '\\echo ' + name + '\nbegin;\n' + readFileSync(new URL(name, path), 'utf8') + '\ncommit;\n');
  sql(env, statements.join('\n') + "notify pgrst, 'reload schema';");
  return names.length;
}
