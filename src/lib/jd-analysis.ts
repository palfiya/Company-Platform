const SKILL_TERMS = ["javascript","typescript","python","java","sql","react","next.js","node.js","figma","excel","communication","leadership","analytics","product management","machine learning","data analysis","problem solving","customer research","user research","testing","aws","cloud","c++","go"];
const REQUIREMENT_LABELS: Array<[RegExp,string]> = [
  [/\b(?:bachelor|undergraduate|degree|enrolled|graduat(?:e|ing))\b/i,"Degree or enrollment"],
  [/\b(?:experience|years? of|proficien(?:t|cy)|strong knowledge|familiarity)\b/i,"Experience and skills"],
  [/\b(?:internship|intern|full.time|permanent|contract)\b/i,"Role type"],
  [/\b(?:visa|work authori[sz]ation|sponsorship|eligible to work)\b/i,"Work authorization"],
  [/\b(?:remote|hybrid|on.site|in.office)\b/i,"Work arrangement"]
];

/** Extracts only phrases found in the source text. It does not invent qualifications. */
export function analyzeJobDescription(description: string) {
  const plain = description.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi,"&").replace(/\s+/g," ").trim();
  const lower = plain.toLowerCase();
  const skills = SKILL_TERMS.filter(term => new RegExp(`(^|[^a-z0-9.+#])${escapeRegex(term)}([^a-z0-9.+#]|$)`, "i").test(lower));
  const qualifications = REQUIREMENT_LABELS.flatMap(([pattern,label]) => {
    const excerpts = Array.from(plain.matchAll(new RegExp(`[^.!?]*${pattern.source}[^.!?]*[.!?]?`, "gi"))).map(match => match[0].trim()).filter(Boolean).slice(0, 3);
    return excerpts.map(text => ({ label, text: text.slice(0, 240) }));
  });
  return { skills, qualifications };
}

/** Gives a short source-grounded overview by retaining the opening sentences. */
export function summarizeJobDescription(description: string) {
  const plain = description.replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&").replace(/\s+/g," ").trim();
  const sentences = plain.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map(sentence => sentence.trim()).filter(sentence => sentence.length > 25) ?? [];
  const summary = sentences.slice(0,2).join(" ");
  if (summary.length <= 360) return summary || plain.slice(0,360);
  return `${summary.slice(0,357).replace(/\s+\S*$/,"")}…`;
}

function escapeRegex(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
