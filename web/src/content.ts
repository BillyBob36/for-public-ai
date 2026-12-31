// Every word a visitor can read is in this file.

import type { LaneCount } from './lib/race';
import type { ErrorCode, Label, LaneTotals, Model, RaceMode } from './lib/types';

export interface Suggestion {
  /** Found in the model id, in lower case. */
  match: string;
  lang: string;
  /** The name of that language, in English. */
  language: string;
  text: string;
  /** The question in English, when it is asked in another language. */
  meaning: string;
}

export interface Link {
  label: string;
  href: string;
}

export interface Shot {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption: string;
}

/** The same page twice. The small picture shows the top of the phone one, a click opens the whole page. */
export interface PageShot {
  name: string;
  caption: string;
  alt: string;
  phone: { src: string; width: number; height: number };
  wide: { src: string; width: number; height: number };
}

/** What stands next to a fix as evidence. Each kind is drawn in its own way. */
export type Exhibit =
  | { kind: 'sign'; label: Label; parts: readonly [string, string, string]; shot: Shot | null }
  | { kind: 'figure'; figure: string; text: string; link: Link }
  | {
      kind: 'waits';
      question: string;
      /** Of the question and of the answer. */
      lang: string;
      before: { title: string; draft: string; draftLang: string; first: number; says: string };
      after: { title: string; answer: string; first: number; says: string };
      again: string;
      note: string;
    }
  | { kind: 'code'; before: { title: string; code: string }; after: { title: string; code: string }; figure: string; text: string }
  | { kind: 'shots'; shots: readonly [before: PageShot, after: PageShot]; choose: string; open: string; close: string }
  | { kind: 'rule'; title: string; text: string; link: Link };

export interface Fix {
  /** Its place on the page is #fix-{id}. */
  id: string;
  problem: string;
  change: string;
  patch: string;
  /** A second patch that builds on the first one. */
  also?: { text: string; link: Link };
  exhibit: Exhibit;
}

export type Row = readonly [name: string, value: string];

/** What the recorded run shows at one step. */
export type Sheet =
  /** A tool call and the exact words that came back. */
  | { kind: 'call'; tool: string; input: readonly Row[]; output: string; refused?: true }
  /** The same, when what came back is a list. */
  | { kind: 'list'; tool: string; input: readonly Row[]; output: readonly { name: string; state: string; on: boolean }[] }
  /** A file. The note is the comment that the tool added, so a file with a note has changed. */
  | { kind: 'file'; path: string; note?: string; lines: readonly string[] };

export interface Step {
  /** One word, on the line of stops. */
  name: string;
  title: string;
  sheets: readonly Sheet[];
  /** The step where a person has to answer. */
  ask?: { yes: string; no: string };
}

export interface Replay {
  /** The day of the run, like 2026-12-31. */
  date: string;
  /** Where it comes from, and what is simulated. */
  note: string;
  /** What it was compared with. */
  same: string;
  /** The last step is the one that changes the file. */
  steps: readonly Step[];
  file: readonly [before: Sheet, after: Sheet];
}

export interface KioskContent {
  title: string;
  text: string;
  button: string;
  /** A script that exports mount(target, { text, lang }). Fetched on click, never before. */
  src: string;
}

const email = 'johann.kaiser@outlook.fr';
const notice = 'Personal demo for my application. Not an official Public AI page.';

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export const content = {
  page: {
    title: 'Johann Kaiser for Public AI',
    description:
      'A working demo for my application to Public AI. A chat that says which provider and country answered, and a router you can break.',
    noscript: `This page is a live demo and needs JavaScript. You can also write to me: ${email}`,
  },

  skip: 'Skip to the chat',

  contact: {
    email,
    github: { label: 'GitHub: BillyBob36', href: 'https://github.com/BillyBob36' },
  },

  hero: {
    notice,
    title: ['I’d like this job,', 'so I started.'],
    text: 'I’m Johann Kaiser. I read your repos, found a few things that were slow or broken, and fixed them. Try them here, no account.',
    ways: 'On this page',
    destinations: [
      { label: 'Three things I fixed', href: '#fixes' },
      { label: 'Why public AI matters to me', href: '#why' },
      { label: 'See everything', href: '#everything' },
    ],
  },

  /** The green sign under an answer: model, provider, country, seconds. */
  sign: {
    provider: 'provider?',
    country: 'country?',
    seconds: 'seconds?',
    finding: 'finding a provider',
    spoken: (label: Label, seconds: string): string =>
      `Answered by ${label.model}, run by ${label.provider}, ${label.countryName}, in ${seconds}.`,
    /** Under an answer whose label has no country. */
    unknown: 'Location unknown: this provider doesn’t say publicly where the model runs.',
  },

  chat: {
    title: 'Chat',
    thread: 'Conversation',
    picker: 'Model',
    promise: 'Every answer says who ran it.',
    placeholder: (model: string): string => `Ask ${model}`,
    send: 'Ask',
    askThis: 'Ask this',
    stop: 'Stop',
    swissOnly: 'Swiss providers only',
    noSwiss: 'No Swiss provider',
    left: (n: number): string => `${n} ${n === 1 ? 'question' : 'questions'} left this hour`,
    youAsked: 'You asked',
    askedIn: (language: string): string => `Asked in ${language}:`,
    stopped: 'You stopped this answer.',
    /** While the chat plays recordings instead of asking the API. */
    recorded: {
      note: (date: string): string =>
        `Real answers from Public AI’s API, recorded on ${date}, played back at their real speed. ALIA’s thinking was turned off. The English versions are mine.`,
      mark: 'recorded',
      play: 'Play this',
      again: 'Play again',
      playOther: (model: string): string => `Play ${model} instead`,
      english: 'In English:',
      cut: 'Only the beginning was recorded. The time is for the whole answer.',
    },
    /**
      Live: the first one that fits the chosen model is offered.
      Recorded: the server gives the questions, and `meaning` is found here by their exact text.
    */
    suggestions: [
      {
        match: 'apertus',
        lang: 'de',
        language: 'German',
        text: 'Was ist an der Schweizer Demokratie besonders? Zwei Sätze.',
        meaning: 'What is special about Swiss democracy? Two sentences.',
      },
      {
        match: 'sea-lion',
        lang: 'id',
        language: 'Indonesian',
        text: 'Apa itu kopitiam? Dua kalimat.',
        meaning: 'What is a kopitiam? Two sentences.',
      },
      {
        match: 'alia',
        lang: 'en',
        language: 'English',
        text: 'Reply with just the number: 17 plus 25.',
        meaning: '',
      },
      {
        match: 'alia',
        lang: 'es',
        language: 'Spanish',
        text: '¿Qué se celebra el 23 de abril en Cataluña? Dos frases.',
        meaning: 'What do people celebrate in Catalonia on 23 April? Two sentences.',
      },
      {
        match: 'bielik',
        lang: 'pl',
        language: 'Polish',
        text: 'Czym jest bar mleczny? Dwa zdania.',
        meaning: 'What is a milk bar? Two sentences.',
      },
      {
        match: '',
        lang: 'en',
        language: 'English',
        text: 'Who owns a public library? Answer in two sentences.',
        meaning: '',
      },
    ] satisfies Suggestion[],
    refused: {
      title: 'Swiss only.',
      fallback: (model: string): string => `${model} has no Swiss provider, so your question stayed here.`,
      askOther: (model: string): string => `Ask ${model} instead`,
      allow: 'Allow other countries',
    },
    /** Only used when the server says nothing itself. */
    errors: {
      limit: 'That was the last question for this hour. This page runs on a small personal key.',
      provider: 'The provider did not answer. It happens, and one of the repairs below is about that.',
      network: 'The connection dropped before the end.',
    } satisfies Record<ErrorCode, string>,
    retry: 'Try again',
    write: 'Write to me',
    offline: 'The demo server is not answering right now.',
    /** Shown for the short moment before /api/config answers. */
    models: [
      { id: 'swiss-ai/apertus-v1.5-70b', name: 'Apertus 1.5 70B', maker: 'Swiss AI Initiative', country: 'CH', countryName: 'Switzerland', swiss: true },
      { id: 'aisingapore/Qwen-SEA-LION-v5-27B', name: 'SEA-LION v5 27B', maker: 'AI Singapore', country: 'SG', countryName: 'Singapore', swiss: false },
      { id: 'BSC-LT/ALIA-40b-instruct', name: 'ALIA 40B', maker: 'Barcelona Supercomputing Center', country: 'ES', countryName: 'Spain', swiss: false },
      { id: 'speakleash/Bielik-11B-v3.2-Instruct', name: 'Bielik 11B', maker: 'SpeakLeash', country: 'PL', countryName: 'Poland', swiss: false },
    ] satisfies [Model, ...Model[]],
  },

  race: {
    title: 'One provider breaks.',
    question: 'What happens to the next 40 questions?',
    pick: 'Choose how it breaks',
    modes: [
      { id: '403', label: 'Access refused (403)' },
      { id: '401', label: 'Wrong key (401)' },
      { id: '500', label: 'Server error (500)' },
      { id: 'slow', label: 'Too slow' },
    ] satisfies { id: RaceMode; label: string }[],
    /** The second line of each button. */
    score: {
      idle: 'Run this test',
      running: 'Running',
      next: 'Starts next',
      result: (now: number, fixed: number): string => (now === fixed ? `${now} wasted, no gain` : `${now} wasted, then ${fixed}`),
    },
    lanes: { now: 'Your router today', fixed: 'With the fix' },
    wasted: (n: number): string => (n === 1 ? 'wasted call' : 'wasted calls'),
    stats: (median: string, total: string, n: number): string => `Median wait ${median}. ${n} questions in ${total}.`,
    /** The mark between two questions, where the fix tests the providers. */
    check: 'test',
    /** On the mark of a question that got nothing back, then under its lane. */
    missed: 'no answer',
    noAnswer: (n: number): string => `${n} ${n === 1 ? 'question' : 'questions'} got no answer.`,
    legend: {
      broken: 'Sent to the broken provider first',
      healthy: 'Sent straight to one that works',
    },
    idle: 'Choose a failure above to start the test.',
    running: 'Forty questions, one after the other, in both routers at once.',
    waiting: 'Another test is still finishing. This one starts right after.',
    /** `stops`: with the fix, no question tried the broken provider first once the test had run. */
    verdict: (now: LaneTotals, fixed: LaneTotals, stops: boolean): string => {
      if (now.brokenCalls <= fixed.brokenCalls) {
        return `No gain here: your router tried the broken provider ${times(now.brokenCalls)}, the fix ${times(fixed.brokenCalls)}.`;
      }
      const today = `Today the router tries the broken provider ${times(now.brokenCalls)}.`;
      if (now.brokenCalls > 10 && stops) return `${today} With the fix, it stops after the test.`;
      const both = `${today} With the fix, ${times(fixed.brokenCalls)}.`;
      if (now.brokenCalls <= 5 && now.noAnswer === 0) return `${both} Yours already copes with this one.`;
      return now.brokenCalls - fixed.brokenCalls <= 2 ? `${both} A small gain.` : both;
    },
    summary: (lane: string, { asked, brokenFirst, healthyFirst, noAnswer }: LaneCount, check: number | null): string =>
      asked === 0
        ? `${lane}: no question sent yet.`
        : [
            `${lane}: ${asked} questions.`,
            `${brokenFirst} went to the broken provider first, ${healthyFirst} went straight to one that works.`,
            noAnswer > 0 ? `${noAnswer} got no answer.` : '',
            check === null ? '' : `The providers were tested after question ${check}.`,
          ]
            .filter(Boolean)
            .join(' '),
    busy: 'Someone else is running the test. Try again in a few seconds.',
    failed: 'The test did not start.',
    stopped: 'The test stopped. Run it again.',
    again: 'Try again',
    note: (version: string | null): string =>
      `Real LiteLLM ${version ? `${version} ` : ''}router with your settings, run twice on my server. The two providers are simulated.`,
    pace: 'With the fix, models with several providers get each one tested every 5 minutes. This demo only lasts a few seconds, so here the test runs after question 5.',
  },

  /** The three repairs that are worth a minute. The rest is folded further down. */
  three: {
    title: 'Three things I fixed',
    intro: 'Written against your repos. Not on your GitHub yet: I’d rather ask first.',
    /** Between the two figures, for a screen reader. */
    to: 'then',
    demo: 'See the demo',
    read: 'Read the patch',
    cards: [
      {
        problem: 'The chat can’t tell which company really answered, or from which country.',
        change: 'Every answer now says it: model, provider, country.',
        before: '0',
        after: '100',
        text: 'right labels out of 100 answers. Real OpenWebUI, simulated providers.',
        demo: '#fix-label',
        patch: '/patches/answer-provenance/',
      },
      {
        problem: 'A provider breaks, and every question still tries it first.',
        change: 'Each provider now gets a small test every few minutes. One that fails is left out until it works again.',
        before: '1.4 s',
        after: '0.3 s',
        text: 'to the first word, when one provider refuses everything. In my lab.',
        demo: '#race',
        patch: '/patches/skip-failing-providers/',
      },
      {
        problem: 'Apertus wants to use a tool, and you get raw code instead.',
        change: 'The gateway turns that text back into a real tool call.',
        before: '0',
        after: '100',
        text: 'streamed tool calls out of 100 that get through, in my copy of your gateway.',
        demo: '#fix-apertus',
        patch: '/patches/apertus-tool-calls/',
      },
    ],
  },

  why: {
    title: 'Why public AI matters to me',
    text: [
      'Great technical advances seem inevitable. I have always seen them as wonderful opportunities to make things better, rather than as a regrettable headlong rush to be resisted.',
      'Of course, major discoveries are, unfortunately, all too often diverted to serve a minority. To me, that is one more reason to put energy into making sure most people are not robbed of this incredible potential.',
      'Open source seems to me an ideal solution, especially for AI. Contributing to it while paying the bills would be a real stroke of luck, and your job posting looks a lot like that.',
    ],
    portrait: {
      alt: 'My avatar, facing you: short brown hair, a grey shirt over a white T-shirt, a bookshelf and a desk behind.',
      caption: 'This is my avatar. The link to talk to it is in my email.',
    },
    facts: [
      {
        name: 'MeshLite',
        href: 'https://meshlite.io/',
        text: 'AI avatars in the browser. I co-founded it and built the tech on my own, from A to Z. My co-founder runs the marketing, which isn’t my strong point.',
      },
      {
        name: 'Metagora',
        text: 'Sales training with virtual customers. I co-founded it too: CTO for two years, then CPO for three.',
      },
      {
        name: 'France and Singapore',
        text: 'I spend half my time in each. Travelling is always a pleasure, especially to meet passionate colleagues.',
      },
    ] satisfies { name: string; href?: string; text: string }[],
    months: { title: 'My first three months', more: 'See the details' },
    contact: 'Write to me',
  },

  everything: {
    title: 'See everything',
    text: 'The full test, all six repairs with their proof, an agent run step by step, the three-month plan, and your job posting answered point by point.',
    open: 'Show it',
    close: 'Hide it',
  },

  posting: {
    title: 'Your job posting, point by point',
    parts: [
      {
        title: 'You will',
        rows: [
          ['Ship across the stack', 'The chat, the routing, an MCP server, the status page.'],
          [
            'Run agentic workflows in production',
            'These repairs took one night: six coding agents in parallel, one branch per patch, another agent to check their work. Nothing goes out without my yes.',
          ],
          ['Build agents into the product', 'With the provider switch, an agent prepares the pull request and one of you merges.'],
          [
            'Track and integrate the open-source AI stack',
            'Your 30 second pause for a broken provider really lasts 5: the setting sits in the wrong LiteLLM block. Fixed too.',
          ],
          [
            'Contribute upstream',
            'By default, LiteLLM never pauses a provider that answers 403. That patch is ready too, with its tests.',
          ],
          [
            'Prototype research ideas',
            'The label is your “endpoint provenance”. “Swiss only” is your “jurisdiction-aware handling”: it says no rather than send a question abroad.',
          ],
          [
            'Be a product thinker, not just a coder',
            'I’d push back on one thing: for Apertus, the “Powered by” line picks one of four sponsors at random. The label says who really answered.',
          ],
        ],
      },
      {
        title: 'What you’re looking for',
        rows: [
          [
            'Real full-stack experience',
            'This page is Svelte and Python. I also co-founded MeshLite (AI avatars in the browser) and built its tech on my own: React, TypeScript, Node.js, Linux and GPU servers.',
          ],
          [
            'Daily, serious use of agentic engineering workflows',
            '286 merged pull requests on my own product since October. Staging first, then a human yes.',
          ],
          [
            'The open-source AI stack',
            'OpenWebUI, LiteLLM and MCP above. DeepSeek, Mistral and MiniMax every day, on my own virtual machines.',
          ],
          [
            'Open-source contribution history',
            'Our LiveKit plugin, Apache 2.0, on PyPI (github.com/meshlite-avatar/livekit-plugins-meshlite). No pull request of mine merged in someone else’s open-source project yet: I’d like the first one to be in yours.',
          ],
          ['Product instincts', 'The ALIA fix makes it worse at sums: two wrong out of five. The patch says so, you decide.'],
          [
            'Autonomy and travel',
            'Nobody asked me for these repairs. This would be my full-time job. I spend half my time in France and half in Singapore, and travelling is always a pleasure, especially to meet passionate colleagues.',
          ],
          [
            'Nice to have',
            'A small bench to check that an agent switches a provider off only when it should: 12 made-up cases, no real model scored yet. MCP installed for several clients. A video meeting app with live votes, meant for running a town by direct democracy.',
          ],
        ],
      },
    ] satisfies { title: string; rows: Row[] }[],
  },

  fixes: {
    title: 'All six repairs',
    intro: 'Each one with its proof and its patch.',
    all: { label: 'All patches', href: '/patches/' },
    read: 'Read the patch',
    rows: [
      {
        id: 'label',
        problem: 'The chat can’t tell which company really answered, or from which country.',
        change: 'One line on every answer now says it: model, provider, country.',
        patch: '/patches/answer-provenance/',
        also: {
          text: 'A second patch adds a “Swiss only” button. With no Swiss provider free, the question isn’t sent at all.',
          link: { label: 'Read the second patch', href: '/patches/swiss-only/' },
        },
        exhibit: {
          kind: 'sign',
          // The first recorded answer, 30 December 2026.
          label: { model: 'Apertus 1.5 70B', provider: 'Phoeniqs', country: 'CH', countryName: 'Switzerland' },
          parts: ['the model that answered', 'the company that ran it', 'where the model ran'],
          shot: {
            src: '/shots/openwebui-label.webp',
            width: 452,
            height: 352,
            alt: 'Two answers in OpenWebUI from the same assistant, Switzerland 1.5. Under its name, the first says Apertus v1.5 70b, Scaleway, France. The second says Apertus v1.5 70b, Infomaniak, Switzerland.',
            caption: 'The real label in OpenWebUI: one model, two answers, two countries. The providers here are simulated.',
          },
        },
      },
      {
        id: 'broken-provider',
        problem: 'A provider answers 403, and every question still tries it first.',
        change: 'When a model has several providers, each one gets a small test every few minutes. One that fails is left out until it works again.',
        patch: '/patches/skip-failing-providers/',
        exhibit: {
          kind: 'figure',
          figure: '40 of 40',
          text: 'questions wasted a call when a provider answered 403, in my lab.',
          link: { label: 'Run the test', href: '#race' },
        },
      },
      {
        id: 'apertus',
        problem: 'Apertus wants to use a tool, and you get raw code instead.',
        change: 'The gateway turns that text back into a real tool call.',
        patch: '/patches/apertus-tool-calls/',
        exhibit: {
          kind: 'code',
          before: { title: 'What came out', code: '<|tools_prefix|>[{"get_weather": {"city": "Bern"}}]' },
          after: { title: 'What comes out', code: '"tool_calls": [{"name": "get_weather", "arguments": {"city": "Bern"}}]' },
          figure: '0 to 100',
          text: 'of 100 streamed tool calls get through, in my copy of your gateway. It answers movement-\u2060mcp\u00a0#47.',
        },
      },
      {
        id: 'alia',
        problem: 'ALIA shows you its thinking before every answer.',
        change: 'Four lines of config turn that off. The catch: it gets worse at sums, two wrong out of five.',
        patch: '/patches/alia-reasoning-leak/',
        exhibit: {
          kind: 'waits',
          // The same question, twice, on 30 December 2026.
          question: 'Reply with just the number: 17 plus 25.',
          lang: 'en',
          before: {
            title: 'Before',
            draft: 'The user wants me to calculate 17 plus 25 and provide just the number. 17 + 25 = 42. </think>42',
            draftLang: 'en',
            first: 2.5,
            says: 'the answer after 2.5 s',
          },
          after: {
            title: 'After',
            answer: '42',
            first: 1.26,
            says: 'the answer after 1.3 s',
          },
          again: 'Play again',
          note: 'Over 12 questions, the first useful word came after 10.2 s before, and 1.0 s after (medians).',
        },
      },
      {
        id: 'status',
        problem: 'Your status page can show old data and still look green.',
        change: 'It now says how old the data is. After 15 minutes it stops showing green.',
        patch: '/patches/status-stale-data/',
        exhibit: {
          kind: 'shots',
          // The real page, fed with made-up readings that are 16 minutes old.
          shots: [
            {
              name: 'Before',
              caption: 'Before: 16-minute-old data, 4 green dots out of 6',
              alt: 'The status page before the fix. Four of the six models show a green dot and the word Operational. Nothing says how old that is.',
              phone: { src: '/shots/status-before-phone.webp', width: 780, height: 2806 },
              wide: { src: '/shots/status-before-wide.webp', width: 1280, height: 1173 },
            },
            {
              name: 'After',
              caption: 'After: same data, no green dot',
              alt: 'The status page after the fix. A yellow line says: Last updated 16 min ago. The statuses below may be out of date. Every model has a grey clock and the words Last known.',
              phone: { src: '/shots/status-after-phone.webp', width: 780, height: 3002 },
              wide: { src: '/shots/status-after-wide.webp', width: 1280, height: 1251 },
            },
          ],
          choose: 'Which picture',
          open: 'See the whole page',
          close: 'Close',
        },
      },
      {
        id: 'switch-off',
        problem: 'Someone has to edit a file by hand to take a broken provider out.',
        change: 'An agent tests it and prepares the edit. A person says yes.',
        patch: '/patches/provider-switch/',
        exhibit: {
          kind: 'rule',
          title: 'One thing it always refuses',
          text: 'Switching off the last provider of a model. A person has to do that.',
          // Only shown when there is a recorded run.
          link: { label: 'See it happen', href: '#switch' },
        },
      },
    ] satisfies Fix[],
  },

  /**
    The recorded run. Every answer and every line of the file is what the tools gave back that day.
    While this is null, the whole section stays out of the page.
  */
  replay: {
    date: '2026-12-31',
    note: 'A replay of your pull request #121, played by a script. The probes are simulated: they give the answer that pull request reported.',
    same: 'Same result as the edit made by hand, for #121, #134 and #135.',
    steps: [
      {
        name: 'Look',
        title: 'Two providers are on for Apertus 1.5.',
        sheets: [
          {
            kind: 'list',
            tool: 'list_providers',
            input: [['model', 'swiss-ai/apertus-v1.5-70b']],
            output: [
              { name: 'infomaniak', state: 'active', on: true },
              { name: 'featherless', state: 'not active', on: false },
              { name: 'phoeniqs', state: 'active', on: true },
            ],
          },
        ],
      },
      {
        name: 'Test',
        title: 'One of them fails every test.',
        sheets: [
          {
            kind: 'call',
            tool: 'probe_provider',
            input: [['provider', 'phoeniqs']],
            output: '0 of 5 probes succeeded (HTTP Error 401: Unauthorized).',
          },
          {
            kind: 'call',
            tool: 'probe_provider',
            input: [['provider', 'infomaniak']],
            output: '5 of 5 probes succeeded.',
          },
        ],
      },
      {
        name: 'Refused',
        title: 'Pick the wrong one, and the tool refuses.',
        sheets: [
          {
            kind: 'call',
            tool: 'disable_provider',
            input: [
              ['provider', 'infomaniak'],
              ['reason', 'Trying the other one'],
            ],
            output: 'Not disabled: swiss-ai/apertus-v1.5-70b has no other working provider.',
            refused: true,
          },
        ],
      },
      {
        name: 'Ask',
        title: 'Nothing is written until a person says yes.',
        sheets: [
          {
            kind: 'call',
            tool: 'disable_provider',
            input: [
              ['provider', 'phoeniqs'],
              ['reason', "Our key no longer exists in the supplier's proxy DB"],
            ],
            output: 'DRY RUN: nothing written. Use confirm=True (CLI: --yes) to write the file.',
          },
        ],
        ask: { yes: 'Yes, switch it off', no: 'No, leave it on' },
      },
      {
        name: 'Change',
        title: 'One file changes, with the reason written in it.',
        sheets: [
          {
            kind: 'call',
            tool: 'disable_provider',
            input: [
              ['provider', 'phoeniqs'],
              ['confirm', 'True'],
            ],
            output: 'SUCCESS: file written, nothing committed. Review it, then open the PR.',
          },
        ],
      },
    ],
    file: [
      {
        kind: 'file',
        path: 'models/swiss-ai/apertus-v1.5-70b.yaml',
        lines: [
          '- model_name: swiss-ai/apertus-v1.5-70b',
          '  litellm_params:',
          '    model: openai/inference-apertus-v15-70b',
          '    …',
          '  model_info:',
          '    …',
          '    huggingface_repo: "swiss-ai/Apertus-v1.5-70B"',
        ],
      },
      {
        kind: 'file',
        path: 'models/swiss-ai/apertus-v1.5-70b.yaml',
        note: "# TEMPORARILY DISABLED 2026-12-31: phoeniqs: Our key no longer exists in the supplier's proxy DB. 0 of 5 probes succeeded (HTTP Error 401: Unauthorized). Re-enable (uncomment) once it answers again.",
        lines: [
          '#- model_name: swiss-ai/apertus-v1.5-70b',
          '#  litellm_params:',
          '#    model: openai/inference-apertus-v15-70b',
          '#    …',
        ],
      },
    ],
  } as Replay | null,

  replayWords: {
    title: ['An agent prepares it.', 'A person decides.'],
    recorded: (date: string): string => `Recorded run, ${date}.`,
    track: 'Steps of the run',
    next: 'Next step',
    restart: 'Start again',
    declined: 'Then nothing changes. The provider stays on.',
    call: 'Tool call',
    answer: 'Its answer',
    refusal: 'The tool refuses',
    unchanged: 'The file, unchanged',
    changed: 'The file, changed',
  },

  plan: {
    title: 'First three months',
    days: (n: number): string => `${n} days`,
    rows: [
      {
        goal: 'Everything on this page is merged, or thrown out',
        detail: 'You review, I fix. Then the label goes into the API too, so any app can show who answered.',
        days: 30,
      },
      {
        goal: 'Upgrades get tested before you see them',
        detail:
          'Each new LiteLLM, vLLM or OpenWebUI runs against your models in a lab first. An agent opens the pull request, one of you merges.',
        days: 60,
      },
      {
        goal: 'Every model has a report card in its own languages',
        detail: 'Swiss German, Catalan, Polish, Indonesian. The same questions on every provider, results public.',
        days: 90,
      },
    ],
  },

  agents: {
    title: ['How I work with', 'coding agents'],
    lines: [
      'Several agents at a time. One branch and one folder each.',
      'Every mistake becomes a written rule. The next agent reads it first.',
      'They measure before and after.',
      'It goes to staging first, and I try it on my own phone.',
      'One script can deploy. It takes a lock, waits for a yes, and can roll back.',
    ],
    rules: { text: 'Read the rules they start with', href: '/rules/' },
  },

  /** Only on the page when its address has `?voice`. See lib/voice.svelte.ts. */
  kiosk: {
    title: 'A kiosk that talks',
    text: 'A small open-source voice that runs in your browser. It reads the answers written in English. Nothing is downloaded before you press the button.',
    button: 'Hear the voice',
    src: '/kiosk/kiosk.js',
  } as KioskContent | null,

  footer: {
    title: 'Write to me',
    /** What is true depends on whether the chat is live. */
    privacy: {
      live: 'Your questions go to Public AI’s own API. I don’t keep them.',
      recorded: 'For now the chat plays recordings, so nothing you do here is sent to Public AI.',
    },
    notice,
    colophon: 'Set in Public Sans, a typeface made for public services. The ovals are the country codes on car plates.',
  },
};
