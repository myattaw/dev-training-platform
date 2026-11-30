import { TRACKS } from '../src/skill-mastery';
const ids = process.argv.slice(2);
for (const t of TRACKS) { if (ids.length && !ids.includes(t.id)) continue;
  console.log(`# ${t.id} (${t.name})`);
  for (const tp of t.topics) { console.log(`## ${tp.id}: ${tp.name} — ${tp.description}`);
    for (const s of tp.skills) console.log(`- ${s.id}: ${s.name} — ${s.description} | prereq=${(s.prerequisites??[]).join(',')} | obj=${(s.objectives??[]).length} | q=${s.questions.length}`); } }
