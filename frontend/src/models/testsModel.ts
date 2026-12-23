import type { ListeningTest, ReadingTest, SpeakingTest, WritingPrompt } from './ielts.types';
import {
  EXTRA_GENERAL_READING_PART3,
  EXTRA_LISTENING_PARTS_FOR_TEST_1,
  EXTRA_LISTENING_TESTS,
  EXTRA_READING_TESTS,
  EXTRA_WRITING_PROMPTS,
} from './expandedTestsModel';

export const READING_TESTS: ReadingTest[] = [
  {
    id: 'academic-urban-microclimates',
    title: 'Academic Reading Practice Test 1: Urban Systems & Heritage',
    category: 'Academic',
    durationMinutes: 60,
    difficulty: 'Standard',
    description:
      'Three complete academic passages covering vertical urban greenery, community repair economics, and ancient acoustic engineering with TFNG, gap-fill, MCQ, and matching questions.',
    parts: [
      {
        partNumber: 1,
        title: 'Part 1',
        subtitle: 'Questions 1–6',
        passageTitle: 'Vertical Forests and the Microclimate of Dense Cities',
        paragraphs: [
          'As metropolitan populations expand, concrete and asphalt surfaces absorb solar radiation throughout the day and release it slowly after sunset, creating what climatologists term the urban heat island effect. Nighttime temperatures in dense city centers can remain up to four degrees Celsius warmer than surrounding rural pastureland, driving up summer electricity demand for indoor air conditioning.',
          'In response, architects in several mid-latitude cities have experimented with "vertical forests"—multi-story residential towers whose cantilevered balconies support hundreds of mature shrubs and medium-sized trees. Rather than functioning purely as visual ornament, these elevated plantings create shaded microclimates along glass facades, intercepting direct sunlight before it warms interior rooms.',
          'Field measurements collected over three consecutive summers in Milan and Singapore indicate that shaded apartment exteriors recorded peak surface temperatures up to twelve degrees lower than adjacent unshaded curtain walls. Furthermore, transpiration from leaf surfaces gently humidifies the immediate boundary layer, reducing sensible heat flux around upper balconies.',
          'Critics, however, caution that vertical forests carry substantial structural and maintenance costs. Reinforced concrete slabs must bear soil loads saturated by monsoon rain, and specialized arborists using abseiling rigs are required twice yearly to prune roots and inspect irrigation lines. Consequently, urban planners increasingly debate whether modest street-level tree canopies deliver greater cooling per dollar invested than high-rise botanical facades.',
        ],
        groups: [
          {
            id: 'p1-tfng',
            title: 'Questions 1–4',
            instructions:
              'Do the following statements agree with the information given in Passage 1? Choose TRUE, FALSE, or NOT GIVEN.',
            kind: 'tfng',
            items: [
              {
                id: 1,
                kind: 'tfng',
                prompt: 'Concrete surfaces release absorbed solar heat quickly as soon as the sun sets.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'FALSE',
                explanation:
                  'Paragraph 1 states that concrete and asphalt release solar radiation "slowly after sunset", not quickly.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 2,
                kind: 'tfng',
                prompt: 'Elevated greenery on vertical forest balconies helps block sunlight from heating rooms inside.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'TRUE',
                explanation:
                  'Paragraph 2 notes that elevated plantings intercept direct sunlight before it warms interior rooms.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 3,
                kind: 'tfng',
                prompt: 'Singapore invested more public funding in vertical forests than Milan during the three-year study.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'NOT GIVEN',
                explanation:
                  'Paragraph 3 mentions measurements collected in Milan and Singapore, without comparing public funding levels.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 4,
                kind: 'tfng',
                prompt: 'Vertical forest towers require specialized climbers to maintain trees and irrigation pipes.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'TRUE',
                explanation:
                  'Paragraph 4 mentions specialized arborists using abseiling rigs twice yearly to prune roots and inspect irrigation lines.',
                categoryTag: 'True / False / Not Given',
              },
            ],
          },
          {
            id: 'p1-gap',
            title: 'Questions 5–6',
            instructions: 'Complete the summary below. Choose ONE WORD ONLY from the passage for each answer.',
            kind: 'gap',
            items: [
              {
                id: 5,
                kind: 'gap',
                prompt:
                  'Leaf moisture cools nearby air through a natural process called __________, lowering heat around upper balconies.',
                answer: 'transpiration',
                explanation: 'Paragraph 3 states: "transpiration from leaf surfaces gently humidifies the immediate boundary layer".',
                categoryTag: 'Summary Completion',
              },
              {
                id: 6,
                kind: 'gap',
                prompt:
                  'Balcony slabs need reinforcement because rain-soaked __________ adds considerable structural weight.',
                answer: 'soil',
                explanation: 'Paragraph 4 states: "Reinforced concrete slabs must bear soil loads saturated by monsoon rain".',
                categoryTag: 'Summary Completion',
              },
            ],
          },
        ],
      },
      {
        partNumber: 2,
        title: 'Part 2',
        subtitle: 'Questions 7–11',
        passageTitle: 'The Quiet Economics of Neighborhood Repair Cafes',
        paragraphs: [
          'Every Saturday morning in a converted municipal hall in Utrecht, volunteer electricians, seamstresses, and bicycle mechanics set out soldering irons beside trays of donated mugs. Neighbors arrive carrying silent toasters, frayed coat zippers, and sluggish laptops. No fee is charged; visitors sit beside the fixer to learn why an appliance failed and how a five-cent thermal fuse can restore years of service.',
          'Since the first Repair Cafe opened in Amsterdam in 2009, over three thousand community chapters have emerged across forty countries. Researchers tracking repair logs found that roughly sixty-two percent of items brought to monthly sessions left in working order. Yet organizers stress that landfill diversion is only half the story: shared problem-solving counters the isolation often reported in urban apartment blocks.',
          'Manufacturing policy has begun to reflect this grassroots momentum. Several European jurisdictions now require household electronics brands to label products with a standardized repairability score and keep spare gaskets, hinges, and batteries available for at least seven years after a model leaves production. Still, software locks—where replacement parts refuse to calibrate without manufacturer authentication—remain a persistent hurdle for independent fixers.',
        ],
        groups: [
          {
            id: 'p2-mcq',
            title: 'Questions 7–9',
            instructions: 'Choose the correct letter, A, B, or C.',
            kind: 'mcq',
            items: [
              {
                id: 7,
                kind: 'mcq',
                prompt: 'What happens when visitors bring broken items to the Utrecht Repair Cafe?',
                options: [
                  'A) They drop off items and return the following week.',
                  'B) They watch and learn alongside the volunteer fixer.',
                  'C) They pay a small standard fee for spare parts.',
                ],
                answer: 'B',
                explanation: 'Paragraph 1 explains that no fee is charged and visitors sit beside the fixer to learn why it failed.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 8,
                kind: 'mcq',
                prompt: 'According to organizers, what additional benefit do Repair Cafes offer besides reducing waste?',
                options: [
                  'A) Training professional engineers for appliance factories.',
                  'B) Reducing social loneliness among city residents.',
                  'C) Lowering municipal electricity costs.',
                ],
                answer: 'B',
                explanation: 'Paragraph 2 notes that shared problem-solving "counters the isolation often reported in urban apartment blocks."',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 9,
                kind: 'mcq',
                prompt: 'Which obstacle still limits independent repair efforts despite new labeling laws?',
                options: [
                  'A) Digital pairing restrictions on replacement components.',
                  'B) A shortage of sewing volunteers.',
                  'C) Bans on soldering equipment in municipal halls.',
                ],
                answer: 'A',
                explanation: 'Paragraph 3 highlights "software locks—where replacement parts refuse to calibrate without manufacturer authentication."',
                categoryTag: 'Multiple Choice',
              },
            ],
          },
          {
            id: 'p2-gap',
            title: 'Questions 10–11',
            instructions: 'Complete the notes below. Write ONE WORD OR A NUMBER from the passage.',
            kind: 'gap',
            items: [
              {
                id: 10,
                kind: 'gap',
                prompt: 'Repair logs indicate around __________ percent of items are successfully fixed.',
                answer: ['62', 'sixty-two'],
                explanation: 'Paragraph 2 specifies "roughly sixty-two percent of items brought to monthly sessions left in working order."',
                categoryTag: 'Note Completion',
              },
              {
                id: 11,
                kind: 'gap',
                prompt: 'New rules require brands to supply spare parts for at least __________ years after production ends.',
                answer: ['7', 'seven'],
                explanation: 'Paragraph 3 specifies "at least seven years after a model leaves production."',
                categoryTag: 'Note Completion',
              },
            ],
          },
        ],
      },
      {
        partNumber: 3,
        title: 'Part 3',
        subtitle: 'Questions 12–15',
        passageTitle: 'Acoustic Engineering in Ancient Stone Amphitheaters',
        paragraphs: [
          'For centuries, travelers visiting the fourth-century BCE theater at Epidaurus marveled that an actor speaking at conversational volume on the circular stage could be heard clearly from the uppermost stone tier fifty-five meters away. Early guidebooks attributed this clarity to lucky hillside breezes or hidden bronze resonators beneath the seats.',
          'In 2007, acoustic physicists tested these romantic theories using directional microphones and ultrasonic pulses. Their recordings showed that wind had negligible influence and no resonators were required. Instead, the stepped limestone seating rows act as a precision acoustic filter—or "acoustic trap"—absorbing low-frequency ambient murmurs below 500 hertz while reflecting high-frequency consonant sounds directly toward listeners.',
          'Because background wind rustle and crowd chatter sit primarily in lower frequency bands, dampening those frequencies sharpens speech intelligibility without amplifying volume mechanically. Modern stadium designers have struggled to replicate this effect because cushioned plastic seats absorb the higher voice frequencies that bare limestone bounces cleanly upward.',
        ],
        groups: [
          {
            id: 'p3-match',
            title: 'Questions 12–15',
            instructions: 'Choose the correct option for each question based on Passage 3.',
            kind: 'matching',
            items: [
              {
                id: 12,
                kind: 'matching',
                prompt: 'Which explanation did 2007 acoustic measurements rule out as the main cause of Epidaurus clarity?',
                options: [
                  'A) Stepped limestone seat geometry',
                  'B) Hilltop breezes and hidden bronze chambers',
                  'C) Reflection of high-frequency consonants',
                ],
                answer: 'B',
                explanation: 'Paragraph 2 states wind had negligible influence and no resonators were required.',
                categoryTag: 'Matching Features',
              },
              {
                id: 13,
                kind: 'matching',
                prompt: 'What frequencies are absorbed by the limestone seating rows?',
                options: [
                  'A) Frequencies under 500 Hz',
                  'B) High-frequency vocal consonants',
                  'C) Ultrasonic test pulses only',
                ],
                answer: 'A',
                explanation: 'Paragraph 2 notes the stepped rows absorb "low-frequency ambient murmurs below 500 hertz".',
                categoryTag: 'Matching Features',
              },
              {
                id: 14,
                kind: 'tfng',
                prompt: 'Cushioned modern stadium seats reflect high-frequency speech sounds better than bare limestone.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'FALSE',
                explanation: 'Paragraph 3 states cushioned plastic seats absorb higher voice frequencies rather than bouncing them cleanly.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 15,
                kind: 'gap',
                prompt: 'The top stone tier at Epidaurus lies __________ meters from the circular stage.',
                answer: ['55', 'fifty-five'],
                explanation: 'Paragraph 1 states "fifty-five meters away."',
                categoryTag: 'Note Completion',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'general-workplace-ergonomics',
    title: 'General Training Reading Test: Community & Workplace Guides',
    category: 'General Training',
    durationMinutes: 60,
    difficulty: 'Standard',
    description:
      'Complete 3-section General Training reading test featuring a community tool-lending handbook, workplace hybrid-schedule guide, and Right-to-Repair policy passage.',
    parts: [
      {
        partNumber: 1,
        title: 'Section 1',
        subtitle: 'Questions 1–5',
        passageTitle: 'Harborview Community Tool Library — Member Handbook',
        paragraphs: [
          'Harborview residents aged 18 or older may borrow up to four hand or power tools per week with an active annual pass ($35 standard, $15 concession). New members attend a brief 15-minute safety orientation before checking out motorized saws, pressure washers, or ladders.',
          'Standard loans run for seven days and may be renewed once online if no other member has placed a hold. Late returns incur a $2 daily fee per item so equipment stays available for weekend home projects. Broken or dull blades should never be repaired at home; simply tag the item at the return desk so workshop volunteers can service it safely.',
        ],
        groups: [
          {
            id: 'gt-p1',
            title: 'Questions 1–5',
            instructions: 'Answer True / False / Not Given or write ONE WORD OR A NUMBER.',
            kind: 'tfng',
            items: [
              {
                id: 1,
                kind: 'tfng',
                prompt: 'Members may borrow motorized tools immediately after paying online without orientation.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'FALSE',
                explanation: 'New members must attend a 15-minute safety orientation before checking out motorized tools.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 2,
                kind: 'tfng',
                prompt: 'Tools can always be renewed online regardless of waiting lists.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'FALSE',
                explanation: 'Loans may be renewed once online "if no other member has placed a hold."',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 3,
                kind: 'gap',
                prompt: 'A single standard loan period lasts for __________ days.',
                answer: ['7', 'seven'],
                explanation: 'Paragraph 2 states: "Standard loans run for seven days".',
                categoryTag: 'Note Completion',
              },
              {
                id: 4,
                kind: 'gap',
                prompt: 'Returning an overdue item costs __________ dollars per day.',
                answer: ['2', 'two'],
                explanation: 'Paragraph 2 states: "Late returns incur a $2 daily fee per item".',
                categoryTag: 'Note Completion',
              },
              {
                id: 5,
                kind: 'gap',
                prompt: 'Faulty items should be marked with a __________ at the return desk rather than fixed at home.',
                answer: 'tag',
                explanation: 'Paragraph 2 says: "simply tag the item at the return desk".',
                categoryTag: 'Note Completion',
              },
            ],
          },
        ],
      },
      {
        partNumber: 2,
        title: 'Section 2',
        subtitle: 'Questions 6–9',
        passageTitle: 'Designing Focus Blocks in Hybrid Engineering Teams',
        paragraphs: [
          'A two-year study of forty software and design teams found that unstructured remote calendars often fragmented deep concentration into twenty-minute gaps between status calls. Teams that shifted internal check-ins to Tuesday and Thursday mornings while reserving Mondays and Wednesdays for quiet individual execution saw a twenty-eight percent drop in self-reported burnout.',
          'Crucially, async written briefs replaced half of recurring meetings. Instead of walking teammates through slides live, project leads posted a concise two-page note twenty-four hours prior, allowing colleagues to leave targeted questions before any decision call began.',
        ],
        groups: [
          {
            id: 'gt-p2',
            title: 'Questions 6–9',
            instructions: 'Choose the best option or complete the blank.',
            kind: 'mcq',
            items: [
              {
                id: 6,
                kind: 'mcq',
                prompt: 'What problem did unstructured remote calendars create?',
                options: [
                  'A) Employees missed client deadlines every Monday.',
                  'B) Frequent calls broke workdays into short intervals.',
                  'C) Written documents became too long to read.',
                ],
                answer: 'B',
                explanation: 'Paragraph 1 explains calendars fragmented concentration into twenty-minute gaps between status calls.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 7,
                kind: 'mcq',
                prompt: 'How did leads cut recurring meetings in half?',
                options: [
                  'A) By circulating brief written updates a day ahead.',
                  'B) By prohibiting video calls on Fridays.',
                  'C) By assigning external consultants to take notes.',
                ],
                answer: 'A',
                explanation: 'Paragraph 2 states leads posted a concise two-page note 24 hours prior.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 8,
                kind: 'gap',
                prompt: 'Reserving quiet focus days reduced employee __________ by 28 percent.',
                answer: 'burnout',
                explanation: 'Paragraph 1 mentions "a twenty-eight percent drop in self-reported burnout."',
                categoryTag: 'Note Completion',
              },
              {
                id: 9,
                kind: 'tfng',
                prompt: 'All 40 teams studied came from North American technology firms.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'NOT GIVEN',
                explanation: 'The passage does not mention geographic location of the teams.',
                categoryTag: 'True / False / Not Given',
              },
            ],
          },
        ],
      },
      EXTRA_GENERAL_READING_PART3,
    ],
  },
  ...EXTRA_READING_TESTS,
  {
    id: 'reading-level-check',
    title: '10-Minute IELTS Reading Level Diagnostic',
    category: 'Diagnostic',
    durationMinutes: 10,
    difficulty: 'Quick Check',
    description:
      'Fast 6-question reading check to estimate your current IELTS Reading Band and CEFR proficiency.',
    parts: [
      {
        partNumber: 1,
        title: 'Diagnostic Passage',
        subtitle: 'Questions 1–6',
        passageTitle: 'Solar-Driven Desalination and Brine Recovery',
        paragraphs: [
          'Coastal arid regions increasingly rely on reverse-osmosis desalination plants to supply municipal drinking water. Yet conventional facilities consume large quantities of grid electricity and discharge concentrated brine back into shallow coastal waters, where dense salt plumes can deplete dissolved oxygen near seafloors.',
          'Recent pilot installations pair floating solar thermal collectors with multi-stage membrane distillation. Because these units operate at atmospheric pressure rather than extreme pump pressures, modular frames can be assembled from corrosion-resistant polymers and deployed directly on coastal evaporation ponds. Moreover, researchers recover magnesium and lithium salts from the remaining mineral concentrate, offsetting plant operating expenses.',
        ],
        groups: [
          {
            id: 'diag-r1',
            title: 'Questions 1–6',
            instructions: 'Answer all 6 questions carefully.',
            kind: 'tfng',
            items: [
              {
                id: 1,
                kind: 'tfng',
                prompt: 'Traditional desalination plants can lower oxygen levels near coastal seabeds.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'TRUE',
                explanation: 'Paragraph 1 states dense salt plumes can deplete dissolved oxygen near seafloors.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 2,
                kind: 'tfng',
                prompt: 'Solar membrane distillation units require higher pump pressures than conventional reverse osmosis.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'FALSE',
                explanation: 'Paragraph 2 states they "operate at atmospheric pressure rather than extreme pump pressures."',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 3,
                kind: 'tfng',
                prompt: 'Floating solar units cost less to insure against storms than inland facilities.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'NOT GIVEN',
                explanation: 'Insurance costs are not discussed anywhere in the passage.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 4,
                kind: 'mcq',
                prompt: 'Why are the modular frames built from specialized polymers?',
                options: [
                  'A) To resist saltwater corrosion',
                  'B) To absorb underwater sound waves',
                  'C) To double electricity output',
                ],
                answer: 'A',
                explanation: 'Paragraph 2 specifies "corrosion-resistant polymers".',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 5,
                kind: 'gap',
                prompt: 'Operators extract valuable minerals including magnesium and __________ from leftover brine.',
                answer: 'lithium',
                explanation: 'Paragraph 2 mentions "magnesium and lithium salts".',
                categoryTag: 'Note Completion',
              },
              {
                id: 6,
                kind: 'gap',
                prompt: 'Conventional reverse-osmosis plants rely heavily on __________ electricity.',
                answer: 'grid',
                explanation: 'Paragraph 1 mentions "large quantities of grid electricity".',
                categoryTag: 'Note Completion',
              },
            ],
          },
        ],
      },
    ],
  },
];

export const LISTENING_TESTS: ListeningTest[] = [
  {
    id: 'listening-campus-library',
    title: 'IELTS Listening Practice Test 1: Media Hub, Tidal Energy & Wetland Filtration',
    category: 'Academic & General',
    durationMinutes: 30,
    description:
      'Full 4-part IELTS Listening mock covering Part 1 campus registration dialogue, Part 2 marine turbine talk, Part 3 research supervision, and Part 4 micro-forests lecture.',
    parts: [
      {
        partNumber: 1,
        title: 'Part 1: Campus Media Hub Registration',
        context: 'A student speaks with a university media coordinator about booking an editing suite.',
        transcript: [
          { speaker: 'Coordinator', text: 'Good morning, Northgate University Media Hub. How can I help you today?' },
          { speaker: 'Student', text: 'Hi! I would like to register for access to the podcast and audio editing booths.' },
          { speaker: 'Coordinator', text: 'Certainly. May I take your surname first? Is that spelled M-A-R-T-E-N-S?' },
          { speaker: 'Student', text: 'Almost—it is M-A-R-T-I-N-S, with an I rather than an E. First name Clara.' },
          { speaker: 'Coordinator', text: 'Got it, Clara Martins. Which department are you studying in?' },
          { speaker: 'Student', text: 'Environmental Journalism. I am working on a documentary about coastal wetlands.' },
          { speaker: 'Coordinator', text: 'Wonderful. Standard student bookings are free for up to three hours per week, though peak slots after two p.m. need confirmation twenty-four hours in advance.' },
          { speaker: 'Student', text: 'Understood. Do I need to bring my own headphones or microphone?' },
          { speaker: 'Coordinator', text: 'Microphones are already mounted in every booth, so just bring your student ID card and a pair of wired headphones with a standard jack.' },
          { speaker: 'Student', text: 'Great, and what room number is the training workshop on Thursday?' },
          { speaker: 'Coordinator', text: 'That runs in Studio 4B on the second floor, starting promptly at eleven fifteen.' },
        ],
        groups: [
          {
            id: 'l-p1',
            title: 'Questions 1–5',
            instructions: 'Complete the registration form below. Write ONE WORD AND/OR A NUMBER for each answer.',
            kind: 'gap',
            items: [
              {
                id: 1,
                kind: 'gap',
                prompt: 'Applicant surname: Clara __________',
                answer: 'Martins',
                explanation: 'Clara corrects the spelling to M-A-R-T-I-N-S.',
                categoryTag: 'Form Completion',
              },
              {
                id: 2,
                kind: 'gap',
                prompt: 'Department: Environmental __________',
                answer: 'Journalism',
                explanation: 'Clara states she studies Environmental Journalism.',
                categoryTag: 'Form Completion',
              },
              {
                id: 3,
                kind: 'gap',
                prompt: 'Free weekly allowance: up to __________ hours',
                answer: ['3', 'three'],
                explanation: 'The coordinator says bookings are free for up to three hours per week.',
                categoryTag: 'Form Completion',
              },
              {
                id: 4,
                kind: 'gap',
                prompt: 'Required personal equipment: wired __________',
                answer: 'headphones',
                explanation: 'Students must bring wired headphones and an ID card.',
                categoryTag: 'Form Completion',
              },
              {
                id: 5,
                kind: 'gap',
                prompt: 'Thursday orientation room: Studio __________',
                answer: '4B',
                explanation: 'The workshop runs in Studio 4B on the second floor.',
                categoryTag: 'Form Completion',
              },
            ],
          },
        ],
      },
      {
        partNumber: 2,
        title: 'Part 2: Marine Tidal Turbine Lecture',
        context: 'An engineering lecturer explains how underwater tidal kites differ from fixed seafloor turbines.',
        transcript: [
          { speaker: 'Lecturer', text: 'Welcome back to marine renewables. Last Tuesday we reviewed offshore wind foundations, and today we turn to tidal stream turbines.' },
          { speaker: 'Lecturer', text: 'Unlike solar panels or wind gusts, tidal currents are driven by lunar gravity, meaning engineers can predict power output decades in advance to the minute.' },
          { speaker: 'Lecturer', text: 'However, installing rigid concrete pedestals on deep rocky seabeds is expensive. To reach slower tidal currents around one point five meters per second, newer firms tether winged underwater "kites" to the ocean floor.' },
          { speaker: 'Lecturer', text: 'By flying in a figure-eight path across the current, the wing moves through water several times faster than the stream itself, boosting power generation while keeping turbine weight low.' },
          { speaker: 'Lecturer', text: 'Before deployment, marine biologists attach acoustic sensors to confirm fish and seals steer smoothly clear of the swept path.' },
        ],
        groups: [
          {
            id: 'l-p2',
            title: 'Questions 6–9',
            instructions: 'Choose the correct letter, A, B, or C, or complete the blank.',
            kind: 'mcq',
            items: [
              {
                id: 6,
                kind: 'mcq',
                prompt: 'What key advantage of tidal energy does the lecturer highlight first?',
                options: [
                  'A) It costs less than onshore solar panels.',
                  'B) Output can be predicted far into the future.',
                  'C) It works even without underwater cables.',
                ],
                answer: 'B',
                explanation: 'Tidal currents are driven by lunar gravity, allowing predictions decades in advance.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 7,
                kind: 'mcq',
                prompt: 'Why do tethered underwater kites fly in a figure-eight pattern?',
                options: [
                  'A) To increase speed through the water and generate more power',
                  'B) To avoid tangling shipping anchors near harbors',
                  'C) To collect seabed sediment samples automatically',
                ],
                answer: 'A',
                explanation: 'Flying in a figure-eight moves the wing faster than the current itself, boosting power.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 8,
                kind: 'gap',
                prompt: 'Underwater kites can operate in slower currents around __________ meters per second.',
                answer: '1.5',
                explanation: 'The lecturer mentions "one point five meters per second".',
                categoryTag: 'Note Completion',
              },
              {
                id: 9,
                kind: 'gap',
                prompt: 'Marine biologists monitor wildlife movement using __________ sensors.',
                answer: 'acoustic',
                explanation: 'Biologists attach "acoustic sensors" before deployment.',
                categoryTag: 'Note Completion',
              },
            ],
          },
        ],
      },
      ...EXTRA_LISTENING_PARTS_FOR_TEST_1,
    ],
  },
  ...EXTRA_LISTENING_TESTS,
  {
    id: 'listening-level-check',
    title: '10-Minute IELTS Listening Level Diagnostic',
    category: 'Diagnostic',
    durationMinutes: 10,
    description: 'Short 5-question audio comprehension check with instant band estimation.',
    parts: [
      {
        partNumber: 1,
        title: 'Diagnostic Clip: City Cycling Scheme',
        context: 'A civic transport officer introduces upgrades to a city bike-share network.',
        transcript: [
          { speaker: 'Officer', text: 'Starting next Monday, CivicRide will expand from forty-five to seventy docking stations across the downtown ring.' },
          { speaker: 'Officer', text: 'Thirty percent of the new fleet consists of pedal-assist electric bicycles designed for commuters climbing the river hills.' },
          { speaker: 'Officer', text: 'Single trips remain free for the first thirty minutes, and monthly pass holders receive priority parking near central rail platforms.' },
        ],
        groups: [
          {
            id: 'l-diag',
            title: 'Questions 1–5',
            instructions: 'Complete the notes with ONE WORD OR A NUMBER.',
            kind: 'gap',
            items: [
              {
                id: 1,
                kind: 'gap',
                prompt: 'Total docking stations after Monday expansion: __________',
                answer: ['70', 'seventy'],
                explanation: 'Expanding from 45 to 70 stations.',
                categoryTag: 'Note Completion',
              },
              {
                id: 2,
                kind: 'gap',
                prompt: 'Percentage of electric pedal-assist bikes in new fleet: __________%',
                answer: ['30', 'thirty'],
                explanation: 'Thirty percent of the new fleet is electric.',
                categoryTag: 'Note Completion',
              },
              {
                id: 3,
                kind: 'gap',
                prompt: 'Free ride duration per single trip: __________ minutes',
                answer: ['30', 'thirty'],
                explanation: 'First thirty minutes remain free.',
                categoryTag: 'Note Completion',
              },
              {
                id: 4,
                kind: 'gap',
                prompt: 'Electric bikes specifically help riders climbing river __________',
                answer: 'hills',
                explanation: 'Designed for commuters climbing the river hills.',
                categoryTag: 'Note Completion',
              },
              {
                id: 5,
                kind: 'gap',
                prompt: 'Monthly pass members get priority spots near central __________ platforms.',
                answer: 'rail',
                explanation: 'Priority parking near central rail platforms.',
                categoryTag: 'Note Completion',
              },
            ],
          },
        ],
      },
    ],
  },
];

export const WRITING_PROMPTS: WritingPrompt[] = [
  {
    id: 'writing-academic-task1',
    title: 'Academic Writing Task 1: Commuter Transport Shift (2010 vs 2025)',
    taskType: 'Academic Task 1',
    durationMinutes: 20,
    minWords: 150,
    prompt:
      'The chart below shows the percentage of city residents using four primary modes of transport to commute to work in 2010 and 2025. Summarize the information by selecting and reporting the main features, and make comparisons where relevant.',
    chartTitle: 'Primary Commute Mode Share (% of City Workforce)',
    chartSeriesLabels: ['2010 (%)', '2025 (%)'],
    chartData: [
      { label: 'Private Car', seriesA: 54, seriesB: 32 },
      { label: 'Metro / Rail', seriesA: 22, seriesB: 38 },
      { label: 'Cycling / E-Bike', seriesA: 8, seriesB: 19 },
      { label: 'Walking', seriesA: 16, seriesB: 11 },
    ],
    modelAnswer:
      'The grouped bar chart compares the proportion of urban commuters choosing four transport modes in 2010 and 2025.\n\nOverall, reliance on private automobiles declined sharply over the fifteen-year period, whereas metro rail and cycling experienced substantial growth. In 2010, private cars dominated commuting, accounting for over half of all journeys (54%), more than double the share of rail users at 22%.\n\nBy 2025, however, metro and rail had overtaken driving to become the most common choice at 38%, while private car usage dropped by 22 percentage points to 32%. Cycling and e-bikes recorded the steepest relative rise, more than doubling from 8% to 19%.\n\nIn contrast, walking fell modestly from 16% in 2010 to 11% in 2025, likely reflecting wider adoption of public transit and micromobility for mid-distance trips.',
    keyTakeaways: [
      'Include a clear Overview paragraph highlighting the biggest overall trend without listing every number.',
      'Group comparisons logically (risers vs fallers) and cite exact percentage changes.',
      'Use varied trend vocabulary: declined sharply, overtook, more than doubled, fell modestly.',
    ],
  },
  {
    id: 'writing-task2-ai',
    title: 'IELTS Writing Task 2: Workplace Automation & Education',
    taskType: 'Task 2 Essay',
    durationMinutes: 40,
    minWords: 250,
    prompt:
      'As digital automation reshapes traditional industries, some argue that universities should focus primarily on technical skills rather than broad humanities subjects. To what extent do you agree or disagree?',
    modelAnswer:
      'Rapid advances in automation have prompted debate over whether higher education should prioritize specialized technical training over humanities disciplines. While technical fluency is undeniably valuable for employability, I largely disagree with narrowing university curricula exclusively toward vocational skills.\n\nAdmittedly, graduates entering an automated economy benefit from quantitative literacy, software proficiency, and data interpretation. Employers frequently report shortages in engineering and cybersecurity roles, and universities that neglect practical digital competence risk leaving students unprepared for contemporary workplaces. Consequently, integrating core computational skills across degree programs is both pragmatic and necessary.\n\nNevertheless, sidelining the humanities would undermine the very qualities that distinguish human judgment from algorithmic output. Fields such as ethics, history, and literature cultivate critical reasoning, persuasive communication, and cultural empathy—capacities essential when evaluating the societal consequences of new technologies. Furthermore, specific technical tools evolve rapidly, whereas analytical habits endure across multiple career transitions.\n\nIn conclusion, although technical training deserves stronger integration into modern education, abandoning the humanities would be shortsighted. A balanced curriculum combining technical agility with broad critical inquiry best equips graduates for long-term adaptability.',
    keyTakeaways: [
      'State a clear thesis in the introduction ("largely disagree") and maintain it consistently.',
      'Use 4 structured paragraphs: Intro -> Concession/Body 1 -> Main Argument/Body 2 -> Conclusion.',
      'Connect sentences smoothly with cohesive markers ("Admittedly", "Nevertheless", "Consequently").',
    ],
  },
  {
    id: 'writing-general-letter',
    title: 'General Training Task 1: Requesting Flexible Work-Study Schedule',
    taskType: 'General Task 1',
    durationMinutes: 20,
    minWords: 150,
    prompt:
      'You are currently taking an evening English certification course while working full-time. Write a letter to your course coordinator requesting to switch to a weekend tutorial group. Explain why you need the change, how you will keep up with missed work, and ask about the transfer procedure.',
    modelAnswer:
      'Dear Dr. Patel,\n\nI am writing to request a transfer from the Tuesday evening IELTS preparation seminar to the Saturday morning tutorial group, beginning next week.\n\nRecently, my employer assigned me to an international client team whose weekly review calls occur every Tuesday from 6:00 p.m. to 7:30 p.m., creating a direct conflict with our scheduled class time. Moving to the weekend session will allow me to attend consistently without missing live speaking practice.\n\nTo ensure a smooth transition, I have already reviewed the syllabus for next week and completed the assigned reading exercises ahead of schedule. I will also submit my Task 2 essay draft via the online portal before Friday afternoon.\n\nCould you please confirm whether space is available in the Saturday group and let me know if any registration form is required? Thank you very much for your assistance.\n\nYours sincerely,\nJordan Lee',
    keyTakeaways: [
      'Match semi-formal/formal register consistently ("Dear Dr. Patel", "Yours sincerely").',
      'Cover all three bullet points clearly in separate short paragraphs.',
    ],
  },
  ...EXTRA_WRITING_PROMPTS,
];

export const SPEAKING_TESTS: SpeakingTest[] = [
  {
    id: 'speaking-urban-life',
    title: 'IELTS Speaking Full Mock 1: Neighborhood & Public Spaces',
    topic: 'Urban Life & Community',
    part1Questions: [
      'Do you live in a quiet neighborhood or a busy part of town?',
      'What do you enjoy most about the area where you currently live?',
      'Are there many parks or green spaces near your home?',
      'Would you prefer to live in the city center or the countryside in the future?',
    ],
    part2CueCard: {
      topic: 'Describe a quiet public place you enjoy visiting.',
      bullets: [
        'Where this place is located',
        'How often you go there and what you usually do',
        'What makes its atmosphere special',
        'And explain why you would recommend it to others',
      ],
    },
    part3Questions: [
      'Why do you think quiet public spaces like libraries and botanical gardens remain important in modern cities?',
      'How can city planners balance commercial development with preserving green areas?',
      'Do young people and older residents use public parks in different ways?',
    ],
    modelPart2Answer:
      'One peaceful public place I visit almost every weekend is the riverside botanical conservatory on the eastern edge of my city. It sits just a ten-minute walk from a busy tram stop, yet the moment you step through the glass atrium, traffic noise fades behind dense ferns and indoor waterfalls. I usually go there on Sunday mornings with a notebook to review vocabulary or read quietly beside the koi pond. What makes it truly special is the blend of natural light and thoughtful architecture—curved timber benches face the sunlit canopy rather than crowded walkways. I always recommend it to friends preparing for exams because spending an hour there genuinely lowers stress and restores concentration.',
    band9Phrases: [
      'the moment you step through...',
      'genuinely lowers stress and restores concentration',
      'thoughtful blend of natural light and architecture',
      'on the eastern edge of...',
    ],
  },
  {
    id: 'speaking-technology-habits',
    title: 'IELTS Speaking Full Mock 2: Digital Learning & Daily Habits',
    topic: 'Technology & Skills',
    part1Questions: [
      'Which mobile or desktop apps do you rely on most during the day?',
      'Do you prefer learning a new skill from videos or from written guides?',
      'Have your reading habits changed since smartphones became widespread?',
    ],
    part2CueCard: {
      topic: 'Describe a practical skill you learned using an online resource.',
      bullets: [
        'What the skill was and why you decided to learn it',
        'Which tools or resources helped you practice',
        'What challenge you faced while learning',
        'And explain how this skill helps you today',
      ],
    },
    part3Questions: [
      'What are the limitations of learning practical skills entirely through online platforms?',
      'Should schools teach students how to evaluate the reliability of online information?',
      'How might interactive AI tutors change language learning over the next decade?',
    ],
    modelPart2Answer:
      'A practical skill I picked up largely online was touch-typing accurately at speed, which I decided to learn two years ago before taking computer-delivered exams. Initially I looked down at the keyboard constantly, so I followed free interactive drills for fifteen minutes every evening and switched my practice essays to timed sessions without backspace shortcuts. The toughest hurdle was slowing down during the first two weeks while retraining muscle memory, which temporarily dropped my speed. However, once the finger positions clicked, my typing fluency doubled—and today it saves me precious minutes during timed writing tasks.',
    band9Phrases: [
      'picked up largely online',
      'the toughest hurdle was...',
      'retraining muscle memory',
      'saves me precious minutes during timed tasks',
    ],
  },
];
