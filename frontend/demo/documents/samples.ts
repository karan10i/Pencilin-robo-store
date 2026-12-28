// The documents every customer of the trial starts with. All content is invented.
import { readBlocks } from "./blocks";
import { writeDocx } from "./docx";
import { writePdf } from "./pdf";

interface Sample {
  path: string;
  data: Blob;
  daysAgo: number;
}

const pdf = (title: string, html: string) => writePdf(readBlocks(html), { title });
const word = (html: string) => writeDocx(readBlocks(html));

let samples: Sample[] | undefined;

export const sampleFiles = (): Sample[] =>
  (samples ??= [
    { path: "/Documents/Sample letter.docx", data: word(LETTER), daysAgo: 12 },
    { path: "/Documents/Sample report.pdf", data: pdf("Sample report", REPORT), daysAgo: 9 },
    { path: "/College/Reading list.pdf", data: pdf("Reading list", note("Reading list", ["Chapter 4 by Monday", "Two papers on water storage", "Notes for the seminar"])), daysAgo: 20 },
    { path: "/House/Things to repair.docx", data: word(note("Things to repair", ["Kitchen tap", "Window in the hall", "Second shelf in the cupboard"])), daysAgo: 30 },
    { path: "/Family recipes.pdf", data: pdf("Family recipes", note("Family recipes", ["Lemon rice", "Tomato chutney", "Coconut biscuits"])), daysAgo: 41 },
    { path: "/Interview questions.docx", data: word(note("Interview questions", ["What did you build last year?", "What would you do differently?", "What do you want to learn?"])), daysAgo: 6 },
    { path: "/Warranty for the fridge.pdf", data: pdf("Warranty for the fridge", note("Warranty for the fridge", ["Valid for two years", "Keep the receipt", "Call before sending it in"])), daysAgo: 75 },
    { path: "/Balcony garden handbook.pdf", data: pdf("Balcony garden handbook", HANDBOOK), daysAgo: 3 },
    { path: "/Weekend trip plan.docx", data: word(TRIP), daysAgo: 1 },
  ]);

const note = (title: string, lines: string[]) =>
  `<h1>${title}</h1><p>A sample document. Everything in it is invented.</p><ul>${lines.map((line) => `<li>${line}</li>`).join("")}</ul>`;

// The same two as in backend/samples.
const LETTER = `
<h1>Sample letter</h1>
<p>This Word document is turned into pages so it can be read in the browser.</p>
<h2>What to check</h2>
<ul>
  <li>Headings, lists and tables look right</li>
  <li>Text can be selected</li>
  <li>It works on a phone</li>
</ul>
<table>
  <tr><td>Row 1, column 1</td><td>Row 1, column 2</td></tr>
  <tr><td>Row 2, column 1</td><td>Row 2, column 2</td></tr>
</table>
<hr>
<p>Second page.</p>`;

const REPORT = `
<h1>Sample report</h1>
<p>A PDF with two pages, to try scrolling, zooming and selecting text.</p>
<h2>Page one</h2>
<p>Phones show it the same way as computers.</p>
<hr>
<h2>Page two</h2>
<p>The end.</p>`;

const TRIP = `
<h1>Weekend trip plan</h1>
<p>Two days by train, with a walk by the lake. This is a sample: <em>every detail in it is invented.</em></p>
<h2>Times</h2>
<table>
  <tr><td><strong>When</strong></td><td><strong>What</strong></td><td><strong>Note</strong></td></tr>
  <tr><td>Saturday, 8:10</td><td>Train from platform 4</td><td>Seats are in the second coach</td></tr>
  <tr><td>Saturday, 11:30</td><td>Leave the bags at the guest house</td><td>Rooms are ready from 14:00</td></tr>
  <tr><td>Saturday, 15:00</td><td>Walk around the lake</td><td>About 9 km, mostly flat</td></tr>
  <tr><td>Sunday, 10:00</td><td>Market in the old town</td><td>Bring cash and a bag</td></tr>
  <tr><td>Sunday, 17:45</td><td>Train home</td><td>Arrives at 21:05</td></tr>
</table>
<h2>To pack</h2>
<ul>
  <li>Walking shoes and a rain jacket</li>
  <li>Water bottle, and something to eat on the train</li>
  <li>Phone charger</li>
  <li>The tickets, on paper too</li>
</ul>
<h2>Still to do</h2>
<ol>
  <li>Ask the guest house if breakfast is included.</li>
  <li>Check the weather on Friday evening.</li>
  <li>Water the plants before leaving.</li>
</ol>`;

const HANDBOOK = `
<h1>Balcony garden handbook</h1>
<p><em>How to grow herbs, leaves and tomatoes in pots, from the first bag of soil to the winter break.</em></p>
<p>This handbook is a sample document. It is long enough to try the reader: open the list of contents, search for a word such as “water”, change the paper colour, and close it half way. The next time you open it, it goes on where you stopped.</p>
<h2>What is inside</h2>
<ul>
  <li>Choosing a spot, and counting the hours of sun</li>
  <li>Pots, soil and drainage</li>
  <li>Sowing seeds and planting young plants</li>
  <li>Watering and feeding</li>
  <li>Plants that are easy to begin with</li>
  <li>Common problems</li>
  <li>A calendar for the year</li>
</ul>
<h2>How to use it</h2>
<p>Read the first two chapters before you buy anything. They take ten minutes and save the most common mistakes. After that, begin with three pots and not with ten. A small garden that you look at every day does better than a large one that you visit on Sundays.</p>
<hr>
<h1>1. Choosing a spot</h1>
<h2>Counting the sun</h2>
<p>Light decides what can grow. Pick a day without clouds and look at the balcony every hour, from the morning until the evening. Write down when the sun reaches the floor and when it leaves. Do the same for the railing, which often gets an hour or two more.</p>
<table>
  <tr><td><strong>Hours of sun</strong></td><td><strong>What grows well</strong></td></tr>
  <tr><td>Less than 3</td><td>Mint, parsley, ferns</td></tr>
  <tr><td>3 to 5</td><td>Lettuce, spinach, chives, peas</td></tr>
  <tr><td>5 to 7</td><td>Beans, radishes, strawberries</td></tr>
  <tr><td>More than 7</td><td>Tomatoes, chillies, basil, rosemary</td></tr>
</table>
<h2>Wind and heat</h2>
<p>High balconies are windy. Wind dries the soil and breaks soft stems, so put tall plants near the wall and tie them to a stick. A wall that faces the afternoon sun stores heat and gives it back at night. Tomatoes like this. Lettuce doesn't, and turns bitter.</p>
<h2>Weight</h2>
<p>Wet soil is heavy: a pot that holds 40 litres can weigh as much as a small adult. Put large pots close to the wall, where a balcony is strongest, and ask the owner of the building if you plan more than a few.</p>
<hr>
<h1>2. Pots and soil</h1>
<h2>The right size</h2>
<p>A pot that is too small has to be watered twice a day in summer. When you are not sure, take the larger one.</p>
<table>
  <tr><td><strong>Plant</strong></td><td><strong>Litres</strong></td><td><strong>Depth</strong></td></tr>
  <tr><td>Chives, basil</td><td>2 to 3</td><td>15 cm</td></tr>
  <tr><td>Lettuce, spinach</td><td>5</td><td>15 cm</td></tr>
  <tr><td>Beans, peas</td><td>10</td><td>25 cm</td></tr>
  <tr><td>Chillies</td><td>10 to 12</td><td>25 cm</td></tr>
  <tr><td>Tomatoes</td><td>20 or more</td><td>35 cm</td></tr>
</table>
<h2>Drainage</h2>
<p>Every pot needs a hole at the bottom. Roots that stand in water rot within days, and the leaves above turn yellow as if the plant were dry. Lay a piece of broken pot over the hole, so that water gets out and soil stays in.</p>
<h2>Soil</h2>
<p>Soil from a field or park becomes hard in a pot. Use potting soil, and mix in a third of compost for plants that eat a lot. Fill the pot to two fingers below the edge. This space holds the water while it sinks in.</p>
<p>Old soil can be used again. Take out the roots in autumn, mix in fresh compost, and don't plant tomatoes in the same soil two years in a row.</p>
<hr>
<h1>3. Sowing and planting</h1>
<h2>Seeds or young plants</h2>
<p>Lettuce, radishes, beans and peas are easy from seed. Tomatoes and chillies need eight weeks indoors before they can go out, so in the first year buy them as young plants.</p>
<h2>Sowing step by step</h2>
<ol>
  <li>Fill the pot, press the soil down lightly, and water it.</li>
  <li>Lay the seeds on top. Leave more room than seems right.</li>
  <li>Cover them with soil about twice as deep as the seed is thick. Very small seeds stay on the surface.</li>
  <li>Write the name and the date on a stick.</li>
  <li>Keep the soil damp until the first leaves show.</li>
  <li>When the plants touch each other, take out the weaker ones.</li>
</ol>
<h2>Planting out</h2>
<p>A plant that has lived behind a window gets sunburn outside. Put it out for two hours on the first day, and a little longer each day for a week. Plant it in the evening, water it well, and give it shade on the first sunny day.</p>
<hr>
<h1>4. Water and food</h1>
<h2>When to water</h2>
<p>Push a finger into the soil. When it is dry down to the second joint, water until some comes out at the bottom. When it is damp, wait. This test is better than any timetable, because a cool week and a hot week need very different amounts.</p>
<p>Water in the morning if you can. Aim at the soil and not at the leaves: wet leaves at night bring mould.</p>
<h2>Going away</h2>
<ul>
  <li>For a weekend: water well and move the pots into the shade.</li>
  <li>For a week: stand small pots in a tray with damp towels at the bottom.</li>
  <li>For longer: ask a neighbour, and offer them the harvest.</li>
</ul>
<h2>Feeding</h2>
<p>Fresh potting soil feeds a plant for about six weeks. After that, give liquid plant food every two weeks, a little weaker than the bottle says. Herbs need less, because too much food makes them large and tasteless. Stop feeding in autumn.</p>
<hr>
<h1>5. Plants to begin with</h1>
<h2>Herbs</h2>
<h3>Mint</h3>
<p>Grows in the shade and can't be stopped. Give it a pot of its own, or it takes over the others.</p>
<h3>Basil</h3>
<p>Wants sun and warmth. Pick the tips and not single leaves, and it grows bushy. Take the flowers off.</p>
<h3>Chives</h3>
<p>Come back every spring. Cut them two fingers above the soil.</p>
<h2>Leaves</h2>
<h3>Lettuce</h3>
<p>Sow a little every two weeks, so that it isn't ready all at once. Pick the outer leaves, and the plant goes on growing from the middle.</p>
<h3>Spinach</h3>
<p>Likes spring and autumn. In a hot summer it flowers at once.</p>
<h2>Fruit</h2>
<h3>Tomatoes</h3>
<p>Choose a small bush kind for a balcony. Tie it to a stick, take out the shoots between stem and leaf, and shake the flowers a little at noon to help them set fruit.</p>
<h3>Strawberries</h3>
<p>Grow well in a hanging pot, out of reach of snails. The second year gives the most fruit.</p>
<hr>
<h1>6. Common problems</h1>
<table>
  <tr><td><strong>What you see</strong></td><td><strong>Likely reason</strong></td><td><strong>What helps</strong></td></tr>
  <tr><td>Yellow leaves at the bottom</td><td>Too much water, or no food left</td><td>Let the soil dry, then feed</td></tr>
  <tr><td>Brown, dry edges</td><td>Too little water, or wind</td><td>Water well, move out of the wind</td></tr>
  <tr><td>Long, thin stems</td><td>Not enough light</td><td>Move closer to the railing</td></tr>
  <tr><td>Small green insects</td><td>Aphids</td><td>Rinse them off with water, repeat after three days</td></tr>
  <tr><td>White powder on leaves</td><td>Mildew</td><td>Cut those leaves off, give more room</td></tr>
  <tr><td>Flowers fall off</td><td>Too hot or too dry</td><td>Shade at noon, water in the morning</td></tr>
</table>
<h2>When a plant dies</h2>
<p>It happens to everyone. Turn the pot over and look at the roots. White and firm roots mean that the trouble was above the soil. Brown and soft roots mean too much water. Write it on the stick with the name, and try again.</p>
<hr>
<h1>7. The year on a balcony</h1>
<p>The months are for a place with a cold winter. Where it stays warm, begin earlier and take the break in the hottest weeks.</p>
<table>
  <tr><td><strong>Time</strong></td><td><strong>What to do</strong></td></tr>
  <tr><td>Early spring</td><td>Clean the pots, refresh the soil, sow peas and spinach</td></tr>
  <tr><td>Late spring</td><td>Sow beans and lettuce, plant tomatoes after the last cold night</td></tr>
  <tr><td>Summer</td><td>Water every day, feed every two weeks, pick often</td></tr>
  <tr><td>Early autumn</td><td>Sow spinach again, dry herbs for the winter</td></tr>
  <tr><td>Late autumn</td><td>Empty the pots, wrap the ones that stay outside</td></tr>
  <tr><td>Winter</td><td>Rest, and plan the next year</td></tr>
</table>
<h2>Keeping notes</h2>
<p>Write down what you planted, where it stood and when you picked it. After two years these notes know your balcony better than any handbook, this one too.</p>`;
