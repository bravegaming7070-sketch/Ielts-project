import type { ListeningPart, ListeningTest, ReadingPart, ReadingTest, WritingPrompt } from './ielts.types';

export const EXTRA_READING_TESTS: ReadingTest[] = [
  {
    id: 'academic-glacial-archives',
    title: 'Academic Reading Practice Test 2: Climate Cores, Bioluminescence & Default Choices',
    category: 'Academic',
    durationMinutes: 60,
    difficulty: 'Challenging',
    description:
      'Three complete Academic passages mirroring official IELTS Part 1–3 escalation: paleoclimate ice cores, deep-sea bioluminescent signaling, and choice architecture research.',
    parts: [
      {
        partNumber: 1,
        title: 'Part 1',
        subtitle: 'Questions 1–5',
        passageTitle: 'Reading Atmospheric History from High-Altitude Ice Cores',
        paragraphs: [
          'High atop polar ice caps and alpine glaciers outside the tropics, annual snowfall compresses gradually under succeeding winter layers without ever melting completely. Over decades, shallow snow crystals sinter into granular firn before sealing off microscopic bubbles of ancient air roughly seventy meters beneath the surface.',
          'When glaciologists extract cylindrical cores up to three kilometers long, each horizon acts as an archive of both temperature and trace atmospheric composition. Heavy isotopes of oxygen—specifically oxygen-18—condense more readily during warmer eras than lighter oxygen-16 atoms, allowing isotope ratios in meltwater to trace regional temperature shifts back eight hundred thousand years.',
          'Extracting uncontaminated air requires drilling inside cold clean rooms with ethanol-free mechanical bits, because organic drilling fluids can skew methane readings by several parts per billion. Once sealed in stainless chambers, core sections are shipped below minus twenty degrees Celsius to archival freezers in Denver and Bremerhaven.',
        ],
        groups: [
          {
            id: 'r2-p1-tfng',
            title: 'Questions 1–3',
            instructions: 'Choose TRUE, FALSE, or NOT GIVEN based on Passage 1.',
            kind: 'tfng',
            items: [
              {
                id: 1,
                kind: 'tfng',
                prompt: 'Air pockets become permanently isolated from the open atmosphere right at the top snow layer.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'FALSE',
                explanation: 'Paragraph 1 states air bubbles seal off roughly seventy meters beneath the surface after snow becomes firn.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 2,
                kind: 'tfng',
                prompt: 'Warmer paleoclimate conditions correspond to higher condensation rates of heavier oxygen-18.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'TRUE',
                explanation: 'Paragraph 2 confirms heavy oxygen-18 condenses more readily during warmer eras.',
                categoryTag: 'True / False / Not Given',
              },
              {
                id: 3,
                kind: 'tfng',
                prompt: 'Archival freezers in Bremerhaven hold more Antarctic cores than the Denver facility.',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'],
                answer: 'NOT GIVEN',
                explanation: 'Both cities are named in Paragraph 3, without comparing storage volumes.',
                categoryTag: 'True / False / Not Given',
              },
            ],
          },
          {
            id: 'r2-p1-gap',
            title: 'Questions 4–5',
            instructions: 'Complete the summary using ONE WORD ONLY from Passage 1.',
            kind: 'gap',
            items: [
              {
                id: 4,
                kind: 'gap',
                prompt: 'Granular intermediate snow that forms before trapping ancient air bubbles is known as __________.',
                answer: 'firn',
                explanation: 'Paragraph 1 specifies "sinter into granular firn before sealing off microscopic bubbles".',
                categoryTag: 'Summary Completion',
              },
              {
                id: 5,
                kind: 'gap',
                prompt: 'Teams avoid organic drilling fluids so they do not distort ancient __________ concentrations.',
                answer: 'methane',
                explanation: 'Paragraph 3 notes organic drilling fluids can skew methane readings.',
                categoryTag: 'Summary Completion',
              },
            ],
          },
        ],
      },
      {
        partNumber: 2,
        title: 'Part 2',
        subtitle: 'Questions 6–10',
        passageTitle: 'Bioluminescence Beyond Attraction in the Mesopelagic Zone',
        paragraphs: [
          'Two hundred to one thousand meters below ocean waves—the twilight mesopelagic zone—sunlight attenuates to near zero, yet more than seventy percent of resident fish, squid, and siphonophores produce biological light. Early marine textbooks framed bioluminescence chiefly as a lure for ambush predators, exemplified by the anglerfish.',
          'Remotely operated vehicle surveys using low-light optical cameras have since overturned that narrow view. Many hatchetfish and lanternfish arrange downward-facing photophores along their bellies that continuously calibrate brightness and color wavelength to match residual downwelling daylight, erasing their dark silhouette when viewed from hungry hunters below—a defense termed counter-illumination.',
          'Still other midwater shrimp discharge sticky clouds of luminous mucus when startled, temporarily blinding attackers while illuminating the predator itself to larger sweepers above, much like a burglar alarm. Rather than one simple trick, biochemical light acts simultaneously as camouflage, distress flare, and species recognition badge.',
        ],
        groups: [
          {
            id: 'r2-p2-mcq',
            title: 'Questions 6–8',
            instructions: 'Choose the correct letter, A, B, or C.',
            kind: 'mcq',
            items: [
              {
                id: 6,
                kind: 'mcq',
                prompt: 'What misconception in older textbooks did submersible cameras revise?',
                options: [
                  'A) That deep-sea light is produced mostly below one thousand meters',
                  'B) That biological light serves primarily as hunting bait',
                  'C) That squid lack belly photophores entirely',
                ],
                answer: 'B',
                explanation: 'Paragraphs 1–2 contrast the older predation-lure framing with camouflage and alarm defenses.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 7,
                kind: 'mcq',
                prompt: 'How does counter-illumination protect hatchetfish?',
                options: [
                  'A) It emits blinding ultraviolet beams upward',
                  'B) It masks their shadow against faint overhead light',
                  'C) It mimics the glow of larger whales',
                ],
                answer: 'B',
                explanation: 'Paragraph 2 explains belly photophores match residual daylight to erase the fish’s silhouette from below.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 8,
                kind: 'mcq',
                prompt: 'Why is the shrimp luminous cloud compared to a burglar alarm?',
                options: [
                  'A) It alerts even larger predators to target the attacker',
                  'B) It summons nearby shrimp to flock together',
                  'C) It emits loud acoustic pops alongside light',
                ],
                answer: 'A',
                explanation: 'Paragraph 3 states the mucus illuminates the predator itself to larger sweepers above.',
                categoryTag: 'Multiple Choice',
              },
            ],
          },
          {
            id: 'r2-p2-gap',
            title: 'Questions 9–10',
            instructions: 'Complete the notes using ONE WORD ONLY from Passage 2.',
            kind: 'gap',
            items: [
              {
                id: 9,
                kind: 'gap',
                prompt: 'Over 70% of animals living in the twilight __________ zone emit biological light.',
                answer: 'mesopelagic',
                explanation: 'Paragraph 1 names "the twilight mesopelagic zone".',
                categoryTag: 'Note Completion',
              },
              {
                id: 10,
                kind: 'gap',
                prompt: 'Bioluminescence can also function as a species recognition __________ in dark waters.',
                answer: 'badge',
                explanation: 'Paragraph 3 ends with "and species recognition badge."',
                categoryTag: 'Note Completion',
              },
            ],
          },
        ],
      },
      {
        partNumber: 3,
        title: 'Part 3',
        subtitle: 'Questions 11–14',
        passageTitle: 'Why Default Options Shape Complex Public Decisions',
        paragraphs: [
          'Classical economic theory predicts that a rational person evaluates costs and benefits identically regardless of which box on a form is pre-checked. Empirical studies across organ-donation registries, workplace pension enrollment, and municipal green-electricity tariffs repeatedly contradict this assumption: shifting an option from opt-in to automatic opt-out routinely doubles participation.',
          'Behavioral economist Dr. Hannah Okeke identifies three overlapping mechanisms. First, making an active switch demands cognitive effort under uncertainty—when unfamiliar with pension funds, leaving the pre-selected tier feels safer. Second, people implicitly interpret defaults as institutional endorsements recommended by experts. Third, loss aversion magnifies the discomfort of surrendering a pre-assigned benefit.',
          'Yet policy ethicists warn that poorly calibrated defaults carry equity hazards. If an employer sets an aggressive automatic payroll deduction without easy fee-free cancellation, liquidity-constrained workers may incur overdraft penalties before noticing their pay stubs. Transparent defaults succeed best when paired with plain-language notices and one-click adjustment.',
        ],
        groups: [
          {
            id: 'r2-p3-ynng',
            title: 'Questions 11–14',
            instructions: 'Do the following statements agree with the claims of the writer in Passage 3? Choose YES, NO, or NOT GIVEN.',
            kind: 'tfng',
            items: [
              {
                id: 11,
                kind: 'tfng',
                prompt: 'Real-world enrollment statistics support classical assumptions that pre-checked boxes rarely affect decisions.',
                options: ['YES', 'NO', 'NOT GIVEN'],
                answer: 'NO',
                explanation: 'Paragraph 1 notes empirical studies repeatedly contradict classical theory, routinely doubling participation.',
                categoryTag: 'Yes / No / Not Given',
              },
              {
                id: 12,
                kind: 'tfng',
                prompt: 'Citizens often view pre-selected government defaults as expert-recommended choices.',
                options: ['YES', 'NO', 'NOT GIVEN'],
                answer: 'YES',
                explanation: 'Paragraph 2 calls this "institutional endorsements recommended by experts."',
                categoryTag: 'Yes / No / Not Given',
              },
              {
                id: 13,
                kind: 'tfng',
                prompt: 'Automatic payroll deductions always reduce bank overdraft complaints among hourly workers.',
                options: ['YES', 'NO', 'NOT GIVEN'],
                answer: 'NO',
                explanation: 'Paragraph 3 warns aggressive automatic deductions can actually cause overdraft penalties for liquidity-constrained workers.',
                categoryTag: 'Yes / No / Not Given',
              },
              {
                id: 14,
                kind: 'mcq',
                prompt: 'According to ethicists, what safeguard should accompany automatic defaults?',
                options: [
                  'A) Clear notices and effortless opt-out adjustments',
                  'B) Mandatory waiting periods before changing funds',
                  'C) Hidden fine print to maintain participation',
                ],
                answer: 'A',
                explanation: 'Paragraph 3 states transparent defaults need plain-language notices and one-click adjustment.',
                categoryTag: 'Multiple Choice',
              },
            ],
          },
        ],
      },
    ],
  },
];

export const EXTRA_GENERAL_READING_PART3: ReadingPart = {
  partNumber: 3,
  title: 'Part 3: Longer Text',
  subtitle: 'Questions 10–13',
  passageTitle: 'Why Urban Repair Laws Are Redrawing Electronics Warranties',
  paragraphs: [
    'For nearly two decades, slim consumer laptops and kitchen appliances converged around glued batteries, proprietary screw heads, and diagnostic software locked to manufacturer service centers. Even minor faults—such as a worn charging port or cracked rubber gasket—frequently pushed repair quotes above half the replacement price.',
    'Recent Right-to-Repair mandates across several jurisdictions now obligate producers to supply spare components, circuit schematics, and standardized fasteners to independent workshops for at least seven years after a model leaves retail shelves. Supporters argue extended device lifespans cut electronic landfill volumes while preserving local technical trades.',
    'Manufacturers counter that unrestricted component sales risk battery fires when untrained technicians install non-certified cells. Compromises emerging in policy drafts balance safety with longevity: producers may demand basic electrical credentialing for high-voltage modules while keeping modular screens, cooling fans, and ports freely serviceable.',
  ],
  groups: [
    {
      id: 'gt-p3',
      title: 'Questions 10–13',
      instructions: 'Answer based on Passage 3.',
      kind: 'tfng',
      items: [
        {
          id: 10,
          kind: 'tfng',
          prompt: 'Adhesive construction and custom screws previously discouraged affordable small-part repairs.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          answer: 'TRUE',
          explanation: 'Paragraph 1 notes glued batteries and proprietary screws made minor fault repair quotes expensive.',
          categoryTag: 'True / False / Not Given',
        },
        {
          id: 11,
          kind: 'tfng',
          prompt: 'Manufacturers must keep spare parts stocked indefinitely regardless of product age.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          answer: 'FALSE',
          explanation: 'Paragraph 2 specifies "for at least seven years after a model leaves retail shelves."',
          categoryTag: 'True / False / Not Given',
        },
        {
          id: 12,
          kind: 'tfng',
          prompt: 'Independent workshops earn higher profit margins repairing kitchen blenders than laptops.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          answer: 'NOT GIVEN',
          explanation: 'Profit margins between product categories are never compared.',
          categoryTag: 'True / False / Not Given',
        },
        {
          id: 13,
          kind: 'gap',
          prompt: 'Policy compromises allow safety credentialing specifically for high-__________ battery modules.',
          answer: 'voltage',
          explanation: 'Paragraph 3 states "credentialing for high-voltage modules".',
          categoryTag: 'Note Completion',
        },
      ],
    },
  ],
};

export const EXTRA_LISTENING_PARTS_FOR_TEST_1: ListeningPart[] = [
  {
    partNumber: 3,
    title: 'Part 3: Research Project Supervision',
    context: 'Two environmental engineering students, Maya and Liam, discuss their wetland filtration trial with Dr. Nair.',
    transcript: [
      { speaker: 'Dr. Nair', text: 'Have you finalized the three reedbed soil mixtures for Monday’s filtration trial?' },
      { speaker: 'Liam', text: 'Yes—we kept gravel in Tray A, biochar-amended sand in Tray B, and crushed terracotta in Tray C. Actually, Maya noticed Tray C clogged early last semester, so we swapped terracotta for expanded clay pellets.' },
      { speaker: 'Maya', text: 'Also, when measuring nitrate removal, should we test outflow every four hours?' },
      { speaker: 'Dr. Nair', text: 'Initial absorption spikes quickly, so sample every two hours during the first twelve hours, then switch to twice daily.' },
      { speaker: 'Liam', text: 'And for the poster abstract due Friday, do we emphasize cost savings or cold-weather durability?' },
      { speaker: 'Dr. Nair', text: 'Urban councils care first about winter reliability, so highlight sub-zero performance in the opening box.' },
    ],
    groups: [
      {
        id: 'l1-p3',
        title: 'Questions 10–12',
        instructions: 'Choose the correct letter, A, B, or C.',
        kind: 'mcq',
        items: [
          {
            id: 10,
            kind: 'mcq',
            prompt: 'Which final material did the students place in Tray C?',
            options: [
              'A) Crushed terracotta',
              'B) Expanded clay pellets',
              'C) Biochar-amended sand',
            ],
            answer: 'B',
            explanation: 'Liam corrects himself: they swapped crushed terracotta for expanded clay pellets.',
            categoryTag: 'Multiple Choice',
          },
          {
            id: 11,
            kind: 'mcq',
            prompt: 'How often will they sample nitrate outflow during the first 12 hours?',
            options: [
              'A) Every two hours',
              'B) Every four hours',
              'C) Twice daily',
            ],
            answer: 'A',
            explanation: 'Dr. Nair instructs sampling every two hours for the first twelve hours.',
            categoryTag: 'Multiple Choice',
          },
          {
            id: 12,
            kind: 'mcq',
            prompt: 'What focus should lead their conference poster abstract?',
            options: [
              'A) Low installation expenses',
              'B) Sub-zero cold-weather reliability',
              'C) Rapid summer evaporation',
            ],
            answer: 'B',
            explanation: 'Dr. Nair advises highlighting winter / sub-zero performance first.',
            categoryTag: 'Multiple Choice',
          },
        ],
      },
    ],
  },
  {
    partNumber: 4,
    title: 'Part 4: Urban Micro-Forests & Biodiversity Corridors',
    context: 'An ecology professor gives an academic lecture on dense pocket forests in commercial districts.',
    transcript: [
      { speaker: 'Lecturer', text: 'Today we turn to urban Miyawaki pocket forests—plots often no larger than a tennis court planted with thirty native saplings per square meter.' },
      { speaker: 'Lecturer', text: 'Before planting, teams enrich compacted city dirt using rice husks and compost so roots penetrate thirty centimeters within the first season.' },
      { speaker: 'Lecturer', text: 'Notice that after year three, pocket forests require zero chemical fertilizer and sustain nearly eighteen times higher pollinator diversity than manicured turf lawns.' },
    ],
    groups: [
      {
        id: 'l1-p4',
        title: 'Questions 13–15',
        instructions: 'Complete the lecture notes. Write ONE WORD AND/OR A NUMBER.',
        kind: 'gap',
        items: [
          {
            id: 13,
            kind: 'gap',
            prompt: 'Pocket plots are often roughly the size of a __________ court.',
            answer: 'tennis',
            explanation: 'Lecturer compares plot area to a tennis court.',
            categoryTag: 'Note Completion',
          },
          {
            id: 14,
            kind: 'gap',
            prompt: 'Soil preparation combines compost with __________ husks to loosen earth.',
            answer: 'rice',
            explanation: 'Compacted dirt is enriched using rice husks and compost.',
            categoryTag: 'Note Completion',
          },
          {
            id: 15,
            kind: 'gap',
            prompt: 'By year three, manicured lawns host roughly __________ times fewer pollinators.',
            answer: ['18', 'eighteen'],
            explanation: 'Pocket forests sustain nearly eighteen times higher pollinator diversity.',
            categoryTag: 'Note Completion',
          },
        ],
      },
    ],
  },
];

export const EXTRA_LISTENING_TESTS: ListeningTest[] = [
  {
    id: 'listening-ecological-observatory',
    title: 'IELTS Listening Practice Test 2: Field Station, Museum & Arctic Carbon',
    category: 'Academic & General',
    durationMinutes: 30,
    description:
      'Complete 4-part IELTS Listening mock covering Part 1 booking dialogue, Part 2 heritage center tour, Part 3 coral reef research tutorial, and Part 4 Arctic permafrost lecture.',
    parts: [
      {
        partNumber: 1,
        title: 'Part 1: Coastal Field Station Reservation',
        context: 'A visiting researcher books accommodation and lab bench space with an administrator.',
        transcript: [
          { speaker: 'Admin', text: 'Good afternoon, Seabrook Marine Station. Can I help with a booking?' },
          { speaker: 'Guest', text: 'Yes, I need one bunk cabin from May 14th for five nights—oh wait, our ferry arrives a day later, so make that May 15th through May 20th.' },
          { speaker: 'Admin', text: 'Got it, arrival May 15th. Standard lab cabins are 48 pounds per night, including breakfast hampers. What surname for the invoice?' },
          { speaker: 'Guest', text: 'Okafor—O-K-A-F-O-R. I will also need salt-tolerant storage lockers.' },
          { speaker: 'Admin', text: 'Lockers are located in Annex North, code 742.' },
        ],
        groups: [
          {
            id: 'l2-p1',
            title: 'Questions 1–4',
            instructions: 'Complete the booking notes. Write ONE WORD AND/OR A NUMBER.',
            kind: 'gap',
            items: [
              {
                id: 1,
                kind: 'gap',
                prompt: 'Confirmed arrival date: May __________',
                answer: ['15', '15th'],
                explanation: 'Guest corrects the arrival from May 14th to May 15th.',
                categoryTag: 'Form Completion',
              },
              {
                id: 2,
                kind: 'gap',
                prompt: 'Nightly cabin fee (pounds): £__________',
                answer: '48',
                explanation: 'Standard cabins cost 48 pounds per night.',
                categoryTag: 'Form Completion',
              },
              {
                id: 3,
                kind: 'gap',
                prompt: 'Invoice surname: __________',
                answer: 'Okafor',
                explanation: 'Spelled O-K-A-F-O-R.',
                categoryTag: 'Form Completion',
              },
              {
                id: 4,
                kind: 'gap',
                prompt: 'Storage locker security code: __________',
                answer: '742',
                explanation: 'Annex North lockers use code 742.',
                categoryTag: 'Form Completion',
              },
            ],
          },
        ],
      },
      {
        partNumber: 2,
        title: 'Part 2: Maritime Cartography Gallery Tour',
        context: 'A museum guide welcomes visitors to a renovated navigation wing.',
        transcript: [
          { speaker: 'Guide', text: 'Welcome to Hall West! Our brass chronometer showcase was originally upstairs, though during elevator maintenance this month we moved it behind the timber Astrolabe Atrium.' },
          { speaker: 'Guide', text: 'Every half hour, archivists open the tactile copper engraving desk so visually impaired guests can trace coastline relief plates directly.' },
          { speaker: 'Guide', text: 'Photography is warmly encouraged throughout the wing, provided visitors disable flashbulbs near woven parchment charts.' },
        ],
        groups: [
          {
            id: 'l2-p2',
            title: 'Questions 5–7',
            instructions: 'Choose the correct letter, A, B, or C.',
            kind: 'mcq',
            items: [
              {
                id: 5,
                kind: 'mcq',
                prompt: 'Where is the brass chronometer collection located this month?',
                options: [
                  'A) On the upper balcony',
                  'B) Behind the Astrolabe Atrium',
                  'C) Beside the main ticket lobby',
                ],
                answer: 'B',
                explanation: 'Moved temporarily behind the timber Astrolabe Atrium during elevator work.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 6,
                kind: 'mcq',
                prompt: 'Why is the copper engraving desk opened every 30 minutes?',
                options: [
                  'A) To sell souvenir map rubbings',
                  'B) To give tactile coastline access',
                  'C) To demonstrate metal polishing',
                ],
                answer: 'B',
                explanation: 'Allows guests to feel raised coastline relief plates.',
                categoryTag: 'Multiple Choice',
              },
              {
                id: 7,
                kind: 'mcq',
                prompt: 'What visitor restriction applies inside the parchment section?',
                options: [
                  'A) No cameras permitted at all',
                  'B) Camera flash must be switched off',
                  'C) Sketching notebooks are prohibited',
                ],
                answer: 'B',
                explanation: 'Photography is fine provided flashbulbs are disabled.',
                categoryTag: 'Multiple Choice',
              },
            ],
          },
        ],
      },
      {
        partNumber: 3,
        title: 'Part 3: Reef Acoustics Tutorial',
        context: 'Two marine biology students review hydrophone data with their supervisor.',
        transcript: [
          { speaker: 'Supervisor', text: 'Did healthy reef recordings really attract twice as many juvenile fish larvae?' },
          { speaker: 'Student', text: 'Actually slightly higher—nearly 65% higher settlement counts around speakers broadcasting healthy snapping shrimp crackle than silent dead rubble controls.' },
          { speaker: 'Supervisor', text: 'Watch out when publishing the methodology chart: specify that battery drift warped Tuesday’s night recordings, so those two hours were excluded.' },
        ],
        groups: [
          {
            id: 'l2-p3',
            title: 'Questions 8–9',
            instructions: 'Complete the notes with ONE WORD OR A NUMBER.',
            kind: 'gap',
            items: [
              {
                id: 8,
                kind: 'gap',
                prompt: 'Acoustically enriched rubble saw __________% higher juvenile fish settlement.',
                answer: '65',
                explanation: 'Nearly 65% higher settlement counts.',
                categoryTag: 'Note Completion',
              },
              {
                id: 9,
                kind: 'gap',
                prompt: 'Tuesday’s night file was excluded because of microphone __________ drift.',
                answer: 'battery',
                explanation: 'Supervisor mentions battery drift warped Tuesday’s night recordings.',
                categoryTag: 'Note Completion',
              },
            ],
          },
        ],
      },
      {
        partNumber: 4,
        title: 'Part 4: Arctic Permafrost & Boreal Carbon',
        context: 'A climate researcher explains abrupt permafrost thaw measurements in tundra basins.',
        transcript: [
          { speaker: 'Speaker', text: 'Standard climate projections once modeled permafrost warming purely as a slow top-down seasonal thaw of a few centimeters per summer.' },
          { speaker: 'Speaker', text: 'Satellite radar from northern peatlands instead reveals abrupt thermokarst slumping when underground ice lenses melt, collapsing banks overnight into methane-bubbling lakes.' },
          { speaker: 'Speaker', text: 'Protecting deep-rooted sedges slows erosion along thawed lake margins, stabilizing organic carbon beds.' },
        ],
        groups: [
          {
            id: 'l2-p4',
            title: 'Questions 10–12',
            instructions: 'Complete the summary using ONE WORD ONLY from the lecture.',
            kind: 'gap',
            items: [
              {
                id: 10,
                kind: 'gap',
                prompt: 'Early models assumed warming progressed solely as a slow __________-down process.',
                answer: 'top',
                explanation: 'Models once assumed "slow top-down seasonal thaw".',
                categoryTag: 'Summary Completion',
              },
              {
                id: 11,
                kind: 'gap',
                prompt: 'Collapsing ice-rich banks create abrupt slumps that release __________ bubbles in lakes.',
                answer: 'methane',
                explanation: 'Collapsing banks form methane-bubbling lakes.',
                categoryTag: 'Summary Completion',
              },
              {
                id: 12,
                kind: 'gap',
                prompt: 'Deep-rooted __________ plants help stabilize eroding thawed lake margins.',
                answer: 'sedges',
                explanation: 'Protecting deep-rooted sedges slows erosion.',
                categoryTag: 'Summary Completion',
              },
            ],
          },
        ],
      },
    ],
  },
];

export const EXTRA_WRITING_PROMPTS: WritingPrompt[] = [
  {
    id: 'writing-academic-task1-electricity',
    title: 'Academic Writing Task 1: Renewable vs Fossil Power Generation (2015 vs 2025)',
    taskType: 'Academic Task 1',
    durationMinutes: 20,
    minWords: 150,
    prompt:
      'The chart illustrates the percentage of total national electricity generated from renewable sources versus fossil fuels across four countries in 2015 and 2025. Summarize the main features and make relevant comparisons.',
    chartTitle: 'Renewable Share of National Electricity (% Total Output)',
    chartSeriesLabels: ['2015 (%)', '2025 (%)'],
    chartData: [
      { label: 'Nordland', seriesA: 48, seriesB: 79 },
      { label: 'Solaria', seriesA: 19, seriesB: 52 },
      { label: 'Veridia', seriesA: 31, seriesB: 49 },
      { label: 'Kestrel', seriesA: 14, seriesB: 33 },
    ],
    modelAnswer:
      'The bar chart compares the proportion of national electricity produced by renewable energy across four countries between 2015 and 2025.\n\nOverall, every nation expanded its renewable electricity share over the decade, with Nordland maintaining the clear lead in both years while Solaria achieved the sharpest percentage-point jump.\n\nIn 2015, renewables already supplied nearly half of Nordland’s power at 48%, ahead of Veridia at 31%, Solaria at 19%, and Kestrel at just 14%. By 2025, Nordland’s renewable output rose sharply by 31 percentage points to 79%.\n\nEqually notable, Solaria more than doubled its share from 19% to 52%, overtaking Veridia (up from 31% to 49%) to become the second-highest adopter. Although Kestrel remained in fourth place, its clean generation increased from 14% to 33%, narrowing its gap with the middle group.',
    keyTakeaways: [
      'Always include a dedicated Overview summarizing that all four increased + identifying leader vs steepest climber.',
      'Compare countries cleanly using relative multipliers ("more than doubled", "overtook").',
    ],
  },
  {
    id: 'writing-academic-task1-libraries',
    title: 'Academic Writing Task 1: Municipal Library Print vs E-Book Loans',
    taskType: 'Academic Task 1',
    durationMinutes: 20,
    minWords: 150,
    prompt:
      'The chart tracks annual borrowing (percentage of total loans) across four media formats at a metropolitan library system in 2018 and 2025. Summarize the key trends and comparisons.',
    chartTitle: 'Share of Library Checkouts by Format (%)',
    chartSeriesLabels: ['2018 (%)', '2025 (%)'],
    chartData: [
      { label: 'Print Books', seriesA: 64, seriesB: 39 },
      { label: 'E-Books', seriesA: 18, seriesB: 36 },
      { label: 'Audiobooks', seriesA: 11, seriesB: 21 },
      { label: 'DVD / Disc', seriesA: 7, seriesB: 4 },
    ],
    modelAnswer:
      'The grouped chart shows shifts in format preferences among metropolitan library borrowers between 2018 and 2025.\n\nOverall, physical borrowing lost substantial share as digital formats surged, although print books narrowly remained the largest individual category by 2025.\n\nIn 2018, print books dominated checkouts at 64%, more than triple the share of e-books (18%). Over the following seven years, print loans fell by 25 percentage points to 39%, whereas e-book borrowing doubled to 36%, virtually tying physical titles.\n\nMeanwhile, audiobooks nearly doubled from 11% to 21%, underscoring demand for mobile listening, while DVD and disc lending dropped from an already marginal 7% down to 4%.',
    keyTakeaways: [
      'Spot when two categories converge (print 39% vs e-books 36% by 2025).',
      'Highlight contrasts clearly ("virtually tying", "dropped from an already marginal 7%").',
    ],
  },
  {
    id: 'writing-general-complaint-letter',
    title: 'General Training Task 1: Resolving Repeated Late-Night Building Maintenance',
    taskType: 'General Task 1',
    durationMinutes: 20,
    minWords: 150,
    prompt:
      'For the past two weeks, contractors in your apartment building have been drilling in the lobby corridor after 10:00 p.m. Write a letter to the property manager. Describe how the noise affects residents, mention earlier reminders sent to reception, and propose practical quiet-hour arrangements.',
    modelAnswer:
      'Dear Ms. Alvarez,\n\nI am writing as a resident of Apartment 402 to raise an urgent concern regarding late-night contractor drilling in our main ground-floor lobby over the past fourteen days.\n\nOn at least five weeknights, heavy power tools have continued past 10:45 p.m., vibrating directly through the stairwell into upper apartments. Several neighbors with young children and early hospital shifts—including myself—have been unable to sleep reliably.\n\nI spoke politely with the evening concierge twice last week and emailed reception on Tuesday, yet the contractors continued working late without an updated schedule posted.\n\nCould you please restrict loud structural work strictly to 8:30 a.m.–6:00 p.m. on weekdays and distribute a clear completion calendar to tenants by Friday? Thank you for addressing this promptly.\n\nYours sincerely,\nNadia Benali',
    keyTakeaways: [
      'Maintain calm, firm formal complaint register ("Dear Ms. Alvarez", "Yours sincerely").',
      'Ensure all three bullet points occupy dedicated, clear paragraphs.',
    ],
  },
  {
    id: 'writing-task2-remote-cities',
    title: 'IELTS Writing Task 2: Remote Work & Small-Town Revitalization',
    taskType: 'Task 2 Essay',
    durationMinutes: 40,
    minWords: 250,
    prompt:
      'Many employers now permit staff to work remotely from smaller towns rather than commuting into major city centers. Some observers believe this revives regional communities, while others worry downtown urban economies will decline. Discuss both views and give your own opinion.',
    modelAnswer:
      'The widespread normalization of remote work has enabled white-collar professionals to relocate from congested metropolitan hubs to smaller regional towns. While this transition presents fiscal headwinds for traditional city centers, I believe the net benefits to balanced regional development outweigh the drawbacks.\n\nCritics rightly warn that hollowing out weekday office crowds threatens downtown service ecosystems. Commuter cafes, transit authorities, and commercial landlords rely heavily on daily foot traffic; when thousands of salaried workers stay home, local municipal tax revenues fall and small street-level businesses struggle to stay solvent. Unless central districts repurpose vacant office blocks into affordable housing and cultural spaces, downtown vibrancy can indeed erode.\n\nOn the other hand, geographic dispersion injects sustained purchasing power into overlooked provincial towns. Regional high streets gain year-round patrons, schools avoid enrollment declines, and young families enjoy shorter commutes alongside lower housing burdens. Moreover, distributing white-collar jobs nationally alleviates extreme rent inflation in capital cities.\n\nIn conclusion, although metropolitan centers must adapt real-estate zoning toward residential and civic life, remote flexibility offers a rare opportunity to strengthen smaller communities without forcing workers into exhausting daily travel.',
    keyTakeaways: [
      'Balanced "Discuss Both Views + Own Opinion" architecture.',
      'Extend each paragraph with concrete economic mechanisms rather than brief slogans.',
    ],
  },
  {
    id: 'writing-task2-plastic-tax',
    title: 'IELTS Writing Task 2: Reducing Single-Use Packaging Waste',
    taskType: 'Task 2 Essay',
    durationMinutes: 40,
    minWords: 250,
    prompt:
      'Supermarket packaging waste continues to rise despite widespread household recycling bins. Why does recycling alone fail to solve this problem, and what measures can governments and retailers take to reduce packaging at the source?',
    modelAnswer:
      'Despite near-universal household recycling collection in many cities, lightweight plastic trays and multi-layer wrappers continue to accumulate rapidly in landfills and waterways. This persistence stems largely from low material recyclability and misplaced consumer responsibility, requiring upstream regulation of manufacturers and retail design.\n\nRecycling programs struggle chiefly because composite supermarket packaging—such as foil-lined pouches and mixed polymers—cannot be separated cost-effectively once soiled with food. Furthermore, fluctuating virgin plastic prices often render recycled pellets more expensive than newly synthesized resin, discouraging packaging firms from buying reclaimed feedstock.\n\nTo address waste before it reaches households, governments and retailers should enforce extended producer responsibility fees proportional to non-recyclable packaging weight. Simultaneously, major grocers can standardize refillable glass or aluminum containers for staples and introduce modest deposit-return schemes that incentivize return rates above eighty percent.\n\nUltimately, treating packaging waste solely after disposal places too much burden on households. Combining material standardization mandates with refill infrastructure tackles the problem at its commercial source.',
    keyTakeaways: [
      'Directly answer both Two-Part questions: (1) Why recycling fails alone, (2) Concrete government/retail solutions.',
      'Use precise environmental lexis ("composite packaging", "virgin plastic resin", "extended producer responsibility").',
    ],
  },
];
