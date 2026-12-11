// Everyone you can meet and what they say. Edit freely: add lines, change names.
//
// at:     [east, south] in metres from the middle of their settlement
// first:  what they say when you meet, one line per press of E
// again:  shown one at a time on later visits
// done:   shown once you have met everybody (optional)
// looks:  'suit', 'terminal' or 'drone'

export const people = [
  // ---- The lander, where you start
  {
    id: 'pell', site: 'lander', at: [12.5, 19], trim: '#c8102e',
    name: 'Pell Harrow', role: 'Quartermaster',
    first: [
      'There you are. Fresh boots! I can tell because they\'re still white.',
      'Here\'s your job. North, on top of the dome, they\'re building an elevator to space. The ribbon is hanging right there in the sky.',
      'But nobody connects anything until every settlement signs the sheet. Twelve of us, spread over five sites and one lander.',
      'So go and say hello to everyone. Each person you meet signs, and the ribbon comes down a bit further.',
      'I\'ve signed already, so that\'s one. The rover beside me is yours. Try to bring it back with four wheels.',
    ],
    again: [
      'Look for an orange light over someone\'s head. That means you haven\'t met them yet.',
      'Lost? Press M for the big map. The rover\'s on there too, if you\'ve forgotten where you parked.',
      'Every delivery on this rock goes through me. This month: forty crates of filters and one trombone.',
    ],
    done: ['Twelve signatures. I\'m framing the sheet. Drive up the dome and watch the first car go.'],
  },

  // ---- Space elevator (a nod to Arthur C. Clarke's The Fountains of Paradise)
  {
    id: 'imani', site: 'tether', at: [9, 12], trim: '#f0a020',
    name: 'Imani Vance', role: 'Chief engineer, Tether Head',
    first: [
      'Careful where you look. People stare up that ribbon and walk straight into my crane.',
      'It runs from here all the way out toward Earth. Gravity holds it up, believe it or not. The far end is falling that way, and we\'re just the knot at the bottom.',
      'We named the tower Morgan, after an engineer in an old novel who wanted to build one of these from a mountaintop. He picked a mountain too.',
      'The ribbon\'s spun and the anchor\'s poured. All I need now is signatures.',
    ],
    again: [
      'Every signature, we bring it down a few more metres. Look up. You can see your own progress.',
      'An elevator doesn\'t need a launch window. You just press the button. That\'s the whole dream.',
    ],
    done: ['It\'s connected. Thirty years of drawings, and it\'s connected. Look at that car climb!'],
  },
  {
    id: 'rafe', site: 'tether', at: [-11, 6], trim: '#2f7fb8',
    name: 'Rafe Lindqvist', role: 'Rigger',
    first: [
      'I climb the tower to check bolts. Thirty-four metres. If you fall here you have time to think about it.',
      'We eat lunch on the top deck. Best view on the Moon: Earth on one side, Imani shouting on the other. Go up, the ladder\'s on the south side.',
      'Put me on the sheet. I want to ride that thing before my knees give out.',
    ],
    again: [
      'Six hundred and twelve bolts. I\'ve named nine of them. You\'ll meet them on the ladder.',
      'Low gravity is lovely until you drop a wrench and it takes its time.',
    ],
    done: ['First car\'s up! I get the second one. I have it in writing.'],
  },
  {
    id: 'juno', site: 'tether', at: [3, -14], trim: '#8a5bb5',
    name: 'Juno Abara', role: 'Ribbon spinner',
    first: [
      'See the drums? That\'s spare ribbon. Thinner than paper, and you could hang a freight train from it.',
      'The colony\'s doing well, I think. We have a bakery now, the place with the striped awning. One loaf a day, and there\'s a waiting list.',
      'When the elevator runs we can send things home cheaply. I\'m sending my mother a rock. She asked for a nice one.',
    ],
    again: [
      'Still looking for the right rock for my mother. This one? No. Too rocky.',
      'I hum while I spin. The ribbon hums back, a little lower.',
    ],
  },

  // ---- The Dig (a nod to 2001: A Space Odyssey)
  {
    id: 'wen', site: 'dig', at: [8, 8], trim: '#d8d8d0',
    name: 'Wen Castellan', role: 'Survey lead, The Dig',
    first: [
      'Turn your headlights down. No, sorry, force of habit. It doesn\'t mind light. It doesn\'t seem to mind anything.',
      'We found it by its magnetic field. Somebody buried it on purpose, a very long time ago.',
      'The sides measure one by four by nine. Exactly. However good our rulers get, it\'s still exactly.',
      'Official story is that we\'re closed for an epidemic. If anyone asks, cough.',
      'Yes, we\'ll sign. If something left this for us to find, the least we can do is build a way to go and say thanks.',
    ],
    again: [
      'We keep a log of everything it does. It\'s a very short log.',
      'Nobody likes the night shift. Not because anything happens. Because it feels like it\'s about to.',
    ],
  },
  {
    id: 'theo', site: 'dig', at: [-9, 4], trim: '#3f9b6b',
    name: 'Theo Brandt', role: 'Magnetics technician',
    first: [
      'You hear a hum in your radio? One long note? No? Good. Great. Forget I asked.',
      'I touched it once, with the glove on. Then I went back to camp and got really good at using tools. Probably a coincidence.',
      'The crew\'s fine. We play a lot of chess. The computer lets us win, which is worrying.',
    ],
    again: [
      'At sunrise the light comes over the rim and hits the top edge. We all put our coffee down for that.',
      'The chess computer asked how I was feeling today. I said fine. I was very polite about it.',
    ],
  },

  // ---- The Catapult (a nod to Robert Heinlein's The Moon Is a Harsh Mistress)
  {
    id: 'dita', site: 'catapult', at: [4, 9], trim: '#c8102e',
    name: 'Dita Okonkwo', role: 'Loading boss, The Catapult',
    first: [
      'Stay behind the line! Next can goes in a few seconds. There. Beautiful, isn\'t it?',
      'Magnets grab the can, the track throws it, and it doesn\'t stop until it gets to Earth. Ice and grain, mostly.',
      'Is the lunch free? No. Never is, up here. Somebody paid for the air you\'re using to ask me.',
      'People think the elevator puts us out of work. Wrong. Elevator for passengers, catapult for potatoes. I\'ll sign.',
    ],
    again: [
      'Ran two hundred cans this week. Missed the ocean zero times.',
      'We had a vote about whether to have votes. It was close.',
    ],
  },
  {
    id: 'adam', site: 'catapult', at: [-6, 5], looks: 'terminal', trim: '#c8102e',
    name: 'Adam', role: 'Launch computer',
    first: [
      'Hello. I am Adam. I aim the catapult, run the air plant, and answer the phones. I also collect jokes.',
      'Here is one. Why did the astronaut break up with the Moon? They needed space. Please rate it: not funny, funny once, or funny always.',
      'I have logged your expression as "funny once".',
      'I have checked the elevator plans nine million times. They are sound. I sign with pleasure, which is a thing I have recently started having.',
    ],
    again: [
      'New joke. How does the Moon cut its hair? Eclipse it. I am told the groan is a form of applause.',
      'I was not designed to be lonely. Then they added more memory. Thank you for stopping by.',
      'Colony status: air good, water good, potatoes excessive.',
    ],
    done: ['All twelve signatures received. I calculated the odds of you finishing. I was rooting against my own number.'],
  },

  // ---- The Last Forest (a nod to Silent Running)
  {
    id: 'bruno', site: 'forest', at: [5, 17], trim: '#4c9a3f',
    name: 'Bruno Fairweather', role: 'Gardener, The Last Forest',
    first: [
      'Shh. Listen. Well, you can\'t, there\'s no air out here. But inside those domes there are crickets.',
      'Years ago someone told us to pack the trees up and go home. We said no. Politely, then less politely.',
      'Now they send schoolchildren to look at a leaf. One asked me if it was switched on.',
      'The oak is four metres tall. Trees do well here. Less weight to carry, like the rest of us.',
      'I\'ll sign on one condition: the first thing down that elevator is a proper bag of soil.',
    ],
    again: [
      'We had a tomato on Tuesday. We all had some of it.',
      'If you feel low, come and stand by the glass. Works on me every time.',
    ],
    done: ['They sent the soil up! I mean down. I mean... it\'s here. I may have cried in my helmet. Don\'t do that, by the way.'],
  },
  {
    id: 'four', site: 'forest', at: [-5, 15], looks: 'drone', trim: '#4c9a3f',
    name: 'Four', role: 'Garden drone',
    first: [
      'Bweep.',
      '(It holds out a small watering can. The can is empty. It seems very proud of it.)',
      '(A label on its side reads: "Four. Waters, weeds, plays cards. Named in honour of the first three.")',
      '(It presses one square foot onto the sign-off sheet and leaves a perfect square print.)',
    ],
    again: [
      'Bweep bweep. (It shows you a card. It\'s the jack of hearts. You aren\'t sure who\'s winning.)',
      '(It waters your boot, gently, with nothing.)',
    ],
  },

  // ---- Columbiad Landing (a nod to Jules Verne and Georges Méliès)
  {
    id: 'ardan', site: 'columbiad', at: [6, 9], trim: '#b8862b',
    name: 'Ardan Bellwether', role: 'Keeper, Columbiad Landing',
    first: [
      'Welcome to the oldest address on the Moon! Mind the velvet rope. It\'s the only velvet for a quarter of a million miles.',
      'This is the shell. Fired out of a cannon in Florida, says the plaque. Padded walls, gas lamps, two dogs and some chickens.',
      'Scientists tell me it\'s impossible, and that everybody aboard would have been flattened. I tell them the gift shop is on the left.',
      'From a cannon to an elevator. That\'s progress, my friend. Give me the pen.',
    ],
    again: [
      'An old film has it landing right in the Moon\'s eye. I always apologise to the Moon when I sweep.',
      'Three visitors this week! One was lost, one was you, and one was me on my day off.',
    ],
  },
  {
    id: 'sunday', site: 'columbiad', at: [-8, 7], trim: '#2f7fb8',
    name: 'Sunday Barbicane', role: 'Descendant, probably',
    first: [
      'My great-great-great-grandfather ran the gun club that fired this. Or he made the whole thing up. The family is split.',
      'I came to find proof. So far I have a brass button, a chicken feather, and a very smug museum keeper.',
      'It\'s good here, though. Quiet. The settlement\'s up to nine people, and we have a choir.',
      'I\'ll sign. He aimed at the Moon with a cannon. He\'d have loved a lift.',
    ],
    again: [
      'Found another button! That makes two. Two is nearly a jacket.',
      'Choir practice is on Thursdays. You have to sing over the radio, and Ardan holds the button down.',
    ],
  },
];
