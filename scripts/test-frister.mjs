import assert from 'node:assert/strict';
import {SOURCES,parseDeadlines,upcomingDeadlines,signupLinks,formatLabel} from '../app/frister/deadlines.mjs';
const fixture = source => `<h3>${source.label} – Forår 2027</h3>
<p>Deadline for tilmelding er d. 10. januar 2027 kl. 23:55.</p>
<p>10. januar – Tilmelding af hold lukker</p>
${source.key === 'liga' ? '<p>1. februar – Sidste frist for ændring af Elite-kamp</p>' : ''}
<p>3. februar – Sidste frist for hjemmekampe</p>
<p>10. februar – Sidste frist for spillerlister</p>
<h2>${source.label} – Generel information</h2>
<p>11. februar – Deadline uden for sæsonens tidslinje</p>`;
const parsed=SOURCES.map(s=>parseDeadlines(fixture(s),s));
for(const now of ['2026-12-30T08:00:00Z','2027-01-01T00:00:00Z','2027-01-10T22:54:59Z']){
  const rows=upcomingDeadlines(parsed,new Date(now));
  assert.equal(rows[0].date,'2027-01-10');
  assert.equal(rows[0].time,'23:55');
  assert.equal(rows[0].season,'Forår 2027');
  assert.equal(rows[0].formats.length,2);
  assert.equal(signupLinks(rows[0]).length,2);
  assert.equal(rows.filter(r=>r.kind==='registration').length,1);
  assert.equal(formatLabel(rows[1]),'Lunar Ligaen');
  assert.equal(formatLabel(rows[2]),'Lunar Ligaen & 4P');
}
const after=upcomingDeadlines(parsed,new Date('2027-01-10T22:55:00Z'));
assert.equal(after[0].date,'2027-02-01');
assert.equal(after.some(x=>x.kind==='registration'),false);
assert.deepEqual(upcomingDeadlines([null,null]),[]);
assert.equal(parseDeadlines('<p>Ukendt sæson</p>',SOURCES[0]),null);
const autumn=parseDeadlines('<h3>Lunar Ligaen – Efterår 2027</h3><p>Deadline for tilmelding er d. 10. august 2027 kl. 23:55.</p><p>10. august – Tilmelding af hold lukker</p><p>15. august – Sidste frist for indskrivning</p>',SOURCES[0]);
assert.equal(autumn.season,'Efterår 2027'); assert.equal(autumn.items.length,2);
assert.equal(signupLinks(autumn.items[0])[0].url,SOURCES[0].url);
assert.equal(upcomingDeadlines([null,parsed[1]],new Date('2026-12-30T08:00:00Z'))[0].formats[0],'4p');
assert.ok(!parsed[0].items.some(x=>x.date==='2027-02-11'));
console.log('PASS: year rollover, 23:55 cutoff, exact two links, de-duplication, separate formats, fall source, failure/partial source');
