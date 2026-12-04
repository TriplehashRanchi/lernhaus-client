// =====================================================================================================
//  THE DEMO SCHOOL'S CONTENT
// =====================================================================================================
//
// Everything a visitor sees in the shared demo school comes from this file: the school's name, its
// courses and lessons, prices, students, community posts, points and badges. Every demo reset (each
// night, or the "Reset demo" button on /admin) builds the school again from what is written here.
// Change the words, add or remove items, and the next reset shows your version. No other file needs
// to change.
//
// A few rules, so the reset can read it:
//   - Keep the punctuation as it is: text goes between "double quotes", items in a list are separated
//     by commas, and every { has its } and every [ has its ].
//   - Money is in rupees (1499 means ₹1,499).
//   - "daysAgo" means that many days before the reset, so the school always looks recently active.
//   - Courses and offers are referred to by their "slug" (the short name used in web addresses: lower
//     case letters, digits and dashes). If you rename a slug, rename it everywhere it is used below.
//   - People are referred to by their name exactly as written in the "students" list. Two special
//     names: "creator" (the school owner) and "demo student" (the student account visitors log in as).
//   - Lesson titles should all be different, so questions can point at one lesson.
//
// PICTURES, VIDEOS AND FILES ("media")
//   Wherever you see `media: "some-name"` (or avatar, cover, thumbnail, images, attachments), the name is
//   the file name, without its extension, of a file you uploaded once with:
//       node --env-file=.env.local scripts/demo-upload-media.mjs <folder>
//   For example "welcome" stands for welcome.mp4 in that folder. Until a file with that name has been
//   uploaded, the demo still works: a lesson without its file shows a short "sample coming soon" note,
//   and a missing picture is simply left out.
//   The upload script puts every picture in both the public and the private store, so a picture works as a
//   lesson image and as a school, course, offer or post picture. Audio and PDFs are private files.
//
// Every name, address and text below is made up.
// =====================================================================================================

export const demoContent = {
  // ---------------------------------------------------------------------------------------------------
  // The school itself: shown on the storefront and across the dashboard.
  school: {
    slug: "academy-demo", // the storefront address: /c/academy-demo (keep this one as it is)
    displayName: "Northlight Photography",
    tagline: "Learn to see light, then learn to catch it.",
    bio: "Hi, I am Meera. I have taught photography for twelve years, from first-time phone shooters to working professionals. My courses are short, practical and full of real assignments.",
    socialLinks: {
      website: "https://example.com",
      instagram: "@northlight.example",
      youtube: "@northlight-example",
      x: "",
    },
    avatar: "school-avatar", // a public picture, or null for none
    cover: "school-cover", // a public picture for the storefront banner, or null
  },

  // ---------------------------------------------------------------------------------------------------
  // Courses. status: "PUBLISHED" (students can buy and see it) or "DRAFT" (only the creator sees it).
  // dripType says how sections open after someone buys:
  //   "NO_DRIP"         everything is open at once
  //   "ENROLMENT_DATE"  each section opens `opensAfterDays` days after the student joined
  //   "COMPLETION"      a section opens when the one before it is finished
  // Lesson types: "VIDEO", "TEXT", "LINK", "AUDIO", "IMAGE", "PDF".
  //   VIDEO, AUDIO, IMAGE and PDF lessons name their file with `media`.
  //   TEXT lessons have `text`; LINK lessons have `url`.
  //   Any lesson may have a `description` (shown under the lesson), `freePreview: true` (anyone can watch
  //   it before buying) and `attachments` (a list of private files to download).
  // Texts are plain writing; leave an empty line between paragraphs.
  courses: [
    {
      slug: "photography-foundations",
      title: "Photography Foundations",
      subtitle: "From auto mode to confident manual shooting",
      description: "Everything you need to take control of your camera. We start with the basics of exposure, then go out on a guided photo walk.\n\nNine short lessons, one assignment, and a certificate at the end.",
      thumbnail: "course-foundations",
      durationMin: 95,
      status: "PUBLISHED",
      dripType: "NO_DRIP",
      sections: [
        {
          title: "Getting started",
          lessons: [
            { type: "VIDEO", title: "Welcome to the course", media: "welcome", freePreview: true, description: "A quick hello and a tour of what we will cover." },
            { type: "TEXT", title: "How this course works", text: "Each section has a short video, a written lesson and a small exercise.\n\nWork through them in order, and share your photos in the community as you go. There are no wrong answers here." },
            { type: "PDF", title: "Your camera checklist", media: "camera-checklist", description: "Print it and keep it in your camera bag." },
          ],
        },
        {
          title: "Exposure",
          lessons: [
            { type: "VIDEO", title: "The exposure triangle", media: "exposure-triangle", attachments: ["exposure-cheatsheet"] },
            { type: "IMAGE", title: "Shutter speed in practice", media: "shutter-speed-examples", description: "The same waterfall at 1/1000, 1/60 and 1 second." },
            { type: "TEXT", title: "Reading the histogram", text: "The histogram shows how many pixels sit at each brightness, from black on the left to white on the right.\n\nA graph piled up against the right edge means lost highlights. Piled against the left means lost shadows. Aim for a shape that fits inside the box." },
          ],
        },
        {
          title: "Your first photo walk",
          lessons: [
            { type: "AUDIO", title: "Photo walk briefing", media: "photo-walk-briefing", description: "Listen to this on your way out of the door." },
            { type: "LINK", title: "Ten ideas for your walk", url: "https://example.com/photo-walk-ideas" },
            { type: "TEXT", title: "Assignment: three photos", text: "Take three photos on your walk: one with a fast shutter, one with a slow shutter and one you simply love.\n\nPost them in the Photo of the week channel and tell us your settings." },
          ],
        },
      ],
    },
    {
      slug: "light-and-composition",
      title: "Light and Composition",
      subtitle: "Make pictures, not just photos",
      description: "Learn how light shapes a picture and how to arrange what is in the frame. New sections open a week apart, so you have time to practise.",
      thumbnail: "course-light",
      durationMin: 120,
      status: "PUBLISHED",
      dripType: "ENROLMENT_DATE",
      sections: [
        {
          title: "Seeing light",
          opensAfterDays: 0,
          lessons: [
            { type: "VIDEO", title: "Hard and soft light", media: "hard-soft-light", freePreview: true },
            { type: "IMAGE", title: "Golden hour, side by side", media: "golden-hour" },
            { type: "TEXT", title: "Notes on light", text: "Soft light comes from a large source close to your subject: a cloudy sky, a window, a white wall.\n\nHard light comes from a small or distant source: the midday sun, a bare bulb. Neither is better. Choose the one that suits your story." },
          ],
        },
        {
          title: "Composition",
          opensAfterDays: 7,
          lessons: [
            { type: "VIDEO", title: "The rule of thirds, and when to break it", media: "rule-of-thirds" },
            { type: "PDF", title: "Composition workbook", media: "composition-workbook" },
            { type: "LINK", title: "Further reading on composition", url: "https://example.com/composition-reading" },
          ],
        },
        {
          title: "Putting it together",
          opensAfterDays: 14,
          lessons: [
            { type: "AUDIO", title: "Recorded critique session", media: "critique-session" },
            { type: "TEXT", title: "Final project", text: "Make a series of five photos that tell one small story using only natural light.\n\nWrite a sentence under each one about the light you chose." },
          ],
        },
      ],
    },
    {
      slug: "smartphone-photography",
      title: "Smartphone Photography in a Weekend",
      subtitle: "Better photos with the camera you already carry",
      description: "A free two-day course for anyone with a phone. No extra gear needed.",
      thumbnail: "course-smartphone",
      durationMin: 40,
      status: "PUBLISHED",
      dripType: "NO_DRIP",
      sections: [
        {
          title: "Day one",
          lessons: [
            { type: "VIDEO", title: "Clean your lens (really)", media: "phone-basics", freePreview: true },
            { type: "PDF", title: "Phone camera settings", media: "phone-settings" },
            { type: "TEXT", title: "Practice: five photos", text: "Take five photos of the same object from five different heights. Which one surprises you?" },
          ],
        },
        {
          title: "Day two",
          lessons: [
            { type: "VIDEO", title: "Editing on your phone", media: "phone-editing" },
            { type: "IMAGE", title: "Before and after", media: "phone-before-after" },
            { type: "AUDIO", title: "A professional's phone kit", media: "phone-kit" },
            { type: "LINK", title: "Free editing apps", url: "https://example.com/free-editing-apps" },
          ],
        },
      ],
    },
    {
      slug: "editing-masterclass",
      title: "Editing Masterclass",
      subtitle: "Coming soon: a complete editing workflow",
      description: "Still being recorded. This draft shows what a course looks like while you build it.",
      thumbnail: null,
      durationMin: null,
      status: "DRAFT",
      dripType: "COMPLETION",
      sections: [
        {
          title: "Workflow",
          lessons: [
            { type: "VIDEO", title: "Importing and culling", media: "editing-import" },
            { type: "TEXT", title: "Colour grading basics", text: "Draft notes: start with white balance, then exposure, then contrast. Colour comes last." },
          ],
        },
        {
          title: "Presets",
          lessons: [
            { type: "PDF", title: "Preset guide", media: "preset-guide" },
            { type: "LINK", title: "Inspiration board", url: "https://example.com/inspiration" },
          ],
        },
      ],
    },
  ],

  // ---------------------------------------------------------------------------------------------------
  // Offers: what people buy. Each offer unlocks one or more courses (listed by slug).
  // type: "ONE_TIME" (paid) or "FREE". price and compareAtPrice (shown struck through) are in rupees.
  // affiliatePercent: what an affiliate earns from a sale of this offer, or null for no affiliates.
  // The order here is the order on the storefront.
  offers: [
    {
      slug: "complete-photography-bundle",
      title: "The Complete Photography Bundle",
      description: "Both full courses together: Photography Foundations and Light and Composition. Save ₹499.",
      courses: ["photography-foundations", "light-and-composition"],
      type: "ONE_TIME",
      price: 2999,
      compareAtPrice: 3498,
      affiliatePercent: 25,
      cover: "offer-bundle",
      successMessage: "Welcome aboard! Start with Photography Foundations.",
    },
    {
      slug: "photography-foundations",
      title: "Photography Foundations",
      description: "Take control of your camera in nine short lessons.",
      courses: ["photography-foundations"],
      type: "ONE_TIME",
      price: 1499,
      compareAtPrice: 1999,
      affiliatePercent: 20,
      cover: "course-foundations",
    },
    {
      slug: "light-and-composition",
      title: "Light and Composition",
      description: "Learn to see and shape light, one week at a time.",
      courses: ["light-and-composition"],
      type: "ONE_TIME",
      price: 1999,
      compareAtPrice: null,
      affiliatePercent: 20,
      cover: "course-light",
    },
    {
      slug: "smartphone-photography-free",
      title: "Smartphone Photography (free)",
      description: "A free weekend course for better phone photos.",
      courses: ["smartphone-photography"],
      type: "FREE",
      price: 0,
      compareAtPrice: null,
      affiliatePercent: null,
      cover: "course-smartphone",
    },
  ],

  // ---------------------------------------------------------------------------------------------------
  // Coupons. Use percentOff OR amountOff (rupees). offers: "all", or a list of offer slugs.
  // uses: how many of the sample sales used this coupon. maxUses: null for no limit.
  // expiresInDays: days after the reset that it stops working, or null for never.
  coupons: [
    { code: "WELCOME20", percentOff: 20, offers: "all", uses: 5, maxUses: 100, expiresInDays: null },
    { code: "BUNDLE500", amountOff: 500, offers: ["complete-photography-bundle"], uses: 3, maxUses: 25, expiresInDays: 30 },
  ],

  // ---------------------------------------------------------------------------------------------------
  // Certificates, one per course. title: up to 60 characters ("<br>" starts a new line).
  // body: up to 240 characters. design: "violet", "midnight", "gold", "modern" or "mint".
  certificates: [
    { course: "photography-foundations", title: "Certificate<br>of Completion", body: "has completed Photography Foundations and can confidently shoot in manual mode.", design: "violet" },
    { course: "light-and-composition", title: "Certificate<br>of Achievement", body: "has completed Light and Composition, including the final natural-light project.", design: "gold" },
    { course: "smartphone-photography", title: "Weekend<br>Photographer", body: "has completed Smartphone Photography in a Weekend.", design: "mint" },
  ],

  // ---------------------------------------------------------------------------------------------------
  // The sample students (40 of them). Each gets a made-up address on the demo domain, never a real one.
  students: [
    "Aarav Sharma", "Ananya Iyer", "Vihaan Gupta", "Diya Nair", "Arjun Reddy",
    "Isha Patel", "Kabir Mehta", "Saanvi Joshi", "Reyansh Kulkarni", "Meher Bansal",
    "Aditya Rao", "Kavya Menon", "Rohan Desai", "Tara Pillai", "Yash Agarwal",
    "Nisha Verma", "Dev Malhotra", "Pooja Chatterjee", "Ishaan Bhat", "Riya Sen",
    "Kunal Shetty", "Aisha Khan", "Manav Arora", "Sneha Mukherjee", "Varun Saxena",
    "Lakshmi Krishnan", "Neel Thakur", "Priya Dubey", "Siddharth Jain", "Zara Ahmed",
    "Harsh Vardhan", "Anika Bose", "Omkar Patil", "Fatima Shaikh", "Nikhil Chopra",
    "Shreya Ghosh", "Aryan Kapoor", "Gauri Deshpande", "Rahul Mishra", "Tanvi Hegde",
  ],

  // ---------------------------------------------------------------------------------------------------
  // The student account visitors log in as. They own every published course, have finished some
  // lessons, and have finished the whole of `finishes` (so they hold that course's certificate).
  demoStudent: {
    name: "Riya Kapoor",
    // What they bought, and how long ago. Light and Composition opens a section a week, so buying the
    // bundle 10 days ago leaves its last section still locked: a nice way to show drip.
    buys: [
      { offer: "smartphone-photography-free", daysAgo: 30 },
      { offer: "complete-photography-bundle", daysAgo: 10 },
    ],
    lessonsDone: { "photography-foundations": 5, "light-and-composition": 2 },
    finishes: "smartphone-photography",
  },

  // ---------------------------------------------------------------------------------------------------
  // Sample sales, spread over the last `overDays` days (more of them recently, so the chart grows).
  //   paidOrders:     sales of the paid offers
  //   freeJoins:      students who joined the free offer
  //   refundedOrders: sales that were refunded afterwards
  sales: { paidOrders: 46, freeJoins: 22, refundedOrders: 2, overDays: 90 },

  // ---------------------------------------------------------------------------------------------------
  // Community. `feed` is the main feed. Channels sit in groups; a channel has a feed (`posts`), a chat
  // (`messages`), or both. Emojis must be one of: 💬 👋 🎯 🏆 🎉 🔥 💡 📚 🎓 🤝 ❓ 📣 🎁 💎 ⭐ 🌱 🧠 💪 🚀 ❤️ 📝 🎬 🛠️ 🌍
  // A post: body, daysAgo, likes and views (how many students), comments, and optional `pinned: true`
  // and `images` (public pictures). Names of channels and groups: up to 20 characters.
  community: {
    feed: [
      {
        body: "Welcome to the Northlight community! Introduce yourself below: where are you from, and what do you love to photograph?",
        daysAgo: 60,
        pinned: true,
        likes: 24,
        views: 38,
        comments: [
          { from: "Ananya Iyer", text: "Hi all! Ananya from Chennai. Mostly street photography and my very patient cat." },
          { from: "Arjun Reddy", text: "Arjun here, Hyderabad. Trying to get better at portraits of my family." },
          { from: "Meher Bansal", text: "Hello from Pune! Landscapes whenever I can get out of the city." },
          { from: "creator", text: "So lovely to meet you all. Can't wait to see your photo walks!" },
        ],
      },
      {
        body: "Live Q&A this Saturday at 11 am. Bring your questions about exposure and your trickiest photos.",
        daysAgo: 5,
        likes: 15,
        views: 30,
        comments: [
          { from: "Kabir Mehta", text: "I'll be there. Can we talk about shooting indoors at night?" },
          { from: "creator", text: "Yes, that's first on the list." },
        ],
      },
      {
        body: "Quick tip: before any photo walk, set your camera back to your usual settings. Half of my missed shots in the early years were because I forgot I had left it on a 30 second exposure!",
        daysAgo: 2,
        likes: 18,
        views: 27,
        images: ["post-tip"],
        comments: [{ from: "Tara Pillai", text: "Guilty of this exact thing last weekend." }],
      },
    ],
    groups: [
      {
        name: "Learn together",
        channels: [
          {
            name: "Introductions",
            emoji: "👋",
            posts: [
              {
                body: "New here? Say hello and share one photo you are proud of.",
                daysAgo: 45,
                likes: 12,
                views: 25,
                comments: [
                  { from: "Isha Patel", text: "Hello! Here's my favourite sunset from Goa." },
                  { from: "Rohan Desai", text: "Hi everyone, beginner here and loving the first course." },
                ],
              },
            ],
          },
          {
            name: "Photo of the week",
            emoji: "🏆",
            posts: [
              {
                body: "This week's theme: reflections. Puddles, windows, sunglasses, anything goes. Post your best one in the chat!",
                daysAgo: 3,
                likes: 20,
                views: 33,
                comments: [{ from: "Diya Nair", text: "Love this theme. Off to find some puddles." }],
              },
            ],
            // The channel's chat, oldest first. from: a student's name, "creator" or "demo student".
            messages: [
              { from: "Vihaan Gupta", text: "Shot a reflection in a shop window this morning, posting soon." },
              { from: "Kavya Menon", text: "Does a reflection in a spoon count? 😄" },
              { from: "creator", text: "Absolutely it counts!" },
              { from: "demo student", text: "Trying the puddle idea after the rain today." },
              { from: "Aditya Rao", text: "Here's mine from the lake at sunrise." },
            ],
          },
        ],
      },
      {
        name: "Announcements",
        channels: [
          {
            name: "Live sessions",
            emoji: "📣",
            studentsCanWrite: false, // only the creator writes in this chat
            messages: [
              { from: "creator", text: "The recording of last week's live critique is now in Light and Composition." },
              { from: "creator", text: "Next live session: Saturday, 11 am. See you there!" },
            ],
          },
        ],
      },
    ],
    // Links shown in the community menu (https only, titles up to 40 characters).
    links: [{ title: "Monthly photo challenge", url: "https://example.com/photo-challenge" }],
    // Private conversations between the creator and one student, oldest message first.
    conversations: [
      {
        with: "demo student",
        daysAgo: 4,
        messages: [
          { from: "student", text: "Hi Meera! Is it okay to do the photo walk assignment with my phone?" },
          { from: "creator", text: "Of course. The ideas are the same, whatever camera you use." },
          { from: "student", text: "Thank you, that's a relief!" },
        ],
      },
      {
        with: "Nisha Verma",
        daysAgo: 8,
        messages: [
          { from: "student", text: "I can't find the composition workbook, where is it?" },
          { from: "creator", text: "It's in the Composition section, which opens a week after you join." },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------------------------------------------
  // Points and badges. Students earn points for finishing lessons, liking and commenting; the creator
  // can also add points by hand (`manualPoints`).
  // pointIcon: "star", "bolt", "trophy", "flame", "gem" or "coin". pointName: up to 6 characters.
  // Badge icons: "bronze", "silver", "gold", "emerald", "sapphire", "amethyst", "ruby" or "obsidian".
  // A badge is earned automatically at `threshold` points.
  gamification: {
    settings: {
      pointName: "XP",
      pointIcon: "star",
      showLeaderboard: true,
      dailyPoints: 5,
      likePoints: 1,
      commentPoints: 2,
      lessonPoints: 10,
      progressPoints: 5,
      completionPoints: 100,
    },
    badges: [
      { name: "First steps", icon: "bronze", threshold: 30 },
      { name: "Keen eye", icon: "silver", threshold: 120 },
      { name: "Golden hour", icon: "gold", threshold: 250 },
      { name: "Master of light", icon: "sapphire", threshold: 400 },
    ],
    manualPoints: [
      { student: "Ananya Iyer", points: 50 }, // e.g. for winning a photo challenge
      { student: "demo student", points: 20 },
    ],
  },

  // ---------------------------------------------------------------------------------------------------
  // Questions students asked under a lesson (by lesson title), with replies.
  // A reply's `from` is "creator" or "student" (the person who asked).
  questions: [
    {
      lesson: "The exposure triangle",
      from: "Rohan Desai",
      daysAgo: 12,
      title: "Which setting should I change first?",
      body: "When my photo is too dark, should I open the aperture or slow the shutter first?",
      replies: [
        { from: "creator", text: "Start with what matters most for the picture. Moving subject: keep the shutter fast and open the aperture. Still subject: slow the shutter." },
        { from: "student", text: "That makes sense, thank you!" },
      ],
    },
    {
      lesson: "Reading the histogram",
      from: "Isha Patel",
      daysAgo: 6,
      title: "Histogram touching both edges",
      body: "My sunset histogram touches both the left and the right edge. Is that bad?",
      replies: [{ from: "creator", text: "Not always. A high-contrast scene can do that. Try a second shot slightly darker and compare." }],
    },
    {
      lesson: "Hard and soft light",
      from: "demo student",
      daysAgo: 3,
      title: "Is window light soft or hard?",
      body: "",
      replies: [],
    },
  ],

  // ---------------------------------------------------------------------------------------------------
  // Automatic emails that are switched on, with their standard wording. (Demo emails never reach anyone.)
  // Any of: "PURCHASE_CONFIRMATION", "PURCHASE_DROPOFF", "NOT_STARTED", "COME_BACK", "COURSE_COMPLETED".
  automations: { enabled: ["PURCHASE_CONFIRMATION", "NOT_STARTED", "COURSE_COMPLETED"] },

  // ---------------------------------------------------------------------------------------------------
  // Affiliates: students who promote the school with their own link (?ref=CODE).
  // code: 4 to 20 capital letters or digits. sales: how many sample sales came through them.
  // clicks: link visits over the sales period. paidOut: rupees the creator already paid them.
  affiliates: [
    { student: "Kabir Mehta", code: "KABIR", sales: 4, clicks: 60, paidOut: 500 },
    { student: "Lakshmi Krishnan", code: "LAKSHMI", sales: 2, clicks: 25, paidOut: 0 },
  ],

  // ---------------------------------------------------------------------------------------------------
  // The storefront's rows, top to bottom. "ALL_OFFERS" is the row with every offer; "OFFERS_GROUP" is a
  // named row of chosen offers. layout: "CARDS" (a sideways row) or "LIST" (one per line).
  storefront: {
    sections: [
      { kind: "OFFERS_GROUP", title: "Start here", offers: ["smartphone-photography-free", "photography-foundations"], layout: "CARDS" },
      { kind: "ALL_OFFERS", title: "All courses", layout: "LIST" },
    ],
  },
};
