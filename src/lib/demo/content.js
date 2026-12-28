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
// WRITING A TEXT LESSON
//   Text lessons are written between `backticks` in LESSON_TEXTS just below, and a lesson points at one with
//   `text: LESSON_TEXTS.someName`. Leave an empty line between blocks. A few marks give formatting, which
//   creators then see and edit in the course editor like any lesson they wrote themselves:
//       ## A heading            ### A smaller heading
//       - a bullet point        1. a numbered step
//       **bold words**          *italic words*
//
// Every name, address and text below is made up.
// =====================================================================================================

const LESSON_TEXTS = {
  howThisCourseWorks: `
    ## Welcome, and how to get the most from this course

    This course takes you from shooting in auto mode to making deliberate choices about every photo you take. It is built for beginners, but if you have owned a camera for years and never left auto, you are in exactly the right place.

    ### How each section works

    Every section follows the same rhythm, so you always know what comes next:

    1. **Watch** a short video that explains one idea, with real examples.
    2. **Read** the written lesson. It covers the same idea in more depth and is easy to come back to later.
    3. **Practise** with a small exercise. This is where the learning actually happens.

    Plan on about an hour a week. Most students finish in three to four weeks, but there is no deadline. Your access never expires.

    ### What you need

    - Any camera with a manual (M) or shutter-priority (S or Tv) mode. A phone with a "Pro" mode works too.
    - A charged battery and an empty memory card.
    - The **camera checklist** in the next lesson. Print it and keep it in your bag.

    ### Share as you go

    Post your practice photos in the **Photo of the week** channel in the community. Feedback from other students is one of the fastest ways to improve, and I read every post myself.

    If you get stuck, use the **Questions** tab under any lesson. Ask anything. There are no silly questions here, only photos you have not taken yet.

    When you complete every lesson, you will receive a **certificate** you can download and share.
  `,

  readingTheHistogram: `
    ## Reading the histogram

    The screen on the back of your camera lies. In bright sunshine it looks too dark; at night it looks too bright. The **histogram** does not lie, and learning to read it takes about five minutes.

    ### What the graph shows

    The histogram is a graph of every pixel in your photo, sorted by brightness:

    - The **left edge** is pure black.
    - The **right edge** is pure white.
    - The **height** at any point shows how many pixels have that brightness.

    It does not show *where* things are in the frame, only how much of the photo is dark, middle or bright.

    ### The three shapes to recognise

    1. **Piled against the right edge.** Highlights are "clipped": parts of the sky or a white shirt have turned to pure white with no detail. You cannot recover them later. Use a faster shutter speed or lower your ISO.
    2. **Piled against the left edge.** Shadows are clipped to pure black. Sometimes that is the look you want; if not, open the aperture or slow the shutter down.
    3. **A hill that fits inside the box.** Every tone has detail. This is a safe exposure you can edit freely later.

    ### There is no "perfect" histogram

    A photo of a black cat on a dark sofa *should* sit to the left. A snowy landscape *should* sit to the right. Check the edges, not the middle: as long as nothing important is crushed against either side, your exposure is fine.

    ### Turn it on

    Most cameras hide the histogram by default. Look for **Display** or **Info** in your playback menu and switch on the view with the graph. On a phone, the Pro or Manual mode usually has a histogram option in its settings.

    **Try it now:** take the same photo three times, once too dark, once too bright and once just right, and compare the three histograms.
  `,

  photoWalkAssignment: `
    ## Assignment: three photos from your walk

    Time to put shutter speed to work. Go for a walk of about thirty minutes, anywhere you like: your street, a market, a park, a railway platform. Bring your camera in **shutter priority** (S or Tv) mode.

    ### Your three photos

    1. **Freeze the motion.** Find something moving (a cyclist, a splash of water, a bird taking off) and use a fast shutter of **1/500 or faster**. Every detail should be sharp.
    2. **Show the motion.** Find something that moves in a steady line, like traffic, a fountain or a swing. Use a slow shutter of **1/15 or slower**, and brace your camera against a wall or railing so everything that is still stays sharp.
    3. **One you simply love.** Any setting, any subject. Trust your eye.

    ### How to share them

    Post all three in the **Photo of the week** channel. Under each photo, write:

    - the shutter speed, aperture and ISO you used
    - one sentence about why you chose those settings
    - what you would do differently next time

    ### Tips before you head out

    - Fast shutters need lots of light. If your photo comes out dark, raise the ISO.
    - Slow shutters in daylight can turn everything white. Try again in the shade, or wait until evening.
    - Take more photos than you think you need. Professionals keep about one in twenty.

    This is not a test. The aim is to *feel* the difference shutter speed makes. Comment on at least two other students' photos while you are there.
  `,

  notesOnLight: `
    ## Notes on light

    Photography literally means "drawing with light". Before you think about your subject, look at the light falling on it. It decides the mood of the picture more than anything else.

    ### Soft light

    Soft light comes from a source that is **large compared with your subject**, or very close to it:

    - an overcast sky
    - a big window with no direct sun coming through
    - sunlight bouncing off a white wall

    Shadows are gentle, with soft edges. Skin looks smooth, colours look rich and details are clear. Soft light is the easy choice for portraits, food and products.

    ### Hard light

    Hard light comes from a source that is **small or far away**:

    - the midday sun on a clear day
    - a bare bulb or a phone torch
    - a spotlight on a stage

    Shadows are dark, with crisp edges. Textures stand out, contrast is strong and the mood is dramatic. Hard light is great for architecture, bold portraits and anything with interesting shapes.

    ### Neither is better

    The question is never "which light is good?" but "which light tells my story?". A calm portrait of a grandmother suits a soft window light. A street photo full of tension can come alive in hard afternoon sun.

    ### How to change the light you have

    1. **Move your subject.** Step into open shade for soft light, or out of it for hard light.
    2. **Move yourself.** Shooting towards the light (backlight) gives glowing edges; shooting with the light behind you gives flat, even colour.
    3. **Change the time.** The hour after sunrise and before sunset, the *golden hour*, gives warm, low, soft light almost everywhere.
    4. **Add a bounce.** A white card, a sheet of paper or a steel plate can fill in a dark shadow.

    **This week:** photograph the same object at three different times of day, without moving it. Compare the shadows.
  `,

  finalProject: `
    ## Final project: a small story in natural light

    This project brings together everything in the course. Take your time with it: most students spend a week or two.

    ### The brief

    Make a series of **five photos** that tell one small story, using **only natural light**. No flash, no lamps.

    The story can be tiny. Ideas from past students:

    - making morning chai, from the first boil to the last sip
    - a neighbourhood shop opening its shutters
    - a plant on a windowsill across one day
    - a friend getting ready for a wedding

    ### What to aim for

    1. **An opening photo** that sets the scene and shows where we are.
    2. **Three middle photos** that move the story along. Mix wide shots and close details.
    3. **A closing photo** that feels like an ending.

    Keep the look consistent: similar light, a similar colour feel and a similar edit across all five.

    ### Write one line under each photo

    For each photo, write a sentence about **the light you chose and why**. For example: *"Side light from the kitchen window, to show the steam rising."*

    ### How it is reviewed

    Post your series in the community. I will review every project in the next live critique session, looking at:

    - **Story:** do the five photos belong together?
    - **Light:** was it chosen on purpose?
    - **Composition:** is each frame clear about what matters?

    Finishing this project completes the course and unlocks your certificate. Good luck, and enjoy it.
  `,

  practiceFivePhotos: `
    ## Practice: one object, five heights

    Most phone photos are taken from the same place: standing up, phone at chest height. Simply changing your height changes the whole picture.

    ### The exercise

    Choose one everyday object, such as a cup, a shoe, a plant or a bicycle, and photograph it from five heights:

    1. **Ground level.** Lie down or rest the phone on the floor. The object looks big and important.
    2. **Knee height.** A child's view, and one we rarely see in photos.
    3. **Eye level.** Your usual photo. Keep it for comparison.
    4. **Above your head.** Hold the phone up high and look down at an angle.
    5. **Straight down.** Directly above, looking flat onto the object. This is the classic "flat lay".

    ### Look at them side by side

    Open all five in your gallery and ask yourself:

    - Which one makes the object look strongest?
    - Which one has the cleanest background?
    - Which one surprised you?

    Most people find their favourite is *not* the eye-level shot.

    ### Tips

    - Tap the screen on your object before each photo so the focus and brightness are right.
    - Turn on the **grid** in your camera settings. It helps keep lines straight.
    - Clean your lens first. A thumbprint makes every photo look hazy.

    Share your favourite of the five in the community and say which height it was taken from.
  `,

  colourGradingBasics: `
    ## Colour grading basics (draft)

    *Draft: the video for this lesson is still being recorded. Notes so far.*

    Colour grading is the last step of an edit, not the first. Fix the technical problems first, then make it beautiful.

    ### The order that works

    1. **White balance.** Make whites look white. Use the eyedropper on something that should be neutral grey or white.
    2. **Exposure.** Set the overall brightness. Watch the histogram, not the screen.
    3. **Contrast.** Adjust highlights, shadows, whites and blacks until the photo has depth.
    4. **Colour.** Only now: shift hues, saturation and tones to set the mood.

    ### Ideas to cover in the video

    - Warm highlights with cool shadows: the "cinematic" look, and how not to overdo it
    - Keeping skin tones natural while changing everything else
    - Building a look once and saving it as a preset

    ### Still to decide

    - Show this in Lightroom or in a free app?
    - Add a practice file to download?
  `,
};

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
  //   TEXT lessons have `text` (written in LESSON_TEXTS at the top of this file); LINK lessons have `url`.
  //   Any lesson may have a `description` (shown under the lesson), `freePreview: true` (anyone can watch
  //   it before buying) and `attachments` (a list of private files to download).
  // Other texts (descriptions and so on) are plain writing; leave an empty line between paragraphs.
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
            { type: "TEXT", title: "How this course works", text: LESSON_TEXTS.howThisCourseWorks },
            { type: "PDF", title: "Your camera checklist", media: "camera-checklist", description: "Print it and keep it in your camera bag." },
          ],
        },
        {
          title: "Exposure",
          lessons: [
            { type: "VIDEO", title: "The exposure triangle", media: "exposure-triangle", attachments: ["exposure-cheatsheet"] },
            { type: "IMAGE", title: "Shutter speed in practice", media: "shutter-speed-examples", description: "The same waterfall at 1/1000, 1/60 and 1 second." },
            { type: "TEXT", title: "Reading the histogram", text: LESSON_TEXTS.readingTheHistogram },
          ],
        },
        {
          title: "Your first photo walk",
          lessons: [
            { type: "AUDIO", title: "Photo walk briefing", media: "photo-walk-briefing", description: "Listen to this on your way out of the door." },
            { type: "LINK", title: "Ten ideas for your walk", url: "https://example.com/photo-walk-ideas" },
            { type: "TEXT", title: "Assignment: three photos", text: LESSON_TEXTS.photoWalkAssignment },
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
            { type: "TEXT", title: "Notes on light", text: LESSON_TEXTS.notesOnLight },
            {
              type: "ASSIGNMENT",
              title: "Quiz: reading the light",
              // Answers in `submissions` follow the order of the questions: option numbers (from 0), or written text.
              // A submission with `marks` has had its written answer marked; one without waits for the creator.
              assignment: {
                description: "Four quick questions on what you have just learnt. One asks you to write a few lines, and you can try again.",
                passPercent: 60,
                questions: [
                  {
                    type: "single",
                    text: "Which of these gives the softest light on a face?",
                    marks: 1,
                    options: [{ text: "A bare bulb across the room" }, { text: "A large window with a thin curtain", correct: true }, { text: "The midday sun" }, { text: "A phone torch" }],
                  },
                  {
                    type: "multiple",
                    text: "What can you expect in the hour before sunset? Pick all that apply.",
                    marks: 2,
                    options: [{ text: "Warmer colours", correct: true }, { text: "Longer shadows", correct: true }, { text: "Light from straight overhead" }, { text: "Harsher contrast than at noon" }],
                  },
                  {
                    type: "single",
                    text: "You want to show the texture of an old wooden door. Where should the light come from?",
                    marks: 1,
                    options: [{ text: "From behind the camera" }, { text: "From the side", correct: true }, { text: "From behind the door" }],
                  },
                  { type: "subjective", text: "Describe the light where you are sitting right now. Where is it coming from, and is it hard or soft?", marks: 2 },
                ],
                submissions: [
                  { from: "Ananya Iyer", daysAgo: 1, answers: [[1], [0, 1], [1], "A window on my left with a white curtain. The shadow under my hand fades out slowly, so I would call it soft."] },
                  {
                    from: "Kabir Mehta",
                    daysAgo: 3,
                    answers: [[1], [0, 1], [0], "A single tube light above the desk. The shadows are quite sharp, so it is fairly hard."],
                    marks: 2,
                    feedback: "Good observation. Look again at the door question: light from the side is what brings out texture.",
                  },
                ],
              },
            },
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
            { type: "TEXT", title: "Final project", text: LESSON_TEXTS.finalProject },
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
            { type: "TEXT", title: "Practice: five photos", text: LESSON_TEXTS.practiceFivePhotos },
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
            { type: "TEXT", title: "Colour grading basics", text: LESSON_TEXTS.colourGradingBasics },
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
  // Comments under a lesson (by lesson title), shown below the Description tab. `from` is a student's
  // name, "creator" or "demo student". `unread: true` shows it as new on the creator's Comments tab.
  lessonComments: [
    {
      lesson: "Hard and soft light",
      from: "Ananya Iyer",
      daysAgo: 8,
      text: "The side by side with the window and the bare bulb finally made this click for me.",
      replies: [{ from: "creator", text: "So glad! Try the same thing with one face and move it around the window." }],
    },
    {
      lesson: "Hard and soft light",
      from: "Kabir Mehta",
      daysAgo: 4,
      text: "Can I soften a harsh lamp with a white bedsheet, or does it have to be a proper diffuser?",
      replies: [
        { from: "creator", text: "A white sheet works well. Just keep it a safe distance from a hot bulb." },
        { from: "Kabir Mehta", text: "Tried it tonight, huge difference. Thank you!" },
      ],
    },
    { lesson: "Hard and soft light", from: "Diya Nair", daysAgo: 1, unread: true, text: "Watching this twice. I never noticed how sharp my shadows were at noon.", replies: [] },
    {
      lesson: "Golden hour, side by side",
      from: "demo student",
      daysAgo: 2,
      unread: true,
      text: "The second picture feels so much warmer. Was that only the time of day?",
      replies: [],
    },
    {
      lesson: "The exposure triangle",
      from: "Meher Bansal",
      daysAgo: 7,
      text: "I paused and tried each setting on my camera as you went. Best way to learn it.",
      replies: [{ from: "creator", text: "That's exactly how I hoped people would use this one." }],
    },
    { lesson: "Welcome to the course", from: "Arjun Reddy", daysAgo: 11, text: "Excited to start. Hoping to take better photos of my family.", replies: [] },
    {
      lesson: "Clean your lens (really)",
      from: "Tara Pillai",
      daysAgo: 5,
      text: "I laughed, then cleaned my phone lens, and every photo since looks better.",
      replies: [{ from: "creator", text: "It's the cheapest upgrade there is!" }],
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
  // Leads: people who asked about the school but have not bought. They are given to the demo creator or left unassigned.
  // email: the part before @ (the demo address is added). phone: digits (made-up numbers). daysAgo: when the lead arrived.
  // status: NEW, CONTACTED, NO_ANSWER, FOLLOW_UP, INTERESTED, PAYMENT_PENDING, CONVERTED, LOST or JUNK.
  // mine: given to the demo creator. followUpInDays: when the next call is due (negative: it is overdue); leave out for none.
  // calls: what the calls were, newest last. outcome: CONNECTED, INTERESTED, CALL_BACK, NO_ANSWER, BUSY, NOT_INTERESTED or WRONG_NUMBER.
  leads: [
    { name: "Ritika Sharma", email: "ritika.sharma", phone: "9000000101", source: "Instagram", interest: "Photography Foundations", message: "Is this course good for a complete beginner? I only have a phone camera.", tags: ["Hot", "Parent call"], daysAgo: 1, status: "NEW", mine: true },
    { name: "Manish Kulkarni", email: "manish.kulkarni", phone: "9000000102", source: "Website", interest: "Light and Composition", message: "Do you give a certificate at the end?", tags: ["Warm"], daysAgo: 1, status: "NEW", mine: false },
    { name: "Farah Khan", email: "farah.khan", phone: "9000000103", source: "Facebook ad", interest: "The Complete Photography Bundle", message: "", tags: ["Facebook ad"], daysAgo: 2, status: "NEW", mine: true },
    { name: "Sandeep Nair", email: "sandeep.nair", phone: "9000000104", source: "Webinar", interest: "Photography Foundations", message: "Joined your live class. Please send the course details.", tags: ["Webinar", "Hot"], daysAgo: 3, status: "INTERESTED", mine: true, notes: "Wants to start this month. Send the payment link on WhatsApp.", followUpInDays: 0, calls: [{ daysAgo: 2, outcome: "INTERESTED", note: "Liked the sample lessons. Will decide after talking to his wife.", minutes: 6 }] },
    { name: "Priya Menon", email: "priya.menon", phone: "9000000105", source: "Instagram", interest: "Smartphone Photography", message: "", tags: ["Warm"], daysAgo: 4, status: "FOLLOW_UP", mine: true, followUpInDays: -1, calls: [{ daysAgo: 3, outcome: "CALL_BACK", note: "Busy at work. Asked to call back after 6 pm.", minutes: 1 }] },
    { name: "Arvind Patel", email: "arvind.patel", phone: "9000000106", source: "Referral", interest: "The Complete Photography Bundle", message: "My friend finished your course and recommended it.", tags: ["Referral", "Hot"], daysAgo: 5, status: "PAYMENT_PENDING", mine: true, notes: "Will pay on the 1st when salary comes.", followUpInDays: 2, calls: [{ daysAgo: 4, outcome: "CONNECTED", note: "Explained the bundle price.", minutes: 8 }, { daysAgo: 1, outcome: "INTERESTED", note: "Ready. Says he will pay this week.", minutes: 4 }] },
    { name: "Neha Joshi", email: "neha.joshi", phone: "9000000107", source: "Website", interest: "Photography Foundations", message: "Can I pay in two parts?", tags: ["Parent call"], daysAgo: 6, status: "CONTACTED", mine: false, calls: [{ daysAgo: 5, outcome: "CONNECTED", note: "Told her the fee is one payment. She will think.", minutes: 5 }] },
    { name: "Rahul Verma", email: "rahul.verma", phone: "9000000108", source: "Facebook ad", interest: "Light and Composition", message: "", tags: ["Facebook ad", "Cold"], daysAgo: 7, status: "NO_ANSWER", mine: true, followUpInDays: -2, calls: [{ daysAgo: 6, outcome: "NO_ANSWER", note: "", minutes: null }, { daysAgo: 4, outcome: "NO_ANSWER", note: "Phone rang, nobody picked up.", minutes: null }] },
    { name: "Kavita Reddy", email: "kavita.reddy", phone: "9000000109", source: "Webinar", interest: "Photography Foundations", message: "", tags: ["Webinar", "Warm"], daysAgo: 8, status: "INTERESTED", mine: true, followUpInDays: 1, calls: [{ daysAgo: 7, outcome: "INTERESTED", note: "Asked about the live sessions. Sent the syllabus.", minutes: 9 }] },
    { name: "Imran Sheikh", email: "imran.sheikh", phone: "9000000110", source: "Instagram", interest: "Smartphone Photography", message: "Is it really free?", tags: ["Instagram"], daysAgo: 9, status: "CONVERTED", mine: true, notes: "Took the free course, then bought the bundle.", calls: [{ daysAgo: 8, outcome: "INTERESTED", note: "Signed up for the free course.", minutes: 5 }] },
    { name: "Divya Iyer", email: "divya.iyer", phone: "9000000111", source: "Website", interest: "The Complete Photography Bundle", message: "I run a small bakery and want better product photos.", tags: ["Business owner", "Hot"], daysAgo: 10, status: "CONTACTED", mine: true, followUpInDays: 3, calls: [{ daysAgo: 9, outcome: "CONNECTED", note: "Wants food photography tips. Told her about lesson 4.", minutes: 7 }] },
    { name: "Vikram Singh", email: "vikram.singh", phone: "9000000112", source: "Referral", interest: "Light and Composition", message: "", tags: ["Referral"], daysAgo: 11, status: "LOST", mine: false, notes: "Bought a different course elsewhere.", calls: [{ daysAgo: 10, outcome: "NOT_INTERESTED", note: "Already joined another academy.", minutes: 2 }] },
    { name: "Anjali Gupta", email: "anjali.gupta", phone: "9000000113", source: "Instagram", interest: "Photography Foundations", message: "", tags: ["Warm", "Instagram"], daysAgo: 12, status: "FOLLOW_UP", mine: true, followUpInDays: 0, calls: [{ daysAgo: 11, outcome: "CALL_BACK", note: "Asked to call after her exams.", minutes: 2 }, { daysAgo: 5, outcome: "CALL_BACK", note: "Exams done. Call again today.", minutes: 1 }] },
    { name: "Test User", email: "test.user", phone: "9000000114", source: "Website", interest: "", message: "asdf", tags: [], daysAgo: 13, status: "JUNK", mine: false, calls: [{ daysAgo: 12, outcome: "WRONG_NUMBER", note: "Wrong number.", minutes: null }] },
    { name: "Sneha Bhatt", email: "sneha.bhatt", phone: "9000000115", source: "Webinar", interest: "The Complete Photography Bundle", message: "Loved the webinar!", tags: ["Webinar", "Hot", "Parent call"], daysAgo: 14, status: "PAYMENT_PENDING", mine: true, followUpInDays: -3, calls: [{ daysAgo: 13, outcome: "INTERESTED", note: "Will pay after speaking to her father.", minutes: 6 }, { daysAgo: 6, outcome: "CALL_BACK", note: "Father agreed. Waiting for the payment.", minutes: 3 }] },
    { name: "Karan Malhotra", email: "karan.malhotra", phone: "9000000116", source: "Facebook ad", interest: "Smartphone Photography", message: "", tags: ["Facebook ad"], daysAgo: 16, status: "NEW", mine: false },
    { name: "Lata Pillai", email: "lata.pillai", phone: "9000000117", source: "Website", interest: "Light and Composition", message: "Do I need a DSLR for this?", tags: ["Cold"], daysAgo: 18, status: "CONTACTED", mine: false, calls: [{ daysAgo: 17, outcome: "CONNECTED", note: "No DSLR needed. She will start with the free course.", minutes: 4 }] },
    { name: "Gaurav Mishra", email: "gaurav.mishra", phone: "9000000118", source: "Referral", interest: "Photography Foundations", message: "", tags: ["Referral", "Warm"], daysAgo: 20, status: "NO_ANSWER", mine: true, followUpInDays: 1, calls: [{ daysAgo: 19, outcome: "BUSY", note: "Said he was in a meeting.", minutes: null }] },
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
  // ---------------------------------------------------------------------------------------------------
  // Workshops: live sessions for the buyers of chosen offers. The demo uses a custom meeting link (no Zoom account),
  // and the link is only an example, so nobody can really join.
  // startsInDays: when the first session is (negative: it already happened), at "time" India time.
  // recurrence: null for one session, or { frequency: "DAILY" | "WEEKLY", interval, count } (weekly repeats on the
  // first session's weekday). offers: offer slugs whose buyers may join. upsell: an offer slug shown afterwards, or null.
  workshops: [
    {
      title: "Live class: portraits in natural light",
      description: "Bring your camera and a window. We will shoot portraits together, and I will answer your questions about light as we go.",
      offers: ["complete-photography-bundle", "light-and-composition"],
      upsell: null,
      startsInDays: 4,
      time: "19:00",
      durationMin: 90,
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      recurrence: null,
    },
    {
      title: "Weekend photo walk (4 weeks)",
      description: "A guided walk once a week. Each week has a theme (street, nature, architecture, people) and a short review of your best frames.",
      offers: ["complete-photography-bundle", "photography-foundations", "light-and-composition"],
      upsell: null,
      startsInDays: 6,
      time: "07:30",
      durationMin: 120,
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      recurrence: { frequency: "WEEKLY", interval: 1, count: 4 },
    },
    {
      title: "Editing sprint: four evenings of Lightroom",
      description: "Four short evenings on editing: culling, colour, black and white and a finished set. Sessions you miss are not recorded, so join live.",
      offers: ["complete-photography-bundle", "photography-foundations"],
      upsell: "light-and-composition",
      startsInDays: -1,
      time: "20:00",
      durationMin: 60,
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      recurrence: { frequency: "DAILY", interval: 1, count: 4 },
    },
  ],

  // ---------------------------------------------------------------------------------------------------
  // WhatsApp automation, shown as if the school had connected a number. Nothing is ever sent (the demo school never
  // sends, and the number is made up); the pages only show these rows.
  // templates: kind is an event (see src/lib/whatsapp-meta.js) or "imported" for one made in WhatsApp Manager.
  // status: APPROVED, PENDING or REJECTED. Use {{name}}-style blanks that the event has.
  // enabled: events switched on (each needs an APPROVED template of its own kind). sent: messages sent per event.
  whatsapp: {
    number: { phone: "+91 90000 00100", verifiedName: "Northlight Photography" },
    profile: {
      about: "Photography courses and live classes",
      description: "Learn photography step by step with Northlight Photography: short video lessons, live classes and a friendly community.",
      address: "Pune, India",
      email: "hello@northlight.example",
      websites: ["https://northlight.example"],
      vertical: "EDU",
    },
    templates: [
      { kind: "PURCHASE_CONFIRMATION", name: "purchase_confirmed", category: "UTILITY", status: "APPROVED", buttonText: "Start learning", buttonUrl: "https://northlight.example/learn", body: "Hi {{name}}, thank you for joining {{offer}} at {{creator}}! Your payment of {{amount}} is confirmed. You can start right away from your student page." },
      { kind: "COURSE_COMPLETED", name: "course_completed", category: "UTILITY", status: "APPROVED", body: "Congratulations {{name}}! You have finished {{course}}. Well done from all of us at {{creator}}." },
      { kind: "CERTIFICATE_READY", name: "certificate_ready", category: "UTILITY", status: "APPROVED", body: "Hi {{name}}, your certificate for {{course}} is ready. Open it here and share it with pride: {{link}} Congratulations!" },
      { kind: "WORKSHOP_REMIND_24H", name: "workshop_tomorrow", category: "UTILITY", status: "APPROVED", body: "Hi {{name}}, {{workshop}} is tomorrow, {{date}} at {{time}} ({{duration}}). Join here when it starts: {{link}} See you there!" },
      { kind: "WORKSHOP_REMIND_30M", name: "workshop_in_30_minutes", category: "UTILITY", status: "APPROVED", body: "Hi {{name}}, {{workshop}} starts in 30 minutes. Join here: {{link}} See you soon!" },
      { kind: "PROGRESS_50", name: "halfway_there", category: "MARKETING", status: "PENDING", body: "Hi {{name}}, you are halfway through {{course}}! Keep going, the best lessons are still ahead. {{link}} You can do it!" },
      { kind: "REFUND_PROCESSED", name: "refund_processed", category: "UTILITY", status: "REJECTED", rejectedReason: "The message does not say what was refunded. Name the offer and the amount.", body: "Hi {{name}}, your refund has been processed." },
      { kind: "imported", name: "new_year_offer", category: "MARKETING", status: "APPROVED", body: "Hello {{1}}, our New Year offer is live: {{2}} off the complete bundle until Sunday." },
    ],
    enabled: ["PURCHASE_CONFIRMATION", "COURSE_COMPLETED", "CERTIFICATE_READY", "WORKSHOP_REMIND_24H", "WORKSHOP_REMIND_30M"],
    sent: { PURCHASE_CONFIRMATION: 46, COURSE_COMPLETED: 9, CERTIFICATE_READY: 9, WORKSHOP_REMIND_24H: 18, WORKSHOP_REMIND_30M: 15 },
  },
};
