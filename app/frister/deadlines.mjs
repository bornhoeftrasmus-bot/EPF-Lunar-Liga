const MONTHS = {
  januar: 1,
  februar: 2,
  marts: 3,
  april: 4,
  maj: 5,
  juni: 6,
  juli: 7,
  august: 8,
  september: 9,
  oktober: 10,
  november: 11,
  december: 12,
};

function decodeHtml(text = "") {
  return text
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;|&#8211;/gi, "–")
    .replace(/&mdash;|&#8212;/gi, "—")
    .replace(/&aelig;/gi, "æ")
    .replace(/&oslash;/gi, "ø")
    .replace(/&aring;/gi, "å")
    .replace(/&AElig;/g, "Æ")
    .replace(/&Oslash;/g, "Ø")
    .replace(/&Aring;/g, "Å");
}

function htmlToLines(html) {
  return decodeHtml(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>|<\/li>|<\/h[1-6]>|<\/div>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export const SOURCES = [
  { key: 'liga', label: 'Lunar Ligaen', url: 'https://www.danskpadelforbund.dk/turnering/dpf-holdliga/' },
  { key: '4p', label: 'Lunar Ligaen 4P', url: 'https://www.danskpadelforbund.dk/turnering/dpf-holdliga-4p/' },
];

const registrationLinks = {
  'Forår 2027': {
    liga: 'https://www.rankedin.com/en/teamleague/981/lunar-ligaen-forar-2027/info',
    '4p': 'https://www.rankedin.com/en/teamleague/982/lunar-ligaen-4p-forar-2027/info',
  },
};
const monthPattern = Object.keys(MONTHS).join('|');
const dated = new RegExp('^(\\d{1,2})\\.\\s*('+monthPattern+')\\s*[–—-]\\s*(.+)$', 'i');
const explicit = new RegExp('deadline\\s+for\\s+tilmelding\\s+er\\s+d\\.\\s*(\\d{1,2})\\.\\s*('+monthPattern+')\\s+(20\\d{2})\\s+kl\\.\\s*(\\d{1,2})[:.](\\d{2})', 'i');
const closing = /tilmelding.*(?:lukker|slutter|frist)/i;
const deadlineWords = /deadline|sidste frist|skal (?:afvikles|være afviklet)|sidste spilledag/i;
const pad = n => String(n).padStart(2,'0');
function isoDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month-1 && date.getUTCDate() === day
    ? `${year}-${pad(month)}-${pad(day)}` : null;
}
export function localClock(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB',{
    timeZone:'Europe/Copenhagen',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  return {date:`${parts.year}-${parts.month}-${parts.day}`,time:`${parts.hour}:${parts.minute}`};
}
export function parseDeadlines(html, source) {
  const lines=htmlToLines(html);
  const headingIndex=lines.findIndex(line => (source.key==='4p'
    ? /^Lunar Ligaen\s+4P\s*[–—-]\s*(Forår|Efterår)\s+(20\d{2})$/i
    : /^Lunar Ligaen\s*[–—-]\s*(Forår|Efterår)\s+(20\d{2})$/i).test(line));
  if (headingIndex < 0) return null;
  const seasonMatch=lines[headingIndex].match(/(Forår|Efterår)\s+(20\d{2})$/i);
  const kind=seasonMatch[1].toLowerCase()==='forår'?'Forår':'Efterår';
  const year=Number(seasonMatch[2]), season=kind+' '+year;
  const end=lines.findIndex((line,i)=>i>headingIndex && /Lunar Ligaen.*generel information/i.test(line));
  const section=lines.slice(headingIndex+1,end<0?headingIndex+40:end);
  const result=[];
  const registration=section.map(line=>line.match(explicit)).find(Boolean);
  if(registration){
    const [,day,month,y,h,m]=registration;
    const date=isoDate(Number(y),MONTHS[month.toLowerCase()],Number(day));
    if(date && Number(h)<24 && Number(m)<60){
      result.push({date,time:pad(h)+':'+m,title:'Tilmelding af hold lukker',kind:'registration',season,formats:[source.key]});
    }
  }
  for(const line of section){
    const match=line.match(dated);
    if(!match) continue;
    const title=match[3].trim().replace(/\.+$/,'');
    const isRegistration=closing.test(title);
    if(!isRegistration && !deadlineWords.test(title)) continue;
    if(isRegistration && result.some(x=>x.kind==='registration')) continue;
    const month=MONTHS[match[2].toLowerCase()];
    const date=isoDate(year,month,Number(match[1]));
    if(!date)continue;
    result.push({date,title:isRegistration?'Tilmelding af hold lukker':title,kind:isRegistration?'registration':'deadline',season,formats:[source.key]});
  }
  return result.length ? {season,items:result} : null;
}
export function upcomingDeadlines(results, now=new Date()){
  const clock=localClock(now);
  const map=new Map();
  for(const result of results.filter(Boolean)) for(const item of result.items){
    if(item.date<clock.date || (item.date===clock.date && item.time && clock.time>=item.time)) continue;
    const key=[item.season,item.date,item.time??'',item.title].join('|');
    const existing=map.get(key);
    if(existing) existing.formats=[...new Set([...existing.formats,...item.formats])];
    else map.set(key,{...item,formats:[...item.formats]});
  }
  return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date)||(a.time??'23:59').localeCompare(b.time??'23:59')||a.title.localeCompare(b.title,'da'));
}
export function formatLabel(item){
  return item.formats.length===2?'Lunar Ligaen & 4P':SOURCES.find(s=>s.key===item.formats[0])?.label??'Lunar Ligaen';
}
export function signupLinks(item){
  if(item.kind!=='registration') return [];
  return SOURCES.filter(s=>item.formats.includes(s.key)).map(s=>{
    const direct=registrationLinks[item.season]?.[s.key];
    const short=s.key==='4p'?'4P':'Ligaen';
    return {label:direct?'Tilmeld '+short:'Se '+short+' hos DPF',url:direct??s.url};
  });
}
