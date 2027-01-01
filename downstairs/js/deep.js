/* Who has come, the questions at the door, the cold rooms, and the airing of the house.
   Nothing here is a test of anybody. Every answer only changes what the house says back. */
window.Deep = (() => {
  const S = Story.S, lower = s => s[0].toLowerCase() + s.slice(1);
  const start = Story.blank; Story.blank = () => { start(); S.band = ''; S.sex = ''; S.log = []; S.typed = []; }; S.band = ''; S.sex = '';
  const FEAR = [
    { t: 'That I\u2019m hard to love', q: 'Am I hard to love?', a: 'You were never hard to love.' },
    { t: 'That it was my fault', q: 'Was it because of me?', a: 'It was never because of you.' },
    { t: 'That I\u2019m turning into them', q: 'Am I going to turn out like them?', a: 'You get to turn out like you.' },
    { t: 'That nobody would notice', q: 'Would anybody notice, if I went quiet?', a: 'I noticed.' }];
  const fearWord = f => f.t;

  /* The house writing for one person. Off unless they say yes at the door; if it can't, the written house carries on. */
  const API = window.DOWNSTAIRS_API || 'https://downstairs-api.mrnzero321.workers.dev';
  let can = false; const ping = () => fetch(API + '/health').then(r => r.ok ? r.json() : null).then(j => can = !!j?.ok).catch(() => { }); ping();
  const clip = (rows, n, a, b) => (rows || []).slice(-n).map(([q, v]) => [String(q || '').slice(0, a), String(v).slice(0, b)]);
  const post = async kind => {
    if (!S.answers) return null;
    const body = { age: S.band || '', sex: S.sex || '', path: S.base || S.own || '', choices: clip(S.log, 80, 220, 160), typed: clip(S.typed, 12, 40, 1500) };
    try { const r = await fetch(`${API}/v1/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(kind === 'reply' ? 12000 : 30000) }); return r.ok ? await r.json() : null; } catch { return null; }
  };
  const HELP = "If you're not safe tonight, tell somebody now.| Stop for a minute, above, and you'll find people to ring. If it's urgent, ring emergency services.";
  async function echo(G, kind, text) {
    if (!text) return; const j = await post('reply'); if (!j?.line) return; await G.say(j.line, { slow: 1 }); if (j.danger) await G.say(HELP, { slow: 1 });
  }
  /* the room that's only in your house: asked for while you're still dreaming */
  let coming = null;
  const ready = () => { if (S.answers && S.chose !== 'unnamed') coming = { for: S.log, p: post('room') }; };
  async function room(G) {
    if (!coming || coming.for !== S.log || S.own === 'unnamed') return; const j = await Promise.race([coming.p, G.wait(9000).then(() => null)]); if (!j) return;
    const base = Own.W[S.own]; S.base = S.own; S.own = 'ai';
    Own.W.ai = { ...base, who: undefined, write: undefined, kept: undefined, too: undefined, open: j.open, qs: j.questions.map(q => [q.ask, q.options, q.replies]), thing: j.thing_name, take: j.thing_take, ask: j.child_asks, tell: j.you_answer, buts: j.child_doubts, vent: [j.vent, base.vent[1]], day: [base.day[0], base.day[1], j.morning], dawn: j.morning, letter: j.letter };
    if (j.danger) await G.say(HELP, { slow: 1 });
  }
  let cellarLines = null;
  const remember = () => { S.aiKid = []; if (S.answers) { const log = S.log; cellarLines = post('child').then(j => { if (j && S.log === log) { S.aiKid = j.lines; S.aiDanger = j.danger; } }); } };
  const write = () => { S.aiLetter = null; const log = S.log; post('letter').then(j => { if (j && !j.danger && S.log === log) S.aiLetter = j.paragraphs; }); };

  async function porch(G) {
    const { say, ask, write, hold, wait, tap, game, St, Sc } = G;
    await St.set('door', 'door', { fade: 0, load: .04 }); Sc.play('emptyroom', 3); await St.go({ fade: 1 }, 2200);
    await say("Before the door, there's a frame with pencil lines up one side.| Somebody measured, every year.");
    const a = await game("How far up are you now?", 'frame', { marks: ['Eighteen to twenty-four', 'Twenty-five to thirty-nine', 'Forty or more'] });
    S.band = ['18', '25', '40'][a] || '';
    await say(a < 0 ? "All right.| The house doesn't need to know." : { '18': "You've not been gone long.", '25': "You've built quite a lot on top of this.", '40': "It's waited a long while.| It isn't too late to come down." }[S.band]);
    const g = await ask("There's a register, filled in with pencil. What does it say?", ['Female', 'Male'], { about: 'the one about the register' }); S.sex = ['f', 'm'][g.i] || '';
    if (!can) await ping(); if (can) { const y = await ask("The house can make parts of itself for you, out of what you pick and type. To do that, it sends them to an AI company. Otherwise nothing leaves this page.", ['Keep it all here', 'Make it mine'], { skip: false, quiet: true }); S.answers = y.i === 1; }
    await say("Nothing down here is marked.| Some of it's going to be unkind to think about. Think about it anyway, or leave it.");
    Sc.play('door', 3, .2); await St.go({ ax: 1 }, 1800);
    const f = await game("The little window's fogged. Something's written under it. Wipe it, and touch the one you're afraid is true.", 'fog', { words: [...FEAR.map(fearWord), 'None of those'] });
    S.fear = f >= 0 && f < FEAR.length ? f : null; if (S.fear !== null) (S.log ||= []).push(['The thing you are afraid is true', fearWord(FEAR[S.fear])]); if (S.fear !== null) { Sc.s.sting(.4); await say(`${fearWord(FEAR[S.fear])}.| It'll be waiting for you at the bottom. So will the answer.`, { slow: 1 }); } else await say("Then leave it to fog over.");
    Sc.s.off(); const p = await game("The bulb's going. Quick, while you can see. Which is worse?", 'bulb', { pairs: [['Being hated', 'Being forgotten'], ['Knowing why', 'Never having to know'], ['Being the one who left', 'Being the one they left'], ['Never forgiven', 'Never forgiving']] });
    S.picks = (p || []).filter(Boolean); for (const x of S.picks) (S.log ||= []).push(['Which is worse', x]); await say(S.picks.length ? `You went to ${lower(S.picks[0])} quickest of anything, or slowest. The house didn't time it.| It only kept it.` : "You let the dark have those. That's allowed.");
    Sc.s.knock(.6); await wait(900); await say("Something on the other side leans on the door.", { slow: 1 });
    const h = await hold("Hold it shut.", 'Stay in there.', 4200, { out: 'Let it open', on: v => { St.go({ ay: v * .6, hold: v * .5 }, 0); } }); St.go({ hold: 0, ay: h ? 0 : 1 }, 600);
    if (h) { await say("It stops pushing.| It doesn't go away."); const k = await ask("What are you keeping in there?", ['Anger', 'Crying', 'Something that happened', "I'd rather not look"], { about: 'the one about what you were holding in' }); S.kept = k.i; }
    else { Sc.s.creak(2.4); await St.go({ az: 1 }, 2200); await say("It swings open on a dark little landing.| Somebody very small was pushing. They were only cold.", { slow: 1 }); S.opened = true; }
    const ENDS = ["I didn't tell anyone", 'I listened at the door', 'I made myself useful', 'I went somewhere else in my head', "I'll write my own"];
    const q = await ask("There's a sentence painted on the first step. When the house went quiet,\u2026", ENDS, { cols: 2, about: 'the one painted on the step' });
    S.quiet = q.i === 4 ? (await write("When the house went quiet,\u2026", { max: 90, lines: 1, place: 'I\u2026' })).trim() : q.i >= 0 ? ENDS[q.i] : '';
    await St.go({ fade: 0 }, 1800);
  }

  async function asked(G) {
    const { say, ask, St, Sc } = G; if (!S.sex && !S.band) return;
    await St.set('kitchen', 'kitchen', { ax: 1, fade: 0, load: .24 }); Sc.play('kitchen', 3); await St.go({ fade: 1 }, 1400);
    if (S.sex) { const f = S.sex === 'f'; const r = await ask(f ? "When you were cross, what did they call it?" : "When you were upset, what were you meant to do?", f ? ['Dramatic', 'Moody', 'Nasty', 'Nothing. I hid it', 'None of that'] : ['Stop crying', 'Be a big lad', 'Go and hit something', 'Nothing. Nobody noticed', 'None of that'], { cols: 2, about: 'the one about what they called it' }); if (r.i >= 0 && r.i < 4) await say(f ? "It was anger.| It's allowed to be the ordinary kind." : "It was only being upset.| Nothing needed doing to it."); }
    const B = { '18': ["When you ring home, which voice do you use?", ['The cheerful one', 'The short one', 'The old one', "I don't ring"]], '25': ["Whose words have come out of your mouth lately?", ['Theirs', "Somebody kind's", 'My own', "I'm not sure"]], '40': ["What have you been meaning to ask them, while there's time, or since?", ['Why', 'Were you all right', 'Nothing now', "I'm not sure"]] }[S.band];
    if (B) { const r = await ask(B[0], B[1], { cols: 2, about: 'the one about now' }); S.now = r.i; if (r.i >= 0) await say("Hold on to that.| It comes up again nearer the top."); }
    await St.go({ fade: 0 }, 1200);
  }

  /* the cold rooms. Each one asks, then lets your hands do something, then leaves a light on. */
  async function pantry(G) {
    const { say, ask, hold, wait, St, Sc } = G;
    await St.set('kitchen', 'kitchen', { ax: 0, fade: 0, load: .4 }); Sc.play('waiting', 3); Sc.bed('fridge', .6); G.onLeave(() => Sc.hush(1)); await St.go({ fade: 1 }, 2600);
    await say("The pantry. Your mother's jam jars.| None of them's got jam in."); await say("There's one for every thing you've thought, and would die if anybody heard.");
    const who = ['somebody you love', 'a stranger', "somebody who was struggling", 'somebody small, or old'];
    const t = await ask("Turn one round.", who.map(w => 'A thought about ' + w), { about: 'the one about the jar you turned round' }); if (t.i < 0) { await say("They can stay facing the wall."); return St.go({ fade: 0 }, 1600); }
    S.jar = who[t.i]; Sc.s.plate(); await say(["And then you were extra nice to them all evening.", "It was out before you'd even seen their face.", "You were tired. You thought, not again.| Then you went and helped.", "That's the one people never tell.| You checked on them twice."][t.i]);
    const d = await ask("Did you do it?", ['No', 'Part of it', 'Yes'], { about: 'the one about whether you did it' });
    if (d.i === 2) { await say("Then this one isn't a thought. It's a thing that happened.| You can't empty it. You might be able to mend some of it."); }
    else { await hold("Lift the lid.", 'Open.', 2600, { out: 'Leave it shut', on: v => St.go({ hold: v * .5 }, 0) }); St.go({ hold: 0 }, 500); Sc.s.breath(); await wait(1200); await say(d.i === 1 ? "Then that part's yours.| The rest was only weather." : "A small stale sigh. That's all that was in it.| A thought isn't a hand.", { slow: 1 }); }
    await say("You leave the pantry light on.| From the door, they just look like jars."); await St.go({ fade: 0 }, 1800);
  }

  async function landing(G) {
    const { say, ask, game, St, Sc } = G;
    await St.set('outside', 'outside', { ax: .7, fade: 0, load: .46, zoom: 1.5 }); Sc.play('coat', 3); Sc.bed('wind', .5); G.onLeave(() => Sc.hush(1)); await St.go({ fade: 1 }, 2600);
    await say("From the landing window you can see across the road.| There's a lit window, and somebody's having a better time in it.");
    const w = await ask("Whose is it?", ["A friend's", "A brother's or a sister's", "Somebody I used to be level with", "A stranger I keep looking up"], { about: 'the one about whose window it was' }); if (w.i < 0) return St.go({ fade: 0 }, 1600);
    const h = await ask("What have they got?", ['Ease', 'Somebody who adores them', 'Parents who ring to chat', 'The thing I was supposed to be'], { cols: 2, about: 'the one about what they had' });
    const f = await ask("When it went wrong for them, what did you feel first?", ['Sorry', 'Pleased, for about a second', "Nothing's gone wrong yet. I've pictured it"], { about: 'the one about when it went wrong for them' });
    if (f.i >= 0) await say(["And still you keep coming to the window.", "About a second.| Then you sent something kind, and meant most of it.", "You've furnished it. Their faces and everything."][f.i]);
    await game("The glass has misted up with you standing this close. Wipe it.", 'fog', { words: ['It\u2019s you. Your reflection, over their room.'], leave: 'Leave it misted' });
    await say("Envy's rude, but it's very exact.| It's pointing at something.");
    const p = await ask("At what?", ['I want that too', 'I wanted to be chosen', 'I wanted it to be easier', "I'm not looking yet"], { cols: 2, about: 'the one about what the envy pointed at' }); S.want = ['having that', 'being chosen', 'things being easier'][p.i] || '';
    await say("Somebody over there looks up, and waves."); const v = await ask("Well?", ['Wave back', 'Draw the curtain'], { skip: false, quiet: true }); await say(v.i === 0 ? "They can't see who it is.| They're pleased anyway." : "Enough for tonight.| Your own lamp's quite warm."); await St.go({ fade: 0 }, 1800);
  }

  async function chair(G) {
    if (S.own === 'grief' || S.own === 'unnamed') return; const { say, ask, game, wait, St, Sc } = G;
    await St.set('kitchen', 'kitchen', { ax: .4, fade: 0, load: .5 }); Sc.play('kitchen', 3); Sc.bed('tap', .8); Sc.bed('fridge', .8); G.onLeave(() => Sc.hush(1)); await St.go({ fade: 1 }, 2600);
    await say("The table's laid for one person too many.| You know whose chair it is.");
    const w = await ask("Whose?", ['Somebody who raised me', 'Somebody I share blood with', 'Somebody I love now', 'Somebody who hurt me'], { about: 'the one about the chair' }); if (w.i < 0) return St.go({ fade: 0 }, 1600);
    const out = await game("Drag it out of the room.", 'sort', { items: ['The chair'], places: ['Out of the room'], done: 'Leave it where it is', rest: false });
    if (out[0] === 0) { Sc.stop(.2); Sc.hush(.1); await wait(4200); await say("There.||\nListen how easy.", { slow: 1 });
      const q = await ask("What did you actually want?", ['For it to stop', 'For them to be somewhere else', 'For them to die', 'Never to have met them'], { about: 'the one about what you actually wanted' });
      if (q.i >= 0) await say(["You didn't want them gone.| You wanted one quiet evening.", "Somewhere nice, even. Just not here.", "You thought it in those words.| Thinking it did nothing. It can't.", "Then you'd be somebody else, and you've wondered who."][q.i]);
      const d = await ask("Did they go?", ['No', 'They left', 'They died', "It isn't only a thought, and I'm worried"], { about: 'the one about whether they went' });
      if (d.i === 2) await say("You didn't do that.| Wishing doesn't reach. If you felt lighter afterwards, people do, and hardly any of them say."); else if (d.i === 1) await say("They had their own reasons for the door."); else if (d.i === 3) await say("Then stop here. Put some distance between you, and tell somebody now.| Stop for a minute, above, and you'll find people to ring. If anyone's in danger, ring emergency services.");
      Sc.play('after', 4); const b = await ask("The chair.", w.i === 3 ? ['Leave it out'] : ['Bring it back', 'Leave it out'], { skip: false, quiet: true }); await say(w.i === 3 ? "Some chairs should stay out.| You're allowed a safe table." : b.i === 0 ? "Laying a place isn't the same as forgiving anyone." : "Some chairs should stay out for a while."); }
    else await say("You leave it. You eat round it.| You've had practice.");
    await St.go({ fade: 0 }, 1800);
  }

  async function dressing(G) {
    const { say, ask, pick, hold, wait, St, Sc } = G;
    await St.set('mirror', 'mirror', { fade: 0, load: .55 }); Sc.play('humming', 3); G.onLeave(() => Sc.hush(1)); await St.go({ fade: 1 }, 2600);
    await say("A dressmaker's dummy, your size, and a tin of pins.| This is the one who goes out. You've done lovely work.");
    const T = ['Never tired', "Knows what they're doing", "Doesn't need a reply", 'Easy to love', 'Over it', 'Always has plans', 'Good news only', 'Fine'];
    const p = await pick("Pin on the ones it wears. Up to three.", T, 3); S.pins = p.map(i => T[i]); if (!p.length) { await say("It stands there bare.| Nobody's ever seen you send it out like that."); return St.go({ fade: 0 }, 1600); }
    St.go({ ax: .6 }, 3000); await say("It moves when you move.| Then it moves a little before you do."); await say("Everybody likes me.| Which of us would they miss?", { who: 'it', slow: 1 });
    const m = await ask("", ['Me', 'You', "They haven't met me"], { skip: false, quiet: true }); await say(["Then they've been loving a coat you made.| You made it, though. That's you, in the stitching.", "It doesn't believe you either.| It sits down.", "Somebody could.| One pin at a time."][m.i]);
    for (const t of S.pins) { const out = await hold(`Take out the one that says "${t}".`, 'Out.', 1800, { out: 'Leave that one in', on: v => St.go({ hold: v * .4 }, 0) }); St.go({ hold: 0 }, 300); if (out) Sc.s.drip(); }
    await say("You'll wear it on Monday, and that's all right.| Only now you know where the pins are."); await St.go({ fade: 0 }, 1800);
  }

  /* before the last room: what's yours to carry */
  async function carry(G) {
    const { say, ask, game, St, Sc } = G;
    await St.set('stairs', 'stairs', { ax: 0, fade: 0, load: .74 }); Sc.play('stairs', 3, .1); await St.go({ fade: 1 }, 2000);
    const items = ['Keeping everyone calm', 'Being small']; if (S.gone) items.push('Why somebody left'); else if (S.temper >= 0 && S.temper < 5) items.push('Somebody else\u2019s temper'); if (S.said.house) items.push('What somebody said to me'); if (S.anger >= 0 && S.anger < 4) items.push('My anger'); if (S.harm >= 0) items.push('Something I did to somebody'); if (S.jar) items.push('A thought in a jar'); if (S.pins?.length) items.push('Being the one who goes out'); items.push('Whether they were happy');
    const w = await game("You can't get all of this up the stairs. What's yours?", 'sort', { items, places: ['Mine to carry', 'Leave it on the step'], done: 'That\u2019s that', on: v => St.go({ ax: v * 2 }, 700) });
    S.mineToo = items.filter((_, i) => w[i] === 0); S.leftThere = items.filter((_, i) => w[i] === 1); for (const x of S.mineToo) (S.log ||= []).push(['Kept to carry', x]); for (const x of S.leftThere) (S.log ||= []).push(['Left on the step', x]);
    await say(S.leftThere.length ? `You leave ${S.leftThere.length === 1 ? 'one thing' : 'some of it'} on the step.| Nobody comes to pick it up, and nothing happens. Nothing at all.` : "You're taking all of it.| Then you'll need somebody to have the other handle."); await St.go({ fade: 0 }, 1600);
  }

  /* the morning, on the way out: you do it yourself */
  async function air(G) {
    const { say, ask, hold, game, wait, St, Sc } = G; const kid = (t, o) => say(t, { who: 'kid', ...o });
    write(); await St.set('stairs', 'stairsUp', { ay: 1, az: 1, ax: 8, fade: 0, load: 0 }); Sc.play('climb', 3, .5); await St.go({ fade: 1 }, 2200);
    await say("There are parcels on the coat hooks. Dark ones, tied with string.| You know what's in them without looking.");
    const parcels = [S.said.dad && 'What I said through the door', S.said.unsent && 'The message I never sent', S.said.all && 'Everything I shouted', ...(S.leftThere || []).slice(0, 3), 'Being on my guard'].filter(Boolean);
    const put = await game("Take them down.", 'sort', { items: parcels, places: ['On the floor'], done: 'The rest can stay a bit', rest: false, on: v => { St.go({ az: 1 - v * .4 }, 900); Sc.set('i', .5 + v * .5); } });
    if (put.some(x => x < 0)) await say("That one can stay a bit.| You'll carry a corner each."); else await say("Your shoulders come down about an inch.");
    const SEEN = ['I can hear birds!', "That's the gutter, still dripping.", "Is that the sea?"]; const ROOM = ['kitchen', 'outside', 'door'];
    for (let i = 0; i < 3; i++) { await St.set(ROOM[i], i === 2 ? 'doorDay' : 'kitchenDay', { az: 1, aw: 1, ax: i === 1 ? .4 : 1, fade: 0, load: 0 }); await St.go({ fade: 1 }, 900); await game(['Open a window.| It sticks.', 'And this one.', 'The last one.'][i], 'slide', { label: 'Push it up', on: v => St.go({ flash: v * .12 }, 0) }); St.go({ flash: .4 }, 250).then(() => St.go({ flash: 0 }, 1600)); Sc.s.bird(); Sc.bed(['sea', 'rain', 'sea'][i], [.25, .2, .7][i], 2); await kid(SEEN[i]); await St.go({ fade: 0 }, 700); }
    Sc.play('morning', 3); await St.set('mirror', 'mirror', { fade: 0, load: 0, ax: 1 }); await St.go({ fade: 1 }, 1400);
    const f = S.fear != null ? FEAR[S.fear] : null;
    await game("The glass is filthy. Wash it.", 'fog', { words: [f ? f.a : 'There you are.'], leave: 'Leave it' });
    if (f) await say(`You asked it at the door: ${lower(fearWord(f))}.| That's your answer, and it's in your handwriting.`, { slow: 1 }); else await say("There you are.");
    await St.go({ fade: 0 }, 1200); await St.set('outside', 'outside', { ax: .4, az: 1, fade: 0, load: 0 }); St.palette('kitchenDay', 0); await St.go({ fade: 1 }, 1400);
    await say(`By the step there's a pot of earth.| You've got ${S.loved ? lower(S.loved.replace(/[.!?]+$/, '')) : 'something small'} to plant in it.`);
    await hold("Press it into the soil.", 'In you go.', 2200, { on: v => St.go({ hold: v * .3 }, 0) }); St.go({ hold: 0 }, 400); await hold("Water it.", 'There.', 2600, { on: v => { St.go({ hold: v * .3 }, 0); if (Math.random() < .08) Sc.s.drip(); } }); St.go({ hold: 0 }, 400);
    await kid("Will it come up?"); await say("Not today."); await kid("OK.| We can wait. I'm good at waiting, but this is the nice kind.");
    await wait(900); await say("Somebody's put a blanket round your shoulders.| You didn't hear them, and for once you didn't need to.", { slow: 1 }); await St.go({ fade: 0 }, 2200); Sc.hush(3);
  }

  function kidSays() {
    const l = []; if (S.fear != null) l.push(`You wiped the window.| I've been wanting to ask. ${FEAR[S.fear].q}`, "You don't have to answer yet. Bring me up, and look in the glass.");
    if (S.jar) l.push(`I know what's in the jar about ${S.jar}.| I still wanted you to come.`); if (S.pins?.length) l.push("Do I have to be that one, with the pins?|| Good."); if (S.opened) l.push("You opened the door, at the start.| I was the one pushing."); if (S.quiet) l.push("When the house went quiet, I waited for you."); return l.concat(S.aiKid || []);
  }
  const there = () => S.sex === 'f' ? "There's my girl." : S.sex === 'm' ? "There's my boy." : 'There you are.';

  const NOW = { '18': 'Find your people. It takes more than one go.', '25': 'You can stop doing it their way, one evening at a time.', '40': 'All those years you kept me. You can have some of them back now: the next ones.' };
  const old = Story.letter; Story.letter = () => {
    let p = old(); if (S.aiLetter) p = [p[0], p[1], ...S.aiLetter, ...p.filter(t => t.startsWith('Things to do.') || t.startsWith("We've still got")), 'Love,', p[p.length - 1]];
    const i = p.indexOf('Love,'), x = [];
    if (S.fear != null) x.push(`You washed the glass, and it said: ${lower(FEAR[S.fear].a)} I've read it about forty times.`);
    if (S.leftThere?.length) x.push('The things we left on the step are still there. I looked. Nobody minded.');
    if (S.mineToo?.length) x.push('The ones you kept, we\u2019ll carry with a handle each.');
    if (S.sex === 'f') x.push('And you can be angry without being nice about it.'); if (S.sex === 'm') x.push('And you can cry without making a joke after.');
    if (NOW[S.band]) x.push(NOW[S.band]);
    p.splice(i, 0, ...x); return p.map(t => t.replace('So you have to stay for all of that. I\u2019m coming too.', 'So we\u2019ve got to go and see. I\u2019m coming too.').replace("So you have to stay for all of that. I'm coming too.", "So we've got to go and see. I'm coming too.").replace("So you have to stay for that. I'm coming too.", "So we've got to go and see. I'm coming too."));
  };

  const R = Story.rooms, put = (after, ...rows) => R.splice(R.findIndex(r => r[0] === after) + 1, 0, ...rows);
  put('outside', ['porch', porch]); put('kitchen', ['asked', asked, 'mum']); put('dream', ['pantry', pantry, 'dark']); put('own', ['landing', landing, 'dark']); put('s3', ['chair', chair, 'dark']); put('mirror', ['dressing', dressing, 'dark']); put('cellar', ['carry', carry]); put('up', ['air', air]);
  const before = (name, fn) => { const r = R.find(x => x[0] === name), was = r[1]; r[1] = G => { fn(); return was(G); }; };
  before('dream', ready); before('cellar', remember);
  return { kid: kidSays, there, echo, room };
})();
