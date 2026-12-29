/* The part of the house that's different for everybody.
   Ten ways a childhood can hurt, or not. The player can say which one it was; if they'd rather not, their other answers decide.
   opt: how they'd put it. room: where it happened. ask / tell / buts: what the child needs to know, what you tell them, and why they don't believe it yet.
   kept: what the child says if this was the second thing. too: the same, in the letter. */
window.Own = (() => {
  const at = (scene, pal, dials, cue, beds = {}) => ({ scene, pal, dials, cue, beds });
  const W = {
    unseen: {
      opt: 'Nobody really noticed me', room: at('kitchen', 'kitchen', { ax: 1 }, 'kitchen', { fridge: 1 }),
      open: ["It's the kitchen again, but it's full this time. Everybody's talking.| You're standing right there.", "Somebody's laying the table.| You count the places twice."],
      qs: [["What do you do?", ['Get my own plate', 'Make a noise, so they look', 'Do something good, so they look', 'Go back upstairs, and see how long it takes'], ["You were very easy. People said so.| It isn't the word you'd have picked.", "They looked.| It was the wrong sort of looking, but it was looking.", "And they said well done to the thing you'd made.| Not quite to you.", "You got to four hundred and something.| You still do it. You go quiet, and see who notices."]],
        ["What did you want them to ask?", ['How my day was', 'What was wrong', 'What I was drawing, or reading, or thinking', 'Nothing. Just to save me a place'], ["It's such a small question. You'd have talked for an hour.", "You had the answer ready for years.", "You'd have shown them every page.", "That's not a lot to want."]]],
      thing: 'the fork', take: "You get a fork out of the drawer, for the place nobody laid.",
      ask: "Can you see me?", tell: 'I can see you.', buts: ["But I was being really quiet.", "But nobody else could."],
      kept: "I kept going quiet, to see if anyone would notice.", day: ['kitchen', { az: 1, aw: 1 }, "There's a place laid at the table.| It takes you a moment to see that it's yours."],
      vent: ["Say what nobody ever asked you about.", "Nobody asked\u2026"], small: ['nobody asked nobody asked', 'I was right there', 'look at me'], dawn: "You were there the whole time. It counted, even when nobody was looking.| Somebody's looking now.",
      letter: "I wasn't invisible. I was small, and they were looking somewhere else, and that's not the same thing. You can see me. You said so.", too: "I know you still go quiet to see who notices. I notice."
    },
    scared: {
      opt: 'I was frightened at home', room: at('stairs', 'stairs', { ax: 2.2, bx: .3 }, 'waiting', { rainroof: .3 }),
      open: ["You're sitting on the stairs, four from the top.| It's the best one for hearing.", "Down there, somebody's voice goes up."],
      qs: [["What are you listening for?", ['The gap. It goes quiet just before', 'My name', "Whether somebody else is all right", 'The front door, so it can be over'], ["You can still hear that gap. You hear it in offices, and in other people's kitchens.", "You held your breath, so you wouldn't miss it.| You still go cold when someone calls it from another room.", "You were working out if you could get down there in time.| You were much too small to be anybody's bodyguard.", "And then you lay there feeling bad for being glad."]],
        ["How did you get through it?", ['I counted', 'I went somewhere else in my head', 'I kept the little ones quiet', 'I made plans for when I was big'], ["Numbers do what they're told.| It was clever, that.", "You got so good at leaving that sometimes you go without meaning to.", "Somebody should have been doing that for you.", "This is it.| You're big. You're in the plan."]]],
      still: true, thing: 'the torch', take: "There's a torch under the stair carpet, where you left it. It still works.",
      ask: "Is it safe to come out?", tell: "You're safe with me.", buts: ["But what if somebody shouts?", "But I have to listen out."],
      kept: "I kept listening out, so that you could sleep.", day: ['stairs', { ay: 1, az: 1, ax: 2.2 }, "The stairs, with the light on.| You both sit on the fourth one down, to see.||\nAll you can hear is a bird."],
      vent: ["Say what you'd have said, if you could have shouted back.", "Stop\u2026"], small: ['stop it stop it stop it', 'I was scared of you', 'I was only little'], dawn: "Nobody here is about to shout.| Let your shoulders find that out in their own time.",
      letter: "I've stopped listening out. You said I'm safe with you, so you can do the listening now. Sometimes there won't be anything to hear.", too: "When a door slams and your stomach goes, that's me. Tell me it was only a door."
    },
    carer: {
      opt: 'I had to be the grown-up', room: at('kitchen', 'kitchen', { ax: 1, aw: 1 }, 'kitchen', { fridge: 1 }),
      open: ["The kitchen, very late. You're standing on a chair to reach the kettle.", "There's a cup out, and a plate of toast.| Neither of them's yours."],
      qs: [["Who are you looking after?", ['My mum, or my dad', 'Somebody who was ill', 'My brothers and sisters', "Somebody who'd been drinking"], ["They said they didn't know what they'd do without you.| You took that very seriously.", "You knew the tablets by their colours.", "When they think about that house, they think about you.| You were the good part of it.", "You'd learned to put the water by the bed first."]],
        ["And when you needed something?", ['I waited until they were better', 'I said I was fine', 'I sorted it out myself', 'I never really found out'], ["There was always going to be a better week.", "You've said it so often that it comes out before you've checked.", "You're brilliant in a crisis.| It's the quiet days you don't know what to do with.", "Then we'll find out.| It might take some practice."]]],
      thing: 'the key', take: "There's a door key on a loop of string, for round your neck. It's still warm.",
      ask: "Is it my turn yet?", tell: "It's your turn now.", buts: ["But who's going to look after them?", "But I'm not even tired."],
      kept: "I kept checking on everybody. I did the doors twice.", day: ['kitchen', { az: 1, aw: 1 }, "There's a mug on the side with steam coming off it.| Somebody's made it for you.||\nYou stand there a while, not knowing what to do with your hands."],
      vent: ["Say what it cost you. Nobody needs looking after in here.", "I was so tired of\u2026"], small: ['who was looking after me', "I'm tired I'm tired I'm tired", 'I was a child'], dawn: "Nobody needs you to hold this up. The sun does it by itself.| It did it on every one of the days you thought you had to.",
      letter: "I've given back the key. I was never supposed to be in charge. It's our turn now, and we don't have to earn it first.", too: "You can say no to somebody this week. I'll help."
    },
    left: {
      opt: 'Somebody left', who: "Who was it?", room: at('outside', 'outside', { ax: .3 }, 'rain', { rain: .7 }),
      open: ["You're on the front step. It's getting dark, and there's a bag next to you.| You packed it yourself.", "You know every car on this road by its sound."],
      qs: [["What did they say, before they went?", ["That it wasn't about me", "That they'd be back", 'Nothing. I had to work it out', "I can't remember, and I hate that"], ["People do say that.| You went upstairs and made a list of what it might have been.", "So you couldn't even be sad about it. You had to keep the evening free.", "There was just one fewer coat in the hall.", "You didn't know it was the last time.| Nobody told you to look properly."]],
        ["What happens now, when somebody's late?", ['I check my phone', "I get angry, and then I say it's fine", "I've already decided they're not coming", 'I pack, in my head'], ["You're not really looking at the phone.| You're looking at the road.", "It's never about them being late.", "That way it's you who knew first.", "It's the same bag."]]],
      thing: 'the bag', take: "You pick up the bag. It's only got a jumper in it, and a biscuit.",
      ask: "Are you going to go as well?", tell: "I'm staying.", buts: ["But everybody says that.", "But what if I'm annoying?"],
      kept: "I kept the step warm, in case they came.", day: ['outside', { ax: .4, az: 1 }, "The front door's open, and the light's on.| You put the bag down, and you don't sit next to it."],
      vent: ["Say it to the road they went down.", "You said\u2026"], small: ['you said you would', 'I waited I waited', 'come back'], dawn: "You've been waiting on that step for a very long time.| You can come in now. It isn't giving up on them.",
      letter: s => `I've unpacked the bag. ${s.who || 'They'} went, and that was about them. You're the one who came down all those stairs, and you're staying. I checked.`, too: "When somebody's late, tell me they're only late."
    },
    grief: {
      opt: 'Somebody died', who: "What did you call them?", room: at('bed', 'bed', { az: .5, ay: 1 }, 'coat'),
      open: [s => `It's ${s.who ? s.who + "'s" : 'their'} room.| Nobody's moved anything.`, "There's a cardigan on the chair. It still smells right, if you don't do it too often."],
      qs: [["What did everyone do, afterwards?", ['Nobody talked about it', "They fell apart, so I didn't", 'They told me to be brave', 'They were kind. It still happened'], ["So you thought you'd done something wrong by bringing it up.", "You put yours on a shelf for later.| It's later.", "You were.| Nobody ever came back to tell you that you could stop.", "Yes.| Kindness doesn't bring anybody back. It only means you weren't on your own with it."]],
        ["What do you still do?", ['Nearly ring them', 'Save up things to tell them', 'Avoid a song, or a road', 'Talk to them a bit'], ["Your thumb still knows where the name was.", "You've got years of it now.| Start with a good one.", "You know what's behind that one. You can go round.", "Good.| Keep doing that."]]],
      write: ["Tell them something you've been saving.", 'Guess what', "The room's very quiet.| It's a good quiet, like when somebody's listening."],
      thing: 'the cardigan', take: "You take the cardigan. Nobody minds.",
      ask: "Did they know I loved them?", tell: 'It showed. All the time.', buts: ["But I didn't say it on the last day.", "But I was cross with them sometimes."],
      kept: "I kept the sad bit, because everybody was busy.", day: ['bed', { az: 1, ay: 1 }, "It's starting to get light in here.| It's still their room. It's just got the morning in it as well."],
      vent: ["Say the part that isn't fair.", "You were supposed to\u2026"], small: ["it isn't fair it isn't fair", 'I wanted longer', 'come back'], dawn: "You don't have to leave them down there.| You can bring them. They don't weigh anything.",
      letter: s => `I miss ${s.who || 'them'} too. We don't have to stop. It showed, all the time, how much we loved them, and that doesn't go anywhere just because they did.`, too: "Talk about the one who died. I like it when you do."
    },
    enough: {
      opt: 'Nothing I did was ever enough', room: at('kitchen', 'kitchen', { ax: 1, aw: 1 }, 'emptyroom', { fridge: 1 }),
      open: ["There's a piece of paper on the fridge, under a magnet.| It's got your name on it.", "Ninety-four, it says.| You remember the way home. You ran some of it."],
      qs: [["What did they say about it?", ['They asked about the other six', 'Well done. Then they changed the subject', 'They told me how somebody else had done', 'Nothing. I put it up there myself'], ["So that's where you learned to look.| You've been looking at the other six ever since.", "You stood there a bit longer, in case there was more.", "You've been running next to that person for years.| They don't even know it's a race.", "It's been up there a long time.| The magnet's left a mark."]],
        ["And now, when something goes well?", ['I wait to be found out', "I'm already on to the next thing", 'I say it was luck', 'I feel it for about a minute'], ["Nobody's coming up the stairs to take it back.", "You've never once unpacked.", "You were there, doing it.| Luck was nowhere to be seen.", "A minute's a start.| Stay for two."]]],
      thing: 'the piece of paper', take: "You take it down, and fold it so that only your name shows.",
      ask: "Is this good enough?", tell: 'You were always enough.', buts: ["But I got some wrong.", "But I could try harder."],
      kept: "I kept all your certificates. I like the drawings best.", day: ['kitchen', { az: 1, aw: 1 }, "There's a drawing on the fridge now.| It's got you in it, and a sun, and either a horse or a dog.||\nNobody's marked it."],
      vent: ["Say it badly. Nobody's marking this one.", "I did everything\u2026"], small: ['I tried I tried I tried', 'it was never enough', 'look what I did'], dawn: "Nobody's marking this.| You could stand here all day and do nothing at all, and you'd still be worth the sunrise.",
      letter: "I'm not going to get any better at being me, and you said that's all right. I was always enough. So you were too, and you are today, even if you don't finish the list.", too: "When something goes well, stay with it for two minutes. I'll time us."
    },
    toomuch: {
      opt: 'I was too much for people', room: at('bedroom', 'bedroom', { az: .7 }, 'coat', { wind: .3 }),
      open: ["You've been sent to your room.| You can hear them downstairs, having a nicer time.", "You weren't being bad. You were being a lot."],
      qs: [["What were you too much of?", ['Too loud', 'Too sensitive', 'Too many questions', 'Too strange'], ["You had a big voice and a small house.", "You felt things at the size they were.| It was everyone else who'd turned it down.", "You only asked because you thought they'd know.", "There were others. You just hadn't met them yet."]],
        ["What do you do with it now?", ["I watch people's faces while I talk", 'I say sorry for going on', "I save it for when I'm by myself", 'I only show people half'], ["You're reading the room and talking in it at the same time.| No wonder you're tired.", "They were listening.| You stopped just as it was getting good.", "You're very good company in there. It's a shame nobody knows.", "And then you wonder why you only feel half liked."]]],
      thing: 'the recorder', take: "There's a recorder under the bed, the one they hid. You put it in your pocket.",
      ask: "Am I too much?", tell: "You're not too much.", buts: ["But I cried at the wrong things.", "But they all sighed."],
      kept: "I kept being a lot, down here. It echoes. It's quite good.", day: ['bedroom', { az: 1 }, "The bedroom door's open.| You both make the loudest noise you can.||\nNobody sighs."],
      vent: ["Say all of it. Go on for too long. That's what this room's for.", "And another thing\u2026"], small: ['I was only talking', "I'm not sorry I'm not sorry", 'listen to me'], dawn: "There's room out here.| You can be exactly as much as you are, and the sky won't even notice.",
      letter: "This week I'm going to be loud, or cry at an advert, or ask too many questions, and I want you to let me. I'm not too much. It was a small house.", too: "You don't have to say sorry for going on."
    },
    school: {
      opt: 'It was other kids, not home', room: at('hall', 'hall', { ax: -9, ay: -9 }, 'hall'),
      open: ["It's the hall, but longer, and the faces on the wall aren't yours this time.| They stop talking when you come in.", "You know which ones to walk past quickly."],
      qs: [["What did they pick on?", ['How I looked', 'How I talked, or where I was from', "Who I was friends with, or wasn't", 'Nothing. It was just my turn'], ["It was a perfectly good face.| It was doing its best.", "You practised sounding different. You got quite good at it. You miss the old one.", "There's nothing as loud as a table going quiet.", "That's the hardest one, because there's nothing in it you could have fixed."]],
        ["Who knew about it?", ['Nobody. I said school was fine', 'A teacher, who said to ignore it', "Somebody at home, but it didn't stop", "My friends. They didn't do anything"], ["You stood outside your own front door and put your face right.", "You ignored it as hard as you could. It didn't ignore you.", "It's lonely, being believed and still having to go in on Monday.", "They were probably frightened too.| It's allowed to hurt anyway."]]],
      thing: 'the lunchbox', take: "Your lunchbox is on the floor, where it got kicked. You pick it up. It's only a bit dented.",
      ask: "What's wrong with me?", tell: 'Nothing. There never was.', buts: ["But they all thought so.", "But there must have been a reason."],
      kept: "I kept going the long way round.", day: ['hall', { ax: -9, ay: -9, bw: .8 }, "The corridor's empty.| You walk right down the middle of it."],
      vent: ["Say it to the whole table.", "All of you\u2026"], small: ['what did I ever do to you', 'I just wanted to sit down', 'leave me alone'], dawn: "There are people who'd have sat with you.| You've met some of them since, or you're about to.",
      letter: "There was never anything wrong with us. They picked somebody, and it was us, and it could have been anyone. You can stop going the long way round.", too: "Sit wherever you like."
    },
    unnamed: {
      opt: "Something I don't want to name", room: at('door', 'door', { ax: 0 }, 'emptyroom'),
      open: ["There's a door here.| The house hasn't opened it, and it isn't going to.", "You don't have to say what's in there.| Nobody here is going to ask."],
      qs: [["What would you like to do about it?", ['Put a chair against it', 'Sit down near it for a bit', 'Walk past. I know where it is'], ["You take your time over it.| It holds.", "You sit with your back against the wall.| You're not in there. You're out here, and you're the size you are now.", "That's allowed.| It's always been allowed."]]],
      still: true, close: "Whatever it was, you were a child.| It was never yours to stop.", thing: 'the blanket', take: "There's a blanket on the landing. You put it round your shoulders.",
      ask: "Was it my fault?", tell: 'It was never your fault.', buts: ["But I never told anybody.", "But I must have done something."],
      day: ['door', { aw: 1, az: 0 }, "The door's still shut, and that's fine.| It's one door. Look how much house there is."],
      vent: ["Say whatever you like. You don't have to say what it's about.", "I\u2026"], small: ['no no no no', "it wasn't my fault", "it's over"], dawn: "You don't owe anyone that story.| If you ever want to tell it, it should be to somebody kind, with the light on.",
      letter: "We didn't open that door, and that was right. It was never our fault. If you ever want to tell somebody, pick someone kind, and I'll hold your hand."
    },
    fine: {
      opt: "Nothing terrible. I'm not sure why I'm here", room: at('bedroom', 'bedroom', { az: 1 }, 'emptyroom'),
      open: ["There's nothing wrong with this room.| You've checked.", "You keep looking, though. You feel as if you ought to have a better reason."],
      qs: [["What do you tell yourself?", ['Other people had it worse', 'They did their best', 'I should be grateful', "I don't know why I feel like this"], ["They did.| It isn't a queue.", "They probably did.| You can know that, and still have wanted something.", "You can be. It doesn't use up the other feeling.", "You don't need a reason to be let in here."]],
        ["What was missing? Only if something was.", ['Somebody asking', 'A bit more fun', 'Being held more', 'Nothing. It was good'], ["A house can be fine and still be quiet.", "You were quite a serious child.| You can have some of it now.", "It's all right to say so. Nobody's in trouble.", "Then keep it.| You're allowed to have had it. Some of what you're carrying might only be from last week."]]],
      thing: 'the stone', take: "There's a smooth stone on the windowsill, from some beach. You remember the day. It was a good one.",
      ask: "Am I allowed to be sad, if it wasn't that bad?", tell: "You're allowed.", buts: ["But other people had it worse.", "But nobody did anything."],
      kept: "I kept the good days as well. You never ask about those.", day: ['bedroom', { az: 1 }, "The sun's on the windowsill.| There's a clean round shape in the dust, where the stone was."],
      vent: ["Say the small things. They count in here.", "It's silly, but\u2026"], small: ["it's silly but it hurt", 'I was a bit lonely', 'I wanted more'], dawn: "You don't need a terrible story to deserve a morning.",
      letter: "It didn't have to be terrible to matter. You said I was allowed. So sometimes I'm going to be sad, and then I'm going to want a biscuit.", too: "Keep the good days. They're ours too."
    }
  };
  const KEYS = Object.keys(W);
  /* What their other answers point to. Saying it outright always counts for most. */
  function read(s) {
    const p = Object.fromEntries(KEYS.map(k => [k, 0])), add = (k, n) => { p[k] += n; };
    [['carer', 1], ['scared', 1], ['unseen', 1], ['school', 2]].forEach(([k, n], i) => s.wore === i && add(k, n)); if (s.unseen) add('unseen', 1); if (s.dinner === 0) add('carer', 1); if (s.dinner === 1) add('toomuch', 1); if (s.dinner === 2) add('school', 1); if (s.dinner === 3) add('left', 1); if (s.dinner === 4) add('unseen', 1);
    if (s.cry === 0) add('fine', 1); if (s.cry === 1) add('toomuch', 1); if (s.cry === 2) add('carer', 2); if (s.cry === 3) add('unseen', 2); if (s.cry === 4) add('scared', 1); if (s.watch >= 0) add('scared', .5); if (s.care === 0) add('fine', 1); if (s.care === 1) add('carer', 2); if (s.care === 3) add('unseen', 1); if (s.noMum) add('left', 1);
    if (s.hadToBe === 'useful') add('carer', 1); if (s.hadToBe === 'the best') add('enough', 2); if (s.hadToBe === 'no trouble') add('toomuch', 1); if (s.had === 4) add('fine', 2); if (s.gone) add('left', 2); if (s.temper >= 0 && s.temper < 5) add('scared', [1.5, 1, 3, 2, 1][s.temper]); if (s.temper === 5) add('fine', 1); if (!s.gone && s.proud > 0) add('enough', 1); if (s.night === 3) add('unseen', 1); if (s.lost === 'being loud') add('toomuch', 1);
    if (s.chose) add(s.chose, 100); const o = KEYS.slice().sort((a, b) => p[b] - p[a]); if (!p[o[0]]) return ['fine', null]; const second = o[0] === 'unnamed' ? null : o.find(k => k !== o[0] && k !== 'unnamed' && !(k === 'fine') && p[k] >= 1.5) || null; return [o[0], second];
  }
  const t = (v, s) => typeof v === 'function' ? v(s) : v;
  return { W, KEYS, read, t };
})();
