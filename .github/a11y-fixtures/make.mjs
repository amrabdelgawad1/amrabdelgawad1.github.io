// Small made-up lessons, only for the screen reader check. They use every kind of block a real lesson can hold.
const blocks = `:::flip Words
Lead | A person who might sell.
Offer | A price with terms.
:::
:::steps How a test goes
# First
Read the line.
# Then
Say it back.
:::
:::tabs Two cases
# One
Text for one.
# Two
Text for two.
:::
:::reveal What would you say?
A short answer.
:::
:::scenario A test call
Someone asks a question.
? Answer it
= good | Clear.
? Ignore it
= bad | Not polite.
:::
:::hotspots Points
Start | Where it begins.
End | Where it ends.
:::
:::split A test split
total: 100 | Total
Part one | 60 | seller | Why.
Part two | 40 | fee | Why.
:::
:::clock A test day
9:00 AM - 10:00 AM | Plan | Why.
:::
:::kpi A test card
Calls | 10 | per day | Why.
:::
:::call A test call
me: Sam
Sam: Hello.
Pat: Hi.
> A coach note.
:::`;
const html = lang => (lang === 'ar'
  ? '<h3>عنوان</h3><p>نص قصير للاختبار مع [[كلمة::معنى]].</p><h4>كيف تسير الخطوات</h4><ol><li><strong>اقرأ</strong> السطر.</li><li>كرره.</li><li>دوّنه.</li></ol>'
  : '<h3>Heading</h3><p>A short test line with a [[word::meaning]].</p><h4>How the steps go</h4><ol><li><strong>Read</strong> the line.</li><li>Say it back.</li><li>Write it down.</li></ol><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>');
const q = { l:'easy', q:'A test question?', on:0, a:'An answer.', s:'An answer.', pts:['point'] };
export const lh = { modules:[{ id:'m01', n:1, stage:0, t:'Test module', covers:'Test.', skill:'Test.', outcomes:['Test.'],
  parts:[{ t:'Test lesson', mins:5, s:[{ h:'Start here', b:html('en') + '\n' + blocks }], ex:'<p>A test case.</p>', terms:[['Lead', 'A person.']], q:[q] }],
  assignment:{ t:'Write it', brief:'Write a short answer.', steps:['Write.'], check:['Clear.'], min:20 }, quiz:[{ q:'Pick one', o:['A', 'B'], a:0, why:'Test.' }] }], sources:[], case:{ main:{ name:'Test case', about:'Made up.', facts:[] }, b2b:{ about:'Made up.' } } };
export const acqRows = [{ number:1, items:[{ id:'1.1', type:'lesson', title:'1.1 Test lesson', shortTitle:'Test', bodyMarkdown:'**Start here**\n\nA short test line.\n\n**How the steps go**\n\n1. **Read** the line.\n2. Say it back.\n3. Write it down.\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n' + blocks.replace(/:::steps[\s\S]*?\n:::\n/, '') }] }];
export const psy = { title:{ en:'Test course', ar:'دورة اختبار' }, modules:[{ id:'m0', num:0, title:{ en:'Test module', ar:'وحدة اختبار' }, parts:[{ id:'p1', n:'1', title:{ en:'Part one', ar:'الجزء الأول' } }],
  items:[{ id:'s1-1', part:'p1', type:'section', title:{ en:'Test lesson', ar:'درس اختبار' }, html:{ en:html('en'), ar:html('ar') } }] }], glossary:[] };
export const hts = '<!doctype html><html><head><title>Test</title></head><body><main><h1>Test module</h1><p>This made-up module stands in for a real one. It has a heading, a few plain sentences, a numbered list and nothing else, so the check can open it, read it and report on it. No real lesson text belongs here, only placeholder words.</p><section id="s1"><h2>Test lesson</h2><p>A short test line.</p><ol><li>One.</li><li>Two.</li></ol></section></main></body></html>';
