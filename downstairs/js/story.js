/* The story. Each floor is one function. G is the game: say, ask, write, hold, pick, wait, walk.
   In a line, | is a held breath. S is what the player has told us; it lives in memory and nowhere else. */
window.Story = (() => {
  const S = {}; const blank = () => { for (const k in S) delete S[k]; Object.assign(S, { name: '', age: 'little', mask: 5, shut: {}, said: {}, slow: null, mum: null, dad: null, owned: [], stay: [], own: 'unnamed', second: null, who: '', chose: '' }); }; blank();
  const MASK = ['funny', 'strong', 'good', 'easy', 'clever', 'quiet'];
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const who = (word, p) => p === 'she' ? { n: word, s: 'she', o: 'her', p: 'her', has: 'has', is: 'is', was: 'was', d: "doesn't", v: 's' } : p === 'he' ? { n: word, s: 'he', o: 'him', p: 'his', has: 'has', is: 'is', was: 'was', d: "doesn't", v: 's' } : { n: word, s: 'they', o: 'them', p: 'their', has: 'have', is: 'are', was: 'were', d: "don't", v: '' };
  const quote = s => { s = s.trim().replace(/^["'\u201c]+|["'\u201d]+$/g, ''); return '\u201c' + s + (/[.!?\u2026]$/.test(s) ? '' : '.') + '\u201d'; };
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const real = s => /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(s) ? s.trim() : '', little = () => S.age === 'little';
  const near = s => { s = s.trim().replace(/[.!?\s]+$/, ''); return /^I(\b|['\u2019])/.test(s) || /^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1); };

  /* 0 */
  async function outside(G) {
    const { say, ask, write, wait, St, Sc } = G;
    await St.set('outside', 'outside', { ax: 0, fade: 0, load: .06, zoom: 1.2 }); Sc.bed('rain', 1, 2); Sc.play('rain'); St.go({ fade: 1 }, 2600); St.go({ ax: .22 }, 15000);
    await wait(1800); G.storm();
    await say("It's raining.| You've been standing here for a while.");
    await say("You know this house. You've dreamed about it, with the rooms in the wrong order.");
    S.name = cap(real(await write("What did they call you, when you were small?", { max: 24, place: 'a name, or a nickname', lines: 1, skip: "I'd rather not say" })));
    if (S.name) await say(`${S.name}.| Nobody's said it like that in years.`); else await say("That's all right. It knows who you are.");
    St.go({ ax: .55 }, 9000);
    const a = await ask("How old were you when you stopped telling people things?", ['Four or five', 'Six or seven', 'Eight or nine', 'Ten or eleven', 'Twelve or thirteen', 'Older than that', "I can't remember not doing it"], { cols: 2, skip: false, about: 'the one about how old you were' });
    S.age = ['five', 'seven', 'eight', 'ten', 'twelve', 'fourteen', 'little'][a.i]; S.ageOpen = a.i === 6;
    await say(S.ageOpen ? "Then it started early. Hold on to that. Somebody downstairs has been counting." : `${cap(S.age)}.| Remember that number. You'll meet it again.`);
    await say("There's someone standing in the upstairs window.||\nThey were there before you came up the path.");
    const k = await ask("The door's in front of you.", ['Knock', 'Just go in'], { skip: false, quiet: true });
    if (k.i === 0) { Sc.s.knock(); await wait(2600); Sc.s.knockBack(); St.go({ gl: .5 }, 80).then(() => St.go({ gl: 0 }, 300)); await wait(2500); await say("Three knocks come back.||\nFrom the inside.", { slow: 1 }); }
    Sc.s.creak(2.8); await St.go({ az: 1 }, 2600); await say("The upstairs window is empty now."); St.go({ ax: 1, zoom: 1.7 }, 3600, 'in'); await St.go({ fade: 0 }, 3400, 'in'); Sc.bed('rain', 0, 2); Sc.bed('rainroof', .8, 2);
  }

  /* 1 */
  async function hall(G) {
    const { say, ask, wait, St, Sc } = G;
    await St.set('hall', 'hall', { ax: -9, ay: -9, fade: 0, load: .1 }); St.air('dust'); Sc.play('hall'); await St.go({ fade: 1 }, 2600);
    await say("This is where visitors wait.| Nobody's ever been shown further in than this.");
    await say("There are six faces on the wall.| They're all yours.");
    const m = await ask("Which one do you wear the most?", ['The funny one', 'The strong one', 'The good one', 'The easy one, who never minds', 'The clever one', 'The quiet one'], { cols: 2, skip: false, hover: i => St.go({ ax: i }, 0), about: 'the one about the faces' });
    S.mask = m.i; const M = MASK[m.i];
    await say({ funny: "People love that one. They'd be so surprised by what it's for.", strong: "People lean on that one. It never says how heavy they are.", good: "That one gets thanked a lot. It doesn't get asked much.", easy: "\u201cI don't mind.\u201d| \u201cWhatever you want.\u201d| You did mind, though. Some of those times you minded very much.", clever: "That one always has the answer. It's a good way to make sure the question's never about you.", quiet: "That one's so good that people forget to ask if there's anything behind it." }[M]);
    const f = await ask("Who did you first put it on for?", ['Somebody sad', 'Somebody angry', "Somebody who wasn't looking", 'A room full of other kids', "There's no before. I've always had it"], { about: 'the one about who you wore the face for' });
    S.wore = f.i; if (f.i >= 0) await say(["You were trying to cheer up a grown-up.| That's a big job for someone that size.", "So you learned what your face should do before they came round the corner.", "You thought if you got the face right, they'd look.", "They'd have eaten you alive. It kept you safe. It deserves some credit for that.", "Everybody has a before. Yours is only a long way down."][f.i]);
    const d = await ask("Say you took it off at dinner. Everyone who knows you is there. What happens?", ["They'd worry, and I couldn't stand it", "They'd be angry with me", "They'd laugh", "They'd leave", 'Nobody would notice'], { about: 'the one about taking the face off at dinner' });
    S.dinner = d.i; if (d.i === 4) await say(d.ms < 5000 ? "You didn't need long for that one." : "You looked at all the others first."); else if (d.i >= 0) await say(["So you look after them by hiding from them.", "Somebody taught you that your real face was a kind of rudeness.", "And you'd laugh too. Quickly, so it looked like your idea.", "You've never tested that. You just live as though you had."][d.i]);
    const l = await ask("When did somebody last see you without it?", ['Today', 'This year', 'Years ago', "I don't think anyone has"], { about: 'the one about who has seen you without it' });
    S.unseen = l.i >= 2; if (l.i === 0) await say("Then there's a person in your life worth more than this whole house. Keep them near."); else if (l.i >= 2) await say("That's a long time to be in a room full of people and not be there.");
    await say("The house isn't the same for everybody.| It's got one room that's only in yours.");
    const c = await ask("What's in the part you don't show people? Pick the nearest.", Own.KEYS.map(k => Own.W[k].opt), { cols: 2, about: "the one about what you don't show people" }); S.chose = c.i >= 0 ? Own.KEYS[c.i] : '';
    await say(S.chose === 'unnamed' ? "All right.| The house won't ask." : S.chose === 'fine' ? "That's a real answer.| Come in anyway." : c.i >= 0 ? "Thank you.| It'll be further down. You'll know it when you see it." : "That's all right.| You don't have to know yet.");
    Sc.s.step(.4); St.go({ ay: S.mask, ax: -9 }, 0); await say(`You take the ${M} one down.| It's warm on the inside.`);
    Sc.set('i', 1); Sc.bed('rainroof', .2, 1); await St.go({ az: 1 }, 3200); await say("There's somebody in the doorway to the stairs.", { slow: 1 }); Sc.s.whisper(); Sc.s.sting(.45); await wait(700);
    await say("They're wearing the same face."); await say("They stand aside, to let you go first."); await St.go({ fade: 0 }, 2200);
  }

  /* between floors */
  async function down(G, n, lines, z = 0) {
    const { say, St, Sc } = G; await St.set('stairs', 'stairs', { ax: 0, ay: 0, az: 0, aw: 0, bx: z, fade: 0, load: .12 + n * .07 }); Sc.play(n === 4 ? 'humming' : 'stairs', n === 4 ? 3 : 1.5, n / 4); G.steps(true); St.go({ ax: 9 + n }, 26000, 'lin'); St.go({ fade: 1 }, 1600);
    lines = lines.slice(); if (n === 3) lines.splice(1, 1, S.said.house ? `Somebody on the floor above says ${quote(S.said.house)}| They say it the way they always did.` : lines[1]); if (n === 4) lines.unshift(`You've still got ${mine().thing}.`);
    for (let i = 0; i < lines.length; i++) { if (i === lines.length - 1) St.go({ aw: 1 }, 2400); await say(lines[i]); } await St.go({ fade: 0 }, 1500); G.steps(false);
  }

  /* 2 */
  async function kitchen(G) {
    const { say, ask, write, wait, St, Sc } = G;
    await St.set('kitchen', 'kitchen', { ax: 1, fade: 0, load: .22 }); Sc.play('kitchen'); Sc.bed('tap', 1); Sc.bed('fridge', 1); Sc.bed('rainroof', 0); const plates = setInterval(() => { if (Math.random() < .5 && St.D.ax > .5) Sc.s.plate(); }, 2300); G.onLeave(() => { clearInterval(plates); Sc.hush(1); });
    await St.go({ fade: 1 }, 2600); await say("The kitchen.| It's late, and the light's still on.");
    const w = await ask("Somebody's at the sink with their back to you. Who is it?", ['My mother', 'My grandmother', 'Someone else who raised me', 'Nobody. There was never anyone at the sink'], { skip: false, about: 'the one about who was at the sink' });
    let P;
    if (w.i === 3) { await St.go({ fade: 0 }, 500); St.go({ aw: 1, ax: 0 }, 0); await St.go({ fade: 1 }, 1200); S.mum = who('nobody', 'they'); S.noMum = true; await say("You look again.| There's a tap running, and nobody there."); await say("You learned to reach the cupboards by yourself. You'd have been proud of it, if there'd been anyone to show."); }
    else { const n = await write(w.i === 2 ? 'What did you call them?' : 'What did you call her?', { max: 20, lines: 1, place: ['Mum', 'Gran', 'a name'][w.i], skip: "Never mind the name" }); S.mum = who(real(n) || ['Mum', 'Gran', 'the one at the sink'][w.i], w.i === 2 ? 'they' : 'she'); }
    P = S.mum; const N = cap(P.n);
    if (!S.noMum) await say(`${N} doesn't turn round.| Either ${P.s} ${P.has}n't heard you, or ${P.s} ${P.has}.`);
    const c = await ask("When you cried in this room, what happened?", ['Somebody held me', 'I was told to stop', 'Somebody else cried louder', 'Nobody came', 'I learned to do it without any noise'], { about: 'the one about crying in the kitchen' });
    S.cry = c.i; if (c.i >= 0) await say(["Good.| Keep that one safe. It'll be worth a lot, further down.", "So you stopped.| It didn't, though. It only went somewhere you couldn't hear it.", "And then you were the one doing the holding.", "You'd have waited a bit. Children do. They think it might be the distance.", "You can still do it. Your face doesn't even move."][c.i]);
    const k = await ask("You could tell what sort of night it was going to be before anyone spoke. How?", ['The way a cupboard shut', 'Keys. Footsteps', 'How quiet it was', 'I watched faces', "I couldn't. It came out of nowhere"], { about: 'the one about knowing what sort of night it was' });
    S.watch = k.i; if (k.i >= 0 && k.i < 4) { if (k.i === 0) { Sc.s.slam(); St.go({ ax: 0 }, 200); await wait(1100); St.go({ ax: 1 }, 1600); } await say("You still do it. You walk into a room and know who's upset before you've got your coat off."); await say("People call it being thoughtful.| It started as keeping watch."); } else if (k.i === 4) await say("Then nowhere was ever quite safe, was it. Not even the good days.| Especially not the good days.");
    if (!S.noMum) { const g = await ask(`Who looked after who?`, [`${N} looked after me`, `I looked after ${P.o}`, 'We took it in turns', 'Everybody managed on their own'], { about: 'the one about who looked after who' }); S.care = g.i; if (g.i >= 0) await say(["That's how it's meant to go.| You can miss it and be grateful. They fit in the same hand.", `You were ${S.age}.| You knew how ${P.s} took ${P.p} tea and which songs to turn off. Who knew yours?`, "Turns.| You were a child. You weren't supposed to have a turn.", "A house full of people, each being no trouble."][g.i]); }
    const b = await ask("Which feeling wasn't allowed in the house?", ['Anger', 'Sadness', 'Being scared', 'Being proud of yourself', 'Needing anything'], { cols: 2, about: "the one about what wasn't allowed" });
    S.banned = ['anger', 'sadness', 'being scared', 'being proud', 'needing things'][b.i] || ''; if (S.banned) await wait(1200);
    const h = await ask("What did you have to be, to be loved in here?", ['Useful', 'Happy', 'The best at something', 'No trouble', "Nothing. I just was"], { cols: 2, about: 'the one about what you had to be' });
    S.had = h.i; S.hadToBe = ['useful', 'happy', 'the best', 'no trouble'][h.i] || ''; if (h.i === 4) await say("Then you were given something most of the people on these stairs never got. Don't let anyone tell you it was small."); else if (h.i >= 0) await say(`${cap(S.hadToBe)}.| And what happened on the days you weren't?`, { slow: 1 });
    const q = (await write("What did somebody say to you in this house that you've never been able to put down?", { max: 160, lines: 2, place: 'their words' })).trim(); S.said.house = q;
    if (q) { St.go({ gl: .35 }, 60).then(() => St.go({ gl: 0 }, 500)); await say(quote(q), { who: 'it', slow: 1 }); await say("They've probably forgotten saying it.| You've carried it all this way, and you haven't dropped a single word."); await wait(2600); }
    await window.Deep?.echo(G, 'house', q);
    clearInterval(plates); Sc.bed('tap', 0, .3); Sc.set('i', 1); St.go({ ax: 0 }, 300); St.go({ load: .4 }, 6000); await wait(1700);
    if (!S.noMum) { await say(`The tap's stopped.`); St.go({ ay: .55 }, 5200); await say(`${N}'s listening.`, { slow: 1 }); }
    S.need = real(await write(S.noMum ? "If somebody had been standing there, and turned round, what would you have wanted them to say?" : `If ${P.s} turned round right now and said the thing, the one you waited for, what would it be?`, { max: 160, lines: 2, place: 'the exact words' }));
    if (S.noMum) await say("The light hums.| Nobody turns round."); else { await wait(900); await St.go({ ay: 0 }, 2600); await wait(500); await say(`${cap(P.s)} ${P.d} turn round.`, { slow: 1 }); await wait(2800); await say(`Maybe ${P.s} never had it to give.| Maybe nobody ever said it to ${P.o}.`); }
    await say("You still needed to hear it.| Both of those are true, and neither one cancels the other."); Sc.bed('tap', 1, .5); if (!S.noMum) St.go({ ax: 1 }, 2400); await wait(1500); await St.go({ fade: 0 }, 2600);
  }

  /* 3 */
  async function door(G) {
    const { say, ask, write, wait, St, Sc } = G;
    await St.set('door', 'door', { fade: 0, load: .32 }); Sc.play('door', 2.5, .25); Sc.bed('tv', .8); const feet = setInterval(() => { if (St.D.ax > .9) St.go({ bx: Math.random() * 3 - 1.5 }, 2600); }, 5200); G.onLeave(() => { clearInterval(feet); Sc.hush(1); });
    await St.go({ fade: 1 }, 3000); await say("There's always one door in a house that you walk past more quietly.");
    const w = await ask("Whose is it?", ["My father's", "Another man's. A stepfather, an uncle", "Someone else's", "My father's. But he wasn't there"], { skip: false, about: 'the one about whose door it was' });
    const gone = S.gone = w.i === 3; const n = await write(w.i === 2 ? 'What did you call them?' : 'What did you call him?', { max: 20, lines: 1, place: ['Dad', 'a name', 'a name', 'Dad'][w.i], skip: 'Never mind the name' }); const P = S.dad = who(real(n) || ['Dad', 'him', 'them', 'Dad'][w.i], w.i === 2 ? 'they' : 'he'); const N = cap(P.n);
    if (gone) { await say("The light's on.| You wait for a shadow to cross it.||\nIt's just a light.", { slow: 1 }); const g = await ask("What did you tell the other kids?", ["That he was away for work", 'Something so good I had to keep it going', 'The truth', "They didn't ask"], { about: 'the one about what you told the other kids' }); if (g.i >= 0) await say(["And you half believed it. You kept an eye on the road.", "He'd have been wonderful, that man you made up. You did a better job of him than he did.", "That was brave. You'd have seen their faces change.", "That's its own sort of quiet."][g.i]); const y = await ask("Whose fault did you think it was?", ['His', "My mother's", 'Mine', 'I never let myself think about it'], { cols: 2, about: 'the one about whose fault it was' }); if (y.i === 2) await say("Of course you did.| If it was you, then you could fix it. If it was him, there was nothing you could do."); else if (y.i >= 0) await say("People leave for reasons that were there before you were born.| Nobody tells a child that. They let you guess."); }
    else {
      Sc.s.step(.6); await wait(800); Sc.s.step(.9); await wait(700); await St.go({ ax: 1 }, 700); await say("There are feet behind it."); 
      const a = await ask(`When you heard ${P.o} come home, what did your body do?`, ['Ran to the door', 'Went quiet', 'Went upstairs', 'Checked the room for anything out of place', 'Nothing. I was too used to it'], { about: 'the one about hearing them come home' });
      if (a.i >= 0) await say([`You ran.| That's love, that is. Before anybody's explained it to you.`, "Your shoulders still do it. A key in a lock is enough.", "You knew which stairs creaked. You could still do it in the dark.", (little() ? "You were an inspector before you could spell it." : `You were an inspector at the age of ${S.age}.`) + "| You always found something. You usually decided it was you.", "Your body doesn't agree. It's doing it now. Drop your shoulders."][a.i]);
      const an = await ask(`What did ${P.s} do with ${P.p} anger?`, ['Shouted it', 'Went silent for days', 'It came out in ' + P.p + ' hands', 'Drank it', "Never showed any, and that was worse", "Handled it. " + cap(P.s) + (P.v ? ' was' : ' were') + ' all right'], { about: 'the one about anger' });
      S.temper = an.i; S.hands = an.i === 2; if (an.i === 2) { Sc.set('i', 0); await say("That should never have happened to you.| Not once.", { slow: 1 }); await wait(4200); await say("There's nothing a child can do that makes it fair. You've looked for the thing you did. It isn't there."); await wait(4200); } else if (an.i >= 0) await say(["And you learned to hear the breath that came before it.", "You'd have confessed to anything, just to have the talking start again.", '', "So there were two of them, and you never knew which one was coming up the path.", "You could feel it through the wall, though. And nobody would say it was there. That's how you learn not to trust yourself.", "Then you know what it looks like when someone's angry and nobody gets hurt. You can use that."][an.i]);
    }
    Sc.set('i', .5); St.go({ load: .42 }, 9000);
    const y = S.hands ? { i: -1 } : await ask("And where do you keep yours?", ['In my jaw. My stomach. My back', 'I turn it on myself', "It lands on people who don't deserve it", 'I work until it goes away', "I don't really get angry"], { about: 'the one about where you keep your anger' }); S.anger = y.i; if (y.i === 1) await say("That's a hard place to keep it. If it ever means hurting yourself, tell somebody tonight.| Stop for a minute, any time, and you'll find people who'll help.");
    if (y.i === 4) { await say("Everybody who's ever said that was standing on the same trapdoor.", { slow: 1 }); Sc.s.creak(1.4); await wait(900); } else if (y.i >= 0) await say(["It's been knocking for years. You take tablets for it.", "It had to go somewhere. You were the only one who'd never hit back.", "And then you hear the voice coming out of your mouth, and you know exactly whose it is.", "It doesn't go away. It gets promoted."][y.i]);
    const pr = S.hands ? { i: -1 } : await ask(gone ? `If ${P.s} saw you now, what would ${P.s} say?` : `Did ${P.s} ever tell you ${P.s} ${P.was} proud of you?`, gone ? ["That he was sorry", "Nothing. He'd look at the floor", "He'd act like he'd never left", "I don't care", "I wish I didn't care"] : ['Yes, often', 'Once. I remember where we were standing', `${cap(P.s)} told other people. Not me`, 'No'], { about: 'the one about being proud' });
    S.proud = pr.i; if (!gone && pr.i >= 0) await say(["Then you know what it sounds like. Say it to somebody this week.", "You could draw that room.| You've built a lot of your life in the hope of standing in it again.", "You heard it through somebody else, like a message meant for a neighbour.", "You've been collecting things to show " + P.o + " ever since."][pr.i]); else if (pr.i === 4) await say("That's the truest thing anyone's said on this floor.");
    if (pr.i > 0) await say(`${little() ? 'Very little' : cap(S.age) + ' years old'}, holding something up.| "Look."`);
    const k = await ask(gone ? "Your hand's up. You could knock." : "The feet haven't moved.", ['Knock', gone ? 'Say it without knocking' : `Wait for ${P.o} to open it`, 'Walk away'], { skip: false, quiet: true });
    if (k.i === 0) { Sc.s.knock(); St.go({ ay: 1 }, 40).then(() => St.go({ ay: 0 }, 600)); await wait(2200); if (gone) await say("It sounds hollow.| Doors do, when there's nobody behind them."); else { St.go({ bx: 1.5 }, 900); await say("The feet shift.| For a second you really think so.", { slow: 1 }); St.go({ bx: 0 }, 900); } }
    else if (k.i === 1 && !gone) { Sc.rest(1.2, 'waiting', 9); Sc.bed('tv', .25, 1); await wait(3400); Sc.play('door', 2, .4); await say("You've waited here a very long time.| Longer than tonight."); }
    else if (k.i === 2) { await say(gone ? "You get four steps." : "You get four steps.| Then you hear the feet turn, to follow the sound of you."); await say("You've walked away from this door your whole life. It's never once made you any further from it."); }
    const t = (await write(`Say it through the door. ${gone ? 'Nobody' : cap(P.s)} can${gone ? '' : "'t"} interrupt.`, { max: 400, lines: 4, place: `${N === 'Him' || N === 'Them' ? 'You' : N}, ` })).trim(); S.said.dad = t;
    if (t) { St.go({ gl: .3 }, 50).then(() => St.go({ gl: 0 }, 400)); await say("The wood's warm where your forehead is."); }
    await window.Deep?.echo(G, 'dad', t);
    if (!gone) { await say(`On the other side, somebody breathes in, the way you do before you say something.`, { slow: 1 }); Sc.s.breath(); await wait(3600); await say("Then the light goes off."); } else await say("You leave it there on the mat.");
    clearInterval(feet); Sc.s.off(); Sc.stop(.15); Sc.bed('tv', 0, .2); St.go({ az: 0, fade: 0 }, 90); await wait(2200);
  }

  /* 4 */
  async function dream(G) {
    const { say, ask, wait, St, Sc } = G;
    await St.set('bedroom', 'bedroom', { fade: 0, load: .38, az: .6 }); Sc.play('dream'); Sc.bed('wind', .5); St.air('dust'); G.onLeave(() => { Sc.hush(1); St.air(null); });
    await St.go({ fade: 1 }, 3000); await say("You're lying down.| The ceiling's further away than it should be."); await say("This one's yours. You can tell from the lamp.");
    const c = await ask("What used to chase you?", ["Somebody. I never saw a face", 'An animal', 'Water', 'Nothing chased me. I fell', 'I was lost, or late, or back at school', "I don't remember my dreams"], { about: 'the one about what used to chase you' });
    if (c.i >= 0) await say(["You knew who it was, though. You always know, in dreams.", "It was hungry, and it was yours, and nobody had told you it was allowed out.", "It came under the doors first. You put towels down.", "And you woke up before the ground. Every time. You've never found out what's down there.", "And everyone else had been told something, and nobody would say what.", "It remembers you."][c.i]);
    const d = await ask("When you were frightened at night, where did you go?", ["To their bed", 'To a brother or a sister', 'Right under the covers', 'As far as their door. Then back again'], { about: 'the one about being frightened at night' }); S.night = d.i;
    if (d.i >= 0) await say(["You remember how warm it was on that side. Some nights that's all home is.", "Two of you in a small bed, being brave at each other.", "If you couldn't see it, it couldn't see you.| You're still using that one.", "You stood there with your hand up.| Working out whether you were worth waking them for."][d.i]);
    Sc.set('i', .6); Sc.s.creak(3.4); await St.go({ ax: 1, load: .46 }, 3400); await wait(500); Sc.s.sting(.5); await say("The wardrobe's open.", { slow: 1 });
    await say("It's been behind you since the hall.| It was behind you for years before that.");
    let a = await ask("It's only standing there.", ['Ask it what it wants', 'Pull the covers up'], { skip: false, quiet: true });
    if (a.i === 1) { await St.go({ fade: 0 }, 700); Sc.s.step(.5); await wait(1000); Sc.s.step(.8); await wait(1100); await say("You count to a hundred.| It's a lot better at waiting than you are.", { slow: 1 }); St.go({ ay: .45 }, 0); await St.go({ fade: 1 }, 1400); }
    await say("Every night it chased you, and every night you ran. Nobody ever told you that you could stop, and turn round, and ask.");
    await ask("Ask it.", ['\u201cWhat do you want?\u201d'], { skip: false, quiet: true }); Sc.set('i', 1); Sc.s.whisper(); await St.go({ ay: .75 }, 3600); await wait(500);
    await say("You dropped something.", { who: 'it', slow: 1 }); await say("I've been trying to give it back.", { who: 'it', slow: 1 }); Sc.set('i', .1); await wait(700);
    const o = await ask("All that running. What did you drop?", ['How loud I used to be', 'How much I wanted things', 'Being able to cry', 'Trusting people', 'Playing', "I don't know. I just know it's gone"], { cols: 2, about: 'the one about what you dropped' });
    S.lost = ['being loud', 'wanting things', 'crying', 'trusting people', 'playing'][o.i] || ''; S.lostI = o.i;
    await say("Not here.", { who: 'it', slow: 1 }); await say("Downstairs.", { who: 'it', slow: 1 }); St.go({ az: 0 }, 3200); await wait(1600); await St.go({ fade: 0 }, 2200);
  }

  /* 4 and a half. The room that's only in this house */
  const mine = () => Own.W[S.own], T = v => Own.t(v, S);
  async function own(G) {
    const { say, ask, write, wait, St, Sc } = G; [S.own, S.second] = Own.read(S); await window.Deep?.room(G); const w = mine(), R = w.room;
    if (w.who) { if (S.own === 'left' && S.gone && S.dad && !/^(him|them)$/i.test(S.dad.n)) S.who = cap(S.dad.n); }
    await St.set(R.scene, R.pal, { ...R.dials, fade: 0, load: .4 }); St.air('dust'); Sc.play(R.cue, 3); for (const b in R.beds) Sc.bed(b, R.beds[b]); G.onLeave(() => { Sc.hush(1.5); St.air(null); }); await St.go({ fade: 1 }, 3200);
    await say("This one isn't in anybody else's house."); if (w.who && !S.who) S.who = cap(real(await write(w.who, { max: 20, lines: 1, place: 'a name, or what you called them', skip: "I'd rather not say" })));
    for (const l of w.open) await say(T(l)); for (const [q, o, a] of w.qs) { const r = await ask(q, o, { cols: 1, about: 'one of the ones in your own room' }); if (r.i >= 0) await say(a[r.i]); }
    if (w.write) { const x = (await write(w.write[0], { max: 300, lines: 3, place: w.write[1] })).trim(); S.said.own = x; if (x) { await wait(1600); await say(w.write[2], { slow: 1 }); await window.Deep?.echo(G, 'own', x); } }
    if (w.still) { const s = await ask("Is it over now?", ['Yes', "I think so. My body isn't sure", 'No'], { skip: false }); S.still = s.i === 2; if (s.i === 1) await say("Bodies are slow to hear.| Keep telling it."); if (s.i === 2) { await say("Then that comes before any of this.| You deserve somebody on your side, tonight if you can."); await say("If you stop for a minute, there's a link to people who can help. You can go there now. The house will wait."); } }
    if (w.close) { await wait(900); await say(w.close, { slow: 1 }); await wait(2400); } await say(w.take); await St.go({ fade: 0 }, 2400);
  }

  /* 5 */
  async function love(G) {
    const { say, ask, write, wait, St, Sc } = G;
    await St.set('bed', 'bed', { fade: 0, az: .8, load: .44 }); Sc.play('bed'); let on = true; const cars = async () => { while (on) { await new Promise(r => setTimeout(r, 6500 + Math.random() * 6000)); if (!on) break; St.go({ ax: 0 }, 0); St.go({ ax: 1 }, 4600, 'lin'); } }; cars(); G.onLeave(() => { on = false; G.dots(false); Sc.hush(1); });
    await St.go({ fade: 1 }, 3000); await say("Another bed. You're older in this one."); await say("Somebody's asleep in it with their back to you.| You know the back very well.");
    const a = await ask("What do you do, to make people stay?", ['I make myself useful', 'I say sorry first', 'I never ask for anything', 'I turn into whatever they like', "I don't. I leave before they do"], { about: 'the one about making people stay' }); S.keep = a.i;
    if (a.i >= 0) await say([S.hadToBe === 'useful' ? "You said that upstairs as well.| Same word. Different kitchen." : "Then you never find out if they'd have stayed for you.", "You've apologised for things that were done to you.", "And you hoped they'd notice what you weren't asking for.| They thought you were fine.", "You're so good at it that some mornings you had to think about which music you liked.", "You call it knowing your worth.| Your hands were shaking, though."][a.i]);
    const k = await ask("Someone's kind to you, for no reason. What's your first thought?", ['What do they want?', "They'll find out what I'm like", "I don't deserve this", 'That was nice of them'], { about: 'the one about someone being kind' });
    if (k.i === 3) await say("Good.| You should know how rare that is, down here."); else if (k.i >= 0) await say(["Because once, somebody did want something. You've been checking the change ever since.", "They've already met you. That's who they were being kind to.", "Who told you it was something you had to deserve?"][k.i]);
    const names = []; const opt = []; if (S.mum && !S.noMum) { opt.push(cap(S.mum.n)); names.push('p'); } if (S.dad) { opt.push(cap(S.dad.n)); names.push('p'); } if (!opt.length) { opt.push('Someone who raised me'); names.push('p'); } opt.push('Me'); names.push('me'); opt.push('Nobody. They were just cruel'); names.push('none'); opt.push("I haven't been hurt like that"); names.push('no');
    const r = S.own === 'unnamed' ? { i: -1 } : await ask("The one who hurt you the most. Who did they remind you of?", opt, { about: 'the one about who they reminded you of' });
    if (r.i >= 0) { const v = names[r.i]; Sc.set('i', .5); if (v === 'p') { await say("You weren't stupid.| You walked into a room full of strangers and picked the one that felt like home."); await say("It isn't your fault what home felt like."); } else if (v === 'me') await say("That's why you stayed so long. You were trying to save them both."); else if (v === 'none') await say("Then it wasn't a lesson, and it didn't make you stronger. It was just wrong, and it happened to you."); else await say("May it stay that way.| Leave the light on for people who can't say it."); }
    if (S.own !== 'unnamed') { const h = await ask("And when it was you doing the hurting?", ['I went cold', 'I kept score', 'I lied', 'I said the thing I knew would land', 'I let them think it was their fault', "I stayed when I should've gone"], { cols: 2, about: 'the one about when you did the hurting' }); S.harm = h.i;
    if (h.i >= 0) { await say("Most people go and look out of the window when they get to that one."); await say("You learned it somewhere.| That's where it came from. What you do with it now is yours."); } else await say("All right.| That one can stay yours."); }
    Sc.s.buzz(); St.go({ az: 1.25 }, 200).then(() => St.go({ az: .9 }, 1400)); await wait(900); G.dots(true); await say("Somebody's typing.", { slow: 1 }); await wait(2600); G.dots(false); await wait(900); await say("They've stopped.");
    S.said.unsent = (await write("There's a message you never sent. Put it here. It still won't send.", { max: 400, lines: 4, place: 'Hey. ' })).trim();
    if (S.said.unsent) await say("You read it back twice, the way you used to.| Then the screen goes dark on its own."); St.go({ az: .12 }, 1600); St.go({ load: .54 }, 8000); await window.Deep?.echo(G, 'unsent', S.said.unsent);
    await say("You've got a room for everyone you lost.| Somewhere, somebody's got a room for you."); const m = await ask("What's in it?", ['Something kind I did', "An apology I still owe", "I hope they've painted over it", "I don't think I'm the sort people keep a room for"], { about: "the one about the room somebody has for you" });
    if (m.i >= 0) await say(["They think about it more than you'd believe.", "It's not too late to be sorry. It might be too late to be forgiven. Those are different errands.", "Most of them have. People get better, even from you.", "They do.| You'd be embarrassed by how much is in it."][m.i]);
    on = false; await St.go({ fade: 0 }, 260); St.go({ ay: 1 }, 0); await wait(900); await St.go({ fade: 1 }, 1100); await say("You look back at the bed.||\nThere's only the shape.", { slow: 1 }); await St.go({ fade: 0 }, 2400);
  }

  /* 6. what you can't stand in them is what you locked away in you */
  const TRAIT = [['Needy', 'I need people.'], ['Loud', 'I want to be heard.'], ['Lazy', "I'm tired."], ['Arrogant', "I think I'm worth something."], ['Weak', 'I get hurt.'], ['Selfish', 'I want things too.'], ['Cold', 'I had to protect something.'], ['Fake', "I'm scared you won't like me."], ['Angry', "It wasn't fair."], ['Dramatic', 'It really did hurt.']];
  async function mirror(G) {
    const { say, pick, hold, wait, St, Sc } = G;
    await St.set('mirror', 'mirror', { fade: 0, load: .52 }); Sc.play('mirror'); G.onLeave(() => Sc.hush(1)); await St.go({ fade: 1 }, 3000);
    await say("There's only one thing on this floor."); await say("It moves when you move.| Nearly.", { slow: 1 }); await say("Think of somebody you can't stand. Somebody ordinary.| Not the one who hurt you. That anger's yours to keep."); await say("Get their face properly. The voice as well.");
    const t = await pick("What is it about them? Choose up to three.", TRAIT.map(x => x[0]), 3); if (!t.length) { await say("Nobody at all?| The glass waits a bit, in case you change your mind."); }
    if (t.length) { St.go({ ax: .45 }, 5000); await say(t.length > 1 ? `They're ${list(t.map(i => TRAIT[i][0].toLowerCase()))}. You could talk about it for hours.` : `They're ${TRAIT[t[0]][0].toLowerCase()}. You could talk about it for hours.`); await say("Now look at who's saying it."); }
    for (let j = 0; j < t.length; j++) {
      const [w, need] = TRAIT[t[j]]; St.go({ ax: .5 + j * .22, load: .56 + j * .05 }, 4000); const ok = await hold(j ? 'This one too. Hold it down and say it out loud, if you can.' : 'Hold it down, and say it. Out loud, if you can.', `I am ${w.toLowerCase()}.`, 2600, { kind: 'dare', out: "It won't come out", on: v => St.go({ hold: v * .8 }, 0) });
      St.go({ hold: 0 }, 300); if (ok) { Sc.s.crack(); St.go({ gl: .8 }, 0); St.go({ gl: 0 }, 500); St.go({ az: (j + 1) / t.length }, 260, 'out'); St.go({ flash: .28 }, 0); St.go({ flash: 0 }, 900); Sc.set('clear', Math.round((j + 1) / t.length * 6)); await wait(700); await say(need, { slow: 1, big: 1 }); S.owned.push(need); }
      else { St.go({ gl: 0 }, 200); await say("Then that's the heavy one.| Leave it in the glass for now. You know where it is."); }
      if (!j) await say(ok ? "Sometimes that's all it is.| Something you were told you couldn't be, walking around loose in somebody else." : "The ones we can't say about ourselves are the ones we shout about other people.");
    }
    if (S.owned.length > 1) await say("It's a strange thing to hate somebody for.");
    await St.go({ ax: 1 }, 3000); await say("The one in the glass puts a hand up to its face."); Sc.s.creak(1.8); await St.go({ ay: 1 }, 3000); await wait(700); Sc.s.sting(.6); await say("There's nobody inside the hood.", { slow: 1 }); Sc.bed('wind', .15, 3); Sc.rest(1.5, 'coat', 12);
    await say("The coat slides down onto the floor and stays there.| You pick it up.||\nIt's a child's coat."); Sc.play('coat', 4); Sc.bed('wind', 0, 4); await say("It only looked tall because of the light on the stairs."); await St.go({ fade: 0 }, 2600);
  }

  /* 7 */
  async function cellar(G) {
    const { say, ask, write, hold, wait, St, Sc } = G; const kid = (t, o) => say(t, { who: 'kid', ...o });
    await St.set('cellar', 'cellar', { az: 0, fade: 0, load: .58 }); St.air('drops'); Sc.bed('under', .6); const drip = setInterval(() => Math.random() < .5 && Sc.s.drip(), 1900); let blink; G.onLeave(() => { clearInterval(drip); clearInterval(blink); Sc.hush(2); }); St.go({ fade: 1 }, 1200); St.go({ az: 1 }, 6000); Sc.stop(.8); await wait(3600); Sc.play('cellar', 4);
    await say("The bottom.| The water's up to your ankles, and it's cold."); await say("Somebody very small is sitting in the middle of it.");
    const a = await ask("They haven't turned round.", ['\u201cHello.\u201d', 'Sit down next to them', "Stand there. You don't know what to say"], { skip: false, quiet: true }); if (a.i === 1) Sc.s.step(.3); await wait(900); await St.go({ ax: 1 }, 3200); St.go({ ay: .55 }, 9000); await wait(400);
    await kid("You took ages."); await kid(little() ? "I don't know how old I am.| Nobody was counting." : `I'm ${S.age}.| You know that, though.`); await say("You do know that. You know that jumper."); S.name && await kid(`Nobody calls me ${S.name} any more. You stopped answering to it.`);
    await say(`They've got the ${MASK[S.mask]} face in their lap. They've been keeping it clean for you.`); await kid("Everything you didn't want, you threw down the stairs.| So I looked after it.");
    if (S.banned) await kid({ anger: "I kept being angry. You said we weren't allowed.| It's really heavy.", sadness: "I kept being sad. You said not now.| So I waited for later.", 'being scared': "I kept being scared, so you could go to work and things.", 'being proud': "I kept being proud of us.| I've got a list. Do you want to see?", 'needing things': "I kept needing things. You were always so busy not." }[S.banned]);
    if (S.lost) await kid({ 'being loud': "And this is how loud you were.| You used to sing in the bath, with the door open.", 'wanting things': "And this is all the stuff you wanted. You used to circle things in the catalogue.", crying: "And I did all your crying.| I'm sort of tired now.", 'trusting people': "And I still like people. I didn't know I was supposed to stop.", playing: "And I kept the game going. It's still your turn." }[S.lost]);
    await kid(`You found ${mine().thing}!| I've been looking for that.`); if (S.second && Own.W[S.second].kept) await kid(Own.W[S.second].kept);
    for (const l of window.Deep?.kid() || []) await kid(l);
    Sc.set('i', .3); St.go({ ay: 1, by: .6 }, 8000);
    if (S.slow) { await kid(`There was one you took ages on. I was watching.| It was ${S.slow.about}.`); const w = (await write("What was hard about it?", { max: 300, lines: 3, place: "it's only them down here" })).trim(); S.said.hard = w; await kid(w ? "Oh.|| Yeah. Me too." : "You don't have to say.| I was there."); }
    if (S.said.house) { await kid(`They said ${quote(S.said.house)}`); const t = await ask("They're looking at you to see if it's true.", ['\u201cNo. It was never true.\u201d', '\u201cI believed it for a long time.\u201d', '\u201cI still believe it, some days.\u201d'], { skip: false, quiet: true }); await kid(["Never?|| Not even a bit?", "Me too.| But you're big now. You can check.", "Then we should probably both stop."][t.i]); }
    St.go({ bx: .5, by: .85 }, 3000); await wait(800); Sc.set('i', .45); await kid("Can I ask you something?"); Sc.rest(1.8, 'cellar', 16, .5); await wait(1900); await kid(mine().ask, { slow: 1 }); await wait(600);
    const TELL = '\u201c' + mine().tell + '\u201d', why = S.own !== 'unnamed' || S.chose ? mine().buts : [S.hadToBe ? { useful: 'But I should have helped more.', happy: "But I couldn't cheer them up. I tried all the voices.", 'the best': "But I came second.", 'no trouble': 'But I was trouble. Loads of times.' }[S.hadToBe] : "But I must have done something.", S.gone ? "But if I'd been better he'd have stayed." : S.care === 1 ? "But I was supposed to look after them." : S.night === 3 ? "But I should've knocked." : "But everyone was always so tired."];
    await ask("", [TELL], { skip: false, quiet: true }); await wait(600); await kid(why[0]); await ask("", [TELL], { skip: false, quiet: true }); Sc.play('cellar', 5, .4); St.go({ aw: .3, by: 1 }, 5000); await wait(900); await kid(why[1]); const third = await ask("Say it slower.", [TELL, "\u201cI'm still working on believing it.\u201d"], { skip: false, quiet: true }); Sc.set('i', .5); St.go({ aw: .6 }, 5000); await wait(5200);
    if (third.i) { await kid("OK.| Me too."); await kid("We could work on it together."); } else await say("They don't argue this time."); await wait(4200);
    if (!S.need) { S.need = real(await write("There was a thing somebody should have said to them. What was it?", { max: 160, lines: 2, place: 'the exact words', skip: "I don't know the words" })); if (!S.need) { const n = await ask("Then pick one. Any of them will do.", ["I'm proud of you", "I'm sorry", "I love you. You don't have to do anything", "You're safe now"], { skip: false }); S.need = ["I'm proud of you.", "I'm sorry.", "I love you. You don't have to do anything.", "You're safe now."][n.i]; } }
    else { await say(S.noMum ? "You remember what you wanted somebody to say, up there in the kitchen." : `You remember what ${S.mum ? S.mum.n : 'nobody'} was supposed to say, up there in the kitchen.`); await say("Nobody else is coming down here to say it.| It's you.||\nIt was always going to be you.", { slow: 1 }); }
    Sc.set('i', .3); const O = { kind: 'tell', out: "I can't say it yet", on: v => St.go({ hold: v * .5 }, 0) }; S.told = await hold('Tell them. Out loud, if you can.', quote(S.need), 3600, O); St.go({ hold: 0 }, 800);
    if (!S.told) { await kid("That's all right.| I'll say it, then."); await wait(700); S.back = true; } else { St.go({ bx: 1, aw: 1 }, 2600); Sc.set('i', .6); await wait(3400); if (V.tell === 'echo') { await kid("Now you.", { slow: 1 }); await say("They put a cold hand on your face, so you'll listen."); S.back = true; } }
    const wink = () => St.go({ by: -.45 }, 90).then(() => wait(60)).then(() => St.go({ by: 1 }, 140)); wink(); blink = setInterval(() => Math.random() < .6 && wink(), 3600);
    if (S.back) { St.go({ aw: 1, bx: 1 }, 2600); Sc.set('i', 1); await kid(quote(S.need), { slow: 1 }); await wait(4000); } else { await kid("Say it again.", { slow: 1 }); await hold('Again.', quote(S.need), 3600, O); St.go({ hold: 0 }, 800); Sc.set('i', 1); } St.go({ bz: .75, bw: 1 }, 3600); await wait(3600); await ask("They're holding out a hand.", ['Take it'], { skip: false, quiet: true }); St.go({ zoom: 1.6 }, 5000); await say("It's so small.| You'd forgotten how small you were."); await say("All of that happened to somebody this size.", { slow: 1 });
    clearInterval(blink); await kid("It's heavy, all this.| Can we put it down now?"); Sc.set('i', .35); await St.go({ fade: 0 }, 2600); clearInterval(drip);
  }

  /* 8 */
  async function release(G) {
    const { say, write, breathe, wait, St, Sc } = G;
    await St.set('release', 'release', { fade: 0, load: .8 }); St.air(null); Sc.play('held'); Sc.bed('wind', .8); G.onLeave(() => Sc.hush(1)); await St.go({ fade: 1 }, 2600);
    await say("Everything you never said is in this room.| It's been holding the ceiling up."); await say("Get it out of your chest and onto the floor. Don't be fair. Don't be clever.| Nobody will ever read it.");
    S.said.all = (await write(mine().vent[0], { max: 1500, lines: 7, place: mine().vent[1], big: true, skip: "I'll do it without words" })).trim();
    const said = [S.said.own, S.said.all, S.said.dad, S.said.unsent, S.said.house, S.said.hard].filter(Boolean), third = s => { const w = s.split(/\s+/), n = Math.ceil(w.length / 3); return [0, 1, 2].map(i => w.slice(i * n, (i + 1) * n).join(' ')); }; const L = S.said.all ? third(S.said.all) : [0, 1, 2].map(i => said[i] || mine().small[i]);
    await say("Now breathe in, all the way down.| When you can't hold any more, let go. Make a noise. Nobody's asleep.");
    const R = V.release, down = R === 'descend'; const line = down ? ["Breathe in, and hold.", "Again. Slower.", "One more.| You don't have to push it this time."] : ["Breathe in, and hold.", "Again. Further down this time.", "All of it."]; const after = [R === 'base' ? "That was the polite one." : down ? "That's a lot to have kept in one chest." : "There's more under that.", S.banned ? `That was ${S.banned}. It's allowed in here.` : "There it is.", ''];
    for (let n = 1; n <= 3; n++) {
      const k = n - 1, F = { base: [.62, .74, .86], climb: [.2, .45, .86], descend: [.5, .24, .16] }[R][k], N = { base: [150, 220, 290], climb: [40, 140, 290], descend: [220, 90, 0] }[R][k], Z = { base: [1, 1, 1], climb: [.45, .7, 1], descend: [1, .55, .2] }[R][k];
      if (n === 1) Sc.stop(2.2); else if (R === 'base') Sc.set('i', n / 3); else Sc.stop(1.2); const v = await breathe(line[k], down ? 4200 : 4200 + n * 500, n); Sc.breathOut(n, R === 'base' ? {} : { v: Z, soft: down }); if (R === 'base') Sc.play('release', .05, n); else wait(n === 3 ? 900 : 350).then(() => down && n > 1 ? Sc.play('after', n === 3 ? 3 : 2) : Sc.play('release', .05, n)); St.go({ hold: 0, ay: 0 }, 160); St.go({ flash: F }, R === 'base' ? 0 : down ? 260 : 90).then(() => St.go({ flash: 0 }, down ? 2600 : 1500, 'out')); St.go({ az: Z }, 0); St.go({ az: 0 }, down ? 3400 : 2600, 'out'); St.go({ ax: down ? [1.6, .8, .25][k] : n, load: [.8, .6, .38, 0][n] }, 1600, 'out'); St.burst(N); St.words(L[k], (down ? 1.3 - k * .4 : .7 + n * .35) * (.6 + .4 * v)); const Q = { base: [1, 2, 3], climb: [0, 1, 3], descend: [2, 0, 0] }[R][k]; if (Q) G.shake(Q);
      if (n === 3) { St.palette('releaseGold', 2600); St.air('embers'); St.go({ aw: .55 }, 9000); }
      await wait(n === 3 ? 9000 : 6600); if (after[n - 1]) await say(after[n - 1]);
    }
    await say("That's years, that is.", { auto: 5200, slow: 1 }); if (S.name) await say(`${S.name}.| Look up.`, { auto: 4600, slow: 1 }); else await say("Look up.", { auto: 4200, slow: 1 }); St.go({ aw: 1 }, 7000); Sc.play('after', 6); await say("There's no ceiling any more.", { auto: 5600, slow: 1 }); await say("Stay as long as you like.", { slow: 1 }); Sc.stop(4.5); St.go({ flash: .5 }, 3000); await St.go({ fade: 0 }, 3600); St.air(null); await wait(3200);
  }

  /* 9 */
  async function up(G) {
    const { say, ask, write, pick, wait, St, Sc } = G; const kid = (t, o) => say(t, { who: 'kid', ...o });
    await St.set('stairs', 'stairsUp', { ay: 1, az: .5, fade: 0, load: 0 }); Sc.play('climb', 5); G.steps(true); St.go({ ax: 11 }, 30000, 'lin'); St.go({ az: 1 }, 14000); St.go({ fade: 1 }, 2600);
    await say("You carry them up.| Arms round your neck, cold feet, chin on your shoulder."); await kid("You're really tall."); await say("They weigh nothing.| It was everything on top of them that was heavy."); G.steps(false); await St.go({ fade: 0 }, 1500);
    if (!S.shut.dream) { await St.set('bedroom', 'kitchenDay', { az: 1, fade: 0, load: 0 }); Sc.set('i', .35); await St.go({ fade: 1 }, 2000); await kid("There's just coats in it."); await say("There are.| There's just coats."); }
    if (S.own !== 'unnamed' || S.chose) { const [sc, di, tx] = mine().day; await St.set(sc, sc === 'door' ? 'doorDay' : sc === 'stairs' ? 'stairsUp' : 'kitchenDay', { ...di, fade: 0, load: 0 }); await St.go({ fade: 1 }, 1800); await say(tx); await St.go({ fade: 0 }, 1300); await St.set('stairs', 'stairsUp', { ay: 1, az: 1, ax: 6, fade: 0, load: 0 }); await St.go({ fade: 1 }, 1400); }
    S.loved = real(await write("\u201cWhat did we used to love, before you got embarrassed about it?\u201d", { kid: true, max: 90, lines: 1, place: 'drawing horses, football stickers, singing\u2026' })); await kid(S.loved ? `${cap(near(S.loved))}!|| Can we do that? Can we do it this week?` : "We could find something new, then."); await St.go({ fade: 0 }, 1300);
    if (!S.shut.dad) { await St.set('door', 'doorDay', { az: 0, aw: 1, fade: 0, load: 0 }); Sc.bed('wind', .15, 3); Sc.rest(2, 'emptyroom', 13); await St.go({ fade: 1 }, 1800); Sc.s.creak(2); await St.go({ az: 1 }, 3000); await say("The door's open.| It's a chair, and a window.||\nIt was only ever a room."); Sc.play('emptyroom', 4); Sc.bed('wind', 0, 4); if (!S.hands) await say("Somebody was probably small in there once, too, and nobody came.| That's a reason. It isn't an excuse, and you don't have to make it one."); await say("You don't have to forgive anyone tonight.| You just don't have to live in here any more."); await St.go({ fade: 0 }, 1300); }
    if (!S.shut.mum) { await St.set('kitchen', 'kitchenDay', { az: 1, aw: 1, fade: 0, load: 0 }); Sc.play('morning', 3); await St.go({ fade: 1 }, 1800); await kid("The sun comes in here!"); await say("It did that every morning. You were both just too worried to see it."); }
    S.eat = real(await write("\u201cCan we have breakfast after? What are we having?\u201d", { kid: true, max: 60, lines: 1, place: 'pancakes, mango, cold pizza\u2026', skip: 'You choose' })); await kid(S.eat ? "With loads of it." : "Toast.| With too much butter."); 
    S.call = cap(real(await write("\u201cIs there somebody who's nice to us?\u201d", { kid: true, max: 40, lines: 1, place: 'a name', skip: "I'm not sure" }))); await kid(S.call ? `I like ${S.call}.| You should tell them stuff.` : "There's you now, though.| And we can go and find one. There are loads of people."); await St.go({ fade: 0 }, 1300);
    await St.set('hall', 'hall', { ax: -9, ay: S.mask, bw: .8, fade: 0, load: 0 }); St.palette('kitchenDay', 0); Sc.play('climb', 4, .6); await St.go({ fade: 1 }, 1800); const m = await ask(`You've still got the ${MASK[S.mask]} face in your hand.`, ['Hang it back up', "Put it in a pocket. I'll want it for work", 'Give it to them to play with'], { skip: false, quiet: true }); if (m.i === 0) St.go({ ay: -9 }, 0); await say(["It looks smaller, up there with the others.", "That's all it was ever for.| You can take it off when you get in.", "They put it on upside down.| It's the funniest thing you've seen in years."][m.i]);
    Sc.set('i', 1); S.stay = (await pick("\u201cWhat else is there? What haven't we seen yet?\u201d Choose as many as you like.", ['A song I haven\'t heard yet', "Somebody I haven't met", 'The sea, at night', 'A dog, probably', 'My own front door', 'Being properly good at something', 'Snow', 'Laughing until it hurts', 'Being old, with stories', 'Being somebody\'s safe place'], 10, true)); await kid(S.stay.length > 4 ? "That's LOADS.| We'd better get going." : S.stay.length ? "That's enough to be going on with." : "It's a surprise, then.| I like surprises."); await kid("Is that the door?"); await St.go({ fade: 0 }, 1800);
  }
  const STAY = ["a song we haven't heard yet", "somebody we haven't met", 'the sea at night', 'probably a dog', 'our own front door', 'being properly good at something', 'snow', 'laughing until it hurts', 'being old with stories', "being somebody's safe place"];

  async function dawn(G) {
    const { say, ask, tap, wait, St, Sc } = G; const kid = (t, o) => say(t, { who: 'kid', ...o });
    await St.set('dawn', 'preDawn', { ax: .12, ay: 1, aw: 0, fade: 1, load: 0 }); Sc.bed('sea', 1, 4); Sc.play('dawn', 4); const birds = setInterval(() => Math.random() < .7 && Sc.s.bird(), 1700); G.onLeave(() => clearInterval(birds)); await wait(900); await St.go({ aw: 1 }, 5200, 'in'); St.air('petals'); St.go({ ax: .55 }, 42000, 'lin'); St.go({ zoom: 1.6 }, 0); St.go({ zoom: innerWidth < 700 ? 1.2 : 1.05 }, 42000); St.palette('dawn', 30000);
    await wait(1200); await say("It's stopped raining."); await kid("Was it like this the whole time?"); await say("Every single morning.| You were downstairs."); await wait(1600);
    const f = await ask("\u201cAre you going to forget about me again?\u201d", ['\u201cNo.\u201d', '\u201cI might. Come and get me if I do.\u201d', '\u201cNever. Hold on tight.\u201d'], { skip: false, quiet: true, kid: true }); await kid(["Promise.|| No, do it properly. With the finger.", "OK.| I'll knock three times.", "I am."][f.i]); await wait(800);
    Sc.set('i', .6); await say("You got all the way here with nobody telling you how.| You were frightened, and tired, and you kept getting up. Do you know how much that is?"); await say(mine().dawn); await say("What happened to you happened.| It's a floor of the house now. You've got a whole house."); Sc.set('i', 1); St.go({ ax: .72 }, 16000);
    await kid("Where do I go now?"); await ask("", ['\u201cHome.\u201d You put a hand on your chest.'], { skip: false, quiet: true }); await St.go({ az: 1 }, 5200); Sc.stop(3); await wait(2400); await say(window.Deep?.there() || "There you are.", { slow: 1 }); await wait(1400);
    await say("There's a tune that's been following you all night.| It always stops one note before the end."); const ms = Sc.almost(); await wait(ms); clearInterval(birds); await say("There's a piano in the hall. You can hear it from here.", { auto: 2200 }); await G.game("Finish it.", 'piano', { notes: [69, 74, 73, 76, 74], keys: [['D', 62], ['A', 69], ['C#', 73], ['D', 74], ['E', 76], ['F#', 78]] }); Sc.last(); if (V.last === 'solo') await wait(900); St.go({ flash: .55 }, 0); St.go({ flash: 0 }, 5000, 'out'); St.go({ ax: 1 }, 9000, 'out'); St.burst(260); await wait(8200); if (V.last === 'solo') await say('', { auto: 31000 });
  }

  /* 10. a letter, made only of what they said */
  function letter() {
    const p = []; p.push(S.name ? `Dear ${S.name},` : 'Dear you,'); p.push("It's me. You came and got me. I'm writing this down in case you ever think you made it up.");
    let a = `I was ${little() ? 'really little' : S.age}, and I waited, and you were longer than I thought.`; if (S.banned) a += ` I gave you back ${S.banned === 'anger' ? 'the anger' : S.banned === 'sadness' ? 'the sadness' : S.banned}. It's yours, and it isn't bad.`; if (S.lost) a += ` I gave you back ${S.lost} too.`; p.push(a);
    if (S.need) p.push(`${S.told === false ? `You couldn't say it yet, and that was all right. I said it for both of us. ${quote(S.need)}` : `You said it to me. You said ${quote(S.need)} You didn't wait for anybody else to do it${S.back ? '. And then I said it back, because it was for both of us.' : ", and you did it twice. You're allowed to hear it as well. It was for both of us."}`}`); p.push(T(mine().letter)); if (S.second && Own.W[S.second].too) p.push(Own.W[S.second].too);
    if (S.owned.length) p.push(`You also said this, and it's all true, and none of it's terrible: ${S.owned.join(' ')}`);
    const d = []; if (S.loved) d.push(`Do the thing we loved: ${near(S.loved)}.`); d.push(S.eat ? `Have breakfast. You said ${near(S.eat)}.` : 'Have breakfast. Toast counts.'); if (S.call) d.push(`Tell ${S.call} something true.`); d.push("When you're horrible to yourself, remember I can hear you."); p.push('Things to do. ' + d.join(' '));
    p.push(S.stay.length ? `We've still got to see ${list(S.stay.map(i => STAY[i]))}. So you have to stay for all of that. I'm coming too.` : "We haven't seen most of it yet. So you have to stay for that. I'm coming too."); p.push('Love,'); p.push(`${S.name || 'You'}, ${little() ? 'when we were little' : 'aged ' + S.age}`); return p;
  }
  const D = (n, l, z) => G => down(G, n, l, z);
  const rooms = [['outside', outside], ['hall', hall], ['s1', D(1, ["The stairs go down.| There was only one floor, from outside.", "Something's coming down behind you. When you stop, it stops.", "Ahead of you, in the dark, there's a face at the bottom.| It's waiting for you to catch up."], 0)], ['kitchen', kitchen, 'mum'], ['s2', D(2, ["The stairs are older here. Somebody's worn a dip in the middle of every one.", "It's gone ahead again.| It keeps looking back to check you're coming."], .25)], ['door', door, 'dad'], ['dream', dream, 'dream'], ['own', own, 'own'], ['s3', D(3, ["You've stopped counting floors.", "The wallpaper's one you'd forgotten.| Your hand hasn't.", "It's close enough now that you can hear it breathe.| It sounds out of breath. It sounds little."], .6)], ['love', love, 'love'], ['mirror', mirror, 'mirror'], ['s4', D(4, ["No wallpaper any more. Just stone.", "You can hear water, and somebody humming.| They keep stopping before the end."], 1)], ['cellar', cellar], ['release', release], ['up', up], ['dawn', dawn]];
  return { S, blank, rooms, letter };
})();
